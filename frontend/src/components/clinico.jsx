import { LuPill, LuCircleCheck } from "react-icons/lu";
import { Empty, fmtFecha, money } from "./ui";

// Definición de la ficha médica (se usa para mostrarla y para editarla)
export const PADECIMIENTOS = [
  { k: "presionAlta", d: "presionAltaDetalle", label: "Presión alta" },
  { k: "presionBaja", d: "presionBajaDetalle", label: "Presión baja" },
  { k: "diabetes", d: "diabetesDetalle", label: "Diabetes" },
  { k: "problemasCardiacos", d: "problemasCardiacosDetalle", label: "Problemas cardíacos" },
  { k: "asma", d: "asmaDetalle", label: "Asma" },
  { k: "hepatitis", d: "hepatitisDetalle", label: "Hepatitis" },
  { k: "vih", d: "vihdetalle", label: "VIH" },
  { k: "gastritis", d: "gastritisDetalle", label: "Gastritis" },
  { k: "ulceras", d: "ulcerasDetalle", label: "Úlceras" },
  { k: "enfermedadesSanguineas", d: "enfermedadesSanguineasDetalle", label: "Enfermedades sanguíneas" },
  { k: "alergias", d: "alergiasDetalle", label: "Alergias" },
  { k: "medicacionPermanente", d: "medicacionDetalle", label: "Medicación permanente" },
  { k: "operacionGrande", d: "operacionGrandeDetalle", label: "Operación grande" },
  { k: "fuma", d: "fumaDetalle", label: "Fuma" },
  { k: "otraEnfermedad", d: "otraEnfermedadDetalle", label: "Otra enfermedad" },
];
export const HABITOS = [
  { k: "sangraEncias", label: "Le sangran las encías" },
  { k: "hemorragiasExtraccion", label: "Hemorragias tras extracciones" },
  { k: "rechinamientoDientes", label: "Rechina los dientes" },
];

const Dato = ({ label, children }) => children ? (
  <div className="d-stack-sm" style={{ gap: 2 }}>
    <span className="d-label d-muted">{label}</span>
    <span>{children}</span>
  </div>
) : null;

// ── Ficha médica (solo lectura) ──────────────────────────
export function FichaView({ ficha }) {
  if (!ficha) {
    return <Empty icon="📋" title="Sin ficha médica">Todavía no se ha capturado la ficha médica. Se registra en la primera consulta.</Empty>;
  }
  const activos = PADECIMIENTOS.filter((p) => ficha[p.k]);
  return (
    <div className="d-stack">
      <div className="d-card d-stack">
        <h4 className="d-card-title">Motivo y antecedentes</h4>
        <Dato label="Motivo de consulta">{ficha.motivoConsulta}</Dato>
        <Dato label="Antecedentes familiares">{ficha.antecedenteFamiliar}</Dato>
        <Dato label="Comentarios">{ficha.comentarioAdicional}</Dato>
        {!ficha.motivoConsulta && !ficha.antecedenteFamiliar && !ficha.comentarioAdicional && <p className="d-muted d-sm">Sin información registrada.</p>}
      </div>

      <div className="d-card d-stack">
        <h4 className="d-card-title">Condiciones de salud</h4>
        {activos.length === 0 ? (
          <p className="d-muted d-sm"><LuCircleCheck style={{ verticalAlign: -2 }} /> Sin padecimientos reportados.</p>
        ) : (
          <ul className="cl-list">
            {activos.map((p) => (
              <li key={p.k}><LuPill /> <div><strong>{p.label}</strong>{ficha[p.d] && <p className="d-muted d-sm">{ficha[p.d]}</p>}</div></li>
            ))}
          </ul>
        )}
      </div>

      <div className="d-card d-stack">
        <h4 className="d-card-title">Hábitos de higiene bucal</h4>
        <div className="d-grid-2">
          <Dato label="Cepillado al día">{ficha.vecesCepilladoDia != null ? `${ficha.vecesCepilladoDia} veces` : null}</Dato>
          <Dato label="Observaciones">{HABITOS.filter((h) => ficha[h.k]).map((h) => h.label).join(" · ") || null}</Dato>
        </div>
        <Dato label="Otras molestias">{ficha.otrasMolestias}</Dato>
      </div>
      {ficha.fechaActualizacion && <p className="d-muted d-xs">Última actualización: {fmtFecha(ficha.fechaActualizacion)}</p>}
    </div>
  );
}

