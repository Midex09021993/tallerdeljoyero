/// <reference lib="webworker" />
type SmoothRequest = { positions: ArrayBuffer; indices: ArrayBuffer; iterations: number };
const scope = self as DedicatedWorkerGlobalScope;

scope.onmessage = async (event: MessageEvent<SmoothRequest>) => {
  const positions = new Float32Array(event.data.positions);
  const indices = new Uint32Array(event.data.indices);
  const vertexCount = positions.length / 3;
  const neighbors = Array.from({ length: vertexCount }, () => new Set<number>());

  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i]!, b = indices[i + 1]!, c = indices[i + 2]!;
    neighbors[a]!.add(b); neighbors[a]!.add(c);
    neighbors[b]!.add(a); neighbors[b]!.add(c);
    neighbors[c]!.add(a); neighbors[c]!.add(b);
  }

  let current = new Float32Array(positions);
  let next = new Float32Array(positions.length);
  const pass = (factor: number) => {
    for (let vertex = 0; vertex < vertexCount; vertex += 1) {
      const adjacent = neighbors[vertex]!;
      const offset = vertex * 3;
      if (adjacent.size === 0) {
        next[offset] = current[offset]!;
        next[offset + 1] = current[offset + 1]!;
        next[offset + 2] = current[offset + 2]!;
        continue;
      }
      let x = 0, y = 0, z = 0;
      for (const neighbor of adjacent) {
        const n = neighbor * 3;
        x += current[n]!; y += current[n + 1]!; z += current[n + 2]!;
      }
      const count = adjacent.size;
      next[offset] = current[offset]! + factor * (x / count - current[offset]!);
      next[offset + 1] = current[offset + 1]! + factor * (y / count - current[offset + 1]!);
      next[offset + 2] = current[offset + 2]! + factor * (z / count - current[offset + 2]!);
    }
    const swap = current; current = next; next = swap;
  };

  for (let iteration = 0; iteration < event.data.iterations; iteration += 1) {
    // Tres fases suaves: limpieza inicial, estabilización y acabado.
    // La fuerza aumenta gradualmente para no destruir los rasgos de golpe.
    const phase = iteration < 16 ? 0 : iteration < 32 ? 1 : 2;
    const lambda = phase === 0 ? 0.28 : phase === 1 ? 0.34 : 0.38;
    const mu = phase === 0 ? -0.29 : phase === 1 ? -0.35 : -0.39;
    pass(lambda);
    pass(mu);
    const progress = Math.round(((iteration + 1) / event.data.iterations) * 100);
    // Enviar una copia de la malla en hitos progresivos. El worker conserva
    // sus buffers y la interfaz puede actualizar el visor sin esperar al final.
    if ((iteration + 1) % 3 === 0 || iteration === event.data.iterations - 1) {
      const preview = current.slice();
      scope.postMessage(
        { type: "preview", progress, positions: preview.buffer },
        [preview.buffer],
      );
    }
    // Ceder el hilo del worker permite cancelar sin bloquear el mensaje.
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
  scope.postMessage(
    { type: "done", positions: current.buffer, indices: indices.buffer },
    [current.buffer, indices.buffer],
  );
};
