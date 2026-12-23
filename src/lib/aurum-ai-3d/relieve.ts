import * as THREE from "three";

export type OpcionesRelieve = {
  /** Lado más largo de la pieza. */
  tamanoMm: number;
  /** Altura máxima sobre la base. */
  relieveMm: number;
  /** Grosor de la base plana (y del canto). */
  baseMm: number;
  /** 0–1: cuánto se redondea el volumen general. */
  volumen: number;
  /** 0–1: cuánto se marcan las líneas finas de la foto. */
  detalle: number;
  /** Las zonas oscuras de la foto quedan altas. */
  invertir: boolean;
};

const limitar = (n: number) => Math.max(0, Math.min(1, n));

/** Promedio en una ventana cuadrada, contando solo los píxeles de la pieza. */
function desenfocar(valor: Float32Array, mascara: Uint8Array, ancho: number, alto: number, radio: number) {
  const suma = new Float64Array((ancho + 1) * (alto + 1));
  const cuenta = new Float64Array((ancho + 1) * (alto + 1));
  for (let y = 0; y < alto; y += 1) {
    for (let x = 0; x < ancho; x += 1) {
      const i = y * ancho + x, s = (y + 1) * (ancho + 1) + x + 1;
      suma[s] = valor[i]! * mascara[i]! + suma[s - 1]! + suma[s - ancho - 1]! - suma[s - ancho - 2]!;
      cuenta[s] = mascara[i]! + cuenta[s - 1]! + cuenta[s - ancho - 1]! - cuenta[s - ancho - 2]!;
    }
  }
  const salida = new Float32Array(valor.length);
  for (let y = 0; y < alto; y += 1) {
    const y0 = Math.max(0, y - radio), y1 = Math.min(alto, y + radio + 1);
    for (let x = 0; x < ancho; x += 1) {
      const x0 = Math.max(0, x - radio), x1 = Math.min(ancho, x + radio + 1);
      const total = (t: Float64Array) =>
        t[y1 * (ancho + 1) + x1]! - t[y0 * (ancho + 1) + x1]! - t[y1 * (ancho + 1) + x0]! + t[y0 * (ancho + 1) + x0]!;
      const n = total(cuenta);
      salida[y * ancho + x] = n > 0 ? total(suma) / n : 0;
    }
  }
  return salida;
}

/** Distancia aproximada de cada píxel de la pieza al borde. */
function distanciaAlBorde(mascara: Uint8Array, ancho: number, alto: number) {
  const d = new Float32Array(ancho * alto);
  for (let i = 0; i < d.length; i += 1) d[i] = mascara[i] ? 1e9 : 0;
  const en = (x: number, y: number) => (x < 0 || y < 0 || x >= ancho || y >= alto ? 0 : d[y * ancho + x]!);
  const pasar = (sentido: 1 | -1) => {
    for (let k = 0; k < d.length; k += 1) {
      const i = sentido === 1 ? k : d.length - 1 - k;
      if (!mascara[i]) continue;
      const x = i % ancho, y = Math.floor(i / ancho);
      d[i] = Math.min(
        d[i]!,
        en(x - sentido, y) + 1,
        en(x, y - sentido) + 1,
        en(x - sentido, y - sentido) + 1.414,
        en(x + sentido, y - sentido) + 1.414,
      );
    }
  };
  pasar(1);
  pasar(-1);
  return d;
}

/**
 * Deja solo la región más grande y rellena los contactos en diagonal, que
 * producirían aristas no-manifold.
 */
