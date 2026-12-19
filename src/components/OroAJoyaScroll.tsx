import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { crearMotor, type Motor } from "./oroMotor";
import { CAPITULOS, clamp01, css, FONDO_CLARO, FONDO_OSCURO, mezcla, nivelOscuro, type Geom } from "./oroEscena2D";

/* ───────────────────────────── componente ───────────────────────────── */

/** Puntos de reposo (0‑1 del recorrido): el scroll se "imanta" al más cercano en la dirección en que vas. */
const REPOSO = [0, 0.4, 0.6, 0.84, 1];

/** Desplazamiento animado propio (más lento y con aceleración suave); se cancela si la persona vuelve a mover el scroll. */
let cancelarAnim: (() => void) | null = null;
let animando = false;
let reposoManual: number | null = null; // paso elegido con los puntos laterales
function animarScroll(destino: number, ms = 1100) {
  cancelarAnim?.();
  const origen = window.scrollY;
  const dist = destino - origen;
  if (Math.abs(dist) < 2) return;
  const dur = Math.min(1800, Math.max(700, ms * Math.min(1, Math.abs(dist) / 1200 + 0.35)));
  const t0 = performance.now();
  let id = 0;
  const fin = () => {
    cancelAnimationFrame(id);
    animando = false;
    cancelarAnim = null;
    window.removeEventListener("wheel", fin);
    window.removeEventListener("touchstart", fin);
    window.removeEventListener("keydown", fin);
    window.removeEventListener("mousedown", fin);
  };
  const paso = (ahora: number) => {
    const k = Math.min(1, (ahora - t0) / dur);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    window.scrollTo(0, origen + dist * e);
    if (k < 1) id = requestAnimationFrame(paso);
    else fin();
  };
  animando = true;
  cancelarAnim = fin;
  window.addEventListener("wheel", fin, { passive: true });
  window.addEventListener("touchstart", fin, { passive: true });
  window.addEventListener("keydown", fin);
  window.addEventListener("mousedown", fin);
  id = requestAnimationFrame(paso);
}

interface Capitulo { num: string; titulo: string; texto: string }

const TEXTOS: Capitulo[] = [
  { num: "01", titulo: "Todo empieza con oro", texto: "Pepitas, granalla y una idea por materializar. Cada joya nace de un buen metal y de un diseño bien pensado." },
  { num: "02", titulo: "Se funde", texto: "Con la llama, la granalla se vuelve líquida. El taller controla la temperatura y el momento exacto del vaciado." },
  { num: "03", titulo: "Se vacía", texto: "El metal fundido fluye hacia el molde y toma la forma que modelaste en 3D." },
  { num: "04", titulo: "Se templa", texto: "El choque con el agua enfría el cilindro y libera la pieza lista para acabar." },
  { num: "05", titulo: "Aparece la joya", texto: "Pulido, engaste, grabado y entrega. AURUM LAB acompaña tu taller del diseño CAD a la pieza final." },
];

