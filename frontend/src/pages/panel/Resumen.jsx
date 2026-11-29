import { Link } from "react-router-dom";
import { LuCalendarCheck, LuClock, LuUsers, LuCircleCheckBig, LuCalendarPlus, LuUserPlus, LuUserCog } from "react-icons/lu";
import { PageHead } from "../../components/AppShell";
import { Badge, Empty, Loading, fmtHora, parseISO, useAsync } from "../../components/ui";
import { getDashboard } from "../../services/dashboardService";

const MESES = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];

export default function Resumen({ usuario }) {
  const { data, loading, error } = useAsync(getDashboard, []);
  const stats = [
    ["Citas hoy", data?.citasHoy, LuCalendarCheck, ""],
    ["Pendientes de confirmar", data?.pendientes, LuClock, "warn"],
    ["Pacientes", data?.pacientes, LuUsers, "info"],
    ["Completadas este mes", data?.completadasMes, LuCircleCheckBig, "ok"],
  ];

  return (
    <>
      <PageHead title={`Hola, ${usuario.nombre}`} subtitle={usuario.rol === "doctor" ? "Esto es lo que tienes en tu agenda." : "Así va el día en la clínica."} />
      {error && <div className="d-alert d-alert--error" style={{ marginBottom: 18 }}>{error}</div>}

      <div className="rs-stats">
        {stats.map(([label, val, Icon, tono]) => (
          <div key={label} className="d-card d-stat">
            <div className={`d-stat-icon${tono ? ` d-stat-icon--${tono}` : ""}`}><Icon /></div>
            <div><div className="d-stat-value">{loading ? "…" : val ?? 0}</div><div className="d-stat-label">{label}</div></div>
          </div>
        ))}
      </div>

      <div className="rs-cols">
        <section className="d-card">
          <div className="d-between" style={{ marginBottom: 6 }}><h3>Próximas citas</h3><Link to="/panel/agenda" className="d-sm">Ver agenda</Link></div>
          {loading ? <Loading /> : !data?.proximas?.length ? <Empty icon="📅" title="Sin citas próximas" /> : data.proximas.map((c) => {
            const d = parseISO(c.fecha);
            return (
              <div key={c.id} className="rs-row">
                <div className="rs-fecha"><strong>{d.getDate()}</strong><span>{MESES[d.getMonth()]}</span></div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <strong>{c.paciente}</strong>
                  <p className="d-muted d-sm">{fmtHora(c.hora)} · {c.servicio}{usuario.rol !== "doctor" && ` · ${c.doctor}`}</p>
                </div>
                <Badge estado={c.estado} />
              </div>
            );
          })}
        </section>

        <section className="d-card rs-acc">
          <h3>Accesos rápidos</h3>
          <Link className="d-btn d-btn--soft" to="/panel/agenda"><LuCalendarPlus size={17} /> Agendar o revisar citas</Link>
          <Link className="d-btn d-btn--soft" to="/panel/pacientes"><LuUserPlus size={17} /> Pacientes y expedientes</Link>
          {usuario.rol === "admin" && <Link className="d-btn d-btn--soft" to="/panel/personal"><LuUserCog size={17} /> Dar de alta doctor o secretaria</Link>}
        </section>
      </div>
    </>
  );
}


