import * as ort from "onnxruntime-web/webgpu";
import { borrarModeloGuardado, descargarModelo } from "../lib/aurum-ai-3d/descarga";
import { prepararProfundidad } from "../lib/aurum-ai-3d/profundidad";

/** Depth Anything V2 Small (Apache-2.0). */
const BASE = "https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/main/onnx/";

export type EntradaProfundidad = { rgba: Uint8ClampedArray; ancho: number; alto: number };

async function estimar(entrada: ReturnType<typeof prepararProfundidad>, proveedor: "webgpu" | "wasm") {
  const [archivo, megas] = proveedor === "webgpu" ? ["model.onnx", 99] as const : ["model_quantized.onnx", 27] as const;
  let ultimo = 0;
  const modelo = await descargarModelo(BASE + archivo, new AbortController().signal, (bytes) => {
    if (Date.now() - ultimo < 200) return;
    ultimo = Date.now();
    self.postMessage({ type: "avance", mensaje: `Descargando la IA de profundidad: ${Math.round(bytes / 1048576)} de ${megas} MB (solo la primera vez)` });
  });
  self.postMessage({ type: "avance", mensaje: "Estimando la profundidad en tu equipo…" });
  const sesion = await ort.InferenceSession.create(modelo, { executionProviders: [proveedor], graphOptimizationLevel: "all" });
  try {
    const tensor = new ort.Tensor("float32", entrada.datos, [1, 3, entrada.alto, entrada.ancho]);
    const salida = (await sesion.run({ [sesion.inputNames[0]!]: tensor }))[sesion.outputNames[0]!]!;
    const [alto, ancho] = salida.dims.slice(-2) as [number, number];
    const datos = new Float32Array((await salida.getData()) as Float32Array);
    if (!datos.every(Number.isFinite)) throw new Error("El modelo devolvió valores no válidos.");
    return { datos, ancho, alto };
  } finally {
    await sesion.release();
  }
}

self.onmessage = async (event: MessageEvent<EntradaProfundidad>) => {
  try {
    const { rgba, ancho, alto } = event.data;
    const entrada = prepararProfundidad(rgba, ancho, alto);
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown> } }).gpu;
    let mapa = null;
    if (await gpu?.requestAdapter()) {
      // Si la GPU falla, se usa la versión ligera en el procesador.
      mapa = await estimar(entrada, "webgpu").catch(() => null);
    }
    mapa ??= await estimar(entrada, "wasm");
    self.postMessage({ type: "listo", mapa }, { transfer: [mapa.datos.buffer] });
  } catch (error) {
    // Un archivo guardado dañado fallaría siempre: se descarga de nuevo la próxima vez.
    await borrarModeloGuardado();
    self.postMessage({ type: "error", mensaje: error instanceof Error ? error.message : "No se pudo estimar la profundidad." });
  }
};
