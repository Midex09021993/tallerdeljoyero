import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { inspectAurumMesh } from "../aurum/mesh-preflight";

/** Todas las geometrías llegan ya escaladas en milímetros. */
export type InformeCalidad = {
  triangulos: number;
  bordesAbiertos: number;
  noManifold: number;
  degenerados: number;
  carasInvertidas: number;
  piezas: number;
  /** Solo es fiable si la malla está cerrada. */
  volumenMm3: number;
  cerrada: boolean;
  valida: boolean;
  ancho: number;
  alto: number;
  fondo: number;
};

type Cara = [number, number, number];

/** Suelda vértices coincidentes. Necesario para un STL, que los repite por cara. */
export function soldar(geometria: THREE.BufferGeometry): THREE.BufferGeometry {
  const copia = geometria.clone();
  for (const nombre of Object.keys(copia.attributes)) if (nombre !== "position") copia.deleteAttribute(nombre);
  copia.computeBoundingBox();
  const medidas = copia.boundingBox!.getSize(new THREE.Vector3());
  const soldada = mergeVertices(copia, Math.max(medidas.x, medidas.y, medidas.z) * 1e-6 || 1e-6);
  copia.dispose();
  return soldada;
}

function leerCaras(geometria: THREE.BufferGeometry): Cara[] {
  const indice = geometria.getIndex()!.array;
  const caras: Cara[] = [];
  for (let i = 0; i + 2 < indice.length; i += 3) caras.push([indice[i]!, indice[i + 1]!, indice[i + 2]!]);
  return caras;
}

const arista = (a: number, b: number) => (a < b ? `${a}:${b}` : `${b}:${a}`);

function mapaAristas(caras: Cara[]) {
  const mapa = new Map<string, number[]>();
  caras.forEach((cara, f) => {
    for (let k = 0; k < 3; k += 1) {
      const clave = arista(cara[k]!, cara[(k + 1) % 3]!);
      const lista = mapa.get(clave);
      if (lista) lista.push(f);
      else mapa.set(clave, [f]);
    }
  });
  return mapa;
}

/** Devuelve, para cada cara, el número de la pieza (unida por aristas) a la que pertenece. */
function separarPiezas(caras: Cara[], aristas = mapaAristas(caras)) {
  const pieza = new Int32Array(caras.length).fill(-1);
  let total = 0;
  for (let inicio = 0; inicio < caras.length; inicio += 1) {
    if (pieza[inicio] !== -1) continue;
    const pila = [inicio];
    pieza[inicio] = total;
    while (pila.length) {
      const cara = caras[pila.pop()!]!;
      for (let k = 0; k < 3; k += 1) {
        for (const vecina of aristas.get(arista(cara[k]!, cara[(k + 1) % 3]!))!) {
          if (pieza[vecina] === -1) { pieza[vecina] = total; pila.push(vecina); }
        }
      }
    }
    total += 1;
  }
  return { pieza, total };
}

function volumenFirmado(caras: Cara[], posicion: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  let volumen = 0;
  for (const cara of caras) {
    a.fromBufferAttribute(posicion, cara[0]);
    b.fromBufferAttribute(posicion, cara[1]);
    c.fromBufferAttribute(posicion, cara[2]);
    volumen += a.dot(b.cross(c)) / 6;
  }
  return volumen;
}

export function revisarMalla(geometria: THREE.BufferGeometry): InformeCalidad {
  const base = inspectAurumMesh(geometria);
  const caras = leerCaras(geometria);
  // Dos caras vecinas bien orientadas recorren la arista compartida en sentidos opuestos.
  const sentidos = new Set<string>();
  let carasInvertidas = 0;
  for (const cara of caras) {
    for (let k = 0; k < 3; k += 1) {
      const clave = `${cara[k]}>${cara[(k + 1) % 3]}`;
      if (sentidos.has(clave)) carasInvertidas += 1;
      else sentidos.add(clave);
    }
  }
  const aristas = mapaAristas(caras);
  const separacion = separarPiezas(caras, aristas);
  const piezas = separacion.total;
  const volumenes = new Float64Array(piezas);
  const cerradasPorPieza = new Uint8Array(piezas).fill(1);
  const posicion = geometria.getAttribute("position");
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), normal = new THREE.Vector3();
  for (let f = 0; f < caras.length; f += 1) {
    const id = separacion.pieza[f]!;
    const cara = caras[f]!;
    a.fromBufferAttribute(posicion, cara[0]);
    b.fromBufferAttribute(posicion, cara[1]);
    c.fromBufferAttribute(posicion, cara[2]);
    volumenes[id] = volumenes[id]! + a.dot(normal.crossVectors(b, c)) / 6;
    for (let k = 0; k < 3; k += 1) {
      if (aristas.get(arista(cara[k]!, cara[(k + 1) % 3]!))!.length !== 2) cerradasPorPieza[id] = 0;
    }
  }
  for (let id = 0; id < piezas; id += 1) {
    if (cerradasPorPieza[id] && volumenes[id]! < -1e-12) {
      carasInvertidas += 1;
    }
  }
  const volumen = volumenes.reduce((total, valor) => total + Math.abs(valor), 0);
  geometria.computeBoundingBox();
  const medidas = geometria.boundingBox!.getSize(new THREE.Vector3());
  const cerrada = base.triangles > 0 && base.boundaryEdges === 0 && base.nonManifoldEdges === 0;
  return {
    triangulos: base.triangles,
    bordesAbiertos: base.boundaryEdges,
    noManifold: base.nonManifoldEdges,
    degenerados: base.degenerateTriangles,
    carasInvertidas,
    piezas,
    volumenMm3: Math.abs(volumen),
    cerrada,
    valida: cerrada && base.degenerateTriangles === 0 && carasInvertidas === 0,
    ancho: medidas.x,
    alto: medidas.y,
    fondo: medidas.z,
  };
}

