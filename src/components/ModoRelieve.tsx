import { useEffect, useMemo, useState } from "react";
import { Download, ImagePlus, LoaderCircle } from "lucide-react";
import type * as THREE from "three";
import { ControlCalidadSTL } from "@/components/ControlCalidadSTL";
import { VisorPesoJoyeria } from "@/components/VisorPesoJoyeria";
import { registrarEvento } from "@/lib/analytics";
import { repararMalla, revisarMalla } from "@/lib/aurum-ai-3d/calidad";
import { exportarSTL, nombreBase } from "@/lib/aurum-ai-3d/malla";
import { generarRelieve, type OpcionesRelieve } from "@/lib/aurum-ai-3d/relieve";

/** Píxeles del lado mayor. Más resolución apenas añade detalle y pesa mucho más. */
const RESOLUCION = 420;

const INICIALES: OpcionesRelieve = { tamanoMm: 30, relieveMm: 4, baseMm: 1.2, volumen: 0.6, detalle: 0.6, invertir: false };

const CONTROLES = [
  { clave: "tamanoMm", nombre: "Tamaño (lado mayor)", min: 5, max: 100, paso: 1, unidad: "mm" },
  { clave: "relieveMm", nombre: "Altura del relieve", min: 0.5, max: 15, paso: 0.1, unidad: "mm" },
  { clave: "baseMm", nombre: "Grosor de la base", min: 0.5, max: 6, paso: 0.1, unidad: "mm" },
  { clave: "volumen", nombre: "Volumen redondeado", min: 0, max: 1, paso: 0.05, unidad: "" },
  { clave: "detalle", nombre: "Líneas finas", min: 0, max: 1, paso: 0.05, unidad: "" },
] as const;

function leerPixeles(recorte: HTMLCanvasElement) {
  const escala = Math.min(1, RESOLUCION / Math.max(recorte.width, recorte.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(recorte.width * escala));
  canvas.height = Math.max(1, Math.round(recorte.height * escala));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("No se pudo leer la imagen.");
  ctx.drawImage(recorte, 0, 0, canvas.width, canvas.height);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

type Props = {
  recorte: { canvas: HTMLCanvasElement; url: string } | null;
  nombre: string | undefined;
  tolerancia: number;
  onTolerancia: (valor: number) => void;
  onElegir: (archivo: File | null) => void;
};

export function ModoRelieve({ recorte, nombre, tolerancia, onTolerancia, onElegir }: Props) {
  const [opciones, setOpciones] = useState(INICIALES);
  const [pieza, setPieza] = useState<{ geometria: THREE.BufferGeometry; reparada: boolean } | null>(null);
  const [calculando, setCalculando] = useState(false);
  const [error, setError] = useState("");

  // Se espera a que el control deje de moverse antes de recalcular.
  useEffect(() => {
    setPieza(null);
    setError("");
    if (!recorte) return;
    setCalculando(true);
    const espera = window.setTimeout(() => {
      try {
        const pixeles = leerPixeles(recorte.canvas);
        setPieza({ geometria: generarRelieve(pixeles.data, pixeles.width, pixeles.height, opciones), reparada: false });
      } catch (fallo) {
        setError(fallo instanceof Error ? fallo.message : "No se pudo crear el relieve.");
      }
      setCalculando(false);
    }, 350);
    return () => window.clearTimeout(espera);
  }, [recorte, opciones]);

  const informe = useMemo(() => (pieza ? revisarMalla(pieza.geometria) : null), [pieza]);
  const archivo = useMemo(
    () => (pieza ? new File([exportarSTL(pieza.geometria)], `${nombreBase(nombre)}-relieve-${opciones.tamanoMm}mm.stl`, { type: "model/stl" }) : null),
    // Las opciones ya regeneran la pieza.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pieza, nombre],
  );

  const reparar = () => {
    if (!pieza) return;
    try { setPieza({ geometria: repararMalla(pieza.geometria), reparada: true }); }
    catch { setError("No se pudo reparar la malla. Corrígela en tu software CAD."); }
  };

  const descargar = () => {
    if (!archivo) return;
    const url = URL.createObjectURL(archivo);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = archivo.name;
    enlace.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    registrarEvento("tool_completed", { tool_id: "stl", mode: "relief" });
  };

  return (
    <div className="mt-5 space-y-4">
      <p className="text-sm leading-6 text-white/65">Crea una medalla o dije con la espalda plana a partir de tu imagen. No descarga el modelo ni necesita WebGPU. La altura se estima con las luces y sombras de la foto.</p>
      <div className="grid gap-4 md:grid-cols-[1fr_1.1fr]">
        <div className="rounded-xl border border-dashed border-white/20 bg-black/20 p-4" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); onElegir(event.dataTransfer.files[0] ?? null); }}>
          <label htmlFor="relieve-imagen" className="flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg bg-[#808080] p-2 text-center">
            {recorte ? <img src={recorte.url} alt="Objeto recortado para el relieve" className="max-h-44 max-w-full object-contain" /> : <><ImagePlus className="size-8" aria-hidden="true" /><span className="font-medium">Seleccionar o arrastrar imagen</span></>}
          </label>
          <input id="relieve-imagen" type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(event) => onElegir(event.target.files?.[0] ?? null)} />
          <label htmlFor="relieve-fondo" className="mt-3 block text-xs text-white/60">Limpieza de fondo: {tolerancia}</label>
          <input id="relieve-fondo" type="range" min={5} max={100} value={tolerancia} onChange={(event) => onTolerancia(Number(event.target.value))} className="w-full accent-[#d8bd7b]" />
          {CONTROLES.map(({ clave, nombre: etiqueta, min, max, paso, unidad }) => (
            <div key={clave}>
              <label htmlFor={`relieve-${clave}`} className="mt-3 block text-xs text-white/60">{etiqueta}: {unidad ? `${opciones[clave]} ${unidad}` : `${Math.round(opciones[clave] * 100)} %`}</label>
              <input id={`relieve-${clave}`} type="range" min={min} max={max} step={paso} value={opciones[clave]} onChange={(event) => setOpciones((actual) => ({ ...actual, [clave]: Number(event.target.value) }))} className="w-full accent-[#d8bd7b]" />
            </div>
          ))}
          <label className="mt-3 flex min-h-11 items-center gap-2 text-sm text-white/75">
            <input type="checkbox" checked={opciones.invertir} onChange={(event) => setOpciones((actual) => ({ ...actual, invertir: event.target.checked }))} className="size-4 accent-[#d8bd7b]" />
            Las zonas oscuras quedan altas
          </label>
        </div>
        <div className="min-h-64 overflow-hidden rounded-xl border border-white/10 bg-[#171815] p-2">
          {archivo ? <VisorPesoJoyeria compacto modoEscultura archivoInicial={archivo} /> : <div role="status" className="flex h-full min-h-60 items-center justify-center p-6 text-center text-sm text-white/45">{calculando ? <LoaderCircle className="size-6 animate-spin" aria-label="Creando el relieve" /> : error || "Aquí aparecerá tu relieve."}</div>}
        </div>
      </div>
      {informe && <ControlCalidadSTL informe={informe} onReparar={reparar} reparada={pieza?.reparada ?? false} />}
      {archivo && <button type="button" onClick={descargar} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#d8bd7b] px-4 py-3 text-sm font-semibold text-[#17160f]"><Download className="size-4" aria-hidden="true" /> {informe?.valida ? "Descargar STL del relieve" : "Descargar sin reparar"}</button>}
    </div>
  );
}
