import { useMemo, useState } from "react";
import { LuPlus, LuPencil, LuTrash2, LuClock, LuFolderPlus } from "react-icons/lu";
import { PageHead } from "../../components/AppShell";
import ToothArt from "../../components/ToothArt";
import { ConfirmDialog, Empty, Loading, Modal, money, useAsync, useToast } from "../../components/ui";
import { api } from "../../services/api";

function CategoriaModal({ onClose, onDone }) {
  const toast = useToast();
  const [nombre, setNombre] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const guardar = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    try { const c = await api.post("/servicios/categorias", { nombre }); toast("Categoría creada"); onDone(c); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <Modal title="Nueva categoría" onClose={onClose}>
      <form className="d-stack" onSubmit={guardar} style={{ paddingBottom: 18 }}>
        <div className="d-field"><label htmlFor="cat-n">Nombre</label>
          <input id="cat-n" className="d-input" required maxLength={100} autoFocus value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Ortodoncia" /></div>
        {error && <div className="d-alert d-alert--error">{error}</div>}
        <div className="d-row" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="d-btn d-btn--outline" onClick={onClose}>Cancelar</button>
          <button className="d-btn" disabled={busy}>{busy ? "Guardando…" : "Crear"}</button>
        </div>
      </form>
    </Modal>
  );
}

