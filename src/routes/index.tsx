import { NavDropdown } from "@/components/nav/NavDropdown";
import { ClientOnly, createFileRoute, Link } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { RegistroTaller } from "@/components/RegistroTaller";
const AuriPublicoBoton = lazy(() => import("@/components/auri/AuriPublicoBoton").then((m) => ({ default: m.AuriPublicoBoton })));
import { AurumProductShowcase } from "@/components/AurumProductShowcase";
import { SolicitarDemo } from "@/components/SolicitarDemo";
import { ComunidadHispanoamerica, ComunidadPartners } from "@/components/comunidad/ComunidadHispanoamerica";
// Decoración navideña: estrellas sutiles en los márgenes, sin cubrir el contenido.
const EstrellasNavidad = lazy(() => import("@/components/EstrellasNavidad").then((m) => ({ default: m.EstrellasNavidad })));
const MiniAurumRender = lazy(() => import("@/components/MiniAurumRender").then((m) => ({ default: m.MiniAurumRender })));
import { ArrowRight, BookOpen, Calculator, Check, Cloud, Facebook, Youtube, Gem, Menu, MonitorSmartphone, Layers3, ChartNoAxesCombined, Camera, X, Info, ChevronDown, UsersRound, GraduationCap, Send, Globe, Code2, RefreshCw, Sparkles, FolderOpen } from "lucide-react";
import heroColgante from "@/assets/diseno-colgante.jpg";
import catalogoShowcase from "@/assets/Collage de joyería premium en tonos dorados-1.webp";
import { LingotesKilataje } from "@/components/LingotesKilataje";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { PlanComercialId } from "@/lib/planes-comerciales";



// En PC de escritorio (pantalla amplia + puntero preciso) los accesos
// se abren en una pestaña independiente. Tablets y móviles conservan la pestaña.
function esPCDeEscritorio() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(min-width: 1024px) and (hover: hover) and (pointer: fine)").matches;
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AURUM LAB | Software y herramientas digitales para joyerías" },
      {
        name: "description",
        content:
          "AURUM LAB reúne software de gestión para joyerías, renderizado 3D, catálogo digital, calculadoras técnicas y herramientas para talleres joyeros.",
      },
      { name: "robots", content: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" },
      { name: "application-name", content: "AURUM LAB" },
      { property: "og:site_name", content: "AURUM LAB | Taller del Joyero" },
      { property: "og:locale", content: "es_PE" },
      { property: "og:title", content: "AURUM LAB | Software y herramientas digitales para joyerías" },
      {
        property: "og:description",
        content: "Software para joyerías con gestión de talleres, AURUM RENDER, catálogo digital y herramientas técnicas especializadas.",
      },
      { property: "og:image", content: "https://www.tallerdeljoyero.com/og-aurum-lab.png" },
      { property: "og:image:alt", content: "AURUM LAB, plataforma digital para gestión y diseño 3D de joyería" },
      { property: "og:image:type", content: "image/png" },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.tallerdeljoyero.com/" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "AURUM LAB | Software y herramientas digitales para joyerías" },
      { name: "twitter:description", content: "Software para talleres de joyería: gestión, calculadoras técnicas, diseño CAD y renderizado 3D profesional." },
      { name: "twitter:image", content: "https://www.tallerdeljoyero.com/og-aurum-lab.png" },
      { name: "twitter:image:alt", content: "AURUM LAB, plataforma digital para gestión y diseño 3D de joyería" },
    ],
    links: [{ rel: "canonical", href: "https://www.tallerdeljoyero.com/" }],
  }),
  component: InicioPublico,
});

