import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { LuSearch, LuUserPlus, LuArrowLeft, LuCalendarPlus, LuMail, LuPhone, LuIdCard, LuStethoscope } from "react-icons/lu";
import { PageHead } from "../../components/AppShell";
import Odontograma from "../../components/Odontograma";
import { ConsultasList, ExamenesList, TratamientosList, PADECIMIENTOS, HABITOS } from "../../components/clinico";
import { Badge, Empty, Loading, Modal, fmtFecha, fmtFechaLarga, fmtHora, hoyISO, iniciales, money, useAsync, useToast } from "../../components/ui";
import { api } from "../../services/api";
import { NuevaCita } from "./Agenda";

const SEXOS = ["Femenino", "Masculino", "Otro"];

// ── Alta de paciente en mostrador ────────────────────────
function NuevoPaciente({ onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({ nombre: "", apellido: "", email: "", telefono: "", password: "", fechaNacimiento: "", sexo: "", curp: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  const guardar = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const r = await api.post("/clinico/pacientes", { ...f, fechaNacimiento: f.fechaNacimiento || null, rol: "cliente" });
      toast("Paciente registrado"); onDone(r.clienteId);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <Modal title="Nuevo paciente" subtitle="El paciente podrá entrar al portal con este correo y contraseña." onClose={onClose} wide>
      <form id="np" className="d-stack" onSubmit={guardar} style={{ paddingBottom: 6 }}>
        <div className="d-grid-2">
          <div className="d-field"><label htmlFor="np-n">Nombre *</label><input id="np-n" className="d-input" required maxLength={100} value={f.nombre} onChange={set("nombre")} /></div>
          <div className="d-field"><label htmlFor="np-a">Apellido *</label><input id="np-a" className="d-input" required maxLength={100} value={f.apellido} onChange={set("apellido")} /></div>
          <div className="d-field"><label htmlFor="np-e">Correo *</label><input id="np-e" className="d-input" type="email" required maxLength={150} value={f.email} onChange={set("email")} /></div>
          <div className="d-field"><label htmlFor="np-t">Teléfono</label><input id="np-t" className="d-input" type="tel" maxLength={20} value={f.telefono} onChange={set("telefono")} /></div>
          <div className="d-field"><label htmlFor="np-f">Fecha de nacimiento</label><input id="np-f" className="d-input" type="date" max={hoyISO()} value={f.fechaNacimiento} onChange={set("fechaNacimiento")} /></div>
          <div className="d-field"><label htmlFor="np-s">Sexo</label>
            <select id="np-s" className="d-select" value={f.sexo} onChange={set("sexo")}><option value="">—</option>{SEXOS.map((s) => <option key={s}>{s}</option>)}</select></div>
          <div className="d-field"><label htmlFor="np-c">CURP</label><input id="np-c" className="d-input" maxLength={18} style={{ textTransform: "uppercase" }} value={f.curp} onChange={set("curp")} /></div>
          <div className="d-field"><label htmlFor="np-p">Contraseña inicial *</label><input id="np-p" className="d-input" type="text" required minLength={6} autoComplete="off" value={f.password} onChange={set("password")} /><span className="d-hint">Mínimo 6 caracteres. El paciente puede cambiarla desde su perfil.</span></div>
        </div>
        {error && <div className="d-alert d-alert--error">{error}</div>}
      </form>
      <div className="d-row" style={{ justifyContent: "flex-end", paddingBottom: 18 }}>
        <button className="d-btn d-btn--outline" onClick={onClose}>Cancelar</button>
        <button className="d-btn" form="np" disabled={busy}>{busy ? "Guardando…" : "Registrar paciente"}</button>
      </div>
    </Modal>
  );
}

// ── Lista ────────────────────────────────────────────────
export function Pacientes() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [nuevo, setNuevo] = useState(false);

  useEffect(() => { const t = setTimeout(() => setDebounced(q.trim()), 300); return () => clearTimeout(t); }, [q]);
  const { data, loading, error } = useAsync(() => api.get(`/clinico/pacientes?buscar=${encodeURIComponent(debounced)}`), [debounced]);

  return (
    <>
      <PageHead title="Pacientes" subtitle="Expedientes de la clínica.">
        <button className="d-btn" onClick={() => setNuevo(true)}><LuUserPlus size={17} /> Nuevo paciente</button>
      </PageHead>

      <div className="pc-search" style={{ marginBottom: 18 }}>
        <LuSearch size={17} />
        <input className="d-input" placeholder="Buscar por nombre, correo o teléfono…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar paciente" />
      </div>

      {loading ? <Loading /> : error ? <div className="d-alert d-alert--error">{error}</div> : data.length === 0 ? (
        <Empty icon="🧑‍⚕️" title={debounced ? "Sin resultados" : "Aún no hay pacientes"}>{debounced ? "Prueba con otro nombre o correo." : "Registra al primero con «Nuevo paciente»."}</Empty>
      ) : (
        <div className="d-table-wrap">
          <table className="d-table">
            <thead><tr><th>Paciente</th><th>Contacto</th><th>Edad</th><th>Próxima cita</th><th style={{ textAlign: "right" }}>Citas</th></tr></thead>
            <tbody>
              {data.map((p) => (
                <tr key={p.id} className="d-click" onClick={() => navigate(`/panel/pacientes/${p.id}`)} tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && navigate(`/panel/pacientes/${p.id}`)}>
                  <td><div className="pc-nombre"><div className="d-avatar">{iniciales(`${p.nombre} ${p.apellido}`)}</div><div><strong>{p.nombre} {p.apellido}</strong><span className="d-muted d-xs">{p.curp || "Sin CURP"}</span></div></div></td>
                  <td><div>{p.email}</div><div className="d-muted d-sm">{p.telefono || "—"}</div></td>
                  <td>{p.edad != null ? `${p.edad} años` : "—"}</td>
                  <td>{p.proximaCita ? fmtFecha(p.proximaCita) : <span className="d-muted">—</span>}</td>
                  <td style={{ textAlign: "right" }}>{p.totalCitas}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {nuevo && <NuevoPaciente onClose={() => setNuevo(false)} onDone={(id) => { setNuevo(false); navigate(`/panel/pacientes/${id}`); }} />}
    </>
  );
}

// ── Ficha médica editable ────────────────────────────────
function FichaForm({ clienteId, ficha, onSaved }) {
  const toast = useToast();
  const vacio = { motivoConsulta: "", antecedenteFamiliar: "", comentarioAdicional: "", vecesCepilladoDia: "", otrasMolestias: "" };
  const [f, setF] = useState({ ...vacio, ...(ficha || {}) });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  const guardar = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const body = { ...f, vecesCepilladoDia: f.vecesCepilladoDia === "" || f.vecesCepilladoDia == null ? null : Number(f.vecesCepilladoDia) };
      // Un padecimiento desmarcado no conserva su detalle
      PADECIMIENTOS.forEach((p) => { if (!body[p.k]) body[p.d] = null; });
      await api.put(`/clinico/pacientes/${clienteId}/ficha-medica`, body);
      toast("Ficha médica guardada"); onSaved();
    } catch (err) { toast(err.message, "error"); }
    finally { setBusy(false); }
  };

  return (
    <form className="d-stack" onSubmit={guardar}>
      <div className="d-card d-stack">
        <h4 className="d-card-title">Motivo y antecedentes</h4>
        <div className="d-field"><label htmlFor="fm-m">Motivo de consulta</label><textarea id="fm-m" className="d-textarea" maxLength={500} rows={2} value={f.motivoConsulta || ""} onChange={(e) => set("motivoConsulta", e.target.value)} /></div>
        <div className="d-field"><label htmlFor="fm-a">Antecedentes familiares</label><textarea id="fm-a" className="d-textarea" maxLength={500} rows={2} value={f.antecedenteFamiliar || ""} onChange={(e) => set("antecedenteFamiliar", e.target.value)} /></div>
        <div className="d-field"><label htmlFor="fm-c">Comentarios adicionales</label><textarea id="fm-c" className="d-textarea" maxLength={500} rows={2} value={f.comentarioAdicional || ""} onChange={(e) => set("comentarioAdicional", e.target.value)} /></div>
      </div>

      <div className="d-card d-stack">
        <h4 className="d-card-title">Condiciones de salud</h4>
        <div className="pc-ficha-grid">
          {PADECIMIENTOS.map((p) => (
            <div key={p.k} className={`pc-cond${f[p.k] ? " on" : ""}`}>
              <label><input type="checkbox" checked={!!f[p.k]} onChange={(e) => set(p.k, e.target.checked)} /> {p.label}</label>
              {f[p.k] && <input className="d-input" maxLength={300} placeholder="Detalle (opcional)" aria-label={`Detalle de ${p.label}`} value={f[p.d] || ""} onChange={(e) => set(p.d, e.target.value)} />}
            </div>
          ))}
        </div>
      </div>

      <div className="d-card d-stack">
        <h4 className="d-card-title">Hábitos de higiene bucal</h4>
        <div className="d-field" style={{ maxWidth: 220 }}><label htmlFor="fm-v">Veces que se cepilla al día</label>
          <input id="fm-v" className="d-input" type="number" min={0} max={10} value={f.vecesCepilladoDia ?? ""} onChange={(e) => set("vecesCepilladoDia", e.target.value)} /></div>
        <div className="d-row">{HABITOS.map((h) => <label key={h.k} className="d-check"><input type="checkbox" checked={!!f[h.k]} onChange={(e) => set(h.k, e.target.checked)} /> {h.label}</label>)}</div>
        <div className="d-field"><label htmlFor="fm-o">Otras molestias</label><input id="fm-o" className="d-input" maxLength={300} value={f.otrasMolestias || ""} onChange={(e) => set("otrasMolestias", e.target.value)} /></div>
      </div>
      <div><button className="d-btn" disabled={busy}>{busy ? "Guardando…" : "Guardar ficha médica"}</button></div>
    </form>
  );
}

// ── Examen clínico (doctor/admin) ────────────────────────
function NuevoExamen({ clienteId, onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({ pa: "", frecuenciaCardiaca: "", temperatura: "", frecuenciaRespiratoria: "", examenExtraoral: "", examenIntraoral: "", resultadoExamenesAuxiliares: "", observaciones: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const num = (v) => (v === "" ? null : Number(v));

  const guardar = async () => {
    setBusy(true); setError("");
    try {
      await api.post(`/clinico/pacientes/${clienteId}/examen-clinico`, {
        ...f, pa: f.pa || null, frecuenciaCardiaca: num(f.frecuenciaCardiaca), temperatura: num(f.temperatura), frecuenciaRespiratoria: num(f.frecuenciaRespiratoria),
      });
      toast("Examen clínico registrado"); onDone();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title="Registrar examen clínico" onClose={onClose} wide
      footer={<><button className="d-btn d-btn--outline" onClick={onClose}>Cancelar</button><button className="d-btn" disabled={busy} onClick={guardar}>{busy ? "Guardando…" : "Guardar"}</button></>}>
      <div className="d-grid-2">
        <div className="d-field"><label>Presión arterial</label><input className="d-input" maxLength={20} placeholder="120/80" value={f.pa} onChange={set("pa")} /></div>
        <div className="d-field"><label>Frecuencia cardíaca (lpm)</label><input className="d-input" type="number" min={20} max={250} value={f.frecuenciaCardiaca} onChange={set("frecuenciaCardiaca")} /></div>
        <div className="d-field"><label>Temperatura (°C)</label><input className="d-input" type="number" step="0.1" min={30} max={45} value={f.temperatura} onChange={set("temperatura")} /></div>
        <div className="d-field"><label>Frecuencia respiratoria (rpm)</label><input className="d-input" type="number" min={4} max={80} value={f.frecuenciaRespiratoria} onChange={set("frecuenciaRespiratoria")} /></div>
      </div>
      <div className="d-field"><label>Examen extraoral</label><textarea className="d-textarea" rows={2} maxLength={500} value={f.examenExtraoral} onChange={set("examenExtraoral")} /></div>
      <div className="d-field"><label>Examen intraoral</label><textarea className="d-textarea" rows={2} maxLength={500} value={f.examenIntraoral} onChange={set("examenIntraoral")} /></div>
      <div className="d-field"><label>Exámenes auxiliares</label><textarea className="d-textarea" rows={2} maxLength={500} value={f.resultadoExamenesAuxiliares} onChange={set("resultadoExamenesAuxiliares")} /></div>
      <div className="d-field"><label>Observaciones</label><textarea className="d-textarea" rows={2} maxLength={500} value={f.observaciones} onChange={set("observaciones")} /></div>
      {error && <div className="d-alert d-alert--error">{error}</div>}
    </Modal>
  );
}

// ── Odontograma editable ─────────────────────────────────
function OdontogramaPaciente({ clienteId, editable }) {
  const { data, loading, error, reload } = useAsync(() => api.get(`/clinico/pacientes/${clienteId}/odontograma`), [clienteId]);
  const toast = useToast();
  const guardar = async (diente, cara, estado, notas) => {
    await api.put(`/clinico/pacientes/${clienteId}/odontograma`, { diente, cara, estado, notas: notas || null });
    toast(estado === "sano" ? "Registro eliminado" : "Odontograma actualizado");
    reload();
  };
  if (loading && !data) return <Loading />;
  if (error) return <div className="d-alert d-alert--error">{error}</div>;
  return (
    <div className="d-stack">
      {!editable && <div className="d-alert d-alert--info">Solo el doctor puede modificar el odontograma. Aquí lo puedes consultar.</div>}
      <Odontograma registros={data || []} editable={editable} onSave={guardar} />
    </div>
  );
}

// ── Expediente del paciente ──────────────────────────────
export function PacienteDetalle({ usuario }) {
  const { id } = useParams();
  const [tab, setTab] = useState("ficha");
  const [examen, setExamen] = useState(false);
  const [cita, setCita] = useState(false);
  const { data, loading, error, reload } = useAsync(() => api.get(`/clinico/pacientes/${id}/historial`), [id]);
  const citas = useAsync(() => api.get(`/clinico/agenda?clienteId=${id}`), [id]);

  const puedeEscribir = usuario.rol === "doctor" || usuario.rol === "admin";

  if (loading && !data) return <Loading />;
  if (error) return <><Link to="/panel/pacientes" className="d-btn d-btn--ghost d-btn--sm"><LuArrowLeft size={16} /> Pacientes</Link><div className="d-alert d-alert--error" style={{ marginTop: 14 }}>{error}</div></>;

  const p = data.paciente;
  const tabs = [["ficha", "Ficha médica"], ["historial", "Historial"], ["odonto", "Odontograma"], ["citas", "Citas"]];

  return (
    <>
      <Link to="/panel/pacientes" className="d-btn d-btn--ghost d-btn--sm" style={{ marginBottom: 14 }}><LuArrowLeft size={16} /> Pacientes</Link>

      <div className="d-card pc-head">
        <div className="d-avatar d-avatar--lg">{iniciales(p.nombre)}</div>
        <div style={{ flex: 1, minWidth: 220 }}>
          <h1>{p.nombre}</h1>
          <div className="pc-datos">
            <span><LuMail size={14} style={{ verticalAlign: -2 }} /> {p.email}</span>
            {p.telefono && <span><LuPhone size={14} style={{ verticalAlign: -2 }} /> {p.telefono}</span>}
            {p.edad != null && <span>{p.edad} años{p.sexo ? ` · ${p.sexo}` : ""}</span>}
            {p.curp && <span><LuIdCard size={14} style={{ verticalAlign: -2 }} /> {p.curp}</span>}
          </div>
        </div>
        <button className="d-btn" onClick={() => setCita(true)}><LuCalendarPlus size={17} /> Agendar cita</button>
      </div>

      <div className="d-tabs" role="tablist" style={{ margin: "22px 0" }}>
        {tabs.map(([k, l]) => <button key={k} className="d-tab" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}
      </div>

      {tab === "ficha" && <FichaForm key={data.fichaMedica?.fechaActualizacion || "nueva"} clienteId={id} ficha={data.fichaMedica} onSaved={reload} />}

      {tab === "historial" && (
        <div className="d-stack" style={{ gap: 28 }}>
          <section className="d-stack">
            <h3>Consultas</h3>
            <ConsultasList consultas={data.consultas} />
          </section>
          <section className="d-stack">
            <div className="d-between"><h3>Exámenes clínicos</h3>{puedeEscribir && <button className="d-btn d-btn--soft d-btn--sm" onClick={() => setExamen(true)}><LuStethoscope size={15} /> Registrar examen</button>}</div>
            <ExamenesList examenes={data.examenesClinicos} />
          </section>
          <section className="d-stack">
            <h3>Tratamientos realizados</h3>
            <TratamientosList tratamientos={data.tratamientos} />
          </section>
        </div>
      )}

      {tab === "odonto" && <OdontogramaPaciente clienteId={id} editable={puedeEscribir} />}

      {tab === "citas" && (citas.loading ? <Loading /> : !citas.data?.length ? <Empty icon="📅" title="Sin citas registradas" /> : (
        <div className="d-table-wrap"><table className="d-table">
          <thead><tr><th>Fecha</th><th>Servicio</th><th>Doctor</th><th>Estado</th><th style={{ textAlign: "right" }}>Costo</th></tr></thead>
          <tbody>{[...citas.data].reverse().map((c) => (
            <tr key={c.id}><td>{fmtFechaLarga(c.fecha)} · {fmtHora(c.hora)}</td><td>{c.servicio}</td><td className="d-muted">{c.doctor}</td><td><Badge estado={c.estado} /></td><td style={{ textAlign: "right" }}>{money(c.costoTotal)}</td></tr>
          ))}</tbody>
        </table></div>
      ))}

      {examen && <NuevoExamen clienteId={id} onClose={() => setExamen(false)} onDone={() => { setExamen(false); reload(); }} />}
      {cita && <NuevaCita clienteInicial={id} onClose={() => setCita(false)} onDone={() => { setCita(false); citas.reload(); }} />}
    </>
  );
}
