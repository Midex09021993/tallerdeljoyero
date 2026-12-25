import { useEffect, useMemo, useRef, useState } from "react";
import { Download, ImagePlus, LoaderCircle, Sparkles } from "lucide-react";
import * as THREE from "three";
import { ControlCalidadSTL } from "@/components/ControlCalidadSTL";
import { VisorPesoJoyeria } from "@/components/VisorPesoJoyeria";
import { registrarEvento } from "@/lib/analytics";
import { repararMalla, revisarMalla } from "@/lib/aurum-ai-3d/calidad";
import { exportarSTL, nombreBase } from "@/lib/aurum-ai-3d/malla";
import type { OpcionesRelieve } from "@/lib/aurum-ai-3d/relieve";
import { analizarZonasRelieve } from "@/lib/aurum-ai-3d/vision/analizar-imagen.functions";
import type { MapaProfundidad } from "@/lib/aurum-ai-3d/profundidad";
import type { Zona } from "@/lib/aurum-ai-3d/zonas";
import { supabase } from "@/integrations/supabase/client";

/** Píxeles del lado mayor. Más resolución apenas añade detalle y pesa mucho más. */
const RESOLUCION = 420;

const INICIALES: OpcionesRelieve = { tamanoMm: 30, relieveMm: 4, baseMm: 1.2, volumen: 0.6, detalle: 0.6, invertir: false, talladoMm: 0.4, pulido: 0.5 };

