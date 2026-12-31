import { catalogUrl } from "@/lib/catalogo-dominios";
import { CatalogoStorageImage } from "@/components/catalogo/CatalogoStorageImage";
import { CatalogoPoweredBy } from "@/components/catalogo/CatalogoPoweredBy";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpDown, Box, Filter, Menu, Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabasePublic as supabase } from "@/integrations/supabase/client";
import { normalizarSlugCategoria, separarCategoriaProducto } from "@/lib/catalogo-categoria-slug";

function colorTextoContraste(hex: string): string {
  const limpio = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.slice(1) : "F3F5F7";
  const canales = [0, 2, 4].map((indice) => parseInt(limpio.slice(indice, indice + 2), 16) / 255);
  const luminancia = canales.map((canal) => canal <= 0.04045 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4)
    .reduce((total, canal, indice) => total + canal * ([0.2126, 0.7152, 0.0722][indice] ?? 0), 0);
  return luminancia > 0.179 ? "#29231d" : "#F7F4EE";
}

type Row = {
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
  precio_desde: number | null;
  moneda: string | null;
  mostrar_precio: boolean;
  destacado: boolean | null;
  created_at?: string | null;
};

export const Route = createFileRoute("/$slug/categoria/$categoria")({
  validateSearch: (search: Record<string, unknown>) => ({
    ...(search["embed"] === true || search["embed"] === "true" ? { embed: true as const } : {}),
  }),
  loader: async ({ params }) => {
    const { data, error } = await supabase.rpc("obtener_catalogo_publico", {
      _slug: params.slug.trim().toLowerCase(),
    });
    if (error) {
      console.error("[Catálogo público] No se pudo preparar el SEO de la categoría:", error);
      return [];
    }
    return (data ?? []) as Row[];
  },
  head: ({ params, match, loaderData }) => {
    const rows = (loaderData ?? []) as Row[];
    const slugCategoria = normalizarSlugCategoria(params.categoria);
    const todas = slugCategoria === "todas-las-joyas";
    const profile = rows[0];
    const productos = rows.filter((row) => row.producto_id && (
      todas || normalizarSlugCategoria(separarCategoriaProducto(row.categoria).principal) === slugCategoria
    ));
    const nombreCategoria = todas ? "Todas las joyas" :
      (productos[0]?.categoria ? separarCategoriaProducto(productos[0].categoria).principal : params.categoria.replace(/-/g, " "));
    const businessName = profile?.nombre_publico?.trim() || params.slug;
    const title = `${nombreCategoria} | ${businessName}`;
    const description = (productos.find((row) => row.descripcion_producto?.trim())?.descripcion_producto?.trim()
      || profile?.descripcion_publica?.trim()
      || `Explora ${nombreCategoria.toLocaleLowerCase("es")} y descubre las joyas de ${businessName}.`).slice(0, 300);
    const image = productos.find((row) => row.imagen_principal_url)?.imagen_principal_url || profile?.logo_url || undefined;
    const canonical = catalogUrl(
      `/${encodeURIComponent(params.slug)}/categoria/${encodeURIComponent(params.categoria)}`,
      match.context.catalogDomain,
    );
    return {
      links: [{ rel: "canonical", href: canonical }],
      meta: [
        { title },
        { name: "description", content: description },
        { name: "robots", content: productos.length || todas ? "index, follow, max-image-preview:large" : "noindex, follow" },
        { property: "og:type", content: "website" },
        { property: "og:site_name", content: businessName },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: canonical },
        { name: "twitter:card", content: image ? "summary_large_image" : "summary" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        ...(image ? [
          { property: "og:image", content: image },
          { property: "og:image:alt", content: nombreCategoria },
          { name: "twitter:image", content: image },
        ] : []),
      ],
    };
  },
  component: CategoriaPublicaPage,
});

