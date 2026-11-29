import { useMemo, useState } from "react";
import { fmtFecha } from "./ui";
import "./odontograma.css";

// ── Catálogo ─────────────────────────────────────────────
export const ESTADOS = {
  caries:     { label: "Caries",              color: "#e5484d" },
  obturado:   { label: "Obturado",            color: "#3b82f6" },
  sellador:   { label: "Sellador",            color: "#22a55a" },
  fractura:   { label: "Fractura",            color: "#f97316" },
  endodoncia: { label: "Endodoncia",          color: "#8b5cf6" },
  corona:     { label: "Corona",              color: "#e0a100" },
  implante:   { label: "Implante",            color: "#0d9488" },
  extraccion: { label: "Extracción indicada", color: "#be123c" },
  ausente:    { label: "Ausente",             color: "#64748b" },
};
const ESTADOS_CARA     = ["caries", "obturado", "sellador", "fractura", "endodoncia"];
const ESTADOS_COMPLETO = ["corona", "implante", "endodoncia", "extraccion", "ausente"];

const NOMBRE_DIENTE = { 1: "Incisivo central", 2: "Incisivo lateral", 3: "Canino", 4: "Primer premolar", 5: "Segundo premolar", 6: "Primer molar", 7: "Segundo molar", 8: "Tercer molar" };
const NOMBRE_TEMPORAL = { 1: "Incisivo central", 2: "Incisivo lateral", 3: "Canino", 4: "Primer molar", 5: "Segundo molar" };
const CUADRANTE = { 1: "superior derecho", 2: "superior izquierdo", 3: "inferior izquierdo", 4: "inferior derecho", 5: "superior derecho", 6: "superior izquierdo", 7: "inferior izquierdo", 8: "inferior derecho" };

export const nombreDiente = (n) => {
  const q = Math.floor(n / 10), p = n % 10;
  const base = q <= 4 ? NOMBRE_DIENTE[p] : NOMBRE_TEMPORAL[p];
  return `${base} ${CUADRANTE[q]}${q > 4 ? " (temporal)" : ""}`;
};
const nombreCara = (c, n) => ({
  V: "Vestibular",
  L: n && Math.floor(n / 10) % 4 !== 3 && Math.floor(n / 10) % 4 !== 0 ? "Palatina" : "Lingual",
  M: "Mesial", D: "Distal",
  O: n && n % 10 <= 3 ? "Incisal" : "Oclusal",
  T: "Diente completo",
}[c]);

// Orden FDI como se ve en el consultorio (derecha del paciente a la izquierda de la hoja)
const PERMANENTES = {
  sup: [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28],
  inf: [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38],
};
const TEMPORALES = {
  sup: [55, 54, 53, 52, 51, 61, 62, 63, 64, 65],
  inf: [85, 84, 83, 82, 81, 71, 72, 73, 74, 75],
};

// ── Geometría ────────────────────────────────────────────
// Cada diente mide C de ancho; raíz (38) + hueco (2) + corona (C) = 74 de alto.
const C = 34, K = 10, HT = 74, STEP = 44, MID = 22, PAD = 30;
const Y_NUM_SUP = 16, Y_SUP = 26, Y_INF = 128, Y_NUM_INF = 220, H = 232;

const poly = {
  top:    `0,0 ${C},0 ${C - K},${K} ${K},${K}`,
  bottom: `0,${C} ${C},${C} ${C - K},${C - K} ${K},${C - K}`,
  left:   `0,0 ${K},${K} ${K},${C - K} 0,${C}`,
  right:  `${C},0 ${C - K},${K} ${C - K},${C - K} ${C},${C}`,
};

// Raíces anatómicas (la corona queda en y = 38, la punta arriba)
const RAIZ = {
  incisivo: "M8 38 C9 25 13 10 17 2 C21 10 25 25 26 38 Z",
  canino:   "M7 38 C8 22 13 8 17 0 C21 8 26 22 27 38 Z",
  premolar: "M5 38 C7 25 9 13 12 5 C14 2 16 7 17 15 C18 7 20 2 22 5 C25 13 27 25 29 38 Z",
  molar:    "M3 38 C4 26 6 14 8 5 C10 1 12 7 13 17 C14 23 16 25 17 25 C18 25 20 23 21 17 C22 7 24 1 26 5 C28 14 30 26 31 38 Z",
};
const tipoDiente = (n) => {
  const p = n % 10, temporal = Math.floor(n / 10) > 4;
  if (p <= 2) return "incisivo";
  if (p === 3) return "canino";
  if (temporal) return "molar";
  return p <= 5 ? "premolar" : "molar";
};

