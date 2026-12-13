import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownWideNarrow, ArrowRight, Box, Check, CreditCard, FileImage, FileText, Gem, LoaderCircle, Search, ShieldCheck, ShoppingBag, SlidersHorizontal, Sparkles, Tag, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { supabase, supabasePublic } from "@/integrations/supabase/client";

type ArchivoDigital = {
  archivo_id: string;
  titulo: string;
  descripcion: string | null;
  categoria: string;
  formatos: string[];
  precio: number;
  moneda: "PEN" | "USD";
  imagen_portada_url: string | null;
  nombre_vendedor: string;
  creado_en: string;
  precio_oferta: number | null;
  oferta_activa: boolean;
};

const CATEGORIAS = ["Todos", "Anillos", "Alianzas", "Engastes", "Dijes", "Pendientes", "Pulseras", "Modelos 3D", "Planos técnicos", "Imágenes"] as const;

const obtenerArchivosPublicos = async (): Promise<ArchivoDigital[]> => {
  const clientePublico = supabasePublic as unknown as {
    rpc: (nombre: string) => Promise<{ data: unknown; error: { message: string } | null }>;
  };
  const { data, error } = await clientePublico.rpc("obtener_marketplace_archivos_publico");
  if (error) {
    console.error("[AURUM MARKET] No se pudo consultar el catálogo:", error.message);
    throw error;
  }
  return Array.isArray(data) ? data as ArchivoDigital[] : [];
};

export const Route = createFileRoute("/galeria-joyas")({
  head: () => ({
    meta: [
      { title: "AURUM MARKET · Modelos 3D y archivos digitales para joyería" },
      { name: "description", content: "Explora y adquiere modelos 3D, archivos CAD y recursos digitales creados para profesionales de la joyería." },
      { name: "robots", content: "index, follow" },
      { property: "og:url", content: "https://www.tallerdeljoyero.com/galeria-joyas" },
      { property: "og:title", content: "AURUM MARKET · Diseños digitales para joyería" },
      { property: "og:description", content: "Un catálogo especializado de archivos digitales para crear, diseñar y fabricar joyería." },
    ],
    links: [{ rel: "canonical", href: "https://www.tallerdeljoyero.com/galeria-joyas" }],
  }),
  component: MarketplaceArchivosPage,
});

function formatoPrecio(precio: number, moneda: string) {
  try {
    return new Intl.NumberFormat("es-PE", { style: "currency", currency: moneda, maximumFractionDigits: 2 }).format(precio);
  } catch {
    return `${moneda} ${precio.toFixed(2)}`;
  }
}

function iconoCategoria(categoria: string) {
  if (/plano|técnic/i.test(categoria)) return FileText;
  if (/imagen/i.test(categoria)) return FileImage;
  if (/joya|anillo|alianza|engaste|dije|pendiente|pulsera/i.test(categoria)) return Gem;
  return Box;
}

