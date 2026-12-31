/* eslint-disable-next-line @typescript-eslint/ban-ts-comment -- excepción temporal: corregir tipos heredados requiere una tarea separada */
// @ts-nocheck
import { catalogUrl } from "@/lib/catalogo-dominios";
import { ClientOnly, createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Box, ExternalLink, FileText, Image, MessageCircle, Play, Share2, Sparkles, ShoppingBag, X, Ruler, Truck, CheckCircle2, ZoomIn } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useState } from "react";
import { supabasePublic as supabase } from "@/integrations/supabase/client";
import { normalizarSlugCategoria, separarCategoriaProducto } from "@/lib/catalogo-categoria-slug";
import { CatalogoStorageImage } from "@/components/catalogo/CatalogoStorageImage";
import { CatalogoPoweredBy } from "@/components/catalogo/CatalogoPoweredBy";
const PublicJewelConfigurator = lazy(() => import("@/components/PublicJewelConfigurator").then((m) => ({ default: m.PublicJewelConfigurator })));

export const Route = createFileRoute("/$slug/$producto")({
  validateSearch: (search: Record<string, unknown>) => ({
    ...(typeof search["returnTo"] === "string" ? { returnTo: search["returnTo"] } : {}),
    ...(search["embed"] === true || search["embed"] === "true" ? { embed: true as const } : {}),
  }),
  loader: async ({ params }) => {
    const { data, error } = await supabase.rpc("obtener_catalogo_publico", {
      _slug: params.slug.trim().toLowerCase(),
    });
    if (error) {
      console.error("[Catálogo público] No se pudo preparar el SEO de la joya:", error);
      return [];
    }
    return (data ?? []) as CatalogoRow[];
  },
  head: ({ params, match, loaderData }) => {
    const rows = (loaderData ?? []) as CatalogoRow[];
    const productSlug = params.producto.trim().toLowerCase();
    const profile = rows[0];
    const product = rows.find((row) =>
      row.producto_id &&
      (row.producto_slug?.trim().toLowerCase() === productSlug ||
        row.producto_id.toLowerCase() === productSlug)
    );
    const canonical = catalogUrl(
      `/${encodeURIComponent(params.slug)}/${encodeURIComponent(params.producto)}`,
      match.context.catalogDomain,
    );
    const name = product?.nombre?.trim() || `Joya ${params.producto}`;
    const businessName = profile?.nombre_publico?.trim() || params.slug;
    const description = product?.descripcion_producto?.trim()
      || `Consulta detalles, materiales y disponibilidad de ${name} en el catálogo de ${businessName}.`;
    const image = product?.imagen_principal_url || profile?.logo_url || undefined;
    const title = `${name} | ${businessName}`;
    const metadata = [
      { name: "robots", content: product ? "index, follow, max-image-preview:large" : "noindex, follow" },
      { title },
      { name: "description", content: description.slice(0, 300) },
      { property: "og:type", content: "product" },
      { property: "og:site_name", content: businessName },
      { property: "og:title", content: title },
      { property: "og:description", content: description.slice(0, 300) },
      { property: "og:url", content: canonical },
      { name: "twitter:card", content: image ? "summary_large_image" : "summary" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description.slice(0, 300) },
      ...(image ? [
        { property: "og:image", content: image },
        { property: "og:image:alt", content: name },
        { name: "twitter:image", content: image },
      ] : []),
      ...(product?.mostrar_precio && product.precio_desde != null ? [
        { property: "product:price:amount", content: String(product.precio_desde) },
        { property: "product:price:currency", content: product.moneda || "PEN" },
      ] : []),
    ];
    return {
      meta: metadata,
      links: [{ rel: "canonical", href: canonical }],
    };
  },
  component: CatalogoProductoPublicoPage,
});

const TALLAS_AMERICANAS = ["3.0", "3.5", "4.0", "4.5", "5.0", "5.5", "6.0", "6.5", "7.0", "7.5", "8.0", "8.5", "9.0", "9.5", "10.0", "10.5", "11.0", "11.5", "12.0", "12.5", "13.0"] as const;

type CatalogoRow = {
  slug: string;
  nombre_publico: string;
  descripcion_publica: string | null;
  logo_url: string | null;
  whatsapp: string | null;
  producto_id: string | null;
  producto_slug: string | null;
  codigo: string | null;
  nombre: string | null;
  categoria: string | null;
  descripcion_producto: string | null;
  imagen_principal_url: string | null;
  galeria: unknown;
  video_url: string | null;
  aurum_render_url: string | null;
  precio_desde: number | null;
  moneda: string | null;
  destacado: boolean | null;
  metal_principal: string | null;
  peso_gramos: number | null;
  piedras: string | null;
  medidas: string | null;
  talla: string | null;
  tecnica: string | null;
  acabado: string | null;
  disponibilidad: string | null;
  condicion_envio: string | null;
  tiempo_fabricacion_dias: number | null;
  ficha_tecnica_url: string | null;
  mostrar_precio: boolean;
  mostrar_ficha_tecnica: boolean;
  opciones_compra?: Array<{ id: string; nombre: string; tipo: "seleccion" | "texto" | "medida"; opciones?: string[]; unidad?: string; obligatoria?: boolean }> | null;
};

