import { useEffect, useRef, useState } from "react";

type MapLibreMap = {
  remove: () => void;
  addControl: (control: unknown, position?: string) => void;
  on: (event: "error", callback: (event: { error?: Error }) => void) => void;
};

type MapStyle = {
  sources?: Record<string, { url?: string; [key: string]: unknown }>;
  [key: string]: unknown;
};

type MapLibreNamespace = {
  Map: new (options: {
    container: HTMLElement;
    style: string | MapStyle;
    center: [number, number];
    zoom: number;
    attributionControl: boolean;
  }) => MapLibreMap;
  Marker: new (options: { color: string; scale?: number }) => {
    setLngLat: (coordinates: [number, number]) => { addTo: (map: MapLibreMap) => unknown };
  };
  NavigationControl: new (options?: { showCompass?: boolean; showZoom?: boolean }) => unknown;
};

declare global {
  interface Window {
    maplibregl?: MapLibreNamespace;
    __aurumMapLibrePromise?: Promise<MapLibreNamespace>;
  }
}

const MAPLIBRE_VERSION = "5.6.2";
const MAPLIBRE_CSS = `https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.css`;
const MAPLIBRE_JS = `https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.js`;

function loadMapLibre(): Promise<MapLibreNamespace> {
  if (window.maplibregl) return Promise.resolve(window.maplibregl);
  if (window.__aurumMapLibrePromise) return window.__aurumMapLibrePromise;

  window.__aurumMapLibrePromise = new Promise((resolve, reject) => {
    let stylesheet = document.querySelector<HTMLLinkElement>('link[data-aurum-maplibre="true"]');
    if (!stylesheet) {
      stylesheet = document.createElement("link");
      stylesheet.rel = "stylesheet";
      stylesheet.href = MAPLIBRE_CSS;
      stylesheet.dataset["aurumMaplibre"] = "true";
      document.head.appendChild(stylesheet);
    }

    const script = document.createElement("script");
    script.src = MAPLIBRE_JS;
    script.async = true;
    script.dataset["aurumMaplibre"] = "true";
    script.onload = () => {
      if (window.maplibregl) resolve(window.maplibregl);
      else reject(new Error("MapLibre GL JS no quedó disponible."));
    };
    script.onerror = () => reject(new Error("No se pudo cargar MapLibre GL JS."));
    document.head.appendChild(script);
  });

  return window.__aurumMapLibrePromise;
}

type CatalogoMapLibreProps = {
  latitud: number;
  longitud: number;
  nombre: string;
  direccion?: string | null | undefined;
  className?: string;
};

export function CatalogoMapLibre({
  latitud,
  longitud,
  nombre,
  direccion,
  className,
}: CatalogoMapLibreProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !Number.isFinite(latitud) || !Number.isFinite(longitud)) return;

    let map: MapLibreMap | null = null;
    let cancelled = false;

    setError(false);
    void Promise.all([
      loadMapLibre(),
      fetch("https://tiles.openfreemap.org/styles/positron").then((response) => {
        if (!response.ok) throw new Error("No se pudo descargar el estilo del mapa.");
        return response.json() as Promise<MapStyle>;
      }),
    ])
      .then(([maplibre, style]) => {
        if (cancelled || !containerRef.current) return;

        // Ruta alternativa para evitar bloqueos de filtros de privacidad sobre /planet.
        if (style.sources?.["openmaptiles"]?.url) {
          style.sources["openmaptiles"].url = "https://tiles.openfreemap.org/backup_planet";
        }

        map = new maplibre.Map({
          container,
          style,
          center: [longitud, latitud],
          zoom: 15,
          attributionControl: true,
        });
        map.on("error", () => {
          if (!cancelled) setError(true);
        });
        map.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
        new maplibre.Marker({ color: "#B3262E", scale: 1.2 })
          .setLngLat([longitud, latitud])
          .addTo(map);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });

    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [latitud, longitud]);

  return (
    <div className={className}>
      <div
        ref={containerRef}
        role="img"
        aria-label={`Mapa de ubicación de ${nombre}${direccion ? `, ${direccion}` : ""}`}
        className="h-[250px] w-full bg-[#FAF8F2] sm:h-[330px]"
      />
      {error ? (
        <div className="flex items-center justify-center gap-2 border-t border-[#e8dfcd] bg-[#FAF8F2] px-3 py-2 text-xs text-[#766b57]">
          No se pudo cargar el mapa. Utiliza «Cómo llegar» para abrir la ubicación.
        </div>
      ) : null}
    </div>
  );
}
