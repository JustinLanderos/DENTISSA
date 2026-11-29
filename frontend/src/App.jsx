import { useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { getUsuario, clearSession, homeFor } from "./services/authService";
import { ToastProvider } from "./components/ui";
import Landing from "./pages/Landing";
import Auth from "./pages/Auth";
import Portal from "./pages/portal/Portal";
import Panel from "./pages/panel/Panel";
import "./styles/theme.css";

const STAFF = ["admin", "secretaria", "doctor"];

// Solo deja pasar a los roles indicados; si no, manda a donde sí corresponde
function Protegida({ usuario, roles, children }) {
  if (!usuario) return <Navigate to="/login" replace />;
  if (!roles.includes(usuario.rol)) return <Navigate to={homeFor(usuario.rol)} replace />;
  return children;
}

export default function App() {
  const [usuario, setUsuario] = useState(getUsuario());

  useEffect(() => {
    const expirada = () => { clearSession(); setUsuario(null); };
    window.addEventListener("session-expired", expirada);
    return () => window.removeEventListener("session-expired", expirada);
  }, []);

  return (
    <ToastProvider>
      <Routes>
        <Route path="/" element={<Landing usuario={usuario} setUsuario={setUsuario} />} />
        <Route path="/login" element={<Auth modo="login" usuario={usuario} setUsuario={setUsuario} />} />
        <Route path="/registro" element={<Auth modo="registro" usuario={usuario} setUsuario={setUsuario} />} />
        <Route path="/portal/*" element={<Protegida usuario={usuario} roles={["cliente"]}><Portal usuario={usuario} setUsuario={setUsuario} /></Protegida>} />
        <Route path="/panel/*" element={<Protegida usuario={usuario} roles={STAFF}><Panel usuario={usuario} setUsuario={setUsuario} /></Protegida>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ToastProvider>
  );
}
