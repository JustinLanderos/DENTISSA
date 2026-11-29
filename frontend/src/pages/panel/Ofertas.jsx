import { useState } from "react";
import { LuPlus, LuPencil, LuTrash2, LuPower } from "react-icons/lu";
import { PageHead } from "../../components/AppShell";
import { Badge, ConfirmDialog, Empty, Loading, Modal, fmtFecha, hoyISO, addDays, money, useAsync, useToast } from "../../components/ui";
import { api } from "../../services/api";

function OfertaForm({ oferta, servicios, onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({
    servicioId: oferta?.servicioId ?? "", descuento: oferta?.descuento ?? 10,
    fechaInicio: oferta?.fechaInicio ?? hoyISO(), fechaFin: oferta?.fechaFin ?? addDays(hoyISO(), 30), activa: oferta?.activa ?? true,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const srv = servicios.find((s) => s.id === Number(f.servicioId));
  const final = srv ? srv.precio - (srv.precio * Number(f.descuento || 0)) / 100 : null;

  const guardar = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    const body = { ...f, servicioId: Number(f.servicioId), descuento: Number(f.descuento) };
    try {
      if (oferta) await api.put(`/ofertas/${oferta.id}`, body); else await api.post("/ofertas", body);
      toast(oferta ? "Oferta actualizada" : "Oferta creada"); onDone();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <Modal title={oferta ? "Editar oferta" : "Nueva oferta"} subtitle="El descuento se aplica solo a las citas agendadas durante la vigencia." onClose={onClose}>
      <form id="of" className="d-stack" onSubmit={guardar}>
        <div className="d-field"><label htmlFor="of-s">Servicio *</label>
          <select id="of-s" className="d-select" required value={f.servicioId} onChange={set("servicioId")}>
            <option value="">Elegir…</option>
            {servicios.map((s) => <option key={s.id} value={s.id}>{s.nombre} · {money(s.precio)}</option>)}
          </select></div>
        <div className="d-field" style={{ maxWidth: 200 }}><label htmlFor="of-d">Descuento (%) *</label>
          <input id="of-d" className="d-input" type="number" required min="1" max="100" step="0.5" value={f.descuento} onChange={set("descuento")} /></div>
        {final != null && <div className="d-alert d-alert--info">Precio con oferta: <strong>{money(final)}</strong> <span className="d-price-old">{money(srv.precio)}</span></div>}
        <div className="d-grid-2">
          <div className="d-field"><label htmlFor="of-i">Inicia *</label><input id="of-i" className="d-input" type="date" required value={f.fechaInicio} onChange={set("fechaInicio")} /></div>
          <div className="d-field"><label htmlFor="of-f">Termina (incluido) *</label><input id="of-f" className="d-input" type="date" required min={f.fechaInicio} value={f.fechaFin} onChange={set("fechaFin")} /></div>
        </div>
        <label className="d-switch"><input type="checkbox" checked={f.activa} onChange={(e) => setF((s) => ({ ...s, activa: e.target.checked }))} /> Oferta activa</label>
        {error && <div className="d-alert d-alert--error">{error}</div>}
      </form>
      <div className="d-row" style={{ justifyContent: "flex-end", paddingBottom: 18 }}>
        <button className="d-btn d-btn--outline" onClick={onClose}>Cancelar</button>
        <button className="d-btn" form="of" disabled={busy}>{busy ? "Guardando…" : "Guardar"}</button>
      </div>
    </Modal>
  );
}

export default function Ofertas() {
  const toast = useToast();
  const ofertas = useAsync(() => api.get("/ofertas"), []);
  const servicios = useAsync(() => api.get("/servicios"), []);
  const [form, setForm] = useState(null);
  const [borrar, setBorrar] = useState(null);
  const [busy, setBusy] = useState(false);

  const alternar = async (o) => {
    try { await api.patch(`/ofertas/${o.id}/activa`); ofertas.reload(); } catch (e) { toast(e.message, "error"); }
  };
  const eliminar = async () => {
    setBusy(true);
    try { await api.del(`/ofertas/${borrar.id}`); toast("Oferta eliminada"); setBorrar(null); ofertas.reload(); }
    catch (e) { toast(e.message, "error"); setBorrar(null); }
    finally { setBusy(false); }
  };

  const vigentes = (ofertas.data || []).filter((o) => o.estado === "vigente").length;

  return (
    <>
      <PageHead title="Ofertas" subtitle={ofertas.data ? `${vigentes} vigente${vigentes === 1 ? "" : "s"} ahora mismo.` : "Descuentos por servicio y fechas."}>
        <button className="d-btn" onClick={() => setForm({})}><LuPlus size={17} /> Nueva oferta</button>
      </PageHead>

      {ofertas.loading || servicios.loading ? <Loading /> : ofertas.error ? <div className="d-alert d-alert--error">{ofertas.error}</div> : ofertas.data.length === 0 ? (
        <Empty icon="🏷️" title="Aún no hay ofertas">Crea una para que los pacientes vean el descuento al agendar.</Empty>
      ) : (
        <div className="d-table-wrap"><table className="d-table">
          <thead><tr><th>Servicio</th><th>Descuento</th><th>Precio</th><th>Vigencia</th><th>Estado</th><th>Citas</th><th /></tr></thead>
          <tbody>{ofertas.data.map((o) => (
            <tr key={o.id}>
              <td><strong>{o.servicio}</strong></td>
              <td><span className="d-chip-off">-{o.descuento}%</span></td>
              <td><span className="d-price-old">{money(o.precioServicio)}</span><strong>{money(o.precioFinal)}</strong></td>
              <td className="d-muted">{fmtFecha(o.fechaInicio)} – {fmtFecha(o.fechaFin)}</td>
              <td><Badge estado={o.estado} /></td>
              <td>{o.citas}</td>
              <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                <button className="d-btn d-btn--ghost d-btn--sm" onClick={() => alternar(o)} title={o.activa ? "Desactivar" : "Activar"}><LuPower size={15} /></button>
                <button className="d-btn d-btn--ghost d-btn--sm" onClick={() => setForm(o)} aria-label="Editar"><LuPencil size={15} /></button>
                <button className="d-btn d-btn--ghost d-btn--sm" onClick={() => setBorrar(o)} aria-label="Eliminar"><LuTrash2 size={15} /></button>
              </td>
            </tr>
          ))}</tbody>
        </table></div>
      )}

      {form && <OfertaForm oferta={form.id ? form : null} servicios={(servicios.data || []).filter((s) => s.disponible || s.id === form.servicioId)}
        onClose={() => setForm(null)} onDone={() => { setForm(null); ofertas.reload(); }} />}
      {borrar && <ConfirmDialog title={`¿Eliminar la oferta de ${borrar.servicio}?`} danger confirmLabel="Eliminar" loading={busy}
        message="Si ya se aplicó a citas no se podrá eliminar; desactívala en su lugar." onClose={() => setBorrar(null)} onConfirm={eliminar} />}
    </>
  );
}
