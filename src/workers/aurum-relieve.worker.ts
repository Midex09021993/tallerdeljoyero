import { generarRelieve, type OpcionesRelieve } from "../lib/aurum-ai-3d/relieve";

export type EntradaRelieve = { rgba: Uint8ClampedArray; ancho: number; alto: number; opciones: OpcionesRelieve };

self.onmessage = (event: MessageEvent<EntradaRelieve>) => {
  const { rgba, ancho, alto, opciones } = event.data;
  try {
    const geometria = generarRelieve(rgba, ancho, alto, opciones, ({ fraccion, etapa }) =>
      self.postMessage({ type: "avance", fraccion, etapa }),
    );
    const posiciones = new Float32Array(geometria.getAttribute("position").array);
    const indices = new Uint32Array(geometria.getIndex()!.array);
    const { piezasDescartadas, coberturaZonas } = geometria.userData;
    self.postMessage({ type: "listo", posiciones, indices, piezasDescartadas, coberturaZonas }, { transfer: [posiciones.buffer, indices.buffer] });
  } catch (error) {
    self.postMessage({ type: "error", mensaje: error instanceof Error ? error.message : "No se pudo crear el relieve." });
  }
};