const ESTILOS = `
.oro-seccion{position:relative;height:720vh;--oro-tinta:#17232d;--oro-suave:#4b5560;--oro-dorado:#b18a22;--oro-riel:rgba(23,35,45,.22)}
.oro-seccion[data-oscuro="1"]{--oro-tinta:#f8efe0;--oro-suave:#d9c9ac;--oro-dorado:#e8c26a;--oro-riel:rgba(248,239,224,.28)}
.oro-pegado{position:sticky;top:0;height:100vh;height:100svh;overflow:hidden;background:#f6f1e6}
.oro-escena{position:absolute;inset:0}
.oro-lienzo{position:absolute;inset:0;width:100%;height:100%;display:block}
.oro-textos{position:absolute;inset:0;pointer-events:none}
.oro-caja{position:absolute;left:clamp(20px,5vw,72px);bottom:clamp(28px,9vh,96px);max-width:min(30rem,calc(100% - 40px));opacity:0;transform:translateY(14px);transition:opacity .55s ease,transform .55s ease}
.oro-caja[data-activa="1"]{opacity:1;transform:none;pointer-events:auto}
.oro-etiqueta{font:600 .75rem/1 var(--font-sans-family,Inter,system-ui,sans-serif);letter-spacing:.22em;text-transform:uppercase;color:var(--oro-dorado);transition:color .5s}
.oro-titulo{margin:.7rem 0 0;font:600 clamp(2rem,4.6vw,3.6rem)/1.04 var(--font-display-family,"Playfair Display",Georgia,serif);letter-spacing:-.02em;color:var(--oro-tinta);transition:color .5s}
.oro-parrafo{margin:1rem 0 0;font:400 clamp(.95rem,1.25vw,1.08rem)/1.6 var(--font-sans-family,Inter,system-ui,sans-serif);color:var(--oro-suave);transition:color .5s}
.oro-cta{margin-top:1.4rem}
.oro-cabecera{position:absolute;left:clamp(20px,5vw,72px);top:clamp(20px,5vh,56px);font:600 .72rem/1 var(--font-sans-family,Inter,system-ui,sans-serif);letter-spacing:.24em;text-transform:uppercase;color:var(--oro-suave);transition:color .5s}
.oro-riel{position:absolute;right:clamp(14px,2.4vw,34px);top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:14px;pointer-events:auto;list-style:none;margin:0;padding:0}
.oro-punto{width:10px;height:10px;border-radius:999px;border:1.5px solid var(--oro-riel);background:transparent;padding:0;cursor:pointer;transition:all .3s}
.oro-punto[aria-current="step"]{background:var(--oro-dorado);border-color:var(--oro-dorado);transform:scale(1.35)}
.oro-punto:focus-visible{outline:2px solid var(--oro-dorado);outline-offset:3px}
.oro-barra{position:absolute;left:0;bottom:0;height:3px;width:100%;transform-origin:left;transform:scaleX(0);background:linear-gradient(90deg,#b18a22,#f1d27b)}
.oro-aviso{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);font:500 .72rem/1 var(--font-sans-family,Inter,system-ui,sans-serif);letter-spacing:.2em;text-transform:uppercase;color:var(--oro-suave);transition:opacity .5s;pointer-events:none}
@media (max-width:1023px){
  .oro-seccion{height:580vh}
  .oro-caja{left:20px;right:20px;bottom:26px;max-width:none;padding:18px 18px 16px;border-radius:18px;background:rgba(246,241,230,.82);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
  .oro-seccion[data-oscuro="1"] .oro-caja{background:rgba(28,22,18,.72)}
  .oro-titulo{font-size:1.75rem}
  .oro-aviso{display:none}
}
.oro-seccion[data-reducido="1"]{height:auto}
.oro-seccion[data-reducido="1"] .oro-pegado{position:relative;height:auto;overflow:visible}
.oro-seccion[data-reducido="1"] .oro-escena{position:relative;height:min(70vh,560px)}
.oro-seccion[data-reducido="1"] .oro-textos{position:relative;display:grid;gap:28px;padding:24px clamp(20px,5vw,72px) 56px;pointer-events:auto}
.oro-seccion[data-reducido="1"] .oro-caja{position:static;opacity:1;transform:none;max-width:40rem}
.oro-seccion[data-reducido="1"] .oro-riel,.oro-seccion[data-reducido="1"] .oro-barra,.oro-seccion[data-reducido="1"] .oro-aviso,.oro-seccion[data-reducido="1"] .oro-cabecera{display:none}
`;

export interface OroAJoyaScrollProps {
  /** Botón o enlace que aparece junto al último capítulo. */
  cta?: ReactNode;
  className?: string;
}