export function pesoGramos(volumenMm3: number, densidad: number) {
  return (volumenMm3 / 1000) * densidad;
}

/** Une los vértices de los triángulos sin área, colapsando su lado más corto. */
function colapsarDegenerados(caras: Cara[], posicion: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) {
  const destino = new Map<number, number>();
  const raiz = (v: number) => {
    while (destino.has(v)) v = destino.get(v)!;
    return v;
  };
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const normal = new THREE.Vector3(), lado = new THREE.Vector3();
  let actuales = caras;
  for (let pasada = 0; pasada < 4; pasada += 1) {
    let cambios = 0;
    for (const cara of actuales) {
      const v = cara.map(raiz) as Cara;
      if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue;
      a.fromBufferAttribute(posicion, v[0]);
      b.fromBufferAttribute(posicion, v[1]);
      c.fromBufferAttribute(posicion, v[2]);
      if (normal.subVectors(b, a).cross(lado.subVectors(c, a)).length() >= 1e-12) continue;
      const largos = [a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)];
      const k = largos.indexOf(Math.min(...largos));
      destino.set(v[(k + 1) % 3]!, v[k]!);
      cambios += 1;
    }
    actuales = actuales
      .map((cara) => cara.map(raiz) as Cara)
      .filter(([x, y, z]) => x !== y && y !== z && x !== z);
    if (!cambios) break;
  }
  return actuales;
}

/** Normaliza el sentido exterior de cada componente cerrado de forma independiente. */
function orientarComponentesCerrados(caras: Cara[], posicion: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) {
  const aristas = mapaAristas(caras);
  const { pieza, total } = separarPiezas(caras, aristas);
  const volumenes = new Float64Array(total);
  const cerradas = new Uint8Array(total).fill(1);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), normal = new THREE.Vector3();
  for (let f = 0; f < caras.length; f += 1) {
    const id = pieza[f]!;
    const cara = caras[f]!;
    a.fromBufferAttribute(posicion, cara[0]);
    b.fromBufferAttribute(posicion, cara[1]);
    c.fromBufferAttribute(posicion, cara[2]);
    volumenes[id] = volumenes[id]! + a.dot(normal.crossVectors(b, c)) / 6;
    for (let k = 0; k < 3; k += 1) {
      if (aristas.get(arista(cara[k]!, cara[(k + 1) % 3]!))!.length !== 2) cerradas[id] = 0;
    }
  }
  for (let f = 0; f < caras.length; f += 1) {
    const id = pieza[f]!;
    if (cerradas[id] && volumenes[id]! < -1e-12) {
      const cara = caras[f]!;
      [cara[1], cara[2]] = [cara[2], cara[1]];
    }
  }
}
/** Hace que las caras vecinas tengan la misma orientación. */
function orientar(caras: Cara[]) {
  const aristas = mapaAristas(caras);
  const visitada = new Uint8Array(caras.length);
  const recorre = (cara: Cara, a: number, b: number) =>
    cara.some((v, k) => v === a && cara[(k + 1) % 3] === b);
  for (let inicio = 0; inicio < caras.length; inicio += 1) {
    if (visitada[inicio]) continue;
    visitada[inicio] = 1;
    const pila = [inicio];
    while (pila.length) {
      const cara = caras[pila.pop()!]!;
      for (let k = 0; k < 3; k += 1) {
        const a = cara[k]!, b = cara[(k + 1) % 3]!;
        for (const f of aristas.get(arista(a, b))!) {
          if (visitada[f]) continue;
          visitada[f] = 1;
          const vecina = caras[f]!;
          if (recorre(vecina, a, b)) [vecina[1], vecina[2]] = [vecina[2], vecina[1]];
          pila.push(f);
        }
      }
    }
  }
}

