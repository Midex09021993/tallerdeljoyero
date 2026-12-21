import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Gem } from "lucide-react";
import { CatalogoStorageImage } from "@/components/catalogo/CatalogoStorageImage";

type ColeccionPublica = readonly [slug: string, nombre: string, imagen: string | null];

type CatalogoColeccionesPublicasProps = {
  colecciones: readonly ColeccionPublica[];
  slug: string;
  colorColecciones: string;
};

export function CatalogoColeccionesPublicas({
  colecciones,
  slug,
  colorColecciones,
}: CatalogoColeccionesPublicasProps) {
  const carruselRef = useRef<HTMLDivElement>(null);
  const [controlesVisibles, setControlesVisibles] = useState(false);

  if (colecciones.length === 0) return null;

  const desplazar = (direccion: -1 | 1) => {
    const track = carruselRef.current;
    if (!track) return;
    const anchoTarjeta = track.querySelector<HTMLElement>("[data-collection-card]")?.getBoundingClientRect().width ?? 280;
    const paso = anchoTarjeta + 16;
    const maximo = Math.max(0, track.scrollWidth - track.clientWidth);
    const destino = track.scrollLeft + direccion * paso;

    // Navegación circular: al superar un extremo, continúa desde el opuesto.
    if (direccion > 0 && destino >= maximo - 2) {
      track.scrollTo({ left: 0, behavior: "smooth" });
    } else if (direccion < 0 && destino <= 2) {
      track.scrollTo({ left: maximo, behavior: "smooth" });
    } else {
      track.scrollTo({ left: Math.max(0, Math.min(maximo, destino)), behavior: "smooth" });
    }
  };

  return (
    <section aria-labelledby="colecciones-publicas-titulo" className="mb-12">
      <div className="mb-6 flex justify-center text-center">
        <h2 id="colecciones-publicas-titulo" className="font-display text-3xl sm:text-4xl" style={{ color: colorColecciones }}>
          Nuestras colecciones
        </h2>
      </div>
      <div
        className="group/colecciones relative mx-auto w-full max-w-[1320px]"
        onMouseEnter={() => setControlesVisibles(true)}
        onMouseLeave={() => setControlesVisibles(false)}
        onTouchStart={() => setControlesVisibles(true)}
      >
        <div
          ref={carruselRef}
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-1 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {colecciones.map(([collectionSlug, collectionName, collectionImage]) => (
            <Link
              data-collection-card
              key={collectionSlug}
              to="/$slug/coleccion/$coleccion"
              params={{ slug, coleccion: collectionSlug }}
              className="group min-w-0 w-[84%] max-w-[340px] shrink-0 snap-start overflow-hidden rounded-2xl bg-[#f7f4ef] shadow-[0_14px_38px_rgba(24,40,56,.10)] transition-shadow duration-300 hover:shadow-[0_20px_48px_rgba(24,40,56,.16)] sm:w-[48%] lg:w-[32%] 2xl:w-[24%]"
            >
              <div className="relative aspect-[4/5] overflow-hidden bg-[#f7f5f0]">
                {collectionImage ? (
                  <CatalogoStorageImage
                    src={collectionImage}
                    alt={collectionName}
                    width={960}
                    height={1200}
                    quality={70}
                    responsive
                    loading="lazy"
                    decoding="async"
                    sizes="(max-width: 639px) 84vw, (max-width: 1023px) 48vw, (max-width: 1535px) 32vw, 24vw"
                    className="size-full object-cover p-0 transition-transform duration-700 ease-out group-hover:scale-[1.045] motion-reduce:transform-none motion-reduce:transition-none"
                    onError={(event) => { event.currentTarget.style.display = "none"; }}
                  />
                ) : (
                  <div className="grid size-full place-items-center">
                    <Gem className="size-10 text-[#b89a5b]" />
                  </div>
                )}
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/55 via-black/20 to-transparent" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center px-4 pb-5">
                  <span className="relative inline-flex max-w-full items-center justify-center overflow-hidden rounded-full bg-[#17232b]/55 px-5 py-2.5 text-center shadow-[0_8px_24px_rgba(0,0,0,.2)] backdrop-blur-md">
                    <span aria-hidden="true" className="absolute inset-x-5 top-0 h-px bg-white/25" />
                    <span className="relative block text-lg font-semibold tracking-wide text-white drop-shadow-[0_1px_2px_rgba(0,0,0,.35)] sm:text-xl">{collectionName}</span>
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
        {colecciones.length > 1 ? (
          <>
            <button
              type="button"
              aria-label="Colección anterior"
              onClick={() => desplazar(-1)}
              className={`pointer-events-none absolute left-2 top-1/2 z-20 grid size-10 -translate-y-1/2 place-items-center rounded-full border border-[#b89a5b]/60 bg-[#fffdf8]/95 text-[#80632f] shadow-md backdrop-blur-md transition-all duration-200 hover:border-[#a88745] hover:bg-[#b89a5b] hover:text-white group-hover/colecciones:pointer-events-auto group-hover/colecciones:scale-100 group-hover/colecciones:opacity-100 group-focus-within/colecciones:pointer-events-auto group-focus-within/colecciones:scale-100 group-focus-within/colecciones:opacity-100 ${controlesVisibles ? "pointer-events-auto scale-100 opacity-100" : "scale-90 opacity-0"}`}
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Siguiente colección"
              onClick={() => desplazar(1)}
              className={`pointer-events-none absolute right-2 top-1/2 z-20 grid size-10 -translate-y-1/2 place-items-center rounded-full border border-[#b89a5b]/60 bg-[#fffdf8]/95 text-[#80632f] shadow-md backdrop-blur-md transition-all duration-200 hover:border-[#a88745] hover:bg-[#b89a5b] hover:text-white group-hover/colecciones:pointer-events-auto group-hover/colecciones:scale-100 group-hover/colecciones:opacity-100 group-focus-within/colecciones:pointer-events-auto group-focus-within/colecciones:scale-100 group-focus-within/colecciones:opacity-100 ${controlesVisibles ? "pointer-events-auto scale-100 opacity-100" : "scale-90 opacity-0"}`}
            >
              <ChevronRight className="size-4" />
            </button>
          </>
        ) : null}
      </div>
    </section>
  );
}
