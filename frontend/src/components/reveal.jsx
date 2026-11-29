import { useEffect, useRef, useState } from "react";

const reducido = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Observa un elemento y avisa (una sola vez) cuando entra en pantalla. */
export function useEnVista(opts = { threshold: 0.18, rootMargin: "0px 0px -8% 0px" }) {
  const ref = useRef(null);
  const [visto, setVisto] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reducido() || !("IntersectionObserver" in window)) { setVisto(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisto(true); io.disconnect(); } }, opts);
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return [ref, visto];
}

/** Aparece con fade + desplazamiento al entrar en pantalla. `delay` en ms para escalonar. */
export function Reveal({ as: Tag = "div", delay = 0, from = "up", className = "", style, children, ...rest }) {
  const [ref, visto] = useEnVista();
  return (
    <Tag ref={ref} className={`rv rv--${from}${visto ? " rv--in" : ""} ${className}`} style={{ ...style, transitionDelay: `${delay}ms` }} {...rest}>
      {children}
    </Tag>
  );
}

/** Número que cuenta desde 0 al entrar en pantalla. */
export function CountUp({ to, suffix = "", prefix = "", dur = 1600, separador = true }) {
  const [ref, visto] = useEnVista({ threshold: 0.4 });
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!visto) return;
    if (reducido()) { setN(to); return; }
    let raf, t0;
    const paso = (t) => {
      t0 ??= t;
      const p = Math.min((t - t0) / dur, 1);
      setN(Math.round(to * (1 - Math.pow(1 - p, 4)))); // ease-out
      if (p < 1) raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [visto, to, dur]);
  return <span ref={ref}>{prefix}{separador ? n.toLocaleString("en-US") : n}{suffix}</span>;
}
