import { NavDropdown } from "@/components/nav/NavDropdown";
import { ClientOnly, createFileRoute, Link } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabasePublic } from "@/integrations/supabase/client";
import { RegistroTaller } from "@/components/RegistroTaller";
const AuriPublicoBoton = lazy(() => import("@/components/auri/AuriPublicoBoton").then((m) => ({ default: m.AuriPublicoBoton })));
import { AurumProductShowcase } from "@/components/AurumProductShowcase";
import { SolicitarDemo } from "@/components/SolicitarDemo";
// Decoración de Navidad: se carga aparte para no retrasar el contenido principal.
const EstrellasNavidad = lazy(() => import("@/components/EstrellasNavidad").then((m) => ({ default: m.EstrellasNavidad })));
const CuentaRegresivaNavidad = lazy(() => import("@/components/CuentaRegresivaNavidad").then((m) => ({ default: m.CuentaRegresivaNavidad })));
const MiniAurumRender = lazy(() => import("@/components/MiniAurumRender").then((m) => ({ default: m.MiniAurumRender })));
import { ArrowRight, BookOpen, Calculator, Check, Cloud, Facebook, Youtube, Gem, Menu, MonitorSmartphone, Layers3, ChartNoAxesCombined, Camera, X, ChevronDown, UsersRound, GraduationCap, Send, Globe, Code2, RefreshCw, Sparkles } from "lucide-react";
import heroColgante from "@/assets/diseno-colgante.jpg";
const heroTallerConnected = "/taller_del_joyero_web_cabello.webp";



// En PC de escritorio (pantalla amplia + puntero preciso) los accesos
// se abren en una pestaña independiente. Tablets y móviles conservan la pestaña.
function esPCDeEscritorio() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(min-width: 1024px) and (hover: hover) and (pointer: fine)").matches;
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Software para talleres de joyería: gestión y 3D | AURUM LAB" },
      {
        name: "description",
        content:
          "Software para talleres de joyería: gestiona clientes y pedidos, calcula aleaciones y diseña joyas con CAD y renderizado 3D en AURUM LAB.",
      },
      { name: "robots", content: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" },
      { name: "application-name", content: "AURUM LAB" },
      { property: "og:site_name", content: "AURUM LAB | Taller del Joyero" },
      { property: "og:locale", content: "es_PE" },
      { property: "og:title", content: "Software para talleres de joyería: gestión y 3D | AURUM LAB" },
      {
        property: "og:description",
        content: "Software para talleres de joyería: gestión, calculadoras técnicas, diseño CAD y renderizado 3D profesional con AURUM LAB.",
      },
      { property: "og:image", content: "https://www.tallerdeljoyero.com/taller_del_joyero_web_cabello.webp" },
      { property: "og:image:alt", content: "AURUM LAB, plataforma digital para gestión y diseño 3D de joyería" },
      { property: "og:image:type", content: "image/webp" },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.tallerdeljoyero.com/" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Software para talleres de joyería: gestión y 3D | AURUM LAB" },
      { name: "twitter:description", content: "Software para talleres de joyería: gestión, calculadoras técnicas, diseño CAD y renderizado 3D profesional." },
      { name: "twitter:image", content: "https://www.tallerdeljoyero.com/taller_del_joyero_web_cabello.webp" },
      { name: "twitter:image:alt", content: "AURUM LAB, plataforma digital para gestión y diseño 3D de joyería" },
    ],
    links: [{ rel: "canonical", href: "https://www.tallerdeljoyero.com/" }],
  }),
  component: InicioPublico,
});

const soluciones = [
  { titulo: "AURUM RENDER", texto: "Diseño y presentación profesional de joyería en 3D.", icono: Gem, to: "/" as const, hash: "aurum-render" },
  { titulo: "Herramientas técnicas", texto: "Calculadoras y recursos especializados para el trabajo joyero.", icono: Calculator, to: "/herramientas-publicas" as const },
  { titulo: "Gestión de tu taller", texto: "Clientes, cotizaciones, pedidos, ventas y producción en un solo lugar.", icono: ChartNoAxesCombined, to: "/auth" as const },
  { titulo: "Mi Nube y catálogo digital", texto: "Organiza tus archivos y presenta tus diseños y colecciones.", icono: Cloud, to: "/auth" as const },
  { titulo: "AURUM TRANSFERS", texto: "Envía y recibe archivos de diseño de forma sencilla.", icono: Send, to: "/transfer" as const },
  { titulo: "Aula de Formación", texto: "Cursos y laboratorios para aprender diseño y técnicas joyeras.", icono: GraduationCap, to: "/cursos-diseno-3d" as const },
];


function formatoPrecio(valor: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(valor);
}

function PlanesPublicos() {
  const [periodicidad, setPeriodicidad] = useState<"mensual" | "trimestral" | "anual">("mensual");
  const [planCapacidadesAbierto, setPlanCapacidadesAbierto] = useState<string | null>(null);
  const moneda = "USD";

  const { data: cuotasPlanes, isLoading: cargandoCuotas, isError: errorCuotas } = useQuery({
    queryKey: ["planes-comerciales-publicos"],
    queryFn: async () => {
      const { data, error } = await supabasePublic
        .from("aurum_plan_quotas")
        .select("plan_id,operaciones_comerciales_mes,almacenamiento_mib,productos_catalogo_max,carpetas_mi_nube_max");
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: 1,
    enabled: planCapacidadesAbierto !== null,
  });
  const periodos = {
    mensual: { etiqueta: "Mensual", meses: 1, descuento: 0 },
    trimestral: { etiqueta: "Trimestral", meses: 3, descuento: 0.10 },
    anual: { etiqueta: "Anual", meses: 12, descuento: 0.25 },
  } as const;
  const periodo = periodos[periodicidad];
  const precios = { taller: 9, profesional: 24 };
  const planes = [
    {
      id: "emprendedor", nombre: "Emprendedor", precioMensual: 0, gratis: true,
      descripcion: "Empieza con herramientas para tu taller.",
      funciones: ["Calculadoras para el taller", "Visor 3D público", "Conoce AURUM LAB"],
      destacado: false, accion: "Explorar herramientas", href: "/herramientas-publicas" as const,
    },
    {
      id: "taller", nombre: "Taller", precioMensual: precios.taller, gratis: false,
      descripcion: "Lleva el control de tu trabajo diario.",
      funciones: ["Registro de clientes y cotizaciones", "Seguimiento de pedidos, ventas y contratos", "Catálogo digital para tus joyas", "Mi Nube", "Más herramientas según tu plan"],
      destacado: false, accion: "Acceder a la plataforma", href: "/auth" as const,
    },
    {
      id: "profesional", nombre: "Profesional", precioMensual: precios.profesional, gratis: false,
      descripcion: "Incluye todo lo del plan Taller y permite trabajar con más capacidad.",
      funciones: ["Todo lo del plan Taller", "Más espacio para gestionar el trabajo", "Más espacio para guardar archivos", "Más uso de las herramientas"],
      destacado: true, accion: "Acceder a la plataforma", href: "/auth" as const,
    },
    {
      id: "empresarial", nombre: "Empresarial", precioMensual: null, gratis: false,
      descripcion: "Para talleres con varias personas o sedes.",
      funciones: ["Funciones para trabajar en equipo", "Gestión de varias sedes", "Recursos para cada taller", "Ayuda para elegir un plan"],
      destacado: false, accion: "Consultar solución", href: "/auth" as const,
    },
  ];
  return (
    <>
      <p className="mt-4 text-center text-xs font-semibold text-slate-600">Precios en dólares estadounidenses (USD).</p>
      <p className="mt-2 text-center text-xs text-slate-500">Elige un periodo de pago y ahorra.</p>
      <div className="mx-auto mt-4 flex w-fit flex-wrap justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5" role="group" aria-label="Modalidad de pago">
        {(["mensual", "trimestral", "anual"] as const).map((opcion) => (
          <button key={opcion} type="button" onClick={() => setPeriodicidad(opcion)} aria-pressed={periodicidad === opcion}
            className={"rounded-xl px-4 py-2.5 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4aa19] " + (periodicidad === opcion ? "bg-[#17232d] text-white" : "text-slate-600 hover:bg-slate-100")}>
            {periodos[opcion].etiqueta}{opcion === "trimestral" ? " · 10 % menos" : opcion === "anual" ? " · 25 % menos" : ""}
          </button>
        ))}
      </div>
      <div className="mt-7 grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {planes.map((plan) => {
          const tienePrecio = typeof plan.precioMensual === "number";
          const precioMensual = plan.precioMensual ?? 0;
          const totalPeriodo = precioMensual * periodo.meses * (1 - periodo.descuento);
          return (
            <article key={plan.nombre} role="button" tabIndex={0} aria-haspopup="dialog" aria-expanded={planCapacidadesAbierto === plan.nombre} aria-label={"Ver capacidades del plan " + plan.nombre} onMouseEnter={() => setPlanCapacidadesAbierto(plan.nombre)} onMouseLeave={() => setPlanCapacidadesAbierto(current => current === plan.nombre ? null : current)} onClick={() => setPlanCapacidadesAbierto(plan.nombre)} onFocus={() => setPlanCapacidadesAbierto(plan.nombre)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPlanCapacidadesAbierto(current => current === plan.nombre ? null : current); }} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setPlanCapacidadesAbierto(current => current === plan.nombre ? null : plan.nombre); } }} className={"relative flex h-full cursor-pointer flex-col rounded-2xl border bg-white p-5 shadow-[0_4px_18px_rgba(15,23,42,.035)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(15,23,42,.09)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4aa19] sm:p-6 " + (plan.destacado ? "border-[#d4aa19] ring-1 ring-[#d4aa19]" : "border-slate-200")}>
              {plan.destacado && <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#f8c928] px-3 py-1 text-[10px] font-bold text-[#17232d]">Más capacidades</span>}
              <h3 className="mt-1 text-lg font-bold text-[#17232d]">{plan.nombre}</h3>
              <p className="mt-2 min-h-10 text-xs leading-5 text-slate-500">{plan.descripcion}</p>
              <div className="mt-5 min-h-[108px]">
                {!tienePrecio && <p className="mt-2 text-2xl font-extrabold tracking-tight text-[#17232d]">A medida</p>}
                {tienePrecio && plan.gratis && <p className="mt-2 text-2xl font-extrabold tracking-tight text-[#17232d]">Gratis</p>}
                {tienePrecio && !plan.gratis && (
                  <>
                    <p className="mt-1 text-2xl font-extrabold tracking-tight text-[#17232d]">{formatoPrecio(totalPeriodo)}<span className="ml-1 text-xs font-medium text-slate-500">{periodicidad === "mensual" ? "al mes" : "por " + periodo.meses + " meses"}</span></p>
                    {periodo.descuento > 0 && <p className="mt-1 text-xs text-slate-500"><span className="line-through">{formatoPrecio(precioMensual * periodo.meses)}</span> <span className="font-semibold text-emerald-700">Ahorra {formatoPrecio(precioMensual * periodo.meses - totalPeriodo)} ({Math.round(periodo.descuento * 100)} %)</span></p>}
                    {periodicidad !== "mensual" && <p className="mt-1 text-[10px] text-slate-500">Equivale a {formatoPrecio(totalPeriodo / periodo.meses)} al mes</p>}
                  </>
                )}
              </div>
              <ul className="mt-4 flex-1 space-y-3 border-t border-slate-100 pt-4">
                {plan.funciones.map((funcion) => <li key={funcion} className="flex items-start gap-2 text-xs leading-5 text-slate-600"><Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />{funcion}</li>)}
              </ul>
              <Link to={plan.href} onClick={event => event.stopPropagation()} className={"mt-6 inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4aa19] " + (plan.destacado ? "bg-[#17232d] text-white hover:bg-[#293b49]" : "border border-slate-300 text-[#17232d] hover:border-[#d4aa19] hover:bg-[#fffbee]")}>
                {plan.accion} <ArrowRight className="size-3.5" />
              </Link>
              {(() => {
                const cuota = cuotasPlanes?.find((item) => item.plan_id === plan.id);
                const formatoLimite = (value: number | null | undefined) =>
                  value == null ? (cargandoCuotas ? "Cargando…" : errorCuotas ? "No disponible" : "—")
                    : value < 0 ? "Sin límite" : value.toLocaleString("es-PE");
                const formatoAlmacenamiento = (mib: number | null | undefined) =>
                  mib == null ? (cargandoCuotas ? "Cargando…" : errorCuotas ? "No disponible" : "—")
                    : mib < 0 ? "Sin límite"
                    : mib >= 1024 ? Number((mib / 1024).toFixed(2)).toLocaleString("es-PE") + " GB"
                    : mib + " MB";
                const campos = [
                  { label: "Productos catálogo", value: formatoLimite(cuota?.productos_catalogo_max) },
                  { label: "Operaciones/mes", value: formatoLimite(cuota?.operaciones_comerciales_mes) },
                  { label: "Almacenamiento", value: formatoAlmacenamiento(cuota?.almacenamiento_mib) },
                  { label: "Carpetas Mi Nube", value: formatoLimite(cuota?.carpetas_mi_nube_max) },
                ];
                return <div className={"absolute inset-0 z-20 flex flex-col overflow-y-auto rounded-2xl border border-[#d4aa19] bg-gradient-to-br from-[#17232d] via-[#1d2c38] to-[#101a23] p-5 shadow-[0_20px_45px_rgba(10,20,32,.3)] transition duration-200 ease-out sm:p-6 " + (planCapacidadesAbierto === plan.nombre ? "visible translate-y-0 opacity-100" : "invisible pointer-events-none translate-y-1 opacity-0")} role="dialog" aria-modal="false" aria-labelledby={"capacidades-plan-title-" + plan.nombre}>
                  <div className="flex items-start justify-between gap-3">
                    <div><span className="inline-flex rounded-full border border-[#d4aa19]/40 bg-[#d4aa19]/10 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[.16em] text-[#f2c94c]">Capacidades del plan</span><h3 id={"capacidades-plan-title-" + plan.nombre} className="mt-2 text-lg font-bold text-white">Plan {plan.nombre}</h3><p className="mt-1 text-xs text-slate-300">Recursos disponibles para tu taller.</p></div>
                    <button type="button" onClick={event => { event.stopPropagation(); setPlanCapacidadesAbierto(null); }} aria-label="Cerrar capacidades" className="shrink-0 rounded-lg p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"><X className="size-5" /></button>
                  </div>
                  <div className="mt-5 grid flex-1 content-start grid-cols-2 gap-3">
                    {campos.map((campo, index) => { const Icono = [Gem, ChartNoAxesCombined, Cloud, Calculator][index]; return <div key={campo.label} className="rounded-xl border border-white/10 bg-white/[.06] p-3 shadow-inner"><div className="mb-2 flex size-7 items-center justify-center rounded-lg bg-[#d4aa19]/15 text-[#f2c94c]">{Icono ? <Icono className="size-4" /> : null}</div><p className="text-[10px] leading-4 text-slate-300">{campo.label}</p><p className="mt-1 text-2xl font-bold tabular-nums text-white">{campo.value}</p></div>; })}
                  </div>
                  <div className="mt-4 flex justify-end"><button type="button" onClick={event => { event.stopPropagation(); setPlanCapacidadesAbierto(null); }} className="rounded-xl border border-[#d4aa19]/40 bg-[#d4aa19] px-5 py-2.5 text-xs font-bold text-[#17232d] transition hover:bg-[#f2c94c]">Volver al plan</button></div>
                </div>;
              })()}
            </article>
          );
        })}
      </div>
      <p className="mx-auto mt-5 max-w-3xl text-center text-[11px] leading-5 text-slate-500">El total depende del periodo elegido. Revisa las condiciones antes de suscribirte.</p>
    </>
  );
}



