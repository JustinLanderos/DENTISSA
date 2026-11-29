import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { LuChevronLeft, LuChevronRight, LuPlus, LuCheck, LuCalendarClock, LuX, LuNotebookPen, LuFolderOpen, LuPhone } from "react-icons/lu";
import { PageHead } from "../../components/AppShell";
import { Badge, ConfirmDialog, Empty, Loading, Modal, addDays, fmtFechaLarga, fmtHora, hoyISO, iniciales, money, parseISO, toISO, useAsync, useToast } from "../../components/ui";
import { api, pub } from "../../services/api";

const lunesDe = (iso) => { const d = parseISO(iso); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); return toISO(d); };

// ── Selector de horario según doctor + servicio + fecha ──
function Horarios({ fecha, trabajadorId, servicioId, value, onChange }) {
  const [slots, setSlots] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!fecha || !trabajadorId || !servicioId) { setSlots(null); return; }
    let vivo = true; setErr("");
    pub.get(`/Citas/horarios-disponibles?fecha=${fecha}&trabajadorId=${trabajadorId}&servicioId=${servicioId}`)
      .then((h) => vivo && setSlots(h)).catch((e) => vivo && (setErr(e.message), setSlots([])));
    return () => { vivo = false; };
  }, [fecha, trabajadorId, servicioId]);

  if (!trabajadorId || !servicioId) return <p className="d-muted d-sm">Elige servicio y doctor para ver horarios.</p>;
  if (err) return <div className="d-alert d-alert--error">{err}</div>;
  if (slots === null) return <Loading />;
  if (slots.length === 0) return <p className="d-muted d-sm">Sin horarios libres ese día.</p>;
  return (
    <div className="ag-slots" role="radiogroup" aria-label="Horarios disponibles">
      {slots.map((h) => <button type="button" key={h} role="radio" aria-checked={value === h} className="ag-slot" onClick={() => onChange(h)}>{fmtHora(h)}</button>)}
    </div>
  );
}

