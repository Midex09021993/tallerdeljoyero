/**
 * Esculpido progresivo del frente de una malla a partir de la foto.
 *
 * Se estima la luz de la foto y se corrige la superficie, de menos a más
 * resolución, hasta que su sombreado se parezca al de la imagen ("forma a
 * partir del sombreado"). Sin DOM: se ejecuta en un Web Worker.
 */
import type { MapaProfundidad } from "./profundidad";
import { mapaRelieve } from "./relieve";
import type { Zona } from "./zonas";

/** Distancia de la cámara de TripoSR, en unidades del modelo. Mira desde +Z. */
export const DISTANCIA_CAMARA = 1.9;

export type FotoEscultura = { rgba: Uint8ClampedArray; ancho: number; alto: number };

export type EntradaEsculpido = {
  posiciones: Float32Array;
  indices: Uint32Array;
  foto: FotoEscultura;
  /** Corrección máxima, en unidades de la malla. */
  profundidad: number;
  /** El frente toma el detalle del modo relieve en vez del ajuste por sombras. */
  fusion?: { zonas?: Zona[] | undefined; profundidad?: MapaProfundidad | undefined; pulido?: number; fino?: boolean | undefined } | undefined;
};

export type SalidaEsculpido = { posiciones: Float32Array; indices: Uint32Array };

export type AvanceEsculpido = { fraccion: number; etapa: string };

const RESOLUCION = 512;
const RESOLUCION_FINA = 768;
const MAXIMO_FINO = 1_400_000;
/** Curvatura, en píxeles, a partir de la cual un triángulo se vuelve a partir. */
const UMBRAL_DETALLE = 0.12;
/** Lado, en píxeles, a partir del cual la forma la decide la IA y no la foto. */
const FRACCION_FORMA_GENERAL = 6;

