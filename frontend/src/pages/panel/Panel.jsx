import { useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { LuLayoutDashboard, LuCalendarDays, LuUsers, LuUserCog, LuTag, LuPercent } from "react-icons/lu";
import AppShell from "../../components/AppShell";
import CambiarPassword from "../../components/CambiarPassword";
import { logout } from "../../services/authService";
import Resumen from "./Resumen";
import Agenda from "./Agenda";
import { Pacientes, PacienteDetalle } from "./Pacientes";
import Personal from "./Personal";
import Servicios from "./Servicios";
import Ofertas from "./Ofertas";
import "./panel.css";

const ROL_LABEL = { admin: "Administrador", secretaria: "Secretaria", doctor: "Doctor" };

const menu = (rol) => {
  const base = [
    { to: "/panel", label: "Resumen", icon: LuLayoutDashboard, end: true },
    { to: "/panel/agenda", label: rol === "doctor" ? "Mi agenda" : "Agenda", icon: LuCalendarDays },
    { to: "/panel/pacientes", label: "Pacientes", icon: LuUsers },
  ];
  if (rol !== "admin") return base;
  return [
    ...base,
    { to: "/panel/personal", label: "Personal", icon: LuUserCog },
    { to: "/panel/servicios", label: "Servicios", icon: LuTag },
    { to: "/panel/ofertas", label: "Ofertas", icon: LuPercent },
  ];
};

export default function Panel({ usuario, setUsuario }) {
  const navigate = useNavigate();
  const [cuenta, setCuenta] = useState(false);
  const esAdmin = usuario.rol === "admin";
  const salir = async () => { await logout(); setUsuario(null); navigate("/"); };

  return (
    <AppShell items={menu(usuario.rol)} usuario={usuario} rolLabel={ROL_LABEL[usuario.rol]} onLogout={salir} onAccount={() => setCuenta(true)}>
      <Routes>
        <Route index element={<Resumen usuario={usuario} />} />
        <Route path="agenda" element={<Agenda usuario={usuario} />} />
        <Route path="pacientes" element={<Pacientes />} />
        <Route path="pacientes/:id" element={<PacienteDetalle usuario={usuario} />} />
        {esAdmin && <Route path="personal" element={<Personal usuario={usuario} />} />}
        {esAdmin && <Route path="servicios" element={<Servicios />} />}
        {esAdmin && <Route path="ofertas" element={<Ofertas />} />}
        <Route path="*" element={<Navigate to="/panel" replace />} />
      </Routes>
      {cuenta && <CambiarPassword onClose={() => setCuenta(false)} />}
    </AppShell>
  );
}