// ── Nueva cita (agendada por el personal) ────────────────
function NuevaCita({ onClose, onDone, clienteInicial, fechaInicial }) {
  const toast = useToast();
  const cat = useAsync(() => api.get("/clinico/catalogos"), []);
  const pac = useAsync(() => api.get("/clinico/pacientes"), []);
  const [f, setF] = useState({ clienteId: clienteInicial || "", servicioId: "", trabajadorId: "", fecha: fechaInicial && fechaInicial >= hoyISO() ? fechaInicial : hoyISO(), hora: "" });
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (cat.data?.miTrabajadorId) setF((s) => ({ ...s, trabajadorId: String(cat.data.miTrabajadorId) }));
  }, [cat.data]);

  const doctores = (cat.data?.doctores || []).filter((d) => !f.servicioId || !d.servicioIds.length || d.servicioIds.includes(Number(f.servicioId)));
  const pacientes = (pac.data || []).filter((p) => `${p.nombre} ${p.apellido} ${p.email || ""} ${p.telefono || ""}`.toLowerCase().includes(q.toLowerCase()));
  const elegido = (pac.data || []).find((p) => String(p.id) === String(f.clienteId));
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value, ...(k !== "hora" ? { hora: "" } : {}) }));

  const guardar = async () => {
    setBusy(true); setError("");
    try {
      await api.post("/Citas", {
        clienteId: Number(f.clienteId), trabajadorId: Number(f.trabajadorId), servicioId: Number(f.servicioId),
        fecha: f.fecha, hora: `${f.hora}:00`,
      });
      toast("Cita creada"); onDone();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const listo = f.clienteId && f.servicioId && f.trabajadorId && f.fecha && f.hora;
  return (
    <Modal title="Nueva cita" subtitle="Agenda una cita para un paciente." onClose={onClose}
      footer={<><button className="d-btn d-btn--outline" onClick={onClose}>Cancelar</button><button className="d-btn" disabled={!listo || busy} onClick={guardar}>{busy ? "Guardando…" : "Crear cita"}</button></>}>
      {cat.loading || pac.loading ? <Loading /> : (
        <>
          <div className="d-field">
            <label htmlFor="nc-q">Paciente *</label>
            {elegido ? (
              <div className="nc-elegido">
                <span className="d-avatar">{iniciales(`${elegido.nombre} ${elegido.apellido}`)}</span>
                <div><strong>{elegido.nombre} {elegido.apellido}</strong><small>{elegido.email}{elegido.telefono ? ` · ${elegido.telefono}` : ""}</small></div>
                {!clienteInicial && <button type="button" className="d-btn d-btn--ghost d-btn--sm" onClick={() => { setF((s) => ({ ...s, clienteId: "" })); setQ(""); }}>Cambiar</button>}
              </div>
            ) : (
              <>
                <input id="nc-q" className="d-input" placeholder="Buscar por nombre, correo o teléfono…" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
                <ul className="nc-lista" role="listbox" aria-label="Pacientes">
                  {pacientes.map((p) => (
                    <li key={p.id} role="option" aria-selected={false}>
                      <button type="button" onClick={() => setF((s) => ({ ...s, clienteId: String(p.id), hora: "" }))}>
                        <span className="d-avatar d-avatar--sm">{iniciales(`${p.nombre} ${p.apellido}`)}</span>
                        <span><strong>{p.nombre} {p.apellido}</strong><small>{p.email}</small></span>
                      </button>
                    </li>
                  ))}
                  {pacientes.length === 0 && <li className="nc-vacio">Sin resultados. Registra al paciente en la sección Pacientes.</li>}
                </ul>
              </>
            )}
          </div>
          <div className="d-grid-2">
            <div className="d-field"><label htmlFor="nc-s">Servicio</label>
              <select id="nc-s" className="d-select" value={f.servicioId} onChange={set("servicioId")}>
                <option value="">Elegir…</option>
                {cat.data.servicios.map((s) => <option key={s.id} value={s.id}>{s.nombre} · {money(s.precio)}</option>)}
              </select></div>
            <div className="d-field"><label htmlFor="nc-d">Doctor</label>
              <select id="nc-d" className="d-select" value={f.trabajadorId} onChange={set("trabajadorId")} disabled={!!cat.data.miTrabajadorId}>
                <option value="">Elegir…</option>
                {doctores.map((d) => <option key={d.id} value={d.id}>{[d.titulo, d.nombre].filter(Boolean).join(" ")}{d.especialidad ? ` · ${d.especialidad}` : ""}</option>)}
              </select></div>
          </div>
          <div className="d-field" style={{ maxWidth: 240 }}><label htmlFor="nc-f">Fecha</label>
            <input id="nc-f" className="d-input" type="date" min={hoyISO()} value={f.fecha} onChange={set("fecha")} /></div>
          <Horarios fecha={f.fecha} trabajadorId={f.trabajadorId} servicioId={f.servicioId} value={f.hora} onChange={(h) => setF((s) => ({ ...s, hora: h }))} />
          {!listo && <p className="d-hint">Falta: {[!f.clienteId && "paciente", !f.servicioId && "servicio", !f.trabajadorId && "doctor", f.servicioId && f.trabajadorId && !f.hora && "horario"].filter(Boolean).join(", ")}.</p>}
          {error && <div className="d-alert d-alert--error">{error}</div>}
        </>
      )}
    </Modal>
  );
}

// ── Reprogramar ──────────────────────────────────────────
function Reprogramar({ cita, onClose, onDone }) {
  const toast = useToast();
  const cat = useAsync(() => api.get("/clinico/catalogos"), []);
  const [f, setF] = useState({ trabajadorId: String(cita.trabajadorId), fecha: cita.fecha < hoyISO() ? hoyISO() : cita.fecha, hora: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value, ...(k !== "hora" ? { hora: "" } : {}) }));

  const guardar = async () => {
    setBusy(true); setError("");
    try {
      await api.put(`/Citas/${cita.id}`, {
        trabajadorId: Number(f.trabajadorId), fecha: f.fecha, hora: `${f.hora}:00`, estado: cita.estado,
        costoExtra: cita.costoExtra ?? 0, motivoExtra: cita.motivoExtra,
      });
      toast("Cita reprogramada"); onDone();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  return (
    <Modal title="Reprogramar cita" subtitle={`${cita.paciente} · ${cita.servicio}`} onClose={onClose}
      footer={<><button className="d-btn d-btn--outline" onClick={onClose}>Cancelar</button><button className="d-btn" disabled={!f.hora || busy} onClick={guardar}>{busy ? "Guardando…" : "Guardar"}</button></>}>
      <div className="d-grid-2">
        <div className="d-field"><label htmlFor="rp-d">Doctor</label>
          <select id="rp-d" className="d-select" value={f.trabajadorId} onChange={set("trabajadorId")} disabled={cat.loading}>
            {(cat.data?.doctores || []).map((d) => <option key={d.id} value={d.id}>{[d.titulo, d.nombre].filter(Boolean).join(" ")}</option>)}
            {!cat.data && <option value={f.trabajadorId}>{cita.doctor}</option>}
          </select></div>
        <div className="d-field"><label htmlFor="rp-f">Fecha</label>
          <input id="rp-f" className="d-input" type="date" min={hoyISO()} value={f.fecha} onChange={set("fecha")} /></div>
      </div>
      <Horarios fecha={f.fecha} trabajadorId={f.trabajadorId} servicioId={cita.servicioId} value={f.hora} onChange={(h) => setF((s) => ({ ...s, hora: h }))} />
      {error && <div className="d-alert d-alert--error">{error}</div>}
    </Modal>
  );
}

// ── Consulta del doctor ──────────────────────────────────
function Consulta({ cita, onClose, onDone }) {
  const toast = useToast();
  const [obs, setObs] = useState("");
  const [completar, setCompletar] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const guardar = async () => {
    setBusy(true); setError("");
    try {
      const r = await api.post(`/clinico/citas/${cita.id}/consulta`, { observaciones: obs, completar });
      toast(r.mensaje); onDone();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };
  return (
    <Modal title="Registrar consulta" subtitle={`${cita.paciente} · ${cita.servicio} · ${fmtFechaLarga(cita.fecha)}`} onClose={onClose}
      footer={<><button className="d-btn d-btn--outline" onClick={onClose}>Cancelar</button><button className="d-btn" disabled={!obs.trim() || busy} onClick={guardar}>{busy ? "Guardando…" : "Guardar consulta"}</button></>}>
      <div className="d-field">
        <label htmlFor="co-o">Observaciones y tratamiento realizado</label>
        <textarea id="co-o" className="d-textarea" rows={6} maxLength={1000} value={obs} onChange={(e) => setObs(e.target.value)}
          placeholder="Diagnóstico, procedimiento, indicaciones al paciente…" autoFocus />
        <span className="d-hint">{obs.length}/1000 · El paciente verá esta nota en su historial.</span>
      </div>
      <label className="d-check" style={{ alignSelf: "flex-start" }}>
        <input type="checkbox" checked={completar} onChange={(e) => setCompletar(e.target.checked)} /> Marcar la cita como completada
      </label>
      {error && <div className="d-alert d-alert--error">{error}</div>}
    </Modal>
  );
}

// ── Calendario (cuadrícula por horas) ────────────────────
const HORA_PX = 88, OFFSET = 12, H_INI = 8, H_FIN = 20;
const mins = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + (m || 0); };
const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const ESTADOS_TXT = { pendiente: "Pendiente", confirmada: "Confirmada", completada: "Completada", cancelada: "Cancelada" };
const hm = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
const h12 = (m) => { const h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")}`; };
const rango = (ini, fin) => `${h12(ini)} – ${h12(fin)} ${Math.floor(fin / 60) >= 12 ? "p. m." : "a. m."}`;
const horaFin = (c) => mins(c.hora) + (c.duracion || 30);

// reparte citas que se traslapan (distintos doctores) en columnas
function distribuir(citas) {
  const ord = [...citas].sort((a, b) => mins(a.hora) - mins(b.hora));
  const out = []; let grupo = [], finGrupo = -1;
  const cerrar = () => { const n = Math.max(1, ...grupo.map((g) => g.col + 1)); grupo.forEach((g) => out.push({ ...g, n })); grupo = []; };
  ord.forEach((c) => {
    const ini = mins(c.hora), fin = horaFin(c);
    if (grupo.length && ini >= finGrupo) { cerrar(); finGrupo = -1; }
    const usadas = grupo.filter((g) => g.fin > ini).map((g) => g.col);
    let col = 0; while (usadas.includes(col)) col++;
    grupo.push({ c, ini, fin, col }); finGrupo = Math.max(finGrupo, fin);
  });
  if (grupo.length) cerrar();
  return out;
}

function CitaCaja({ c, ini, fin, col, n, hIni, onAbrir }) {
  const top = OFFSET + ((ini - hIni * 60) / 60) * HORA_PX + 2;
  const h = Math.max(((fin - ini) / 60) * HORA_PX - 4, 34);
  const compacta = h < 60 || n > 2, media = h < 110, angosta = n > 1;
  return (
    <button className={`cal-cita cal-cita--${c.estado}${n > 2 ? " cal-cita--mini" : ""}`} onClick={() => onAbrir(c)}
      style={{ top, height: h, left: `calc(${(col / n) * 100}% + 4px)`, width: `calc(${100 / n}% - 8px)` }}
      title={`${c.paciente} · ${c.servicio} · ${rango(ini, fin)}`}>
      {compacta ? (
        <span className="cal-l1">{n <= 2 && <b>{h12(ini)} </b>}{c.paciente}</span>
      ) : (
        <>
          <span className="cal-hr">{rango(ini, fin)}</span>
          <strong className="cal-nom">{c.paciente}</strong>
          <span className="cal-srv">{c.servicio}</span>
          {!media && <span className="cal-meta">{c.doctor}</span>}
          {!media && c.telefono && !angosta && <span className="cal-meta">☎ {c.telefono}</span>}
          <span className="cal-pie">
            <span className="cal-est">{ESTADOS_TXT[c.estado] || c.estado}</span>
            {!media && <span className="cal-precio">{money(c.costoTotal)}</span>}
          </span>
        </>
      )}
    </button>
  );
}

function Calendario({ dias, citas, onAbrir, onHueco, nav }) {
  const hoy = hoyISO();
  const [ahora, setAhora] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setAhora(new Date()), 60000); return () => clearInterval(t); }, []);

  let hIni = H_INI, hFin = H_FIN;
  citas.forEach((c) => { hIni = Math.min(hIni, Math.floor(mins(c.hora) / 60)); hFin = Math.max(hFin, Math.ceil(horaFin(c) / 60)); });
  const horas = Array.from({ length: hFin - hIni }, (_, i) => hIni + i);
  const alto = horas.length * HORA_PX + OFFSET;
  const minAhora = ahora.getHours() * 60 + ahora.getMinutes();

  const clicHueco = (e, d) => {
    if (e.target !== e.currentTarget && !e.target.classList.contains("cal-celda")) return;
    onHueco?.(d);
  };

  return (
    <div className="cal-wrap">
      <div className="cal" style={{ gridTemplateColumns: `64px repeat(${dias.length}, minmax(0, 1fr))` }}>
        <div className="cal-corner">{nav}</div>
        {dias.map((d) => {
          const dt = parseISO(d); const n = citas.filter((c) => c.fecha === d && c.estado !== "cancelada").length;
          return (
            <div key={d} className={`cal-head${d === hoy ? " cal-head--hoy" : ""}`}>
              <span className="cal-dia">{DIAS[(dt.getDay() + 6) % 7]}{d === hoy ? " · hoy" : ""}</span>
              <strong>{dt.getDate()}</strong>
              <small>{n === 0 ? "Sin citas" : `${n} cita${n === 1 ? "" : "s"}`}</small>
            </div>
          );
        })}

        <div className="cal-horas" style={{ height: alto }}>
          {horas.map((h) => <div key={h} className="cal-hora" style={{ top: OFFSET + (h - hIni) * HORA_PX }}><span>{h}:00</span></div>)}
        </div>

        {dias.map((d) => {
          const delDia = distribuir(citas.filter((c) => c.fecha === d));
          return (
            <div key={d} className={`cal-col${d === hoy ? " cal-col--hoy" : ""}`} style={{ height: alto, paddingTop: OFFSET }} onClick={(e) => clicHueco(e, d)}>
              {horas.map((h) => <div key={h} className="cal-celda" style={{ height: HORA_PX }} title="Nueva cita" />)}
              {d === hoy && minAhora >= hIni * 60 && minAhora <= hFin * 60 && (
                <div className="cal-ahora" style={{ top: OFFSET + ((minAhora - hIni * 60) / 60) * HORA_PX }}><span>{hm(minAhora)}</span></div>
              )}
              {delDia.map((x) => <CitaCaja key={x.c.id} {...x} hIni={hIni} onAbrir={onAbrir} />)}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Detalle de una cita (calendario) ─────────────────────
function Fila({ k, children }) { return children ? <div className="cal-fila"><span>{k}</span><div>{children}</div></div> : null; }

function Detalle({ cita: c, puedeAtender, onClose, onAccion }) {
  const activa = c.estado === "pendiente" || c.estado === "confirmada";
  const ini = mins(c.hora), fin = horaFin(c);
  return (
    <Modal title={c.paciente} subtitle={`${fmtFechaLarga(c.fecha)} · ${rango(ini, fin)}`} onClose={onClose}>
      <div className="cal-det">
        <div className="cal-fila"><span>Estado</span><div><Badge estado={c.estado} /></div></div>
        <Fila k="Servicio"><strong>{c.servicio}</strong>{c.categoria && <small className="d-muted"> · {c.categoria}</small>}</Fila>
        <Fila k="Duración">{c.duracion ? `${c.duracion} minutos` : null}</Fila>
        <Fila k="Doctor"><strong>{c.doctor}</strong>{c.especialidad && <small className="d-muted"> · {c.especialidad}</small>}</Fila>
        <Fila k="Teléfono">{c.telefono}</Fila>
        <Fila k="Correo">{c.email}</Fila>
        <div className="cal-sep" />
        <Fila k="Precio base">{c.costoBase != null ? money(c.costoBase) : null}</Fila>
        <Fila k="Descuento">{c.descuentoAplicado > 0 ? <span className="d-chip-off">-{c.descuentoAplicado}%</span> : null}</Fila>
        <Fila k="Cargo extra">{c.costoExtra > 0 ? <>{money(c.costoExtra)}{c.motivoExtra && <small className="d-muted"> · {c.motivoExtra}</small>}</> : null}</Fila>
        <div className="cal-fila cal-total"><span>Total</span><div>{money(c.costoTotal)}</div></div>
        <Fila k="Agendada por">{c.agendadoPor}</Fila>
        <Fila k="Consulta">{c.tieneConsulta ? "Con nota clínica registrada" : null}</Fila>
      </div>
      <div className="ag-acciones" style={{ justifyContent: "flex-start", paddingBottom: 18 }}>
        {c.estado === "pendiente" && <button className="d-btn d-btn--soft d-btn--sm" onClick={() => onAccion("confirmar", c)}><LuCheck size={15} /> Confirmar</button>}
        {puedeAtender && activa && <button className="d-btn d-btn--sm" onClick={() => onAccion("consulta", c)}><LuNotebookPen size={15} /> Atender</button>}
        {activa && <button className="d-btn d-btn--outline d-btn--sm" onClick={() => onAccion("reprog", c)}><LuCalendarClock size={15} /> Reprogramar</button>}
        {activa && <button className="d-btn d-btn--ghost d-btn--sm" onClick={() => onAccion("cancelar", c)}><LuX size={15} /> Cancelar</button>}
        <Link className="d-btn d-btn--ghost d-btn--sm" to={`/panel/pacientes/${c.clienteId}`}><LuFolderOpen size={15} /> Expediente</Link>
      </div>
    </Modal>
  );
}

// ── Agenda ───────────────────────────────────────────────
export default function Agenda({ usuario }) {
  const toast = useToast();
  const esDoctor = usuario.rol === "doctor";
  const puedeAtender = usuario.rol === "doctor" || usuario.rol === "admin";

  const [vista, setVista] = useState("semana");
  const [ancla] = useState(hoyISO());
  const [filtro, setFiltro] = useState("todas");
  const cat = useAsync(() => api.get("/clinico/catalogos"), []);
  const [doc, setDoc] = useState(null); // null = aún sin elegir; "todos" = sin filtro
  const doctores = cat.data?.doctores || [];
  const soloMio = !!cat.data?.miTrabajadorId;
  // con varios doctores el calendario empieza mostrando uno (si no, las citas simultáneas se amontonan)
  useEffect(() => { if (doc === null && cat.data) setDoc(!soloMio && doctores.length > 1 ? String(doctores[0].id) : "todos"); }, [cat.data, doc, soloMio, doctores]);
  const [modal, setModal] = useState(null); // { tipo, cita }
  const [busy, setBusy] = useState(false);

  const unDia = vista === "dia";
  const desde = unDia ? ancla : lunesDe(ancla);
  const hasta = unDia ? ancla : addDays(desde, 6);

  const { data, loading, error, reload } = useAsync(() => api.get(`/clinico/agenda?desde=${desde}&hasta=${hasta}`), [desde, hasta]);

  const filtradas = useMemo(() => (data || []).filter((c) => (filtro === "todas" || c.estado === filtro) && (!doc || doc === "todos" || String(c.trabajadorId) === doc)), [data, filtro, doc]);
  const porDia = useMemo(() => {
    const m = {};
    filtradas.forEach((c) => (m[c.fecha] ||= []).push(c));
    return Object.entries(m);
  }, [filtradas]);

  const diasCal = useMemo(() => {
    if (unDia) return [ancla];
    const l = Array.from({ length: 7 }, (_, i) => addDays(desde, i));
    return filtradas.some((c) => c.fecha === l[6]) ? l : l.slice(0, 6); // domingo solo si hay citas
  }, [unDia, ancla, desde, filtradas]);
  const abrirDetalle = (c) => setModal({ tipo: "detalle", cita: c });
  const accion = (t, c) => { if (t === "confirmar") { setModal(null); confirmar(c); } else setModal({ tipo: t, cita: c }); };

  const mover = (dir) => setAncla(addDays(ancla, dir * (unDia ? 1 : 7)));
  const etiqueta = unDia ? fmtFechaLarga(ancla) : `${fmtFechaLarga(desde)} – ${fmtFechaLarga(hasta)}`;
  const navegacion = (
    <div className="cal-nav">
      <button className="d-btn d-btn--outline d-btn--sm" onClick={() => mover(-1)} aria-label="Anterior"><LuChevronLeft size={16} /></button>
      <button className="d-btn d-btn--outline d-btn--sm" onClick={() => setAncla(hoyISO())}>Hoy</button>
      <button className="d-btn d-btn--outline d-btn--sm" onClick={() => mover(1)} aria-label="Siguiente"><LuChevronRight size={16} /></button>
    </div>
  );

  const base = (data || []).filter((c) => !doc || doc === "todos" || String(c.trabajadorId) === doc);
  const conteo = (e) => base.filter((c) => c.estado === e).length;
  const hecho = () => { setModal(null); reload(); };

  const confirmar = async (c) => {
    try { await api.patch(`/Citas/${c.id}/confirmar`); toast("Cita confirmada"); reload(); }
    catch (e) { toast(e.message, "error"); }
  };
  const cancelar = async () => {
    setBusy(true);
    try { await api.patch(`/clinico/citas/${modal.cita.id}/cancelar`); toast("Cita cancelada"); hecho(); }
    catch (e) { toast(e.message, "error"); setModal(null); }
    finally { setBusy(false); }
  };

  return (
    <>
      <PageHead title={esDoctor ? "Mi agenda" : "Agenda"} subtitle={esDoctor ? "Tus citas programadas." : "Todas las citas de la clínica."}>
        <button className="d-btn" onClick={() => setModal({ tipo: "nueva" })}><LuPlus size={17} /> Nueva cita</button>
      </PageHead>

      <div className="ag-bar">
        <div className="d-row" style={{ gap: 12 }}>{vista === "lista" && navegacion}<strong className="ag-etq" style={{ marginLeft: 0 }}>{etiqueta}</strong></div>
        <div className="d-tabs" role="tablist">
          <button className="d-tab" role="tab" aria-selected={vista === "dia"} onClick={() => setVista("dia")}>Día</button>
          <button className="d-tab" role="tab" aria-selected={vista === "semana"} onClick={() => setVista("semana")}>Semana</button>
          <button className="d-tab" role="tab" aria-selected={vista === "lista"} onClick={() => setVista("lista")}>Lista</button>
        </div>
      </div>

      {!soloMio && doctores.length > 1 && (
        <div className="d-row" style={{ margin: "14px 0 0", gap: 10 }}>
          <label htmlFor="ag-doc" className="d-sm d-muted" style={{ fontWeight: 600 }}>Doctor</label>
          <select id="ag-doc" className="d-select" style={{ width: "auto", minWidth: 240 }} value={doc || "todos"} onChange={(e) => setDoc(e.target.value)}>
            {doctores.map((d) => <option key={d.id} value={d.id}>{[d.titulo, d.nombre].filter(Boolean).join(" ")}{d.especialidad ? ` · ${d.especialidad}` : ""}</option>)}
            <option value="todos">Todos los doctores</option>
          </select>
          {doc === "todos" && vista !== "lista" && <span className="d-xs d-muted">Las citas simultáneas se muestran en paralelo; elige un doctor para verlas completas.</span>}
        </div>
      )}
      <div className="d-row" style={{ margin: "14px 0 20px", gap: 8 }}>
        {[["todas", "Todas", base.length], ["pendiente", "Pendientes", conteo("pendiente")], ["confirmada", "Confirmadas", conteo("confirmada")], ["completada", "Completadas", conteo("completada")], ["cancelada", "Canceladas", conteo("cancelada")]].map(([k, l, n]) => (
          <button key={k} className="d-btn d-btn--sm" style={{ ...(filtro === k ? {} : { background: "var(--surface)", color: "var(--ink-2)", border: "1.5px solid var(--line-2)" }) }}
            onClick={() => setFiltro(k)}>{l} <span style={{ opacity: .75 }}>{n}</span></button>
        ))}
      </div>

      {vista !== "lista" ? (
        <>
          <div className="cal-leyenda"><span>Estados:</span>
            <i className="cal-cita--confirmada">Confirmada</i><i className="cal-cita--pendiente">Pendiente</i><i className="cal-cita--completada">Completada</i><i className="cal-cita--cancelada">Cancelada</i>
            <small>Una solicitud pendiente bloquea su horario. Toca una cita para ver el detalle o un hueco para agendar.</small></div>
          {error ? <div className="d-alert d-alert--error">{error}</div> : (loading && !data) || doc === null ? <Loading /> :
            <Calendario nav={navegacion} dias={diasCal} citas={filtradas} onAbrir={abrirDetalle} onHueco={(d) => setModal({ tipo: "nueva", fecha: d })} />}
        </>
      ) : loading ? <Loading /> : error ? <div className="d-alert d-alert--error">{error}</div> : porDia.length === 0 ? (
        <Empty icon="📅" title="Sin citas en este periodo">Cambia de fecha o crea una nueva cita.</Empty>
      ) : (
        <div className="d-stack" style={{ gap: 22 }}>
          {porDia.map(([dia, citas]) => (
            <section key={dia}>
              {vista === "lista" && <h3 className="ag-dia">{fmtFechaLarga(dia)}</h3>}
              <div className="d-stack-sm">
                {citas.map((c) => (
                  <article key={c.id} className="d-card ag-fila">
                    <div className="ag-hora">{fmtHora(c.hora)}</div>
                    <div className="ag-info">
                      <div className="d-between">
                        <strong>{c.paciente}</strong>
                        <Badge estado={c.estado} />
                      </div>
                      <p className="d-sm d-muted">{c.servicio}{c.duracion ? ` · ${c.duracion} min` : ""} · {c.doctor}</p>
                      <p className="d-xs d-muted">
                        {money(c.costoTotal)}{c.agendadoPor && <> · agendada por {c.agendadoPor}</>}
                        {c.telefono && <> · <LuPhone size={11} style={{ verticalAlign: -1 }} /> {c.telefono}</>}
                      </p>
                    </div>
                    <div className="ag-acciones">
                      {c.estado === "pendiente" && <button className="d-btn d-btn--soft d-btn--sm" onClick={() => confirmar(c)}><LuCheck size={15} /> Confirmar</button>}
                      {puedeAtender && (c.estado === "pendiente" || c.estado === "confirmada") && (
                        <button className="d-btn d-btn--sm" onClick={() => setModal({ tipo: "consulta", cita: c })}><LuNotebookPen size={15} /> Atender</button>
                      )}
                      {(c.estado === "pendiente" || c.estado === "confirmada") && (
                        <>
                          <button className="d-btn d-btn--outline d-btn--sm" onClick={() => setModal({ tipo: "reprog", cita: c })}><LuCalendarClock size={15} /> Reprogramar</button>
                          <button className="d-btn d-btn--ghost d-btn--sm" onClick={() => setModal({ tipo: "cancelar", cita: c })}><LuX size={15} /> Cancelar</button>
                        </>
                      )}
                      <Link className="d-btn d-btn--ghost d-btn--sm" to={`/panel/pacientes/${c.clienteId}`}><LuFolderOpen size={15} /> Expediente</Link>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {modal?.tipo === "detalle" && <Detalle cita={modal.cita} puedeAtender={puedeAtender} onClose={() => setModal(null)} onAccion={accion} />}
      {modal?.tipo === "nueva" && <NuevaCita fechaInicial={modal.fecha} onClose={() => setModal(null)} onDone={hecho} />}
      {modal?.tipo === "reprog" && <Reprogramar cita={modal.cita} onClose={() => setModal(null)} onDone={hecho} />}
      {modal?.tipo === "consulta" && <Consulta cita={modal.cita} onClose={() => setModal(null)} onDone={hecho} />}
      {modal?.tipo === "cancelar" && (
        <ConfirmDialog title="¿Cancelar la cita?" danger confirmLabel="Sí, cancelar" loading={busy}
          message={`${modal.cita.paciente} · ${modal.cita.servicio} · ${fmtFechaLarga(modal.cita.fecha)} a las ${fmtHora(modal.cita.hora)}.`}
          onClose={() => setModal(null)} onConfirm={cancelar} />
      )}
    </>
  );
}

export { NuevaCita };