const limitar = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n));
const transicion = (a: number, b: number, x: number) => {
  const t = limitar((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Promedio en ventana cuadrada contando solo los píxeles de la máscara. */
function desenfocar(valor: Float32Array, mascara: Float32Array, ancho: number, alto: number, radio: number) {
  const a = ancho + 1;
  const suma = new Float64Array(a * (alto + 1));
  const cuenta = new Float64Array(a * (alto + 1));
  for (let y = 0; y < alto; y += 1) {
    for (let x = 0; x < ancho; x += 1) {
      const i = y * ancho + x, s = (y + 1) * a + x + 1;
      suma[s] = valor[i]! * mascara[i]! + suma[s - 1]! + suma[s - a]! - suma[s - a - 1]!;
      cuenta[s] = mascara[i]! + cuenta[s - 1]! + cuenta[s - a]! - cuenta[s - a - 1]!;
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

/** Suavizado de Taubin: quita los escalones de la rejilla sin encoger la pieza. */
function alisar(posiciones: Float32Array, indices: Uint32Array, pasadas: number) {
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
    for (let i = 0; i < n * 3; i += 1) {
      const v = vecinos[(i / 3) | 0]!;
      if (v) posiciones[i]! += factor * (suma[i]! / v - posiciones[i]!);
    }
  }
}

export function normalesDeVertice(posiciones: Float32Array, indices: Uint32Array) {
  const normales = new Float32Array(posiciones.length);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i]! * 3, b = indices[i + 1]! * 3, c = indices[i + 2]! * 3;
    const ux = posiciones[b]! - posiciones[a]!, uy = posiciones[b + 1]! - posiciones[a + 1]!, uz = posiciones[b + 2]! - posiciones[a + 2]!;
    const vx = posiciones[c]! - posiciones[a]!, vy = posiciones[c + 1]! - posiciones[a + 1]!, vz = posiciones[c + 2]! - posiciones[a + 2]!;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const v of [a, b, c]) {
      normales[v]! += nx;
      normales[v + 1]! += ny;
      normales[v + 2]! += nz;
    }
  }
  for (let i = 0; i < normales.length; i += 3) {
    const l = Math.hypot(normales[i]!, normales[i + 1]!, normales[i + 2]!) || 1;
    normales[i]! /= l;
    normales[i + 1]! /= l;
    normales[i + 2]! /= l;
  }
  return normales;
}

/**
 * Parte en cuatro los triángulos del frente para que haya vértices donde tallar.
 * Los vecinos se dividen en dos o tres, así la malla sigue cerrada.
 */
export function afinarFrente(
  posiciones: Float32Array,
  indices: Uint32Array,
  maximoTriangulos = 600_000,
  /** Limita el afinado a los triángulos que lo necesiten. */
  hayDetalle?: (x: number, y: number, z: number) => boolean,
): SalidaEsculpido {
  const vertices = posiciones.length / 3;
  const normales = normalesDeVertice(posiciones, indices);
  const clave = (a: number, b: number) => (a < b ? a * vertices + b : b * vertices + a);
  const centro = (i: number, eje: number) =>
    (posiciones[indices[i]! * 3 + eje]! + posiciones[indices[i + 1]! * 3 + eje]! + posiciones[indices[i + 2]! * 3 + eje]!) / 3;
  const delFrente = (i: number) =>
    normales[indices[i]! * 3 + 2]! + normales[indices[i + 1]! * 3 + 2]! + normales[indices[i + 2]! * 3 + 2]! > 0.6 &&
    (!hayDetalle || hayDetalle(centro(i, 0), centro(i, 1), centro(i, 2)));
  let marcados = 0;
  for (let i = 0; i < indices.length; i += 3) if (delFrente(i)) marcados += 1;
  if (!marcados || indices.length / 3 + marcados * 3.2 > maximoTriangulos) return { posiciones, indices };

  const medios = new Map<number, number>();
  const nuevas: number[] = [];
  for (let i = 0; i < indices.length; i += 3) {
    if (!delFrente(i)) continue;
    for (let k = 0; k < 3; k += 1) {
      const a = indices[i + k]!, b = indices[i + ((k + 1) % 3)]!;
      const c = clave(a, b);
      if (medios.has(c)) continue;
      medios.set(c, vertices + nuevas.length / 3);
      for (let eje = 0; eje < 3; eje += 1) nuevas.push((posiciones[a * 3 + eje]! + posiciones[b * 3 + eje]!) / 2);
    }
  }
  const salida = new Float32Array(posiciones.length + nuevas.length);
  salida.set(posiciones);
  salida.set(nuevas, posiciones.length);

  const caras: number[] = [];
  for (let i = 0; i < indices.length; i += 3) {
    const v = [indices[i]!, indices[i + 1]!, indices[i + 2]!];
    const m = [0, 1, 2].map((k) => medios.get(clave(v[k]!, v[(k + 1) % 3]!)));
    const partidos = m.filter((x) => x !== undefined).length;
    if (partidos === 0) caras.push(v[0]!, v[1]!, v[2]!);
    else if (partidos === 3) {
      caras.push(v[0]!, m[0]!, m[2]!, m[0]!, v[1]!, m[1]!, m[2]!, m[1]!, v[2]!, m[0]!, m[1]!, m[2]!);
    } else {
      // Se gira el triángulo para que el primer lado partido sea a-b.
      let k = 0;
      while (!(m[k] !== undefined && (partidos === 1 || m[(k + 1) % 3] !== undefined))) k += 1;
      const a = v[k]!, b = v[(k + 1) % 3]!, c = v[(k + 2) % 3]!;
      const ab = m[k]!;
      if (partidos === 1) caras.push(a, ab, c, ab, b, c);
      else {
        const bc = m[(k + 1) % 3]!;
        caras.push(ab, b, bc, a, ab, bc, a, bc, c);
      }
    }
  }
  return { posiciones: salida, indices: Uint32Array.from(caras) };
}

/** Sistema lineal pequeño por eliminación de Gauss. */
function resolver(m: number[][], b: number[]) {
  const n = b.length;
  for (let c = 0; c < n; c += 1) {
    let p = c;
    for (let f = c + 1; f < n; f += 1) if (Math.abs(m[f]![c]!) > Math.abs(m[p]![c]!)) p = f;
    [m[c], m[p]] = [m[p]!, m[c]!];
    [b[c], b[p]] = [b[p]!, b[c]!];
    if (Math.abs(m[c]![c]!) < 1e-9) return null;
    for (let f = c + 1; f < n; f += 1) {
      const k = m[f]![c]! / m[c]![c]!;
      for (let j = c; j < n; j += 1) m[f]![j]! -= k * m[c]![j]!;
      b[f]! -= k * b[c]!;
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let f = n - 1; f >= 0; f -= 1) {
    let s = b[f]!;
    for (let j = f + 1; j < n; j += 1) s -= m[f]![j]! * x[j]!;
    x[f] = s / m[f]![f]!;
  }
  return x;
}

type Mapa = { ancho: number; alto: number; altura: Float32Array; objetivo: Float32Array; mascara: Float32Array };

function reducir({ ancho, alto, altura, objetivo, mascara }: Mapa, k: number): Mapa {
  if (k === 1) return { ancho, alto, altura, objetivo, mascara };
  const w = Math.ceil(ancho / k), h = Math.ceil(alto / k);
  const r: Mapa = { ancho: w, alto: h, altura: new Float32Array(w * h), objetivo: new Float32Array(w * h), mascara: new Float32Array(w * h) };
  const n = new Float32Array(w * h);
  for (let y = 0; y < alto; y += 1) {
    for (let x = 0; x < ancho; x += 1) {
      const i = y * ancho + x;
      if (!mascara[i]) continue;
      const j = Math.floor(y / k) * w + Math.floor(x / k);
      r.altura[j]! += altura[i]! / k;
      r.objetivo[j]! += objetivo[i]!;
      n[j]! += 1;
    }
  }
  for (let j = 0; j < n.length; j += 1) {
    if (!n[j]) continue;
    r.mascara[j] = 1;
    r.altura[j]! /= n[j]!;
    r.objetivo[j]! /= n[j]!;
  }
  return r;
}

/**
 * Ajusta la corrección `delta` (en píxeles) con descenso de gradiente Adam para
 * que la superficie altura + delta se sombree como la foto, sin rugosidad y sin
 * alejarse más de `limite` de la forma inicial.
 */
function optimizar(mapa: Mapa, delta: Float32Array, luz: number[], limite: number, iteraciones: number) {
  const { ancho, alto, altura, objetivo, mascara } = mapa;
  const [a0, lx, ly, lz] = luz as [number, number, number, number];
  const total = ancho * alto;
  const gradiente = new Float32Array(total);
  const m1 = new Float32Array(total), m2 = new Float32Array(total);
  const laplaciano = new Float32Array(total);
  for (let it = 1; it <= iteraciones; it += 1) {
    gradiente.fill(0);
    laplaciano.fill(0);
    for (let y = 1; y < alto; y += 1) {
      for (let x = 0; x + 1 < ancho; x += 1) {
        const i = y * ancho + x, dcha = i + 1, arriba = i - ancho;
        if (!mascara[i] || !mascara[dcha] || !mascara[arriba]) continue;
        const h = altura[i]! + delta[i]!;
        const p = altura[dcha]! + delta[dcha]! - h;
        const q = altura[arriba]! + delta[arriba]! - h;
        const l = Math.sqrt(1 + p * p + q * q);
        const punto = -lx * p - ly * q + lz;
        const residuo = a0 + punto / l - objetivo[i]!;
        const dp = residuo * (-lx / l - (punto * p) / (l * l * l));
        const dq = residuo * (-ly / l - (punto * q) / (l * l * l));
        gradiente[dcha]! += dp;
        gradiente[arriba]! += dq;
        gradiente[i]! -= dp + dq;
      }
    }
    for (let y = 1; y + 1 < alto; y += 1) {
      for (let x = 1; x + 1 < ancho; x += 1) {
        const i = y * ancho + x;
        if (mascara[i]) laplaciano[i] = delta[i - 1]! + delta[i + 1]! + delta[i - ancho]! + delta[i + ancho]! - 4 * delta[i]!;
      }
    }
    // Paso decreciente: primero avanza y al final asienta.
    const paso = 0.12 * (1 - (0.85 * it) / iteraciones);
    const c1 = 1 - 0.9 ** it, c2 = 1 - 0.99 ** it;
    for (let y = 1; y + 1 < alto; y += 1) {
      for (let x = 1; x + 1 < ancho; x += 1) {
        const i = y * ancho + x;
        if (!mascara[i]) continue;
        const g =
          gradiente[i]! +
          0.04 * (laplaciano[i - 1]! + laplaciano[i + 1]! + laplaciano[i - ancho]! + laplaciano[i + ancho]! - 4 * laplaciano[i]!) +
          0.0004 * delta[i]!;
        m1[i] = 0.9 * m1[i]! + 0.1 * g;
        m2[i] = 0.99 * m2[i]! + 0.01 * g * g;
        const d = delta[i]! - (paso * (m1[i]! / c1)) / (Math.sqrt(m2[i]! / c2) + 0.02);
        delta[i] = d > limite ? limite : d < -limite ? -limite : d;
      }
    }
  }
}

/**
 * Corrección de un mapa de alturas (en píxeles) para que se sombree como la
 * foto, de menos a más resolución. Devuelve cuánto subir o bajar cada píxel.
 */
export function refinarAlturas(
  altura: Float32Array,
  luz: Float32Array,
  mascara: Float32Array,
  ancho: number,
  alto: number,
  limite: number,
  avisar?: (avance: AvanceEsculpido) => void,
): Float32Array {
  // Estimación de la luz: I ≈ ambiente + luz · normal (mínimos cuadrados).
  const lado = Math.max(ancho, alto);
  const suave = desenfocar(altura, mascara, ancho, alto, Math.max(1, Math.round(lado / 200)));
  const dentro = desenfocar(mascara, new Float32Array(mascara.length).fill(1), ancho, alto, Math.max(2, Math.round(lado / 100)));
  const normal = (h: Float32Array, i: number) => {
    const p = h[i + 1]! - h[i]!, q = h[i - ancho]! - h[i]!;
    const l = Math.sqrt(1 + p * p + q * q);
    return [-p / l, -q / l, 1 / l] as const;
  };
  const valido = (i: number) => i >= ancho && (i % ancho) + 1 < ancho && dentro[i]! > 0.95;
  const m = [0, 1, 2, 3].map(() => [0, 0, 0, 0]);
  const b = [0, 0, 0, 0];
  for (let i = 0; i < mascara.length; i += 1) {
    if (!valido(i)) continue;
    const fila = [1, ...normal(suave, i)];
    for (let r = 0; r < 4; r += 1) {
      b[r]! += fila[r]! * luz[i]!;
      for (let c = 0; c < 4; c += 1) m[r]![c]! += fila[r]! * fila[c]!;
    }
  }
  for (let r = 1; r < 4; r += 1) m[r]![r]! += 1e-3 * m[0]![0]!;
  let estimada = resolver(m, b);
  // Con una estimación sin sentido se usa una luz de estudio: arriba a la izquierda.
  if (!estimada || Math.hypot(estimada[1]!, estimada[2]!, estimada[3]!) < 0.08 || estimada[3]! < 0) {
    estimada = [0.25, -0.3, 0.35, 0.45];
  }

  // Objetivo: de la foto solo se toman las formas menores; la general ya la dio la IA.
  const sintetica = new Float32Array(mascara.length);
  const diferencia = new Float32Array(mascara.length);
  const zona = new Float32Array(mascara.length);
  for (let i = 0; i < mascara.length; i += 1) {
    if (!valido(i)) continue;
    const n = normal(altura, i);
    sintetica[i] = estimada[0]! + estimada[1]! * n[0] + estimada[2]! * n[1] + estimada[3]! * n[2];
    diferencia[i] = luz[i]! - sintetica[i]!;
    zona[i] = 1;
  }
  const lenta = desenfocar(diferencia, zona, ancho, alto, Math.max(4, Math.round(lado / FRACCION_FORMA_GENERAL)));
  const objetivo = new Float32Array(mascara.length);
  for (let i = 0; i < mascara.length; i += 1) {
    objetivo[i] = zona[i] ? sintetica[i]! + diferencia[i]! - lenta[i]! : estimada[0]! + estimada[3]!;
  }

  const completo: Mapa = { ancho, alto, altura, objetivo, mascara };
  const niveles = [
    { k: 4, iteraciones: 500, etapa: "Etapa 1 de 3 · Volúmenes" },
    { k: 2, iteraciones: 500, etapa: "Etapa 2 de 3 · Formas y bordes" },
    { k: 1, iteraciones: 700, etapa: "Etapa 3 de 3 · Detalle fino" },
  ];
  let delta = new Float32Array(0), anterior = { ancho: 0, alto: 0 };
  let hecho = 0;
  const trabajo = niveles.reduce((s, n) => s + n.iteraciones / (n.k * n.k), 0);
  for (const { k, iteraciones, etapa } of niveles) {
    const mapa = reducir(completo, k);
    const inicial = new Float32Array(mapa.ancho * mapa.alto);
    if (anterior.ancho) {
      for (let y = 0; y < mapa.alto; y += 1) {
        for (let x = 0; x < mapa.ancho; x += 1) {
          const j = Math.min(anterior.alto - 1, y >> 1) * anterior.ancho + Math.min(anterior.ancho - 1, x >> 1);
          inicial[y * mapa.ancho + x] = delta[j]! * 2;
        }
      }
    }
    delta = inicial;
    const tramos = 5;
    for (let t = 0; t < tramos; t += 1) {
      optimizar(mapa, delta, estimada, limite / k, Math.ceil(iteraciones / tramos));
      hecho += iteraciones / tramos / (k * k);
      avisar?.({ fraccion: 0.05 + 0.95 * (hecho / trabajo), etapa });
    }
    anterior = mapa;
  }
  return delta;
}

/**
 * Cuánto mover cada píxel del frente para que conserve el volumen general de la
 * IA 3D y tome las formas menores del relieve calculado sobre la foto.
 */
function fusionarRelieve(
  altura: Float32Array,
  luz: Float32Array,
  mascara: Float32Array,
  ancho: number,
  alto: number,
  lado: number,
  limite: number,
  fusion: NonNullable<EntradaEsculpido["fusion"]>,
  avisar?: (avance: AvanceEsculpido) => void,
): Float32Array {
  const rgba = new Uint8ClampedArray(ancho * alto * 4);
  for (let i = 0; i < mascara.length; i += 1) {
    if (mascara[i]) rgba.set([luz[i]! * 255, luz[i]! * 255, luz[i]! * 255, 255], i * 4);
  }
  // Las mismas medidas por defecto que el modo relieve: 4 mm de relieve en 30 mm.
  const relieve = mapaRelieve(rgba, ancho, alto, {
    tamanoMm: 30, relieveMm: 4, baseMm: 0, volumen: 0.6, detalle: 0.6, invertir: false,
    talladoMm: 0.4, pulido: fusion.pulido ?? 0.5, zonas: fusion.zonas, profundidad: fusion.profundidad,
  }, avisar);
  const dentro = Float32Array.from(mascara, (v, i) => (v && relieve.mascara[i] ? 1 : 0));
  const radio = Math.max(2, Math.round(lado / 16));
  const general = (mapa: Float32Array) => desenfocar(desenfocar(mapa, dentro, ancho, alto, radio), dentro, ancho, alto, radio);
  const cuerpo = general(altura), base = general(relieve.altura);
  const delta = new Float32Array(mascara.length);
  for (let i = 0; i < delta.length; i += 1) {
    if (!dentro[i]) continue;
    const d = cuerpo[i]! + relieve.altura[i]! - base[i]! - altura[i]!;
    delta[i] = limite * Math.tanh(d / limite);
  }
  return delta;
}

export function esculpir(entrada: EntradaEsculpido, avisar?: (avance: AvanceEsculpido) => void): SalidaEsculpido {
  const { foto, profundidad } = entrada;
  const original = { posiciones: entrada.posiciones.slice(), indices: entrada.indices.slice() };
  if (profundidad <= 0) return original;

  avisar?.({ fraccion: 0.02, etapa: "Limpiando escalones y afinando la malla" });
  alisar(original.posiciones, original.indices, 4);
  let { posiciones, indices } = afinarFrente(original.posiciones, original.indices);
  let normales = normalesDeVertice(posiciones, indices);
  let total = posiciones.length / 3;
  const fino = entrada.fusion?.fino === true;
  const resolucion = fino ? RESOLUCION_FINA : RESOLUCION;

  // Recuadro del objeto en la foto, reducida a la resolución de trabajo.
  const escalaFoto = Math.min(1, resolucion / Math.max(foto.ancho, foto.alto));
  const ancho = Math.max(1, Math.round(foto.ancho * escalaFoto));
  const alto = Math.max(1, Math.round(foto.alto * escalaFoto));
  const luz = new Float32Array(ancho * alto);
  const silueta = new Float32Array(ancho * alto);
  const cuenta = new Float32Array(ancho * alto);
  for (let y = 0; y < foto.alto; y += 1) {
    for (let x = 0; x < foto.ancho; x += 1) {
      const i = (y * foto.ancho + x) * 4;
      if (foto.rgba[i + 3]! <= 127) continue;
      const j = Math.min(alto - 1, Math.floor(y * escalaFoto)) * ancho + Math.min(ancho - 1, Math.floor(x * escalaFoto));
      luz[j]! += (0.299 * foto.rgba[i]! + 0.587 * foto.rgba[i + 1]! + 0.114 * foto.rgba[i + 2]!) / 255;
      cuenta[j]! += 1;
    }
  }
  let px0 = ancho, px1 = 0, py0 = alto, py1 = 0;
  for (let j = 0; j < cuenta.length; j += 1) {
    if (!cuenta[j]) continue;
    luz[j]! /= cuenta[j]!;
    silueta[j] = 1;
    const x = j % ancho, y = Math.floor(j / ancho);
    px0 = Math.min(px0, x); px1 = Math.max(px1, x + 1);
    py0 = Math.min(py0, y); py1 = Math.max(py1, y + 1);
  }

  // Proyección de la malla encajada en ese recuadro.
  let u = new Float32Array(total), v = new Float32Array(total);
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity, x0 = Infinity, x1 = -Infinity;
  for (let i = 0; i < total; i += 1) {
    const lejania = DISTANCIA_CAMARA - posiciones[i * 3 + 2]!;
    u[i] = posiciones[i * 3]! / lejania;
    v[i] = posiciones[i * 3 + 1]! / lejania;
    u0 = Math.min(u0, u[i]!); u1 = Math.max(u1, u[i]!);
    v0 = Math.min(v0, v[i]!); v1 = Math.max(v1, v[i]!);
    x0 = Math.min(x0, posiciones[i * 3]!); x1 = Math.max(x1, posiciones[i * 3]!);
  }
  if (px1 <= px0 || u1 <= u0 || v1 <= v0) return original;
  const enFotoX = (p: number) => px0 + ((p - u0) / (u1 - u0)) * (px1 - px0);
  const enFotoY = (p: number) => py0 + ((v1 - p) / (v1 - v0)) * (py1 - py0);
  for (let i = 0; i < total; i += 1) {
    u[i] = enFotoX(u[i]!);
    v[i] = enFotoY(v[i]!);
  }
  const porUnidad = (px1 - px0) / (x1 - x0);

  // Mapa de alturas visible desde la cámara.
  const altura = new Float32Array(ancho * alto).fill(-Infinity);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i]!, b = indices[i + 1]!, c = indices[i + 2]!;
    const d = (v[b]! - v[c]!) * (u[a]! - u[c]!) + (u[c]! - u[b]!) * (v[a]! - v[c]!);
    if (Math.abs(d) < 1e-9) continue;
    const minX = Math.max(0, Math.floor(Math.min(u[a]!, u[b]!, u[c]!))), maxX = Math.min(ancho - 1, Math.ceil(Math.max(u[a]!, u[b]!, u[c]!)));
    const minY = Math.max(0, Math.floor(Math.min(v[a]!, v[b]!, v[c]!))), maxY = Math.min(alto - 1, Math.ceil(Math.max(v[a]!, v[b]!, v[c]!)));
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const s = ((v[b]! - v[c]!) * (x + 0.5 - u[c]!) + (u[c]! - u[b]!) * (y + 0.5 - v[c]!)) / d;
        const t = ((v[c]! - v[a]!) * (x + 0.5 - u[c]!) + (u[a]! - u[c]!) * (y + 0.5 - v[c]!)) / d;
        if (s < -1e-5 || t < -1e-5 || s + t > 1 + 1e-5) continue;
        const z = (s * posiciones[a * 3 + 2]! + t * posiciones[b * 3 + 2]! + (1 - s - t) * posiciones[c * 3 + 2]!) * porUnidad;
        const j = y * ancho + x;
        if (z > altura[j]!) altura[j] = z;
      }
    }
  }
  const mascara = new Float32Array(ancho * alto);
  for (let j = 0; j < mascara.length; j += 1) {
    if (silueta[j] && altura[j]! > -Infinity) mascara[j] = 1;
    else altura[j] = 0;
  }

  const lado = Math.max(ancho, alto);
  const interior = desenfocar(mascara, new Float32Array(mascara.length).fill(1), ancho, alto, Math.max(2, Math.round(lado / 90)));
  const aplicar = (delta: Float32Array, w: number, h: number, k: number): SalidaEsculpido => {
    const salida = posiciones.slice();
    for (let i = 0; i < total; i += 1) {
      // Solo la superficie que mira a la cámara y es la primera en verse.
      const px = limitar(u[i]!, 0, ancho - 1) | 0, py = limitar(v[i]!, 0, alto - 1) | 0;
      const j = py * ancho + px;
      if (!mascara[j]) continue;
      const tapado = 1 - transicion(0.03, 0.08, (altura[j]! - posiciones[i * 3 + 2]! * porUnidad) / porUnidad);
      const peso = transicion(0.1, 0.5, normales[i * 3 + 2]!) * tapado * transicion(0.55, 0.95, interior[j]!);
      if (!(peso > 0)) continue;
      const x = limitar(u[i]! / k - 0.5, 0, w - 1), y = limitar(v[i]! / k - 0.5, 0, h - 1);
      const xa = x | 0, ya = y | 0, xb = Math.min(w - 1, xa + 1), yb = Math.min(h - 1, ya + 1);
      const tx = x - xa, ty = y - ya;
      const d =
        (delta[ya * w + xa]! * (1 - tx) + delta[ya * w + xb]! * tx) * (1 - ty) +
        (delta[yb * w + xa]! * (1 - tx) + delta[yb * w + xb]! * tx) * ty;
      salida[i * 3 + 2] = posiciones[i * 3 + 2]! + (d * k * peso) / porUnidad;
    }
    return { posiciones: salida, indices };
  };

  const limite = profundidad * porUnidad;
  const delta = entrada.fusion
    ? fusionarRelieve(altura, luz, mascara, ancho, alto, Math.max(px1 - px0, py1 - py0), limite, entrada.fusion, avisar)
    : refinarAlturas(altura, luz, mascara, ancho, alto, limite, avisar);
  if (fino) {
    // Segunda pasada de afinado, solo donde la superficie final cambia de pendiente.
    const final = Float32Array.from(altura, (h, i) => h + delta[i]!);
    const media = desenfocar(final, mascara, ancho, alto, 2);
    const antes = total;
    const densa = afinarFrente(posiciones, indices, MAXIMO_FINO, (x, y, z) => {
      const lejania = DISTANCIA_CAMARA - z;
      const px = limitar(enFotoX(x / lejania), 0, ancho - 1) | 0, py = limitar(enFotoY(y / lejania), 0, alto - 1) | 0;
      const j = py * ancho + px;
      return mascara[j] === 1 && Math.abs(final[j]! - media[j]!) > UMBRAL_DETALLE;
    });
    posiciones = densa.posiciones;
    indices = densa.indices;
    total = posiciones.length / 3;
    if (total !== antes) {
      normales = normalesDeVertice(posiciones, indices);
      u = new Float32Array(total);
      v = new Float32Array(total);
      for (let i = 0; i < total; i += 1) {
        const lejania = DISTANCIA_CAMARA - posiciones[i * 3 + 2]!;
        u[i] = enFotoX(posiciones[i * 3]! / lejania);
        v[i] = enFotoY(posiciones[i * 3 + 1]! / lejania);
      }
    }
  }
  const tallada = aplicar(delta, ancho, alto, 1);
  // Alisado final: quita escalones y granos del tamaño de un triángulo.
  if (entrada.fusion) alisar(tallada.posiciones, tallada.indices, Math.round((entrada.fusion.pulido ?? 0.5) * (fino ? 6 : 3)));
  return tallada;
}