const colorDe = (r) => ESTADOS[r?.estado]?.color;

// Un diente completo: raíz + corona de 5 caras. `big` solo cambia el tamaño de las áreas táctiles.
function Pieza({ n, arch, side, recs, selCara, onPick, readOnly }) {
  const caraDe = {
    top: arch === "sup" ? "V" : "L", bottom: arch === "sup" ? "L" : "V",
    left: side === "izq" ? "D" : "M", right: side === "izq" ? "M" : "D", center: "O",
  };
  const T = recs.T?.estado;
  const ausente = T === "ausente", extraccion = T === "extraccion", implante = T === "implante";
  const endo = T === "endodoncia" || Object.values(recs).some((r) => r.estado === "endodoncia");
  const corona = T === "corona";
  const raiz = RAIZ[tipoDiente(n)];
  const yCorona = arch === "sup" ? 40 : 0;
  const flip = arch === "sup" ? "" : `translate(0 ${HT}) scale(1 -1)`;

  const regiones = ["top", "bottom", "left", "right", "center"]
    .sort((a, b) => (caraDe[a] === selCara ? 1 : 0) - (caraDe[b] === selCara ? 1 : 0));

  return (
    <g className="od-pieza" opacity={ausente ? 0.5 : 1}>
      {/* raíz o implante */}
      <g transform={flip} pointerEvents="none">
        {implante ? (
          <g>
            <rect x="12" y="6" width="10" height="32" rx="3" fill="url(#od-ti)" stroke={ESTADOS.implante.color} strokeWidth="1.2" />
            {[11, 16, 21, 26, 31].map((y) => <line key={y} x1="10.5" y1={y} x2="23.5" y2={y + 3} stroke={ESTADOS.implante.color} strokeWidth="1.6" strokeLinecap="round" />)}
          </g>
        ) : (
          <path d={raiz} className="od-raiz" fill={ausente ? "none" : extraccion ? "#fde1e6" : endo ? "#ece4fb" : "url(#od-raiz)"}
            stroke={extraccion ? ESTADOS.extraccion.color : "#d4c3a8"} strokeWidth="1.2" strokeDasharray={ausente ? "3 3" : undefined} />
        )}
        {endo && !implante && !ausente && (
          <g stroke={ESTADOS.endodoncia.color} strokeWidth="2" strokeLinecap="round" fill="none">
            {tipoDiente(n) === "molar" ? (<><line x1="9" y1="36" x2="10" y2="12" /><line x1="17" y1="36" x2="17" y2="22" /><line x1="25" y1="36" x2="24" y2="12" /></>)
              : <line x1="17" y1="36" x2="17" y2="10" />}
          </g>
        )}
      </g>

      {/* corona dividida en 5 caras */}
      <g transform={`translate(0 ${yCorona})`}>
        <g clipPath="url(#od-clip)">
          {regiones.map((reg) => {
            const cara = caraDe[reg], r = recs[cara], activa = selCara === cara;
            const props = {
              className: `od-region${activa ? " od-region--on" : ""}`,
              fill: ausente ? "#f3f0f5" : colorDe(r) || "#fff",
              onClick: readOnly ? undefined : (e) => { e.stopPropagation(); onPick(n, cara); },
              "aria-label": `Diente ${n}, ${nombreCara(cara, n)}${r ? ": " + ESTADOS[r.estado]?.label : ""}`,
            };
            return reg === "center"
              ? <rect key={reg} x={K} y={K} width={C - 2 * K} height={C - 2 * K} {...props} />
              : <polygon key={reg} points={poly[reg]} {...props} />;
          })}
        </g>
        <rect width={C} height={C} rx="9" fill="none" pointerEvents="none" stroke={corona ? ESTADOS.corona.color : "#b9aac3"} strokeWidth={corona ? 3 : 1.3} strokeDasharray={ausente ? "3 3" : undefined} />
        {corona && <rect x="3" y="3" width={C - 6} height={C - 6} rx="6" fill={ESTADOS.corona.color} fillOpacity=".2" pointerEvents="none" />}
        {extraccion && (
          <g pointerEvents="none" stroke={ESTADOS.extraccion.color} strokeWidth="3.2" strokeLinecap="round">
            <line x1="4" y1="4" x2={C - 4} y2={C - 4} /><line x1={C - 4} y1="4" x2="4" y2={C - 4} />
          </g>
        )}
        {ausente && (
          <g pointerEvents="none" stroke="#94a3b8" strokeWidth="2.4" strokeLinecap="round">
            <line x1="9" y1="9" x2={C - 9} y2={C - 9} /><line x1={C - 9} y1="9" x2="9" y2={C - 9} />
          </g>
        )}
      </g>
    </g>
  );
}

