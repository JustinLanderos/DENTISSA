import { useCallback, useMemo, useState } from "react";
import { NavLink } from "react-router-dom";
import { LuLogOut, LuHouse, LuKeyRound } from "react-icons/lu";
import { Logo, VistaContext, iniciales } from "./ui";
import "./shell.css";

// Estructura común del portal del paciente y del panel del personal
export default function AppShell({ items, usuario, rolLabel, onLogout, onAccount, children }) {
  const nombre = `${usuario.nombre} ${usuario.apellido || ""}`.trim();
  // vistas abiertas (antes ventanas emergentes): mientras haya una, se oculta la página y se muestra la vista
  const [host, setHost] = useState(null);
  const [activas, setActivas] = useState(0);
  const registrar = useCallback((d) => setActivas((n) => Math.max(0, n + d)), []);
  const ctx = useMemo(() => ({ host, registrar }), [host, registrar]);
  return (
    <VistaContext.Provider value={ctx}>
    <div className="shell">
      <aside className="shell-side">
        <div className="shell-brand"><Logo /></div>
        <nav className="shell-nav" aria-label="Secciones">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `shell-link${isActive ? " is-active" : ""}`}>
              <Icon size={19} /> <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="shell-user">
          <div className="d-avatar">{iniciales(nombre)}</div>
          <div className="shell-user-txt">
            <strong>{nombre}</strong>
            <span>{rolLabel}</span>
          </div>
        </div>
        <div className="shell-actions">
          {onAccount && <button className="d-btn d-btn--ghost d-btn--sm" onClick={onAccount} title="Cambiar contraseña"><LuKeyRound size={16} /></button>}
          <NavLink to="/" className="d-btn d-btn--ghost d-btn--sm"><LuHouse size={16} /> Sitio</NavLink>
          <button className="d-btn d-btn--ghost d-btn--sm" onClick={onLogout}><LuLogOut size={16} /> Salir</button>
        </div>
      </aside>

      <div className="shell-main">
        <header className="shell-top">
          <Logo />
          <div className="d-row" style={{ gap: 6 }}>
            <div className="d-avatar" style={{ width: 34, height: 34, fontSize: 12 }}>{iniciales(nombre)}</div>
            {onAccount && <button className="d-btn d-btn--ghost d-btn--sm" onClick={onAccount} aria-label="Cambiar contraseña"><LuKeyRound size={16} /></button>}
            <button className="d-btn d-btn--ghost d-btn--sm" onClick={onLogout} aria-label="Cerrar sesión"><LuLogOut size={16} /></button>
          </div>
        </header>
        <main className="shell-content">
          <div style={{ display: activas > 0 ? "none" : undefined }}>{children}</div>
          <div ref={setHost} />
        </main>
      </div>
    </div>
    </VistaContext.Provider>
  );
}

export const PageHead = ({ title, subtitle, children }) => (
  <div className="page-head">
    <div>
      <h1>{title}</h1>
      {subtitle && <p className="d-muted">{subtitle}</p>}
    </div>
    {children && <div className="d-row">{children}</div>}
  </div>
);
