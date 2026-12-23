const CACHE = "aurum-ai-3d-modelo-v1";

/**
 * Descarga un archivo del modelo y lo guarda en la Cache API, para no repetir
 * cientos de MB en cada visita. Si no hay caché o no queda espacio, descarga sin guardar.
 */
export async function descargarModelo(
  url: string,
  signal: AbortSignal,
  alAvanzar: (bytes: number) => void,
): Promise<ArrayBuffer> {
  const cache = typeof caches === "undefined" ? null : await caches.open(CACHE).catch(() => null);
  const guardado = await cache?.match(url);
  if (guardado) {
    const datos = await guardado.arrayBuffer();
    alAvanzar(datos.byteLength);
    return datos;
  }

  const pedir = async () => {
    const respuesta = await fetch(url, { signal });
    if (!respuesta.ok || !respuesta.body) {
      throw new Error("No se pudieron descargar los archivos del modelo. Inténtalo de nuevo más tarde.");
    }
    let recibidos = 0;
    const contador = new TransformStream<Uint8Array, Uint8Array>({
      transform(trozo, control) {
        recibidos += trozo.byteLength;
        alAvanzar(recibidos);
        control.enqueue(trozo);
      },
    });
    return new Response(respuesta.body.pipeThrough(contador));
  };

  if (cache) {
    try {
      await cache.put(url, await pedir());
      const nuevo = await cache.match(url);
      if (nuevo) return await nuevo.arrayBuffer();
    } catch (error) {
      if (signal.aborted) throw error;
    }
  }
  return (await pedir()).arrayBuffer();
}

export async function borrarModeloGuardado(): Promise<void> {
  if (typeof caches !== "undefined") await caches.delete(CACHE).catch(() => false);
}