function ServicioForm({ servicio, categorias, onClose, onDone, onNuevaCategoria }) {
  const toast = useToast();
  const [f, setF] = useState({
    categoriaId: servicio?.categoriaId ?? categorias[0]?.id ?? "", nombre: servicio?.nombre ?? "", descripcion: servicio?.descripcion ?? "",
    precio: servicio?.precio ?? "", duracion: servicio?.duracion ?? 30, imagen: servicio?.imagen ?? "", disponible: servicio?.disponible ?? true,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  const guardar = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    const body = { ...f, categoriaId: Number(f.categoriaId), precio: Number(f.precio), duracion: f.duracion === "" ? null : Number(f.duracion), imagen: f.imagen || null };
    try {
      if (servicio) await api.put(`/servicios/${servicio.id}`, body); else await api.post("/servicios", body);
      toast(servicio ? "Servicio actualizado" : "Servicio creado"); onDone();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <Modal title={servicio ? "Editar servicio" : "Nuevo servicio"} onClose={onClose} wide>
      <form id="sv" className="d-stack" onSubmit={guardar}>
        <div className="d-grid-2">
          <div className="d-field"><label htmlFor="sv-n">Nombre *</label><input id="sv-n" className="d-input" required maxLength={100} value={f.nombre} onChange={set("nombre")} /></div>
          <div className="d-field"><label htmlFor="sv-c">Categoría *</label>
            <div className="d-row" style={{ flexWrap: "nowrap" }}>
              <select id="sv-c" className="d-select" required value={f.categoriaId} onChange={set("categoriaId")}>
                {categorias.length === 0 && <option value="">Crea una categoría primero</option>}
                {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
              <button type="button" className="d-btn d-btn--outline" onClick={onNuevaCategoria} title="Nueva categoría"><LuFolderPlus size={16} /></button>
            </div></div>
          <div className="d-field"><label htmlFor="sv-p">Precio (MXN) *</label><input id="sv-p" className="d-input" type="number" required min="1" step="0.01" value={f.precio} onChange={set("precio")} /></div>
          <div className="d-field"><label htmlFor="sv-d">Duración (minutos)</label><input id="sv-d" className="d-input" type="number" min="15" max="480" step="15" value={f.duracion} onChange={set("duracion")} />
            <span className="d-hint">Define cuánto bloquea la agenda del doctor.</span></div>
        </div>
        <div className="d-field"><label htmlFor="sv-ds">Descripción</label><textarea id="sv-ds" className="d-textarea" rows={3} maxLength={500} value={f.descripcion} onChange={set("descripcion")} /></div>
        <div className="d-field"><label htmlFor="sv-i">Imagen (URL, opcional)</label><input id="sv-i" className="d-input" type="url" maxLength={500} placeholder="https://…" value={f.imagen} onChange={set("imagen")} /></div>
        <label className="d-switch"><input type="checkbox" checked={f.disponible} onChange={(e) => setF((s) => ({ ...s, disponible: e.target.checked }))} /> Disponible para agendar</label>
        {error && <div className="d-alert d-alert--error">{error}</div>}
      </form>
      <div className="d-row" style={{ justifyContent: "flex-end", paddingBottom: 18 }}>
        <button className="d-btn d-btn--outline" onClick={onClose}>Cancelar</button>
        <button className="d-btn" form="sv" disabled={busy || !f.categoriaId}>{busy ? "Guardando…" : "Guardar"}</button>
      </div>
    </Modal>
  );
}

export default function Servicios() {
  const toast = useToast();
  const servicios = useAsync(() => api.get("/servicios"), []);
  const categorias = useAsync(() => api.get("/servicios/categorias"), []);
  const [cat, setCat] = useState("todas");
  const [form, setForm] = useState(null);       // {} nuevo | servicio
  const [nuevaCat, setNuevaCat] = useState(false);
  const [borrar, setBorrar] = useState(null);
  const [busy, setBusy] = useState(false);

  const lista = useMemo(() => (servicios.data || []).filter((s) => cat === "todas" || s.categoriaId === cat), [servicios.data, cat]);
  const recargar = () => { servicios.reload(); categorias.reload(); };

  const alternar = async (s) => {
    try { await api.patch(`/servicios/${s.id}/disponible`); servicios.reload(); }
    catch (e) { toast(e.message, "error"); }
  };
  const eliminar = async () => {
    setBusy(true);
    try { await api.del(`/servicios/${borrar.id}`); toast("Servicio eliminado"); setBorrar(null); recargar(); }
    catch (e) { toast(e.message, "error"); setBorrar(null); }
    finally { setBusy(false); }
  };

  return (
    <>
      <PageHead title="Servicios" subtitle="Catálogo que ven los pacientes al agendar.">
        <button className="d-btn d-btn--outline" onClick={() => setNuevaCat(true)}><LuFolderPlus size={17} /> Categoría</button>
        <button className="d-btn" onClick={() => setForm({})}><LuPlus size={17} /> Nuevo servicio</button>
      </PageHead>

      <div className="d-row" style={{ marginBottom: 20, gap: 8 }}>
        {[{ id: "todas", nombre: "Todas" }, ...(categorias.data || [])].map((c) => (
          <button key={c.id} className="d-btn d-btn--sm" onClick={() => setCat(c.id)}
            style={cat === c.id ? {} : { background: "var(--surface)", color: "var(--ink-2)", border: "1.5px solid var(--line-2)" }}>{c.nombre}</button>
        ))}
      </div>

      {servicios.loading ? <Loading /> : servicios.error ? <div className="d-alert d-alert--error">{servicios.error}</div> : lista.length === 0 ? (
        <Empty icon="🦷" title="Sin servicios">Crea el primero con «Nuevo servicio».</Empty>
      ) : (
        <div className="d-grid-auto" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(290px,1fr))" }}>
          {lista.map((s) => (
            <article key={s.id} className="d-card sv-card" style={{ opacity: s.disponible ? 1 : .7 }}>
              <div className="sv-img">{s.imagen ? <img src={s.imagen} alt="" /> : <ToothArt size={56} />}</div>
              <div className="d-between"><span className="d-xs d-muted">{s.categoria}</span>{s.descuento > 0 && <span className="d-chip-off">-{s.descuento}%</span>}</div>
              <h3>{s.nombre}</h3>
              {s.descripcion && <p className="d-muted d-sm lp-clamp">{s.descripcion}</p>}
              <div className="d-between" style={{ marginTop: "auto" }}>
                <div>
                  <div className="lp-price">{s.descuento > 0 && <span className="d-price-old">{money(s.precio)}</span>}{money(s.precioFinal)}</div>
                  {s.duracion && <span className="d-muted d-xs"><LuClock size={12} style={{ verticalAlign: -1 }} /> {s.duracion} min</span>}
                </div>
                <label className="d-switch"><input type="checkbox" checked={s.disponible} onChange={() => alternar(s)} aria-label={`Disponible: ${s.nombre}`} /> {s.disponible ? "Activo" : "Oculto"}</label>
              </div>
              <div className="d-row" style={{ justifyContent: "flex-end", gap: 4 }}>
                <button className="d-btn d-btn--ghost d-btn--sm" onClick={() => setForm(s)}><LuPencil size={15} /> Editar</button>
                <button className="d-btn d-btn--ghost d-btn--sm" onClick={() => setBorrar(s)} aria-label={`Eliminar ${s.nombre}`}><LuTrash2 size={15} /></button>
              </div>
            </article>
          ))}
        </div>
      )}

      {form && !nuevaCat && <ServicioForm servicio={form.id ? form : null} categorias={categorias.data || []} onClose={() => setForm(null)}
        onDone={() => { setForm(null); recargar(); }} onNuevaCategoria={() => setNuevaCat(true)} />}
      {nuevaCat && <CategoriaModal onClose={() => setNuevaCat(false)} onDone={() => { setNuevaCat(false); categorias.reload(); }} />}
      {borrar && <ConfirmDialog title={`¿Eliminar «${borrar.nombre}»?`} danger confirmLabel="Eliminar" loading={busy}
        message="Si ya tiene citas registradas no se podrá eliminar; en ese caso ocúltalo con el interruptor."
        onClose={() => setBorrar(null)} onConfirm={eliminar} />}
    </>
  );
}
