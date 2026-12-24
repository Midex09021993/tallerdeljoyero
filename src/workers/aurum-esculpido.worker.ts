import { esculpir, type EntradaEsculpido } from "../lib/aurum-ai-3d/esculpido";

self.onmessage = (event: MessageEvent<EntradaEsculpido>) => {
  const resultado = esculpir(event.data, ({ fraccion, etapa }) =>
    self.postMessage({ type: "avance", fraccion, etapa }),
  );
  // La malla sin afinar puede devolver los mismos índices: se copian para transferirlos.
  const posiciones = resultado.posiciones.slice();
  const indices = resultado.indices.slice();
  self.postMessage({ type: "listo", posiciones, indices }, { transfer: [posiciones.buffer, indices.buffer] });
};
