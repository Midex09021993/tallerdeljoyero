import { useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Gem } from "lucide-react";
import { CatalogoStorageImage } from "@/components/catalogo/CatalogoStorageImage";
import { usePressAndHold } from "@/hooks/usePressAndHold";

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
  const [carruselRef, carruselApi] = useEmblaCarousel({ loop: colecciones.length > 1, align: "start", slidesToScroll: 1, startIndex: colecciones.length > 1 ? colecciones.length : 0 });
  const [controlesVisibles, setControlesVisibles] = useState(false);

  const desplazar = (direccion: -1 | 1) => {
    if (direccion < 0) carruselApi?.scrollPrev();
    else carruselApi?.scrollNext();
  };
  const anteriorHandlers = usePressAndHold(() => desplazar(-1));
  const siguienteHandlers = usePressAndHold(() => desplazar(1));

  if (colecciones.length === 0) return null;

  return (
    <section aria-labelledby="colecciones-publicas-titulo" className="mb-12">
      <div className="mb-6 flex justify-center text-center">
        <h2 id="colecciones-publicas-titulo" className="font-display text-3xl sm:text-4xl" style={{ color: colorColecciones }}>
          Nuestras colecciones
        </h2>
      </div>
      <div
        className="group/colecciones relative mx-auto w-full max-w-[1320px] px-3 sm:px-4 "
        onMouseEnter={() => setControlesVisibles(true)}
        onMouseLeave={() => setControlesVisibles(false)}
        onTouchStart={() => setControlesVisibles(true)}
      >
        <div ref={carruselRef} className="overflow-hidden">
          <div className="-ml-4 flex touch-pan-y pb-1">
            {Array.from({ length: colecciones.length > 1 ? 3 : 1 }, (_, copia) => colecciones.map(([collectionSlug, collectionName, collectionImage], index) => {
              return (
                <div key={copia + "-" + collectionSlug} className="min-w-0 flex-[0_0_84%] pl-4 sm:flex-[0_0_50%] lg:flex-[0_0_25%]">
                  <Link
                    data-collection-card
                    to="/$slug/coleccion/$coleccion"
                    params={{ slug, coleccion: collectionSlug }}
                    className="group block h-full overflow-hidden rounded-2xl bg-[#f7f4ef] transition-transform duration-300 hover:-translate-y-0.5"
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
                          loading={copia === 1 && index < 2 ? "eager" : "lazy"}
                          fetchPriority={copia === 1 && index === 0 ? "high" : "auto"}
                          decoding="async"
                          sizes="(max-width: 639px) 84vw, (max-width: 1023px) 48vw, 24vw"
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
                </div>
              );
            }))}
          </div>
        </div>
        {colecciones.length > 1 ? (
          <>
            <button
              type="button"
              aria-label="Colección anterior"
              {...anteriorHandlers}
              className="pointer-events-auto absolute left-2 top-1/2 z-30 grid size-14 -translate-y-1/2 place-items-center rounded-full border border-[#f4e5bd]/90 bg-gradient-to-br from-[#cdb477] via-[#ad8e4e] to-[#806333] text-white shadow-[0_8px_24px_rgba(35,29,20,.30),inset_0_1px_0_rgba(255,255,255,.45)] transition-all duration-200 hover:scale-110 hover:border-[#fff0c9] hover:from-[#e0ca91] hover:via-[#b99a5a] hover:to-[#927340] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#c9ad70]/35"
            >
              <ChevronLeft className="size-7 stroke-[2.2]" />
            </button>
            <button
              type="button"
              aria-label="Siguiente colección"
              {...siguienteHandlers}
              className="pointer-events-auto absolute right-2 top-1/2 z-30 grid size-14 -translate-y-1/2 place-items-center rounded-full border border-[#f4e5bd]/90 bg-gradient-to-br from-[#cdb477] via-[#ad8e4e] to-[#806333] text-white shadow-[0_8px_24px_rgba(35,29,20,.30),inset_0_1px_0_rgba(255,255,255,.45)] transition-all duration-200 hover:scale-110 hover:border-[#fff0c9] hover:from-[#e0ca91] hover:via-[#b99a5a] hover:to-[#927340] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#c9ad70]/35"
            >
              <ChevronRight className="size-7 stroke-[2.2]" />
            </button>
          </>
        ) : null}
      </div>
    </section>
  );
}
