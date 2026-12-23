import * as THREE from "three";
import { MarchingCubes } from "three/examples/jsm/objects/MarchingCubes.js";
import { STLExporter } from "three/examples/jsm/exporters/STLExporter.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const MAX_TRIANGULOS = 1_200_000;
// MarchingCubes no recorre los bordes de la rejilla. Este margen vacío evita que
// una superficie que llega al límite quede abierta.
const MARGEN = 2;

/**
 * Extrae la superficie de un campo cúbico de densidad como malla indexada.
 * Devuelve null si está vacía o si alcanza el límite de triángulos.
 */
export function extraerSuperficie(
  densidad: Float32Array,
  lado: number,
  umbral: number,
): THREE.BufferGeometry | null {
  const total = lado + MARGEN * 2;
  let vacio = 0;
  for (let i = 0; i < densidad.length; i += 1) vacio = Math.min(vacio, densidad[i]!);
  const campo = new Float32Array(total * total * total).fill(vacio);
  for (let z = 0; z < lado; z += 1) {
    for (let y = 0; y < lado; y += 1) {
      const origen = z * lado * lado + y * lado;
      const destino = (z + MARGEN) * total * total + (y + MARGEN) * total + MARGEN;
      campo.set(densidad.subarray(origen, origen + lado), destino);
    }
  }

  const material = new THREE.MeshBasicMaterial();
  const superficie = new MarchingCubes(total, material, false, false, MAX_TRIANGULOS);
  superficie.isolation = umbral;
  superficie.field = campo;
  superficie.update();

  // El búfer tiene capacidad para MAX_TRIANGULOS: solo son válidos los
  // vértices indicados por drawRange.
  const usados = superficie.geometry.drawRange.count;
  let resultado: THREE.BufferGeometry | null = null;
  if (usados > 0 && usados < MAX_TRIANGULOS * 3) {
    const posiciones = superficie.geometry.getAttribute("position").array.slice(0, usados * 3);
    const suelta = new THREE.BufferGeometry();
    suelta.setAttribute("position", new THREE.BufferAttribute(new Float32Array(posiciones), 3));
    // Soldar solo por posición: las normales por cara impedirían unir vértices.
    resultado = mergeVertices(suelta, 1e-5);
    suelta.dispose();
  }
  superficie.geometry.dispose();
  material.dispose();
  return resultado;
}

/** Conserva el cuerpo con más triángulos y descarta los fragmentos flotantes. */
export function conservarCuerpoPrincipal(geometria: THREE.BufferGeometry): {
  geometria: THREE.BufferGeometry;
  fragmentosEliminados: number;
} {
  const indice = geometria.getIndex()!.array;
  const posicion = geometria.getAttribute("position");
  const padre = new Uint32Array(posicion.count);
  for (let i = 0; i < padre.length; i += 1) padre[i] = i;
  const raiz = (v: number) => {
    while (padre[v] !== v) {
      padre[v] = padre[padre[v]!]!;
      v = padre[v]!;
    }
    return v;
  };

  const caras: number[] = [];
  for (let i = 0; i < indice.length; i += 3) {
    const a = indice[i]!, b = indice[i + 1]!, c = indice[i + 2]!;
    if (a === b || b === c || a === c) continue;
    caras.push(a, b, c);
    padre[raiz(b)] = raiz(a);
    padre[raiz(c)] = raiz(a);
  }

  const tamanos = new Map<number, number>();
  for (let i = 0; i < caras.length; i += 3) {
    const r = raiz(caras[i]!);
    tamanos.set(r, (tamanos.get(r) ?? 0) + 1);
  }
  let principal = -1, mayor = 0;
  for (const [r, n] of tamanos) if (n > mayor) { principal = r; mayor = n; }

  const nuevoIndice = new Int32Array(posicion.count).fill(-1);
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < caras.length; i += 3) {
    if (raiz(caras[i]!) !== principal) continue;
    for (let k = 0; k < 3; k += 1) {
      const v = caras[i + k]!;
      if (nuevoIndice[v] === -1) {
        nuevoIndice[v] = vertices.length / 3;
        vertices.push(posicion.getX(v), posicion.getY(v), posicion.getZ(v));
      }
      indices.push(nuevoIndice[v]!);
    }
  }

  const limpia = new THREE.BufferGeometry();
  limpia.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  limpia.setIndex(indices);
  limpia.computeVertexNormals();
  return { geometria: limpia, fragmentosEliminados: Math.max(0, tamanos.size - 1) };
}

export type InformeMalla = {
  triangulos: number;
  /** Aristas que no comparten exactamente dos caras. */
  aristasAbiertas: number;
  /** Medidas en milímetros. */
  ancho: number;
  alto: number;
  fondo: number;
  volumenMm3: number;
};

function factorEscala(geometria: THREE.BufferGeometry, dimensionMm: number) {
  geometria.computeBoundingBox();
  const medidas = geometria.boundingBox!.getSize(new THREE.Vector3());
  const mayor = Math.max(medidas.x, medidas.y, medidas.z);
  if (!Number.isFinite(mayor) || mayor <= 1e-5) throw new Error("La malla generada está vacía o degenerada.");
  return { factor: dimensionMm / mayor, medidas };
}

export function analizarMalla(geometria: THREE.BufferGeometry, dimensionMm: number): InformeMalla {
  const { factor, medidas } = factorEscala(geometria, dimensionMm);
  const indice = geometria.getIndex()!.array;
  const posicion = geometria.getAttribute("position");
  const aristas = new Map<number, number>();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  let volumen = 0;
  for (let i = 0; i < indice.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      const u = indice[i + k]!, v = indice[i + ((k + 1) % 3)]!;
      const clave = Math.min(u, v) * posicion.count + Math.max(u, v);
      aristas.set(clave, (aristas.get(clave) ?? 0) + 1);
    }
    a.fromBufferAttribute(posicion, indice[i]!);
    b.fromBufferAttribute(posicion, indice[i + 1]!);
    c.fromBufferAttribute(posicion, indice[i + 2]!);
    volumen += a.dot(b.cross(c)) / 6;
  }
  let aristasAbiertas = 0;
  for (const usos of aristas.values()) if (usos !== 2) aristasAbiertas += 1;
  return {
    triangulos: indice.length / 3,
    aristasAbiertas,
    ancho: medidas.x * factor,
    alto: medidas.y * factor,
    fondo: medidas.z * factor,
    volumenMm3: Math.abs(volumen) * factor ** 3,
  };
}

/** STL binario con la dimensión mayor igual a dimensionMm. No modifica la malla. */
export function exportarSTL(geometria: THREE.BufferGeometry, dimensionMm: number): DataView<ArrayBuffer> {
  const { factor } = factorEscala(geometria, dimensionMm);
  const copia = geometria.clone();
  copia.scale(factor, factor, factor);
  const material = new THREE.MeshBasicMaterial();
  const datos = new STLExporter().parse(new THREE.Mesh(copia, material), { binary: true });
  copia.dispose();
  material.dispose();
  return datos as DataView<ArrayBuffer>;
}

export function nombreBase(nombre: string | undefined): string {
  return nombre?.replace(/\.[^.]+$/, "") || "escultura";
}
