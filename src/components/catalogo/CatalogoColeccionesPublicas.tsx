import { useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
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
  const [carruselRef, carruselApi] = useEmblaCarousel({ loop: true, align: "center", slidesToScroll: 1, containScroll: false, startIndex: colecciones.length });
  const [controlesVisibles, setControlesVisibles] = useState(false);
  const [indiceActivo, setIndiceActivo] = useState(colecciones.length);

  useEffect(() => {
    if (!carruselApi) return;
    const actualizarActivo = () => setIndiceActivo(carruselApi.selectedScrollSnap());
    actualizarActivo();
    carruselApi.on("select", actualizarActivo);
    carruselApi.on("reInit", actualizarActivo);
    return () => {
      carruselApi.off("select", actualizarActivo);
      carruselApi.off("reInit", actualizarActivo);
    };
  }, [carruselApi]);

  if (colecciones.length === 0) return null;

  const desplazar = (direccion: -1 | 1) => {
    if (direccion < 0) carruselApi?.scrollPrev();
    else carruselApi?.scrollNext();
  };

  return (
    <section aria-labelledby="colecciones-publicas-titulo" className="mb-12">
      <div className="mb-6 flex justify-center text-center">
        <h2 id="colecciones-publicas-titulo" className="font-display text-3xl sm:text-4xl" style={{ color: colorColecciones }}>
          Nuestras colecciones
        </h2>
      </div>
      <div
        className="group/colecciones relative mx-auto w-full max-w-[1320px] px-3 sm:px-4 [perspective:1800px]"
        onMouseEnter={() => setControlesVisibles(true)}
        onMouseLeave={() => setControlesVisibles(false)}
        onTouchStart={() => setControlesVisibles(true)}
      >
        <div ref={carruselRef} className="overflow-hidden">
          <div className="flex touch-pan-y items-center gap-4 pb-8 [transform-style:preserve-3d]">
            {Array.from({ length: 3 }, (_, copia) => colecciones.map(([collectionSlug, collectionName, collectionImage], index) => {
              const renderIndex = copia * colecciones.length + index;
              const totalSlides = colecciones.length * 3;
              const diferencia = Math.abs(renderIndex - indiceActivo);
              const distancia = Math.min(diferencia, totalSlides - diferencia);
              const lado = renderIndex < indiceActivo ? -1 : 1;
              return (
                <div key={copia + "-" + collectionSlug} className="min-w-0 flex-[0_0_84%] sm:flex-[0_0_48%] lg:flex-[0_0_calc((100%_-_3rem)/4)]">
                  <Link
                    data-collection-card
                    to="/$slug/coleccion/$coleccion"
                    params={{ slug, coleccion: collectionSlug }}
                    className="group block h-full overflow-hidden rounded-2xl bg-[#f7f4ef] shadow-[0_14px_38px_rgba(24,40,56,.10)] transition-[transform,box-shadow] duration-500 ease-out"
                    style={{ zIndex: renderIndex === indiceActivo ? 50 : 30 - distancia, transform: renderIndex === indiceActivo ? "translateZ(72px) scale(1.06)" : "translateZ(-" + Math.min(150, distancia * 42) + "px) rotateY(" + lado * 9 + "deg) scale(" + Math.max(0.68, 0.92 - Math.max(0, distancia - 1) * 0.09) + ")", transformOrigin: "center center" }}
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
