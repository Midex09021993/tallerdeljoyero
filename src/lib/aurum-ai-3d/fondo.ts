/**
 * Vuelve transparente el fondo liso conectado con los bordes de la imagen.
 * Modifica `rgba` y devuelve la fracción de píxeles que siguen visibles.
 */
export function quitarFondo(rgba: Uint8ClampedArray, ancho: number, alto: number, tolerancia: number): number {
  const total = ancho * alto;
  const borde: number[] = [];
  for (let x = 0; x < ancho; x += 1) borde.push(x, (alto - 1) * ancho + x);
  for (let y = 1; y < alto - 1; y += 1) borde.push(y * ancho, y * ancho + ancho - 1);

  // Si la imagen ya trae el fondo transparente, se respeta tal cual.
  const transparentes = borde.filter((i) => rgba[i * 4 + 3]! < 16).length;
  if (transparentes < borde.length * 0.5) {
    const mediana = (canal: number) => {
      const valores = borde.map((i) => rgba[i * 4 + canal]!).sort((a, b) => a - b);
      return valores[Math.floor(valores.length / 2)]!;
    };
    const fondo = [mediana(0), mediana(1), mediana(2)] as const;
    const esFondo = (i: number) =>
      Math.abs(rgba[i * 4]! - fondo[0]) <= tolerancia &&
      Math.abs(rgba[i * 4 + 1]! - fondo[1]) <= tolerancia &&
      Math.abs(rgba[i * 4 + 2]! - fondo[2]) <= tolerancia;

    const visitado = new Uint8Array(total);
    const cola = new Int32Array(total);
    let inicio = 0, fin = 0;
    const encolar = (i: number) => {
      if (visitado[i] || !esFondo(i)) return;
      visitado[i] = 1;
      cola[fin++] = i;
    };
    borde.forEach(encolar);
    while (inicio < fin) {
      const i = cola[inicio++]!;
      rgba[i * 4 + 3] = 0;
      const x = i % ancho;
      if (x > 0) encolar(i - 1);
      if (x + 1 < ancho) encolar(i + 1);
      if (i >= ancho) encolar(i - ancho);
      if (i + ancho < total) encolar(i + ancho);
    }
  }

  let visibles = 0;
  for (let i = 0; i < total; i += 1) if (rgba[i * 4 + 3]! > 8) visibles += 1;
  return visibles / total;
}
