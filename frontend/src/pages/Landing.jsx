import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LuCalendarCheck, LuClipboardList, LuUserPlus, LuClock, LuPhone, LuStethoscope } from "react-icons/lu";
import { logout, homeFor } from "../services/authService";
import { pub } from "../services/api";
import { Logo, money, useAsync, iniciales } from "../components/ui";
import { Reveal, CountUp } from "../components/reveal";
import ToothArt from "../components/ToothArt";
import "./landing.css";

const TEL = "+52 1 742 121 9199";

export default function Landing({ usuario, setUsuario }) {
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const progreso = useRef(null);
  const heroRef = useRef(null);

  // barra de progreso de lectura + navegación que se compacta al bajar
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY, max = document.documentElement.scrollHeight - window.innerHeight;
      if (progreso.current) progreso.current.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
      setScrolled(y > 12);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // el tilt/parallax del hero sigue al cursor (solo con mouse)
  const mover = (e) => {
    const el = heroRef.current; if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    el.style.setProperty("--my", ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  };

  const servicios = useAsync(() => pub.get("/Citas/servicios"), []);
  const doctores  = useAsync(() => pub.get("/Citas/trabajadores"), []);

  // Agendar exige tener cuenta: sin sesión se va a la página de registro
  const agendar = (servicioId) => {
    if (!usuario) {
      const destino = `/portal/agendar${servicioId ? `?servicio=${servicioId}` : ""}`;
      navigate(`/registro?next=${encodeURIComponent(destino)}`, { state: { mensaje: "Para agendar tu cita primero crea tu cuenta. Es rápido y gratis." } });
      return;
    }
    if (usuario.rol === "cliente") navigate(`/portal/agendar${servicioId ? `?servicio=${servicioId}` : ""}`);
    else navigate("/panel/agenda");
  };

  const salir = async () => { await logout(); setUsuario(null); };

  return (
    <div className="lp">
      <div className="lp-progress" ref={progreso} aria-hidden="true" />
      <header className={`lp-nav${scrolled ? " lp-nav--sc" : ""}`}>
        <div className="d-container lp-nav-in">
          <Logo onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} />
          <nav className="lp-links" aria-label="Principal">
            <a href="#servicios">Servicios</a>
            <a href="#doctores">Doctores</a>
            <a href="#como">Cómo funciona</a>
            <a href="#contacto">Contacto</a>
          </nav>
          <div className="d-row" style={{ gap: 8 }}>
            {usuario ? (
              <>
                <button className="d-btn d-btn--soft d-btn--sm" onClick={() => navigate(homeFor(usuario.rol))}>
                  {usuario.rol === "cliente" ? "Mi portal" : "Ir al panel"}
                </button>
                <button className="d-btn d-btn--ghost d-btn--sm" onClick={salir}>Salir</button>
              </>
            ) : (
              <>
                <button className="d-btn d-btn--ghost d-btn--sm" onClick={() => navigate("/login")}>Iniciar sesión</button>
                <button className="d-btn d-btn--sm" onClick={() => navigate("/registro")}>Crear cuenta</button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ── Hero ── */}
      <section className="lp-hero" ref={heroRef} onMouseMove={mover}>
        <span className="lp-hero-glow" aria-hidden="true" />
        <div className="d-container lp-hero-in">
          <div className="lp-hero-text">
            <span className="lp-eyebrow">Clínica dental de confianza</span>
            <h1>Una sonrisa sana empieza con una buena cita.</h1>
            <p className="lp-lead">
              Agenda en línea con tu doctor, consulta tu historial clínico y revisa tu odontograma
              cuando quieras, desde tu teléfono.
            </p>
            <div className="d-row">
              <button className="d-btn d-btn--lg" onClick={() => agendar()}>
                <LuCalendarCheck size={18} /> Agendar mi cita
              </button>
              <a className="d-btn d-btn--lg d-btn--outline" href={`tel:${TEL.replace(/\s/g, "")}`}>
                <LuPhone size={18} /> {TEL}
              </a>
            </div>
            <dl className="lp-stats">
              <div><dt><CountUp to={15} suffix="+" /></dt><dd>años de experiencia</dd></div>
              <div><dt><CountUp to={5000} suffix="+" /></dt><dd>pacientes felices</dd></div>
              <div><dt><CountUp to={100} suffix="%" /></dt><dd>garantía</dd></div>
            </dl>
          </div>

          <div className="lp-art" aria-hidden="true">
            <div className="lp-blob" />
            {[1, 2, 3, 4, 5].map((n) => <span key={n} className={`lp-spark lp-spark--${n}`} />)}
            <ToothArt size={250} className="lp-tooth" />
            <div className="lp-float lp-float--1">
              <span className="lp-float-ico"><LuCalendarCheck /></span>
              <div><strong>Cita confirmada</strong><span>Mañana · 10:30 a. m.</span></div>
            </div>
            <div className="lp-float lp-float--2">
              <span className="lp-float-ico lp-float-ico--ok"><LuClipboardList /></span>
              <div><strong>Tu odontograma</strong><span>Siempre al día</span></div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Cómo funciona ── */}
      <section id="como" className="lp-section">
        <div className="d-container">
          <Reveal className="lp-head">
            <h2>Tu atención, en tres pasos</h2>
            <p className="d-muted">Sin llamadas ni filas: todo queda registrado en tu cuenta.</p>
          </Reveal>
          <div className="d-grid-3">
            {[
              [LuUserPlus, "1. Crea tu cuenta", "Regístrate con tu correo. Con tu cuenta puedes agendar y dar seguimiento a tus citas."],
              [LuCalendarCheck, "2. Elige servicio y horario", "Escoge el tratamiento, tu doctor y uno de los horarios realmente disponibles."],
              [LuClipboardList, "3. Consulta tu expediente", "Revisa tu historial clínico, tus tratamientos y el odontograma de tu boca."],
            ].map(([Ico, t, d], i) => (
              <Reveal as="article" delay={i * 140} key={t} className="d-card lp-step">
                <span className="lp-step-ico"><Ico size={22} /></span>
                <h3>{t}</h3>
                <p className="d-muted">{d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Servicios ── */}
      <section id="servicios" className="lp-section lp-section--tint">
        <div className="d-container">
          <Reveal className="lp-head">
            <h2>Nuestros servicios</h2>
            <p className="d-muted">Tratamientos con tecnología de vanguardia y precios claros.</p>
          </Reveal>
          {servicios.loading ? (
            <div className="d-grid-auto">{[0, 1, 2].map((i) => <div key={i} className="d-card lp-skel" />)}</div>
          ) : !servicios.data?.length ? (
            <p className="d-muted d-center">Muy pronto publicaremos aquí el catálogo de servicios.</p>
          ) : (
            <div className="d-grid-auto">
              {servicios.data.map((s, i) => (
                <Reveal as="article" delay={(i % 3) * 90} key={s.id} className="d-card d-card--hover lp-serv">
                  <h3>{s.nombre}</h3>
                  {s.descripcion && <p className="d-muted d-sm lp-clamp">{s.descripcion}</p>}
                  <div className="d-between" style={{ marginTop: "auto" }}>
                    <div>
                      <div className="lp-price">{s.descuento > 0 && <span className="d-price-old">{money(s.precio)}</span>}{money(s.precioFinal ?? s.precio)}{s.descuento > 0 && <span className="d-chip-off" style={{ marginLeft: 8 }}>-{s.descuento}%</span>}</div>
                      {s.duracion && <span className="d-muted d-xs"><LuClock size={12} style={{ verticalAlign: -1 }} /> {s.duracion} min</span>}
                    </div>
                    <button className="d-btn d-btn--soft d-btn--sm" onClick={() => agendar(s.id)}>Agendar</button>
                  </div>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── Doctores ── */}
      <section id="doctores" className="lp-section">
        <div className="d-container">
          <Reveal className="lp-head">
            <h2>Conoce a tu equipo</h2>
            <p className="d-muted">Especialistas que cuidan tu sonrisa.</p>
          </Reveal>
          {doctores.loading ? null : !doctores.data?.length ? (
            <p className="d-muted d-center">Pronto presentaremos a nuestro equipo.</p>
          ) : (
            <div className="d-grid-auto">
              {doctores.data.map((d, i) => (
                <Reveal as="article" delay={(i % 3) * 90} key={d.id} className="d-card d-card--hover lp-doc">
                  {d.foto ? <img className="lp-doc-foto" src={d.foto} alt="" /> : <div className="d-avatar d-avatar--lg">{iniciales(`${d.nombre} ${d.apellido}`)}</div>}
                  <div>
                    <h3>{[d.titulo, d.nombre, d.apellido].filter(Boolean).join(" ")}</h3>
                    {d.especialidad && <p className="lp-esp"><LuStethoscope size={14} /> {d.especialidad}</p>}
                    {d.descripcion && <p className="d-muted d-sm lp-clamp">{d.descripcion}</p>}
                  </div>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="lp-cta">
        <span className="lp-cta-orb lp-cta-orb--1" aria-hidden="true" /><span className="lp-cta-orb lp-cta-orb--2" aria-hidden="true" />
        <Reveal className="d-container lp-cta-in">
          <div>
            <h2>¿Listo para cuidar tu sonrisa?</h2>
            <p>Crea tu cuenta y agenda tu primera cita en minutos.</p>
          </div>
          <button className="d-btn d-btn--lg lp-cta-btn" onClick={() => agendar()}>Agendar mi cita</button>
        </Reveal>
      </section>

      <footer id="contacto" className="lp-foot">
        <div className="d-container lp-foot-in">
          <div className="d-stack-sm">
            <Logo light />
            <p>Tu sonrisa perfecta, en las mejores manos.</p>
          </div>
          <div className="d-stack-sm">
            <h4>Contacto</h4>
            <a href={`tel:${TEL.replace(/\s/g, "")}`}><LuPhone size={14} /> {TEL}</a>
          </div>
          <div className="d-stack-sm">
            <h4>Horario de citas</h4>
            <span>8:00 a. m. – 7:30 p. m.</span>
          </div>
        </div>
        <p className="lp-copy">© {new Date().getFullYear()} Dentissa. Todos los derechos reservados.</p>
      </footer>

    </div>
  );
}