export function CatalogoProductoPublicoPage() {
  const { slug, producto: productoSlug } = Route.useParams();
  const { returnTo, embed } = Route.useSearch();
  const { data: rows = [], isLoading, error, refetch } = useQuery({
    queryKey: ["portal-publico-productos", slug.trim().toLowerCase()],
    queryFn: async () => {
      const { data, error: rpcError } = await supabase.rpc("obtener_catalogo_publico", { _slug: slug.trim().toLowerCase() });
      if (rpcError) throw rpcError;
      return (data ?? []) as CatalogoRow[];
    },
    staleTime: 60_000,
    retry: 1,
  });

  const config = rows[0] ?? null;
  const { data: identidadVisualRows = [] } = useQuery({
    queryKey: ["catalogo-color-titulos-publico", slug.trim().toLowerCase()],
    queryFn: async () => { const { data, error } = await supabase.rpc("obtener_identidad_visual_catalogo_publico", { _slug: slug.trim().toLowerCase() }); if (error) throw error; return data ?? []; },
    staleTime: 60_000,
  });
  const colorFondoProductos = /^#[0-9a-fA-F]{6}$/.test(identidadVisualRows[0]?.color_fondo_productos ?? "") ? identidadVisualRows[0]?.color_fondo_productos ?? "#FFFFFF" : "#FFFFFF";
  // TanStack Router entrega el parámetro ya decodificado; no volver a decodificarlo.
  const productoSolicitado = productoSlug.trim().toLowerCase();
  const item = rows.find((row) =>
    row.producto_id &&
    (
      row.producto_slug?.trim().toLowerCase() === productoSolicitado ||
      row.producto_id.toLowerCase() === productoSolicitado
    )
  );
  const [solicitudAbierta, setSolicitudAbierta] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [enviada, setEnviada] = useState(false);
  const [errorSolicitud, setErrorSolicitud] = useState("");
  const [formSolicitud, setFormSolicitud] = useState({ nombre: "", telefono: "", cantidad: 1, mensaje: "" });
  const [compraAbierta, setCompraAbierta] = useState(false);
  const [opcionesSeleccionadas, setOpcionesSeleccionadas] = useState<Record<string, string>>({});
  const [tipoEnvio, setTipoEnvio] = useState<"rapido" | "fabricacion" | "consultar">("consultar");
  const [anadidoAlCarrito, setAnadidoAlCarrito] = useState(false);
  const [errorCarrito, setErrorCarrito] = useState("");
  const [vistaVisual, setVistaVisual] = useState<"fotos" | "3d">("fotos");
  const [imagenSeleccionada, setImagenSeleccionada] = useState<string | null>(null);
  const [zoomActivo, setZoomActivo] = useState(false);
  const [zoomOrigen, setZoomOrigen] = useState("50% 50%");
  const [modelo3dPublico, setModelo3dPublico] = useState<{ url: string; nombre: string } | null>(null);
  const [comprobandoModelo3d, setComprobandoModelo3d] = useState(true);
  useEffect(() => {
    let cancelled = false;
    const comprobarModelo3d = async () => {
      setComprobandoModelo3d(true);
      setModelo3dPublico(null);
      try {
        const { data, error } = await supabase.functions.invoke("catalogo-modelo-3d-publico", {
          body: { slug, producto: productoSlug },
        });
        if (cancelled) return;
        if (!error && data?.ok && typeof data.url === "string" && data.url.length > 0) {
          setModelo3dPublico({ url: data.url, nombre: typeof data.nombre === "string" ? data.nombre : "modelo.glb" });
        }
      } catch {
        if (!cancelled) setModelo3dPublico(null);
      } finally {
        if (!cancelled) setComprobandoModelo3d(false);
      }
    };
    void comprobarModelo3d();
    return () => { cancelled = true; };
  }, [slug, productoSlug]);
  const disponibilidadNormalizada = (item?.disponibilidad ?? "Consultar").trim().toLocaleLowerCase("es");
  const esNoDisponible = disponibilidadNormalizada === "no disponible";
  const esPorEncargo = disponibilidadNormalizada === "por encargo" || disponibilidadNormalizada === "a pedido";
  const esDisponible = disponibilidadNormalizada === "disponible";
  const puedeEnvioRapido = false;
  const puedeFabricacion = esPorEncargo;
  const requiereConfirmacionEntrega = !esDisponible && !esPorEncargo && !esNoDisponible;
  const diasFabricacion = item?.tiempo_fabricacion_dias != null && Number.isInteger(item.tiempo_fabricacion_dias) && item.tiempo_fabricacion_dias > 0 ? item.tiempo_fabricacion_dias : null;

  const agregarProductoAlCarrito = () => {
    if (!item?.producto_id || !config) return;
    const opciones = Array.isArray(item.opciones_compra) ? item.opciones_compra : [];
    const selecciones = Object.fromEntries(opciones.map((opcion) => [opcion.id, (opcionesSeleccionadas[opcion.id] ?? "").trim()]));
    const faltante = opciones.find((opcion) => opcion.obligatoria && !selecciones[opcion.id]);
    if (faltante) {
      setErrorCarrito("Completa la opción obligatoria: " + faltante.nombre + ".");
      return;
    }
    try {
      const key = "carrito-joyas-" + slug.trim().toLowerCase();
      const raw = window.localStorage.getItem(key);
      const guardado = raw ? JSON.parse(raw) : [];
      const actual = Array.isArray(guardado) ? guardado.filter((x) => x && typeof x.id === "string" && Number.isInteger(x.cantidad) && x.cantidad > 0) : [];
      const opcionesKey = JSON.stringify(Object.keys(selecciones).sort().map((id) => [id, selecciones[id]]));
      const existente = actual.find((x) => x.id === item.producto_id && JSON.stringify(Object.keys(x.opciones ?? {}).sort().map((id) => [id, x.opciones[id]])) === opcionesKey && (x.tipoEnvio ?? "consultar") === tipoEnvio);
      const linea = {
        id: item.producto_id,
        slug: item.producto_slug ?? productoSlug,
        codigo: item.codigo,
        nombre: item.nombre,
        precio: item.mostrar_precio && item.precio_desde != null ? item.precio_desde : null,
        moneda: item.moneda ?? "PEN",
        imagen: item.imagen_principal_url ?? undefined,
        talla: null,
        opciones: selecciones,
        opcionesNombres: Object.fromEntries(opciones.map((opcion) => [opcion.id, opcion.nombre])),
        tipoEnvio,
        plazoEntrega: tipoEnvio === "fabricacion" ? (diasFabricacion ? "Fabricación: " + diasFabricacion + " días hábiles; entrega por coordinar" : "Fabricación y entrega por confirmar") : tipoEnvio === "rapido" ? "Entrega por coordinar con el taller" : "Por confirmar",
        cantidad: 1,
      };
      const actualizado = existente
        ? actual.map((x) => x === existente ? { ...x, cantidad: x.cantidad + 1 } : x)
        : [...actual, linea];
      window.localStorage.setItem(key, JSON.stringify(actualizado));
      setErrorCarrito("");
      setAnadidoAlCarrito(true);
    } catch {
      setErrorCarrito("No pudimos guardar la pieza en este dispositivo. Inténtalo nuevamente.");
    }
  };

  if (isLoading) return <Estado titulo="Cargando ficha…" texto="Estamos preparando la información de la pieza." />;
  if (error) {
    return <main className="grid min-h-screen place-items-center bg-[#f7f4ef] px-6 text-center text-[#1f1b18]"><section className="max-w-md"><Sparkles className="mx-auto size-9 text-[#8a6b36]" /><h1 className="mt-5 font-display text-4xl">No se pudo cargar la joya</h1><p className="mt-3 text-sm leading-6 text-[#746b62]">Hubo un error de conexión al consultar el catálogo.</p><button type="button" onClick={() => void refetch()} className="mt-4 rounded-xl border border-[#8a6b36]/30 px-4 py-2 text-sm font-semibold">Reintentar</button></section></main>;
  }
  if (!config || !item?.producto_id || !item.nombre || !item.codigo) {
    return <Estado titulo="Joya no disponible" texto="La pieza no existe, no está publicada o el enlace ya no es válido." />;
  }

  const imagenes = Array.isArray(item.galeria) ? item.galeria.filter((v): v is string => typeof v === "string") : [];
  const imagenesGaleria = [...new Set([item.imagen_principal_url, ...imagenes].filter((url): url is string => typeof url === "string" && url.trim().length > 0))];
  const whatsappHref = config.whatsapp ? "https://wa.me/" + config.whatsapp.replace(/\D/g, "") : null;
  const precio = item.mostrar_precio && item.precio_desde != null
    ? new Intl.NumberFormat("es-PE", { style: "currency", currency: item.moneda || "PEN", maximumFractionDigits: 2 }).format(item.precio_desde)
    : "Precio a consultar";
  const categoriaRegreso = separarCategoriaProducto(item.categoria).principal;
  const destinoCatalogoBase = returnTo?.startsWith(`/${slug}/categoria/`)
    ? returnTo
    : categoriaRegreso
      ? `/${slug}/categoria/${normalizarSlugCategoria(categoriaRegreso)}`
      : `/${slug}`;
  const destinoCatalogo = embed
    ? destinoCatalogoBase + (destinoCatalogoBase.includes("?") ? "&" : "?") + "embed=true"
    : destinoCatalogoBase;

  return (
    <main data-catalogo-producto className="catalogo-tipografia-premium min-h-screen bg-[#f7f4ef] text-[#1f1b18]">
      <header className="border-b border-[#1f1b1815] bg-[#f7f4ef]/95 px-5 py-3 backdrop-blur sm:px-8 sm:py-4">
        <div className="mx-auto flex max-w-[1720px] items-center justify-between gap-4 lg:px-2 2xl:px-4">
          <Link to={destinoCatalogo} className="inline-flex items-center gap-2 text-xs font-semibold"><ArrowLeft className="size-4" /> Volver al catálogo</Link>
          <button type="button" onClick={() => void navigator.share?.({ title: item.nombre || "", url: window.location.href })} className="inline-flex items-center gap-2 rounded-full border border-[#1f1b1820] px-3 py-2 text-xs font-semibold"><Share2 className="size-3.5" /> Compartir</button>
        </div>
      </header>

      <section className="mx-auto grid w-full max-w-[1720px] gap-4 px-4 py-3 sm:px-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(360px,.85fr)] lg:gap-6 lg:px-8 lg:py-4 2xl:gap-10 2xl:px-12 2xl:py-8 [@media(min-width:1024px)_and_(max-height:850px)]:gap-4 [@media(min-width:1024px)_and_(max-height:850px)]:py-2">
        <div className="min-w-0">
          {modelo3dPublico ? (
            <div className="mb-3 flex w-fit items-center gap-1 rounded-full border border-[#1f1b1818] bg-white p-1 shadow-sm" role="group" aria-label="Modo de visualización">
              <button type="button" onClick={() => setVistaVisual("fotos")} aria-pressed={vistaVisual === "fotos"} className={"inline-flex min-h-9 items-center gap-2 rounded-full px-4 text-xs font-semibold transition " + (vistaVisual === "fotos" ? "bg-[#f4ecdc] text-[#76551f] shadow-sm" : "text-[#746b62] hover:bg-[#f7f4ef]")}>
                <Image className="size-4" /> Fotografías
              </button>
              <button type="button" onClick={() => setVistaVisual("3d")} aria-pressed={vistaVisual === "3d"} className={"inline-flex min-h-9 items-center gap-2 rounded-full px-4 text-xs font-semibold transition " + (vistaVisual === "3d" ? "bg-[#f4ecdc] text-[#76551f] shadow-sm" : "text-[#746b62] hover:bg-[#f7f4ef]")}>
                <Box className="size-4" /> Ver en 3D
              </button>
            </div>
          ) : null}
          <div role="tabpanel" aria-label={vistaVisual === "fotos" ? "Fotografías del producto" : "Configurador 3D"} className="min-w-0">
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start">
              {imagenesGaleria.length ? <div className="order-2 flex max-w-full gap-2 overflow-x-auto pb-1 sm:order-1 sm:w-[88px] sm:shrink-0 sm:flex-col sm:overflow-x-visible sm:overflow-y-auto sm:max-h-[68vh] sm:pr-1">{imagenesGaleria.slice(0, 8).map((url, index) => <button type="button" key={url + index} onClick={() => { setImagenSeleccionada(url); if (vistaVisual === "3d") setVistaVisual("fotos"); }} aria-label={index === 0 ? "Ver fotografía principal" : `Ver fotografía ${index + 1}`} aria-pressed={(imagenSeleccionada || item.imagen_principal_url) === url && vistaVisual === "fotos"} className={"w-[80px] shrink-0 overflow-hidden rounded-xl border bg-white transition sm:w-full " + ((imagenSeleccionada || item.imagen_principal_url) === url && vistaVisual === "fotos" ? "border-[#8a6b36] ring-2 ring-[#8a6b36]/20" : "border-transparent hover:border-[#d6c6a1]")}><CatalogoStorageImage draggable={false} onContextMenu={(event) => event.preventDefault()} onDragStart={(event) => event.preventDefault()} src={url} alt={item.nombre + (index === 0 ? " fotografía principal" : " " + (index + 1))} width={96} height={96} quality={70} loading="lazy" decoding="async" fetchPriority="low" className="aspect-square w-full object-contain" style={{ backgroundColor: colorFondoProductos }} onError={(event) => { event.currentTarget.style.display = "none"; }} /></button>)}</div> : null}
              {vistaVisual === "fotos" ? <div
                className={"group relative order-1 aspect-square w-full min-w-0 flex-1 overflow-hidden rounded-[24px] shadow-[0_20px_55px_-42px_rgba(31,27,24,.45)] ring-1 ring-[#1f1b1815] sm:order-2 sm:w-auto [@media(min-width:1024px)]:max-w-[82vh] " + (zoomActivo ? "cursor-zoom-in" : "cursor-default")}
                style={{ backgroundColor: colorFondoProductos }}
                onMouseEnter={() => setZoomActivo(true)}
                onMouseMove={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  const x = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
                  const y = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
                  setZoomOrigen(x + "% " + y + "%");
                }}
                onMouseLeave={() => { setZoomActivo(false); setZoomOrigen("50% 50%"); }}
              >
                {(imagenSeleccionada || item.imagen_principal_url) ? <CatalogoStorageImage draggable={false} onContextMenu={(event) => event.preventDefault()} onDragStart={(event) => event.preventDefault()} src={imagenSeleccionada || item.imagen_principal_url || ""} alt={item.nombre} width={1200} height={1200} quality={82} responsive sizes="(max-width: 640px) 100vw, (max-width: 1024px) 80vw, 60vw" loading="eager" fetchPriority="high" decoding="async" className={"size-full object-contain p-0 transition-transform duration-150 ease-out " + (zoomActivo ? "scale-[1.8]" : "scale-100")} style={{ transformOrigin: zoomOrigen, backgroundColor: colorFondoProductos }} onError={(event) => { event.currentTarget.style.display = "none"; }} /> : <div className="grid size-full place-items-center"><Box className="size-14 text-[#8a6b36]" /></div>}
                <div className={"pointer-events-none absolute right-4 top-4 flex items-center gap-2 rounded-full border border-white/70 bg-[#201b16]/75 px-3 py-2 text-white shadow-lg backdrop-blur-md transition-all duration-200 " + (zoomActivo ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0")}>
                  <ZoomIn className="size-4" />
                  <span className="text-[10px] font-semibold tracking-wide">Ampliar detalle</span>
                </div>
              </div> : modelo3dPublico ? <div className="relative order-1 aspect-square w-full min-w-0 flex-1 overflow-hidden rounded-[24px] bg-white shadow-[0_20px_55px_-42px_rgba(31,27,24,.45)] ring-1 ring-[#1f1b1815] sm:order-2 sm:w-auto [@media(min-width:1024px)]:max-w-[82vh]"><ClientOnly fallback={<div className="grid size-full place-items-center text-sm text-[#746b62]">Preparando visor 3D…</div>}><Suspense fallback={<div className="grid size-full place-items-center text-sm text-[#746b62]">Preparando visor 3D…</div>}><PublicJewelConfigurator slug={slug} producto={productoSlug} sharedModelUrl={modelo3dPublico.url} sharedModelName={modelo3dPublico.nombre} embedded /></Suspense></ClientOnly></div> : null}
            </div>
          </div>
        </div>

        <div className="self-start [@media(min-width:1024px)_and_(max-height:850px)]:-mt-1">
          <p className="text-[9px] font-bold uppercase tracking-[.2em] text-[#8a6b36]">{item.codigo} · {item.categoria}</p>
          <h1 className="mt-1 font-display text-4xl tracking-tight">{item.nombre}</h1>
          <p className="mt-3 text-justify text-sm leading-6 text-[#625b54] [@media(min-width:1024px)_and_(max-height:850px)]:mt-2 [@media(min-width:1024px)_and_(max-height:850px)]:leading-5">{item.descripcion_producto || "Consulta al taller para conocer los detalles de esta pieza."}</p>
          <div className="mt-3 flex items-end gap-3 [@media(min-width:1024px)_and_(max-height:850px)]:mt-2"><p className="text-2xl font-semibold tracking-tight">{precio}</p><span className="mb-1 text-[9px] font-bold uppercase tracking-[.18em] text-[#8a6b36]">Pieza de colección</span></div>

          {item.mostrar_ficha_tecnica ? (
            <div className="mt-5 grid grid-cols-2 gap-2.5 rounded-2xl border border-[#1f1b1820] bg-white/70 p-3.5 text-xs">
              {[
                ["Metal", item.metal_principal],
                ["Peso", item.peso_gramos ? item.peso_gramos + " g" : null],
                ["Piedras", item.piedras],
                ["Medidas", item.medidas],
                ["Talla", item.talla],
                ["Técnica", item.tecnica],
                ["Acabado", item.acabado],
                ["Disponibilidad", item.disponibilidad],
                ["Envío", item.condicion_envio === "Incluido" ? "Envío incluido" : item.condicion_envio === "No incluido" ? "Envío no incluido" : null],
                ["Fabricación", item.disponibilidad?.trim().toLocaleLowerCase("es") !== "disponible" && item.tiempo_fabricacion_dias ? item.tiempo_fabricacion_dias + " días" : null],
              ].filter((entry): entry is [string, string] => Boolean(entry[1])).map(([label, value]) => (
                <div key={label}><p className="text-[9px] font-bold uppercase tracking-wider text-[#8a6b36]">{label}</p><p className="mt-1">{value}</p></div>
              ))}
            </div>
          ) : null}

          <div className="mt-6 rounded-[24px] border border-[#1f1b1818] bg-white/75 p-3 shadow-[0_20px_60px_-45px_rgba(31,27,24,.45)] backdrop-blur [@media(min-width:1024px)_and_(max-height:850px)]:mt-4 [@media(min-width:1024px)_and_(max-height:850px)]:p-2.5">
            <button type="button" disabled={esNoDisponible} onClick={() => { setCompraAbierta(true); setAnadidoAlCarrito(false); setErrorCarrito(""); setTipoEnvio(esDisponible ? "rapido" : esPorEncargo ? "fabricacion" : "consultar"); }} className="group flex w-full items-center justify-between gap-4 rounded-[18px] border border-[#d8b35e] bg-gradient-to-r from-[#fbf5e8] to-[#f4e6c8] px-5 py-3.5 text-left text-[#3b3328] shadow-[0_8px_24px_-18px_rgba(138,107,54,.5)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-18px_rgba(138,107,54,.35)] disabled:cursor-not-allowed disabled:opacity-50 [@media(min-width:1024px)_and_(max-height:850px)]:py-2.5">
              <span className="flex items-center gap-3"><ShoppingBag className="size-5 shrink-0 text-[#a77a24]" /><span><span className="block text-[9px] font-bold uppercase tracking-[.2em] text-[#8a6b36]">Tu selección</span><span className="mt-1 block text-sm font-semibold">{esNoDisponible ? "No disponible" : "Añadir al carrito"}</span><span className="mt-0.5 block text-[11px] font-normal text-[#746b62]">Incluir esta joya en tu pedido</span></span></span>
              <ExternalLink className="size-4 shrink-0 text-[#a77a24]" />
            </button>
            <button type="button" onClick={() => { setSolicitudAbierta(true); setErrorSolicitud(""); }} className="mt-2 flex w-full items-center justify-between gap-4 rounded-[18px] border border-[#1f1b1820] bg-white px-5 py-3.5 text-left transition duration-300 hover:border-[#b89a62] hover:bg-[#fffdfa] [@media(min-width:1024px)_and_(max-height:850px)]:py-2.5">
              <span className="flex items-center gap-3"><FileText className="size-5 shrink-0 text-[#a47a35]" /><span><span className="block text-sm font-semibold">Cotización personalizada</span><span className="mt-0.5 block text-[11px] font-normal text-[#746b62]">Solicita una propuesta a medida para esta joya</span></span></span>
              <ExternalLink className="size-4 shrink-0 text-[#8a6b36]" />
            </button>
            {whatsappHref ? <a href={whatsappHref} onClick={(event) => { event.preventDefault(); const enlaceProducto = window.location.origin + window.location.pathname; const mensaje = "Hola, me interesa esta joya de " + config.nombre_publico + ":\n\n" + item.nombre + "\nCódigo: " + item.codigo + (item.mostrar_precio && item.precio_desde != null ? "\nPrecio publicado: " + precio + "\n\n¿Podrían confirmarme si sigue disponible y cómo puedo realizar la compra?" : "\n\n¿Podrían indicarme su precio y disponibilidad?") + "\n\nVer joya: " + enlaceProducto; window.open(whatsappHref + "?text=" + encodeURIComponent(mensaje), "_blank", "noopener,noreferrer"); }} target="_blank" rel="noreferrer" className="mt-2 flex w-full items-center justify-between gap-4 rounded-[18px] border border-[#b9dfc4] bg-[#f0f8f1] px-5 py-3.5 text-left text-[#174b2a] transition duration-300 hover:border-[#80bd91] hover:bg-[#e8f5eb] [@media(min-width:1024px)_and_(max-height:850px)]:py-2.5">
              <span className="flex items-center gap-3"><MessageCircle className="size-5 shrink-0 text-[#159447]" /><span><span className="block text-sm font-semibold">Consultar por WhatsApp</span><span className="mt-0.5 block text-[11px] font-normal text-[#356447]">Habla con nuestro equipo sobre esta joya</span></span></span>
              <ExternalLink className="size-4 shrink-0 text-[#159447]" />
            </a> : null}
            <div className="mt-3 flex flex-wrap gap-2 px-1 pb-1 pt-1">
              {item.aurum_render_url ? <a href={item.aurum_render_url} target="_blank" rel="noreferrer" className="rounded-full border border-[#1f1b1820] px-3 py-2 text-[10px] font-semibold">AURUM Render</a> : null}
              {item.video_url ? <div className="mt-4 w-full rounded-2xl border border-[#1f1b1818] bg-white/80 p-3"><p className="mb-2 text-[9px] font-bold uppercase tracking-[.2em] text-[#8a6b36]">Video de la pieza</p><video controls playsInline preload="metadata" className="max-h-[520px] w-full rounded-xl bg-[#171717] object-contain"><source src={item.video_url} />Tu navegador no puede reproducir este video. Prueba con MP4 H.264 o WebM.</video></div> : null}
              {item.mostrar_ficha_tecnica && item.ficha_tecnica_url ? <a href={item.ficha_tecnica_url} target="_blank" rel="noreferrer" className="rounded-full border border-[#1f1b1820] px-3 py-2 text-[10px] font-semibold">Ficha técnica</a> : null}
            </div>
          </div>
          {solicitudAbierta ? (
            <div className="fixed inset-0 z-50 grid place-items-center bg-[#1f1b18]/55 p-5 backdrop-blur-sm">
              <div className="w-full max-w-lg rounded-[28px] bg-[#f7f4ef] p-6 shadow-2xl">
                <div className="flex items-start justify-between gap-4"><div><p className="text-[9px] font-bold uppercase tracking-[.2em] text-[#8a6b36]">Cotización personalizada</p><h2 className="mt-1 font-display text-3xl">Cuéntanos cómo quieres tu joya</h2><p className="mt-2 text-xs text-[#746b62]">{item.codigo} · {item.nombre}</p></div><button type="button" onClick={() => setSolicitudAbierta(false)} className="rounded-full border border-[#1f1b1820] px-3 py-2 text-xs">Cerrar</button></div>
                {enviada ? <div className="mt-6 rounded-2xl border border-[#8a6b36]/20 bg-white p-5"><p className="font-semibold">Solicitud enviada</p><p className="mt-2 text-sm leading-6 text-[#625b54]">El taller recibió tus datos y la pieza consultada.</p></div> : (
                  <form onSubmit={async (event) => {
                    event.preventDefault(); setEnviando(true); setErrorSolicitud("");
                    try {
                      const { error: rpcError } = await supabase.rpc("registrar_solicitud_catalogo", { _catalogo_slug: slug, _producto_slug: productoSlug, _nombre: formSolicitud.nombre, _telefono: formSolicitud.telefono || null, _email: null, _cantidad: formSolicitud.cantidad, _mensaje: formSolicitud.mensaje || null });
                      if (rpcError) throw rpcError;
                      setEnviada(true);
                    } catch (error) { setErrorSolicitud(error instanceof Error ? error.message : "No se pudo enviar la solicitud."); }
                    finally { setEnviando(false); }
                  }} className="mt-6 grid gap-3">
                    <input required value={formSolicitud.nombre} onChange={(e) => setFormSolicitud({ ...formSolicitud, nombre: e.target.value })} placeholder="Nombre" className="h-11 rounded-xl border border-[#1f1b1820] bg-white px-3 text-sm outline-none focus:border-[#8a6b36]" />
                    <input value={formSolicitud.telefono} onChange={(e) => setFormSolicitud({ ...formSolicitud, telefono: e.target.value })} placeholder="WhatsApp / teléfono" inputMode="tel" className="h-11 rounded-xl border border-[#1f1b1820] bg-white px-3 text-sm" />
                    <div className="grid gap-3 sm:grid-cols-[100px_1fr]"><input type="number" min="1" value={formSolicitud.cantidad} onChange={(e) => setFormSolicitud({ ...formSolicitud, cantidad: Number(e.target.value) || 1 })} className="h-11 rounded-xl border border-[#1f1b1820] bg-white px-3 text-sm" /><textarea value={formSolicitud.mensaje} onChange={(e) => setFormSolicitud({ ...formSolicitud, mensaje: e.target.value })} placeholder="Cuéntanos qué necesitas: talla, acabado, piedra, grabado o alguna personalización..." rows={3} className="rounded-xl border border-[#1f1b1820] bg-white px-3 py-2 text-sm" /></div>
                    {errorSolicitud ? <p className="text-xs text-red-600">{errorSolicitud}</p> : null}
                    <button disabled={enviando} className="mt-2 rounded-xl bg-[#1f1b18] px-4 py-3 text-xs font-semibold text-white disabled:opacity-50">{enviando ? "Enviando…" : "Enviar solicitud"}</button>
                  </form>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {compraAbierta ? (
        <div className="fixed inset-0 z-[60] flex justify-end bg-[#1f1b18]/50 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Añadir pieza al carrito">
          <section className="flex h-full w-full max-w-md flex-col overflow-y-auto bg-white text-[#1f1b18] shadow-2xl">
            <header className="sticky top-0 z-10 flex items-center justify-between border-b border-[#1f1b1815] bg-white px-5 py-4"><h2 className="font-display text-2xl">Añadir al carrito</h2><button type="button" onClick={() => setCompraAbierta(false)} aria-label="Cerrar" className="rounded-full p-2 hover:bg-[#f7f4ef]"><X className="size-5" /></button></header>
            {anadidoAlCarrito ? (
              <div className="grid flex-1 content-center justify-items-center px-6 py-12 text-center"><span className="grid size-14 place-items-center rounded-full bg-[#edf4e9] text-[#3d7042]"><CheckCircle2 className="size-7" /></span><h3 className="mt-5 font-display text-3xl">Pieza añadida</h3><p className="mt-2 max-w-xs text-sm leading-6 text-[#746b62]">{item.nombre} está guardada en tu carrito de este taller.</p><Link to={destinoCatalogo} className="mt-6 w-full bg-[#242321] px-5 py-4 text-center text-xs font-bold uppercase tracking-[.12em] text-white">Volver al catálogo</Link><button type="button" onClick={() => setCompraAbierta(false)} className="mt-4 text-sm underline underline-offset-4">Seguir viendo la pieza</button></div>
            ) : (
              <>
                <div className="px-5 pt-5"><div className="flex h-48 items-center justify-center overflow-hidden rounded-sm bg-[#f7f7f7]">{item.imagen_principal_url ? <img draggable={false} onContextMenu={(event) => event.preventDefault()} onDragStart={(event) => event.preventDefault()} src={item.imagen_principal_url} alt={item.nombre} width={640} height={384} className="h-full w-full object-contain" onError={(event) => { event.currentTarget.style.display = "none"; }} /> : <Box className="size-10 text-[#8a6b36]" />}</div>{imagenes.length > 1 ? <div className="mt-3 flex justify-center gap-2">{imagenes.slice(0, 6).map((url, i) => <span key={url + i} className={"size-1.5 rounded-full " + (i === 0 ? "bg-[#242321]" : "bg-[#c9c6c2]")} />)}</div> : null}<h3 className="mt-5 font-display text-xl leading-snug">{item.nombre}</h3><p className="mt-2 text-lg font-semibold">{precio}</p><div className="my-5 border-t border-[#dedbd7]" /></div>
                <div className="px-5 pb-5">
                  {Array.isArray(item.opciones_compra) ? item.opciones_compra.map((opcion) => <div key={opcion.id} className="mb-4"><label htmlFor={"opcion-"+opcion.id} className="mb-2 block text-sm text-[#625b54]">{opcion.nombre}{opcion.obligatoria ? " · Obligatoria" : " · Opcional"}</label>{opcion.tipo === "seleccion" ? <select id={"opcion-"+opcion.id} value={opcionesSeleccionadas[opcion.id] ?? ""} onChange={(e) => setOpcionesSeleccionadas(actual => ({...actual,[opcion.id]:e.target.value}))} className="h-11 w-full border border-[#d6d3cf] bg-white px-4 text-sm outline-none focus:border-[#8a6b36]"><option value="">Seleccionar</option>{(opcion.opciones ?? []).map((valor) => <option key={valor} value={valor}>{valor}</option>)}</select> : <input id={"opcion-"+opcion.id} type={opcion.tipo === "medida" ? "number" : "text"} min={opcion.tipo === "medida" ? "0" : undefined} step={opcion.tipo === "medida" ? "any" : undefined} value={opcionesSeleccionadas[opcion.id] ?? ""} onChange={(e) => setOpcionesSeleccionadas(actual => ({...actual,[opcion.id]:e.target.value}))} placeholder={opcion.tipo === "medida" ? "Indica la medida" : "Escribe tu preferencia"} className="h-11 w-full border border-[#d6d3cf] bg-white px-4 text-sm outline-none focus:border-[#8a6b36]" />}{opcion.tipo === "medida" && opcion.unidad ? <p className="mt-1 text-xs text-[#746b62]">Unidad: {opcion.unidad}</p> : null}</div>) : null}
                  <div className="mt-5"><p className="mb-3 text-sm font-medium">Tipo de preparación y entrega</p><div className="space-y-2">{puedeEnvioRapido ? <button type="button" onClick={() => setTipoEnvio("rapido")} className={"w-full border p-3 text-left " + (tipoEnvio === "rapido" ? "border-[#8a6b36] bg-[#f7f4ef]" : "border-[#e2dfdb]")}><span className="flex items-center justify-between text-sm font-semibold">Envío rápido</span><span className="mt-1 block text-xs text-[#746b62]">Entrega y transporte por coordinar con el taller.</span></button> : null}{puedeFabricacion ? <button type="button" onClick={() => setTipoEnvio("fabricacion")} className={"w-full border p-3 text-left " + (tipoEnvio === "fabricacion" ? "border-[#8a6b36] bg-[#f7f4ef]" : "border-[#e2dfdb]")}><span className="flex items-center justify-between text-sm font-semibold">Hecho a pedido <span className="text-xs text-[#746b62]">{diasFabricacion ? diasFabricacion + " días hábiles" : "Plazo por confirmar"}</span></span><span className="mt-1 block text-xs text-[#746b62]">Tiempo de fabricación configurado por el taller; transporte por coordinar.</span></button> : null}{esDisponible ? <p className="rounded-lg bg-[#f7f3ea] p-3 text-xs leading-5 text-[#746b62]">Esta pieza figura disponible. El taller confirmará la preparación y la fecha de entrega.</p> : null}{esPorEncargo ? <p className="text-xs text-[#746b62]">Esta pieza se prepara a pedido; el plazo es orientativo y lo confirmará el taller.</p> : null}{requiereConfirmacionEntrega ? <p className="rounded-lg bg-[#f7f3ea] p-3 text-xs leading-5 text-[#746b62]">El taller debe confirmar la disponibilidad y la modalidad de entrega antes de indicar una fecha.</p> : null}{esNoDisponible ? <p className="text-xs text-[#746b62]">El taller ha marcado esta pieza como no disponible.</p> : null}</div></div>
                  <div className="mt-4 space-y-4 border-y border-[#dedbd7] py-4 text-sm"><div className="flex items-start gap-3"><Truck className="mt-0.5 size-5 shrink-0 text-[#746b62]" /><p className="text-xs leading-5 text-[#746b62]">{tipoEnvio === "fabricacion" ? (diasFabricacion ? "Tiempo de fabricación estimado: " + diasFabricacion + " días hábiles. El transporte y la fecha final de entrega se coordinan con el taller." : "El taller confirmará el tiempo de fabricación, el transporte y la fecha de entrega.") : tipoEnvio === "rapido" ? "La pieza figura disponible. El taller coordinará la preparación, el transporte y la fecha de entrega." : "La disponibilidad, modalidad y fecha de entrega quedan pendientes de confirmación del taller."}</p></div><div className="flex items-start gap-3"><Ruler className="mt-0.5 size-5 shrink-0 text-[#746b62]" /><p>{"Las opciones seleccionadas y la modalidad de preparación se guardarán en tu carrito."}</p></div></div>
                  {errorCarrito ? <p className="mt-3 text-xs text-red-600">{errorCarrito}</p> : null}<button type="button" onClick={agregarProductoAlCarrito} className="mt-5 w-full rounded-xl border border-[#d8c49b] bg-[#f7f3ea] px-5 py-4 text-xs font-bold uppercase tracking-[.12em] text-[#3b3328] transition hover:bg-[#efe6d5]">Añadir al carrito</button><p className="mt-3 text-center text-xs leading-5 text-[#746b62]">El carrito no realiza cobros. El taller confirmará precio final, disponibilidad y entrega.</p>
                </div>
              </>
            )}
          </section>
        </div>
      ) : null}

      <footer className="mx-auto max-w-6xl px-5 py-10 sm:px-8"><div className="border-t border-[#1f1b1815] pt-6 text-xs text-[#746b62]">© {config.nombre_publico} · Catálogo digital</div>{!embed ? <CatalogoPoweredBy /> : null}</footer>
    </main>
  );
}

function Estado({ titulo, texto }: { titulo: string; texto: string }) {
  return <main className="grid min-h-screen place-items-center bg-[#f7f4ef] px-6 text-center text-[#1f1b18]"><section className="max-w-md"><Sparkles className="mx-auto size-9 text-[#8a6b36]" /><h1 className="mt-5 font-display text-4xl">{titulo}</h1><p className="mt-3 text-sm leading-6 text-[#746b62]">{texto}</p></section></main>;
}