const soluciones = [
  { titulo: "AURUM RENDER", texto: "Diseño y visualización 3D de joyas con materiales, gemas e iluminación.", icono: Gem, to: "/" as const, hash: "aurum-render" },
  { titulo: "AURUM CATÁLOGO", texto: "Publica productos y colecciones en tu catálogo digital.", icono: Globe, to: "/" as const, hash: "catalogo-en-tu-web" },
  { titulo: "Gestión de tu taller", texto: "Clientes, cotizaciones, pedidos, ventas y producción.", icono: ChartNoAxesCombined, to: "/auth" as const },
  { titulo: "Herramientas técnicas", texto: "Calculadoras y recursos especializados para joyería.", icono: Calculator, to: "/herramientas-publicas" as const },
  { titulo: "Mi Nube y AURUM TRANSFER", texto: "Organiza y comparte archivos de diseño.", icono: Cloud, to: "/auth" as const },
  { titulo: "Aula de Formación", texto: "Cursos y laboratorios de diseño CAD y manufactura joyera.", icono: GraduationCap, to: "/cursos-diseno-3d" as const },
  { titulo: "Comunidad joyera", texto: "Conecta con talleres y profesionales del sector.", icono: UsersRound, to: "/comunidad" as const },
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
  const [planDetalle, setPlanDetalle] = useState<string | null>(null);
  const { data: cuotasPlanes } = useQuery({
    queryKey: ["capacidades-publicas-planes"],
    queryFn: async () => {
      const { data, error } = await supabase.from("aurum_plan_quotas").select("plan_id, carpetas_mi_nube_max, productos_catalogo_max, operaciones_comerciales_mes");
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
    retry: false,
  });
  const formatoCantidad = (valor: number | null | undefined) => valor == null ? "Consultando" : valor < 0 ? "Sin límite" : String(valor);
  const [periodicidad, setPeriodicidad] = useState<"mensual" | "trimestral" | "anual">("mensual");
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
      descripcion: "Empieza a organizar tu actividad y descubre las herramientas de AURUM LAB.",
      funciones: ["Calculadoras para el taller", "Visor 3D público", "Catálogo digital para tus joyas", "Acceso a herramientas públicas"],
      capacidades: ["Clientes, cotizaciones, pedidos y contratos", "Ventas y catálogo digital", "Visualizador y peso 3D y AURUM Render", "Mi Nube y AURUM Transfer", "Producción, inventario, compras y gestión de equipo", "Herramientas y calculadoras para joyeros"],
      etiqueta: "100 % GRATIS", estilo: "free",
      accion: "Explorar herramientas", href: "/herramientas-publicas" as const,
    },
    {
      id: "taller", nombre: "Taller", precioMensual: precios.taller, gratis: false,
      descripcion: "Todo lo esencial para gestionar el trabajo diario de tu taller.",
      funciones: ["Registro de clientes y cotizaciones", "Seguimiento de pedidos, ventas y contratos", "Catálogo digital para tus joyas", "Integración del catálogo en tu propia web", "Mi Nube", "Herramientas de gestión del taller"],
      capacidades: ["Todo lo esencial de Emprendedor", "Contratos y documentos comerciales", "Ventas y seguimiento de pedidos", "Catálogo digital con imágenes y vídeos", "Mi Nube para archivos del taller", "AURUM Transfer para compartir archivos"],
      etiqueta: null, estilo: "standard",
      accion: "Comenzar con Taller", href: "/auth" as const,
    },
    {
      id: "profesional", nombre: "Profesional", precioMensual: precios.profesional, gratis: false,
      descripcion: "Más capacidad y recursos para talleres que están creciendo.",
      funciones: ["Todo lo incluido en Taller", "Mayor capacidad de catálogo", "Más espacio para guardar archivos", "Más carpetas en Mi Nube", "Mayor capacidad de operaciones comerciales", "Tu catálogo con dominio propio", "Plantillas personalizadas para tu catálogo"],
      capacidades: ["Funciones del plan Taller", "Visualizador y peso 3D", "AURUM Render para materiales, gemas y escenas", "Órdenes de producción, trabajos y piezas", "Inventario, materiales y compras", "Procesos especializados: casting y corte láser", "Tu catálogo con dominio propio", "Plantillas personalizadas para tu catálogo"],
      etiqueta: "MÁS POPULAR", estilo: "featured",
      accion: "Elegir Profesional", href: "/auth" as const,
    },
    {
      id: "empresarial", nombre: "Empresarial", precioMensual: 49, gratis: false,
      descripcion: "Recursos ampliados para empresas, equipos y operaciones con varias sedes.",
      funciones: ["Capacidades empresariales ampliadas", "Gestión de equipos y varias sedes", "Recursos para cada taller y operación", "Dominio propio para el catálogo, gratis para los primeros 10 clientes mientras mantengan activa su suscripción"],
      capacidades: ["Funciones del plan Profesional", "Gestión de usuarios, roles y permisos", "Organización por áreas y sedes", "Seguimiento de producción y control de calidad", "Analítica e informes de operación", "Administración centralizada multi-sede", "Dominio propio para el catálogo incluido para los primeros 10 clientes, sujeto a condiciones"],
      etiqueta: "PARA EMPRESAS", estilo: "business",
      accion: "Contratar Empresarial", href: "/auth" as const,
    },
  ];
  return (
    <>
      <p className="mt-4 text-center text-xs font-semibold text-slate-600">Precios en dólares estadounidenses (USD).</p>
      <p className="mt-2 text-center text-xs text-slate-500">Elige tu periodo de pago y aprovecha los descuentos.</p>
      <div className="mx-auto mt-4 flex w-fit flex-wrap justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm" role="group" aria-label="Modalidad de pago">
        {(["mensual", "trimestral", "anual"] as const).map((opcion) => (
          <button key={opcion} type="button" onClick={() => setPeriodicidad(opcion)} aria-pressed={periodicidad === opcion}
            className={"rounded-xl px-4 py-2.5 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4aa19] " + (periodicidad === opcion ? "bg-[#17232d] text-white shadow-sm" : "text-slate-600 hover:bg-slate-100")}>
            {periodos[opcion].etiqueta}{opcion === "trimestral" ? " · 10 % menos" : opcion === "anual" ? " · 25 % menos" : ""}
          </button>
        ))}
      </div>
      <div className="mt-8 grid items-stretch gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {planes.map((plan) => {
          const precioMensual = plan.precioMensual;
          const totalPeriodo = precioMensual * periodo.meses * (1 - periodo.descuento);
          const destacado = plan.estilo === "featured";
          const oscuro = destacado;
          const cuota = cuotasPlanes?.find((item) => item.plan_id === plan.id);
                    const cuadros = [
            { etiqueta: "Productos catálogo", valor: formatoCantidad(cuota?.productos_catalogo_max) },
            { etiqueta: "Operaciones comerciales / mes", valor: formatoCantidad(cuota?.operaciones_comerciales_mes) },
            { etiqueta: "Carpetas en Mi Nube", valor: formatoCantidad(cuota?.carpetas_mi_nube_max) },
            { etiqueta: "Almacenamiento de gestión interna", valor: "Interno" },
            { etiqueta: "AURUM RENDER", valor: "Ilimitado" },
          ];
          return (
            <article key={plan.id} className={"relative flex min-w-0 flex-col rounded-2xl border p-5 shadow-[0_8px_28px_rgba(15,23,42,.055)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(15,23,42,.12)] sm:p-6 " + (oscuro ? "border-[#c6a052] bg-gradient-to-br from-[#29475a] via-[#1d384b] to-[#142b3c] text-white ring-2 ring-[#c6a052]/70" : plan.estilo === "business" ? "border-[#d4aa19]/50 bg-gradient-to-b from-white to-[#fbf8ef] text-[#17232d]" : "border-slate-200 bg-white text-[#17232d]")}>
              {plan.etiqueta ? <span className={"absolute -top-3 left-5 rounded-full px-3 py-1 text-[9px] font-extrabold tracking-[.12em] shadow-sm " + (plan.estilo === "free" ? "bg-emerald-600 text-white" : plan.estilo === "featured" ? "bg-[#d4aa19] text-[#17232d]" : "bg-[#17232d] text-[#f2d98a]")}>{plan.etiqueta}</span> : null}
              <div className="mt-1 flex min-h-7 items-center justify-between gap-2">
                <h3 className={"text-xl font-bold tracking-tight " + (oscuro ? "text-white" : "text-[#17232d]")}>{plan.nombre}</h3>
                {plan.estilo === "business" ? <Sparkles className="size-5 text-[#b58b2a]" /> : plan.estilo === "featured" ? <Gem className="size-5 text-[#f2d98a]" /> : null}
              </div>
              <p className={"mt-2 min-h-[4.5rem] text-xs leading-5 " + (oscuro ? "text-slate-300" : "text-slate-600")}>{plan.descripcion}</p>
              <div className={"mt-4 border-b pb-5 " + (oscuro ? "border-white/15" : "border-slate-100")}>
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className={"text-3xl font-extrabold tracking-tight tabular-nums sm:text-[2.1rem] " + (oscuro ? "text-white" : "text-[#17232d]")}>{plan.gratis ? "Gratis" : formatoPrecio(totalPeriodo)}</span>
                  <span className={"text-xs " + (oscuro ? "text-slate-300" : "text-slate-500")}>{plan.gratis ? "para siempre" : periodicidad === "mensual" ? "/ mes" : "/ " + periodo.meses + " meses"}</span>
                </div>
                {!plan.gratis && periodo.descuento > 0 ? <p className={"mt-2 text-[11px] " + (oscuro ? "text-slate-300" : "text-slate-500")}><span className="line-through">{formatoPrecio(precioMensual * periodo.meses)}</span><span className={"ml-2 font-bold " + (oscuro ? "text-[#f2d98a]" : "text-emerald-700")}>Ahorras {formatoPrecio(precioMensual * periodo.meses - totalPeriodo)}</span></p> : null}
                {!plan.gratis && periodicidad !== "mensual" ? <p className={"mt-1 text-[10px] " + (oscuro ? "text-slate-400" : "text-slate-500")}>Equivale a {formatoPrecio(totalPeriodo / periodo.meses)} al mes</p> : null}
              </div>
              <p className={"mt-4 text-[9px] font-extrabold uppercase tracking-[.16em] " + (oscuro ? "text-[#f2d98a]" : "text-[#9b7927]")}>Incluye</p>
              <ul className="mt-3 flex-1 space-y-3">
                {plan.funciones.map((funcion) => <li key={funcion} className={"flex items-start gap-2.5 text-xs leading-[1.55] " + (oscuro ? "text-slate-100" : "text-slate-700")}><Check className={"mt-0.5 size-4 shrink-0 " + (oscuro ? "text-[#f2d98a]" : "text-[#b58b2a]")} strokeWidth={2.5} />{funcion}</li>)}
              </ul>
              {plan.id === "taller" && (
                <div className="relative mt-4 overflow-hidden rounded-2xl border border-[#d9ad24] bg-gradient-to-br from-[#fff4c7] via-[#f8df83] to-[#e9c34b] p-3 text-[#30270e] shadow-[0_8px_24px_rgba(185,145,35,.22)]">
                  <div aria-hidden="true" className="pointer-events-none absolute -right-3 -top-5 text-7xl text-white/40">✦</div>
                  <div className="relative flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#1d394a] px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-wider text-[#f8df83]">Oferta por tiempo limitado</span>
                    <span className="text-[10px] font-black uppercase tracking-wide"><span className="mr-1 text-[#6b5b35]/65 line-through decoration-2">10</span>9 instalaciones</span>
                  </div>
                  <p className="relative mt-3 text-sm font-black uppercase leading-tight tracking-wide">Tu joyería merece su propio dominio</p>
                  <p className="relative mt-1 text-[11px] font-semibold leading-4">Aprovecha la promoción para conectar tu catálogo con tu identidad web.</p>
                  <div className="relative mt-3 rounded-xl border border-[#9f7b1e]/30 bg-white/55 p-2.5">
                    <p className="text-[10px] font-extrabold uppercase leading-4">Hasta el 31 de enero de 2027 o hasta agotar las 9 instalaciones disponibles.</p>
                    <p className="mt-1 text-[9px] leading-4">El dominio se cotiza y se paga por separado. El registro es por 1 año, con renovación anual. La instalación y configuración del catálogo están incluidas en tu plan.</p>
                  </div>
                </div>
              )}

              <RegistroTaller planSolicitado={plan.id as PlanComercialId} periodoPago={periodicidad} label={plan.accion} className={"mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-center text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 " + (oscuro ? "bg-[#f2d98a] text-[#17232d] shadow-md hover:bg-white focus-visible:ring-[#f2d98a]" : "bg-[#17232d] text-white hover:bg-[#263b4b] focus-visible:ring-[#d4aa19]")} />
              <button type="button" onClick={() => setPlanDetalle(plan.id)} className={"mt-2 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c5a45b] focus-visible:ring-offset-2 " + (oscuro ? "border-white/25 text-white hover:bg-white/10" : "border-[#d9d2c2] text-[#59666c] hover:border-[#b9954b] hover:bg-[#f8f6f0]")}>
                <Info className="size-4" /> Ver capacidades
              </button>
            </article>
          );
        })}
      </div>
      {planDetalle && (() => {
        const plan = planes.find((item) => item.id === planDetalle);
        if (!plan) return null;
        const cuota = cuotasPlanes?.find((item) => item.plan_id === plan.id);
        const cuadros = [
          { etiqueta: "Productos catálogo", valor: formatoCantidad(cuota?.productos_catalogo_max) },
          { etiqueta: "Operaciones comerciales / mes", valor: formatoCantidad(cuota?.operaciones_comerciales_mes) },
          { etiqueta: "Carpetas en Mi Nube", valor: formatoCantidad(cuota?.carpetas_mi_nube_max) },
          { etiqueta: "Almacenamiento de gestión interna", valor: "Interno" },
          { etiqueta: "AURUM RENDER", valor: "Ilimitado" },
        ];
        return <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#17232d]/55 p-4 backdrop-blur-sm" role="presentation" onClick={() => setPlanDetalle(null)}><section role="dialog" aria-modal="true" aria-labelledby="plan-detalle-home-title" className="relative w-full max-w-lg rounded-2xl border border-[#d8c58f] bg-white p-5 text-[#17232d] shadow-2xl" onClick={(event) => event.stopPropagation()}><button type="button" onClick={() => setPlanDetalle(null)} aria-label="Cerrar capacidades del plan" className="absolute right-3 top-3 rounded-lg p-2 text-slate-500 transition hover:bg-slate-100"><X className="size-5" /></button><h3 id="plan-detalle-home-title" className="mb-4 pr-10 text-lg font-bold">Capacidades · {plan.nombre}</h3><div className="grid grid-cols-2 gap-3">{cuadros.map((cuadro) => <div key={cuadro.etiqueta} className="flex min-h-[92px] flex-col justify-center rounded-xl border border-[#e7e0d2] bg-[#f8f6f0] p-3"><p className="text-[10px] leading-tight text-[#778087]">{cuadro.etiqueta}</p><p className="mt-2 text-2xl font-extrabold leading-none tabular-nums">{cuadro.valor}</p></div>)}</div></section></div>;
      })()}
      <p className="mx-auto mt-5 max-w-3xl text-center text-[11px] leading-5 text-slate-500">Los precios se muestran en USD. Los descuentos se aplican según el periodo seleccionado. Consulta las condiciones comerciales antes de contratar.</p>
    </>
  );
}


