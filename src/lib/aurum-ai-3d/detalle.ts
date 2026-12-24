import * as THREE from "three";

/** Distancia de la cámara de TripoSR, en unidades del modelo. */
const DISTANCIA_CAMARA = 1.9;

export type FotoDetalle = { rgba: Uint8ClampedArray; ancho: number; alto: number };

const limitar = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n));
const transicion = (a: number, b: number, x: number) => {
  const t = limitar((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Promedio en ventana cuadrada que solo cuenta los píxeles de la pieza. */
function desenfocar(valor: Float32Array, peso: Float32Array, ancho: number, alto: number, radio: number) {
  const a = ancho + 1;
  const suma = new Float64Array(a * (alto + 1));
  const cuenta = new Float64Array(a * (alto + 1));
  for (let y = 0; y < alto; y += 1) {
    for (let x = 0; x < ancho; x += 1) {
      const i = y * ancho + x, s = (y + 1) * a + x + 1;
      suma[s] = valor[i]! * peso[i]! + suma[s - 1]! + suma[s - a]! - suma[s - a - 1]!;
      cuenta[s] = peso[i]! + cuenta[s - 1]! + cuenta[s - a]! - cuenta[s - a - 1]!;
    }
  }
  const salida = new Float32Array(valor.length);
  for (let y = 0; y < alto; y += 1) {
    const y0 = Math.max(0, y - radio), y1 = Math.min(alto, y + radio + 1);
    for (let x = 0; x < ancho; x += 1) {
      const x0 = Math.max(0, x - radio), x1 = Math.min(ancho, x + radio + 1);
      const n = cuenta[y1 * a + x1]! - cuenta[y0 * a + x1]! - cuenta[y1 * a + x0]! + cuenta[y0 * a + x0]!;
      const t = suma[y1 * a + x1]! - suma[y0 * a + x1]! - suma[y1 * a + x0]! + suma[y0 * a + x0]!;
      salida[y * ancho + x] = n > 0 ? t / n : 0;
    }
  }
  return salida;
}

/** Líneas y surcos de la foto en el rango -1..1 (negativo = surco oscuro). */
function mapaDeDetalle({ rgba, ancho, alto }: FotoDetalle) {
  const luz = new Float32Array(ancho * alto);
  const mascara = new Float32Array(ancho * alto);
  for (let i = 0; i < luz.length; i += 1) {
    mascara[i] = rgba[i * 4 + 3]! > 127 ? 1 : 0;
    luz[i] = (0.299 * rgba[i * 4]! + 0.587 * rgba[i * 4 + 1]! + 0.114 * rgba[i * 4 + 2]!) / 255;
  }
  const lado = Math.max(ancho, alto);
  const fino = desenfocar(luz, mascara, ancho, alto, Math.max(1, Math.round(lado / 500)));
  const amplio = desenfocar(luz, mascara, ancho, alto, Math.max(3, Math.round(lado / 45)));
  const detalle = new Float32Array(luz.length);
  const magnitudes: number[] = [];
  for (let i = 0; i < luz.length; i += 1) {
    if (!mascara[i]) continue;
    detalle[i] = fino[i]! - amplio[i]!;
    if (i % 3 === 0) magnitudes.push(Math.abs(detalle[i]!));
  }
  magnitudes.sort((x, y) => x - y);
  const referencia = Math.max(0.03, magnitudes[Math.floor(magnitudes.length * 0.96)] ?? 0);
  // Cerca de la silueta el fondo contamina la luz: el detalle se atenúa.
  const interior = desenfocar(mascara, new Float32Array(mascara.length).fill(1), ancho, alto, Math.max(2, Math.round(lado / 90)));
  for (let i = 0; i < detalle.length; i += 1) {
    detalle[i] = limitar(detalle[i]! / referencia, -1, 1) * mascara[i]! * transicion(0.55, 0.95, interior[i]!);
  }
  return { detalle, mascara };
}

/** Suavizado de Taubin: quita el grano de la rejilla sin encoger la pieza. */
function alisar(posiciones: Float32Array, indices: ArrayLike<number>, pasadas: number) {
  const n = posiciones.length / 3;
  const suma = new Float32Array(n * 3);
  const vecinos = new Float32Array(n);
  for (let pasada = 0; pasada < pasadas * 2; pasada += 1) {
    const factor = pasada % 2 === 0 ? 0.5 : -0.53;
    suma.fill(0);
    vecinos.fill(0);
    for (let i = 0; i < indices.length; i += 3) {
      for (let k = 0; k < 3; k += 1) {
        const a = indices[i + k]!, b = indices[i + ((k + 1) % 3)]!;
        for (let eje = 0; eje < 3; eje += 1) {
          suma[a * 3 + eje]! += posiciones[b * 3 + eje]!;
          suma[b * 3 + eje]! += posiciones[a * 3 + eje]!;
        }
        vecinos[a]! += 1;
        vecinos[b]! += 1;
      }
    }
    for (let v = 0; v < n; v += 1) {
      if (!vecinos[v]) continue;
      for (let eje = 0; eje < 3; eje += 1) {
        const i = v * 3 + eje;
        posiciones[i]! += factor * (suma[i]! / vecinos[v]! - posiciones[i]!);
      }
    }
  }
}

/**
 * Talla en el frente de la escultura las líneas visibles en la foto, que el
 * modelo de IA suaviza. La cámara mira desde +Z. `profundidad` va en las mismas
 * unidades que la geometría. No cambia la topología ni modifica la original.
 */
export function esculpirDetalle(
  geometria: THREE.BufferGeometry,
  foto: FotoDetalle,
  profundidad: number,
): THREE.BufferGeometry {
  const resultado = geometria.clone();
  if (profundidad <= 0) return resultado;
  const posicion = resultado.getAttribute("position") as THREE.BufferAttribute;
  const posiciones = posicion.array as Float32Array;
  alisar(posiciones, resultado.getIndex()!.array, 3);
  resultado.computeVertexNormals();
  const normales = resultado.getAttribute("normal") as THREE.BufferAttribute;
  const { detalle, mascara } = mapaDeDetalle(foto);
  const { ancho, alto } = foto;

  // Encaja la proyección de la malla con el recuadro que ocupa el objeto en la foto.
  let px0 = ancho, px1 = 0, py0 = alto, py1 = 0;
  for (let i = 0; i < mascara.length; i += 1) {
    if (!mascara[i]) continue;
    const x = i % ancho, y = Math.floor(i / ancho);
    px0 = Math.min(px0, x); px1 = Math.max(px1, x + 1);
    py0 = Math.min(py0, y); py1 = Math.max(py1, y + 1);
  }
  const total = posicion.count;
  const u = new Float32Array(total), v = new Float32Array(total);
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (let i = 0; i < total; i += 1) {
    const lejania = DISTANCIA_CAMARA - posicion.getZ(i);
    u[i] = posicion.getX(i) / lejania;
    v[i] = posicion.getY(i) / lejania;
    u0 = Math.min(u0, u[i]!); u1 = Math.max(u1, u[i]!);
    v0 = Math.min(v0, v[i]!); v1 = Math.max(v1, v[i]!);
  }
  if (px1 <= px0 || u1 <= u0 || v1 <= v0) return resultado;

  const xy = (i: number) => [
    limitar(px0 + ((u[i]! - u0) / (u1 - u0)) * (px1 - px0) - 0.5, 0, ancho - 1),
    limitar(py0 + ((v1 - v[i]!) / (v1 - v0)) * (py1 - py0) - 0.5, 0, alto - 1),
  ] as const;

  // Solo se talla la superficie visible desde la cámara, no la que queda detrás.
  const CELDAS = 128;
  const frente = new Float32Array(CELDAS * CELDAS).fill(-Infinity);
  const celda = (i: number) => {
    const [x, y] = xy(i);
    return Math.floor((y / alto) * CELDAS) * CELDAS + Math.floor((x / ancho) * CELDAS);
  };
  for (let i = 0; i < total; i += 1) {
    if (normales.getZ(i) <= 0) continue;
    const c = celda(i);
    frente[c] = Math.max(frente[c]!, posicion.getZ(i));
  }

  const desplazamiento = new Float32Array(total);
  for (let i = 0; i < total; i += 1) {
    const peso = transicion(0.1, 0.55, normales.getZ(i)) * (1 - transicion(0.04, 0.09, frente[celda(i)]! - posicion.getZ(i)));
    if (!(peso > 0)) continue;
    const [x, y] = xy(i);
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const x1 = Math.min(ancho - 1, x0 + 1), y1 = Math.min(alto - 1, y0 + 1);
    const tx = x - x0, ty = y - y0;
    const d =
      (detalle[y0 * ancho + x0]! * (1 - tx) + detalle[y0 * ancho + x1]! * tx) * (1 - ty) +
      (detalle[y1 * ancho + x0]! * (1 - tx) + detalle[y1 * ancho + x1]! * tx) * ty;
    desplazamiento[i] = d * peso * profundidad;
  }
  for (let i = 0; i < total; i += 1) {
    const d = desplazamiento[i]!;
    posiciones[i * 3]! += normales.getX(i) * d;
    posiciones[i * 3 + 1]! += normales.getY(i) * d;
    posiciones[i * 3 + 2]! += normales.getZ(i) * d;
  }
  posicion.needsUpdate = true;
  resultado.computeVertexNormals();
  return resultado;
}