function Defs() {
  return (
    <defs>
      <clipPath id="od-clip"><rect width={C} height={C} rx="9" /></clipPath>
      <linearGradient id="od-raiz" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#f6eedf" /><stop offset=".55" stopColor="#fbf6ec" /><stop offset="1" stopColor="#efe4d1" />
      </linearGradient>
      <linearGradient id="od-ti" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#b7e3dd" /><stop offset=".5" stopColor="#f0fbf9" /><stop offset="1" stopColor="#8fd0c7" />
      </linearGradient>
    </defs>
  );
}

function Arcada({ dientes, registros, sel, selCara, onPick, foco, etiqueta }) {
  const n = dientes.sup.length, half = n / 2;
  const width = PAD * 2 + n * STEP + MID - (STEP - C);
  const xOf = (i) => PAD + i * STEP + (i >= half ? MID : 0);
  const tieneFoco = (num) => !foco || Object.values(registros[num] || {}).some((r) => r.estado === foco);
  const cx = PAD + half * STEP - (STEP - C) / 2 + MID / 2;

  return (
    <svg className="od-chart" viewBox={`0 0 ${width} ${H}`} role="group" aria-label={etiqueta}>
      <Defs />
      <line x1={cx} y1="6" x2={cx} y2={H - 6} className="od-eje" />
      <line x1="8" y1={H / 2} x2={width - 8} y2={H / 2} className="od-eje" />
      <text x="8" y={H / 2 - 6} className="od-lado">DER</text>
      <text x={width - 8} y={H / 2 - 6} textAnchor="end" className="od-lado">IZQ</text>
      {["sup", "inf"].map((arch) =>
        dientes[arch].map((num, i) => {
          const x = xOf(i), y = arch === "sup" ? Y_SUP : Y_INF, on = sel === num;
          const recs = registros[num] || {};
          return (
            <g key={num} className={`od-t${on ? " od-t--sel" : ""}${tieneFoco(num) ? "" : " od-t--dim"}`}>
              <rect className="od-plate" x={x - 5} y={y - 4} width={C + 10} height={HT + 8} rx="11"
                onClick={() => onPick(num, selCara || "T", true)} />
              <g transform={`translate(${x} ${y})`}>
                <Pieza n={num} arch={arch} side={i < half ? "izq" : "der"} recs={recs} selCara={on ? selCara : null} onPick={onPick} />
              </g>
              <g className="od-numero" transform={`translate(${x + C / 2} ${arch === "sup" ? Y_NUM_SUP : Y_NUM_INF})`} pointerEvents="none">
                <rect x="-11" y="-10" width="22" height="16" rx="8" className="od-num-bg" />
                <text textAnchor="middle" y="2" className="od-num">{num}</text>
              </g>
            </g>
          );
        })
      )}
    </svg>
  );
}

// Diente grande del panel lateral: ahí se elige la cara con comodidad
function DienteGrande({ n, registros, cara, onPick, readOnly }) {
  const arch = n % 10 >= 0 && [1, 2, 5, 6].includes(Math.floor(n / 10)) ? "sup" : "inf";
  const q = Math.floor(n / 10);
  const side = q === 1 || q === 4 || q === 5 || q === 8 ? "izq" : "der";
  return (
    <svg className="od-grande" viewBox={`-8 -8 ${C + 16} ${HT + 16}`} role="group" aria-label={`Diente ${n} ampliado`}>
      <Defs />
      <Pieza n={n} arch={arch} side={side} recs={registros[n] || {}} selCara={cara} onPick={onPick} readOnly={readOnly} />
    </svg>
  );
}

