import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { supabasePublic } from "@/integrations/supabase/client";
import { MAPA, PAISES_GEO } from "./mapa-hispanoamerica-geo";

/**
 * Sección de comunidad con mapa interactivo de Hispanoamérica.
 *
 * Reglas de contenido (no relajar sin revisar con el equipo):
 * - Solo se marcan como "comunidad" los países con talleres del directorio público
 *   (RPC `obtener_directorio_comunidad_publica`). Nunca se afirma presencia comercial.
 * - Los demás países solo indican la región a la que se dirige AURUM LAB.
 * - No se señala ningún país como origen: Sudamérica se resalta como bloque.
 * - AURUM RENDER no se toca: este componente es independiente y no comparte estilos con él.
 */

type FilaDirectorio = {
  tipo: "taller" | "curso";
  participante_id: string;
  nombre: string;
  identidad_nombre: string | null;
  identidad_logo: string | null;
  identidad_pais: string | null;
  imagen_url: string | null;
};

type Taller = { id: string; nombre: string; logo: string; pais: string; paisId: string | null };

type InfoPais = { nombre: string; tradicion?: string };

// BORRADOR: las tradiciones joyeras deben validarse con una fuente antes de publicar.
const PAIS_INFO: Record<string, InfoPais> = {
  mexico: { nombre: "México", tradicion: "plata de Taxco y ópalo de fuego" },
  guatemala: { nombre: "Guatemala", tradicion: "jade maya" },
  honduras: { nombre: "Honduras", tradicion: "ópalo hondureño" },
  "el-salvador": { nombre: "El Salvador" },
  nicaragua: { nombre: "Nicaragua" },
  "costa-rica": { nombre: "Costa Rica", tradicion: "orfebrería precolombina en oro" },
  panama: { nombre: "Panamá", tradicion: "orfebrería precolombina en oro" },
  cuba: { nombre: "Cuba" },
  "republica-dominicana": { nombre: "República Dominicana", tradicion: "larimar y ámbar" },
  "puerto-rico": { nombre: "Puerto Rico" },
  colombia: { nombre: "Colombia", tradicion: "esmeraldas" },
  venezuela: { nombre: "Venezuela", tradicion: "oro y diamantes de la región de Guayana" },
  ecuador: { nombre: "Ecuador", tradicion: "filigrana en oro y plata" },
  peru: { nombre: "Perú", tradicion: "oro, plata y ópalo andino" },
  bolivia: { nombre: "Bolivia", tradicion: "ametrino" },
  chile: { nombre: "Chile", tradicion: "lapislázuli" },
  argentina: { nombre: "Argentina", tradicion: "rodocrosita" },
  paraguay: { nombre: "Paraguay" },
  uruguay: { nombre: "Uruguay", tradicion: "amatista y ágata" },
};

const ALIAS_ISO: Record<string, string> = {
  mx: "mexico",
  gt: "guatemala",
  hn: "honduras",
  sv: "el-salvador",
  ni: "nicaragua",
  cr: "costa-rica",
  pa: "panama",
  cu: "cuba",
  do: "republica-dominicana",
  rd: "republica-dominicana",
  "rep dominicana": "republica-dominicana",
  pr: "puerto-rico",
  co: "colombia",
  ve: "venezuela",
  ec: "ecuador",
  pe: "peru",
  bo: "bolivia",
  cl: "chile",
  ar: "argentina",
  py: "paraguay",
  uy: "uruguay",
};

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const POR_NOMBRE: Map<string, string> = new Map(
  Object.entries(PAIS_INFO).map(([id, info]) => [normalizar(info.nombre), id]),
);

function resolverPais(texto: string): string | null {
  const limpio = normalizar(texto);
  if (!limpio) return null;
  return POR_NOMBRE.get(limpio) ?? ALIAS_ISO[limpio] ?? null;
}