// ── Consultas (notas del doctor) ─────────────────────────
export function ConsultasList({ consultas }) {
  if (!consultas?.length) return <Empty icon="🩺" title="Sin consultas registradas">Aquí aparecerán las notas de cada consulta.</Empty>;
  return (
    <ol className="cl-timeline">
      {consultas.map((c) => (
        <li key={c.id}>
          <div className="cl-dot" />
          <div className="d-card">
            <div className="d-between">
              <strong>{c.servicio}</strong>
              <span className="d-muted d-sm">{fmtFecha(c.fecha)}</span>
            </div>
            <p className="d-muted d-sm" style={{ margin: "2px 0 10px" }}>{c.doctor}</p>
            <p style={{ whiteSpace: "pre-wrap" }}>{c.observaciones || "Sin observaciones."}</p>
            {c.fotos?.length > 0 && (
              <div className="cl-fotos">{c.fotos.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="Foto de la consulta" /></a>)}</div>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

// ── Exámenes clínicos ────────────────────────────────────
export function ExamenesList({ examenes }) {
  if (!examenes?.length) return <Empty icon="📈" title="Sin exámenes clínicos">Signos vitales y exploración se registran en la consulta.</Empty>;
  return (
    <div className="d-stack">
      {examenes.map((e) => (
        <div key={e.id} className="d-card d-stack">
          <div className="d-between"><strong>Examen clínico</strong><span className="d-muted d-sm">{fmtFecha(e.fecha)}</span></div>
          <div className="d-grid-auto" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(130px,1fr))" }}>
            <Dato label="Presión arterial">{e.pa}</Dato>
            <Dato label="Frec. cardíaca">{e.frecuenciaCardiaca != null ? `${e.frecuenciaCardiaca} lpm` : null}</Dato>
            <Dato label="Temperatura">{e.temperatura != null ? `${e.temperatura} °C` : null}</Dato>
            <Dato label="Frec. respiratoria">{e.frecuenciaRespiratoria != null ? `${e.frecuenciaRespiratoria} rpm` : null}</Dato>
          </div>
          <Dato label="Examen extraoral">{e.examenExtraoral}</Dato>
          <Dato label="Examen intraoral">{e.examenIntraoral}</Dato>
          <Dato label="Exámenes auxiliares">{e.resultadoExamenesAuxiliares}</Dato>
          <Dato label="Observaciones">{e.observaciones}</Dato>
        </div>
      ))}
    </div>
  );
}

// ── Tratamientos realizados ──────────────────────────────
export function TratamientosList({ tratamientos, verCosto = true }) {
  if (!tratamientos?.length) return <Empty icon="🦷" title="Aún sin tratamientos">Los tratamientos completados aparecerán aquí.</Empty>;
  return (
    <div className="d-table-wrap">
      <table className="d-table">
        <thead><tr><th>Fecha</th><th>Tratamiento</th><th>Doctor</th>{verCosto && <th style={{ textAlign: "right" }}>Costo</th>}</tr></thead>
        <tbody>
          {tratamientos.map((t) => (
            <tr key={t.id}>
              <td>{fmtFecha(t.fecha)}</td>
              <td><strong>{t.servicio}</strong></td>
              <td className="d-muted">{t.doctor}</td>
              {verCosto && <td style={{ textAlign: "right" }}>{money(t.costoTotal)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