const CONTROLES = [
  { clave: "tamanoMm", nombre: "Tamaño (lado mayor)", min: 5, max: 100, paso: 1, unidad: "mm" },
  { clave: "relieveMm", nombre: "Altura del relieve", min: 0.5, max: 15, paso: 0.1, unidad: "mm" },
  { clave: "baseMm", nombre: "Grosor mínimo (base)", min: 0.5, max: 6, paso: 0.1, unidad: "mm" },
  { clave: "volumen", nombre: "Volumen redondeado", min: 0, max: 1, paso: 0.05, unidad: "" },
  { clave: "detalle", nombre: "Líneas finas", min: 0, max: 1, paso: 0.05, unidad: "" },
  { clave: "pulido", nombre: "Pulido", min: 0, max: 1, paso: 0.05, unidad: "" },
  { clave: "talladoMm", nombre: "Esculpido por sombras", min: 0, max: 1.5, paso: 0.1, unidad: "mm" },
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

/** Imagen para Gemini: sobre gris, porque JPEG pintaría de negro la transparencia. */
function prepararParaGemini(recorte: HTMLCanvasElement) {
  const canvas = document.createElement("canvas");
  canvas.width = recorte.width;
  canvas.height = recorte.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo preparar la imagen.");
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(recorte, 0, 0);
  return canvas.toDataURL("image/jpeg", 0.9).split(",")[1]!;
}

type Pieza = { geometria: THREE.BufferGeometry; reparada: boolean; piezasDescartadas: number; coberturaZonas: number };

type Props = {
  recorte: { canvas: HTMLCanvasElement; url: string } | null;
  nombre: string | undefined;
  tolerancia: number;
  onTolerancia: (valor: number) => void;
  onElegir: (archivo: File | null) => void;
  zonas: Zona[];
  onZonas: (zonas: Zona[]) => void;
  profundidad: MapaProfundidad | null;
  onProfundidad: (mapa: MapaProfundidad | null) => void;
  aviso: string;
};

export function ModoRelieve({ recorte, nombre, tolerancia, onTolerancia, onElegir, zonas, onZonas, profundidad, onProfundidad, aviso }: Props) {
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

  const [opciones, setOpciones] = useState(INICIALES);
  const [pieza, setPieza] = useState<Pieza | null>(null);
  const [calculando, setCalculando] = useState<{ fraccion: number; etapa: string } | null>(null);
  const [conSesion, setConSesion] = useState<boolean | null>(null);
  const [analizando, setAnalizando] = useState(false);
  const [mensajeGemini, setMensajeGemini] = useState("");

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setConSesion(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((_evento, sesion) => setConSesion(Boolean(sesion)));
    return () => data.subscription.unsubscribe();
  }, []);

  const analizar = async () => {
    if (!recorte || analizando) return;
    setAnalizando(true);
    setMensajeGemini("Gemini está separando los elementos y decidiendo sus alturas. Puede tardar un minuto…");
    try {
      const resultado = await analizarZonasRelieve({ data: { imagenBase64: prepararParaGemini(recorte.canvas), mimeType: "image/jpeg" } });
      onZonas(resultado.zonas);
      setMensajeGemini(`Gemini separó ${resultado.zonas.length} elementos (${resultado.modelo}). Puedes ajustar su altura abajo.`);
    } catch (fallo) {
      setMensajeGemini(fallo instanceof Error ? fallo.message : "No se pudo analizar la imagen con Gemini.");
    } finally {
      setAnalizando(false);
    }
  };

  const cambiarNivel = (indice: number, nivel: number) => onZonas(zonas.map((z, i) => (i === indice ? { ...z, nivel } : z)));
  const [error, setError] = useState("");

  // Se espera a que el control deje de moverse antes de recalcular, en segundo plano.
  useEffect(() => {
    setPieza(null);
    setError("");
    setCalculando(null);
    if (!recorte) return;
    let worker: Worker | null = null;
    const fallar = (mensaje: string) => { setError(mensaje); setCalculando(null); };
    setCalculando({ fraccion: 0, etapa: "Preparando el relieve" });
    const espera = window.setTimeout(() => {
      try {
        const pixeles = leerPixeles(recorte.canvas);
        worker = new Worker(new URL("../workers/aurum-relieve.worker.ts", import.meta.url), { type: "module" });
        worker.onmessage = (event) => {
          const datos = event.data;
          if (datos.type === "avance") { setCalculando({ fraccion: datos.fraccion, etapa: datos.etapa }); return; }
          if (datos.type === "error") { fallar(datos.mensaje); return; }
          const geometria = new THREE.BufferGeometry();
          geometria.setAttribute("position", new THREE.BufferAttribute(datos.posiciones, 3));
          geometria.setIndex(new THREE.BufferAttribute(datos.indices, 1));
          geometria.computeVertexNormals();
          setPieza({ geometria, reparada: false, piezasDescartadas: datos.piezasDescartadas, coberturaZonas: datos.coberturaZonas });
          setCalculando(null);
        };
        worker.onerror = () => fallar("No se pudo crear el relieve.");
        worker.postMessage({ rgba: pixeles.data, ancho: pixeles.width, alto: pixeles.height, opciones: { ...opciones, zonas, profundidad: profundidad ?? undefined } });
      } catch (fallo) {
        fallar(fallo instanceof Error ? fallo.message : "No se pudo crear el relieve.");
      }
    }, 350);
    return () => { window.clearTimeout(espera); worker?.terminate(); };
  }, [recorte, opciones, zonas, profundidad]);

  const informe = useMemo(() => (pieza ? revisarMalla(pieza.geometria) : null), [pieza]);
  const archivo = useMemo(
    () => (pieza ? new File([exportarSTL(pieza.geometria)], `${nombreBase(nombre)}-relieve-${opciones.tamanoMm}mm.stl`, { type: "model/stl" }) : null),
    // Las opciones ya regeneran la pieza.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pieza, nombre],
  );

  const reparar = () => {
    if (!pieza) return;
    try { setPieza({ ...pieza, geometria: repararMalla(pieza.geometria), reparada: true }); }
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
      <p className="text-sm leading-6 text-white/65">Crea una medalla o dije con la espalda plana a partir de tu imagen. No descarga el modelo ni necesita WebGPU. Sin Gemini, la altura se estima con las luces y sombras de la foto.</p>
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
              <label htmlFor={`relieve-${clave}`} className="mt-3 block text-xs text-white/60">{etiqueta}: {unidad ? `${opciones[clave]} ${unidad}` : `${Math.round((opciones[clave] ?? 0) * 100)} %`}</label>
              <input id={`relieve-${clave}`} type="range" min={min} max={max} step={paso} value={opciones[clave]} onChange={(event) => setOpciones((actual) => ({ ...actual, [clave]: Number(event.target.value) }))} className="w-full accent-[#d8bd7b]" />
            </div>
          ))}
          <label className="mt-3 flex min-h-11 items-center gap-2 text-sm text-white/75">
            <input type="checkbox" checked={opciones.invertir} onChange={(event) => setOpciones((actual) => ({ ...actual, invertir: event.target.checked }))} className="size-4 accent-[#d8bd7b]" />
            Las zonas oscuras quedan altas
          </label>
          <div className="mt-3 rounded-xl border border-[#d8bd7b]/25 bg-[#d8bd7b]/[.06] p-3 text-xs leading-5 text-white/70">
            {profundidad
              ? <><p role="status">Volumen guiado por la IA de profundidad.</p><button type="button" onClick={() => onProfundidad(null)} className="min-h-11 underline">Quitar la profundidad</button></>
              : <button type="button" onClick={estimarProfundidad} disabled={!recorte || estimando !== ""} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#d8bd7b] px-4 text-sm font-semibold text-[#17160f] disabled:opacity-45">
                  {estimando ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Sparkles className="size-4" aria-hidden="true" />}Mejorar volumen con IA
                </button>}
            <p className="mt-2 text-white/50" role="status">{estimando || errorProfundidad || "Calcula qué está delante y qué detrás. Se ejecuta en tu equipo y la primera vez descarga entre 27 y 99 MB."}</p>
          </div>
          <div className="mt-3 rounded-xl border border-[#d8bd7b]/25 bg-[#d8bd7b]/[.06] p-3 text-xs leading-5 text-white/70">
            {conSesion === false
              ? <p><a href="/auth?next=/herramientas-publicas/aurum-ai-3d" className="font-semibold text-[#ead6a3] underline">Inicia sesión</a> para que Gemini decida la altura de cada elemento.</p>
              : <button type="button" onClick={() => void analizar()} disabled={!recorte || !conSesion || analizando} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#d8bd7b]/45 px-4 text-sm font-semibold text-[#ead6a3] disabled:opacity-45">
                  {analizando ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Sparkles className="size-4" aria-hidden="true" />}{analizando ? "Gemini analizando…" : "Definir alturas con Gemini"}
                </button>}
            <p className="mt-2 text-white/50">Al usar Gemini, tu imagen recortada se envía a Google, que en su capa gratuita puede usarla para mejorar sus productos.</p>
            {mensajeGemini && <p className="mt-2" role="status">{mensajeGemini}</p>}
            {zonas.length > 0 && <>
              <button type="button" onClick={() => { onZonas([]); setMensajeGemini(""); }} className="mt-2 min-h-11 underline">Quitar las alturas de Gemini</button>
              <ul className="max-h-60 overflow-y-auto pr-1">
                {zonas.map((zona, indice) => <li key={indice} className="mt-2">
                  <label htmlFor={`relieve-zona-${indice}`}>{zona.nombre}: {Math.round(zona.nivel * 100)} %</label>
                  <input id={`relieve-zona-${indice}`} type="range" min={0} max={1} step={0.05} value={zona.nivel} onChange={(event) => cambiarNivel(indice, Number(event.target.value))} className="w-full accent-[#d8bd7b]" />
                </li>)}
              </ul>
            </>}
          </div>
        </div>
        <div className="min-h-64 overflow-hidden rounded-xl border border-white/10 bg-[#171815] p-2">
          {archivo ? <VisorPesoJoyeria compacto modoEscultura archivoInicial={archivo} /> : <div role="status" className="flex h-full min-h-60 items-center justify-center p-6 text-center text-sm text-white/45">{calculando ? <span><LoaderCircle className="mx-auto size-6 animate-spin" aria-hidden="true" /><span className="mt-2 block">{calculando.etapa} · {Math.round(calculando.fraccion * 100)} %</span></span> : error || aviso || "Aquí aparecerá tu relieve."}</div>}
        </div>
      </div>
      {pieza && pieza.piezasDescartadas > 0 && <p className="text-sm text-amber-300">Se descartaron {pieza.piezasDescartadas} partes separadas del cuerpo principal. Si eran del diseño, únelas en la imagen o baja la limpieza de fondo.</p>}
      {pieza && zonas.length > 0 && pieza.coberturaZonas <= 0.1 && <p className="text-sm text-amber-300">Las zonas de Gemini no coinciden con la pieza; se usaron las luces y sombras.</p>}
      {opciones.baseMm < 0.8 && <p className="text-sm text-amber-300">Con menos de 0,8 mm de grosor la pieza puede no llenar en fundición.</p>}
      {informe && <ControlCalidadSTL informe={informe} onReparar={reparar} reparada={pieza?.reparada ?? false} />}
      {archivo && <button type="button" onClick={descargar} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#d8bd7b] px-4 py-3 text-sm font-semibold text-[#17160f]"><Download className="size-4" aria-hidden="true" /> {informe?.valida ? "Descargar STL del relieve" : "Descargar sin reparar"}</button>}
    </div>
  );
}