function MarketplaceArchivosPage() {
  const [comprandoId, setComprandoId] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [categoriaActiva, setCategoriaActiva] = useState<string>("Todos");
  const [orden, setOrden] = useState("recientes");
  const [soloOfertas, setSoloOfertas] = useState(false);
  const { data: archivos = [], isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["marketplace-archivos-digitales"],
    queryFn: obtenerArchivosPublicos,
    staleTime: 60_000,
    retry: 1,
  });

  const archivosFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLocaleLowerCase("es");
    const resultado = archivos.filter((archivo) => {
      const coincideTexto = !termino || [archivo.titulo, archivo.descripcion ?? "", archivo.categoria, archivo.nombre_vendedor, ...(archivo.formatos ?? [])].join(" ").toLocaleLowerCase("es").includes(termino);
      const coincideCategoria = categoriaActiva === "Todos" || archivo.categoria.toLocaleLowerCase("es").includes(categoriaActiva.toLocaleLowerCase("es"));
      const coincideOferta = !soloOfertas || (archivo.oferta_activa && archivo.precio_oferta !== null && archivo.precio_oferta > 0 && archivo.precio_oferta < archivo.precio);
      return coincideTexto && coincideCategoria && coincideOferta;
    });
    return resultado.sort((a, b) => {
      if (orden === "precio-menor") return (a.oferta_activa && a.precio_oferta ? a.precio_oferta : a.precio) - (b.oferta_activa && b.precio_oferta ? b.precio_oferta : b.precio);
      if (orden === "precio-mayor") return (b.oferta_activa && b.precio_oferta ? b.precio_oferta : b.precio) - (a.oferta_activa && a.precio_oferta ? a.precio_oferta : a.precio);
      return new Date(b.creado_en).getTime() - new Date(a.creado_en).getTime();
    });
  }, [archivos, busqueda, categoriaActiva, orden, soloOfertas]);

  const destacado = archivos.find((archivo) => /anillo|alianza|engaste|dije|pendiente|pulsera/i.test(archivo.categoria + " " + archivo.titulo) && archivo.imagen_portada_url) ?? archivos.find((archivo) => archivo.imagen_portada_url) ?? archivosFiltrados[0] ?? archivos[0] ?? null;

  const iniciarCompra = async (archivo: ArchivoDigital) => {
    if (archivo.moneda !== "PEN") {
      toast.info("Los pagos en USD estarán disponibles cuando definamos la conversión de moneda.");
      return;
    }
    setComprandoId(archivo.archivo_id);
    try {
      const { data: sesionData, error: sesionError } = await supabase.auth.getSession();
      if (sesionError) throw sesionError;
      if (!sesionData.session) {
        toast.info("Inicia sesión para continuar con tu compra.");
        window.location.assign("/auth");
        return;
      }
      const { data, error } = await supabase.functions.invoke("marketplace-iniciar-pago", { body: { archivo_id: archivo.archivo_id } });
      if (error) throw error;
      if (typeof data?.init_point !== "string" || !data.init_point.startsWith("https://")) throw new Error(data?.error || "No se recibió un enlace seguro de pago.");
      window.location.assign(data.init_point);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo iniciar el pago.");
    } finally {
      setComprandoId(null);
    }
  };

  const renderTarjeta = (archivo: ArchivoDigital) => {
    const Icono = iconoCategoria(archivo.categoria);
    const comprando = comprandoId === archivo.archivo_id;
    const tieneOferta = archivo.oferta_activa && archivo.precio_oferta !== null && archivo.precio_oferta > 0 && archivo.precio_oferta < archivo.precio;
    const precioVisible = tieneOferta ? archivo.precio_oferta! : archivo.precio;

    return (
      <article key={archivo.archivo_id} className="group relative min-w-0 overflow-hidden rounded-lg border border-[#e5dfd4] bg-white p-1 shadow-[0_1px_3px_rgba(40,32,20,.05)] transition duration-300 hover:border-[#c9b789] hover:shadow-[0_8px_24px_rgba(40,32,20,.10)]">
        <div className="relative aspect-square overflow-hidden rounded-[5px] bg-[#f3f0ea]">
          {archivo.imagen_portada_url ? (
            <img
              src={archivo.imagen_portada_url}
              alt={`Vista previa de ${archivo.titulo}`}
              width={600}
              height={600}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.035]"
            />
          ) : (
            <div className="grid h-full place-items-center bg-[#f3f0ea] text-[#ad9565]">
              <Icono className="size-16" strokeWidth={1} />
            </div>
          )}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-white/95 via-white/75 to-transparent px-3 pb-3 pt-12 opacity-100 transition-all duration-300 sm:translate-y-2 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100 sm:group-focus-within:translate-y-0 sm:group-focus-within:opacity-100">
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[11px] font-medium tracking-[.01em] text-[#514a40]">{archivo.titulo}</p>
                <p className="mt-0.5 text-[9px] text-[#81796d]">{archivo.categoria}</p>
              </div>
              <div className="shrink-0 text-right">
                {tieneOferta ? <span className="block text-[9px] text-[#9b9488] line-through">{formatoPrecio(archivo.precio, archivo.moneda)}</span> : null}
                <span className="text-[12px] font-semibold text-[#8c6c35]">{formatoPrecio(precioVisible, archivo.moneda)}</span>
              </div>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void iniciarCompra(archivo)}
          disabled={comprandoId !== null || archivo.moneda !== "PEN"}
          aria-label={`Comprar ${archivo.titulo} por ${formatoPrecio(precioVisible, archivo.moneda)}`}
          className="absolute inset-0 z-10 cursor-pointer rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a48750] disabled:cursor-not-allowed"
        >
          <span className="sr-only">
            {comprando ? "Preparando pago..." : archivo.moneda !== "PEN" ? "Pago en USD próximamente" : "Ver opciones de compra"}
          </span>
        </button>
        {comprando ? <span className="absolute right-3 top-3 z-20 rounded-full bg-white/95 p-2 text-[#8c6c35] shadow-sm"><LoaderCircle className="size-4 animate-spin" /></span> : null}
        {archivo.moneda !== "PEN" ? <span className="absolute right-2 top-2 z-20 rounded bg-white/90 px-2 py-1 text-[9px] text-[#756d61]">USD próximamente</span> : null}
      </article>
    );
  };

  return (
    <main className="min-h-screen bg-[#fbfaf8] text-[#29251f]">
      <header className="sticky top-0 z-40 border-b border-[#eae6de] bg-white/95 backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] max-w-[1440px] items-center gap-5 px-4 sm:px-7 lg:px-10">
          <Link to="/galeria-joyas" className="flex shrink-0 items-center gap-2.5" aria-label="AURUM MARKET">
            <img src="/brand/aurum-symbol.svg" alt="" width="38" height="34" className="h-9 w-10 object-contain" />
            <span><strong className="block text-[15px] font-extrabold tracking-[.16em]">AURUM <span className="text-[#a48750]">MARKET</span></strong><span className="block text-[8px] tracking-[.24em] text-[#938a7d]">DIGITAL DESIGN MARKETPLACE</span></span>
          </Link>
          <nav className="hidden items-center gap-6 pl-5 text-[11px] font-semibold uppercase tracking-[.08em] text-[#655e53] lg:flex" aria-label="Navegación del marketplace">
            <a href="#catalogo" className="transition hover:text-[#9a7942]">Explorar</a>
            <a href="#colecciones" className="transition hover:text-[#9a7942]">Colecciones</a>
            <a href="#publicar" className="transition hover:text-[#9a7942]">Vender diseños</a>
          </nav>
          <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
            <label className="hidden h-10 min-w-[180px] max-w-[300px] flex-1 items-center gap-2 rounded-lg border border-[#e9e4da] bg-[#faf9f6] px-3 md:flex">
              <Search className="size-4 shrink-0 text-[#9a8d78]" />
              <input value={busqueda} onChange={(event) => setBusqueda(event.target.value)} placeholder="Buscar diseños, modelos, formatos..." className="w-full bg-transparent text-xs outline-none placeholder:text-[#aaa193]" />
            </label>
            <Link to="/auth" className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#d9c9a8] px-3 text-[10px] font-bold uppercase tracking-wide text-[#78613a] transition hover:bg-[#f8f4eb] sm:px-4"><Upload className="size-3.5" /> <span className="hidden sm:inline">Publicar</span></Link>
            <Link to="/auth" className="inline-flex h-10 items-center rounded-lg bg-[#29251f] px-4 text-[10px] font-bold uppercase tracking-wide text-white transition hover:bg-[#9a7942]">Acceder</Link>
          </div>
        </div>
        <div className="border-t border-[#f0ede7]">
          <div className="mx-auto flex max-w-[1440px] items-center gap-6 overflow-x-auto px-4 py-3 text-[10px] font-semibold uppercase tracking-[.1em] text-[#746d62] scrollbar-none sm:px-7 lg:px-10">
            {CATEGORIAS.slice(1).map((categoria) => <button key={categoria} type="button" onClick={() => { setCategoriaActiva(categoria); document.getElementById("catalogo")?.scrollIntoView({ behavior: "smooth" }); }} className={`shrink-0 transition hover:text-[#9a7942] ${categoriaActiva === categoria ? "text-[#9a7942]" : ""}`}>{categoria}</button>)}
            <span className="ml-auto hidden shrink-0 items-center gap-1 text-[#9a7942] xl:inline-flex"><Gem className="size-3.5" /> Especialistas en joyería</span>
          </div>
        </div>
      </header>

      <section className="relative isolate overflow-hidden border-b border-[#0e5c5a] bg-[radial-gradient(ellipse_at_72%_48%,rgba(16,170,162,.55),transparent_38%),linear-gradient(112deg,#073f49_0%,#075b60_48%,#087d77_100%)] text-white">
        <div className="pointer-events-none absolute inset-0 opacity-[.12] [background-image:linear-gradient(rgba(255,255,255,.22)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.22)_1px,transparent_1px)] [background-size:54px_54px]" />
        <div className="pointer-events-none absolute -right-28 -top-36 size-[520px] rounded-full border border-white/10" />
        <div className="pointer-events-none absolute right-8 top-8 size-[390px] rounded-full border border-white/10" />
        <div className="relative mx-auto grid max-w-[1440px] gap-10 px-5 py-14 sm:px-8 sm:py-16 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:px-12 lg:py-[4.6rem]">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[.08] px-3 py-2 text-[10px] font-bold uppercase tracking-[.24em] text-[#9de7df]"><Sparkles className="size-4" /> El siguiente nivel del diseño joyero</p>
            <h1 className="mt-6 font-display text-4xl font-medium leading-[1.08] tracking-[-.04em] sm:text-5xl lg:text-[3.65rem]">Diseños digitales<br />para <span className="text-[#d4bd83]">crear sin límites.</span></h1>
            <p className="mt-5 max-w-xl text-sm leading-6 text-white/75">Explora modelos 3D, archivos CAD y recursos técnicos creados para diseñar, fabricar y llevar tus ideas más lejos.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button type="button" onClick={() => document.getElementById("catalogo")?.scrollIntoView({ behavior: "smooth" })} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#c5a968] px-5 py-3 text-xs font-bold text-[#28251e] shadow-lg shadow-black/10 transition hover:bg-[#d7bd80]">Explorar diseños <ArrowRight className="size-4" /></button>
              <button type="button" onClick={() => document.getElementById("colecciones")?.scrollIntoView({ behavior: "smooth" })} className="inline-flex min-h-11 items-center rounded-lg border border-white/30 bg-white/[.06] px-5 py-3 text-xs font-semibold text-white transition hover:bg-white/15">Ver categorías</button>
            </div>
            <div className="mt-7 flex flex-wrap gap-x-5 gap-y-3 text-[10px] font-semibold tracking-wide text-white/75">
              <span className="inline-flex items-center gap-2"><Check className="size-3.5 text-[#d4bd83]" /> STL · 3DM · GLB · OBJ · STEP</span>
              <span className="inline-flex items-center gap-2"><ShieldCheck className="size-3.5 text-[#9de7df]" /> Descargas protegidas</span>
              <span className="inline-flex items-center gap-2"><Gem className="size-3.5 text-[#d4bd83]" /> Especialistas en joyería</span>
            </div>
          </div>
          <div className="relative mx-auto flex h-[410px] w-full max-w-[680px] items-center justify-center sm:h-[490px] lg:h-[520px]">
            <div className="absolute left-1/2 top-1/2 aspect-square w-[82%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/15" />
            <div className="absolute left-1/2 top-1/2 aspect-square w-[65%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#b8eee4]/20" />
            <div className="absolute left-1/2 top-1/2 aspect-square w-[48%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/15" />
            <div className="absolute inset-x-[12%] inset-y-[7%] rounded-[2rem] bg-[radial-gradient(ellipse_at_50%_45%,rgba(255,255,255,.18),transparent_68%)] blur-xl" />
            <div className="relative z-10 flex h-[92%] w-[88%] items-center justify-center overflow-hidden rounded-[2rem] border border-white/30 bg-[linear-gradient(145deg,rgba(255,255,255,.24),rgba(255,255,255,.08))] p-3 shadow-[0_30px_85px_rgba(0,25,30,.34)] backdrop-blur-md sm:w-[84%] sm:p-5">
              {destacado?.imagen_portada_url ? (
                <img
                  src={destacado.imagen_portada_url}
                  alt={`Joya destacada: ${destacado.titulo}`}
                  className="h-full w-full rounded-2xl object-contain drop-shadow-[0_18px_24px_rgba(0,0,0,.22)]"
                />
              ) : (
                <div className="grid h-full w-full place-items-center rounded-2xl bg-white/10 text-[#e5d29e]">
                  <Gem className="size-28" strokeWidth={1} />
                </div>
              )}
              <div className="pointer-events-none absolute inset-x-4 bottom-4 rounded-xl border border-white/25 bg-[#063f46]/75 px-4 py-3 shadow-lg backdrop-blur-md sm:inset-x-6 sm:bottom-6">
                <p className="text-[9px] font-bold uppercase tracking-[.22em] text-[#d4bd83]">Joya destacada</p>
                <p className="mt-1 truncate text-sm font-semibold text-white">{destacado?.titulo ?? "Diseños creados para joyería"}</p>
                <p className="mt-0.5 text-[10px] text-white/65">{destacado ? destacado.categoria + " · " + destacado.nombre_vendedor : "Modelos 3D · Diseño CAD"}</p>
              </div>
            </div>
            <div className="absolute right-[1%] top-[10%] z-20 inline-flex items-center gap-2 rounded-xl border border-white/20 bg-[#073f49]/90 px-3 py-2 text-[10px] font-semibold text-white shadow-xl backdrop-blur-md">
              <Gem className="size-4 text-[#d4bd83]" /> Diseño para joyería
            </div>
            <div className="absolute bottom-[8%] left-[1%] z-20 inline-flex items-center gap-2 rounded-xl border border-white/20 bg-[#0a6667]/90 px-3 py-2 text-[10px] font-semibold text-white shadow-xl backdrop-blur-md">
              <Sparkles className="size-4 text-[#a9eee4]" /> Modelado digital
            </div>
          </div>
        </div>
      </section>

      <section id="colecciones" className="relative isolate overflow-hidden border-y border-[#e5e0d6] bg-[radial-gradient(ellipse_at_8%_10%,rgba(16,170,162,.10),transparent_32%),radial-gradient(ellipse_at_92%_90%,rgba(196,169,104,.13),transparent_34%),linear-gradient(135deg,#fbfaf7,#f2f0e9)]">
        <div className="pointer-events-none absolute -right-24 -top-28 size-80 rounded-full border border-[#10aaa2]/10" />
        <div className="pointer-events-none absolute -right-12 -top-16 size-56 rounded-full border border-[#10aaa2]/10" />
        <div className="relative mx-auto max-w-[1440px] px-4 py-10 sm:px-7 lg:px-10 lg:py-12">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-2 text-[9px] font-bold uppercase tracking-[.24em] text-[#0c8e89]"><Sparkles className="size-3.5" /> Explora por especialidad</p>
              <h2 className="mt-2 font-display text-2xl tracking-tight text-[#29251f] sm:text-3xl">Encuentra tu próximo diseño</h2>
            </div>
            <span className="hidden items-center gap-2 text-[10px] font-medium text-[#81796d] sm:inline-flex"><Gem className="size-3.5 text-[#a48750]" /> Un espacio creado para joyeros</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { name: "Anillos", note: "Diseño y modelado", icon: Gem, tone: "from-[#07505a] via-[#087b7a] to-[#10aaa2]" },
              { name: "Alianzas", note: "Piezas para pareja", icon: Gem, tone: "from-[#69542e] via-[#9c7b3e] to-[#c6a968]" },
              { name: "Engastes", note: "Monturas y soportes", icon: Box, tone: "from-[#263d55] via-[#315e78] to-[#4d91a0]" },
              { name: "Dijes", note: "Colgantes y símbolos", icon: Tag, tone: "from-[#07524d] via-[#08776c] to-[#24a58e]" },
              { name: "Modelos 3D", note: "Archivos CAD", icon: Box, tone: "from-[#26354c] via-[#345b76] to-[#478ba0]" },
              { name: "Planos técnicos", note: "Recursos de taller", icon: FileText, tone: "from-[#55462f] via-[#826b43] to-[#b49a62]" },
            ].map(({ name, note, icon: Icon, tone }) => (
              <button
                key={name}
                type="button"
                onClick={() => { setCategoriaActiva(name); document.getElementById("catalogo")?.scrollIntoView({ behavior: "smooth" }); }}
                className={`group relative isolate flex min-h-[142px] flex-col items-start justify-between overflow-hidden rounded-xl border border-white/20 bg-gradient-to-br ${tone} p-4 text-left text-white shadow-[0_8px_22px_rgba(27,54,55,.12)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_16px_30px_rgba(27,54,55,.2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10aaa2] ${categoriaActiva === name ? "ring-2 ring-[#10aaa2] ring-offset-2 ring-offset-[#f5f3ed]" : ""}`}
              >
                <span className="pointer-events-none absolute -right-7 -top-8 size-28 rounded-full border border-white/15 transition-transform duration-500 group-hover:scale-125" />
                <span className="pointer-events-none absolute -right-3 -top-4 size-16 rounded-full border border-white/10" />
                <span className="relative grid size-10 place-items-center rounded-xl border border-white/20 bg-white/10 text-[#e4f8f3] shadow-inner backdrop-blur-sm">
                  <Icon className="size-5" strokeWidth={1.6} />
                </span>
                <span className="relative mt-5">
                  <strong className="block text-xs font-semibold tracking-wide">{name}</strong>
                  <span className="mt-1.5 block text-[10px] text-white/75">{note}</span>
                  <span className="mt-2 inline-flex items-center gap-1 text-[9px] font-semibold text-white/90">Explorar <ArrowRight className="size-3 transition-transform group-hover:translate-x-1" /></span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section id="catalogo" className="border-y border-[#eae5dc] bg-white">
        <div className="mx-auto max-w-[1440px] px-4 py-9 sm:px-7 lg:px-10 lg:py-12">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div><p className="text-[9px] font-bold uppercase tracking-[.24em] text-[#9a7942]">Marketplace AURUM</p><h2 className="mt-1 font-display text-3xl tracking-tight">Diseños disponibles</h2><p className="mt-2 text-xs text-[#8c8377]">Archivos digitales para diseñar y fabricar joyería.</p></div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex h-10 min-w-[210px] flex-1 items-center gap-2 rounded-lg border border-[#e9e4da] bg-[#fbfaf8] px-3 md:hidden"><Search className="size-4 text-[#9a8d78]" /><input value={busqueda} onChange={(event) => setBusqueda(event.target.value)} placeholder="Buscar en el catálogo" className="min-w-0 flex-1 bg-transparent text-xs outline-none" /></label>
              <button type="button" onClick={() => setSoloOfertas((actual) => !actual)} className={`inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-[10px] font-semibold transition ${soloOfertas ? "border-[#b99b61] bg-[#f7f1e5] text-[#806333]" : "border-[#e9e4da] text-[#746d62] hover:bg-[#faf9f6]"}`}><Tag className="size-3.5" /> Ofertas</button>
              <label className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#e9e4da] px-3 text-[10px] text-[#746d62]"><ArrowDownWideNarrow className="size-3.5" /><select value={orden} onChange={(event) => setOrden(event.target.value)} className="max-w-[130px] bg-transparent outline-none"><option value="recientes">Más recientes</option><option value="precio-menor">Menor precio</option><option value="precio-mayor">Mayor precio</option></select></label>
              <label className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#e9e4da] px-3 text-[10px] text-[#746d62]"><SlidersHorizontal className="size-3.5" /><select value={categoriaActiva} onChange={(event) => setCategoriaActiva(event.target.value)} className="max-w-[125px] bg-transparent outline-none">{CATEGORIAS.map((categoria) => <option key={categoria} value={categoria}>{categoria === "Todos" ? "Categorías" : categoria}</option>)}</select></label>
            </div>
          </div>
          <div className="mt-6 flex items-center justify-between border-b border-[#eeeae3] pb-3 text-[10px] text-[#8d8579]"><span>{isLoading ? "Cargando catálogo…" : `${archivosFiltrados.length} diseños`}</span>{categoriaActiva !== "Todos" || busqueda || soloOfertas ? <button type="button" onClick={() => { setCategoriaActiva("Todos"); setBusqueda(""); setSoloOfertas(false); }} className="inline-flex items-center gap-1 font-semibold text-[#9a7942]">Limpiar filtros <X className="size-3" /></button> : <span>Actualizado con publicaciones disponibles</span>}</div>

          {isLoading ? <div className="grid gap-5 pt-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{[0, 1, 2, 3].map((item) => <div key={item} className="overflow-hidden rounded-xl border border-[#eeeae3]"><div className="aspect-square animate-pulse bg-[#f0ede7]" /><div className="space-y-3 p-4"><div className="h-3 w-1/3 animate-pulse rounded bg-[#f0ede7]" /><div className="h-4 w-2/3 animate-pulse rounded bg-[#f0ede7]" /></div></div>)}</div> : isError ? <div className="py-20 text-center"><ShoppingBag className="mx-auto size-9 text-[#a48750]" /><h3 className="mt-4 text-lg font-semibold">No pudimos cargar el catálogo</h3><p className="mt-2 text-xs text-[#81796d]">Comprueba que la configuración del marketplace esté aplicada.</p><button type="button" onClick={() => void refetch()} disabled={isFetching} className="mt-5 rounded-lg bg-[#29251f] px-5 py-3 text-xs font-semibold text-white">Volver a intentar</button></div> : archivosFiltrados.length === 0 ? <div className="py-20 text-center"><Box className="mx-auto size-10 text-[#a48750]" /><h3 className="mt-4 text-lg font-semibold">{archivos.length ? "No encontramos diseños con esos filtros" : "El catálogo está preparando sus primeros diseños"}</h3><p className="mt-2 text-xs text-[#81796d]">{archivos.length ? "Prueba con otra búsqueda o categoría." : "Los archivos aparecerán aquí cuando se publiquen en el marketplace."}</p>{archivos.length ? <button type="button" onClick={() => { setCategoriaActiva("Todos"); setBusqueda(""); setSoloOfertas(false); }} className="mt-4 text-xs font-semibold text-[#9a7942]">Mostrar todos los diseños</button> : null}</div> : <div className="grid gap-4 pt-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{archivosFiltrados.map(renderTarjeta)}</div>}
        </div>
      </section>

      <section id="publicar" className="bg-[#f2eee6]">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-5 py-12 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:px-12 lg:py-16">
          <div className="max-w-2xl"><p className="text-[9px] font-bold uppercase tracking-[.24em] text-[#9a7942]">Comunidad de creadores</p><h2 className="mt-2 font-display text-3xl tracking-tight sm:text-4xl">Tus diseños también merecen un escaparate.</h2><p className="mt-3 text-sm leading-6 text-[#756d61]">Prepara tus archivos digitales y presenta tu trabajo a profesionales de la joyería.</p></div>
          <Link to="/auth" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#29251f] px-6 py-3 text-xs font-bold uppercase tracking-wide text-white transition hover:bg-[#9a7942]"><Upload className="size-4" /> Publicar un diseño <ArrowRight className="size-4" /></Link>
        </div>
      </section>

      <footer className="border-t border-[#eae5dc] bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-5 py-7 text-[10px] text-[#8d8579] sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
          <div className="flex items-center gap-2"><img src="/brand/aurum-symbol.svg" alt="" width="24" height="22" /><span className="font-bold tracking-[.15em] text-[#5d5549]">AURUM MARKET</span><span>© {new Date().getFullYear()} Taller del Joyero</span></div>
          <div className="flex flex-wrap gap-5"><Link to="/guias" className="hover:text-[#9a7942]">Guías técnicas</Link><Link to="/directorio" className="hover:text-[#9a7942]">Directorio</Link><Link to="/auth" className="hover:text-[#9a7942]">Acceso a AURUM LAB</Link></div>
        </div>
      </footer>
    </main>
  );
}
