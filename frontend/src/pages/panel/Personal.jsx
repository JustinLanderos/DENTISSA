import { useState } from "react";
import { LuUserPlus, LuTrash2, LuStethoscope, LuHeadset, LuShieldCheck, LuRefreshCw } from "react-icons/lu";
import { PageHead } from "../../components/AppShell";
import { ConfirmDialog, Empty, Loading, Modal, iniciales, useAsync, useToast, Badge } from "../../components/ui";
import { api } from "../../services/api";

const ESPECIALIDADES = ["Odontología general", "Ortodoncia", "Endodoncia", "Periodoncia", "Odontopediatría", "Cirugía maxilofacial", "Prostodoncia", "Implantología", "Estética dental"];

const genPass = () => {
  const a = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const r = crypto.getRandomValues(new Uint32Array(12));
  return Array.from(r, (x) => a[x % a.length]).join("") + "!";
};

// Datos de acceso: iguales para todos los roles
function CuentaFields({ f, set }) {
  return (
    <>
      <p className="pe-sec">Datos de acceso</p>
      <div className="d-grid-2">
        <div className="d-field"><label htmlFor="u-n">Nombre *</label><input id="u-n" className="d-input" required maxLength={100} value={f.nombre} onChange={set("nombre")} /></div>
        <div className="d-field"><label htmlFor="u-a">Apellido *</label><input id="u-a" className="d-input" required maxLength={100} value={f.apellido} onChange={set("apellido")} /></div>
        <div className="d-field"><label htmlFor="u-e">Correo *</label><input id="u-e" className="d-input" type="email" required maxLength={150} value={f.email} onChange={set("email")} /></div>
        <div className="d-field"><label htmlFor="u-t">Teléfono</label><input id="u-t" className="d-input" type="tel" maxLength={20} value={f.telefono} onChange={set("telefono")} /></div>
      </div>
      <div className="d-field">
        <label htmlFor="u-p">Contraseña inicial *</label>
        <div className="pe-pass">
          <input id="u-p" className="d-input" required minLength={8} autoComplete="off" value={f.password} onChange={set("password")} />
          <button type="button" className="d-btn d-btn--outline" onClick={() => set("password")({ target: { value: genPass() } })}><LuRefreshCw size={15} /> Generar</button>
        </div>
        <span className="d-hint">Mínimo 8 caracteres. Compártela de forma segura; la persona podrá cambiarla desde «Cuenta».</span>
      </div>
    </>
  );
}

const cuentaVacia = { nombre: "", apellido: "", email: "", telefono: "", password: "" };

