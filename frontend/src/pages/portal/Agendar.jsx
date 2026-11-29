import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { LuClock, LuCalendarCheck } from "react-icons/lu";
import { api, pub } from "../../services/api";
import { Empty, Loading, fmtFechaLarga, fmtHora, hoyISO, addDays, money, useAsync, useToast, iniciales } from "../../components/ui";
import { PageHead } from "../../components/AppShell";

export default function Agendar() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const servicios = useAsync(() => pub.get("/Citas/servicios"), []);
  const doctores  = useAsync(() => pub.get("/Citas/trabajadores"), []);

  const [servicioId, setServicioId] = useState(Number(params.get("servicio")) || null);
  const [doctorId, setDoctorId] = useState(null);
  const [fecha, setFecha] = useState(hoyISO());
  const [horarios, setHorarios] = useState(null); // null = sin consultar
  const [hora, setHora] = useState("");
  const [cargandoH, setCargandoH] = useState(false);
  const [errorH, setErrorH] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  const servicio = servicios.data?.find((s) => s.id === servicioId);
  // Un doctor sin servicios asignados atiende todo; si los tiene, debe incluir el elegido
  const doctoresValidos = useMemo(
    () => (doctores.data || []).filter((d) => !d.servicioIds?.length || d.servicioIds.includes(servicioId)),
    [doctores.data, servicioId]
  );
  const doctor = doctoresValidos.find((d) => d.id === doctorId);

  // Si cambia el servicio y el doctor ya no aplica, se limpia
  useEffect(() => {
    if (doctorId && !doctoresValidos.some((d) => d.id === doctorId)) { setDoctorId(null); setHora(""); }
  }, [doctoresValidos, doctorId]);

  // Horarios libres del doctor para ese servicio y fecha
  useEffect(() => {
    if (!servicioId || !doctorId || !fecha) { setHorarios(null); return; }
    let vivo = true;
    setCargandoH(true); setErrorH(""); setHora("");
    api.get(`/portal/horarios?trabajadorId=${doctorId}&servicioId=${servicioId}&fecha=${fecha}`)
      .then((h) => vivo && setHorarios(h))
      .catch((e) => vivo && (setErrorH(e.message), setHorarios([])))
      .finally(() => vivo && setCargandoH(false));
    return () => { vivo = false; };
  }, [servicioId, doctorId, fecha]);

  const confirmar = async () => {
    setEnviando(true); setError("");
    try {
      await api.post("/portal/citas", { trabajadorId: doctorId, servicioId, fecha, hora: `${hora}:00` });
      toast("¡Cita agendada! La clínica la confirmará en breve.");
      navigate("/portal/citas");
    } catch (e) {
      setError(e.message);
      // por si alguien ganó ese horario: refrescar la lista
      setFecha((f) => f);
    } finally { setEnviando(false); }
  };

  if (servicios.loading || doctores.loading) return <Loading />;
  if (!servicios.data?.length) return <Empty title="Aún no hay servicios disponibles">Intenta más tarde o llámanos para agendar.</Empty>;

  return (
    <>
      <PageHead title="Agendar cita" subtitle="Elige el servicio, tu doctor y un horario disponible." />

      <div className="ag">
        <div className="d-stack" style={{ gap: 22 }}>
          {/* 1 · Servicio */}
          <section className="d-card d-stack">
            <h3 className="ag-h"><span className="ag-n">1</span> Servicio</h3>
            <div className="ag-opts">
              {servicios.data.map((s) => (
                <button key={s.id} className="ag-opt" aria-pressed={servicioId === s.id}
                  onClick={() => { setServicioId(s.id); setHora(""); }}>
                  <strong>{s.nombre}</strong>
                  <span className="d-muted d-xs">{s.descuento > 0 ? <><span className="d-price-old">{money(s.precio)}</span><strong style={{ color: "var(--ok)" }}>{money(s.precioFinal)} (-{s.descuento}%)</strong></> : money(s.precio)}{s.duracion ? ` · ${s.duracion} min` : ""}</span>
                </button>
              ))}
            </div>
          </section>

          {/* 2 · Doctor */}
          <section className={`d-card d-stack ag-step${!servicioId ? " is-off" : ""}`}>
            <h3 className="ag-h"><span className="ag-n">2</span> Doctor</h3>
            {!servicioId ? <p className="d-muted d-sm">Primero elige un servicio.</p> : doctoresValidos.length === 0 ? (
              <p className="d-muted d-sm">Por ahora ningún doctor atiende este servicio. Llámanos para ayudarte.</p>
            ) : (
              <div className="ag-opts">
                {doctoresValidos.map((d) => (
                  <button key={d.id} className="ag-opt ag-doc" aria-pressed={doctorId === d.id} onClick={() => { setDoctorId(d.id); setHora(""); }}>
                    <span className="d-avatar" style={{ width: 38, height: 38, fontSize: 13 }}>{iniciales(`${d.nombre} ${d.apellido}`)}</span>
                    <span>
                      <strong>{[d.titulo, d.nombre, d.apellido].filter(Boolean).join(" ")}</strong>
                      <span className="d-muted d-xs" style={{ display: "block" }}>{d.especialidad || "Odontología general"}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* 3 · Fecha y hora */}
          <section className={`d-card d-stack ag-step${!doctorId ? " is-off" : ""}`}>
            <h3 className="ag-h"><span className="ag-n">3</span> Fecha y hora</h3>
            {!doctorId ? <p className="d-muted d-sm">Elige a tu doctor para ver los horarios.</p> : (
              <>
                <div className="d-field" style={{ maxWidth: 260 }}>
                  <label htmlFor="ag-fecha">Fecha</label>
                  <input id="ag-fecha" className="d-input" type="date" value={fecha} min={hoyISO()} max={addDays(hoyISO(), 120)}
                    onChange={(e) => setFecha(e.target.value || hoyISO())} />
                  <span className="d-hint">{fmtFechaLarga(fecha)}</span>
                </div>
                {errorH && <div className="d-alert d-alert--error">{errorH}</div>}
                {cargandoH ? <Loading /> : horarios && horarios.length === 0 ? (
                  <p className="d-muted d-sm">No hay horarios disponibles ese día. Prueba con otra fecha.</p>
                ) : (
                  <div className="ag-slots" role="radiogroup" aria-label="Horarios disponibles">
                    {(horarios || []).map((h) => (
                      <button key={h} role="radio" aria-checked={hora === h} className="ag-slot" onClick={() => setHora(h)}>{fmtHora(h)}</button>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        </div>

        {/* Resumen */}
        <aside className="d-card ag-summary">
          <h3>Resumen</h3>
          <dl className="ag-dl">
            <div><dt>Servicio</dt><dd>{servicio?.nombre || "—"}</dd></div>
            <div><dt>Doctor</dt><dd>{doctor ? [doctor.titulo, doctor.nombre, doctor.apellido].filter(Boolean).join(" ") : "—"}</dd></div>
            <div><dt>Fecha</dt><dd className="cap">{doctorId ? fmtFechaLarga(fecha) : "—"}</dd></div>
            <div><dt>Hora</dt><dd>{hora ? fmtHora(hora) : "—"}</dd></div>
            {servicio?.duracion && <div><dt>Duración</dt><dd><LuClock size={13} /> {servicio.duracion} min</dd></div>}
          </dl>
          {servicio && (
            <div className="ag-total">
              <span>Costo</span><strong>{servicio.descuento > 0 && <span className="d-price-old">{money(servicio.precio)}</span>}{money(servicio.precioFinal ?? servicio.precio)}</strong>
            </div>
          )}
          {servicio?.descuento > 0 && <p className="d-xs" style={{ color: "var(--ok)" }}>Oferta vigente aplicada: {servicio.descuento}% de descuento.</p>}
          {error && <div className="d-alert d-alert--error">{error}</div>}
          <button className="d-btn d-btn--lg d-btn--block" disabled={!servicioId || !doctorId || !hora || enviando} onClick={confirmar}>
            {enviando ? "Agendando…" : <><LuCalendarCheck size={18} /> Confirmar cita</>}
          </button>
          <Link to="/portal/citas" className="d-sm d-center">Ver mis citas</Link>
        </aside>
      </div>
    </>
  );
}


