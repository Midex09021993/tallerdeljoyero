import { catalogUrl } from "@/lib/catalogo-dominios";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { supabasePublic as supabase } from "@/integrations/supabase/client";
import { CatalogoStorageImage } from "@/components/catalogo/CatalogoStorageImage";

type HistoriaCatalogo = {
  nombre_publico: string;
  logo_url: string | null;
};

export const Route = createFileRoute("/$slug/nuestra-historia")({
  loader: async ({ params }) => {
    const slug = params.slug.trim().toLowerCase();
    const { data, error } = await supabase.rpc("obtener_catalogo_publico", { _slug: slug });
    if (error) throw error;
    return ((data ?? []) as HistoriaCatalogo[])[0] ?? null;
  },
  head: ({ params, loaderData, match }) => {
    const nombre = loaderData?.nombre_publico?.trim() || params.slug;
    return {
      meta: [
        { title: `Nuestra historia | ${nombre}` },
        { name: "description", content: `Conoce la historia y el origen de ${nombre}.` },
      ],
      links: [{ rel: "canonical", href: catalogUrl(`/${encodeURIComponent(params.slug)}/nuestra-historia`, match.context.catalogDomain) }],
    };
  },
  component: NuestraHistoriaCatalogoPage,
});

function NuestraHistoriaCatalogoPage() {
  const { slug } = Route.useParams();
  const catalogo = Route.useLoaderData();
  const nombre = catalogo?.nombre_publico?.trim() || slug;

  return (
    <main className="aurum-signature min-h-screen bg-[#f4f1e9] text-[#29251f]">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Allura&family=Cormorant+Garamond:wght@400;500;600;700&family=DM+Sans:wght@400;500;600;700&display=swap');
        .aurum-signature .aurum-story-script{font-family:'Allura','Brush Script MT',cursive;font-weight:400}
        .aurum-signature .aurum-story-copy{font-family:'DM Sans',Arial,sans-serif;letter-spacing:.19em;text-transform:uppercase}
        .aurum-signature{font-family:'DM Sans',Arial,sans-serif}
        .aurum-signature .signature-display{font-family:'Cormorant Garamond',Georgia,serif}
      `}</style>
      <header className="border-b border-[#a8874e]/20 bg-white">
        <div className="mx-auto flex min-h-[76px] max-w-[1100px] items-center justify-between gap-4 px-5 sm:px-8">
          <Link to="/$slug" params={{ slug }} className="flex min-w-0 items-center gap-3 no-underline">
            {catalogo?.logo_url ? <CatalogoStorageImage src={catalogo.logo_url} alt={nombre} width={120} height={100} fit="contain" className="h-10 w-11 object-contain" /> : null}
            <p className="min-w-0 max-w-full truncate text-[clamp(15px,1.35vw,25px)] font-normal leading-[1.1] tracking-[.018em] text-[#29251f]" style={{ fontFamily: '"Cormorant Garamond", Georgia, serif', fontWeight: 400, letterSpacing: "0", textTransform: "none" }} aria-label={nombre}>{nombre.toLocaleLowerCase("es-PE").replace(/(^|[\s&-])([a-záéíóúüñ])/giu, (_match, boundary, letter) => boundary + letter.toLocaleUpperCase("es-PE"))}</p>
          </Link>
          <Link to="/$slug" params={{ slug }} className="inline-flex shrink-0 items-center gap-2 text-xs font-semibold text-[#806438] no-underline sm:text-sm">
            <ArrowLeft className="size-4" /> Volver al catálogo
          </Link>
        </div>
      </header>

      <section className="relative isolate overflow-hidden px-6 py-16 sm:px-10 sm:py-24">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-35" style={{ backgroundImage: "radial-gradient(circle at 8% 12%, rgba(168,135,78,.18) 0 1px, transparent 2px), radial-gradient(circle at 92% 88%, rgba(168,135,78,.16) 0 1px, transparent 2px)", backgroundSize: "34px 34px" }} />
        <article className="relative mx-auto max-w-[850px] border-y border-[#a8874e]/30 px-2 py-12 text-center sm:px-12 sm:py-16">
          <p className="aurum-story-script mb-8 text-6xl leading-none text-[#211d19] sm:mb-10 sm:text-7xl md:text-8xl">Nuestra historia</p>
          <div className="aurum-story-copy mx-auto max-w-[680px] space-y-7 text-[11px] leading-[2.05] text-[#393630] sm:text-xs sm:leading-[2.15] md:text-sm">
            <p>Todo gran viaje comienza con un pequeño paso, y el nuestro nace en Piura, entre piedras naturales, hilos, detalles y muchas ganas de crear.</p>
            <p>Cada pieza está hecha con cariño y representa una parte de un sueño familiar: el de dos hermanas que decidieron emprender juntas y que hoy quieren compartir este pequeño gran proyecto contigo.</p>
            <p>Gracias por acompañarnos en este viaje y ayudarnos a crecer, una joyita a la vez.</p>
          </div>
          <div className="mt-12 flex justify-center sm:mt-14">
            <img
              src="/images/sello-piura-31-oct-2025.svg"
              alt="Sello de origen: Piura, Perú · 31 de octubre de 2025"
              width={220}
              height={143}
              loading="lazy"
              className="h-auto w-[clamp(132px,18vw,220px)] -rotate-6 opacity-80"
            />
          </div>
        </article>
      </section>
    </main>
  );
}
