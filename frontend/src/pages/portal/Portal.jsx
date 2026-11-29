import { useEffect, useState } from "react";
import { Link, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { LuHouse, LuCalendarPlus, LuCalendarDays, LuFileHeart, LuSmile, LuUserRound, LuArrowRight, LuClock, LuStethoscope } from "react-icons/lu";
import AppShell, { PageHead } from "../../components/AppShell";
import Odontograma from "../../components/Odontograma";
import { FichaView, ConsultasList, ExamenesList, TratamientosList } from "../../components/clinico";
import { Badge, ConfirmDialog, Empty, Loading, fmtFecha, fmtFechaLarga, fmtHora, hoyISO, money, useAsync, useToast } from "../../components/ui";
import { api } from "../../services/api";
import { logout, saveUsuario } from "../../services/authService";
import CambiarPassword from "../../components/CambiarPassword";
import Agendar from "./Agendar";
import "./portal.css";

const ITEMS = [
  { to: "/portal", label: "Inicio", icon: LuHouse, end: true },
  { to: "/portal/agendar", label: "Agendar cita", icon: LuCalendarPlus },
  { to: "/portal/citas", label: "Mis citas", icon: LuCalendarDays },
  { to: "/portal/historial", label: "Historial clínico", icon: LuFileHeart },
  { to: "/portal/odontograma", label: "Odontograma", icon: LuSmile },
  { to: "/portal/perfil", label: "Mi perfil", icon: LuUserRound },
];

const esProxima = (c) => (c.estado === "pendiente" || c.estado === "confirmada") && c.fecha >= hoyISO();

// ── Inicio ───────────────────────────────────────────────
function Inicio({ usuario }) {
  const citas = useAsync(() => api.get("/portal/citas"), []);
  const perfil = useAsync(() => api.get("/portal/perfil"), []);

  const proxima = (citas.data || []).filter(esProxima).sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora))[0];
  const total = (citas.data || []).filter((c) => c.estado === "completada").length;
  const incompleto = perfil.data && (!perfil.data.curp || !perfil.data.fechaNacimiento);

  return (
    <>
      <PageHead title={`Hola, ${usuario.nombre} 👋`} subtitle="Aquí tienes el resumen de tu atención." />

      <div className="pt-grid">
        <section className="d-card pt-next">
          <span className="d-label d-muted">Tu próxima cita</span>
          {citas.loading ? <Loading /> : proxima ? (
            <>
              <h2>{fmtFechaLarga(proxima.fecha)}</h2>
              <p className="pt-hora"><LuClock size={18} /> {fmtHora(proxima.hora)}</p>
              <p className="d-muted"><LuStethoscope size={14} style={{ verticalAlign: -2 }} /> {proxima.servicio} · {proxima.doctor}</p>
              <div className="d-row"><Badge estado={proxima.estado} /><Link to="/portal/citas" className="d-sm">Ver detalles</Link></div>
            </>
          ) : (
            <>
              <h2>Sin citas próximas</h2>
              <p className="d-muted">Agenda tu siguiente visita en un par de minutos.</p>
              <Link className="d-btn" to="/portal/agendar"><LuCalendarPlus size={17} /> Agendar cita</Link>
            </>
          )}
        </section>

        <div className="pt-side">
          <div className="d-card d-stat">
            <div className="d-stat-icon d-stat-icon--ok"><LuSmile /></div>
            <div><div className="d-stat-value">{citas.loading ? "…" : total}</div><div className="d-stat-label">Tratamientos completados</div></div>
          </div>
          <Link to="/portal/historial" className="d-card d-card--hover pt-link"><span><strong>Historial clínico</strong><span className="d-muted d-sm">Consultas, ficha médica y exámenes</span></span><LuArrowRight /></Link>
          <Link to="/portal/odontograma" className="d-card d-card--hover pt-link"><span><strong>Mi odontograma</strong><span className="d-muted d-sm">El estado de cada diente</span></span><LuArrowRight /></Link>
        </div>
      </div>

      {incompleto && (
        <div className="d-alert d-alert--info pt-nudge">
          Completa tu perfil (fecha de nacimiento y CURP) para agilizar tu expediente. <Link to="/portal/perfil"><strong>Ir a mi perfil</strong></Link>
        </div>
      )}
    </>
  );
}

