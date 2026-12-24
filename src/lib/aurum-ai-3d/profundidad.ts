/**
 * Preparación de la imagen para Depth Anything V2 y lectura de su resultado.
 * Sin DOM ni ONNX, para poder probarlo.
 */

/** `datos` crece hacia la cámara: cuanto mayor, más cerca. */
export type MapaProfundidad = { datos: Float32Array; ancho: number; alto: number };

const LADO = 518;
/** El modelo trabaja con bloques de 14 píxeles. */
const BLOQUE = 14;
const MEDIA = [0.485, 0.456, 0.406];
const DESVIO = [0.229, 0.224, 0.225];
const GRIS = 128;

/** Redimensiona, pone la transparencia sobre gris y normaliza en orden [3, alto, ancho]. */
export function prepararProfundidad(rgba: Uint8ClampedArray, ancho: number, alto: number) {
  const escala = LADO / Math.max(ancho, alto);
  const w = Math.max(BLOQUE, Math.round((ancho * escala) / BLOQUE) * BLOQUE);
  const h = Math.max(BLOQUE, Math.round((alto * escala) / BLOQUE) * BLOQUE);
  const datos = new Float32Array(3 * w * h);
  const color = (x: number, y: number, canal: number) => {
    const i = (y * ancho + x) * 4;
    const a = rgba[i + 3]! / 255;
    return rgba[i + canal]! * a + GRIS * (1 - a);
  };
  for (let y = 0; y < h; y += 1) {
    const fy = Math.max(0, Math.min(alto - 1, ((y + 0.5) * alto) / h - 0.5));
    const y0 = Math.floor(fy), y1 = Math.min(alto - 1, y0 + 1), dy = fy - y0;
    for (let x = 0; x < w; x += 1) {
      const fx = Math.max(0, Math.min(ancho - 1, ((x + 0.5) * ancho) / w - 0.5));
      const x0 = Math.floor(fx), x1 = Math.min(ancho - 1, x0 + 1), dx = fx - x0;
      for (let c = 0; c < 3; c += 1) {
        const valor =
          (color(x0, y0, c) * (1 - dx) + color(x1, y0, c) * dx) * (1 - dy) +
          (color(x0, y1, c) * (1 - dx) + color(x1, y1, c) * dx) * dy;
        datos[c * w * h + y * w + x] = (valor / 255 - MEDIA[c]!) / DESVIO[c]!;
      }
    }
  }
  return { datos, ancho: w, alto: h };
}

/**
 * Lleva el mapa a la rejilla del relieve y lo ajusta a 0–1 usando solo la pieza.
 * Se ignora el 2 % extremo para que un píxel suelto no aplaste el resto.
 */
export function ajustarProfundidad(mapa: MapaProfundidad, mascara: Uint8Array, ancho: number, alto: number): Float32Array {
  const salida = new Float32Array(ancho * alto);
  const valores: number[] = [];
  for (let y = 0; y < alto; y += 1) {
    const fy = Math.max(0, Math.min(mapa.alto - 1, ((y + 0.5) * mapa.alto) / alto - 0.5));
    const y0 = Math.floor(fy), y1 = Math.min(mapa.alto - 1, y0 + 1), dy = fy - y0;
    for (let x = 0; x < ancho; x += 1) {
      const i = y * ancho + x;
      if (!mascara[i]) continue;
      const fx = Math.max(0, Math.min(mapa.ancho - 1, ((x + 0.5) * mapa.ancho) / ancho - 0.5));
      const x0 = Math.floor(fx), x1 = Math.min(mapa.ancho - 1, x0 + 1), dx = fx - x0;
      const en = (px: number, py: number) => mapa.datos[py * mapa.ancho + px]!;
      salida[i] = (en(x0, y0) * (1 - dx) + en(x1, y0) * dx) * (1 - dy) + (en(x0, y1) * (1 - dx) + en(x1, y1) * dx) * dy;
      valores.push(salida[i]!);
    }
  }
  valores.sort((a, b) => a - b);
  const bajo = valores[Math.floor(valores.length * 0.02)] ?? 0;
  const rango = (valores[Math.floor(valores.length * 0.98)] ?? 1) - bajo;
  for (let i = 0; i < salida.length; i += 1) {
    if (mascara[i]) salida[i] = rango > 1e-6 ? Math.max(0, Math.min(1, (salida[i]! - bajo) / rango)) : 0.5;
  }
  return salida;
}
