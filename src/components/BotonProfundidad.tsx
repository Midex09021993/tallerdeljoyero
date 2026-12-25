import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Sparkles } from "lucide-react";
import type { MapaProfundidad } from "@/lib/aurum-ai-3d/profundidad";

type Props = {
  recorte: { canvas: HTMLCanvasElement } | null;
  nombre: string | undefined;
  profundidad: MapaProfundidad | null;
  onProfundidad: (mapa: MapaProfundidad | null) => void;
};

/** Píxeles del recorte que recibe el modelo de profundidad. */
function leerPixeles(recorte: HTMLCanvasElement) {
  const ctx = recorte.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("No se pudo leer la imagen.");
  return ctx.getImageData(0, 0, recorte.width, recorte.height);
}

export function BotonProfundidad({ recorte, nombre, profundidad, onProfundidad }: Props) {
  const [estimando, setEstimando] = useState("");
  const [errorProfundidad, setErrorProfundidad] = useState("");
  const profundidadRef = useRef<Worker | null>(null);
  useEffect(() => () => profundidadRef.current?.terminate(), []);
  // Al cambiar de imagen se abandona el cálculo de la anterior.
  useEffect(() => {
    profundidadRef.current?.terminate();
    setEstimando("");
    setErrorProfundidad("");
  }, [nombre]);

  const estimarProfundidad = () => {
    if (!recorte || estimando) return;
    setEstimando("Preparando la IA de profundidad…");
    setErrorProfundidad("");
    const terminar = (mensaje: string) => {
      setEstimando("");
      setErrorProfundidad(mensaje);
      worker.terminate();
    };
    const pixeles = leerPixeles(recorte.canvas);
    const worker = new Worker(new URL("../workers/aurum-profundidad.worker.ts", import.meta.url), { type: "module" });
    profundidadRef.current = worker;
    worker.onmessage = (event) => {
      if (event.data.type === "avance") { setEstimando(event.data.mensaje); return; }
      if (event.data.type === "error") { terminar(event.data.mensaje); return; }
      onProfundidad(event.data.mapa);
      terminar("");
    };
    worker.onerror = () => terminar("No se pudo estimar la profundidad en este navegador.");
    worker.postMessage({ rgba: pixeles.data, ancho: pixeles.width, alto: pixeles.height });
  };

  return (
    <div className="mt-3 rounded-xl border border-[#d8bd7b]/25 bg-[#d8bd7b]/[.06] p-3 text-xs leading-5 text-white/70">
      {profundidad
        ? <><p role="status">Volumen guiado por la IA de profundidad.</p><button type="button" onClick={() => onProfundidad(null)} className="min-h-11 underline">Quitar la profundidad</button></>
        : <button type="button" onClick={estimarProfundidad} disabled={!recorte || estimando !== ""} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#d8bd7b] px-4 text-sm font-semibold text-[#17160f] disabled:opacity-45">
            {estimando ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Sparkles className="size-4" aria-hidden="true" />}Mejorar volumen con IA
          </button>}
      <p className="mt-2 text-white/50" role="status">{estimando || errorProfundidad || "Calcula qué está delante y qué detrás. Se ejecuta en tu equipo y la primera vez descarga entre 27 y 99 MB."}</p>
    </div>
  );
}