// ── Mis citas ────────────────────────────────────────────
function MisCitas() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => api.get("/portal/citas"), []);
  const [tab, setTab] = useState("proximas");
  const [cancelar, setCancelar] = useState(null);
  const [busy, setBusy] = useState(false);

  const lista = (data || []).filter((c) => (tab === "proximas" ? esProxima(c) : !esProxima(c)));
  const orden = tab === "proximas" ? (a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora) : () => 0;

  const confirmarCancelar = async () => {
    setBusy(true);
    try {
      await api.patch(`/portal/citas/${cancelar.id}/cancelar`);
      toast("Cita cancelada");
      setCancelar(null); reload();
    } catch (e) { toast(e.message, "error"); setCancelar(null); }
    finally { setBusy(false); }
  };

  return (
    <>
      <PageHead title="Mis citas" subtitle="Consulta, da seguimiento o cancela tus citas.">
        <Link className="d-btn" to="/portal/agendar"><LuCalendarPlus size={17} /> Nueva cita</Link>
      </PageHead>

      <div className="d-tabs" role="tablist" style={{ marginBottom: 18 }}>
        <button className="d-tab" role="tab" aria-selected={tab === "proximas"} onClick={() => setTab("proximas")}>Próximas</button>
        <button className="d-tab" role="tab" aria-selected={tab === "anteriores"} onClick={() => setTab("anteriores")}>Anteriores</button>
      </div>

      {loading ? <Loading /> : error ? <div className="d-alert d-alert--error">{error}</div> : lista.length === 0 ? (
        <Empty icon="📅" title={tab === "proximas" ? "No tienes citas próximas" : "Aún no tienes citas anteriores"}>
          {tab === "proximas" && <Link to="/portal/agendar">Agenda tu primera cita</Link>}
        </Empty>
      ) : (
        <div className="d-stack">
          {[...lista].sort(orden).map((c) => (
            <article key={c.id} className="d-card pt-cita">
              <div className="pt-fecha">
                <strong>{fmtFecha(c.fecha).split(" ")[0]}</strong>
                <span>{fmtFecha(c.fecha).split(" ")[1]}</span>
              </div>
              <div className="pt-cita-body">
                <div className="d-between">
                  <h3>{c.servicio}</h3>
                  <Badge estado={c.estado} />
                </div>
                <p className="d-muted d-sm">{fmtFechaLarga(c.fecha)} · {fmtHora(c.hora)}{c.duracion ? ` · ${c.duracion} min` : ""}</p>
                <p className="d-sm">{c.doctor}</p>
                <div className="d-between" style={{ marginTop: 6 }}>
                  <span className="d-sm d-muted">
                    {money(c.costoTotal)}{c.descuentoAplicado > 0 && <> · <span style={{ color: "var(--ok)" }}>{c.descuentoAplicado}% de descuento</span></>}
                  </span>
                  {c.puedeCancelar && <button className="d-btn d-btn--outline d-btn--sm" onClick={() => setCancelar(c)}>Cancelar cita</button>}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {cancelar && (
        <ConfirmDialog title="¿Cancelar esta cita?" danger confirmLabel="Sí, cancelar" loading={busy}
          message={`${cancelar.servicio} · ${fmtFechaLarga(cancelar.fecha)} a las ${fmtHora(cancelar.hora)}. Podrás agendar otra cuando quieras.`}
          onClose={() => setCancelar(null)} onConfirm={confirmarCancelar} />
      )}
    </>
  );
}

// ── Historial clínico ────────────────────────────────────
function Historial() {
  const { data, loading, error } = useAsync(() => api.get("/portal/historial"), []);
  const [tab, setTab] = useState("consultas");

  if (loading) return <Loading />;
  if (error) return <div className="d-alert d-alert--error">{error}</div>;

  const tabs = [
    ["consultas", "Consultas"], ["ficha", "Ficha médica"], ["examenes", "Exámenes"], ["tratamientos", "Tratamientos"],
  ];
  return (
    <>
      <PageHead title="Historial clínico" subtitle="Tu expediente: lo que tu equipo médico ha registrado." />
      <div className="d-tabs" role="tablist" style={{ marginBottom: 20 }}>
        {tabs.map(([k, l]) => <button key={k} className="d-tab" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {tab === "consultas" && <ConsultasList consultas={data.consultas} />}
      {tab === "ficha" && <FichaView ficha={data.fichaMedica} />}
      {tab === "examenes" && <ExamenesList examenes={data.examenesClinicos} />}
      {tab === "tratamientos" && <TratamientosList tratamientos={data.tratamientos} />}
    </>
  );
}

// ── Odontograma ──────────────────────────────────────────
function MiOdontograma() {
  const { data, loading, error } = useAsync(() => api.get("/portal/odontograma"), []);
  return (
    <>
      <PageHead title="Mi odontograma" subtitle="El mapa de tus dientes. Toca un diente para ver su detalle. Lo actualiza tu doctor en cada consulta." />
      {loading ? <Loading /> : error ? <div className="d-alert d-alert--error">{error}</div> : <Odontograma registros={data} />}
    </>
  );
}

// ── Perfil ───────────────────────────────────────────────
function Perfil({ usuario, setUsuario }) {
  const toast = useToast();
  const { data, loading, error } = useAsync(() => api.get("/portal/perfil"), []);
  const [f, setF] = useState(null);
  const [saving, setSaving] = useState(false);
  const [cambiarPass, setCambiarPass] = useState(false);

  useEffect(() => {
    if (data) setF({ nombre: data.nombre, apellido: data.apellido, telefono: data.telefono || "", curp: data.curp || "", sexo: data.sexo || "", fechaNacimiento: data.fechaNacimiento || "" });
  }, [data]);

  if (loading || !f) return error ? <div className="d-alert d-alert--error">{error}</div> : <Loading />;
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  const guardar = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      await api.put("/portal/perfil", { ...f, fechaNacimiento: f.fechaNacimiento || null });
      const nuevo = { ...usuario, nombre: f.nombre.trim(), apellido: f.apellido.trim(), telefono: f.telefono };
      saveUsuario(nuevo); setUsuario(nuevo);
      toast("Datos actualizados");
    } catch (err) { toast(err.message, "error"); }
    finally { setSaving(false); }
  };

  return (
    <>
      <PageHead title="Mi perfil" subtitle="Mantén tus datos al día para tu expediente." />
      <form className="d-card d-stack" onSubmit={guardar} style={{ maxWidth: 680 }}>
        <div className="d-grid-2">
          <div className="d-field"><label htmlFor="p-n">Nombre</label><input id="p-n" className="d-input" required maxLength={100} value={f.nombre} onChange={set("nombre")} /></div>
          <div className="d-field"><label htmlFor="p-a">Apellido</label><input id="p-a" className="d-input" required maxLength={100} value={f.apellido} onChange={set("apellido")} /></div>
        </div>
        <div className="d-field"><label htmlFor="p-e">Correo electrónico</label><input id="p-e" className="d-input" value={data.email} disabled /><span className="d-hint">El correo es tu usuario y no se puede cambiar aquí.</span></div>
        <div className="d-grid-2">
          <div className="d-field"><label htmlFor="p-t">Teléfono</label><input id="p-t" className="d-input" type="tel" maxLength={20} value={f.telefono} onChange={set("telefono")} /></div>
          <div className="d-field"><label htmlFor="p-f">Fecha de nacimiento</label><input id="p-f" className="d-input" type="date" max={hoyISO()} value={f.fechaNacimiento} onChange={set("fechaNacimiento")} /></div>
        </div>
        <div className="d-grid-2">
          <div className="d-field"><label htmlFor="p-c">CURP</label><input id="p-c" className="d-input" maxLength={18} style={{ textTransform: "uppercase" }} value={f.curp} onChange={set("curp")} /></div>
          <div className="d-field"><label htmlFor="p-s">Sexo</label>
            <select id="p-s" className="d-select" value={f.sexo} onChange={set("sexo")}>
              <option value="">Prefiero no indicar</option><option>Femenino</option><option>Masculino</option><option>Otro</option>
            </select>
          </div>
        </div>
        <div className="d-row">
          <button className="d-btn" disabled={saving}>{saving ? "Guardando…" : "Guardar cambios"}</button>
          <button type="button" className="d-btn d-btn--outline" onClick={() => setCambiarPass(true)}>Cambiar contraseña</button>
        </div>
      </form>
      {cambiarPass && <CambiarPassword onClose={() => setCambiarPass(false)} />}
    </>
  );
}

export default function Portal({ usuario, setUsuario }) {
  const navigate = useNavigate();
  const salir = async () => { await logout(); setUsuario(null); navigate("/"); };

  return (
    <AppShell items={ITEMS} usuario={usuario} rolLabel="Paciente" onLogout={salir}>
      <Routes>
        <Route index element={<Inicio usuario={usuario} />} />
        <Route path="agendar" element={<Agendar />} />
        <Route path="citas" element={<MisCitas />} />
        <Route path="historial" element={<Historial />} />
        <Route path="odontograma" element={<MiOdontograma />} />
        <Route path="perfil" element={<Perfil usuario={usuario} setUsuario={setUsuario} />} />
        <Route path="*" element={<Navigate to="/portal" replace />} />
      </Routes>
    </AppShell>
  );
}