/** Cierra cada agujero con un abanico de triángulos desde el centro de su contorno. */
function taparAgujeros(caras: Cara[], vertices: number[]) {
  const aristas = mapaAristas(caras);
  const siguientes = new Map<number, number[]>();
  for (const cara of caras) {
    for (let k = 0; k < 3; k += 1) {
      const a = cara[k]!, b = cara[(k + 1) % 3]!;
      if (aristas.get(arista(a, b))!.length !== 1) continue;
      // La cara nueva debe recorrer el borde en sentido contrario.
      const lista = siguientes.get(b);
      if (lista) lista.push(a);
      else siguientes.set(b, [a]);
    }
  }

  const nuevas: Cara[] = [];
  for (const [origen, salidas] of siguientes) {
    while (salidas.length) {
      const camino = [origen];
      let actual = salidas.pop()!;
      // Si el recorrido vuelve a un vértice ya visitado, se cierra ese bucle aparte.
      for (;;) {
        const repetido = camino.indexOf(actual);
        if (repetido !== -1) {
          const bucle = camino.splice(repetido);
          cerrarBucle(bucle, vertices, nuevas);
          if (!camino.length) break;
        }
        camino.push(actual);
        const proximo = siguientes.get(actual)?.pop();
        if (proximo === undefined) break;
        actual = proximo;
      }
    }
  }
  return nuevas;
}

function cerrarBucle(bucle: number[], vertices: number[], nuevas: Cara[]) {
  if (bucle.length < 3) return;
  if (bucle.length === 3) {
    nuevas.push([bucle[0]!, bucle[1]!, bucle[2]!]);
    return;
  }
  const centro = [0, 0, 0];
  for (const v of bucle) for (let eje = 0; eje < 3; eje += 1) centro[eje]! += vertices[v * 3 + eje]! / bucle.length;
  const c = vertices.length / 3;
  vertices.push(centro[0]!, centro[1]!, centro[2]!);
  bucle.forEach((v, i) => nuevas.push([v, bucle[(i + 1) % bucle.length]!, c]));
}

/**
 * Repara lo que tiene arreglo seguro: triángulos sin área o repetidos, aristas
 * no-manifold, fragmentos diminutos, orientación y agujeros. No corrige
 * autointersecciones ni espesores. Devuelve una geometría nueva.
 */
export function repararMalla(geometria: THREE.BufferGeometry): THREE.BufferGeometry {
  // Una malla que ya supera el preflight no debe reconstruirse: conservar su
  // topología y coordenadas evita cambios innecesarios en esculturas correctas.
  if (geometria.getIndex() && revisarMalla(geometria).valida) return geometria.clone();

  const soldada = soldar(geometria);
  const posicion = soldada.getAttribute("position");
  let caras = colapsarDegenerados(leerCaras(soldada), posicion);

  const vistas = new Set<string>();
  caras = caras.filter((cara) => {
    const clave = [...cara].sort((a, b) => a - b).join(":");
    if (vistas.has(clave)) return false;
    vistas.add(clave);
    return true;
  });

  // En una arista compartida por 3 o más caras se conservan las dos mayores.
  const triangulo = new THREE.Triangle();
  const area = (f: number) => {
    const [a, b, c] = caras[f]!;
    triangulo.a.fromBufferAttribute(posicion, a);
    triangulo.b.fromBufferAttribute(posicion, b);
    triangulo.c.fromBufferAttribute(posicion, c);
    return triangulo.getArea();
  };
  const sobrantes = new Set<number>();
  const aristas = mapaAristas(caras);
  // Una aleta suelta tiene lados sin vecinos: se descarta antes que una cara unida al resto.
  const uniones = (f: number) =>
    caras[f]!.filter((v, k) => aristas.get(arista(v, caras[f]![(k + 1) % 3]!))!.length > 1).length;
  for (const lista of aristas.values()) {
    const vivas = lista.filter((f) => !sobrantes.has(f));
    if (vivas.length > 2) {
      vivas.sort((a, b) => uniones(b) - uniones(a) || area(b) - area(a)).slice(2).forEach((f) => sobrantes.add(f));
    }
  }
  caras = caras.filter((_, f) => !sobrantes.has(f));

  // Solo se descartan fragmentos de menos del 1 % de la pieza principal.
  const { pieza, total } = separarPiezas(caras);
  const tamanos = new Array<number>(total).fill(0);
  for (const p of pieza) tamanos[p]! += 1;
  const mayor = tamanos.reduce((m, n) => Math.max(m, n), 0);
  caras = caras.filter((_, f) => tamanos[pieza[f]!]! >= mayor * 0.01);

  orientar(caras);
  const vertices: number[] = [];
  for (let i = 0; i < posicion.count; i += 1) vertices.push(posicion.getX(i), posicion.getY(i), posicion.getZ(i));
  caras = caras.concat(taparAgujeros(caras, vertices));
  orientar(caras);

  orientarComponentesCerrados(caras, new THREE.Float32BufferAttribute(vertices, 3));

  // Se descartan los vértices que ya no usa ninguna cara.
  const nuevo = new Map<number, number>();
  const usados: number[] = [];
  const indices: number[] = [];
  for (const cara of caras) {
    for (const v of cara) {
      let i = nuevo.get(v);
      if (i === undefined) {
        i = nuevo.size;
        nuevo.set(v, i);
        usados.push(vertices[v * 3]!, vertices[v * 3 + 1]!, vertices[v * 3 + 2]!);
      }
      indices.push(i);
    }
  }
  soldada.dispose();
  const reparada = new THREE.BufferGeometry();
  reparada.setAttribute("position", new THREE.Float32BufferAttribute(usados, 3));
  reparada.setIndex(indices);
  reparada.computeVertexNormals();
  return reparada;
}
