import { useEffect, useMemo, useRef, useState } from "react";
import { Download, ImagePlus, LoaderCircle, ShieldCheck, Sparkles, Ruler, Clipboard, FileUp, ExternalLink } from "lucide-react";
import * as ort from "onnxruntime-web/webgpu";
import * as THREE from "three";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { ControlCalidadSTL } from "@/components/ControlCalidadSTL";
import { repararMalla, revisarMalla, soldar } from "@/lib/aurum-ai-3d/calidad";
import { VisorPesoJoyeria } from "@/components/VisorPesoJoyeria";
import { registrarEvento } from "@/lib/analytics";
import type { FotoEscultura } from "@/lib/aurum-ai-3d/esculpido";
import { borrarModeloGuardado, descargarModelo } from "@/lib/aurum-ai-3d/descarga";
import { quitarFondo } from "@/lib/aurum-ai-3d/fondo";
import { muestrearVolumen, RADIO } from "@/lib/aurum-ai-3d/muestreo";
import { conservarCuerpoPrincipal, exportarSTL, extraerSuperficie, nombreBase } from "@/lib/aurum-ai-3d/malla";
import { analizarImagenAurum, type AnalisisVisionAurum } from "@/lib/aurum-ai-3d/vision/analizar-imagen.functions";

const MODEL_BASE = "https://huggingface.co/cgb/triposr-onnx-webgpu/resolve/main/";
const CELDAS = 80;
const LOTE = 8192;
const MAXIMO_REVISION = 1_500_000;
const UMBRAL = 25;
const LADO_MAXIMO_IMAGEN = 1024;
const MB_MODELO = 485;

type Stage = "idle" | "loading" | "preparing" | "generating" | "meshing" | "done" | "error";

/** Reduce la imagen y le quita el fondo. El resultado es lo que recibe el modelo. */
function recortarFondo(image: HTMLImageElement, tolerancia: number): HTMLCanvasElement {
  const reduccion = Math.min(1, LADO_MAXIMO_IMAGEN / Math.max(image.naturalWidth, image.naturalHeight));
  const source = document.createElement("canvas");
  source.width = Math.max(1, Math.round(image.naturalWidth * reduccion));
  source.height = Math.max(1, Math.round(image.naturalHeight * reduccion));
  const sourceCtx = source.getContext("2d", { willReadFrequently: true });
  if (!sourceCtx) throw new Error("No se pudo leer la imagen.");
  sourceCtx.drawImage(image, 0, 0, source.width, source.height);
  const pixels = sourceCtx.getImageData(0, 0, source.width, source.height);
  if (quitarFondo(pixels.data, source.width, source.height, tolerancia) < 0.005) {
    throw new Error("No quedó ningún objeto visible. Baja la limpieza de fondo o usa otra imagen.");
  }
  sourceCtx.putImageData(pixels, 0, 0);
  return source;
}

function prepareImage(source: HTMLCanvasElement): ort.Tensor {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const sourceCtx = source.getContext("2d", { willReadFrequently: true });
  if (!ctx || !sourceCtx) throw new Error("El navegador no pudo preparar la imagen.");
  const pixels = sourceCtx.getImageData(0, 0, source.width, source.height);

  let minX = source.width, minY = source.height, maxX = -1, maxY = -1;
  for (let y = 0; y < source.height; y += 1) {
    for (let x = 0; x < source.width; x += 1) {
      if (pixels.data[(y * source.width + x) * 4 + 3]! > 8) {
        minX = Math.min(minX, x); minY = Math.min(minY, y);
        maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
      }
    }
  }
  if (maxX < minX || maxY < minY) throw new Error("La imagen está vacía o es transparente.");
  const w = maxX - minX + 1, h = maxY - minY + 1;
  const side = Math.max(w, h) / 0.85;
  const crop = document.createElement("canvas");
  crop.width = 512; crop.height = 512;
  const cropCtx = crop.getContext("2d", { willReadFrequently: true });
  if (!cropCtx) throw new Error("No se pudo preparar la imagen.");
  cropCtx.fillStyle = "rgb(128,128,128)";
  cropCtx.fillRect(0, 0, 512, 512);
  const scale = 512 / side;
  const dw = w * scale, dh = h * scale;
  const temp = document.createElement("canvas");
  temp.width = w; temp.height = h;
  const tempCtx = temp.getContext("2d", { willReadFrequently: true });
  if (!tempCtx) throw new Error("No se pudo recortar la imagen.");
  tempCtx.putImageData(sourceCtx.getImageData(minX, minY, w, h), 0, 0);
  cropCtx.drawImage(temp, (512 - dw) / 2, (512 - dh) / 2, dw, dh);
  ctx.drawImage(crop, 0, 0);
  const data = ctx.getImageData(0, 0, 512, 512).data;
  const rgb = new Float32Array(3 * 512 * 512);
  for (let i = 0; i < 512 * 512; i += 1) {
    rgb[i] = data[i * 4]! / 255;
    rgb[512 * 512 + i] = data[i * 4 + 1]! / 255;
    rgb[2 * 512 * 512 + i] = data[i * 4 + 2]! / 255;
  }
  return new ort.Tensor("float32", rgb, [1, 3, 512, 512]);
}

