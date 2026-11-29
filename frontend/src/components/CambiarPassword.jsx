import { useState } from "react";
import { Modal, useToast } from "./ui";
import { api } from "../services/api";

export default function CambiarPassword({ onClose }) {
  const toast = useToast();
  const [f, setF] = useState({ actual: "", nueva: "", repetir: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  const enviar = async (e) => {
    e.preventDefault(); setError("");
    if (f.nueva !== f.repetir) return setError("Las contraseñas nuevas no coinciden");
    setBusy(true);
    try {
      await api.post("/auth/change-password", { passwordActual: f.actual, passwordNueva: f.nueva });
      toast("Contraseña actualizada");
      onClose();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <Modal title="Cambiar contraseña" onClose={onClose}>
      <form className="d-stack" onSubmit={enviar} style={{ paddingBottom: 18 }}>
        <div className="d-field"><label htmlFor="cp-a">Contraseña actual</label>
          <input id="cp-a" className="d-input" type="password" required autoComplete="current-password" value={f.actual} onChange={set("actual")} /></div>
        <div className="d-field"><label htmlFor="cp-n">Contraseña nueva</label>
          <input id="cp-n" className="d-input" type="password" required minLength={6} autoComplete="new-password" value={f.nueva} onChange={set("nueva")} />
          <span className="d-hint">Mínimo 6 caracteres para pacientes y 8 para el personal.</span></div>
        <div className="d-field"><label htmlFor="cp-r">Repite la contraseña nueva</label>
          <input id="cp-r" className="d-input" type="password" required autoComplete="new-password" value={f.repetir} onChange={set("repetir")} /></div>
        {error && <div className="d-alert d-alert--error" role="alert">{error}</div>}
        <div className="d-row" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="d-btn d-btn--outline" onClick={onClose}>Cancelar</button>
          <button className="d-btn" disabled={busy}>{busy ? "Guardando…" : "Actualizar"}</button>
        </div>
      </form>
    </Modal>
  );
}
