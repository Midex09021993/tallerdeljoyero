import * as THREE from "three";
import { refinarAlturas, type AvanceEsculpido } from "./esculpido";
import { ajustarProfundidad, type MapaProfundidad } from "./profundidad";
import { rasterizarZonas, type Zona } from "./zonas";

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
  /** Alturas por elemento. Sin zonas, la altura sale de las luces y sombras. */
  zonas?: Zona[] | undefined;
  /** Corrección máxima del esculpido por sombreado; 0 lo desactiva. */
  talladoMm?: number;
  /** Profundidad estimada por IA: decide qué está delante y qué detrás. */
  profundidad?: MapaProfundidad | undefined;
  /** 0–1: alisa el granulado conservando los bordes. */
  pulido?: number;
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
function limpiarMascara(mascara: Uint8Array, ancho: number, alto: number): number {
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
  let total = 0, principal = 0, mayor = 0, visibles = 0;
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
    // Las motas de pocos píxeles son ruido, no piezas del diseño.
    if (n >= 20) visibles += 1;
  }
  for (let i = 0; i < mascara.length; i += 1) mascara[i] = region[i] === principal && principal ? 1 : 0;
  return Math.max(0, visibles - 1);}

/**
 * Filtro guiado: alisa las variaciones menores que `umbral` y deja intactos los
 * saltos mayores, que son los bordes del diseño.
 */
export function pulir(altura: Float32Array, mascara: Uint8Array, ancho: number, alto: number, radio: number, umbral: number) {
  const media = desenfocar(altura, mascara, ancho, alto, radio);
  const cuadrados = desenfocar(altura.map((v) => v * v), mascara, ancho, alto, radio);
  const a = new Float32Array(altura.length), b = new Float32Array(altura.length);
  for (let i = 0; i < altura.length; i += 1) {
    const varianza = Math.max(0, cuadrados[i]! - media[i]! * media[i]!);
    a[i] = varianza / (varianza + umbral * umbral);
    b[i] = media[i]! * (1 - a[i]!);
  }
  const am = desenfocar(a, mascara, ancho, alto, radio), bm = desenfocar(b, mascara, ancho, alto, radio);
  for (let i = 0; i < altura.length; i += 1) {
    if (mascara[i]) altura[i] = am[i]! * altura[i]! + bm[i]!;
  }
}

/** Altura de cada píxel según su zona: el nivel manda y la forma modela el interior. */
function alturasPorZonas(
  altura: Float32Array,
  mapa: Int16Array,
  zonas: Zona[],
  mascara: Uint8Array,
  ancho: number,
  alto: number,
  volumen: number,
) {
  // Distancia de cada píxel al borde de su propia zona.
  const interior = new Uint8Array(mascara.length);
  for (let y = 0; y < alto; y += 1) {
    for (let x = 0; x < ancho; x += 1) {
      const i = y * ancho + x;
      if (!mascara[i]) continue;
      const igual = (j: number) => mascara[j] === 1 && mapa[j] === mapa[i];
      interior[i] = x > 0 && y > 0 && x + 1 < ancho && y + 1 < alto && igual(i - 1) && igual(i + 1) && igual(i - ancho) && igual(i + ancho) ? 1 : 0;
    }
  }
  const distancia = distanciaAlBorde(interior, ancho, alto);
  const maxima = new Float32Array(zonas.length);
  for (let i = 0; i < mascara.length; i += 1) {
    const z = mapa[i]!;
    if (mascara[i] && z >= 0) maxima[z] = Math.max(maxima[z]!, distancia[i]!);
  }
  const bruta = new Float32Array(mascara.length);
  for (let i = 0; i < mascara.length; i += 1) {
    if (!mascara[i]) continue;
    const z = mapa[i]!;
    const zona = z >= 0 ? zonas[z]! : null;
    if (!zona) { bruta[i] = 0.15; continue; }
    const r = limitar(distancia[i]! / (maxima[z]! || 1));
    const caida = zona.forma === "plano" ? 0 : zona.forma === "cresta" ? 1 - r : 1 - Math.sqrt(r * (2 - r));
    // Cada zona baja hacia su borde: así se separa de las vecinas.
    bruta[i] = 0.08 + zona.nivel * (1 - 0.55 * volumen * caida);
  }
  // Los contornos del modelo son aproximados: las zonas solo dan la forma general
  // y se funden entre sí. El borde exacto lo pone después el detalle de la foto.
  const radio = Math.max(1, Math.round(Math.max(ancho, alto) / 70));
  altura.set(desenfocar(desenfocar(bruta, mascara, ancho, alto, radio), mascara, ancho, alto, radio));
}

/**
 * Altura de cada píxel de la pieza, en píxeles (la misma unidad que el ancho).
 * La comparten el relieve y el frente de la escultura 3D.
 */
