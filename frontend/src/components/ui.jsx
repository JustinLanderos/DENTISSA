import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { LuArrowLeft } from "react-icons/lu";

// ── Formatos ─────────────────────────────────────────────
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MESES_LARGO = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

// "2026-11-26" → Date local (evita el desfase de zona horaria de new Date("yyyy-mm-dd"))
export const parseISO = (iso) => {
  if (!iso) return null;
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const toISO = (date) => {
  const p = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
};
export const hoyISO = () => toISO(new Date());
export const addDays = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return toISO(d); };

export const fmtFecha = (iso) => {
  const d = parseISO(iso);
  return d ? `${d.getDate()} ${MESES[d.getMonth()]} ${d.getFullYear()}` : "—";
};
export const fmtFechaLarga = (iso) => {
  const d = parseISO(iso);
  return d ? `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES_LARGO[d.getMonth()]}` : "—";
};
export const fmtHora = (hhmm) => {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  const suf = h >= 12 ? "p. m." : "a. m.";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${suf}`;
};
export const money = (n) =>
  n == null ? "—" : new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(n);
export const iniciales = (nombre = "") =>
  nombre.split(" ").filter(Boolean).slice(0, 2).map((s) => s[0]).join("").toUpperCase();

// ── Badge de estado ──────────────────────────────────────
const ETIQUETA = {
  pendiente: "Pendiente", confirmada: "Confirmada", completada: "Completada", cancelada: "Cancelada",
  vigente: "Vigente", programada: "Programada", vencida: "Vencida", inactiva: "Inactiva",
  admin: "Administrador", doctor: "Doctor", secretaria: "Secretaria", cliente: "Paciente",
};
export const Badge = ({ estado }) => (
  <span className={`d-badge d-badge--${estado}`}>{ETIQUETA[estado] || estado}</span>
);

// ── Modal ────────────────────────────────────────────────
// ── Vistas ───────────────────────────────────────────────
// Lo que antes eran ventanas emergentes ahora es una vista a pantalla completa dentro del
// panel/portal: AppShell registra un "host" y oculta la página mientras haya una vista abierta
// (la página sigue montada, así conserva filtros y posición). `Modal` se mantiene como nombre
// del componente para no tocar cada pantalla.
export const VistaContext = createContext(null);

export function Modal({ title, subtitle, onClose, children, footer, wide, compact }) {
  const ctx = useContext(VistaContext);
  const registrar = ctx?.registrar;
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose?.();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  useEffect(() => {
    registrar?.(1); window.scrollTo({ top: 0 });
    return () => registrar?.(-1);
  }, [registrar]);

  const vista = (
    <section className="vista" aria-label={title}>
      <button type="button" className="vista-back" onClick={onClose}><LuArrowLeft size={17} /> Volver</button>
      <div className={`vista-card${wide ? " vista-card--wide" : ""}${compact ? " vista-card--compact" : ""}`}>
        <header className="vista-head">
          <h1>{title}</h1>
          {subtitle && <p className="d-muted">{subtitle}</p>}
        </header>
        <div className="vista-body">{children}</div>
        {footer && <div className="vista-foot">{footer}</div>}
      </div>
    </section>
  );
  return ctx?.host ? createPortal(vista, ctx.host) : vista;
}

export function ConfirmDialog({ title, message, confirmLabel = "Confirmar", danger, loading, onConfirm, onClose }) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      compact
      footer={
        <>
          <button className="d-btn d-btn--outline" onClick={onClose}>Volver</button>
          <button className={`d-btn${danger ? " d-btn--danger" : ""}`} onClick={onConfirm} disabled={loading}>
            {loading ? "Procesando…" : confirmLabel}
          </button>
        </>
      }
    >
      <p className="d-muted">{message}</p>
    </Modal>
  );
}

// ── Carga / vacío ────────────────────────────────────────
export const Loading = () => <div className="d-loading"><div className="d-spinner" /></div>;

export const Empty = ({ icon = "🦷", title, children }) => (
  <div className="d-empty">
    <div className="d-empty-icon">{icon}</div>
    <h4>{title}</h4>
    {children && <p className="d-sm">{children}</p>}
  </div>
);

// ── Toasts ───────────────────────────────────────────────
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((text, tipo = "ok") => {
    const id = Math.random().toString(36).slice(2);
    setItems((s) => [...s, { id, text, tipo }]);
    setTimeout(() => setItems((s) => s.filter((t) => t.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="d-toasts" aria-live="polite">
        {items.map((t) => <div key={t.id} className={`d-toast d-toast--${t.tipo}`}>{t.text}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}

// ── Hook de carga de datos ───────────────────────────────
export function useAsync(fn, deps) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let vivo = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    fn()
      .then((data) => vivo && setState({ data, loading: false, error: null }))
      .catch((error) => vivo && setState({ data: null, loading: false, error: error.message }));
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  return { ...state, reload: () => setTick((t) => t + 1) };
}

export const Logo = ({ onClick, light }) => (
  <span className="d-logo" onClick={onClick} style={{ cursor: onClick ? "pointer" : "default", color: light ? "#fff" : undefined }}>
    <img src={light ? "/logo-blanco.png" : "/logo-rosa.png"} width="46" height="46" alt="" aria-hidden="true" />
    <span>Dentissa</span>
  </span>
);
