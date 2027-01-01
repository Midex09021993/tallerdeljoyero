import { catalogUrl } from "@/lib/catalogo-dominios";
import { CatalogoStorageImage } from "@/components/catalogo/CatalogoStorageImage";
import { CatalogoPoweredBy } from "@/components/catalogo/CatalogoPoweredBy";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Box, MessageCircle, Share2, Sparkles } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabasePublic as supabase } from "@/integrations/supabase/client";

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
  coleccion_slug: string | null;
  coleccion_nombre: string | null;
  coleccion_descripcion: string | null;
  opciones_compra: unknown;
  condicion_envio: string | null;
};

export const Route = createFileRoute("/$slug/coleccion/$coleccion")({
  validateSearch: (search: Record<string, unknown>) => ({
    ...(search["embed"] === true || search["embed"] === "true" ? { embed: true as const } : {}),
  }),
  loader: async ({ params }) => {
    const { data, error } = await supabase.rpc("obtener_catalogo_publico", {
      _slug: params.slug.trim().toLowerCase(),
    });
    if (error) {
      console.error("[Catálogo público] No se pudo preparar el SEO de la colección:", error);
      return [];
    }
    return (data ?? []) as Row[];
  },
  head: ({ params, match, loaderData }) => {
    const rows = (loaderData ?? []) as Row[];
    const coleccionSlug = params.coleccion.trim().toLowerCase();
    const profile = rows[0];
    const productos = rows.filter((row) =>
      row.producto_id && row.coleccion_slug?.trim().toLowerCase() === coleccionSlug
    );
    const nombreColeccion = productos.find((row) => row.coleccion_nombre?.trim())?.coleccion_nombre?.trim()
      || params.coleccion.replace(/-/g, " ");
    const businessName = profile?.nombre_publico?.trim() || params.slug;
    const title = `${nombreColeccion} | ${businessName}`;
    const description = (productos.find((row) => row.descripcion_producto?.trim())?.descripcion_producto?.trim()
      || profile?.descripcion_publica?.trim()
      || `Descubre la colección ${nombreColeccion} de ${businessName} en su catálogo digital.`).slice(0, 300);
    const image = productos.find((row) => row.imagen_principal_url)?.imagen_principal_url || profile?.logo_url || undefined;
    const canonical = catalogUrl(
      `/${encodeURIComponent(params.slug)}/coleccion/${encodeURIComponent(params.coleccion)}`,
      match.context.catalogDomain,
    );
    return {
      links: [{ rel: "canonical", href: canonical }],
      meta: [
        { title },
        { name: "description", content: description },
        { name: "robots", content: productos.length ? "index, follow, max-image-preview:large" : "noindex, follow" },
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
          { property: "og:image:alt", content: nombreColeccion },
          { name: "twitter:image", content: image },
        ] : []),
      ],
    };
  },
  component: ColeccionPublicaPage,
});