type LogoTallerComunidad = {
  tipo: "taller" | "curso";
  participante_id: string;
  nombre: string;
  identidad_nombre: string | null;
  identidad_logo: string | null;
  identidad_pais: string | null;
  imagen_url: string | null;
};

function TalleresDeLaComunidad() {
  const [visible, setVisible] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const element = sectionRef.current;
    if (!element || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: "240px 0px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const { data = [], isLoading, isError } = useQuery({
    queryKey: ["logos-talleres-comunidad-home"],
    queryFn: async () => {
      const { data, error } = await (supabasePublic as any).rpc("obtener_directorio_comunidad_publica");
      if (error) throw error;
      return (data ?? []) as LogoTallerComunidad[];
    },
    staleTime: 5 * 60_000,
    retry: 1,
    enabled: visible,
  });

  const talleres = Array.from(new Map(
    data
      .filter((item) => item.tipo === "taller")
      .map((item) => ({
        id: item.participante_id,
        nombre: item.identidad_nombre?.trim() || item.nombre,
        logo: item.identidad_logo?.trim() || item.imagen_url?.trim() || "",
        pais: item.identidad_pais?.trim() || "",
      }))
      .filter((item) => Boolean(item.logo))
      .map((item) => [item.id, item]),
  ).values());

  if (visible && (isError || (!isLoading && talleres.length === 0))) return null;

  const renderTalleres = (duplicado = false) => (
    <div className="aurum-community-marquee-group" aria-hidden={duplicado || undefined}>
      {talleres.map((taller) => (
        <div key={taller.id} className="flex h-32 w-56 shrink-0 flex-col items-center justify-center gap-2 px-3 sm:w-64 lg:w-72" title={duplicado ? undefined : taller.nombre}>
          <img
            src={taller.logo}
            alt={duplicado ? "" : taller.nombre}
            width={256}
            height={80}
            loading="lazy"
            decoding="async"
            className="max-h-20 max-w-full rounded-sm bg-white object-contain opacity-90 transition-opacity duration-300 hover:opacity-100"
            style={{ backgroundColor: "#ffffff", aspectRatio: "3.2 / 1" }}
          />
          {taller.pais && (
            <span className="text-[9px] font-medium uppercase tracking-[.17em] text-slate-400">
              {taller.pais}
            </span>
          )}
        </div>
      ))}
    </div>
  );

  return (
    <section ref={sectionRef} aria-labelledby="talleres-comunidad-titulo" className="overflow-hidden border-y border-slate-100 bg-white">
      <style>{`
        @keyframes aurum-community-marquee {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
        .aurum-community-marquee-track {
          display: flex;
          width: max-content;
          animation: aurum-community-marquee 55s linear infinite;
          will-change: transform;
        }
        .aurum-community-marquee-group {
          display: flex;
          flex: 0 0 auto;
          align-items: center;
          gap: clamp(2.5rem, 5vw, 5rem);
          padding-right: clamp(2.5rem, 5vw, 5rem);
        }
        .aurum-community-marquee-viewport:hover .aurum-community-marquee-track,
        .aurum-community-marquee-viewport:focus-within .aurum-community-marquee-track {
          animation-play-state: paused;
        }
        .aurum-community-marquee-viewport {
          overflow: hidden;
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        .aurum-community-marquee-viewport::-webkit-scrollbar {
          display: none;
        }
      `}</style>
      <div className="mx-auto max-w-[1440px] px-5 py-14 sm:px-8 sm:py-[4.5rem] lg:px-12">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-[10px] font-semibold uppercase tracking-[.24em] text-[#9a7418]">AURUM LAB · COMUNIDAD</p>
          <h2 id="talleres-comunidad-titulo" className="mt-3 text-xl font-medium leading-relaxed tracking-[-.015em] text-[#4b5560] sm:text-2xl">
            Talleres que forman parte de la comunidad AURUM LAB.
          </h2>
        </div>

        {!visible || isLoading ? (
          <div role="status" className="mx-auto mt-12 flex max-w-6xl flex-wrap items-center justify-center gap-x-12 gap-y-8">
            {[0, 1, 2, 3, 4, 5].map((item) => <div key={item} className="h-14 w-40 animate-pulse rounded bg-slate-100" />)}
          </div>
        ) : (
          <div role="region" aria-labelledby="talleres-comunidad-titulo" className="aurum-community-marquee-viewport relative mx-auto mt-10 max-w-[1240px] overflow-hidden py-2">
            <div className="aurum-community-marquee-track">
              {renderTalleres()}
              {renderTalleres(true)}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function InicioPublico() {
  const [mostrarDemo3D, setMostrarDemo3D] = useState(false);
  const [videoDemoAurumAbierto, setVideoDemoAurumAbierto] = useState(false);
  const abrirDemoAurumRender = () => {
    setVideoDemoAurumAbierto(true);
    try {
      const AudioContextConstructor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextConstructor) return;
      const audioContext = new AudioContextConstructor();
      void audioContext.resume();
      const now = audioContext.currentTime;
      const master = audioContext.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(0.045, now + 0.035);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
      master.connect(audioContext.destination);
      [659.25, 987.77].forEach((frequency, index) => {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(frequency, now + index * 0.045);
        gain.gain.setValueAtTime(0.0001, now + index * 0.045);
        gain.gain.exponentialRampToValueAtTime(index === 0 ? 0.55 : 0.28, now + index * 0.045 + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
        oscillator.connect(gain);
        gain.connect(master);
        oscillator.start(now + index * 0.045);
        oscillator.stop(now + 0.46);
      });
      window.setTimeout(() => void audioContext.close(), 650);
    } catch {
      // El sonido es opcional; el demo debe abrir aunque el navegador lo bloquee.
    }
  };
  const mainRef = useRef<HTMLElement | null>(null);
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);
  const [comunidadMovilAbierta, setComunidadMovilAbierta] = useState(false);
  const demo3DSectionRef = useRef<HTMLElement | null>(null);



  useEffect(() => {
    const root = mainRef.current;
    if (!root) return;

    const targets = Array.from(root.querySelectorAll<HTMLElement>("[data-aurum-reveal]:not([data-aurum-tools-reveal])"));
    root.classList.add("aurum-motion-ready");

    // Stagger only nearby siblings so the reveal feels intentional without delaying distant sections.
    const siblingGroups = new Map<HTMLElement, HTMLElement[]>();
    targets.forEach((target) => {
      const parent = target.parentElement;
      if (!parent) return;
      const group = siblingGroups.get(parent) ?? [];
      group.push(target);
      siblingGroups.set(parent, group);
    });
    siblingGroups.forEach((group) => {
      group.forEach((target, index) => {
        target.style.setProperty("--aurum-reveal-delay", `${Math.min(index, 4) * 85}ms`);
      });
    });

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || typeof IntersectionObserver === "undefined") {
      targets.forEach((target) => target.classList.add("aurum-is-visible"));
      return () => {
        root.classList.remove("aurum-motion-ready");
        targets.forEach((target) => target.style.removeProperty("--aurum-reveal-delay"));
      };
    }

    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("aurum-is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -48px 0px" });

    targets.forEach((target) => revealObserver.observe(target));
    return () => {
      revealObserver.disconnect();
      root.classList.remove("aurum-motion-ready");
    };
  }, []);

  useEffect(() => {
    const section = mainRef.current?.querySelector<HTMLElement>("#soluciones");
    if (!section) return;
    const targets = Array.from(section.querySelectorAll<HTMLElement>("[data-aurum-tools-reveal]"));
    const revealAll = () => targets.forEach((target) => target.classList.add("aurum-is-visible"));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || typeof IntersectionObserver === "undefined") {
      revealAll();
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        revealAll();
        observer.disconnect();
      }
    }, { threshold: 0.2 });
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 640px)");
    let observer: IntersectionObserver | null = null;

    const observarDemo3D = () => {
      observer?.disconnect();
      observer = null;

      if (!mediaQuery.matches) {
        setMostrarDemo3D(false);
        return;
      }

      const section = demo3DSectionRef.current;
      if (!section) return;

      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting) {
            setMostrarDemo3D(true);
            observer?.disconnect();
            observer = null;
          }
        },
        { rootMargin: "150px 0px", threshold: 0 },
      );
      observer.observe(section);
    };

    observarDemo3D();
    mediaQuery.addEventListener("change", observarDemo3D);

    return () => {
      observer?.disconnect();
      mediaQuery.removeEventListener("change", observarDemo3D);
    };
  }, []);


  return (
    <>
      <ClientOnly fallback={null}>
        <Suspense fallback={null}>
          <EstrellasNavidad />
          <CuentaRegresivaNavidad />
        </Suspense>
      </ClientOnly>
      <main ref={mainRef} className="min-h-screen bg-white text-[#17232d]">
      <style>{`
        @keyframes aurum-hero-enter {
          from { opacity: .94; }
          to { opacity: 1; }
        }
        @keyframes aurum-orb-drift {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          50% { transform: translate3d(18px, -15px, 0) scale(1.06); }
        }
        @keyframes aurum-dashboard-float {
          0%, 100% { transform: translate3d(0, 0, 0) rotateX(0deg); }
          50% { transform: translate3d(0, -10px, 0) rotateX(.35deg); }
        }
        @keyframes aurum-badge-pulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(248,201,40,0); }
          50% { box-shadow: 0 0 0 7px rgba(248,201,40,.12); }
        }
        @keyframes aurum-preview-glint {
          0%, 72%, 100% { transform: translateX(-140%) skewX(-18deg); opacity: 0; }
          12%, 42% { opacity: .75; }
          58% { transform: translateX(240%) skewX(-18deg); opacity: 0; }
        }
        @keyframes aurum-glow-breathe {
          0%, 100% { opacity: .55; }
          50% { opacity: .9; }
        }
        @keyframes aurum-card-sheen {
          from { transform: translateX(-130%) skewX(-18deg); }
          to { transform: translateX(230%) skewX(-18deg); }
        }
        .aurum-hero-enter { animation: aurum-hero-enter .9s cubic-bezier(.2,.75,.25,1) both; }
        .aurum-hero-enter-delay-1 { animation-delay: .12s; }
        .aurum-hero-enter-delay-2 { animation-delay: .24s; }
        .aurum-hero-enter-delay-3 { animation-delay: .36s; }
        /* Keep reveal targets visible in their final layout to avoid entrance-related visual shifts. */
        .aurum-motion-ready [data-aurum-reveal],
        .aurum-motion-ready [data-aurum-reveal="scale"],
        .aurum-motion-ready [data-aurum-reveal="left"],
        .aurum-motion-ready [data-aurum-reveal].aurum-is-visible {
          opacity: 1;
          translate: 0 0;
          scale: 1;
          transition: none;
        }
        .aurum-ambient-orb { animation: aurum-orb-drift 13s ease-in-out infinite; }
        .aurum-ambient-glow { animation: aurum-glow-breathe 8s ease-in-out infinite; }
        .aurum-dashboard-float { animation: aurum-dashboard-float 6s ease-in-out infinite; transform-origin: center center; }
        .aurum-hero-badge { animation: aurum-badge-pulse 3.8s ease-in-out infinite; }
        .aurum-preview-glint { position: relative; isolation: isolate; overflow: hidden; }
        .aurum-preview-glint::after {
          content: "";
          position: absolute;
          z-index: 5;
          inset: 0 auto 0 0;
          width: 34%;
          pointer-events: none;
          background: linear-gradient(100deg, transparent, rgba(255,255,255,.24), transparent);
          animation: aurum-preview-glint 8s ease-in-out infinite;
        }
        .aurum-motion-card { transform: translateZ(0); transition: transform .45s cubic-bezier(.2,.75,.25,1), box-shadow .45s ease, border-color .35s ease; }
        .aurum-motion-card::after {
          content: "";
          position: absolute;
          inset: 0 auto 0 0;
          width: 42%;
          pointer-events: none;
          background: linear-gradient(100deg, transparent, rgba(255,255,255,.48), transparent);
          opacity: 0;
        }
        .aurum-motion-card:hover::after { opacity: 1; animation: aurum-card-sheen .85s ease both; }
        .aurum-motion-card:hover { transform: translateY(-7px); }
        .aurum-motion-card [data-aurum-icon] { transition: transform .45s cubic-bezier(.2,.75,.25,1), background-color .3s ease; }
        .aurum-motion-card:hover [data-aurum-icon] { transform: translateY(-3px) rotate(-5deg) scale(1.06); }
        .aurum-motion-ready [data-aurum-reveal].aurum-is-visible { transition-delay: var(--aurum-reveal-delay, 0ms); }
        @media (prefers-reduced-motion: reduce) {
          .aurum-hero-enter, .aurum-ambient-orb, .aurum-ambient-glow, .aurum-dashboard-float, .aurum-hero-badge, .aurum-preview-glint::after { animation: none !important; }
          .aurum-motion-ready [data-aurum-reveal] { opacity: 1 !important; translate: 0 0 !important; scale: 1 !important; transform: none !important; transition: none !important; }
          .aurum-motion-card, .aurum-motion-card:hover { transform: none !important; transition: none !important; }
          .aurum-motion-card::after { display: none !important; }
        }
      `}</style>
      <script type="application/ld+json">{JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Organization",
            "@id": "https://www.tallerdeljoyero.com/#organization",
            "name": "AURUM LAB",
            "alternateName": "Taller del Joyero",
            "description": "Plataforma digital especializada en joyería que integra herramientas técnicas, visualización 3D, formación y gestión de talleres. Taller del Joyero es su marca asociada.",
            "slogan": "El arte de crear. La inteligencia de gestionar.",
            "url": "https://www.tallerdeljoyero.com/",
            "logo": {
              "@type": "ImageObject",
              "url": "https://www.tallerdeljoyero.com/brand/aurum-symbol.svg"
            },
            "knowsAbout": [
              "Gestión de talleres de joyería",
              "Diseño CAD 3D para joyería",
              "Renderizado 3D de joyas",
              "Aleaciones y cálculo de metales preciosos",
              "Gemología y manufactura aditiva"
            ]
          },
          {
            "@type": "WebSite",
            "@id": "https://www.tallerdeljoyero.com/#website",
            "url": "https://www.tallerdeljoyero.com/",
            "name": "AURUM LAB",
            "alternateName": "Taller del Joyero",
            "description": "Plataforma digital especializada en joyería. Su sitio reúne herramientas, productos, formación y recursos para profesionales del sector.",
            "inLanguage": "es-PE",
            "publisher": { "@id": "https://www.tallerdeljoyero.com/#organization" }
          },
          {
            "@type": "WebPage",
            "@id": "https://www.tallerdeljoyero.com/#webpage",
            "url": "https://www.tallerdeljoyero.com/",
            "name": "AURUM LAB | Software para talleres de joyería",
            "description": "Plataforma web para talleres de joyería que integra gestión comercial, calculadoras técnicas, visualización y renderizado 3D, formación y recursos especializados.",
            "inLanguage": "es",
            "isPartOf": { "@id": "https://www.tallerdeljoyero.com/#website" },
            "about": { "@id": "https://www.tallerdeljoyero.com/#software" }
          },
          {
            "@type": "SoftwareApplication",
            "@id": "https://www.tallerdeljoyero.com/#software",
            "name": "AURUM LAB",
            "alternateName": "Taller del Joyero",
            "applicationCategory": "BusinessApplication",
            "applicationSubCategory": "Software de gestión y diseño 3D para joyería",
            "publisher": { "@id": "https://www.tallerdeljoyero.com/#organization" },
            "operatingSystem": "Web",
            "url": "https://www.tallerdeljoyero.com/",
            "description": "AURUM LAB es software web especializado para talleres de joyería. Integra gestión comercial, calculadoras técnicas, visualización 3D mediante AURUM RENDER, organización de archivos y catálogo digital, y recursos de formación.",
            "featureList": [
              "Cálculo de aleaciones, pesos y medidas",
              "Visualización de modelos de joyería en 3D",
              "Gestión de clientes, cotizaciones, contratos y pedidos",
              "Almacenamiento de archivos y catálogo digital",
              "Formación técnica y recursos de aprendizaje",
              "AURUM RENDER: visualización y renderizado 3D especializado en joyería"
            ],
            "offers": [
              { "@type": "Offer", "name": "Emprendedor", "price": "0", "priceCurrency": "USD", "description": "Plan gratuito con herramientas públicas." },
              { "@type": "Offer", "name": "Taller", "price": "9", "priceCurrency": "USD", "description": "Plan mensual de AURUM LAB.", "priceSpecification": { "@type": "UnitPriceSpecification", "price": "9", "priceCurrency": "USD", "billingDuration": "P1M" } },
              { "@type": "Offer", "name": "Profesional", "price": "24", "priceCurrency": "USD", "description": "Plan mensual de AURUM LAB.", "priceSpecification": { "@type": "UnitPriceSpecification", "price": "24", "priceCurrency": "USD", "billingDuration": "P1M" } }
            ],
            "inLanguage": "es"
          },
          {
            "@type": "ItemList",
            "@id": "https://www.tallerdeljoyero.com/#herramientas",
            "name": "Herramientas de AURUM LAB para talleres de joyería",
            "itemListElement": [
              { "@type": "ListItem", "position": 1, "name": "Calculadora de aleaciones de oro 18K, 14K y 9K", "url": "https://www.tallerdeljoyero.com/herramientas-publicas", "description": "Calcula proporciones y peso de metal antes de fabricar una pieza." },
              { "@type": "ListItem", "position": 2, "name": "AURUM RENDER, render 3D de joyería", "url": "https://www.tallerdeljoyero.com/aurum-render-public", "description": "Visualiza modelos con metales, gemas e iluminación HDR." },
              { "@type": "ListItem", "position": 3, "name": "Gestión de clientes, cotizaciones y pedidos", "url": "https://www.tallerdeljoyero.com/auth", "description": "Organiza el seguimiento comercial y de producción del taller." },
              { "@type": "ListItem", "position": 4, "name": "Mi Nube y catálogo digital", "url": "https://www.tallerdeljoyero.com/auth", "description": "Guarda archivos de diseño y comparte un catálogo digital." }
            ]
          },
          {
            "@type": "FAQPage",
            "@id": "https://www.tallerdeljoyero.com/#herramientas-faq",
            "mainEntity": [
              { "@type": "Question", "name": "¿Qué es AURUM LAB?", "acceptedAnswer": { "@type": "Answer", "text": "AURUM LAB es un software de gestión para joyerías y talleres de joyería que reúne calculadoras técnicas, render 3D, clientes, cotizaciones, pedidos y catálogo digital." } },
              { "@type": "Question", "name": "¿Cómo calculo cuánto oro necesito para una pieza?", "acceptedAnswer": { "@type": "Answer", "text": "Usa la calculadora de aleaciones de oro de AURUM LAB para calcular proporciones de oro fino y ligadura para 18K, 14K y 9K. El cálculo depende del peso final que ingreses." } },
              { "@type": "Question", "name": "¿AURUM RENDER funciona con Rhino 7 y Rhino 8?", "acceptedAnswer": { "@type": "Answer", "text": "AURUM RENDER es el render 3D de joyería de AURUM LAB y cuenta con complementos AURUM CONNECT para Rhino 7 y Rhino 8." } },
              { "@type": "Question", "name": "¿Puedo probar las herramientas sin crear una cuenta?", "acceptedAnswer": { "@type": "Answer", "text": "Sí. Las herramientas públicas de cálculo se pueden explorar sin registro. Para funciones de gestión y Mi Nube necesitas ingresar a tu cuenta." } }
            ]
          }
        ]
      })}</script>
      <a href="#contenido-principal" className="sr-only z-50 rounded-md bg-white px-4 py-2 font-semibold text-[#17232d] focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:ring-2 focus:ring-[#d4aa19]">Saltar al contenido principal</a>
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 shadow-[0_2px_8px_rgba(15,23,42,.05)] backdrop-blur">
        <div className="mx-auto flex min-h-[68px] max-w-[1440px] flex-nowrap items-center justify-between gap-2 px-4 sm:gap-4 sm:px-8 lg:px-12">
          <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="AURUM LAB, inicio">
            <img
              src="/brand/aurum-symbol.svg"
              alt="Símbolo de AURUM LAB"
              width="40"
              height="40"
              className="size-10 shrink-0 object-contain"
              fetchPriority="high"
            />
            <span className="leading-tight">
              <span className="block text-[17px] font-extrabold tracking-tight text-[#182838]">AURUM<span className="text-[#C5A36B]"> LAB</span></span>
              <span className="hidden text-[9px] font-medium uppercase tracking-[.15em] text-[#687887] sm:block">Tecnología para joyeros</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-7 text-[13px] font-medium text-slate-700 lg:flex" aria-label="Navegación principal">
            <a href="#soluciones" className="transition hover:text-[#a77a00]">Soluciones</a>
            <a href="#como-funciona" className="transition hover:text-[#a77a00]">Cómo funciona</a>
            <Link to="/herramientas-publicas" className="transition hover:text-[#a77a00]">Herramientas</Link>
            <Link to="/guias" className="transition hover:text-[#a77a00]">Guías técnicas</Link>
            <NavDropdown label="Comunidad">
              {(close) => (
                <>
                <Link to="/directorio" onClick={close} role="menuitem" className="flex items-center gap-3 rounded-xl p-3 outline-none transition hover:bg-[#fff9e8] focus-visible:bg-[#fff9e8] focus-visible:ring-2 focus-visible:ring-[#d4aa19]">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#fff4d5] text-[#9a7418]"><UsersRound className="size-5" /></span>
                  <span><span className="block text-sm font-semibold text-[#17232d]">Red de Joyería</span><span className="mt-0.5 block text-xs text-slate-500">Talleres, joyerías y profesionales</span></span>
                </Link>
                <Link to="/cursos-diseno-3d" onClick={close} role="menuitem" className="flex items-center gap-3 rounded-xl p-3 outline-none transition hover:bg-[#fff9e8] focus-visible:bg-[#fff9e8] focus-visible:ring-2 focus-visible:ring-[#d4aa19]">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#fff4d5] text-[#9a7418]"><GraduationCap className="size-5" /></span>
                  <span><span className="block text-sm font-semibold text-[#17232d]">Cursos y Formación</span><span className="mt-0.5 block text-xs text-slate-500">Aprende diseño y técnicas joyeras</span></span>
                </Link>
                <Link to="/galeria-joyas" onClick={close} role="menuitem" className="flex items-center gap-3 rounded-xl p-3 outline-none transition hover:bg-[#fff9e8] focus-visible:bg-[#fff9e8] focus-visible:ring-2 focus-visible:ring-[#d4aa19]">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#fff4d5] text-[#9a7418]"><Gem className="size-5" /></span>
                  <span><span className="block text-sm font-semibold text-[#17232d]">Galería de Diseños</span><span className="mt-0.5 block text-xs text-slate-500">Modelos 3D y recursos digitales</span></span>
                </Link>
                </>
              )}
            </NavDropdown>
            <a href="#contacto" className="transition hover:text-[#a77a00]">Contacto</a>
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <RegistroTaller className="hidden min-h-10 items-center justify-center rounded-xl bg-[#f8c928] px-4 text-xs font-bold text-[#17232d] shadow-sm transition hover:bg-[#ffdf65] sm:inline-flex" />
            <a href="/auth" onClick={(event) => { const esDispositivoTactil = navigator.maxTouchPoints > 0 || /Android|iPad|Tablet|Mobile/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); const esPC = !esDispositivoTactil && window.innerWidth >= 1024 && window.matchMedia("(pointer: fine)").matches; if (esPC) { event.preventDefault(); window.open("/auth", "_blank", "noopener,noreferrer"); } }} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-[#17232d] transition hover:border-[#d4aa19] lg:px-4 lg:text-sm"><MonitorSmartphone className="size-4" /> Ingresar</a>
            <button
              type="button"
              onClick={() => setMenuMovilAbierto((abierto) => !abierto)}
              className="inline-flex size-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-[#17232d] shadow-sm transition hover:border-[#d4aa19] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4aa19] lg:hidden"
              aria-label={menuMovilAbierto ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={menuMovilAbierto}
              aria-controls="menu-principal-movil"
            >
              {menuMovilAbierto ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
            </button>
          </div>
        </div>
        {menuMovilAbierto && (
          <nav id="menu-principal-movil" className="border-t border-slate-200 bg-white px-5 py-3 shadow-lg lg:hidden" aria-label="Navegación móvil">
            <div className="mx-auto grid max-w-[1440px] gap-1">
              <a href="#soluciones" onClick={() => setMenuMovilAbierto(false)} className="rounded-lg px-3 py-3 text-sm font-medium text-slate-700 transition hover:bg-amber-50 hover:text-[#8f6b00]">Soluciones</a>
              <a href="#como-funciona" onClick={() => setMenuMovilAbierto(false)} className="rounded-lg px-3 py-3 text-sm font-medium text-slate-700 transition hover:bg-amber-50 hover:text-[#8f6b00]">Cómo funciona</a>
              <Link to="/herramientas-publicas" onClick={() => setMenuMovilAbierto(false)} className="rounded-lg px-3 py-3 text-sm font-medium text-slate-700 transition hover:bg-amber-50 hover:text-[#8f6b00]">Herramientas</Link>
              <Link to="/guias" onClick={() => setMenuMovilAbierto(false)} className="rounded-lg px-3 py-3 text-sm font-medium text-slate-700 transition hover:bg-amber-50 hover:text-[#8f6b00]">Guías técnicas</Link>
              <div className="rounded-lg">
                <button type="button" onClick={() => setComunidadMovilAbierta((abierta) => !abierta)} aria-expanded={comunidadMovilAbierta} className="flex w-full items-center justify-between rounded-lg px-3 py-3 text-sm font-medium text-slate-700 transition hover:bg-amber-50 hover:text-[#8f6b00]">
                  Comunidad <ChevronDown className={"size-4 transition-transform " + (comunidadMovilAbierta ? "rotate-180" : "")} />
                </button>
                {comunidadMovilAbierta && <div className="ml-3 grid gap-1 border-l-2 border-[#e8d39a] pl-2 pb-2">
                  <Link to="/directorio" onClick={() => setMenuMovilAbierto(false)} className="rounded-lg px-3 py-2.5 text-sm text-slate-600 hover:bg-amber-50">Red de Joyería</Link>
                  <Link to="/cursos-diseno-3d" onClick={() => setMenuMovilAbierto(false)} className="rounded-lg px-3 py-2.5 text-sm text-slate-600 hover:bg-amber-50">Cursos y Formación</Link>
                  <Link to="/galeria-joyas" onClick={() => setMenuMovilAbierto(false)} className="rounded-lg px-3 py-2.5 text-sm text-slate-600 hover:bg-amber-50">Galería de Diseños</Link>
                </div>}
              </div>
              <a href="#contacto" onClick={() => setMenuMovilAbierto(false)} className="rounded-lg px-3 py-3 text-sm font-medium text-slate-700 transition hover:bg-amber-50 hover:text-[#8f6b00]">Contacto</a>
            </div>
          </nav>
        )}
      </header>



      <section id="contenido-principal" className="relative isolate scroll-mt-24 overflow-hidden">
        <div className="aurum-ambient-orb pointer-events-none absolute -left-32 top-12 -z-10 size-[28rem] rounded-full bg-[#ffe99b]/70 blur-[90px]" />
        <div className="aurum-ambient-glow pointer-events-none absolute right-[28%] top-20 -z-10 size-64 rounded-full bg-[#e9f1ff]/80 blur-[80px]" />
        <div className="mx-auto grid max-w-[1440px] items-center gap-12 px-5 pb-16 pt-12 sm:px-8 sm:pb-20 sm:pt-16 lg:grid-cols-[.92fr_1.08fr] lg:gap-8 lg:px-12 lg:pb-32 lg:pt-20">
          <div className="aurum-hero-enter relative z-10 max-w-[650px]">
            
            <h1 className="mt-6 text-[2.65rem] font-extrabold leading-[1.06] tracking-[-.045em] text-[#17232d] sm:text-5xl lg:text-[3.8rem]">Gestiona tu taller de joyería y presenta <span className="mt-1 block text-[#00C2B5]">diseños en 3D.</span></h1>

            <ul className="mt-7 space-y-4 text-sm font-medium text-[#25323b] sm:text-[15px]">
              <li className="flex items-start gap-3"><span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg bg-[#fff4c4] text-[#9b7600]"><Check className="size-4" /></span><span>Calcula cuánto metal necesitas para cada pieza.</span></li>
              <li className="flex items-start gap-3"><span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg bg-[#fff4c4] text-[#9b7600]"><Check className="size-4" /></span><span>Presenta tus modelos con metales, gemas e iluminación en <strong>AURUM RENDER</strong>.</span></li>
              <li className="flex items-start gap-3"><span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg bg-[#fff4c4] text-[#9b7600]"><Check className="size-4" /></span><span>Organiza clientes, cotizaciones y pedidos.</span></li>
            </ul>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <SolicitarDemo className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#d4aa19] bg-[#f8c928] px-6 py-3 text-sm font-extrabold text-[#17232d] shadow-lg shadow-amber-900/10 transition hover:-translate-y-0.5 hover:bg-[#ffdf65] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4aa19] focus-visible:ring-offset-2" />
            </div>
            <p className="mt-4 text-xs text-slate-500">Conoce las herramientas y pide una demostración.</p>
          </div>

          <AurumProductShowcase />
        </div>
      </section>

      <section id="experiencia-aurum" aria-label="Ventajas de AURUM LAB" className="relative z-30 h-auto overflow-visible bg-transparent lg:h-0">
        <h2 className="sr-only">Ventajas de AURUM LAB</h2>
        <div className="mx-auto max-w-[1440px] px-5 py-12 sm:px-8 sm:py-14 lg:absolute lg:top-0 lg:left-1/2 lg:w-full lg:-translate-x-1/2 lg:-translate-y-1/2 lg:px-12 lg:py-0">
          <div className="grid w-full gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            {[
              { titulo: "Diseñado para joyeros", texto: "Tecnología especializada en el trabajo real de la joyería.", icono: Gem, color: "indigo" },
              { titulo: "Más agilidad", texto: "Optimiza cálculos, cotizaciones y procesos de trabajo.", icono: Calculator, color: "blue" },
              { titulo: "Diseño y fabricación", texto: "Conecta diseño CAD 3D, render profesional y fabricación de joyería.", icono: Layers3, color: "green" },
              { titulo: "Gestión integral", texto: "Clientes, cotizaciones, pedidos y ventas en un solo espacio.", icono: ChartNoAxesCombined, color: "gold" },
            ].map((ficha) => {
              const Icono = ficha.icono;
              return (
                <article
                  key={ficha.titulo}
                  className="flex min-h-[170px] flex-col justify-center rounded-[20px] border border-slate-200 bg-white p-5  sm:p-6"
                >
                  <span className={`mb-4 grid size-12 place-items-center rounded-2xl ${ficha.color === "green" ? "bg-[#20c56a] text-white" : ficha.color === "gold" ? "bg-[#f6c94b] text-white" : "bg-[#5559ed] text-white"}`}>
                    <Icono className="size-6" aria-hidden="true" />
                  </span>
                  <p className="text-xl font-black tracking-tight text-[#17233f]">{ficha.titulo}</p>
                  <p className="mt-2 text-sm font-normal leading-6 text-slate-600 sm:text-base">{ficha.texto}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

<section ref={demo3DSectionRef} id="aurum-render" className="relative z-10 overflow-visible border-y border-[#263743] bg-[#111a22] text-white">
        <div className="mx-auto grid max-w-[1440px] items-center gap-9 px-5 py-14 sm:px-8 sm:py-16 lg:grid-cols-[1.05fr_.95fr] lg:gap-14 lg:px-12 lg:pt-[190px] lg:pb-20">
          <div className="order-2 max-w-2xl lg:order-2">
            
            <h2 className="mt-5 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">Del diseño CAD a una presentación profesional.</h2>

            <p className="mt-3 max-w-xl text-sm leading-7 text-slate-300 sm:text-base">Conecta Rhino 7 u 8 con <strong>AURUM CONNECT</strong> y lleva tus modelos al estudio de visualización.</p>
            <div className="mt-7">
              <button type="button" onClick={abrirDemoAurumRender} className="group relative inline-flex min-h-12 items-center gap-3 overflow-hidden rounded-xl border border-[#e7bd38] bg-gradient-to-r from-[#d6a91b] via-[#f8d65a] to-[#d6a91b] px-5 py-3 text-sm font-extrabold text-[#17232d] shadow-[0_8px_24px_rgba(212,170,25,.18)] transition duration-200 hover:-translate-y-0.5 hover:from-[#e5bb32] hover:via-[#ffe47a] hover:to-[#e5bb32] hover:shadow-[0_12px_30px_rgba(212,170,25,.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f8c928] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111a22]"><span className="grid size-8 place-items-center rounded-lg border border-[#17232d]/10 bg-[#17232d]/[.08] text-[#17232d]"><Camera className="size-4" /></span><span className="text-left"><span className="block">Ver video demostrativo</span><span className="mt-0.5 block text-[10px] font-bold uppercase tracking-[.14em] text-[#5a4300]">AURUM RENDER en acción</span></span><ArrowRight className="size-4 transition-transform group-hover:translate-x-1" /></button>
            </div>
          </div>

          <div className="order-1 relative mx-auto w-full max-w-[560px] lg:order-1">
            <div className="absolute inset-8 rounded-full bg-[#b58b00]/20 blur-3xl" />
            <div className="relative overflow-visible rounded-[2rem] border border-white/10 bg-gradient-to-br from-[#29343e] via-[#171f27] to-[#090d11] p-5 shadow-[0_25px_80px_rgba(0,0,0,.35)] sm:p-7">
              <img
                src="/brand/rhino-cpp-plugin.webp"
                alt="Emblema del plugin de Rhinoceros con C++"
                width={325}
                height={275}
                loading="lazy"
                decoding="async"
                className="pointer-events-none absolute -left-9 bottom-[8rem] z-30 h-24 w-28 object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,.55)] sm:-left-12 sm:bottom-32 sm:h-28 sm:w-32"
              />
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[.24em] text-[#f3d66e]">ESTUDIO DIGITAL DE JOYERÍA</p>
                  <p className="mt-1 text-sm font-semibold text-white">AURUM RENDER</p>
                </div>
                <span className="grid size-10 place-items-center rounded-xl border border-[#f8c928]/30 bg-[#f8c928]/10"><img src="/brand/aurum-symbol.svg" alt="AURUM LAB" width={28} height={28} className="size-7 object-contain" /></span>
              </div>
              {mostrarDemo3D ? (
                <ClientOnly fallback={null}>
                  <Suspense fallback={<div className="min-h-[270px] sm:min-h-[340px]" aria-label="Cargando demostración 3D" />}>
                    <MiniAurumRender className="min-h-[270px] sm:min-h-[340px]" />
                  </Suspense>
                </ClientOnly>
              ) : (
                <div className="overflow-hidden rounded-xl">
                  <img
                    src={heroColgante}
                    alt="Vista previa de un diseño de joyería presentado en AURUM LAB"
                    loading="lazy"
                    decoding="async"
                    width={800}
                    height={600}
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <p className="bg-white/5 px-3 py-2 text-center text-xs text-slate-300">
                    La vista 3D se activa al llegar a esta sección.
                  </p>
                </div>
              )}
              <style>{`
                @keyframes aurum-rhino-connection-pulse {
                  from { transform: translateX(-110%); }
                  to { transform: translateX(330%); }
                }
                .aurum-rhino-connection-pulse {
                  animation: aurum-rhino-connection-pulse 3.8s ease-in-out infinite;
                }
                @media (prefers-reduced-motion: reduce) {
                  .aurum-rhino-connection-pulse { animation: none; }
                }
              `}</style>
              <div className="aurum-rhino-connection relative mt-3 overflow-visible rounded-xl border border-[#d4aa19]/30 bg-[#d4aa19]/[.06] p-3 pl-12 sm:p-3.5 sm:pl-14">
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="flex min-w-0 flex-col gap-2 rounded-lg border border-white/10 bg-white/[.04] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-bold text-white sm:text-xs">AURUM CONNECT · Rhino 7</p>
                      <span className="rounded-full border border-[#d4aa19]/35 px-2 py-0.5 text-[9px] font-semibold text-[#f3d66e]">.RHP</span>
                    </div>
                    <p className="text-[10px] leading-4 text-slate-300">Conecta tu entorno Rhino 7 con AURUM RENDER.</p>
                  </div>
                  <div className="flex min-w-0 flex-col gap-2 rounded-lg border border-[#d4aa19]/35 bg-[#d4aa19]/[.08] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-bold text-white sm:text-xs">AURUM CONNECT 8 · Rhino 8</p>
                      <span className="rounded-full border border-[#d4aa19]/35 px-2 py-0.5 text-[9px] font-semibold text-[#f3d66e]">.RHP</span>
                    </div>
                    <p className="text-[10px] leading-4 text-slate-300">Complemento nativo independiente para Rhino 8.</p>
                  </div>
                </div>
                <div className="pointer-events-none absolute inset-x-3 bottom-0 h-px overflow-hidden bg-white/10" aria-hidden="true">
                  <span className="aurum-rhino-connection-pulse absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#f8d85b] to-transparent" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-4 text-center">
                <div className="rounded-lg border border-emerald-300/35 bg-gradient-to-br from-[#2f805a] to-[#1b573b] px-2 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,.10),0_4px_14px_rgba(18,73,48,.18)]"><p className="text-[9px] uppercase tracking-wider text-white/95">Materiales</p><p className="mt-1 text-xs font-semibold text-white">Metales y gemas</p></div>
                <div className="rounded-lg border border-amber-300/40 bg-gradient-to-br from-[#8b6418] to-[#654812] px-2 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,.10),0_4px_14px_rgba(83,58,14,.20)]"><p className="text-[9px] uppercase tracking-wider text-white/95">Iluminación</p><p className="mt-1 text-xs font-semibold text-white">Entornos HDR</p></div>
                <div className="rounded-lg border border-red-300/40 bg-gradient-to-br from-[#a83e47] to-[#70252c] px-2 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,.10),0_4px_14px_rgba(100,28,35,.20)]"><p className="text-[9px] uppercase tracking-wider text-white/95">Captura</p><p className="mt-1 text-xs font-semibold text-white">Foto y vídeo</p></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="soluciones" aria-labelledby="herramientas-titulo" style={{ contentVisibility: "auto", containIntrinsicSize: "auto 1080px" }} className="border-y border-slate-200 bg-[#f5f6fb]">
        <div className="mx-auto max-w-[1440px] px-5 py-14 sm:px-8 sm:py-16 lg:px-12">
          <div className="grid items-start gap-9 lg:grid-cols-[.78fr_1.22fr] lg:gap-14 xl:gap-16">
            <div className="lg:sticky lg:top-24">
              <h2 id="herramientas-titulo" className="mt-4 max-w-xl text-3xl font-extrabold leading-[1.08] tracking-[-.035em] text-[#17232d] sm:text-4xl lg:text-[3.25rem]">Todo tu taller. <span className="text-[#b18a22]">Conectado.</span></h2>
              <div className="mt-5 max-w-lg space-y-1">
                <p className="text-base font-semibold leading-relaxed text-slate-700 sm:text-base"><span className="text-[#b58b22]">62%</span> de los consumidores ya han comprado joyería online.</p>
                <p className="text-xs text-slate-500">Fuente: The Plumb Club · Estudio de mercado 2025</p>
              </div>
              <div className="relative mt-7 overflow-visible rounded-[24px] border border-slate-200 bg-white p-3 shadow-[0_18px_50px_rgba(23,35,45,.09)] sm:p-4">
                <div className="relative isolate overflow-visible rounded-[18px] bg-[#101b24]">
                  <div className="aspect-[4/3] w-full rounded-[18px]" aria-hidden="true" />
                  <img src={heroTallerConnected} alt="Profesional mostrando AURUM LAB en una tablet" width={1200} height={900} className="pointer-events-none absolute -top-[14%] left-1/2 z-10 h-[114%] w-[132%] -translate-x-1/2 object-contain object-top" loading="lazy" decoding="async" />
                  <div className="absolute inset-x-0 bottom-0 z-20 rounded-b-[18px] bg-gradient-to-t from-[#0b141d]/90 via-[#0b141d]/45 to-transparent p-4 sm:p-5">
                    <p className="text-[9px] font-bold uppercase tracking-[.2em] text-[#e8c968]">Ecosistema digital</p>
                    <p className="mt-1 text-sm font-semibold text-white sm:text-base">Del diseño a la organización del taller</p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-[#f7f8fb] px-2.5 py-3 text-center"><Gem className="mx-auto size-4 text-[#a88422]" /><p className="mt-1 text-[9px] font-bold text-slate-600">Diseña</p></div>
                  <div className="rounded-xl bg-[#f7f8fb] px-2.5 py-3 text-center"><Calculator className="mx-auto size-4 text-[#a88422]" /><p className="mt-1 text-[9px] font-bold text-slate-600">Calcula</p></div>
                  <div className="rounded-xl bg-[#f7f8fb] px-2.5 py-3 text-center"><ChartNoAxesCombined className="mx-auto size-4 text-[#a88422]" /><p className="mt-1 text-[9px] font-bold text-slate-600">Gestiona</p></div>
                </div>
              </div>
            </div>

            <div className="min-w-0">
              <div className="flex items-end justify-between gap-4 border-b border-slate-300 pb-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#806000]">Soluciones integradas</p>
                  
                </div>
                <span className="hidden rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-semibold text-slate-500 sm:inline-flex">6 soluciones</span>
              </div>
              <div className="divide-y divide-slate-200">
                {soluciones.map((solucion) => {
                  const IconoSolucion = solucion.icono;
                  return (
                    <div key={solucion.titulo} className="min-w-0">
                      <Link to={solucion.to} {..."hash" in solucion ? { hash: solucion.hash } : {}} className="group flex min-w-0 items-center gap-4 py-5 transition-colors hover:bg-white/60 sm:py-6">
                        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#e8e9ff] text-[#4f46e5] transition-colors group-hover:bg-[#dedfff] group-hover:text-[#3730a3]">
                          <IconoSolucion aria-hidden="true" className="size-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-lg font-extrabold tracking-tight text-[#17232d] transition-colors group-hover:text-[#4542d8] sm:text-xl">{solucion.titulo}</span>
                          <span className="mt-1 block text-sm leading-relaxed text-slate-600 sm:text-base">{solucion.texto}</span>
                        </span>
                        <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-[#4542d8]" />
                      </Link>
                      {solucion.titulo === "Mi Nube y catálogo digital" ? (
                        <div className="pb-4 pl-[60px] sm:pl-[60px]">
                          <Link to="/" hash="catalogo-en-tu-web" className="inline-flex min-h-8 items-center gap-1.5 text-xs font-bold text-[#8b6a13] transition-colors hover:text-[#4f46e5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4aa19]">
                            Conoce cómo integrar tu catálogo en tu web
                            <ArrowRight aria-hidden="true" className="size-3.5" />
                          </Link>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="aurum-connect" aria-labelledby="aurum-connect-title" className="relative isolate overflow-hidden border-b border-[#163b59] bg-[#06182b]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_78%_48%,rgba(0,155,230,.22),transparent_48%),linear-gradient(115deg,#06182b_0%,#0a2340_52%,#041323_100%)]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-[radial-gradient(ellipse_at_50%_100%,rgba(0,177,255,.18),transparent_70%)]" />
        <div className="relative mx-auto grid max-w-[1440px] items-center gap-7 px-5 py-12 sm:px-8 sm:py-14 lg:grid-cols-[.82fr_1.18fr] lg:gap-10 lg:px-12 lg:py-16">
          <div className="relative z-10 max-w-xl">
            <span className="inline-flex items-center rounded-full border border-[#e0b640]/70 bg-[#d4a72d]/10 px-4 py-2 text-[10px] font-extrabold uppercase tracking-[.24em] text-[#f4d36f] shadow-[0_0_22px_rgba(225,180,55,.16)]">Próximamente</span>
            <p className="mt-5 text-[10px] font-bold uppercase tracking-[.25em] text-[#66dfff]">Nueva línea de integración</p>
            <h2 id="aurum-connect-title" className="mt-2 text-3xl font-black leading-[1.05] tracking-[-.035em] text-white sm:text-4xl lg:text-5xl">AURUM <span className="text-[#e1b847]">CONNECT</span></h2>
            <div className="mt-5 h-1 w-20 rounded-full bg-gradient-to-r from-[#f1c64e] to-[#a97b1d]" />
            <p className="mt-5 text-xl font-bold leading-snug text-white sm:text-2xl">Tu taller conectado.<br />Del mundo digital al físico.</p>
            <p className="mt-4 max-w-lg text-sm leading-6 text-slate-300 sm:text-base sm:leading-7">Estamos preparando nuevas formas de conectar AURUM LAB con los equipos de tu taller de joyería.</p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              {["Balanzas digitales", "Lectores de códigos", "Impresoras de etiquetas", "Equipos de producción"].map((equipo) => (
                <span key={equipo} className="rounded-full border border-cyan-300/20 bg-cyan-300/[.07] px-3 py-2 text-[10px] font-semibold text-cyan-100 sm:text-xs">{equipo}</span>
              ))}
            </div>
            <p className="mt-5 text-[10px] leading-5 text-slate-400">Concepto en desarrollo. Las compatibilidades y equipos admitidos se anunciarán más adelante.</p>
          </div>
          <div className="relative min-w-0">
            <div className="absolute inset-8 rounded-full bg-cyan-400/10 blur-3xl" />
            <img src="/aurum-connect-equipment.svg" alt="Concepto de AURUM CONNECT: laptop, balanza de precisión, lector de códigos, impresora de etiquetas y equipo de fabricación conectados" width="960" height="520" loading="lazy" decoding="async" className="relative w-full drop-shadow-[0_18px_35px_rgba(0,174,255,.16)]" />
          </div>
        </div>
      </section>

      
      <section id="catalogo-en-tu-web" aria-labelledby="catalogo-en-tu-web-title" className="scroll-mt-24 border-b border-slate-200 bg-[#f0f4ff]">
        <div className="mx-auto max-w-[1440px] px-5 py-14 sm:px-8 sm:py-16 lg:px-12">
          <div className="grid items-start gap-6 lg:grid-cols-[1.15fr_.85fr] lg:gap-14">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#d9e3f5] bg-white/75 px-3 py-1.5 text-[10px] font-bold tracking-wide text-[#315b91]">
                <Cloud aria-hidden="true" className="size-3.5" /> AURUM STORES
              </span>
              <h2 id="catalogo-en-tu-web-title" className="mt-5 text-3xl font-extrabold leading-[1.08] tracking-[-.04em] text-[#111827] sm:text-4xl lg:text-5xl">
                Tu catálogo. Tres formas de llevar tu joyería al mundo digital.
              </h2>
            </div>
            <p className="max-w-xl text-sm leading-7 text-slate-600 sm:text-base lg:pt-8">
              Elige cómo quieres presentar tus colecciones: con un enlace de AURUM LAB, integrado en tu web actual o como una tienda digital con tu propia marca y dominio.
            </p>
          </div>

          <div className="mt-9 grid items-stretch gap-5 lg:grid-cols-3 lg:gap-5">
            <article className="min-w-0 rounded-[26px] border border-slate-200 bg-white p-5 shadow-[0_12px_35px_rgba(23,35,45,.055)] sm:p-6">
              <div className="flex min-h-12 items-center gap-2 rounded-2xl border border-slate-200 bg-[#f5f7fb] px-4 py-3">
                <span className="size-2.5 rounded-full bg-[#4c78c8]" />
                <span className="truncate text-sm font-extrabold tracking-tight text-[#315b91]">tallerdeljoyero.com/tujoyeria</span>
              </div>
              <h3 className="mt-6 text-xl font-extrabold tracking-tight text-[#17232d] sm:text-2xl">Catálogo en AURUM LAB</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">Para comenzar a mostrar tus joyas sin tener que crear una página web.</p>
              <ul className="mt-5 space-y-3 text-sm text-slate-600">
                <li className="flex items-start gap-2.5"><Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#3976c8]" /> Tu catálogo tiene un enlace público propio.</li>
                <li className="flex items-start gap-2.5"><Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#3976c8]" /> Publica productos, fotografías y colecciones.</li>
                <li className="flex items-start gap-2.5"><Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#3976c8]" /> Comparte por WhatsApp y recibe consultas.</li>
                <li className="flex items-start gap-2.5"><Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#3976c8]" /> Administra todo desde AURUM LAB.</li>
              </ul>
              <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                <span className="text-xs font-semibold text-slate-500">Incluido en:</span>
                {["Taller", "Profesional"].map((plan) => <span key={plan} className="rounded-full bg-[#edf3ff] px-3 py-1.5 text-xs font-semibold text-[#315b91]">{plan}</span>)}
              </div>
            </article>

            <article className="min-w-0 rounded-[26px] border border-slate-200 bg-white p-5 shadow-[0_12px_35px_rgba(23,35,45,.055)] sm:p-6">
              <div className="flex min-h-12 items-center gap-2 rounded-2xl border border-slate-200 bg-[#f5f7fb] px-4 py-3">
                <span className="size-2.5 rounded-full bg-emerald-600" />
                <span className="truncate text-sm font-extrabold tracking-tight text-emerald-700">tuweb.com/catalogo</span>
              </div>
              <h3 className="mt-6 text-xl font-extrabold tracking-tight text-[#17232d] sm:text-2xl">Integra en tu web actual</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">Para joyerías que ya tienen una página web y quieren incorporar su catálogo.</p>
              <ul className="mt-5 space-y-3 text-sm text-slate-600">
                <li className="flex items-start gap-2.5"><Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-600" /> Conserva tu página y su diseño actual.</li>
                <li className="flex items-start gap-2.5"><Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-600" /> Inserta el catálogo en una sección de tu web.</li>
                <li className="flex items-start gap-2.5"><Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-600" /> Mantén productos y colecciones sincronizados desde AURUM LAB.</li>
                <li className="flex items-start gap-2.5"><Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-600" /> Evita administrar dos catálogos distintos.</li>
              </ul>
              <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">Integración web · En preparación</span>
              </div>
            </article>

            <article className="min-w-0 rounded-[26px] border border-[#d8e1f0] bg-white p-5 shadow-[0_12px_35px_rgba(23,35,45,.055)] sm:p-6">
              <div className="flex min-h-12 items-center gap-2 rounded-2xl border border-slate-200 bg-[#f5f7fb] px-4 py-3">
                <span className="size-2.5 rounded-full bg-[#c49a32]" />
                <span className="truncate text-sm font-extrabold tracking-tight text-[#8b6a13]">www.tujoyeria.com</span>
              </div>
              <h3 className="mt-6 text-xl font-extrabold tracking-tight text-[#17232d] sm:text-2xl">Tu tienda con dominio propio</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">Para quien todavía no tiene web: una tienda digital de su joyería, alojada y gestionada con AURUM STORES.</p>
              <ul className="mt-5 space-y-3 text-sm text-slate-600">
                <li className="flex items-start gap-2.5"><Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#b58a25]" /> Presenta tu catálogo directamente en tu dominio.</li>
                <li className="flex items-start gap-2.5"><Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#b58a25]" /> Personaliza nombre, logotipo y colores de tu marca.</li>
                <li className="flex items-start gap-2.5"><Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#b58a25]" /> Publica productos y colecciones desde AURUM LAB.</li>
                <li className="flex items-start gap-2.5"><Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#b58a25]" /> No necesitas construir ni mantener una web por separado.</li>
              </ul>
              <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">Dominio y tienda personalizada · En preparación</span>
              </div>
            </article>
          </div>
          <p className="mt-5 text-xs leading-5 text-slate-500">
            Las modalidades de integración web y tienda con dominio propio están en preparación. El dominio personalizado requiere un dominio registrado y su configuración técnica; la disponibilidad se confirmará cuando el servicio esté habilitado.
          </p>
        </div>
      </section>

      <section id="como-funciona" style={{ contentVisibility: "auto", containIntrinsicSize: "auto 600px" }} className="scroll-mt-24 border-y border-slate-200 bg-[#f4f6fa]">
        <div className="mx-auto max-w-[1440px] px-5 py-14 sm:px-8 sm:py-16 lg:px-12">
          <div className="mb-9 max-w-3xl">
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-[#17232d] sm:text-3xl lg:text-4xl">Así empieza tu experiencia en AURUM LAB.</h2>
          </div>
          <div className="relative grid w-full gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            {[
              { numero: "01", titulo: "Explora y prueba", texto: "Herramientas, cálculos y guías para joyeros.", accion: "Explorar herramientas", enlace: "/herramientas-publicas", color: "navy" },
              { numero: "02", titulo: "Crea tu taller", texto: "Regístrate y organiza tu negocio.", accion: "Crear mi taller", enlace: "/auth", color: "navy" },
              { numero: "03", titulo: "Gestiona tu taller", texto: "Renders, clientes, cotizaciones y producción.", accion: "Ver soluciones", enlace: "#soluciones", color: "gold" },
              { numero: "04", titulo: "Aprende", texto: "CAD 3D y manufactura de joyería.", accion: "Ver formación", enlace: "/cursos-diseno-3d", color: "green" },
            ].map((ficha, index) => (
              <article key={ficha.numero} data-aurum-reveal className="group relative z-10 flex min-h-[250px] flex-col justify-center overflow-hidden rounded-[22px] border border-slate-200/90 bg-white p-5 shadow-[0_8px_24px_rgba(23,35,45,.055)] transition-all duration-300 hover:-translate-y-1 hover:border-[#d9bd70] hover:shadow-[0_18px_36px_rgba(23,35,45,.10)] sm:p-6 lg:aspect-square lg:min-h-0 lg:justify-start lg:pt-[50px]">
                {index < 4 && <div aria-hidden="true" className={`pointer-events-none absolute left-[76px] ${index === 3 ? "right-0" : "right-[-44px]"} top-[73px] z-20 hidden border-t-2 border-dashed border-[#a5a7f5] lg:block`} />}
                <span className={`relative z-30 grid size-12 shrink-0 place-items-center rounded-[15px] text-sm font-extrabold shadow-[0_8px_16px_rgba(30,41,90,.18)] transition-transform duration-300 group-hover:scale-[1.04] ${ficha.color === "green" ? "bg-gradient-to-br from-[#20c56a] to-[#12a34a] text-[#052b17] shadow-[0_8px_16px_rgba(16,185,129,.2)]" : ficha.color === "gold" ? "bg-gradient-to-br from-[#b98b2d] to-[#d9b650] text-white shadow-[0_8px_16px_rgba(166,124,24,.2)]" : "bg-gradient-to-br from-[#17233f] to-[#080d24] text-white"}`}>{ficha.numero}</span>
                <h3 className="mt-5 text-2xl font-extrabold leading-tight tracking-tight text-[#17232d] sm:text-[26px]">{ficha.titulo}</h3>
                <p className="mt-2 text-sm font-normal leading-6 text-slate-500 sm:text-[15px]">{ficha.texto}</p>
                <Link to={ficha.enlace} {...(index < 2 && esPCDeEscritorio() ? { target: "_blank" } : {})} rel="noreferrer" className="mt-5 inline-flex min-h-10 w-fit items-center gap-2 text-sm font-semibold text-[#806000] transition-colors hover:text-[#b48a18] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4aa19]">{ficha.accion}<ArrowRight className="size-4 transition-transform group-hover:translate-x-1" /></Link>
              </article>
            ))}
          </div>
        </div>
      </section>

<section id="guias-tecnicas" style={{ contentVisibility: "auto", containIntrinsicSize: "auto 560px" }} className="scroll-mt-24 border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-[1440px] px-5 py-14 sm:px-8 sm:py-16 lg:px-12">
          <div className="grid items-start gap-8 lg:grid-cols-[.85fr_1.15fr] lg:gap-14">
            <div className="max-w-xl">
              <p className="inline-flex items-center gap-2 rounded-full border border-[#eadca8] bg-[#fff9df] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.2em] text-[#876500]"><BookOpen className="size-3.5" /> Biblioteca práctica del oficio</p>
              <h2 className="mt-4 text-2xl font-extrabold leading-tight tracking-tight text-[#17232d] sm:text-3xl lg:text-4xl">Aprende sobre joyería y materiales.</h2>
              <p className="mt-4 text-sm leading-7 text-slate-600 sm:text-base">Aprende sobre metales, gemas y técnicas de joyería con guías prácticas.</p>
              <Link to="/guias" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#17232d] transition hover:border-[#d4aa19] hover:bg-[#fffbee] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4aa19]">Explorar todas las guías <ArrowRight className="size-4" /></Link>
            </div>
            <article data-aurum-reveal className="group overflow-hidden rounded-[26px] border border-[#e5dfcf] bg-white shadow-[0_14px_45px_rgba(23,35,45,.07)] transition duration-300 hover:-translate-y-0.5 hover:border-[#d9bd70] hover:shadow-[0_22px_55px_rgba(23,35,45,.11)]">
              <div className="grid lg:grid-cols-[minmax(0,1.2fr)_minmax(250px,.8fr)]">
                <div className="relative z-10 p-5 sm:p-7 lg:p-8">
                  <div className="flex items-center gap-2">
                    <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-[#eadca7] bg-gradient-to-br from-[#fff6d8] to-[#f5e4a8] text-[#8f6b00] shadow-sm"><Gem className="size-5" /></span>
                    <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#987400]">Metalurgia y materiales <span className="mx-1 text-[#c9b36e]">/</span> Guía técnica destacada</p>
                  </div>
                  <h3 className="mt-5 max-w-xl text-2xl font-extrabold leading-[1.13] tracking-tight text-[#17232d] sm:text-3xl">Cómo preparar aleaciones de oro de <span className="text-[#a77d13]">18K, 14K y 9K</span></h3>
                  <p className="mt-3 max-w-lg text-sm leading-6 text-slate-600 sm:text-[15px]">Aprende a calcular aleaciones con pasos claros y ejemplos en gramos.</p>
                  <div className="mt-6">
                    <Link to="/herramientas-publicas/$herramienta" params={{ herramienta: "aleacion-oro" }} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#b68a24] to-[#d4ad45] px-5 py-3 text-sm font-bold text-white shadow-[0_7px_18px_rgba(166,124,24,.23)] transition hover:-translate-y-0.5 hover:from-[#9e741b] hover:to-[#c39a32] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c69b32] focus-visible:ring-offset-2">Abrir calculadora de aleaciones <ArrowRight className="size-4" /></Link>
                  </div>
                  <p className="mt-3 text-[11px] text-slate-400">Herramienta especializada de AURUM LAB · Acceso directo</p>
                </div>
                <div className="relative flex min-h-[190px] items-center justify-center overflow-hidden border-t border-[#eee7d5] bg-[radial-gradient(ellipse_at_50%_42%,#fff4c8_0%,#f8f5ec_42%,#f3f5f7_100%)] p-5 sm:min-h-[220px] lg:border-l lg:border-t-0">
                  <div className="absolute -right-12 -top-16 size-48 rounded-full border border-[#d8bd72]/30" />
                  <div className="absolute -right-5 -top-9 size-36 rounded-full border border-[#d8bd72]/35" />
                  <div className="absolute bottom-5 left-6 right-6 h-8 rounded-[50%] bg-[#c5a04a]/10 blur-xl" />
                  <div className="relative flex w-full max-w-[310px] items-end justify-center gap-3">
                    <div className="w-[29%]">
                      <div className="flex h-[76px] items-center justify-center rounded-t-lg border border-[#b88c2b] bg-gradient-to-br from-[#f8e8a5] via-[#d4ad48] to-[#a97919] shadow-[0_12px_18px_rgba(124,91,20,.18)]"><span className="text-lg font-black tracking-tight text-[#fff8dc] drop-shadow">18K</span></div>
                      <div className="h-3 -skew-x-6 rounded-b-md border-x border-b border-[#a77b24] bg-gradient-to-r from-[#c0922c] via-[#f0d47b] to-[#a77b24]" />
                    </div>
                    <div className="w-[29%]">
                      <div className="flex h-[62px] items-center justify-center rounded-t-lg border border-[#b88c2b] bg-gradient-to-br from-[#f4e4a1] via-[#cba13c] to-[#a97919] shadow-[0_12px_18px_rgba(124,91,20,.16)]"><span className="text-lg font-black tracking-tight text-[#fff8dc] drop-shadow">14K</span></div>
                      <div className="h-3 -skew-x-6 rounded-b-md border-x border-b border-[#a77b24] bg-gradient-to-r from-[#c0922c] via-[#e8ca69] to-[#a77b24]" />
                    </div>
                    <div className="w-[29%]">
                      <div className="flex h-[49px] items-center justify-center rounded-t-lg border border-[#b88c2b] bg-gradient-to-br from-[#f0dc8d] via-[#bf9631] to-[#956817] shadow-[0_12px_18px_rgba(124,91,20,.14)]"><span className="text-lg font-black tracking-tight text-[#fff8dc] drop-shadow">9K</span></div>
                      <div className="h-3 -skew-x-6 rounded-b-md border-x border-b border-[#956817] bg-gradient-to-r from-[#aa7d22] via-[#dfbf5b] to-[#956817]" />
                    </div>
                  </div>
                  <span className="absolute bottom-4 right-5 rounded-full border border-white/80 bg-white/75 px-3 py-1 text-[9px] font-bold uppercase tracking-[.18em] text-[#987400] shadow-sm">Oro · Leyes</span>
                </div>
              </div>
              <div className="grid gap-3 border-t border-slate-100 bg-[#fffefa] px-5 py-4 text-xs text-slate-600 sm:grid-cols-3 sm:px-7">
                <div className="flex items-center gap-2"><Check className="size-4 shrink-0 text-emerald-600" /> Fórmulas explicadas</div>
                <div className="flex items-center gap-2"><Check className="size-4 shrink-0 text-emerald-600" /> Ejemplos en gramos</div>
                <div className="flex items-center gap-2"><Check className="size-4 shrink-0 text-emerald-600" /> Calculadora especializada</div>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section id="planes" style={{ contentVisibility: "auto", containIntrinsicSize: "auto 720px" }} className="border-y border-slate-200 bg-[#f8fafc]">
        <div className="mx-auto max-w-[1440px] px-5 py-14 sm:px-8 sm:py-16 lg:px-12">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#987400]">Planes para cada etapa</p>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-[#17232d] sm:text-3xl">Planes y precios</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">Compara los planes y elige el ideal para tu taller.</p>
          </div>
          <PlanesPublicos />
        </div>
      </section>

      <TalleresDeLaComunidad />

      <section id="preguntas-frecuentes" className="border-y border-slate-200 bg-[#f4f6fa]" aria-labelledby="herramientas-faq-titulo">
        <div className="mx-auto max-w-[1440px] px-5 py-14 sm:px-8 sm:py-16 lg:px-12">
          <div className="grid items-start gap-8 lg:grid-cols-[.72fr_1.28fr] lg:gap-16">
            <div className="max-w-md lg:sticky lg:top-28">
              <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#987400]">Centro de ayuda · AURUM LAB</p>
              <h2 id="herramientas-faq-titulo" className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-[#17232d] sm:text-4xl">Preguntas<br className="hidden sm:block" /> frecuentes</h2>
              <p className="mt-4 text-sm leading-7 text-slate-600">Resuelve tus dudas y aprende a utilizar las herramientas de AURUM LAB con nuestros tutoriales.</p>
              <a href="https://youtu.be/vargkNo7DdU" target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#344b8e] underline underline-offset-4 hover:text-[#987400]">Ver tutorial en YouTube <ArrowRight className="size-4" /></a>
              <p className="mt-5 text-sm text-slate-600">¿Tienes otra duda? <a href="mailto:noreply@tallerdeljoyero.com" className="font-semibold text-[#344b8e] underline underline-offset-2">Escríbenos</a> y te ayudamos.</p>
            </div>
            <div className="divide-y divide-[#d7dce5] border-y border-[#d7dce5]">
              <details className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-bold text-[#17232d] sm:text-lg [&::-webkit-details-marker]:hidden">
                  <span>¿Cómo creo mi taller en AURUM LAB?</span><span className="text-xl font-medium text-[#4542d8] transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-7 text-slate-600">Sigue el proceso de registro y completa los datos de tu taller. En este tutorial te mostramos cómo comenzar y configurar tu espacio de trabajo.</p>
                <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-[#101820]">
                  <div className="aspect-video"><iframe className="h-full w-full" src="https://www.youtube-nocookie.com/embed/vargkNo7DdU" title="Cómo crear tu taller en AURUM LAB" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /></div>
                </div>
              </details>
              <details className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-bold text-[#17232d] sm:text-lg [&::-webkit-details-marker]:hidden"><span>¿Qué es AURUM LAB?</span><span className="text-xl font-medium text-[#4542d8] transition-transform group-open:rotate-45">+</span></summary>
                <p className="mt-3 text-sm leading-7 text-slate-600">AURUM LAB es una plataforma para talleres y joyerías que reúne herramientas técnicas, presentación 3D, clientes, cotizaciones, pedidos y catálogo digital.</p>
              </details>
              <details className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-bold text-[#17232d] sm:text-lg [&::-webkit-details-marker]:hidden"><span>¿Cómo calculo cuánto oro necesito para una pieza?</span><span className="text-xl font-medium text-[#4542d8] transition-transform group-open:rotate-45">+</span></summary>
                <p className="mt-3 text-sm leading-7 text-slate-600">Utiliza la calculadora de aleaciones para estimar las proporciones de oro fino y ligadura para 18K, 14K y 9K según el peso final que ingreses.</p>
                <Link to="/herramientas-publicas" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#344b8e] hover:text-[#987400]">Explorar herramientas <ArrowRight className="size-4" /></Link>
              </details>
              <details className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-bold text-[#17232d] sm:text-lg [&::-webkit-details-marker]:hidden"><span>¿Cómo funciona AURUM RENDER?</span><span className="text-xl font-medium text-[#4542d8] transition-transform group-open:rotate-45">+</span></summary>
                <p className="mt-3 text-sm leading-7 text-slate-600">AURUM RENDER convierte tus modelos 3D de joyería en imágenes de presentación profesional con materiales, gemas e iluminación especializados.</p>
                <Link to="/" hash="aurum-render" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#344b8e] hover:text-[#987400]">Conocer AURUM RENDER <ArrowRight className="size-4" /></Link>
              </details>
              <details className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-bold text-[#17232d] sm:text-lg [&::-webkit-details-marker]:hidden"><span>¿Puedo probar las herramientas sin crear una cuenta?</span><span className="text-xl font-medium text-[#4542d8] transition-transform group-open:rotate-45">+</span></summary>
                <p className="mt-3 text-sm leading-7 text-slate-600">Sí. Las herramientas públicas se pueden explorar sin registro. Para las funciones de gestión del taller y Mi Nube necesitas iniciar sesión.</p>
                <Link to="/herramientas-publicas" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#344b8e] hover:text-[#987400]">Abrir herramientas públicas <ArrowRight className="size-4" /></Link>
              </details>
            </div>
          </div>
        </div>
      </section>


      <footer id="contacto" className="border-t border-[#b89a58]/25 bg-[#10262d] text-[#d7e0e3]">
        <div className="mx-auto max-w-[1440px] px-5 py-12 sm:px-8 sm:py-14 lg:px-12">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.55fr_1fr_1fr] lg:gap-16">
            <div className="max-w-md">
              <Link to="/" className="inline-flex items-center gap-3 text-white transition-opacity hover:opacity-85" aria-label="AURUM LAB, inicio">
                <img
                  src="/brand/aurum-symbol.svg"
                  alt="Símbolo de AURUM LAB"
                  width="52"
                  height="52"
                  className="size-[52px] shrink-0 object-contain"
                  loading="lazy"
                />
                <span className="leading-tight">
                  <span className="block text-[22px] font-extrabold tracking-tight text-white">AURUM<span className="text-[#c5a36b]"> LAB</span></span>
                  <span className="mt-1 block text-[9px] font-medium uppercase tracking-[.2em] text-[#9fb0b7]">Tecnología para joyeros</span>
                </span>
              </Link>
              <p className="mt-5 max-w-sm text-sm leading-6 text-[#c0cdd2]">Herramientas digitales para diseñar, visualizar y gestionar mejor tu negocio de joyería.</p>
              <a href="mailto:noreply@tallerdeljoyero.com" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-white transition-colors hover:text-[#d9b76a]">
                noreply@tallerdeljoyero.com <ArrowRight aria-hidden="true" className="size-4" />
              </a>
              <div className="mt-6 flex items-center gap-3">
                <span className="text-[10px] font-bold uppercase tracking-[.18em] text-[#8299a2]">Síguenos</span>
                <a href="https://www.facebook.com/profile.php?id=61596634979205" target="_blank" rel="noopener noreferrer" aria-label="AURUM LAB en Facebook" title="Facebook" className="inline-flex size-9 items-center justify-center rounded-full border border-white/10 text-[#a9bac1] transition hover:border-[#c5a36b]/60 hover:bg-white/5 hover:text-[#d9b76a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c5a36b]">
                  <Facebook aria-hidden="true" className="size-[17px]" />
                </a>
                <a href="https://www.youtube.com/@AURUMLAB-c6f3c" target="_blank" rel="noopener noreferrer" aria-label="AURUM LAB en YouTube" title="YouTube" className="inline-flex size-9 items-center justify-center rounded-full border border-white/10 text-[#a9bac1] transition hover:border-[#c5a36b]/60 hover:bg-white/5 hover:text-[#d9b76a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c5a36b]">
                  <Youtube aria-hidden="true" className="size-[17px]" />
                </a>
              </div>
            </div>
            <div>
              <h2 className="text-xs font-bold uppercase tracking-[.18em] text-white">Plataforma</h2>
              <ul className="mt-5 space-y-3.5 text-sm text-[#c0cdd2]">
                <li><Link to="/herramientas-publicas" className="transition-colors hover:text-[#d9b76a]">Herramientas para joyeros</Link></li>
                <li><Link to="/aurum-render-public" className="transition-colors hover:text-[#d9b76a]">Visor 3D</Link></li>
                <li><Link to="/auth" {...(esPCDeEscritorio() ? { target: "_blank" } : {})} rel="noreferrer" className="transition-colors hover:text-[#d9b76a]">Ingresar a AURUM LAB</Link></li>
              </ul>
            </div>
            <div>
              <h2 className="text-xs font-bold uppercase tracking-[.18em] text-white">Recursos y contacto</h2>
              <ul className="mt-5 space-y-3.5 text-sm text-[#c0cdd2]">
                <li><Link to="/comunidad" className="transition-colors hover:text-[#d9b76a]">Comunidad</Link></li>
                <li><Link to="/guias" className="transition-colors hover:text-[#d9b76a]">Guías técnicas</Link></li>
                <li><a href="mailto:noreply@tallerdeljoyero.com" className="transition-colors hover:text-[#d9b76a]">Escríbenos</a></li>
                <li><a href="#planes" className="transition-colors hover:text-[#d9b76a]">Planes</a></li>
              </ul>
            </div>
          </div>
          <div className="mt-10 flex flex-col gap-3 border-t border-white/10 pt-5 text-xs text-[#91a5ad] sm:flex-row sm:items-center sm:justify-between">
            <span>© {new Date().getFullYear()} AURUM LAB · Taller del Joyero</span>
            <span className="font-medium tracking-wide text-[#b8c7cc]">El arte de crear. La inteligencia de gestionar.</span>
          </div>
        </div>
      </footer>
      {videoDemoAurumAbierto && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#05080c]/90 p-3 backdrop-blur-md sm:p-6" role="dialog" aria-modal="true" aria-labelledby="aurum-demo-video-title" onClick={(event) => { if (event.target === event.currentTarget) setVideoDemoAurumAbierto(false); }}>
          <div className="relative w-full max-w-5xl overflow-hidden rounded-2xl border border-[#d4aa19]/35 bg-[#101820] shadow-[0_30px_100px_rgba(0,0,0,.65)] sm:rounded-3xl">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6 sm:py-4">
              <div className="min-w-0">
                <p className="text-[9px] font-bold uppercase tracking-[.22em] text-[#f3d66e]">DEMO · AURUM RENDER</p>
                <h2 id="aurum-demo-video-title" className="mt-1 truncate text-sm font-bold text-white sm:text-base">Visualización profesional de joyería en 3D</h2>
              </div>
              <button type="button" onClick={() => setVideoDemoAurumAbierto(false)} aria-label="Cerrar demostración" className="grid size-10 shrink-0 place-items-center rounded-xl border border-white/15 text-white transition hover:border-[#f8c928] hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f8c928]"><X className="size-5" /></button>
            </div>
            <video className="max-h-[72vh] w-full bg-black object-contain" src="/Galaxy-Tab-S7-tallerdeljoyero.com-dwn_j3tja-mr2y.webm" controls autoPlay muted playsInline preload="metadata" />
            <div className="border-t border-white/10 bg-[#101820] px-4 py-5 sm:px-6 sm:py-6"><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="text-sm font-semibold text-white">¿Quieres probar AURUM RENDER con tus propios diseños?</p><p className="mt-1 text-xs leading-5 text-slate-300">Regístrate gratis en AURUM LAB y comienza a explorar desde el plan gratuito.</p></div><Link to="/auth" onClick={() => setVideoDemoAurumAbierto(false)} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#f8c928] px-5 py-3 text-sm font-extrabold text-[#17232d] transition hover:bg-[#ffe071] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">Crear cuenta gratuita <ArrowRight className="size-4" /></Link></div></div>
          </div>
        </div>
      )}
          <Suspense fallback={null}><AuriPublicoBoton /></Suspense>
</main>
    </>
  );
}