const palabrasHero = ["Renderizado 3D", "Catálogo digital", "Diseño 3D", "Ventas", "Inventario", "Producción", "Clientes", "Cotizaciones", "Finanzas"] as const;

function InicioPublico() {
  const [palabraHeroIndex, setPalabraHeroIndex] = useState(0);
  const palabraHero = palabrasHero[palabraHeroIndex];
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
    const interval = window.setInterval(() => {
      setPalabraHeroIndex((current) => (current + 1) % palabrasHero.length);
    }, 2600);
    return () => window.clearInterval(interval);
  }, []);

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
        </Suspense>
      </ClientOnly>
      <main ref={mainRef} className="min-h-screen bg-white text-[#17232d]">
      <style>{`
        @keyframes aurum-hero-enter {
          from { opacity: .94; }
          to { opacity: 1; }
        }
        @keyframes aurum-hero-word-in {
          from { opacity: 0; transform: translateY(12px); filter: blur(3px); }
          to { opacity: 1; transform: translateY(0); filter: blur(0); }
        }
        .aurum-hero-word { animation: aurum-hero-word-in .55s cubic-bezier(.2,.75,.25,1) both; }
        @media (prefers-reduced-motion: reduce) {
          .aurum-hero-word { animation: none; }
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
              { "@type": "Question", "name": "¿Qué es AURUM LAB?", "acceptedAnswer": { "@type": "Answer", "text": "AURUM LAB es un ecosistema digital integral creado para el sector joyero. Conecta herramientas de gestión, diseño y visualización 3D, fabricación, almacenamiento en la nube, transferencia de archivos, catálogos digitales y recursos especializados en un mismo entorno. Integra soluciones para que joyeros, talleres y empresas puedan gestionar sus operaciones, optimizar sus procesos y desarrollar su negocio desde un solo lugar." } },
              { "@type": "Question", "name": "¿Cómo calculo cuánto oro necesito para una pieza?", "acceptedAnswer": { "@type": "Answer", "text": "Usa la calculadora de aleaciones de oro de AURUM LAB para calcular proporciones de oro fino y ligadura para 18K, 14K y 9K. El cálculo depende del peso final que ingreses." } },
              { "@type": "Question", "name": "¿AURUM RENDER funciona con Rhino 7 y Rhino 8?", "acceptedAnswer": { "@type": "Answer", "text": "AURUM RENDER es el render 3D de joyería de AURUM LAB y cuenta con complementos AURUM CONNECT para Rhino 7 y Rhino 8." } },
              { "@type": "Question", "name": "¿Puedo probar las herramientas sin crear una cuenta?", "acceptedAnswer": { "@type": "Answer", "text": "Sí. Las herramientas públicas de cálculo se pueden explorar sin registro. Para funciones de gestión y Mi Nube necesitas ingresar a tu cuenta." } }
            ]
          }
        ]
      })}</script>
      <a href="#contenido-principal" className="sr-only z-50 rounded-md bg-white px-4 py-2 font-semibold text-[#17232d] focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:ring-2 focus:ring-[#d4aa19]">Saltar al contenido principal</a>
      <header className="sticky top-0 z-[60] border-b border-slate-200/80 bg-white/88 shadow-[0_2px_8px_rgba(15,23,42,.05)] backdrop-blur-xl">
        <div className="mx-auto flex min-h-[clamp(56px,4.6vw,68px)] max-w-[1440px] flex-nowrap items-center justify-between gap-[clamp(6px,1vw,16px)] px-[clamp(12px,2vw,32px)]">
          <Link to="/" className="flex shrink-0 items-center gap-[clamp(7px,.8vw,12px)]" aria-label="AURUM LAB, inicio">
            <img
              src="/brand/aurum-symbol.svg"
              alt="Símbolo de AURUM LAB"
              width="40"
              height="40"
              className="size-[clamp(32px,2.6vw,40px)] shrink-0 object-contain"
              fetchPriority="high"
            />
            <span className="leading-tight">
              <span className="block text-[clamp(14px,1.12vw,17px)] font-extrabold tracking-tight text-[#182838]">AURUM<span className="text-[#C5A36B]"> LAB</span></span>
              <span className="hidden text-[clamp(7px,.6vw,9px)] font-medium uppercase tracking-[.15em] text-[#687887] sm:block">Tecnología para joyeros</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-[clamp(14px,1.8vw,28px)] text-[clamp(11px,.85vw,13px)] font-medium text-slate-700 lg:flex" aria-label="Navegación principal">
            <a href="#soluciones" className="transition hover:text-[#a77a00]">Soluciones</a>
            <a href="#como-funciona" className="transition hover:text-[#a77a00]">Cómo funciona</a>
            <Link to="/herramientas-publicas" className="transition hover:text-[#a77a00]">Herramientas</Link>
            <Link to="/guias" className="transition hover:text-[#a77a00]">Guías técnicas</Link>
            <NavDropdown label="Comunidad">
              {(close) => (
                <>
                <Link to="/directorio" onClick={close} role="menuitem" className="flex items-center gap-3 rounded-xl p-3 outline-none transition hover:bg-[#fff9e8] focus-visible:bg-[#fff9e8] focus-visible:ring-2 focus-visible:ring-[#d4aa19]">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#fff4d5] text-[#9a7418]"><UsersRound className="size-5" /></span>
                  <span className="block text-sm font-semibold text-[#17232d]">Red de Joyería</span>
                </Link>
                <Link to="/comunidad" onClick={close} role="menuitem" className="flex items-center gap-3 rounded-xl p-3 outline-none transition hover:bg-[#fff9e8] focus-visible:bg-[#fff9e8] focus-visible:ring-2 focus-visible:ring-[#d4aa19]">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#fff4d5] text-[#9a7418]"><UsersRound className="size-5" /></span>
                  <span className="block text-sm font-semibold text-[#17232d]">Comunidad Aurum</span>
                </Link>
                <Link to="/cursos-diseno-3d" onClick={close} role="menuitem" className="flex items-center gap-3 rounded-xl p-3 outline-none transition hover:bg-[#fff9e8] focus-visible:bg-[#fff9e8] focus-visible:ring-2 focus-visible:ring-[#d4aa19]">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#fff4d5] text-[#9a7418]"><GraduationCap className="size-5" /></span>
                  <span className="block text-sm font-semibold text-[#17232d]">Cursos y Formación</span>
                </Link>
                <Link to="/galeria-joyas" onClick={close} role="menuitem" className="flex items-center gap-3 rounded-xl p-3 outline-none transition hover:bg-[#fff9e8] focus-visible:bg-[#fff9e8] focus-visible:ring-2 focus-visible:ring-[#d4aa19]">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#fff4d5] text-[#9a7418]"><Gem className="size-5" /></span>
                  <span className="block text-sm font-semibold text-[#17232d]">Galería de Diseños</span>
                </Link>
                </>
              )}
            </NavDropdown>
            <a href="#contacto" className="transition hover:text-[#a77a00]">Contacto</a>
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <RegistroTaller className="hidden min-h-10 items-center justify-center rounded-lg px-2 text-xs font-medium text-[#687887] underline-offset-4 transition hover:text-[#987400] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4aa19] sm:inline-flex" />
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
              <div className="border-t border-slate-100 px-3 pt-3">
                <RegistroTaller className="inline-flex min-h-10 items-center justify-center rounded-lg px-0 text-sm font-medium text-[#687887] underline-offset-4 transition hover:text-[#987400] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4aa19]" />
              </div>
            </div>
          </nav>
        )}
      </header>



      <section id="contenido-principal" className="relative isolate scroll-mt-24 overflow-hidden">
        <div className="aurum-ambient-orb pointer-events-none absolute -left-32 top-12 -z-10 size-[28rem] rounded-full bg-[#ffe99b]/70 blur-[90px]" />
        <div className="aurum-ambient-glow pointer-events-none absolute right-[28%] top-20 -z-10 size-64 rounded-full bg-[#e9f1ff]/80 blur-[80px]" />
        <div className="mx-auto grid max-w-[1440px] items-center gap-[clamp(24px,3.2vw,48px)] px-[clamp(16px,3.2vw,48px)] pb-[clamp(40px,6vw,88px)] lg:pb-[clamp(120px,10vw,150px)] pt-[clamp(32px,4vw,60px)] lg:grid-cols-[.92fr_1.08fr] lg:gap-[clamp(20px,2.2vw,34px)]">
          <div className="aurum-hero-enter relative z-10 w-full max-w-[650px]">
            
            <h1 className="sr-only">Sistema de Gestión para tu joyería.</h1><div aria-hidden="true" className="text-[clamp(2rem,3.45vw,3.8rem)] font-extrabold leading-[1.06] tracking-[-.045em] text-[#17232d]"><span className="block">Sistema de</span><span key={palabraHero} className="aurum-hero-word mt-1 block min-h-[1.06em] text-[#b58b35]">{palabraHero}</span><span className="mt-1 block">para tu joyería.</span></div>

            <p className="mt-4 max-w-[600px] text-[clamp(14px,1.05vw,17px)] leading-relaxed text-[#52616b]">Software integral de gestión, catálogo digital y renderizado 3D para joyerías. Publica tus colecciones con AURUM CATÁLOGO.</p>

            <ul className="mt-[clamp(16px,1.8vw,28px)] space-y-[clamp(10px,1.05vw,16px)] text-[clamp(12px,.95vw,15px)] font-medium text-[#25323b]">
              <li className="flex items-start gap-3"><span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg bg-[#fff4c4] text-[#9b7600]"><Check className="size-4" /></span><span>Diseña y presenta joyas con <strong>AURUM RENDER</strong>.</span></li>
              <li className="flex items-start gap-3"><span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg bg-[#fff4c4] text-[#9b7600]"><Check className="size-4" /></span><span>Gestiona clientes, cotizaciones, pedidos y herramientas técnicas.</span></li>
            </ul>
            <div className="mt-[clamp(18px,2vw,32px)] flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <SolicitarDemo className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#d4aa19] bg-[#f8c928] px-6 py-3 text-sm font-extrabold text-[#17232d] shadow-lg shadow-amber-900/10 transition hover:-translate-y-0.5 hover:bg-[#ffdf65] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4aa19] focus-visible:ring-offset-2" />
            </div>
            
          </div>

          <AurumProductShowcase />
        </div>
      </section>

      <section id="experiencia-aurum" aria-label="Ventajas de AURUM LAB" className="relative z-20 h-auto overflow-visible bg-transparent lg:h-0">
        <h2 className="sr-only">Ventajas de AURUM LAB</h2>
        <div className="mx-auto max-w-[1440px] px-5 py-12 sm:px-8 sm:py-14 lg:absolute lg:top-0 lg:left-1/2 lg:w-full lg:-translate-x-1/2 lg:-translate-y-1/2 lg:px-12 lg:py-0">
          <div className="grid w-full gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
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

<ComunidadPartners />

<section ref={demo3DSectionRef} id="aurum-render" className="relative z-10 overflow-visible border-y border-[#263743] bg-[#111a22] text-white">
        <div className="mx-auto grid max-w-[1440px] items-center gap-9 px-5 py-14 sm:px-8 sm:py-16 lg:grid-cols-[1.05fr_.95fr] lg:gap-14 lg:px-12 lg:pt-[215px] lg:pb-20">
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
                  <div
                    role="img"
                    aria-label="Fondo de joyería de Año Nuevo en amarillo y dorado"
                    className="aspect-[4/3] w-full bg-[#FFD92E] bg-cover bg-center"
                    style={{ backgroundImage: "url('/backgrounds/joyeria-ano-nuevo-amarillo-campanas.svg')" }}
                  />
                  <p className="bg-[#8A5A00]/70 px-3 py-2 text-center text-xs text-white">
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
              <p className="mt-5 max-w-lg text-sm leading-6 text-slate-600 sm:text-base">Diseño 3D, catálogo, herramientas técnicas y gestión en un solo entorno.</p>
              <div className="relative mt-7 overflow-visible rounded-[24px] border border-slate-200 bg-white p-3 shadow-[0_18px_50px_rgba(23,35,45,.09)] sm:p-4">
                <div className="relative isolate overflow-visible rounded-[18px] bg-[#101b24]">
                  <div className="aspect-[4/3] w-full rounded-[18px]" aria-hidden="true" />
                  <img
                    src="/taller_del_joyero_web_cabello-1024.webp"
                    srcSet="/taller_del_joyero_web_cabello-480.webp 480w, /taller_del_joyero_web_cabello-768.webp 768w, /taller_del_joyero_web_cabello-1024.webp 1024w"
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 60vw, 520px"
                    alt="Profesional mostrando AURUM LAB en una tablet"
                    width={1024}
                    height={1024}
                    className="pointer-events-none absolute inset-0 z-10 h-full w-full max-w-full object-contain object-center"
                    loading="lazy"
                    decoding="async"
                  />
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
                <span className="hidden rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-semibold text-slate-500 sm:inline-flex">7 pilares</span>
              </div>
              <div className="divide-y divide-slate-200">
                {soluciones.map((solucion) => {
                  const IconoSolucion = solucion.icono;
                  return (
                    <div key={solucion.titulo} className="min-w-0">
                      <Link to={solucion.to} {...("hash" in solucion ? { hash: solucion.hash } : {})} className="group flex min-w-0 items-center gap-4 py-5 transition-colors hover:bg-white/60 sm:py-6">
                        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#e8e9ff] text-[#4f46e5] transition-colors group-hover:bg-[#dedfff] group-hover:text-[#3730a3]">
                          <IconoSolucion aria-hidden="true" className="size-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-lg font-extrabold tracking-tight text-[#17232d] transition-colors group-hover:text-[#4542d8] sm:text-xl">{solucion.titulo}</span>
                          <span className="mt-1 block text-sm leading-relaxed text-slate-600 sm:text-base">{solucion.texto}</span>
                        </span>
                        <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-[#4542d8]" />
                      </Link>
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
            <img src="/aurum-connect-equipment.svg" alt="Concepto de AURUM CONNECT: laptop, balanza de precisión, lector de códigos, impresora de etiquetas y equipo de fabricación conectados" width="960" height="520" loading="lazy" decoding="async" className="relative block h-auto w-full max-w-full drop-shadow-[0_18px_35px_rgba(0,174,255,.16)]" />
          </div>
        </div>
      </section>

      
      <section id="catalogo-en-tu-web" aria-labelledby="catalogo-en-tu-web-title" className="scroll-mt-24 overflow-hidden border-b border-[#dfe6ee] bg-[#f4f7fb]">
        <div className="mx-auto grid w-full min-w-0 max-w-[1440px] items-center gap-9 px-5 py-14 sm:px-8 sm:py-16 lg:grid-cols-[minmax(0,.92fr)_minmax(0,1.08fr)] lg:gap-14 lg:px-12 lg:py-20">
          <div className="min-w-0 max-w-2xl">
            <h2 id="catalogo-en-tu-web-title" className="mt-0 text-4xl font-black leading-[1.04] tracking-[-.045em] text-[#172b40] sm:text-5xl lg:text-[3.65rem]">
              Tu catálogo digital, a la altura de tus joyas.
            </h2>
            <p className="mt-5 max-w-xl text-base leading-7 text-[#526174] sm:text-lg sm:leading-8">
              Presenta tus colecciones, comparte un enlace público o integra tu catálogo en la web de tu joyería. Administra tus productos desde AURUM LAB.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/aurum-catalogo" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#c5a45b] px-6 py-3 text-sm font-extrabold text-[#172b40] shadow-[0_8px_22px_rgba(197,164,91,.25)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#d5b66f] hover:shadow-[0_12px_26px_rgba(197,164,91,.32)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315b91] focus-visible:ring-offset-2">
                Conocer AURUM CATÁLOGO <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
          </div>

          <div className="relative mx-auto w-full min-w-0 max-w-[560px]">
            <div className="relative isolate overflow-hidden rounded-[1.65rem]">
              <video
                className="relative z-10 block aspect-[671/483] w-full bg-transparent object-contain"
                poster={catalogoShowcase}
                autoPlay
                muted
                loop
                controls
                playsInline
                preload="metadata"
                aria-label="Demostración del catálogo digital de AURUM CATÁLOGO"
              >
                <source src="/videos/aurum-catalogo-demo-optimizado.webm" type="video/webm" />
                Tu navegador no puede reproducir este video. Puedes abrir el catálogo desde el enlace de esta sección.
              </video>
            </div>
            <p className="mt-3 text-center text-[10px] font-semibold uppercase tracking-[.18em] text-[#718096]">AURUM CATÁLOGO · DEMOSTRACIÓN</p>
          </div>
          <div className="mx-auto mt-8 max-w-[1440px] text-center">
            <Link to="/comparativa/aurum-vs-apps-de-gestion" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[#315b91] underline decoration-[#c5a45b] underline-offset-4 transition hover:text-[#987400]">
              ¿Estás comparando programas de gestión? Conoce las diferencias <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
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
          <div className="mt-9 flex justify-center">
            <SolicitarDemo origen="como-funciona" id="solicitar-demo-como-funciona" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#f8c928] px-6 py-3 text-sm font-extrabold text-[#17232d] shadow-lg shadow-amber-900/10 transition hover:-translate-y-0.5 hover:bg-[#ffdf65] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4aa19] focus-visible:ring-offset-2" />
          </div>
        </div>
      </section>

<section id="guias-tecnicas" style={{ contentVisibility: "auto", containIntrinsicSize: "auto 560px" }} className="scroll-mt-24 border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-[1440px] px-5 py-14 sm:px-8 sm:py-16 lg:px-12">
          <div className="grid items-start gap-8 lg:grid-cols-[.85fr_1.15fr] lg:gap-14">
            <div className="max-w-xl">
              <p className="inline-flex items-center gap-2 rounded-full border border-[#eadca8] bg-[#fff9df] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.2em] text-[#876500]"><BookOpen className="size-3.5" /> Biblioteca práctica del oficio</p>
              <h2 className="mt-4 text-2xl font-extrabold leading-tight tracking-tight text-[#17232d] sm:text-3xl lg:text-4xl">Aprende sobre joyería y materiales.</h2>
              <p className="mt-4 text-sm leading-7 text-slate-600 sm:text-base">Guías prácticas sobre metales, gemas y técnicas del oficio.</p>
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
                  <LingotesKilataje />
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

      <ComunidadHispanoamerica />

      <section id="planes" style={{ contentVisibility: "auto", containIntrinsicSize: "auto 720px" }} className="border-y border-slate-200 bg-[#f8fafc]">
        <div className="mx-auto max-w-[1440px] px-5 py-14 sm:px-8 sm:py-16 lg:px-12">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#987400]">Planes para cada etapa</p>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-[#17232d] sm:text-3xl">Planes y precios</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">Compara los planes y elige el ideal para tu taller.</p>
          </div>
          <PlanesPublicos />
          <p className="mt-7 text-center text-sm text-slate-600">
            ¿Comparas alternativas antes de elegir?{" "}
            <Link to="/comparativa/aurum-vs-apps-de-gestion" className="font-bold text-[#315b91] underline decoration-[#c5a45b] underline-offset-4 hover:text-[#987400]">
              Compara AURUM LAB con apps genéricas <ArrowRight aria-hidden="true" className="inline size-3.5" />
            </Link>
          </p>
        </div>
      </section>

      <section id="preguntas-frecuentes" className="border-y border-slate-200 bg-[#f4f6fa]" aria-labelledby="herramientas-faq-titulo">
        <div className="mx-auto max-w-[1440px] px-5 py-14 sm:px-8 sm:py-16 lg:px-12">
          <div className="grid items-start gap-8 lg:grid-cols-[.72fr_1.28fr] lg:gap-16">
            <div className="max-w-md lg:sticky lg:top-28">
              <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#987400]">Centro de ayuda · AURUM LAB</p>
              <h2 id="herramientas-faq-titulo" className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-[#17232d] sm:text-4xl">Preguntas<br className="hidden sm:block" /> frecuentes</h2>
              <p className="mt-4 text-sm leading-7 text-slate-600">Respuestas rápidas para empezar a utilizar AURUM LAB.</p>
              <a href="https://youtu.be/vargkNo7DdU" target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#344b8e] underline underline-offset-4 hover:text-[#987400]">Ver tutorial en YouTube <ArrowRight className="size-4" /></a>
              <p className="mt-5 text-sm text-slate-600">¿Tienes otra duda? <a href="mailto:fabricaciondigital@hotmail.com" className="font-semibold text-[#344b8e] underline underline-offset-2">Escríbenos</a> y te ayudamos.</p>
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
                <p className="mt-3 text-sm leading-7 text-slate-600">AURUM LAB es un ecosistema digital integral creado para el sector joyero. Conecta herramientas de gestión, diseño y visualización 3D, fabricación, almacenamiento en la nube, transferencia de archivos, catálogos digitales y recursos especializados en un mismo entorno. Integra soluciones para que joyeros, talleres y empresas puedan gestionar sus operaciones, optimizar sus procesos y desarrollar su negocio desde un solo lugar.</p>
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
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.45fr_1fr_1fr_1fr] lg:gap-12">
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
              <a href="mailto:fabricaciondigital@hotmail.com" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-white transition-colors hover:text-[#d9b76a]">
                fabricaciondigital@hotmail.com <ArrowRight aria-hidden="true" className="size-4" />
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
              <div className="text-xs font-bold uppercase tracking-[.18em] text-white">Plataforma</div>
              <ul className="mt-5 space-y-3.5 text-sm text-[#c0cdd2]">
                <li><Link to="/herramientas-publicas" className="transition-colors hover:text-[#d9b76a]">Herramientas para joyeros</Link></li>
                <li><Link to="/aurum-render-public" className="transition-colors hover:text-[#d9b76a]">Visor 3D</Link></li>
                <li><Link to="/aurum-catalogo" className="transition-colors hover:text-[#d9b76a]">AURUM CATÁLOGO</Link></li>
                <li><Link to="/auth" {...(esPCDeEscritorio() ? { target: "_blank" } : {})} rel="noreferrer" className="transition-colors hover:text-[#d9b76a]">Ingresar a AURUM LAB</Link></li>
              </ul>
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-[.18em] text-white">Recursos y contacto</div>
              <ul className="mt-5 space-y-3.5 text-sm text-[#c0cdd2]">
                <li><Link to="/comunidad" className="transition-colors hover:text-[#d9b76a]">Comunidad</Link></li>
                <li><Link to="/guias" className="transition-colors hover:text-[#d9b76a]">Guías técnicas</Link></li>
                <li><a href="mailto:fabricaciondigital@hotmail.com" className="transition-colors hover:text-[#d9b76a]">Escríbenos</a></li>
                <li><Link to="/precios" className="transition-colors hover:text-[#d9b76a]">Planes y precios</Link></li>
                <li><Link to="/comparativa/aurum-vs-apps-de-gestion" className="transition-colors hover:text-[#d9b76a]">AURUM vs apps de gestión</Link></li>
              </ul>
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-[.18em] text-white">Información legal</div>
              <ul className="mt-5 space-y-3.5 text-sm text-[#c0cdd2]">
                <li><Link to="/privacidad" className="transition-colors hover:text-[#d9b76a]">Política de privacidad</Link></li>
                <li><Link to="/terminos" className="transition-colors hover:text-[#d9b76a]">Condiciones de servicio</Link></li>
                <li><Link to="/reembolsos" className="transition-colors hover:text-[#d9b76a]">Política de reembolsos</Link></li>
                <li>
                  <Link to="/libro-reclamaciones" aria-label="Abrir Libro de Reclamaciones" className="group inline-flex items-center gap-3 rounded-xl border border-[#c5a36b]/30 bg-white/[.06] px-3 py-2.5 text-white transition hover:border-[#d9b76a]/70 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9b76a]">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#c5a36b]/15 text-[#e2c47d]"><BookOpen aria-hidden="true" className="size-5" /></span>
                    <span className="text-[11px] font-bold uppercase tracking-[.12em]">Libro de Reclamaciones</span>
                    <ArrowRight aria-hidden="true" className="size-4 text-[#d9b76a] transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </li>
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
            <div className="border-t border-white/10 bg-[#101820] px-4 py-5 sm:px-6 sm:py-6"><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="text-sm font-semibold text-white">¿Quieres probar AURUM RENDER con tus propios diseños?</p><p className="mt-1 text-xs leading-5 text-slate-300">Regístrate gratis en AURUM LAB y comienza a explorar desde el plan gratuito.</p></div><span onClick={() => setVideoDemoAurumAbierto(false)}><SolicitarDemo origen="modal-video-aurum-render" id="solicitar-demo-modal-render" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#f8c928] px-5 py-3 text-sm font-extrabold text-[#17232d] transition hover:bg-[#ffe071] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" /></span></div></div>
          </div>
        </div>
      )}
          <Suspense fallback={null}><AuriPublicoBoton /></Suspense>
</main>
    </>
  );
}