export function OroAJoyaScroll({ cta, className }: OroAJoyaScrollProps) {
  const seccionRef = useRef<HTMLElement | null>(null);
  const pegadoRef = useRef<HTMLDivElement | null>(null);
  const lienzoRef = useRef<HTMLCanvasElement | null>(null);
  const glRef = useRef<HTMLCanvasElement | null>(null);
  const barraRef = useRef<HTMLDivElement | null>(null);
  const avisoRef = useRef<HTMLDivElement | null>(null);
  const [activo, setActivo] = useState(0);
  const [oscuro, setOscuro] = useState(false);
  // El avance lo controla la persona con su scroll, así que se mantiene aunque pida "reducir movimiento".
  const reducido = false;

  useEffect(() => {
    const seccion = seccionRef.current;
    const pegado = pegadoRef.current;
    const lienzo = lienzoRef.current;
    const glLienzo = glRef.current;
    if (!seccion || !pegado || !lienzo || !glLienzo) return;
    if (!lienzo.getContext("2d")) return;

    const movil = window.matchMedia("(max-width: 1023px)").matches;
    const motor: Motor = crearMotor(lienzo, glLienzo, movil);
    const geom: Geom = { W: 1, H: 1, sx: 0, sy: 0, u: 1 };
    let dpr = 1;
    let objetivo = reducido ? 1 : 0;
    let actual = objetivo;
    let visible = reducido;
    let raf = 0;
    let capAct = -1;
    let oscAct = false;

    const medir = () => {
      const r = lienzo.getBoundingClientRect();
      geom.W = Math.max(1, r.width);
      geom.H = Math.max(1, r.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const ancho = geom.W >= 1024;
      const S = Math.min(geom.W * (ancho ? 0.6 : 0.98), geom.H * (ancho ? 0.94 : 0.62));
      geom.u = S / 2;
      geom.sx = geom.W * (ancho ? 0.65 : 0.5);
      geom.sy = geom.H * (ancho ? 0.52 : 0.4);
      motor.medir(geom, dpr);
    };

    const leerScroll = () => {
      if (reducido) { objetivo = 1; return; }
      const r = seccion.getBoundingClientRect();
      const total = Math.max(1, r.height - window.innerHeight);
      objetivo = clamp01(-r.top / total);
    };

    const pintar = (t: number) => {
      motor.pintar(actual, t);
      const os = nivelOscuro(actual);
      pegado.style.backgroundColor = css(mezcla(FONDO_CLARO, FONDO_OSCURO, os));
      if (barraRef.current) barraRef.current.style.transform = `scaleX(${actual})`;
      if (avisoRef.current) avisoRef.current.style.opacity = actual < 0.03 ? "1" : "0";
      let cap = 0;
      for (let i = 0; i < CAPITULOS.length; i++) {
        const umbral = CAPITULOS[i];
        if (umbral !== undefined && actual >= umbral) cap = i;
      }
      if (cap !== capAct) { capAct = cap; setActivo(cap); }
      const osc = os > 0.5;
      if (osc !== oscAct) { oscAct = osc; setOscuro(osc); }
    };

    let antes = 0;
    const ciclo = (ahora: number) => {
      raf = 0;
      if (!visible) { antes = 0; return; }
      // suavizado independiente de los fps: la escena "persigue" al scroll con inercia
      const dt = antes ? Math.min(0.1, (ahora - antes) / 1000) : 1 / 60;
      antes = ahora;
      actual += (objetivo - actual) * (1 - Math.exp(-dt * 4.5));
      if (Math.abs(objetivo - actual) < 0.0004) actual = objetivo;
      pintar(ahora / 1000);
      if (!reducido) raf = requestAnimationFrame(ciclo);
    };
    const arrancar = () => { if (!raf) raf = requestAnimationFrame(ciclo); };

    let temporizador = 0;
    const r0 = seccion.getBoundingClientRect();
    let estable = clamp01(-r0.top / Math.max(1, r0.height - window.innerHeight)); // último p en reposo
    const irAReposo = () => {
      temporizador = 0;
      const r = seccion.getBoundingClientRect();
      const total = Math.max(1, r.height - window.innerHeight);
      const p = clamp01(-r.top / total);
      if (animando) return;
      const desde = reposoManual ?? estable;
      reposoManual = null;
      estable = p;
      if (r.top > window.innerHeight * 0.5 || r.bottom < window.innerHeight * 0.5) return; // la sección no está en pantalla
      let meta: number;
      if (Math.abs(p - desde) < 0.01) meta = REPOSO.reduce((a, b) => (Math.abs(b - p) < Math.abs(a - p) ? b : a));
      else if (p > desde) meta = REPOSO.find((x) => x >= p - 0.001) ?? 1;
      else meta = [...REPOSO].reverse().find((x) => x <= p + 0.001) ?? 0;
      estable = meta;
      if (Math.abs(meta - p) * total < 4) return;
      animarScroll(window.scrollY + r.top + total * meta);
    };
    const alScroll = () => {
      leerScroll();
      arrancar();
      if (reducido || animando) return;
      window.clearTimeout(temporizador);
      temporizador = window.setTimeout(irAReposo, 320);
    };
    const alRedim = () => { medir(); leerScroll(); arrancar(); };

    medir();
    leerScroll();
    actual = objetivo;
    const io = new IntersectionObserver((es) => {
      visible = es.some((e) => e.isIntersecting);
      if (visible) { leerScroll(); arrancar(); }
    }, { rootMargin: "120px 0px" });
    io.observe(seccion);
    const ro = new ResizeObserver(alRedim);
    ro.observe(pegado);
    window.addEventListener("scroll", alScroll, { passive: true });
    window.addEventListener("resize", alRedim);
    if (reducido) { visible = true; pintar(0); }
    else arrancar();
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.clearTimeout(temporizador);
      cancelarAnim?.();
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("scroll", alScroll);
      window.removeEventListener("resize", alRedim);
      motor.destruir();
    };
  }, [reducido]);

  const irA = useCallback((i: number) => {
    const s = seccionRef.current;
    if (!s) return;
    const r = s.getBoundingClientRect();
    const total = Math.max(1, r.height - window.innerHeight);
    const puntoReposo = REPOSO[i];
    if (puntoReposo === undefined) return;
    const destino = window.scrollY + r.top + total * puntoReposo;
    reposoManual = puntoReposo;
    animarScroll(destino);
  }, []);

  return (
    <section
      ref={seccionRef}
      id="del-oro-a-la-joya"
      aria-labelledby="oro-titulo-seccion"
      className={`oro-seccion${className ? ` ${className}` : ""}`}
      data-oscuro={oscuro ? "1" : "0"}
      data-reducido={reducido ? "1" : "0"}
    >
      <style>{ESTILOS}</style>
      <h2 id="oro-titulo-seccion" className="sr-only" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}>
        Del oro a la joya: el proceso de fundición paso a paso
      </h2>
      <div ref={pegadoRef} className="oro-pegado">
        <div className="oro-escena">
          <canvas ref={glRef} className="oro-lienzo" aria-hidden="true" />
          <canvas ref={lienzoRef} className="oro-lienzo" role="img" aria-label="Animación del proceso: pepitas de oro que se funden, se vacían en un molde, se templan en agua y se convierten en un anillo terminado." />
        </div>
        <div className="oro-cabecera" aria-hidden="true">Del oro a la joya</div>
        <div className="oro-textos">
          {TEXTOS.map((c, i) => (
            <div key={c.num} className="oro-caja" data-activa={reducido || activo === i ? "1" : "0"} aria-hidden={reducido || activo === i ? undefined : true}>
              <div className="oro-etiqueta">{c.num} / 05</div>
              <h3 className="oro-titulo">{c.titulo}</h3>
              <p className="oro-parrafo">{c.texto}</p>
              {i === TEXTOS.length - 1 && cta ? <div className="oro-cta">{cta}</div> : null}
            </div>
          ))}
          <ol className="oro-riel" aria-label="Capítulos">
            {TEXTOS.map((c, i) => (
              <li key={c.num}>
                <button type="button" className="oro-punto" aria-label={`Ir al paso ${c.num}: ${c.titulo}`} aria-current={activo === i ? "step" : undefined} onClick={() => irA(i)} />
              </li>
            ))}
          </ol>
        </div>
        <div ref={avisoRef} className="oro-aviso" aria-hidden="true">Desliza para empezar ↓</div>
        <div ref={barraRef} className="oro-barra" aria-hidden="true" />
      </div>
    </section>
  );
}

export default OroAJoyaScroll;