const GRUPOS = {
  atencion: ["caries", "fractura", "extraccion"],
  tratado: ["obturado", "sellador", "endodoncia", "corona", "implante"],
};

export default function Odontograma({ registros = [], editable = false, onSave }) {
  const [sel, setSel] = useState(null);
  const [cara, setCara] = useState("T");
  const [estado, setEstado] = useState("");
  const [notas, setNotas] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [verTemporales, setVerTemporales] = useState(false);
  const [foco, setFoco] = useState(null);

  // { 16: { O: {estado, notas, fecha}, ... } }
  const porDiente = useMemo(() => {
    const m = {};
    registros.forEach((r) => { (m[r.diente] ||= {})[r.cara] = r; });
    return m;
  }, [registros]);

  const hayTemporales = registros.some((r) => r.diente > 48);
  const mostrarTemporales = verTemporales || hayTemporales;

  const pick = (n, c, soloDiente) => {
    if (soloDiente && n === sel) { setSel(null); return; }
    setSel(n); setCara(c); setError("");
    const r = porDiente[n]?.[c];
    setEstado(r?.estado || ""); setNotas(r?.notas || "");
  };
  const cambiarCara = (c) => pick(sel, c);

  const guardar = async () => {
    if (!estado) { setError("Elige un estado (o «Sano» para limpiar)"); return; }
    setSaving(true); setError("");
    try {
      await onSave(sel, cara, estado, notas);
      if (estado === "sano") setNotas("");
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  };

  // resumen sobre los 32 dientes permanentes
  const permanentes = Object.entries(porDiente).filter(([d]) => Number(d) <= 48);
  const estadosDe = (m) => Object.values(m).map((r) => r.estado);
  const ausentes = permanentes.filter(([, m]) => estadosDe(m).some((e) => e === "ausente")).length;
  const atencion = permanentes.filter(([, m]) => estadosDe(m).some((e) => GRUPOS.atencion.includes(e))).length;
  const tratados = permanentes.filter(([, m]) => estadosDe(m).some((e) => GRUPOS.tratado.includes(e))).length;
  const sanos = Math.max(0, 32 - permanentes.length);
  const conteo = (k) => Object.values(porDiente).filter((m) => estadosDe(m).includes(k)).length;

  const opciones = cara === "T" ? ESTADOS_COMPLETO : ESTADOS_CARA;
  const recsSel = sel ? Object.values(porDiente[sel] || {}) : [];
  const ordenadas = [...registros].sort((a, b) => a.diente - b.diente || a.cara.localeCompare(b.cara));

  return (
    <div className="od">
      <div className="od-stats">
        <div className="od-stat od-stat--ok"><strong>{sanos}</strong><span>Sanos</span></div>
        <div className="od-stat od-stat--warn"><strong>{atencion}</strong><span>Requieren atención</span></div>
        <div className="od-stat od-stat--info"><strong>{tratados}</strong><span>Tratados</span></div>
        <div className="od-stat od-stat--mute"><strong>{ausentes}</strong><span>Ausentes</span></div>
      </div>

      <div className="od-legend" role="group" aria-label="Filtrar por estado">
        {Object.entries(ESTADOS).map(([k, v]) => (
          <button key={k} type="button" className="od-legend-item" aria-pressed={foco === k} onClick={() => setFoco(foco === k ? null : k)}>
            <i style={{ background: v.color }} />{v.label}<b>{conteo(k)}</b>
          </button>
        ))}
        {foco && <button type="button" className="od-legend-clear" onClick={() => setFoco(null)}>Quitar filtro</button>}
      </div>

      <div className="od-scroll">
        <Arcada etiqueta="Dentición permanente" dientes={PERMANENTES} registros={porDiente} sel={sel} selCara={cara} onPick={pick} foco={foco} />
        {mostrarTemporales && (
          <>
            <p className="od-sub">Dentición temporal</p>
            <Arcada etiqueta="Dentición temporal" dientes={TEMPORALES} registros={porDiente} sel={sel} selCara={cara} onPick={pick} foco={foco} />
          </>
        )}
      </div>

      {!hayTemporales && (
        <label className="d-check od-toggle">
          <input type="checkbox" checked={verTemporales} onChange={(e) => setVerTemporales(e.target.checked)} />
          Mostrar dientes temporales
        </label>
      )}

      {/* Panel del diente seleccionado */}
      <div className="od-panel d-card">
        {!sel ? (
          <p className="d-muted">
            {editable ? "Toca una cara del diente para registrar su estado." : "Toca un diente para ver su detalle."}
          </p>
        ) : (
          <div className="od-detalle">
            <div className="od-detalle-pieza">
              <DienteGrande n={sel} registros={porDiente} cara={cara} onPick={pick} readOnly={!editable} />
            </div>
            <div className="d-stack od-detalle-info">
            <div>
              <h4>Diente {sel}</h4>
              <p className="d-muted d-sm">{nombreDiente(sel)}</p>
            </div>

            {editable ? (
              <>
                <div className="d-tabs" role="tablist">
                  {["T", "V", "L", "M", "D", "O"].map((c) => (
                    <button key={c} className="d-tab" role="tab" aria-selected={cara === c} onClick={() => cambiarCara(c)}>
                      {nombreCara(c, sel)}
                    </button>
                  ))}
                </div>
                <div className="od-estados">
                  <button className="od-estado" aria-pressed={estado === "sano"} onClick={() => setEstado("sano")}>
                    <i style={{ background: "#fff", border: "1.5px solid #a99fb5" }} /> Sano / limpiar
                  </button>
                  {opciones.map((k) => (
                    <button key={k} className="od-estado" aria-pressed={estado === k} onClick={() => setEstado(k)}>
                      <i style={{ background: ESTADOS[k].color }} /> {ESTADOS[k].label}
                    </button>
                  ))}
                </div>
                <div className="d-field">
                  <label htmlFor="od-notas">Notas (opcional)</label>
                  <input id="od-notas" className="d-input" maxLength={300} value={notas}
                    onChange={(e) => setNotas(e.target.value)} placeholder="Ej. Caries profunda, valorar endodoncia" />
                </div>
                {error && <div className="d-alert d-alert--error">{error}</div>}
                <div>
                  <button className="d-btn" onClick={guardar} disabled={saving}>
                    {saving ? "Guardando…" : `Guardar · ${nombreCara(cara, sel)}`}
                  </button>
                </div>
              </>
            ) : recsSel.length === 0 ? (
              <p className="d-muted">Sin hallazgos registrados: diente sano.</p>
            ) : (
              <ul className="od-hallazgos">
                {recsSel.map((r) => (
                  <li key={r.cara}>
                    <i style={{ background: ESTADOS[r.estado]?.color }} />
                    <div>
                      <strong>{nombreCara(r.cara, sel)}: {ESTADOS[r.estado]?.label || r.estado}</strong>
                      {r.notas && <p className="d-sm d-muted">{r.notas}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            </div>
          </div>
        )}
      </div>

      {/* Resumen de hallazgos */}
      <div className="d-card">
        <h4 style={{ marginBottom: 12 }}>Hallazgos registrados</h4>
        {ordenadas.length === 0 ? (
          <p className="d-muted d-sm">Aún no hay hallazgos: todos los dientes figuran como sanos.</p>
        ) : (
          <div className="d-table-wrap" style={{ border: 0 }}>
            <table className="d-table">
              <thead><tr><th>Diente</th><th>Cara</th><th>Estado</th><th>Notas</th><th>Fecha</th></tr></thead>
              <tbody>
                {ordenadas.map((r) => (
                  <tr key={`${r.diente}-${r.cara}`} className="d-click" onClick={() => pick(r.diente, r.cara)}>
                    <td><strong>{r.diente}</strong></td>
                    <td>{nombreCara(r.cara, r.diente)}</td>
                    <td><span className="od-pill" style={{ "--c": ESTADOS[r.estado]?.color }}>{ESTADOS[r.estado]?.label || r.estado}</span></td>
                    <td className="d-muted">{r.notas || "—"}</td>
                    <td className="d-muted">{fmtFecha(r.fecha)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