function ColeccionPublicaPage() {
  const { slug, coleccion } = Route.useParams();
  const { embed } = Route.useSearch();
  const catalogoSlug = slug.trim().toLowerCase();
  const coleccionSlug = coleccion.trim().toLowerCase();

  const { data: catalogoRows = [], isLoading, error } = useQuery({
    queryKey: ["portal-publico-productos", catalogoSlug],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("obtener_catalogo_publico", { _slug: catalogoSlug });
      if (error) throw error;
      return (data ?? []) as Row[];
    },
    staleTime: 60_000,
  });
  const rows = catalogoRows.filter((row) => row.coleccion_slug?.toLowerCase() === coleccionSlug);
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
  const colorColecciones = /^#[0-9a-fA-F]{6}$/.test(identidadVisual?.color_colecciones ?? identidadVisual?.color_acento ?? "") ? identidadVisual?.color_colecciones ?? identidadVisual?.color_acento ?? "#98713D" : "#98713D";

  if (isLoading) return <Estado titulo="Cargando colección…" texto="Estamos preparando el escaparate." />;
  if (error || !rows.length) return <Estado titulo="Colección no disponible" texto="La colección no existe, está oculta o todavía no tiene modelos publicados." />;

  const config = rows[0];
  if (!config) return <Estado titulo="Colección no disponible" texto="No se encontró la configuración de esta colección." />;
  const productos = Array.from(new Map(rows.filter((row) => row.producto_id).map((row) => [row.producto_id, row])).values());
  const whatsappHref = config.whatsapp ? `https://wa.me/${config.whatsapp.replace(/\D/g, "")}` : null;

  return (
    <main className="min-h-screen text-[#1f1b18]" style={{ backgroundColor: colorFondo }}>
      {!embed ? <header className="border-b border-[#1f1b1815] bg-[#f7f4ef]/95 px-5 py-5 sm:px-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <Link to="/$slug" params={{ slug: catalogoSlug }} search={embed ? { embed: true } : {}} className="inline-flex items-center gap-2 text-sm font-normal" style={{ fontFamily: '"Cormorant Garamond", Georgia, serif', fontWeight: 400, letterSpacing: "0", textTransform: "none" }}><ArrowLeft className="size-4" /> {config.nombre_publico.toLocaleLowerCase("es-PE").replace(/(^|[\s&-])(\p{L})/gu, (_match, boundary, letter) => boundary + letter.toLocaleUpperCase("es-PE"))}</Link>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => void navigator.share?.({ title: config.coleccion_nombre ?? "Colección", url: window.location.href })} className="rounded-full border border-[#1f1b1820] px-3 py-2 text-xs font-semibold"><Share2 className="mr-1.5 inline size-3.5" /> Compartir</button>
            {whatsappHref ? <a href={whatsappHref} target="_blank" rel="noreferrer" className="rounded-full bg-[#1f1b18] px-3.5 py-2 text-xs font-semibold text-white">WhatsApp</a> : null}
          </div>
        </div>
      </header> : null}
      <section className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <p className="text-[10px] font-bold uppercase tracking-[.3em] text-[#8a6b36]">Colección</p>
        <h1 className="mt-3 font-display text-5xl" style={{ color: colorColecciones }}>{config.coleccion_nombre}</h1>
        {config.coleccion_descripcion?.trim() ? (
          <p className="mt-4 max-w-2xl whitespace-pre-line text-sm leading-7 text-[#625b54]">{config.coleccion_descripcion.trim()}</p>
        ) : (
          <p className="mt-4 max-w-2xl text-sm leading-7 text-[#625b54]">Modelos publicados de {config.nombre_publico} dentro de esta colección.</p>
        )}

        <div className="mt-10 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {productos.map((producto) => (
            <article key={producto.producto_id} className="group">
              <Link to="/$slug/$producto" params={{ slug: catalogoSlug, producto: producto.producto_slug ?? producto.producto_id! }} search={{ returnTo: `/${catalogoSlug}/coleccion/${coleccionSlug}`, ...(embed ? { embed: true } : {}) }} className="block">
                <div className="relative aspect-square overflow-hidden rounded-[22px]" style={{ backgroundColor: colorFondoProductos }}>
                  {producto.imagen_principal_url ? <CatalogoStorageImage src={producto.imagen_principal_url} alt={producto.nombre ?? ""} width={480} height={480} responsive sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" loading="lazy" decoding="async" quality={74} className="size-full object-contain p-4 transition duration-700 group-hover:scale-[1.025]" onError={(event) => { event.currentTarget.style.display = "none"; }} /> : <div className="grid size-full place-items-center"><Box className="size-10 text-[#8a6b36]" /></div>}
                </div>
                <p className="mt-4 text-[9px] font-bold uppercase tracking-[.18em] text-[#8a6b36]">{producto.codigo} · {producto.categoria}</p>
                <h2 className="mt-1 text-lg font-semibold">{producto.nombre}</h2>
                <p className="mt-1 text-xs leading-5 text-[#746b62]">{producto.descripcion_producto}</p>
              </Link>
              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="text-sm font-semibold">{!producto.mostrar_precio || producto.precio_desde == null ? "Consultar" : new Intl.NumberFormat("es-PE", { style: "currency", currency: producto.moneda ?? "PEN", maximumFractionDigits: 2 }).format(producto.precio_desde)}</span>
                {whatsappHref ? <a href={`${whatsappHref}?text=${encodeURIComponent(`Hola, quisiera información sobre ${producto.nombre} (${producto.codigo}).`)}`} target="_blank" rel="noreferrer" className="text-xs font-semibold underline underline-offset-4">Solicitar cotización</a> : null}
              </div>
            </article>
          ))}
        </div>
      </section>
      {!embed ? <footer className="mx-auto max-w-7xl px-5 py-10 sm:px-8 text-xs text-[#746b62]"><CatalogoPoweredBy /></footer> : null}
    </main>
  );
}

function Estado({ titulo, texto }: { titulo: string; texto: string }) {
  return <main className="grid min-h-screen place-items-center bg-[#f7f4ef] px-6 text-center text-[#1f1b18]"><section className="max-w-md"><Sparkles className="mx-auto size-9 text-[#8a6b36]" /><h1 className="mt-5 font-display text-4xl">{titulo}</h1><p className="mt-3 text-sm leading-6 text-[#746b62]">{texto}</p><Link to="/auth" className="mt-7 inline-flex rounded-full bg-[#1f1b18] px-5 py-3 text-xs font-semibold text-white">Acceso al ERP</Link></section></main>;
}