export function mapaRelieve(
  rgba: Uint8ClampedArray,
  ancho: number,
  alto: number,
  opciones: OpcionesRelieve,
  avisar?: (avance: AvanceEsculpido) => void,
) {
  const total = ancho * alto;
  const mascara = new Uint8Array(total);
  const luz = new Float32Array(total);
  for (let i = 0; i < total; i += 1) {
    mascara[i] = rgba[i * 4 + 3]! > 127 ? 1 : 0;
    luz[i] = (0.299 * rgba[i * 4]! + 0.587 * rgba[i * 4 + 1]! + 0.114 * rgba[i * 4 + 2]!) / 255;
  }
  const piezasDescartadas = limpiarMascara(mascara, ancho, alto);
  const fotoLuz = luz.slice();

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

  const zonas = opciones.zonas ?? [];
  const mapaZonas = zonas.length ? rasterizarZonas(zonas, ancho, alto) : null;
  let cubiertos = 0, pieza = 0;
  for (let i = 0; i < total; i += 1) {
    if (!mascara[i]) continue;
    pieza += 1;
    if (mapaZonas && mapaZonas[i]! >= 0) cubiertos += 1;
  }
  const coberturaZonas = pieza ? cubiertos / pieza : 0;

  const altura = new Float32Array(total);
  const conZonas = mapaZonas !== null && coberturaZonas > 0.1;
  const fondo = opciones.profundidad ? ajustarProfundidad(opciones.profundidad, mascara, ancho, alto) : null;
  if (conZonas) alturasPorZonas(altura, mapaZonas, zonas, mascara, ancho, alto, opciones.volumen);
  for (let i = 0; i < total; i += 1) {
    if (!mascara[i]) continue;
    const fina = suave[i]! - media[i]!;
    if (conZonas) {
      // Con ambas, las zonas fijan el orden y la profundidad modela dentro de cada una.
      altura[i] = (fondo ? 0.55 * altura[i]! + 0.45 * (0.08 + fondo[i]!) : altura[i]!) + opciones.detalle * (fondo ? 0.9 : 1.3) * fina;
    } else if (fondo) {
      const r = limitar(distancia[i]! / (lejos || 1));
      altura[i] = 0.12 + fondo[i]! + opciones.volumen * 0.3 * Math.sqrt(r * (2 - r)) + opciones.detalle * 0.9 * fina;
    } else {
      const r = limitar(distancia[i]! / (lejos || 1));
      const domo = Math.sqrt(r * (2 - r));
      altura[i] =
        opciones.volumen * domo +
        (1 - opciones.volumen) * 0.5 * suave[i]! +
        0.25 * suave[i]! +
        opciones.detalle * 1.6 * fina;
    }
  }
  // El borde baja suavemente para no dejar un canto vertical con ruido.
  for (let i = 0; i < total; i += 1) if (mascara[i]) altura[i] = Math.max(0, altura[i]!) * limitar(distancia[i]! / 3);

  const paso = opciones.tamanoMm / lado;

  // En adelante las alturas van en píxeles, la misma unidad que el ancho.
  let maximo = 0;
  for (let i = 0; i < total; i += 1) maximo = Math.max(maximo, altura[i]!);
  if (maximo > 0) {
    for (let i = 0; i < total; i += 1) altura[i] = ((altura[i]! / maximo) * opciones.relieveMm) / paso;
  }

  // Esculpido por etapas: la superficie se corrige hasta sombrearse como la foto.
  const tallado = opciones.invertir ? 0 : (opciones.talladoMm ?? 0);
  if (tallado > 0 && maximo > 0) {
    const delta = refinarAlturas(altura, fotoLuz, Float32Array.from(mascara), ancho, alto, tallado / paso, avisar);
    for (let i = 0; i < total; i += 1) {
      if (mascara[i]) altura[i] = Math.max(0, altura[i]! + delta[i]! * limitar(distancia[i]! / 4));
    }
  }

  const pulido = opciones.pulido ?? 0;
  if (pulido > 0 && maximo > 0) {
    avisar?.({ fraccion: 0.99, etapa: "Puliendo la superficie" });
    pulir(altura, mascara, ancho, alto, Math.max(2, Math.round(lado / 140)), (pulido * 0.25) / paso);
  }

  return { altura, mascara, paso, minX, maxX, minY, maxY, piezasDescartadas, coberturaZonas };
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
  avisar?: (avance: AvanceEsculpido) => void,
): THREE.BufferGeometry {
  const { altura, mascara, paso, minX, maxX, minY, maxY, piezasDescartadas, coberturaZonas } = mapaRelieve(rgba, ancho, alto, opciones, avisar);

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
  geometria.userData = { piezasDescartadas, coberturaZonas };
  return geometria;
}
