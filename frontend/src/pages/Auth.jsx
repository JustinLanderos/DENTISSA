import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import { LuArrowLeft, LuCalendarCheck, LuClipboardList, LuShieldCheck } from "react-icons/lu";
import { login, register, homeFor } from "../services/authService";
import { Logo } from "../components/ui";
import ToothArt from "../components/ToothArt";
import "./auth.css";

const hoy = () => new Date().toISOString().slice(0, 10);
// Solo se aceptan rutas internas en ?next= (evita redirecciones a otros sitios)
const rutaSegura = (n) => (n && n.startsWith("/") && !n.startsWith("//") ? n : null);

export default function Auth({ modo, usuario, setUsuario }) {
  const esLogin = modo === "login";
  const navigate = useNavigate();
  const { state } = useLocation();
  const [params] = useSearchParams();
  const next = rutaSegura(params.get("next"));
  const mensaje = state?.mensaje;

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [verPass, setVerPass] = useState(false);
  const [f, setF] = useState({ nombre: "", apellido: "", email: "", telefono: "", fechaNacimiento: "", sexo: "", password: "", confirmar: "" });
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  if (usuario) return <Navigate to={next || homeFor(usuario.rol)} replace />;

  const otra = `${esLogin ? "/registro" : "/login"}${next ? `?next=${encodeURIComponent(next)}` : ""}`;

  const enviar = async (e) => {
    e.preventDefault(); setError("");
    if (!esLogin) {
      if (f.password.length < 6) return setError("La contraseña debe tener al menos 6 caracteres");
      if (f.password !== f.confirmar) return setError("Las contraseñas no coinciden");
    }
    setLoading(true);
    try {
      if (!esLogin) await register({ ...f });
      const u = await login(f.email.trim(), f.password);
      setUsuario(u);
      navigate(u.rol === "cliente" && next ? next : homeFor(u.rol), { replace: true });
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  const pass = (id, label, key, auto) => (
    <div className="d-field">
      <label htmlFor={id}>{label}</label>
      <div className="auth-pass">
        <input id={id} className="d-input" type={verPass ? "text" : "password"} required autoComplete={auto} value={f[key]} onChange={set(key)}
          placeholder={!esLogin && key === "password" ? "Mínimo 6 caracteres" : ""} />
        <button type="button" className="auth-eye" onClick={() => setVerPass(!verPass)} aria-label={verPass ? "Ocultar contraseña" : "Mostrar contraseña"}>
          {verPass ? <FaEyeSlash /> : <FaEye />}
        </button>
      </div>
    </div>
  );

  return (
    <div className="au">
      {/* Panel de marca */}
      <aside className="au-brand" aria-hidden="true">
        <span className="au-orb au-orb--1" /><span className="au-orb au-orb--2" /><span className="au-orb au-orb--3" />
        <div className="au-brand-in">
          <Logo light />
          <div className="au-tooth-wrap"><ToothArt size={190} className="au-tooth" /></div>
          <h2>{esLogin ? "Qué gusto verte de nuevo." : "Tu sonrisa, en tus manos."}</h2>
          <ul>
            <li style={{ "--i": 0 }}><LuCalendarCheck /> Agenda tus citas en línea</li>
            <li style={{ "--i": 1 }}><LuClipboardList /> Consulta tu historial clínico</li>
            <li style={{ "--i": 2 }}><LuShieldCheck /> Revisa tu odontograma cuando quieras</li>
          </ul>
        </div>
      </aside>

      {/* Formulario */}
      <main className="au-main">
        <Link to="/" className="au-back"><LuArrowLeft size={16} /> Volver al inicio</Link>
        <div className="au-card" key={modo}>
          <div className="au-logo-m"><Logo /></div>
          <h1>{esLogin ? "Iniciar sesión" : "Crea tu cuenta"}</h1>
          <p className="d-muted au-sub">
            {esLogin ? "Entra para ver tus citas y tu expediente." : "Necesitas una cuenta para agendar citas y consultar tu historial clínico."}
          </p>

          {mensaje && <div className="d-alert d-alert--info">{mensaje}</div>}

          <form onSubmit={enviar} className="d-stack">
            {!esLogin && (
              <>
                <div className="d-grid-2">
                  <div className="d-field"><label htmlFor="r-nombre">Nombre *</label><input id="r-nombre" className="d-input" required maxLength={100} autoComplete="given-name" value={f.nombre} onChange={set("nombre")} /></div>
                  <div className="d-field"><label htmlFor="r-apellido">Apellido *</label><input id="r-apellido" className="d-input" required maxLength={100} autoComplete="family-name" value={f.apellido} onChange={set("apellido")} /></div>
                </div>
                <div className="d-grid-2">
                  <div className="d-field"><label htmlFor="r-tel">Teléfono</label><input id="r-tel" className="d-input" type="tel" maxLength={20} autoComplete="tel" value={f.telefono} onChange={set("telefono")} placeholder="742 000 0000" /></div>
                  <div className="d-field"><label htmlFor="r-nac">Fecha de nacimiento</label><input id="r-nac" className="d-input" type="date" max={hoy()} value={f.fechaNacimiento} onChange={set("fechaNacimiento")} /></div>
                </div>
                <div className="d-field"><label htmlFor="r-sexo">Sexo</label>
                  <select id="r-sexo" className="d-select" value={f.sexo} onChange={set("sexo")}>
                    <option value="">Prefiero no indicar</option><option value="Femenino">Femenino</option><option value="Masculino">Masculino</option><option value="Otro">Otro</option>
                  </select></div>
              </>
            )}
            <div className="d-field"><label htmlFor="a-email">Correo electrónico *</label>
              <input id="a-email" className="d-input" type="email" required maxLength={150} autoComplete="email" value={f.email} onChange={set("email")} placeholder="correo@ejemplo.com" /></div>
            {pass("a-pass", "Contraseña *", "password", esLogin ? "current-password" : "new-password")}
            {!esLogin && pass("a-pass2", "Confirmar contraseña *", "confirmar", "new-password")}

            {error && <div className="d-alert d-alert--error" role="alert">{error}</div>}

            <button className="d-btn d-btn--lg d-btn--block au-submit" type="submit" disabled={loading}>
              {loading ? "Un momento…" : esLogin ? "Entrar" : "Crear mi cuenta"}
            </button>
          </form>

          <p className="au-switch">
            {esLogin ? "¿Aún no tienes cuenta?" : "¿Ya tienes cuenta?"} <Link to={otra} state={state}>{esLogin ? "Crear cuenta" : "Iniciar sesión"}</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