// Cálculo único al cargar el módulo (determinista: igual en servidor y cliente).
const GEO = PAISES_GEO.map((p) => {
  const paso = MAPA.paso;
  const puntos = p.runs
    .map(([fila, col, n]) => {
      const x = (col * paso + paso / 2).toFixed(1);
      const y = (fila * paso + paso / 2).toFixed(1);
      return `M${x} ${y}h${((n - 1) * paso + 0.01).toFixed(2)}`;
    })
    .join("");
  const zona = p.anillos.map((a) => "M" + a.map(([x, y]) => `${x} ${y}`).join("L") + "Z").join("");
  return { ...p, puntos, zona };
});
const HISPANOS = GEO.filter((p) => p.hispano);
// Los países pequeños se dibujan al final para quedar por encima al detectar el puntero.
const HISPANOS_ZONAS = [...HISPANOS].reverse();

// Halo dorado sobre Sudamérica como bloque (sin señalar un país concreto).
const HALO = { cx: 548, cy: 520, rx: 300, ry: 400 } as const;

function nombreDe(id: string): string {
  return PAIS_INFO[id]?.nombre ?? id;
}

export function ComunidadPartners() {
  const { data = [] } = useQuery({
    queryKey: ["logos-talleres-comunidad-home"],
    queryFn: async () => {
      const { data, error } = await (supabasePublic as any).rpc("obtener_directorio_comunidad_publica");
      if (error) throw error;
      return (data ?? []) as FilaDirectorio[];
    },
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const talleres = useMemo<Taller[]>(() => {
    const unicos = new Map<string, Taller>();
    for (const fila of data) {
      if (fila.tipo !== "taller") continue;
      unicos.set(fila.participante_id, {
        id: fila.participante_id,
        nombre: fila.identidad_nombre?.trim() || fila.nombre,
        logo: fila.identidad_logo?.trim() || fila.imagen_url?.trim() || "",
        pais: fila.identidad_pais?.trim() ?? "",
        paisId: null,
      });
    }
    return Array.from(unicos.values());
  }, [data]);

  const cinta = useMemo<Taller[]>(
    () => talleres.length === 0 ? [] : Array.from({ length: Math.ceil(8 / talleres.length) }, () => talleres).flat(),
    [talleres],
  );

  if (cinta.length === 0) return null;

  return (
    <section aria-labelledby="hm-talleres-titulo" className="hm-strip">
      <div className="hm-strip-in">
        <h2 id="hm-talleres-titulo" className="hm-strip-titulo">Conoce a nuestros partners</h2>
        <p className="mt-2 text-center text-sm text-slate-500">
          Joyerías y talleres que forman parte de la comunidad AURUM LAB.
        </p>
        <div
          className="hm-marquee"
          role="region"
          aria-labelledby="hm-talleres-titulo"
          style={{ "--dur": `${Math.max(30, cinta.length * 5.5)}s` } as CSSProperties}
        >
          <div className="hm-track">
            {[false, true].map((duplicado) => (
              <ul key={String(duplicado)} className="hm-grupo" aria-hidden={duplicado || undefined}>
                {cinta.map((t, i) => (
                  <li key={`${t.id}-${i}`} className="hm-item" title={duplicado ? undefined : t.nombre}>
                    <Logo taller={t} tamano="lg" />
                    <span className="hm-item-nombre">{t.nombre}</span>
                    {t.pais && <span className="hm-item-pais">{t.pais}</span>}
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function ComunidadHispanoamerica() {
  const [visible, setVisible] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const [fijado, setFijado] = useState<string | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Misma clave y misma consulta que usaba la sección anterior: comparten caché.
  const { data = [] } = useQuery({
    queryKey: ["logos-talleres-comunidad-home"],
    queryFn: async () => {
      const { data, error } = await (supabasePublic as any).rpc(
        "obtener_directorio_comunidad_publica",
      );
      if (error) throw error;
      return (data ?? []) as FilaDirectorio[];
    },
    staleTime: 5 * 60_000,
    retry: 1,
    enabled: visible,
  });

  const talleres = useMemo<Taller[]>(() => {
    const unicos = new Map<string, Taller>();
    for (const fila of data) {
      if (fila.tipo !== "taller") continue;
      const pais = fila.identidad_pais?.trim() ?? "";
      unicos.set(fila.participante_id, {
        id: fila.participante_id,
        nombre: fila.identidad_nombre?.trim() || fila.nombre,
        logo: fila.identidad_logo?.trim() || fila.imagen_url?.trim() || "",
        pais,
        paisId: pais ? resolverPais(pais) : null,
      });
    }
    return Array.from(unicos.values());
  }, [data]);

  const porPais = useMemo(() => {
    const mapa = new Map<string, Taller[]>();
    for (const t of talleres) {
      if (!t.paisId) continue;
      mapa.set(t.paisId, [...(mapa.get(t.paisId) ?? []), t]);
    }
    return mapa;
  }, [talleres]);

  const paisesComunidad = porPais.size;
  const activo = hover ?? fijado;

  const atajos = useMemo(
    () =>
      HISPANOS.filter((p) => (porPais.get(p.id)?.length ?? 0) > 0)
        .map((p) => ({ id: p.id, nombre: nombreDe(p.id), n: porPais.get(p.id)?.length ?? 0 }))
        .sort((x, y) => y.n - x.n || x.nombre.localeCompare(y.nombre, "es")),
    [porPais],
  );

  const cinta = useMemo<Taller[]>(
    () =>
      talleres.length === 0
        ? []
        : Array.from({ length: Math.ceil(8 / talleres.length) }, () => talleres).flat(),
    [talleres],
  );

  // Margen al salir del país: permite llegar con el cursor al panel sin que se reinicie.
  const salidaRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelarSalida = () => {
    if (salidaRef.current) clearTimeout(salidaRef.current);
    salidaRef.current = null;
  };
  const entrar = (id: string) => {
    cancelarSalida();
    setHover(id);
  };
  const salir = () => {
    cancelarSalida();
    salidaRef.current = setTimeout(() => setHover(null), 250);
  };
  useEffect(
    () => () => {
      if (salidaRef.current) clearTimeout(salidaRef.current);
    },
    [],
  );

  const alternar = (id: string) => setFijado((actual) => (actual === id ? null : id));
  const teclado = (id: string) => (e: KeyboardEvent<SVGPathElement | HTMLButtonElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      alternar(id);
    } else if (e.key === "Escape") {
      setFijado(null);
      setHover(null);
    }
  };

  const infoActiva = activo ? PAIS_INFO[activo] : undefined;
  const talleresActivo = activo ? (porPais.get(activo) ?? []) : [];

  return (
    <>
    <section
      ref={sectionRef}
      id="comunidad-hispanoamerica"
      aria-labelledby="comunidad-hispanoamerica-titulo"
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 900px" }}
      className="hm-sec"
    >
      <style>{ESTILOS}</style>
      <div className="hm-wrap">
        <header className="hm-head">
          <h2 id="comunidad-hispanoamerica-titulo" className="hm-titulo">
            Comunidad global de talleres de joyería
          </h2>
        </header>

        <div className="hm-map" data-visible={visible ? "true" : "false"}>
          <svg
            viewBox={`0 0 ${MAPA.ancho} ${MAPA.alto}`}
            role="group"
            aria-label="Mapa interactivo de Hispanoamérica"
            className="hm-svg"
            style={{ "--hm-paso": MAPA.paso } as CSSProperties}
          >
            <defs>
              <radialGradient id="hm-halo-grad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#C5A36B" stopOpacity="0.2" />
                <stop offset="40%" stopColor="#C5A36B" stopOpacity="0.085" />
                <stop offset="75%" stopColor="#C5A36B" stopOpacity="0.02" />
                <stop offset="100%" stopColor="#C5A36B" stopOpacity="0" />
              </radialGradient>
            </defs>
            <ellipse className="hm-halo" {...HALO} fill="url(#hm-halo-grad)" aria-hidden="true" />

            {GEO.map((p, i) => {
              const enComunidad = (porPais.get(p.id)?.length ?? 0) > 0;
              const tipo = !p.hispano ? "vecino" : enComunidad ? "comunidad" : "region";
              return (
                <g
                  key={p.id}
                  className={`hm-pais hm-${tipo}`}
                  data-activo={activo === p.id ? "true" : "false"}
                  style={{ "--i": i } as CSSProperties}
                  aria-hidden="true"
                >
                  {enComunidad && <path className="hm-glow" d={p.puntos} />}
                  <path className="hm-dots" d={p.puntos} />
                </g>
              );
            })}

            {HISPANOS.filter((p) => (porPais.get(p.id)?.length ?? 0) > 0).map((p, i) => (
              <g key={`pin-${p.id}`} className="hm-marca" aria-hidden="true">
                <circle
                  className="hm-pulso"
                  cx={p.centro[0]}
                  cy={p.centro[1]}
                  r="6"
                  style={{ "--d": `${i * 0.9}s` } as CSSProperties}
                />
                <circle className="hm-pin" cx={p.centro[0]} cy={p.centro[1]} r="3.2" />
                <text className="hm-label" x={p.centro[0]} y={p.centro[1] + 20} textAnchor="middle">
                  {nombreDe(p.id)}
                </text>
              </g>
            ))}

            {HISPANOS_ZONAS.map((p) => {
              const n = porPais.get(p.id)?.length ?? 0;
              const etiqueta = `${nombreDe(p.id)}${
                n > 0
                  ? `, ${n} ${n === 1 ? "taller" : "talleres"} de la comunidad`
                  : ", región a la que se dirige AURUM LAB"
              }`;
              return (
                <path
                  key={`zona-${p.id}`}
                  d={p.zona}
                  className="hm-hit"
                  role="button"
                  tabIndex={0}
                  aria-label={etiqueta}
                  aria-pressed={fijado === p.id}
                  onPointerEnter={(e) => {
                    if (e.pointerType === "mouse") entrar(p.id);
                  }}
                  onPointerLeave={salir}
                  onFocus={() => setHover(p.id)}
                  onBlur={() => setHover(null)}
                  onClick={() => alternar(p.id)}
                  onKeyDown={teclado(p.id)}
                />
              );
            })}
          </svg>
        </div>

        <div className="hm-info">
          <div
            className="hm-panel"
            aria-live="polite"
            onPointerEnter={cancelarSalida}
            onPointerLeave={salir}
          >
            {activo && infoActiva ? (
              <>
                <span
                  className="hm-badge"
                  data-comunidad={talleresActivo.length > 0 ? "true" : "false"}
                >
                  {talleresActivo.length > 0
                    ? "Comunidad AURUM LAB"
                    : "Región a la que se dirige AURUM LAB"}
                </span>
                <p className="hm-pais-nombre">{infoActiva.nombre}</p>
                {infoActiva.tradicion && (
                  <p className="hm-texto">Tradición joyera asociada: {infoActiva.tradicion}.</p>
                )}
                {talleresActivo.length > 0 ? (
                  <ListaTalleres key={activo} talleres={talleresActivo} />
                ) : (
                  <p className="hm-texto hm-suave">
                    Todavía no hay talleres de {infoActiva.nombre} en la comunidad. ¿Tienes uno? Puedes
                    ser de los primeros.
                  </p>
                )}
              </>
            ) : (
              <>
                <span className="hm-badge" data-comunidad="true">
                  Comunidad AURUM LAB
                </span>
                {talleres.length > 0 ? (
                  <p className="hm-pais-nombre">
                    {talleres.length} {talleres.length === 1 ? "taller" : "talleres"}
                    {paisesComunidad > 0 && (
                      <>
                        {" "}
                        en {paisesComunidad} {paisesComunidad === 1 ? "país" : "países"}
                      </>
                    )}
                  </p>
                ) : (
                  <p className="hm-pais-nombre">Una comunidad que empieza a crecer</p>
                )}
                <p className="hm-texto hm-suave">
                  Pasa el cursor o toca un país para ver su tradición joyera y los talleres de la
                  comunidad.
                </p>
                {atajos.length > 0 && (
                  <div className="hm-rapidos" role="group" aria-label="Países con talleres de la comunidad">
                    {atajos.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className="hm-chip"
                        data-comunidad="true"
                        aria-pressed={fijado === c.id}
                        onClick={() => alternar(c.id)}
                        onKeyDown={teclado(c.id)}
                      >
                        {c.nombre} · {c.n}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="hm-acciones">
            <Link to="/directorio" className="hm-btn">
              Ver la Red de Joyerías
            </Link>
          </div>

          <div className="hm-leyenda">
            <p className="hm-leyenda-items">
              <span>
                <i className="hm-clave hm-clave-oro" aria-hidden="true" />
                Países con talleres de la comunidad AURUM LAB
              </span>
              <span>
                <i className="hm-clave hm-clave-azul" aria-hidden="true" />
                Región a la que se dirige la plataforma
              </span>
            </p>
            <p>El mapa no indica presencia comercial.</p>
          </div>
        </div>

      </div>
    </section>


    </>
  );
}

/**
 * Lista de talleres de un país. Si no caben en el panel, suben solos en bucle
 * (sin scroll manual); se pausan al pasar el cursor o al enfocar.
 */
function nombreTallerLimpio(taller: Taller): string {
  const nombre = taller.nombre.trim();
  const pais = taller.pais.trim();
  if (!pais) return nombre;
  const sufijo = nombre.slice(-pais.length);
  if (sufijo.localeCompare(pais, "es", { sensitivity: "base" }) !== 0) return nombre;
  const prefijo = nombre.slice(0, -pais.length);
  if (!/[\\s,·|–—-]$/.test(prefijo)) return nombre;
  return prefijo.replace(/[\\s,·|–—-]+$/, "").trim() || nombre;
}

function ListaTalleres({ talleres }: { talleres: Taller[] }) {
  const viewport = useRef<HTMLDivElement | null>(null);
  const lista = useRef<HTMLUListElement | null>(null);
  const [alto, setAlto] = useState(0);
  const [anima, setAnima] = useState(false);

  useEffect(() => {
    const v = viewport.current;
    const l = lista.current;
    if (!v || !l) return;
    const medir = () => {
      setAlto(l.offsetHeight);
      setAnima(l.offsetHeight > v.clientHeight + 1);
    };
    medir();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(medir);
    ro.observe(v);
    ro.observe(l);
    return () => ro.disconnect();
  }, [talleres]);

  const copias = anima ? [false, true] : [false];
  return (
    <div
      ref={viewport}
      className="hm-vp"
      data-anima={anima ? "true" : "false"}
      tabIndex={anima ? 0 : undefined}
      role={anima ? "group" : undefined}
      aria-label={anima ? "Talleres de la comunidad en este país" : undefined}
    >
      <div
        className="hm-pista"
        data-anima={anima ? "true" : "false"}
        style={{ "--dur": `${Math.max(8, alto / 26)}s` } as CSSProperties}
      >
        {copias.map((duplicado) => (
          <ul
            key={String(duplicado)}
            ref={duplicado ? undefined : lista}
            className="hm-lista"
            aria-hidden={duplicado || undefined}
          >
            {talleres.map((t, k) => (
              <li key={t.id} style={{ "--k": k } as CSSProperties}>
                <Logo taller={t} tamano="sm" />
                <span className="hm-taller-datos"><span className="hm-taller-nombre">{nombreTallerLimpio(t)}</span>{t.pais && <span className="hm-taller-pais">{t.pais}</span>}</span>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}

function Logo({ taller, tamano }: { taller: Taller; tamano: "sm" | "lg" }) {
  const inicial = taller.nombre.trim().charAt(0).toUpperCase() || "A";
  return (
    <span className={`hm-logo hm-logo-${tamano}`}>
      {taller.logo ? (
        <img
          src={taller.logo}
          alt=""
          width={tamano === "lg" ? 164 : 30}
          height={tamano === "lg" ? 68 : 30}
          loading="lazy"
          decoding="async"
        />
      ) : (
        <b aria-hidden="true">{inicial}</b>
      )}
    </span>
  );
}

const ESTILOS = `
.hm-sec{position:relative;isolation:isolate;overflow:hidden;color:#f4efe4;border-block:1px solid #1b2c3c;
  background:radial-gradient(1000px 520px at 85% 0%,rgba(197,163,107,.10),transparent 60%),linear-gradient(180deg,#0b1520 0%,#0e1b28 100%)}
.hm-wrap{max-width:1240px;margin:0 auto;padding:72px 20px;display:grid;gap:36px;grid-template-columns:minmax(0,1fr);
  grid-template-areas:"head" "map" "info"}
@media(min-width:960px){.hm-wrap{padding:96px 48px;gap:24px 64px;grid-template-columns:minmax(0,1fr) minmax(0,1fr);
  grid-template-areas:"map head" "map info";align-items:center}}
.hm-info,.hm-head{min-width:0}
.hm-head{grid-area:head}
.hm-eyebrow{margin:0;font-size:10px;font-weight:700;letter-spacing:.24em;color:#D9BD8B}
.hm-titulo{margin:14px 0 0;font-size:clamp(1.9rem,4.4vw,3.1rem);line-height:1.06;font-weight:800;letter-spacing:-.035em;color:#fbf8f1}
.hm-titulo span{color:#D9BD8B}
.hm-sub{margin:16px 0 0;max-width:34rem;font-size:1rem;line-height:1.65;color:rgba(244,239,228,.68)}
.hm-map{grid-area:map;position:relative;width:100%;max-width:560px;margin:0 auto}
.hm-svg{display:block;width:100%;height:auto;aspect-ratio:${MAPA.ancho}/${MAPA.alto};overflow:visible}
.hm-dots,.hm-glow{fill:none;stroke-linecap:round;stroke-dasharray:0 var(--hm-paso)}
.hm-dots{stroke-width:3.1;transition:stroke .25s ease}
.hm-glow{stroke-width:8;stroke:#C5A36B;opacity:.16}
.hm-vecino .hm-dots{stroke:#263b4f}
.hm-region .hm-dots{stroke:#4b6680}
.hm-comunidad .hm-dots{stroke:#E4CB97}
.hm-region[data-activo="true"] .hm-dots{stroke:#C5A36B}
.hm-comunidad[data-activo="true"] .hm-dots{stroke:#FFF1CC}
.hm-comunidad[data-activo="true"] .hm-glow{opacity:.32}
.hm-halo{transform-origin:center;transform-box:fill-box}
.hm-hit{fill:rgba(0,0,0,0);stroke:rgba(0,0,0,0);stroke-width:10;stroke-linejoin:round;pointer-events:all;cursor:pointer;outline:none}
.hm-hit:focus-visible{stroke:#fff;stroke-opacity:.85;stroke-width:1.6;fill:rgba(197,163,107,.14)}
.hm-pin{fill:#fff7e0}
.hm-pulso{fill:none;stroke:#E9D3A3;stroke-width:1.5;transform-box:fill-box;transform-origin:center;animation:hm-pulso 3.6s ease-out infinite;animation-delay:var(--d,0s)}
.hm-label{font:600 15px Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;fill:#F2DFAE;paint-order:stroke;stroke:#0b1520;stroke-width:4px;pointer-events:none}
.hm-map[data-visible="false"] .hm-pais,.hm-map[data-visible="false"] .hm-marca{opacity:0}
.hm-map[data-visible="true"] .hm-pais{animation:hm-entra .9s cubic-bezier(.2,.7,.2,1) both;animation-delay:calc(var(--i,0)*45ms)}
.hm-map[data-visible="true"] .hm-marca{animation:hm-entra 1s ease 1s both}
.hm-map[data-visible="true"] .hm-comunidad .hm-glow{animation:hm-respira 5.5s ease-in-out 1.2s infinite}
.hm-map[data-visible="true"] .hm-halo{animation:hm-halo 9s ease-in-out infinite}
@keyframes hm-sube{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes hm-entra{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@keyframes hm-respira{0%,100%{opacity:.12}50%{opacity:.3}}
@keyframes hm-halo{0%,100%{opacity:.85}50%{opacity:1}}
@keyframes hm-pulso{0%{transform:scale(.7);opacity:.8}70%{opacity:0}100%{transform:scale(3.6);opacity:0}}
@media(max-width:639px){.hm-label{display:none}.hm-dots{stroke-width:3.5}}
@media(prefers-reduced-motion:reduce){
  .hm-pista{animation:none!important}
  .hm-info .hm-vp{overflow-y:auto!important;-webkit-mask-image:none!important;mask-image:none!important}
  .hm-taller-datos{display:flex;min-width:0;flex-direction:column;gap:2px}
.hm-taller-nombre{font-weight:600}
.hm-taller-pais{font-size:9px;line-height:1.2;letter-spacing:.12em;text-transform:uppercase;color:rgba(244,239,228,.62)}
.hm-lista[aria-hidden="true"]{display:none}
  .hm-pais,.hm-marca,.hm-glow,.hm-halo,.hm-pulso,.hm-lista li{animation:none!important}
  .hm-map[data-visible="false"] .hm-pais,.hm-map[data-visible="false"] .hm-marca{opacity:1}
  .hm-pulso{display:none}
}
.hm-info{grid-area:info;display:flex;flex-direction:column;gap:18px;min-width:0}
.hm-panel{box-sizing:border-box;height:19rem;display:flex;flex-direction:column;overflow:hidden;border:1px solid rgba(197,163,107,.28);border-radius:20px;padding:20px 22px;
  background:linear-gradient(180deg,rgba(255,255,255,.055),rgba(255,255,255,.02));box-shadow:0 18px 40px rgba(0,0,0,.28)}
.hm-badge{display:inline-flex;align-items:center;gap:8px;border-radius:999px;border:1px solid rgba(244,239,228,.2);padding:4px 10px;
  font-size:10px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:rgba(244,239,228,.72)}
.hm-badge[data-comunidad="true"]{border-color:rgba(217,189,139,.55);color:#F2DFAE}
.hm-pais-nombre{margin:12px 0 0;font-size:1.5rem;font-weight:800;letter-spacing:-.02em;color:#fff}
.hm-texto{margin:8px 0 0;overflow-wrap:anywhere;font-size:.9rem;line-height:1.6;color:rgba(244,239,228,.82)}
.hm-suave{color:rgba(244,239,228,.6)}
.hm-vp{flex:1 1 auto;min-height:0;margin-top:14px;overflow:hidden;outline:none}
.hm-vp[data-anima="true"]{-webkit-mask-image:linear-gradient(180deg,transparent 0,#000 9%,#000 88%,transparent 100%);mask-image:linear-gradient(180deg,transparent 0,#000 9%,#000 88%,transparent 100%)}
.hm-vp:focus-visible{box-shadow:0 0 0 2px rgba(242,223,174,.8);border-radius:10px}
.hm-pista{display:flex;flex-direction:column}
.hm-pista[data-anima="true"]{animation:hm-lista-sube var(--dur,14s) linear infinite;will-change:transform}
.hm-vp:hover .hm-pista,.hm-vp:focus-within .hm-pista{animation-play-state:paused}
.hm-lista{list-style:none;margin:0;padding:0 4px 12px 0;display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px 16px}
@keyframes hm-lista-sube{from{transform:translateY(0)}to{transform:translateY(-50%)}}
.hm-lista li{animation:hm-sube .5s cubic-bezier(.2,.7,.2,1) both;animation-delay:calc(var(--k,0)*70ms);display:flex;align-items:center;gap:12px;min-width:0;font-size:.9rem;font-weight:600;color:#fff}
.hm-lista li span:last-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hm-rapidos{display:flex;flex-wrap:wrap;gap:8px;margin-top:18px}
.hm-chip{flex:0 0 auto;border-radius:999px;border:1px solid rgba(244,239,228,.16);background:transparent;padding:7px 13px;
  font:500 12px Inter,ui-sans-serif,system-ui,sans-serif;color:rgba(244,239,228,.78);cursor:pointer;transition:border-color .2s,background .2s,color .2s}
.hm-chip:hover{border-color:rgba(217,189,139,.6);color:#fff}
.hm-chip[data-comunidad="true"]{border-color:rgba(217,189,139,.5);color:#F2DFAE}
.hm-chip[aria-pressed="true"]{background:rgba(197,163,107,.2);border-color:#D9BD8B;color:#fff}
.hm-chip:focus-visible,.hm-btn:focus-visible{outline:2px solid #F2DFAE;outline-offset:2px}
.hm-acciones{display:flex;flex-wrap:wrap;gap:12px}
.hm-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;border-radius:12px;padding:0 20px;
  background:#f8c928;color:#17232d;font-size:.9rem;font-weight:800;text-decoration:none;transition:background .2s,transform .2s}
.hm-btn:hover{background:#ffe071;transform:translateY(-1px)}
.hm-btn-sec{background:transparent;color:#f4efe4;border:1px solid rgba(244,239,228,.28)}
.hm-btn-sec:hover{background:rgba(255,255,255,.06);border-color:rgba(217,189,139,.6)}
.hm-flecha{width:16px;height:16px;transition:transform .2s}
.hm-btn:hover .hm-flecha{transform:translateX(3px)}
.hm-leyenda{font-size:.75rem;line-height:1.7;color:rgba(244,239,228,.55)}
.hm-leyenda p{margin:0}
.hm-leyenda-items{display:flex;flex-wrap:wrap;gap:2px 18px}
.hm-leyenda-items span{display:inline-flex;align-items:center;gap:7px}
.hm-clave{display:inline-block;flex:0 0 auto;width:9px;height:9px;border-radius:50%}
.hm-clave-oro{background:#E4CB97}
.hm-clave-azul{background:#4b6680}
.hm-logo{box-sizing:border-box;display:flex;align-items:stretch;justify-content:center;flex:0 0 auto;background:#fff;overflow:hidden}
.hm-logo img{display:block;flex:1 1 auto;min-width:0;min-height:0;width:100%;height:100%;max-width:100%;max-height:100%;object-fit:contain;object-position:center}
.hm-logo b{margin:auto;color:#17232d;font-weight:800}
.hm-logo-sm{width:36px;height:36px;border-radius:10px;padding:3px}
.hm-logo-lg{width:184px;height:88px;border-radius:14px;padding:10px;border:1px solid #e2e8f0}
.hm-strip{background:#fff;border-bottom:1px solid #e2e8f0}
.hm-strip-in{max-width:1240px;margin:0 auto;padding:56px 20px 64px}
.hm-strip-titulo{margin:0;text-align:center;font-size:clamp(1.05rem,2vw,1.4rem);font-weight:500;line-height:1.5;letter-spacing:-.015em;color:#4b5560}
.hm-marquee{overflow:hidden;margin-top:32px;padding:4px 0;-webkit-mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent);mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent)}
.hm-track{display:flex;width:max-content;animation:hm-marquee var(--dur,55s) linear infinite;will-change:transform}
.hm-marquee:hover .hm-track,.hm-marquee:focus-within .hm-track{animation-play-state:paused}
.hm-grupo{display:flex;flex:0 0 auto;gap:clamp(2rem,4vw,4rem);margin:0;padding:0 clamp(2rem,4vw,4rem) 0 0;list-style:none}
.hm-item{display:flex;flex-direction:column;align-items:center;gap:8px;width:176px;flex:0 0 auto}
.hm-item-nombre{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.8rem;font-weight:600;color:#334155;text-align:center}
.hm-item-pais{font-size:10px;font-weight:500;letter-spacing:.16em;text-transform:uppercase;color:#64748b}
@keyframes hm-marquee{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@media(max-width:639px){.hm-item{width:156px}.hm-logo-lg{width:148px;height:72px;padding:8px}.hm-strip-in{padding:44px 20px 52px}}
`;