// ── Alta de doctor ───────────────────────────────────────
function NuevoDoctor({ onClose, onDone }) {
  const toast = useToast();
  const cat = useAsync(() => api.get("/clinico/catalogos"), []);
  const [f, setF] = useState({ ...cuentaVacia, titulo: "Dr.", especialidad: "", cedulaProfesional: "", descripcion: "", foto: "", serviciosIds: [] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const toggleServ = (id) => setF((s) => ({ ...s, serviciosIds: s.serviciosIds.includes(id) ? s.serviciosIds.filter((x) => x !== id) : [...s.serviciosIds, id] }));

  const guardar = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    try { await api.post("/Usuarios", { ...f, rol: "doctor" }); toast("Doctor dado de alta"); onDone(); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <Modal title="Nuevo doctor" subtitle="Registro profesional: cédula, especialidad y servicios que atiende." onClose={onClose} wide>
      <form id="nd" className="d-stack" onSubmit={guardar}>
        <CuentaFields f={f} set={set} />
        <p className="pe-sec">Datos profesionales</p>
        <div className="d-grid-3">
          <div className="d-field"><label htmlFor="d-ti">Título</label>
            <select id="d-ti" className="d-select" value={f.titulo} onChange={set("titulo")}><option>Dr.</option><option>Dra.</option><option>C.D.</option><option>Esp.</option></select></div>
          <div className="d-field"><label htmlFor="d-es">Especialidad *</label>
            <input id="d-es" className="d-input" list="especialidades" required maxLength={100} value={f.especialidad} onChange={set("especialidad")} />
            <datalist id="especialidades">{ESPECIALIDADES.map((x) => <option key={x} value={x} />)}</datalist></div>
          <div className="d-field"><label htmlFor="d-ce">Cédula profesional *</label>
            <input id="d-ce" className="d-input" required maxLength={20} value={f.cedulaProfesional} onChange={set("cedulaProfesional")} /></div>
        </div>
        <div className="d-field"><label htmlFor="d-de">Presentación (se muestra en el sitio)</label>
          <textarea id="d-de" className="d-textarea" rows={2} maxLength={500} value={f.descripcion} onChange={set("descripcion")} /></div>
        <div className="d-field"><label htmlFor="d-fo">Foto (URL, opcional)</label>
          <input id="d-fo" className="d-input" type="url" maxLength={500} placeholder="https://…" value={f.foto} onChange={set("foto")} /></div>
        <div className="d-field">
          <span className="d-label">Servicios que atiende</span>
          {cat.loading ? <Loading /> : !cat.data?.servicios?.length ? <span className="d-hint">Aún no hay servicios en el catálogo.</span> : (
            <div className="pe-servicios">
              {cat.data.servicios.map((s) => (
                <label key={s.id} className="d-check"><input type="checkbox" checked={f.serviciosIds.includes(s.id)} onChange={() => toggleServ(s.id)} /> {s.nombre}</label>
              ))}
            </div>
          )}
          <span className="d-hint">Si no marcas ninguno, podrá recibir cualquier servicio.</span>
        </div>
        {error && <div className="d-alert d-alert--error">{error}</div>}
      </form>
      <div className="d-row" style={{ justifyContent: "flex-end", paddingBottom: 18 }}>
        <button className="d-btn d-btn--outline" onClick={onClose}>Cancelar</button>
        <button className="d-btn" form="nd" disabled={busy}>{busy ? "Guardando…" : "Dar de alta"}</button>
      </div>
    </Modal>
  );
}

// ── Alta de secretaria ───────────────────────────────────
function NuevaSecretaria({ onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({ ...cuentaVacia, turno: "matutino", fechaIngreso: new Date().toISOString().slice(0, 10), extension: "", numeroEmpleado: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  const guardar = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    try { await api.post("/Usuarios", { ...f, fechaIngreso: f.fechaIngreso || null, rol: "secretaria" }); toast("Secretaria dada de alta"); onDone(); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <Modal title="Nueva secretaria" subtitle="Registro laboral: turno, fecha de ingreso y datos de contacto interno." onClose={onClose} wide>
      <form id="ns" className="d-stack" onSubmit={guardar}>
        <CuentaFields f={f} set={set} />
        <p className="pe-sec">Datos laborales</p>
        <div className="d-grid-2">
          <div className="d-field"><label htmlFor="s-tu">Turno *</label>
            <select id="s-tu" className="d-select" value={f.turno} onChange={set("turno")}><option value="matutino">Matutino</option><option value="vespertino">Vespertino</option><option value="mixto">Mixto</option></select></div>
          <div className="d-field"><label htmlFor="s-fi">Fecha de ingreso</label><input id="s-fi" className="d-input" type="date" value={f.fechaIngreso} onChange={set("fechaIngreso")} /></div>
          <div className="d-field"><label htmlFor="s-ex">Extensión</label><input id="s-ex" className="d-input" maxLength={10} value={f.extension} onChange={set("extension")} /></div>
          <div className="d-field"><label htmlFor="s-ne">Número de empleado</label><input id="s-ne" className="d-input" maxLength={20} value={f.numeroEmpleado} onChange={set("numeroEmpleado")} /></div>
        </div>
        {error && <div className="d-alert d-alert--error">{error}</div>}
      </form>
      <div className="d-row" style={{ justifyContent: "flex-end", paddingBottom: 18 }}>
        <button className="d-btn d-btn--outline" onClick={onClose}>Cancelar</button>
        <button className="d-btn" form="ns" disabled={busy}>{busy ? "Guardando…" : "Dar de alta"}</button>
      </div>
    </Modal>
  );
}

// ── Alta de administrador ────────────────────────────────
function NuevoAdmin({ onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState(cuentaVacia);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const guardar = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    try { await api.post("/Usuarios", { ...f, rol: "admin" }); toast("Administrador creado"); onDone(); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <Modal title="Nuevo administrador" subtitle="Tendrá acceso total al sistema. Créalo solo para personas de confianza." onClose={onClose} wide>
      <form id="na" className="d-stack" onSubmit={guardar}>
        <CuentaFields f={f} set={set} />
        {error && <div className="d-alert d-alert--error">{error}</div>}
      </form>
      <div className="d-row" style={{ justifyContent: "flex-end", paddingBottom: 18 }}>
        <button className="d-btn d-btn--outline" onClick={onClose}>Cancelar</button>
        <button className="d-btn" form="na" disabled={busy}>{busy ? "Guardando…" : "Crear administrador"}</button>
      </div>
    </Modal>
  );
}

const TABS = {
  doctor:     { label: "Doctores",        nuevo: "Nuevo doctor",        icon: LuStethoscope, Form: NuevoDoctor },
  secretaria: { label: "Secretarias",     nuevo: "Nueva secretaria",    icon: LuHeadset,     Form: NuevaSecretaria },
  admin:      { label: "Administradores", nuevo: "Nuevo administrador", icon: LuShieldCheck, Form: NuevoAdmin },
};

export default function Personal({ usuario }) {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => api.get("/Usuarios"), []);
  const [tab, setTab] = useState("doctor");
  const [alta, setAlta] = useState(false);
  const [borrar, setBorrar] = useState(null);
  const [busy, setBusy] = useState(false);

  const lista = (data || []).filter((u) => u.rol === tab);
  const { Form } = TABS[tab];

  const eliminar = async () => {
    setBusy(true);
    try { await api.del(`/Usuarios/${borrar.id}`); toast("Usuario eliminado"); setBorrar(null); reload(); }
    catch (e) { toast(e.message, "error"); setBorrar(null); }
    finally { setBusy(false); }
  };

  return (
    <>
      <PageHead title="Personal" subtitle="Da de alta a doctores y secretarias. Cada puesto tiene su propio registro.">
        <button className="d-btn" onClick={() => setAlta(true)}><LuUserPlus size={17} /> {TABS[tab].nuevo}</button>
      </PageHead>

      <div className="d-tabs" role="tablist" style={{ marginBottom: 20 }}>
        {Object.entries(TABS).map(([k, t]) => (
          <button key={k} className="d-tab" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
            {t.label} <span className="d-muted">{(data || []).filter((u) => u.rol === k).length}</span>
          </button>
        ))}
      </div>

      {loading ? <Loading /> : error ? <div className="d-alert d-alert--error">{error}</div> : lista.length === 0 ? (
        <Empty icon="👥" title={`Aún no hay ${TABS[tab].label.toLowerCase()}`}>Usa el botón «{TABS[tab].nuevo}» para registrar el primero.</Empty>
      ) : (
        <div className="d-table-wrap">
          <table className="d-table">
            <thead><tr><th>Nombre</th><th>{tab === "doctor" ? "Especialidad y cédula" : tab === "secretaria" ? "Turno" : "Rol"}</th><th>Contacto</th><th>Alta</th><th /></tr></thead>
            <tbody>
              {lista.map((u) => (
                <tr key={u.id}>
                  <td><div className="pc-nombre"><div className="d-avatar">{iniciales(`${u.nombre} ${u.apellido}`)}</div><div><strong>{u.nombre} {u.apellido}</strong><span className="d-muted d-xs">#{u.id}</span></div></div></td>
                  <td>{u.detalle ? <span style={{ textTransform: tab === "secretaria" ? "capitalize" : "none" }}>{u.detalle}</span> : <Badge estado={u.rol} />}</td>
                  <td><div>{u.email}</div><div className="d-muted d-sm">{u.telefono || "—"}</div></td>
                  <td className="d-muted">{u.fechaRegistro}</td>
                  <td style={{ textAlign: "right" }}>
                    {tab === "admin" && u.email === usuario.email ? <span className="d-muted d-xs">Tú</span> : (
                      <button className="d-btn d-btn--ghost d-btn--sm" aria-label={`Eliminar a ${u.nombre}`} onClick={() => setBorrar(u)}><LuTrash2 size={16} /></button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {alta && <Form onClose={() => setAlta(false)} onDone={() => { setAlta(false); reload(); }} />}
      {borrar && (
        <ConfirmDialog title={`¿Eliminar a ${borrar.nombre} ${borrar.apellido}?`} danger confirmLabel="Eliminar" loading={busy}
          message="Perderá el acceso al sistema. Si tiene citas o expedientes registrados, no se podrá eliminar."
          onClose={() => setBorrar(null)} onConfirm={eliminar} />
      )}
    </>
  );
}