function CategoriaPublicaPage() {
  const { slug, categoria } = Route.useParams();
  const { embed } = Route.useSearch();
  const catalogoSlug = slug.trim().toLowerCase();
  const categoriaSlug = normalizarSlugCategoria(categoria);
  const mostrarTodasLasJoyas = categoriaSlug === "todas-las-joyas";
  const [busqueda, setBusqueda] = useState("");
  const [subcategoriaActiva, setSubcategoriaActiva] = useState("Todas");
  useEffect(() => { setSubcategoriaActiva("Todas"); }, [categoriaSlug]);
  const [orden, setOrden] = useState("recientes");
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const { data: rows = [], isLoading, error } = useQuery({
    queryKey: ["portal-publico-productos", catalogoSlug],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("obtener_catalogo_publico", { _slug: catalogoSlug });
      if (error) throw error;
      return (data ?? []) as Row[];
    },
    staleTime: 60_000,
  });

  const { data: colorTitulosRows = [] } = useQuery({
    queryKey: ["catalogo-color-titulos-publico", catalogoSlug],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("obtener_identidad_visual_catalogo_publico", { _slug: catalogoSlug });
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
  });
  const identidadVisual = colorTitulosRows[0];
  const colorFondoProductos = /^#[0-9a-fA-F]{6}$/.test(identidadVisual?.color_fondo_productos ?? "") ? identidadVisual?.color_fondo_productos ?? "#FFFFFF" : "#FFFFFF";
  const colorFondo = /^#[0-9a-fA-F]{6}$/.test(identidadVisual?.color_fondo ?? "") ? identidadVisual?.color_fondo ?? "#F3F5F7" : "#F3F5F7";
  const colorCategorias = /^#[0-9a-fA-F]{6}$/.test(identidadVisual?.color_categorias ?? identidadVisual?.color_acento ?? "") ? identidadVisual?.color_categorias ?? identidadVisual?.color_acento ?? "#668A9C" : "#668A9C";
  const colorTexto = colorTextoContraste(colorFondo);
  const colorTextoSecundario = colorTexto === "#F7F4EE" ? "#C2C7C9" : "#746b62";
  const colorControlActivo = colorTexto === "#F7F4EE" ? "#E5EFE9" : "#234a38";
  const colorTextoControlActivo = colorTexto === "#F7F4EE" ? "#173c2d" : "#FFFFFF";
  const config = rows[0];
  const categorias = Array.from(new Map(rows.flatMap((row) => {
    const principal = separarCategoriaProducto(row.categoria).principal;
    return principal ? [[normalizarSlugCategoria(principal), principal] as const] : [];
  })).values());
  const categoriaActual = mostrarTodasLasJoyas ? "Todas las joyas" : categorias.find((item) => normalizarSlugCategoria(item) === categoriaSlug);
  const subcategorias = useMemo(() => {
    const nombres = new Map<string, string>();
    rows.forEach((row) => {
      const partes = separarCategoriaProducto(row.categoria);
      if (mostrarTodasLasJoyas || normalizarSlugCategoria(partes.principal) !== categoriaSlug || !partes.subcategoria) return;
      const clave = normalizarSlugCategoria(partes.subcategoria);
      if (!nombres.has(clave)) nombres.set(clave, partes.subcategoria);
    });
    return Array.from(nombres.values()).sort((a, b) => a.localeCompare(b, "es"));
  }, [rows, categoriaSlug, mostrarTodasLasJoyas]);
  const productos = useMemo(() => {
    const unique = new Map<string, Row>();
    rows.filter((row) => {
      if (!row.producto_id) return false;
      if (mostrarTodasLasJoyas) return true;
      if (!row.categoria) return false;
      const partes = separarCategoriaProducto(row.categoria);
      return normalizarSlugCategoria(partes.principal) === categoriaSlug
        && (subcategoriaActiva === "Todas" || normalizarSlugCategoria(partes.subcategoria) === normalizarSlugCategoria(subcategoriaActiva));
    }).forEach((row) => { if (row.producto_id && !unique.has(row.producto_id)) unique.set(row.producto_id, row); });
    const query = busqueda.trim().toLowerCase();
    const result = Array.from(unique.values()).filter((item) => !query || [item.nombre, item.codigo, item.descripcion_producto].join(" ").toLowerCase().includes(query));
    if (orden === "precio-menor") result.sort((a, b) => (a.precio_desde ?? Number.MAX_SAFE_INTEGER) - (b.precio_desde ?? Number.MAX_SAFE_INTEGER));
    if (orden === "precio-mayor") result.sort((a, b) => (b.precio_desde ?? -1) - (a.precio_desde ?? -1));
    if (orden === "nombre") result.sort((a, b) => (a.nombre ?? "").localeCompare(b.nombre ?? "", "es"));
    return result;
  }, [rows, categoriaSlug, mostrarTodasLasJoyas, subcategoriaActiva, busqueda, orden]);

  if (isLoading) return <Estado texto="Estamos preparando las joyas de esta categoría." />;
  if (error || !config || (!categoriaActual && !mostrarTodasLasJoyas)) return <Estado texto="Esta categoría no está disponible o todavía no tiene productos publicados." />;

  const formatPrice = (row: Row) => row.mostrar_precio && row.precio_desde != null
    ? new Intl.NumberFormat("es-PE", { style: "currency", currency: row.moneda ?? "PEN", maximumFractionDigits: 0 }).format(row.precio_desde)
    : "Precio a consultar";

  return (
    <main className="min-h-screen" style={{ backgroundColor: colorFondo, color: colorTexto }}>
      {!embed ? <header className="sticky top-0 z-[100] border-b border-[#1f1b1815] bg-white/95 px-3 py-2.5 shadow-[0_3px_14px_rgba(30,25,18,.04)] backdrop-blur sm:px-8 sm:py-3">
        <div className="relative mx-auto grid max-w-[1440px] grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <button type="button" onClick={() => setMenuAbierto((open) => !open)} aria-label={menuAbierto ? "Cerrar menú" : "Abrir menú"} aria-expanded={menuAbierto} className="grid size-9 shrink-0 place-items-center rounded-full text-[#234a38] transition-colors hover:bg-[#8a6b36]/10 lg:hidden">
              {menuAbierto ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
            <Link to="/$slug" params={{ slug: catalogoSlug }} search={embed ? { embed: true } : {}} aria-label={"Inicio de " + config.nombre_publico} className="flex min-w-0 items-center gap-2.5">
              {config.logo_url && !logoError ? <CatalogoStorageImage src={config.logo_url} alt="" width={128} height={72} fit="contain" sizes="64px" onError={() => setLogoError(true)} className="h-8 max-w-[54px] object-contain sm:h-9 sm:max-w-[64px]" /> : null}
              <span className="max-w-[190px] truncate text-sm font-normal text-[#234a38] sm:text-base" style={{ fontFamily: '"Cormorant Garamond", Georgia, serif', fontWeight: 400, letterSpacing: "0", textTransform: "none" }}>{config.nombre_publico.toLocaleLowerCase("es-PE").replace(/(^|[\s&-])(\p{L})/gu, (_match, boundary, letter) => boundary + letter.toLocaleUpperCase("es-PE"))}</span>
            </Link>
          </div>
          <div className="justify-self-center whitespace-nowrap text-[9px] font-semibold uppercase tracking-[.22em] text-[#8a6b36] sm:text-[10px] sm:tracking-[.28em]">Showroom · Joyería</div>
          <nav className="hidden items-center justify-self-end gap-5 text-[11px] font-semibold text-[#625b54] sm:flex" aria-label="Navegación del catálogo">
            <Link to="/$slug" params={{ slug: catalogoSlug }} className="transition-colors hover:text-[#174633]">Inicio</Link>
            <a href="#categoria-busqueda" className="inline-flex items-center gap-1.5 transition-colors hover:text-[#174633]"><Search className="size-3.5" /> Buscar</a>
          </nav>
        </div>
        {menuAbierto ? <nav className="absolute inset-x-0 top-full z-[110] max-h-[70vh] overflow-y-auto border-b border-[#1f1b1815] bg-white px-4 pb-4 shadow-[0_14px_28px_rgba(0,0,0,.14)]" aria-label="Menú principal">
          <Link onClick={() => setMenuAbierto(false)} to="/$slug" params={{ slug: catalogoSlug }} className="block border-b border-[#1f1b1810] px-2 py-3 text-sm text-[#30271e]">Inicio</Link>
          <p className="px-2 pb-2 pt-4 text-[10px] font-bold uppercase tracking-[.16em] text-[#9a7946]">Categorías</p>
          {categorias.map((item) => <Link key={item} onClick={() => setMenuAbierto(false)} to="/$slug/categoria/$categoria" params={{ slug: catalogoSlug, categoria: normalizarSlugCategoria(item) }} search={embed ? { embed: true } : {}} className={"block rounded-lg px-2 py-3 text-sm " + (normalizarSlugCategoria(item) === categoriaSlug ? "bg-[#edf3ed] font-semibold text-[#174633]" : "text-[#30271e] hover:bg-[#f7f4ef]")}>{item.toLocaleUpperCase("es")}</Link>)}
        </nav> : null}
      </header> : null}
      <div className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 sm:py-10">
        <nav className="mb-5 text-xs" style={{ color: colorTextoSecundario }} aria-label="Ruta de navegación">
          <Link to="/$slug" params={{ slug: catalogoSlug }} search={embed ? { embed: true } : {}} className="hover:text-[#174633]">Inicio</Link><span className="mx-2">/</span><span style={{ color: colorTexto }}>{categoriaActual}</span>
        </nav>
        <div className="flex min-h-[54px] flex-wrap items-end justify-between gap-4">
          <h1 className="font-display text-3xl sm:text-4xl" style={{ color: colorCategorias }}>{categoriaActual}</h1>
          {subcategorias.length ? (
            <nav aria-label={"Subcategorías de " + categoriaActual} className="mt-5 flex flex-wrap gap-2">
              {["Todas", ...subcategorias].map((item) => (
                <button key={item} type="button" onClick={() => setSubcategoriaActiva(item)} aria-pressed={subcategoriaActiva === item}
                  className={"rounded-full border px-4 py-2 text-[10px] font-semibold uppercase tracking-[.12em] transition-colors " + (subcategoriaActiva === item ? "border-[#234a38] bg-[#234a38] text-white shadow-sm" : "border-[#ded8ce] bg-white/75 text-[#746b62] hover:border-[#b99b6b] hover:text-[#234a38]")}>
                  {item === "Todas" ? "TODAS" : item.toLocaleUpperCase("es")}
                </button>
              ))}
            </nav>
          ) : null}
          <button type="button" onClick={() => setFiltrosAbiertos((value) => !value)} aria-expanded={filtrosAbiertos} className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold lg:hidden" style={{ borderColor: colorTextoSecundario, color: colorTexto }}><Filter className="size-4" /> Filtros</button>
        </div>
        <div className="mt-7 grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
          <aside className={(filtrosAbiertos ? "block " : "hidden ") + "space-y-7 lg:block"}>
            <div>
              <label htmlFor="categoria-busqueda" className="mb-2 block text-[10px] font-semibold uppercase tracking-[.16em]" style={{ color: colorTextoSecundario }}>Buscar</label>
              <div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#8b8178]" /><input id="categoria-busqueda" value={busqueda} onChange={(event) => setBusqueda(event.target.value)} placeholder="Buscar productos…" className="h-10 w-full rounded-lg border border-[#ded8ce] bg-white pl-9 pr-3 text-xs outline-none focus:border-[#9b8050]" /></div>
            </div>
            <div>
              <p className="mb-3 text-[10px] font-semibold uppercase tracking-[.16em]" style={{ color: colorTextoSecundario }}>Categorías</p>
              <div className="space-y-1">
                <Link to="/$slug/categoria/$categoria" params={{ slug: catalogoSlug, categoria: "todas-las-joyas" }} search={embed ? { embed: true } : {}} resetScroll={true} className={"block rounded-lg px-3 py-2 text-xs font-semibold transition " + (mostrarTodasLasJoyas ? "font-semibold" : "hover:bg-white/10")}>TODAS LAS JOYAS</Link>
                {categorias.map((item) => <div key={item}><Link to="/$slug/categoria/$categoria" params={{ slug: catalogoSlug, categoria: normalizarSlugCategoria(item) }} className={"block rounded-lg px-3 py-2 text-xs transition " + (normalizarSlugCategoria(item) === categoriaSlug ? "font-semibold" : "hover:bg-white/10")}>{item.toLocaleUpperCase("es")}</Link>{normalizarSlugCategoria(item) === categoriaSlug && subcategorias.length ? <div className="mb-2 ml-3 mt-1 space-y-1 border-l border-[#d9d1c4] pl-3" aria-label={"Subcategorías de " + item}><button type="button" onClick={() => setSubcategoriaActiva("Todas")} aria-pressed={subcategoriaActiva === "Todas"} className={"block w-full rounded-md px-2 py-2 text-left text-[10px] font-semibold uppercase tracking-[.08em] " + (subcategoriaActiva === "Todas" ? "bg-[#f1eee8] text-[#234a38]" : "text-[#81786e] hover:bg-[#f7f4ef]")}>Todas</button>{subcategorias.map((sub) => <button key={sub} type="button" onClick={() => setSubcategoriaActiva(sub)} aria-pressed={normalizarSlugCategoria(subcategoriaActiva) === normalizarSlugCategoria(sub)} className={"block w-full rounded-md px-2 py-2 text-left text-[10px] font-semibold uppercase tracking-[.08em] " + (normalizarSlugCategoria(subcategoriaActiva) === normalizarSlugCategoria(sub) ? "bg-[#edf3ed] text-[#174633]" : "text-[#81786e] hover:bg-[#f7f4ef]")}>{sub.toLocaleUpperCase("es")}</button>)}</div> : null}</div>)}
              </div>
            </div>
            <div>
              <label htmlFor="categoria-orden-mobile" className="mb-2 block text-[10px] font-semibold uppercase tracking-[.16em]" style={{ color: colorTextoSecundario }}>Ordenar por</label>
              <select id="categoria-orden-mobile" value={orden} onChange={(event) => setOrden(event.target.value)} className="h-10 w-full rounded-lg border border-[#ded8ce] bg-white px-3 text-xs text-[#29231d] [color-scheme:light]">
                <option value="recientes">Más recientes</option><option value="precio-menor">Precio: menor a mayor</option><option value="precio-mayor">Precio: mayor a menor</option><option value="nombre">Nombre</option>
              </select>
            </div>
          </aside>
          <section aria-label={"Productos de " + categoriaActual}>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs" style={{ color: colorTextoSecundario }}>{productos.length} {productos.length === 1 ? "producto" : "productos"}</p>
              <label className="hidden items-center gap-2 text-xs sm:flex" style={{ color: colorTextoSecundario }}><ArrowUpDown className="size-3.5" /><select value={orden} onChange={(event) => setOrden(event.target.value)} className="h-9 rounded-lg border border-[#ded8ce] bg-white px-3 text-xs text-[#29231d]"><option value="recientes">Más recientes</option><option value="precio-menor">Precio: menor a mayor</option><option value="precio-mayor">Precio: mayor a menor</option><option value="nombre">Nombre</option></select></label>
            </div>
            {productos.length ? <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
              {productos.map((producto) => <article key={producto.producto_id} className="group min-w-0">
                <Link to="/$slug/$producto" params={{ slug: catalogoSlug, producto: producto.producto_slug ?? producto.producto_id! }} search={{ returnTo: `/${catalogoSlug}/categoria/${categoriaSlug}`, ...(embed ? { embed: true } : {}) }} className="block">
                  <div className="relative aspect-square overflow-hidden rounded-md" style={{ backgroundColor: colorFondoProductos }}>
                    {producto.imagen_principal_url ? <CatalogoStorageImage src={producto.imagen_principal_url} alt={producto.nombre ?? ""} width={480} height={480} responsive sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" loading="lazy" decoding="async" fetchPriority="low" fit="contain" className="size-full object-contain p-3 transition-transform duration-500 group-hover:scale-[1.035]" quality={74} /> : <div className="grid size-full place-items-center"><Box className="size-9 text-[#b89a5b]" /></div>}
                  </div>
                  <h2 className="mt-3 line-clamp-2 text-sm font-medium" style={{ color: colorTexto }}>{producto.nombre}</h2>
                  <p className="mt-1 text-[11px]" style={{ color: colorTextoSecundario }}>{[separarCategoriaProducto(producto.categoria).principal, separarCategoriaProducto(producto.categoria).subcategoria].filter(Boolean).join(" / ")}</p>
                </Link>
                <p className="mt-2 text-sm font-semibold" style={{ color: colorCategorias === colorFondo ? "#C5A76B" : colorCategorias }}>{formatPrice(producto)}</p>
              </article>)}
            </div> : <div className="rounded-2xl border p-10 text-center text-sm" style={{ borderColor: colorTextoSecundario, color: colorTextoSecundario }}>No encontramos productos con esos criterios.</div>}
          </section>
        </div>
      </div>
      {!embed ? <CatalogoPoweredBy /> : null}
    </main>
  );
}

function Estado({ texto }: { texto: string }) {
  return <main className="grid min-h-screen place-items-center bg-white px-6 text-center"><div className="max-w-md"><SlidersHorizontal className="mx-auto size-8 text-[#9b8050]" /><p className="mt-4 text-sm text-[#746b62]">{texto}</p><Link to="/auth" className="mt-5 inline-flex rounded-full bg-[#173c2d] px-5 py-3 text-xs font-semibold text-white">Acceso al ERP</Link></div></main>;
}