function samplePlane(plane: Float32Array, channel: number, x: number, y: number): number {
  // El decodificador espera coordenadas normalizadas a [-1, 1]; la rejilla
  // geométrica se consulta dentro del radio original de TripoSR (0.87).
  const nx = Math.max(-1, Math.min(1, x / RADIO));
  const ny = Math.max(-1, Math.min(1, y / RADIO));
  const fx = Math.max(0, Math.min(63, ((nx + 1) * 64 - 1) / 2));
  const fy = Math.max(0, Math.min(63, ((ny + 1) * 64 - 1) / 2));
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const x1 = Math.min(63, x0 + 1), y1 = Math.min(63, y0 + 1);
  const dx = fx - x0, dy = fy - y0;
  const at = (yy: number, xx: number) => plane[channel * 4096 + yy * 64 + xx]!;
  return (at(y0, x0) * (1 - dx) + at(y0, x1) * dx) * (1 - dy)
    + (at(y1, x0) * (1 - dx) + at(y1, x1) * dx) * dy;
}

type Report = (stage: Stage, message: string, progress?: number) => void;

function comprobarCancelado(signal: AbortSignal) {
  if (signal.aborted) throw new DOMException("Generación cancelada.", "AbortError");
}

async function reconstruct(source: HTMLCanvasElement, factor: number, report: Report, signal: AbortSignal) {
  report("loading", "Comprobando WebGPU…");
  if (!("gpu" in navigator)) throw new Error("Este navegador no ofrece WebGPU. Prueba Chrome o Edge actualizado en un equipo compatible.");
  const adapter = await (navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown> } }).gpu?.requestAdapter();
  if (!adapter) throw new Error("No se encontró una GPU compatible con WebGPU.");

  const recibidos = [0, 0, 0];
  let ultimoAviso = 0;
  const descargar = (nombre: string, posicion: number) =>
    descargarModelo(MODEL_BASE + nombre, signal, (bytes) => {
      recibidos[posicion] = bytes;
      const ahora = Date.now();
      if (ahora - ultimoAviso < 150) return;
      ultimoAviso = ahora;
      const mb = recibidos.reduce((suma, n) => suma + n, 0) / (1024 * 1024);
      report("loading", `Cargando el modelo: ${mb.toFixed(0)} de unos ${MB_MODELO} MB. Solo se descarga la primera vez.`, Math.min(99, (mb / MB_MODELO) * 100));
    });
  const [graph, weights, decoder] = await Promise.all([
    descargar("triplane_q8.onnx", 0),
    descargar("triplane_q8.onnx.data", 1),
    descargar("decoder.onnx", 2),
  ]);
  comprobarCancelado(signal);
  report("preparing", "Iniciando el modelo en tu GPU…");
  const input = prepareImage(source);

  let triplaneSession: ort.InferenceSession | null = null;
  let decoderSession: ort.InferenceSession | null = null;
  try {
    try {
      triplaneSession = await ort.InferenceSession.create(graph, {
        executionProviders: ["webgpu"],
        externalData: [{ path: "triplane_q8.onnx.data", data: new Uint8Array(weights) }],
        graphOptimizationLevel: "all",
      });
      decoderSession = await ort.InferenceSession.create(decoder, {
        executionProviders: ["webgpu"],
        graphOptimizationLevel: "all",
      });
    } catch (error) {
      // Un archivo guardado dañado fallaría siempre: se descarga de nuevo la próxima vez.
      await borrarModeloGuardado();
      throw error;
    }
    comprobarCancelado(signal);
    report("generating", "La GPU está reconstruyendo la forma 3D. Puede tardar varios minutos…");
    const inputName = triplaneSession.inputNames[0];
    const outputName = triplaneSession.outputNames[0];
    if (!inputName || !outputName) throw new Error("El modelo de reconstrucción no contiene entradas o salidas válidas.");
    const encoded = await triplaneSession.run({ [inputName]: input });
    const planesTensor = encoded[outputName];
    if (!planesTensor) throw new Error("El modelo no devolvió los planos 3D esperados.");
    const planes = planesTensor.data as Float32Array;
    const planoXY = planes.subarray(0, 40 * 4096);
    const planoXZ = planes.subarray(40 * 4096, 80 * 4096);
    const planoYZ = planes.subarray(80 * 4096, 120 * 4096);

    const sesion = decoderSession;
    const decoderInputName = sesion.inputNames[0];
    const densityName = sesion.outputNames.find((name) => name.toLowerCase().includes("density")) ?? sesion.outputNames[0];
    if (!decoderInputName || !densityName) throw new Error("El decodificador no tiene entradas o salidas válidas.");

    const consultar = async (puntos: Float32Array) => {
      comprobarCancelado(signal);
      const n = puntos.length / 3;
      const features = new Float32Array(n * 120);
      for (let p = 0; p < n; p += 1) {
        const x = puntos[p * 3]!, y = puntos[p * 3 + 1]!, z = puntos[p * 3 + 2]!;
        const row = p * 120;
        for (let c = 0; c < 40; c += 1) {
          features[row + c] = samplePlane(planoXY, c, x, y);
          features[row + 40 + c] = samplePlane(planoXZ, c, x, z);
          features[row + 80 + c] = samplePlane(planoYZ, c, y, z);
        }
      }
      const decoded = await sesion.run({ [decoderInputName]: new ort.Tensor("float32", features, [n, 120]) });
      const densityTensor = decoded[densityName];
      if (!densityTensor) throw new Error("El decodificador no devolvió densidad.");
      return densityTensor.data as Float32Array;
    };

    const { campo, lado, nivel } = await muestrearVolumen(consultar, {
      celdas: CELDAS,
      factor,
      umbral: UMBRAL,
      lote: LOTE,
      alAvanzar: (fraccion) => report("generating", `Calculando el volumen: ${Math.round(fraccion * 100)} %`, fraccion * 100),
    });

    report("meshing", "Extrayendo y limpiando la superficie 3D…");
    let surface = extraerSuperficie(campo, lado, nivel);
    // Si la superficie supera el límite de triángulos, se toma un punto de cada dos.
    if (!surface && factor > 1) {
      const mitad = (lado + 1) >> 1;
      const reducido = new Float32Array(mitad ** 3);
      for (let z = 0; z < mitad; z += 1)
        for (let y = 0; y < mitad; y += 1)
          for (let x = 0; x < mitad; x += 1)
            reducido[x + y * mitad + z * mitad * mitad] = campo[2 * x + 2 * y * lado + 2 * z * lado * lado]!;
      surface = extraerSuperficie(reducido, mitad, nivel);
    }
    if (!surface) throw new Error("No se encontró una superficie utilizable. Prueba una imagen con el objeto más aislado y revisa la vista del recorte.");
    // En escultura se preservan todos los componentes: los detalles pequeños pueden ser legítimos.
    // El control de calidad informa después de las piezas desconectadas, sin borrarlas a ciegas.
    const limpia = conservarCuerpoPrincipal(surface, { conservarTodos: true });
    surface.dispose();
    return limpia;
  } finally {
    await triplaneSession?.release();
    await decoderSession?.release();
  }
}