function limpiarMascara(mascara: Uint8Array, ancho: number, alto: number) {
  let cambios = true;
  while (cambios) {
    cambios = false;
    for (let y = 0; y + 1 < alto; y += 1) {
      for (let x = 0; x + 1 < ancho; x += 1) {
        const a = y * ancho + x, b = a + 1, c = a + ancho, d = c + 1;
        if (mascara[a] && mascara[d] && !mascara[b] && !mascara[c]) { mascara[b] = 1; cambios = true; }
        else if (mascara[b] && mascara[c] && !mascara[a] && !mascara[d]) { mascara[a] = 1; cambios = true; }
      }
    }
  }
  const region = new Int32Array(mascara.length);
  let total = 0, principal = 0, mayor = 0;
  for (let inicio = 0; inicio < mascara.length; inicio += 1) {
    if (!mascara[inicio] || region[inicio]) continue;
    total += 1;
    let n = 0;
    const pila = [inicio];
    region[inicio] = total;
    while (pila.length) {
      const i = pila.pop()!;
      n += 1;
      const x = i % ancho;
      for (const v of [x > 0 ? i - 1 : -1, x + 1 < ancho ? i + 1 : -1, i - ancho, i + ancho]) {
        if (v >= 0 && v < mascara.length && mascara[v] && !region[v]) { region[v] = total; pila.push(v); }
      }
    }
    if (n > mayor) { mayor = n; principal = total; }
  }
  for (let i = 0; i < mascara.length; i += 1) mascara[i] = region[i] === principal && principal ? 1 : 0;
}

/**
 * Convierte una imagen sin fondo en una pieza cerrada en milímetros, con la
 * espalda plana en z = 0 y el relieve hacia +Z. La altura se estima a partir de
 * las luces y sombras de la foto: no es una medición de profundidad.
 */