function enMilimetros(geometria: THREE.BufferGeometry, dimensionMm: number) {
  geometria.computeBoundingBox();
  const medidas = geometria.boundingBox!.getSize(new THREE.Vector3());
  const factor = dimensionMm / Math.max(medidas.x, medidas.y, medidas.z);
  return geometria.clone().scale(factor, factor, factor);
}

type Malla = {
  id: number;
  nombre: string;
  original: THREE.BufferGeometry;
  refinada: THREE.BufferGeometry | null;
  reparada: THREE.BufferGeometry | null;
  fragmentosEliminados: number;
  /** Recorte usado al generar; de él salen las líneas que se tallan. */
  foto: FotoEscultura;
};

export function GeneradorSTLIA() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [recorte, setRecorte] = useState<{ canvas: HTMLCanvasElement; url: string } | null>(null);
  const [recorteFallido, setRecorteFallido] = useState(false);
  const [detalle, setDetalle] = useState(3);
  const [tolerancia, setTolerancia] = useState(38);
  const [stage, setStage] = useState<Stage>("idle");
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState("La imagen se procesa en tu navegador; no se envía a un servicio de generación.");
  const [malla, setMalla] = useState<Malla | null>(null);
  const [analisisVision, setAnalisisVision] = useState<AnalisisVisionAurum | null>(null);
  const [analizandoVision, setAnalizandoVision] = useState(false);
  const [refining, setRefining] = useState(false);
  const [dimensionTexto, setDimensionTexto] = useState("20");
  const [dimensionMm, setDimensionMm] = useState(20);
  const [tallaMm, setTallaMm] = useState(1);
  // Valor aplicado: se actualiza cuando el control deja de moverse.
  const [tallaAplicada, setTallaAplicada] = useState(1);
  const [esculpida, setEsculpida] = useState<{ base: THREE.BufferGeometry; geometria: THREE.BufferGeometry } | null>(null);
  const [esculpiendo, setEsculpiendo] = useState<{ fraccion: number; etapa: string } | null>(null);
  const [modo, setModo] = useState<"imagen" | "texto">("imagen");
  const [instruccionCAD, setInstruccionCAD] = useState("Crea una escultura orgánica 3D a partir de esta descripción. Puede representar un rostro humano, una mano, una figura, un animal, una flor, una hoja, un relieve o una forma abstracta. Construye una geometría sólida, continua y coherente, con superficies limpias, volúmenes bien definidos y sin partes flotantes. No incluyas joyas, anillos, diamantes, piedras, engastes ni alojamientos para gemas. Usa milímetros, define una dimensión total de 25 mm y exporta una malla STL cerrada.");
  const [archivoCAD, setArchivoCAD] = useState<File | null>(null);
  const [mallaCAD, setMallaCAD] = useState<{ geometria: THREE.BufferGeometry; reparada: boolean } | null>(null);
  const [mensajeCAD, setMensajeCAD] = useState("Genera el CAD con el agente Text-to-CAD y trae aquí el STL para revisarlo.");
  const abortRef = useRef<AbortController | null>(null);
  const cancelRefineRef = useRef<(() => void) | null>(null);
  const contadorRef = useRef(0);
  const busy = ["loading", "preparing", "generating", "meshing"].includes(stage);
  const dimensionValida = Number.isFinite(Number(dimensionTexto)) && Number(dimensionTexto) >= 3 && Number(dimensionTexto) <= 80;

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);
  useEffect(() => () => { abortRef.current?.abort(); cancelRefineRef.current?.(); }, []);

  // Vista del recorte: permite corregir el fondo antes de gastar minutos de GPU.
  useEffect(() => {
    if (!previewUrl) return;
    let vigente = true;
    setRecorteFallido(false);
    const image = new Image();
    image.src = previewUrl;
    image.decode()
      .then(() => {
        if (!vigente) return;
        const canvas = recortarFondo(image, tolerancia);
        setRecorte({ canvas, url: canvas.toDataURL("image/png") });
      })
      .catch((error: unknown) => {
        if (!vigente) return;
        setRecorte(null);
        setRecorteFallido(true);
        setMessage(error instanceof Error ? error.message : "No se pudo leer la imagen.");
      });
    return () => { vigente = false; };
  }, [previewUrl, tolerancia]);

  useEffect(() => {
    const espera = window.setTimeout(() => {
      setTallaAplicada(tallaMm);
      setMalla((actual) => (actual?.reparada ? { ...actual, reparada: null } : actual));
    }, 400);
    return () => window.clearTimeout(espera);
  }, [tallaMm]);

  // Esculpido por etapas en segundo plano. Se repite si cambia la base, el tamaño o la profundidad.
  const base = malla ? malla.refinada ?? malla.original : null;
  const foto = malla?.foto;
  useEffect(() => {
    setEsculpida(null);
    setEsculpiendo(null);
    if (!base || !foto || tallaAplicada <= 0 || refining) return;
    base.computeBoundingBox();
    const medidas = base.boundingBox!.getSize(new THREE.Vector3());
    const porMm = Math.max(medidas.x, medidas.y, medidas.z) / dimensionMm;
    const posiciones = new Float32Array(base.getAttribute("position").array);
    const indices = new Uint32Array(base.getIndex()!.array);
    const worker = new Worker(new URL("../workers/aurum-esculpido.worker.ts", import.meta.url), { type: "module" });
    setEsculpiendo({ fraccion: 0, etapa: "Preparando el esculpido" });
    worker.onmessage = (event: MessageEvent<{ type: string; fraccion: number; etapa: string; posiciones: Float32Array; indices: Uint32Array }>) => {
      if (event.data.type !== "listo") {
        setEsculpiendo({ fraccion: event.data.fraccion, etapa: event.data.etapa });
        return;
      }
      const geometria = new THREE.BufferGeometry();
      geometria.setAttribute("position", new THREE.BufferAttribute(event.data.posiciones, 3));
      geometria.setIndex(new THREE.BufferAttribute(event.data.indices, 1));
      geometria.computeVertexNormals();
      setEsculpida({ base, geometria: geometria.center() });
      setMalla((actual) => (actual?.reparada ? { ...actual, reparada: null } : actual));
      setEsculpiendo(null);
      worker.terminate();
    };
    worker.onerror = () => {
      setEsculpiendo(null);
      setMessage("No se pudo esculpir. Se muestra la forma sin esculpir.");
      worker.terminate();
    };
    worker.postMessage({ posiciones, indices, foto, profundidad: tallaAplicada * porMm }, [posiciones.buffer, indices.buffer]);
    return () => worker.terminate();
  }, [base, foto, dimensionMm, tallaAplicada, refining]);
  const geometria = malla ? malla.reparada ?? (esculpida?.base === base ? esculpida!.geometria : base) : null;
  // El control se hace sobre la geometría ya escalada a milímetros.
  const informe = useMemo(() => {
    if (!geometria) return null;
    const escalada = enMilimetros(geometria, dimensionMm);
    const resultado = revisarMalla(escalada);
    escalada.dispose();
    return resultado;
  }, [geometria, dimensionMm]);
  const archivoSTL = useMemo(() => {
    if (!geometria || !malla) return null;
    const sufijo = malla.reparada ? "-reparada" : esculpida ? "-esculpida" : malla.refinada ? "-refinada" : "";
    return new File([exportarSTL(geometria, dimensionMm)], `${malla.nombre}${sufijo}-${dimensionMm}mm.stl`, { type: "model/stl" });
  }, [geometria, malla, dimensionMm, esculpida]);

  const cambiarDimension = (texto: string) => {
    setDimensionTexto(texto);
    const valor = Number(texto);
    if (Number.isFinite(valor) && valor >= 3 && valor <= 80) {
      setDimensionMm(valor);
      setMalla((actual) => (actual?.reparada ? { ...actual, reparada: null } : actual));
    }
  };

  const importarSTLCAD = async (next: File | null) => {
    if (!next) return;
    if (!/\.stl$/i.test(next.name) && next.type !== "model/stl" && next.type !== "application/sla") { setMensajeCAD("Selecciona un archivo STL exportado desde Text-to-CAD."); return; }
    if (next.size > 100 * 1024 * 1024) { setMensajeCAD("El STL debe pesar 100 MB o menos."); return; }
    registrarEvento("tool_started", { tool_id: "stl", mode: "text_cad_import" });
    setArchivoCAD(next); setMallaCAD(null); setMensajeCAD("STL importado. Revisando la malla…");
    try {
      const leida = new STLLoader().parse(await next.arrayBuffer());
      if (leida.getAttribute("position").count / 3 > MAXIMO_REVISION) {
        leida.dispose();
        setMensajeCAD("STL importado. Es demasiado pesado para revisarlo aquí: compruébalo en tu software CAD.");
        return;
      }
      setMallaCAD({ geometria: soldar(leida), reparada: false });
      leida.dispose();
      setMensajeCAD("STL revisado. Las medidas se leen en milímetros.");
      registrarEvento("tool_completed", { tool_id: "stl", mode: "text_cad_import" });
    } catch {
      setMensajeCAD("No se pudo leer el STL.");
    }
  };

  const informeCAD = useMemo(() => (mallaCAD ? revisarMalla(mallaCAD.geometria) : null), [mallaCAD]);
  const archivoCADReparado = useMemo(() => {
    if (!mallaCAD?.reparada || !archivoCAD) return null;
    return new File([exportarSTL(mallaCAD.geometria)], `${nombreBase(archivoCAD.name)}-reparada.stl`, { type: "model/stl" });
  }, [mallaCAD, archivoCAD]);

  const repararCAD = () => {
    if (!mallaCAD) return;
    try { setMallaCAD({ geometria: repararMalla(mallaCAD.geometria), reparada: true }); }
    catch { setMensajeCAD("No se pudo reparar la malla. Corrígela en tu software CAD."); }
  };

  const reparar = () => {
    if (!geometria || refining) return;
    try {
      const reparada = repararMalla(geometria);
      setMalla((actual) => (actual ? { ...actual, reparada } : actual));
    } catch {
      setMessage("No se pudo reparar la malla. Corrígela en tu software CAD.");
    }
  };

  const copiarInstruccionCAD = async () => {
    try { await navigator.clipboard.writeText(instruccionCAD); setMensajeCAD("Instrucción copiada. Pégala en el agente Text-to-CAD para generar el modelo."); }
    catch { setMensajeCAD("No se pudo copiar automáticamente. Selecciona y copia el texto manualmente."); }
  };

  const chooseFile = (next: File | null) => {
    if (!next || busy) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(next.type)) { setMessage("Usa una imagen PNG, JPG o WebP."); return; }
    if (next.size > 15 * 1024 * 1024) { setMessage("La imagen debe pesar 15 MB o menos."); return; }
    cancelRefineRef.current?.();
    setFile(next); setPreviewUrl(URL.createObjectURL(next)); setRecorte(null); setMalla(null); setAnalisisVision(null); setStage("idle");
    setMessage("Imagen cargada. Revisa en el recorte que solo quede tu pieza.");
  };

  const potenciarGeneracion = async () => {
    if (!recorte || busy || analizandoVision) return;
    setAnalizandoVision(true);
    setAnalisisVision(null);
    setMessage("Gemini está analizando la forma, los relieves y las zonas ambiguas de la referencia…");
    try {
      const dataUrl = recorte.canvas.toDataURL("image/jpeg", 0.86);
      const separador = dataUrl.indexOf(",");
      if (separador < 0) throw new Error("No se pudo preparar la imagen para Gemini.");
      const analisis = await analizarImagenAurum({
        data: { imagenBase64: dataUrl.slice(separador + 1), mimeType: "image/jpeg" },
      });
      setAnalisisVision(analisis);
      setMessage("Análisis visual de Gemini completado. La ficha está lista para orientar la siguiente etapa del pipeline geométrico.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo analizar la imagen con Gemini.");
    } finally {
      setAnalizandoVision(false);
    }
  };

  const generate = async () => {
    if (!recorte || busy) return;
    registrarEvento("tool_started", { tool_id: "stl", mode: "image" });
    cancelRefineRef.current?.();
    const controller = new AbortController();
    abortRef.current = controller;
    setMalla(null);
    setStage("loading");
    try {
      const { geometria: result, fragmentosEliminados } = await reconstruct(recorte.canvas, detalle, (nextStage, nextMessage, nextProgress) => {
        setStage(nextStage); setMessage(nextMessage); setProgress(nextProgress ?? null);
      }, controller.signal);
      // TripoSR usa Z-up; el visor y los STL de AURUM LAB trabajan con Y-up.
      result.rotateX(-Math.PI / 2);
      // La cara que muestra la foto apunta a +X: se gira hacia la cámara (+Z).
      result.rotateY(-Math.PI / 2);
      const ctx = recorte.canvas.getContext("2d", { willReadFrequently: true })!;
      const pixeles = ctx.getImageData(0, 0, recorte.canvas.width, recorte.canvas.height);
      const foto = { rgba: pixeles.data, ancho: pixeles.width, alto: pixeles.height };
      contadorRef.current += 1;
      setMalla({ id: contadorRef.current, nombre: nombreBase(file?.name), original: result, refinada: null, reparada: null, fragmentosEliminados, foto });
      setStage("done");
      registrarEvento("tool_completed", { tool_id: "stl", mode: "image" });
      setMessage("Modelo generado en tu equipo. Puedes cambiar el tamaño sin volver a generarlo.");
    } catch (error) {
      if (controller.signal.aborted) {
        setStage("idle");
        setMessage("Generación cancelada.");
      } else {
        setStage("error");
        setMessage(error instanceof Error ? error.message : "No se pudo generar el modelo.");
      }
    } finally {
      setProgress(null);
    }
  };

  const refineSculpture = async () => {
    if (!malla || refining) return;
    const base = malla.original;
    const positions = new Float32Array(base.getAttribute("position").array);
    const indices = new Uint32Array(base.getIndex()!.array);
    const topologia = new Uint32Array(indices);
    const aplicar = (buffer: ArrayBuffer) => {
      const refinada = new THREE.BufferGeometry();
      refinada.setAttribute("position", new THREE.BufferAttribute(new Float32Array(buffer), 3));
      refinada.setIndex(new THREE.BufferAttribute(topologia, 1));
      refinada.computeVertexNormals();
      setMalla((actual) => (actual?.id === malla.id ? { ...actual, refinada, reparada: null } : actual));
    };
    setRefining(true);
    setMessage("Preparando tres etapas de refinamiento progresivo. Puedes detener el proceso cuando quieras…");
    const worker = new Worker(new URL("../workers/aurum-sculpt-smooth.worker.ts", import.meta.url), { type: "module" });
    try {
      const result = await new Promise<ArrayBuffer>((resolve, reject) => {
        cancelRefineRef.current = () => reject(new DOMException("Refinamiento cancelado.", "AbortError"));
        worker.onmessage = (event: MessageEvent<{ type: string; progress?: number; positions?: ArrayBuffer }>) => {
          if (event.data.type === "preview" && event.data.positions) {
            // En mallas grandes, redibujar cada etapa bloquearía la pantalla.
            if (topologia.length < 450_000) aplicar(event.data.positions);
            setProgress(event.data.progress ?? 0);
            setMessage("Refinamiento multietapa en directo… " + (event.data.progress ?? 0) + "%");
          } else if (event.data.type === "done" && event.data.positions) resolve(event.data.positions);
        };
        worker.onerror = () => reject(new Error("Falló el proceso en segundo plano."));
        worker.postMessage({ positions: positions.buffer, indices: indices.buffer, iterations: 48 }, [positions.buffer, indices.buffer]);
      });
      aplicar(result);
      setMessage("Las tres etapas de refinamiento terminaron. La versión original permanece intacta.");
    } catch (error) {
      setMessage(error instanceof DOMException && error.name === "AbortError" ? "Refinamiento detenido. Se conserva el avance y la versión original." : "No se pudo refinar la malla. Se conserva la original.");
    } finally {
      worker.terminate();
      cancelRefineRef.current = null;
      setRefining(false);
      setProgress(null);
    }
  };

  const downloadFile = (target: File | null) => {
    if (!target) return;
    const url = URL.createObjectURL(target);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = target.name;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const descargarOriginal = () => {
    if (!malla) return;
    downloadFile(new File([exportarSTL(malla.original.clone().center(), dimensionMm)], `${malla.nombre}-${dimensionMm}mm.stl`, { type: "model/stl" }));
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 text-white">
      <div className="rounded-2xl border border-[#d8bd7b]/25 bg-[#11120f] p-5 sm:p-7">
        <div className="flex items-start gap-3">
          <div className="grid size-12 shrink-0 place-items-center rounded-xl border border-[#d8bd7b]/25 bg-[#d8bd7b]/10 text-[#d8bd7b]"><Sparkles className="size-6" /></div>
          <div><h2 className="text-xl font-semibold">AURUM AI 3D · Escultura digital</h2><p className="mt-1 text-sm leading-6 text-white/60">Convierte una imagen de referencia en una malla 3D local o prepara una instrucción escultórica para CAD.</p></div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-black/20 p-1">
          <button type="button" onClick={() => setModo("imagen")} className={`min-h-11 rounded-lg px-3 text-sm font-semibold transition ${modo === "imagen" ? "bg-[#d8bd7b] text-[#17160f]" : "text-white/65 hover:bg-white/5"}`}>Imagen a escultura 3D</button>
          <button type="button" onClick={() => setModo("texto")} className={`min-h-11 rounded-lg px-3 text-sm font-semibold transition ${modo === "texto" ? "bg-[#d8bd7b] text-[#17160f]" : "text-white/65 hover:bg-white/5"}`}>Importar STL de CAD</button>
        </div>
        {modo === "imagen" ? <><div className="mt-5 grid gap-4 md:grid-cols-[1fr_1.1fr]">
          <div
            className="rounded-xl border border-dashed border-white/20 bg-black/20 p-4"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => { event.preventDefault(); chooseFile(event.dataTransfer.files[0] ?? null); }}
          >
            <label htmlFor="stl-image" className="flex min-h-44 cursor-pointer flex-col items-center justify-center gap-3 text-center">
              {previewUrl ? <img src={previewUrl} alt="Imagen de referencia" className="max-h-56 max-w-full rounded-lg object-contain" /> : <><ImagePlus className="size-9 text-[#d8bd7b]" /><span className="font-medium">Seleccionar o arrastrar imagen</span><span className="text-xs text-white/45">PNG, JPG o WebP · máximo 15 MB</span></>}
            </label>
            <input id="stl-image" type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={(event) => chooseFile(event.target.files?.[0] ?? null)} />
            {file && <p className="mt-3 break-all text-xs text-white/50">{file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB</p>}
            {previewUrl && <div className="mt-4">
              <p className="text-sm font-medium text-white/80">Recorte que verá la IA</p>
              <div className="mt-2 flex min-h-32 items-center justify-center rounded-lg bg-[#808080] p-2">
                {recorte ? <img src={recorte.url} alt="Objeto recortado sin fondo" className="max-h-40 max-w-full object-contain" /> : recorteFallido ? <span className="text-xs">Sin recorte</span> : <LoaderCircle className="size-5 animate-spin" />}
              </div>
              <label htmlFor="stl-tolerancia" className="mt-3 block text-xs text-white/60">Limpieza de fondo: {tolerancia}</label>
              <input id="stl-tolerancia" type="range" min={5} max={100} value={tolerancia} disabled={busy} onChange={(event) => setTolerancia(Number(event.target.value))} className="w-full accent-[#d8bd7b]" />
            </div>}
            <label htmlFor="stl-detalle" className="mt-4 block text-sm font-medium text-white/80">Detalle del STL</label>
            <select id="stl-detalle" value={detalle} disabled={busy} onChange={(event) => setDetalle(Number(event.target.value))} className="mt-2 h-11 w-full rounded-xl border border-white/15 bg-[#11120f] px-3 text-sm text-white">
              <option value={1}>Borrador (rápido)</option>
              <option value={2}>Alto (recomendado)</option>
              <option value={3}>Máximo (más lento y pesado)</option>
            </select>
            <label htmlFor="stl-dimension-mm" className="mt-4 flex items-center gap-2 text-sm font-medium text-white/80"><Ruler className="size-4 text-[#d8bd7b]" /> Dimensión mayor del modelo (mm)</label>
            <div className="mt-2 flex items-center gap-3">
              <input id="stl-dimension-mm" type="number" min={3} max={80} step={0.1} value={dimensionTexto} disabled={busy} aria-invalid={!dimensionValida} onChange={(event) => cambiarDimension(event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-black/25 px-3 text-sm text-white outline-none focus:border-[#d8bd7b] disabled:opacity-50" aria-describedby="stl-dimension-help" />
              <span className="text-sm text-white/50">mm</span>
            </div>
            <p id="stl-dimension-help" className="mt-1 text-xs leading-5 text-white/45">Escala uniformemente la dimensión más larga. Rango: 3–80 mm.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {([["Anillo o sello", 14], ["Dije", 20], ["Medalla", 28]] as const).map(([nombre, mm]) => <button key={nombre} type="button" disabled={busy} onClick={() => cambiarDimension(String(mm))} className="min-h-11 rounded-lg border border-white/15 px-3 text-xs font-semibold text-white/75 disabled:opacity-50">{nombre} · {mm} mm</button>)}
            </div>
            <label htmlFor="stl-talla" className="mt-4 block text-sm font-medium text-white/80">Esculpido por etapas: {tallaMm === 0 ? "desactivado" : `hasta ${tallaMm.toFixed(1)} mm`}</label>
            <input id="stl-talla" type="range" min={0} max={2} step={0.1} value={tallaMm} disabled={busy} onChange={(event) => setTallaMm(Number(event.target.value))} className="mt-1 w-full accent-[#d8bd7b]" />
            <p className="text-xs leading-5 text-white/45">Corrige el frente poco a poco comparando sus luces y sombras con tu foto. Funciona mejor con imágenes de un solo color y luz suave.</p>
            <button type="button" onClick={() => void potenciarGeneracion()} disabled={!recorte || busy || analizandoVision} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#d8bd7b]/45 bg-[#d8bd7b]/10 px-4 py-3 text-sm font-semibold text-[#ead6a3] transition hover:bg-[#d8bd7b]/20 disabled:cursor-not-allowed disabled:opacity-45">
              {analizandoVision ? <LoaderCircle className="size-4 animate-spin" /> : <Sparkles className="size-4" />}{analizandoVision ? "Gemini analizando…" : "Potenciar generación · Analizar con Gemini"}
            </button>
            <button type="button" onClick={generate} disabled={!recorte || busy || analizandoVision || !dimensionValida} className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#d8bd7b] px-4 py-3 text-sm font-semibold text-[#17160f] transition hover:bg-[#ead6a3] disabled:cursor-not-allowed disabled:opacity-45">
              {busy ? <LoaderCircle className="size-4 animate-spin" /> : <Sparkles className="size-4" />}{busy ? "Procesando en tu equipo…" : "Generar modelo 3D"}
            </button>
            {analisisVision && <div className="mt-3 rounded-xl border border-[#d8bd7b]/25 bg-[#d8bd7b]/[.06] p-3 text-xs leading-5 text-white/75">
              <div className="flex items-center justify-between gap-2"><span className="font-semibold text-[#ead6a3]">Diagnóstico visual Gemini</span><span className="text-white/45">{analisisVision.confianza} · {analisisVision.modelo}</span></div>
              <p className="mt-2"><strong>Objeto:</strong> {analisisVision.tipoObjeto}</p>
              <div className="mt-2 rounded-lg border border-[#d8bd7b]/20 bg-[#d8bd7b]/[.06] p-2">
                <p className="font-semibold text-[#ead6a3]">Perfil AURUM JEWELRY RELIEF · {analisisVision.tipoPieza}</p>
                <p className="mt-1">Posterior plana · Relieve frontal · Sin argolla ni contraargolla</p>
              </div>
              {analisisVision.componentes.length > 0 && <p className="mt-1"><strong>Componentes:</strong> {analisisVision.componentes.join(" · ")}</p>}
              {analisisVision.rasgosRelieve.length > 0 && <p className="mt-1"><strong>Relieves:</strong> {analisisVision.rasgosRelieve.join(" · ")}</p>}
              {analisisVision.riesgosReconstruccion.length > 0 && <p className="mt-1"><strong>Riesgos:</strong> {analisisVision.riesgosReconstruccion.join(" · ")}</p>}
              {analisisVision.estrategia.length > 0 && <p className="mt-1"><strong>Estrategia:</strong> {analisisVision.estrategia.join(" · ")}</p>}
              {analisisVision.limitaciones.length > 0 && <p className="mt-1 text-white/55"><strong>Limitaciones:</strong> {analisisVision.limitaciones.join(" · ")}</p>}
            </div>}
            {busy && <button type="button" onClick={() => abortRef.current?.abort()} className="mt-2 min-h-11 w-full rounded-xl border border-white/20 px-4 text-sm font-semibold text-white/75">Cancelar</button>}
          </div>
          <div className="min-h-64 overflow-hidden rounded-xl border border-white/10 bg-[#171815]">
            {malla && archivoSTL ? <div className="min-w-0 p-2 sm:p-3"><VisorPesoJoyeria key={malla.id} compacto modoEscultura archivoInicial={archivoSTL} /></div> : <div className="flex h-full min-h-64 flex-col items-center justify-center gap-3 p-6 text-center text-white/45"><Sparkles className="size-8 text-[#d8bd7b]/70" /><p className="max-w-xs text-sm">Aquí aparecerá la vista previa de tu escultura 3D.</p></div>}
          </div>
        </div>
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-white/10 bg-white/[.025] p-3 text-sm text-white/65" role="status" aria-live="polite">
          {busy ? <LoaderCircle className="mt-0.5 size-4 shrink-0 animate-spin text-[#d8bd7b]" /> : <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#d8bd7b]" />}
          <span>{message}</span>
        </div>
        {esculpiendo && <div role="status" className="mt-3 text-xs text-white/65">
          <p>{esculpiendo.etapa} · {Math.round(esculpiendo.fraccion * 100)} %</p>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-[#d8bd7b] transition-all" style={{ width: esculpiendo.fraccion * 100 + "%" }} /></div>
        </div>}
        {refining && progress !== null && <p className="mt-3 text-xs text-white/65">{progress < 34 ? "Etapa 1 · Limpieza de superficie" : progress < 67 ? "Etapa 2 · Estabilización de volumen" : "Etapa 3 · Acabado escultórico"} · {progress}%</p>}
        {progress !== null && <div role="progressbar" aria-label="Avance" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-[#d8bd7b] transition-all" style={{ width: progress + "%" }} /></div>}
        {malla && informe && <>
          <ControlCalidadSTL informe={informe} onReparar={reparar} reparada={malla.reparada !== null} />
          {malla.fragmentosEliminados > 0 && <p className="mt-2 text-xs text-white/55">Se eliminaron {malla.fragmentosEliminados} fragmentos sueltos.</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={refining ? () => cancelRefineRef.current?.() : refineSculpture} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#d8bd7b] px-4 py-3 text-sm font-semibold text-[#17160f]"><Sparkles className={refining ? "size-4 animate-pulse" : "size-4"} /> {refining ? "Detener refinamiento" : malla.refinada ? "Volver a refinar original" : "Refinar escultura"}</button>
            <button type="button" onClick={descargarOriginal} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/20 px-4 py-3 text-sm font-semibold text-white/75"><Download className="size-4" /> Descargar sin esculpir</button>
            <button type="button" onClick={() => downloadFile(archivoSTL)} disabled={esculpiendo !== null} className="disabled:opacity-50 inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#d8bd7b]/35 px-4 py-3 text-sm font-semibold text-[#e4ce94]"><Download className="size-4" /> {!informe.valida ? "Descargar sin reparar" : "Descargar STL"}</button>
          </div>
        </>}
        </> : <div className="mt-5 space-y-4">
          <div className="rounded-xl border border-amber-300/20 bg-amber-300/[.06] p-4 text-sm leading-6 text-white/75">
            <p className="font-semibold text-[#e5ca8a]">Cómo crear un modelo desde texto</p>
            <p className="mt-1">Esta página no genera modelos a partir de texto. Copia la instrucción, genera el modelo con Text-to-CAD y luego importa aquí el STL real.</p>
          </div>
          <label htmlFor="cad-text-prompt" className="block text-sm font-medium text-white/80">Describe la escultura y sus medidas</label>
          <textarea id="cad-text-prompt" value={instruccionCAD} onChange={(event) => setInstruccionCAD(event.target.value)} rows={6} className="w-full rounded-xl border border-white/15 bg-black/25 p-3 text-sm leading-6 text-white outline-none focus:border-[#d8bd7b]" placeholder="Describe la forma, proporciones, medidas y continuidad de la superficie..." />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void copiarInstruccionCAD()} disabled={!instruccionCAD.trim()} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#d8bd7b] px-4 py-3 text-sm font-semibold text-[#17160f] disabled:opacity-40"><Clipboard className="size-4" /> Copiar instrucción</button>
            <a href="https://www.texttocad.dev/" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#d8bd7b]/35 px-4 py-3 text-sm font-semibold text-[#e4ce94] hover:bg-[#d8bd7b]/10"><ExternalLink className="size-4" /> Abrir Text-to-CAD</a>
          </div>
          <div className="rounded-xl border border-dashed border-white/20 bg-black/20 p-4">
            <label htmlFor="cad-stl-upload" className="flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 text-center">
              <FileUp className="size-8 text-[#d8bd7b]" />
              <span className="font-medium">{archivoCAD ? archivoCAD.name : "Importar el STL generado"}</span>
              <span className="text-xs text-white/45">STL · máximo 100 MB</span>
            </label>
            <input id="cad-stl-upload" type="file" accept=".stl,model/stl,application/sla" className="sr-only" onChange={(event) => void importarSTLCAD(event.target.files?.[0] ?? null)} />
          </div>
          {informeCAD && <ControlCalidadSTL informe={informeCAD} onReparar={repararCAD} reparada={mallaCAD?.reparada ?? false} />}
          {archivoCADReparado && <button type="button" onClick={() => downloadFile(archivoCADReparado)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#d8bd7b]/35 px-4 py-3 text-sm font-semibold text-[#e4ce94]"><Download className="size-4" /> Descargar reparada</button>}
          {archivoCAD ? <div className="overflow-hidden rounded-xl border border-white/10 bg-[#171815] p-2"><VisorPesoJoyeria compacto archivoInicial={archivoCADReparado ?? archivoCAD} /></div> : <div className="rounded-xl border border-white/10 bg-[#171815] p-6 text-center text-sm text-white/45">Cuando importes el STL, aquí aparecerá el visualizador existente.</div>}
          <div role="status" aria-live="polite" className="rounded-xl border border-white/10 bg-white/[.025] p-3 text-sm text-white/65">{mensajeCAD}</div>
        </div>}
        <p className="mt-4 text-xs leading-5 text-white/40">{modo === "imagen" ? "Importante: el modo Imagen descarga aproximadamente 485 MB la primera vez y requiere Chrome o Edge con WebGPU compatible. " : "Importante: el modelo se genera con el agente Text-to-CAD y después se importa aquí. "}El STL no garantiza que la pieza sea fabricable. Verifica escala, espesor, cierre de malla y continuidad de la geometría en tu software CAD antes de fabricar.</p>
      </div>
    </div>
  );
}