export function generarRelieve(
  rgba: Uint8ClampedArray,
  ancho: number,
  alto: number,
  opciones: OpcionesRelieve,
): THREE.BufferGeometry {
  const total = ancho * alto;
  const mascara = new Uint8Array(total);
  const luz = new Float32Array(total);
  for (let i = 0; i < total; i += 1) {
    mascara[i] = rgba[i * 4 + 3]! > 127 ? 1 : 0;
    luz[i] = (0.299 * rgba[i * 4]! + 0.587 * rgba[i * 4 + 1]! + 0.114 * rgba[i * 4 + 2]!) / 255;
  }
  limpiarMascara(mascara, ancho, alto);

  let minX = ancho, minY = alto, maxX = -1, maxY = -1, minLuz = 1, maxLuz = 0, lejos = 0;
  const distancia = distanciaAlBorde(mascara, ancho, alto);
  for (let i = 0; i < total; i += 1) {
    if (!mascara[i]) continue;
    const x = i % ancho, y = Math.floor(i / ancho);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    minLuz = Math.min(minLuz, luz[i]!); maxLuz = Math.max(maxLuz, luz[i]!);
    lejos = Math.max(lejos, distancia[i]!);
  }
  if (maxX < 0) throw new Error("No quedó ningún objeto visible para el relieve.");

  const rango = maxLuz - minLuz || 1;
  for (let i = 0; i < total; i += 1) {
    const v = limitar((luz[i]! - minLuz) / rango);
    luz[i] = opciones.invertir ? 1 - v : v;
  }
  const lado = Math.max(maxX - minX, maxY - minY) + 1;
  // Las dos escalas separan los mechones o grabados (finos) de las formas medias.
  const suave = desenfocar(luz, mascara, ancho, alto, 1);
  const media = desenfocar(luz, mascara, ancho, alto, Math.max(2, Math.round(lado / 40)));

  const altura = new Float32Array(total);
  for (let i = 0; i < total; i += 1) {
    if (!mascara[i]) continue;
    const r = limitar(distancia[i]! / (lejos || 1));
    const domo = Math.sqrt(r * (2 - r));
    const h =
      opciones.volumen * domo +
      (1 - opciones.volumen) * 0.5 * suave[i]! +
      0.25 * suave[i]! +
      opciones.detalle * 1.6 * (suave[i]! - media[i]!);
    // El borde baja suavemente para no dejar un canto vertical con ruido.
    altura[i] = Math.max(0, h) * limitar(distancia[i]! / 3);
  }

  const paso = opciones.tamanoMm / lado;
  const nx = ancho + 1;
  const arriba = new Int32Array(nx * (alto + 1)).fill(-1);
  const posiciones: number[] = [];
  const hay = (x: number, y: number) => x >= 0 && y >= 0 && x < ancho && y < alto && mascara[y * ancho + x] === 1;

  // Cada esquina de la rejilla genera dos vértices: cara (i) y espalda (i + 1).
  const esquina = (x: number, y: number) => {
    const clave = y * nx + x;
    if (arriba[clave] !== -1) return arriba[clave]!;
    let suma = 0, n = 0;
    for (const [px, py] of [[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]] as const) {
      if (hay(px, py)) { suma += altura[py * ancho + px]!; n += 1; }
    }
    const i = posiciones.length / 3;
    const mx = (x - (minX + maxX + 1) / 2) * paso;
    const my = ((minY + maxY + 1) / 2 - y) * paso;
    posiciones.push(mx, my, suma / n);
    posiciones.push(mx, my, 0);
    arriba[clave] = i;
    return i;
  };

  const indices: number[] = [];
  const contorno = new Map<number, number>();
  for (let y = 0; y < alto; y += 1) {
    for (let x = 0; x < ancho; x += 1) {
      if (!hay(x, y)) continue;
      // Sentido antihorario visto desde +Z (la fila de la imagen crece hacia abajo).
      const a = esquina(x, y + 1), b = esquina(x + 1, y + 1), c = esquina(x + 1, y), d = esquina(x, y);
      // La diagonal pasa por la esquina exterior: así ningún triángulo tiene dos
      // lados en el contorno, que al suavizarlo quedaría sin área.
      const abajo = !hay(x, y + 1), derecha = !hay(x + 1, y), encima = !hay(x, y - 1), izquierda = !hay(x - 1, y);
      if ((abajo && derecha) || (encima && izquierda)) {
        indices.push(a, b, d, b, c, d);
        indices.push(a + 1, d + 1, b + 1, b + 1, d + 1, c + 1);
      } else {
        indices.push(a, b, c, a, c, d);
        indices.push(a + 1, c + 1, b + 1, a + 1, d + 1, c + 1);
      }
      const lados = [[a, b, hay(x, y + 1)], [b, c, hay(x + 1, y)], [c, d, hay(x, y - 1)], [d, a, hay(x - 1, y)]] as const;
      for (const [u, v, vecino] of lados) {
        if (vecino) continue;
        indices.push(u, u + 1, v + 1, u, v + 1, v);
        contorno.set(u, v);
      }
    }
  }

  // El punto más alto de la cara queda exactamente a base + relieve.
  let cima = 0;
  for (let i = 2; i < posiciones.length; i += 6) cima = Math.max(cima, posiciones[i]!);
  for (let i = 2; i < posiciones.length; i += 6) {
    posiciones[i] = opciones.baseMm + (cima ? posiciones[i]! / cima : 0) * opciones.relieveMm;
  }

  // Suaviza el contorno escalonado moviendo a la vez cara y espalda.
  const anterior = new Map<number, number>();
  for (const [u, v] of contorno) anterior.set(v, u);
  for (let pasada = 0; pasada < 3; pasada += 1) {
    const nuevas: [number, number, number][] = [];
    for (const [v, siguiente] of contorno) {
      const previo = anterior.get(v)!;
      nuevas.push([
        v,
        (posiciones[previo * 3]! + 2 * posiciones[v * 3]! + posiciones[siguiente * 3]!) / 4,
        (posiciones[previo * 3 + 1]! + 2 * posiciones[v * 3 + 1]! + posiciones[siguiente * 3 + 1]!) / 4,
      ]);
    }
    for (const [v, x, y] of nuevas) {
      posiciones[v * 3] = posiciones[v * 3 + 3] = x;
      posiciones[v * 3 + 1] = posiciones[v * 3 + 4] = y;
    }
  }

  const geometria = new THREE.BufferGeometry();
  geometria.setAttribute("position", new THREE.Float32BufferAttribute(posiciones, 3));
  geometria.setIndex(indices);
  geometria.computeVertexNormals();
  return geometria;
}
