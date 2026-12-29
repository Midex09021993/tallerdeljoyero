import * as THREE from "three";
import { ADDITION, Brush, Evaluator } from "three-bvh-csg";
import { inspeccionarSTL } from "@/lib/impresion3d/inspeccion-stl";

/**
 * Une componentes STL independientes mediante puentes cilíndricos y operaciones
 * booleanas. Requiere componentes cerrados; no descarta ni altera el original.
 */
export function unirEnSolidoContinuo(
  geometria: THREE.BufferGeometry,
): THREE.BufferGeometry {

  const posicion = geometria.getAttribute("position");
  if (!posicion || posicion.count < 3 || posicion.count % 3 !== 0) {
    throw new Error("El STL no contiene triángulos válidos.");
  }

  // Protección temporal: el algoritmo CSG actual no está optimizado para mallas
  // grandes y puede bloquear el hilo principal del navegador.
  const cantidadTriangulos = posicion.count / 3;
  const MAX_TRIANGULOS_UNION = 100_000;
  if (cantidadTriangulos > MAX_TRIANGULOS_UNION) {
    throw new Error(
      `Este STL tiene ${cantidadTriangulos.toLocaleString("es-PE")} triángulos. La unión automática está limitada temporalmente a ${MAX_TRIANGULOS_UNION.toLocaleString("es-PE")} para evitar que el navegador se bloquee. El archivo original no se ha modificado.`,
    );
  }

  const diagnostico = inspeccionarSTL(geometria);
  if (diagnostico.bordesAbiertos || diagnostico.aristasNoManifold || diagnostico.triangulosDegenerados || diagnostico.carasConOrientacionInconsistente) {
    throw new Error("Primero corrige los bordes abiertos, las caras degeneradas y la orientación de la malla. La unión booleana requiere componentes cerrados.");
  }
  if (diagnostico.piezasDesconectadas < 2) return geometria.clone();

  const escala = Math.max(...diagnostico.dimensionesMm, 1);
  const tolerancia = escala * 1e-6;
  const clave = (x: number, y: number, z: number) =>
    [x, y, z].map((v) => Math.round(v / tolerancia)).join(",");
  const ids = new Map<string, number>();
  const coords: THREE.Vector3[] = [];
  const caras: Array<[number, number, number]> = [];
  const aristas = new Map<string, number[]>();
  const padre: number[] = [];

  const vertice = (i: number) => {
    const x = posicion.getX(i), y = posicion.getY(i), z = posicion.getZ(i);
    const k = clave(x, y, z);
    const previo = ids.get(k);
    if (previo !== undefined) return previo;
    const id = coords.length;
    ids.set(k, id);
    coords.push(new THREE.Vector3(x, y, z));
    return id;
  };
  const find = (x: number): number => {
    if (padre[x] !== x) padre[x] = find(padre[x]!);
    return padre[x]!;
  };
  const join = (a: number, b: number) => {
    const ra = find(a), rb = find(b);
    if (ra !== rb) padre[rb] = ra;
  };

  for (let i = 0; i < posicion.count; i += 3) {
    const face: [number, number, number] = [vertice(i), vertice(i + 1), vertice(i + 2)];
    const faceId = caras.length;
    caras.push(face);
    padre.push(faceId);
    for (let j = 0; j < 3; j++) {
      const a = face[j]!, b = face[(j + 1) % 3]!;
      const key = a < b ? `${a}:${b}` : `${b}:${a}`;
      const lista = aristas.get(key) ?? [];
      for (const otro of lista) join(faceId, otro);
      lista.push(faceId);
      aristas.set(key, lista);
    }
  }

  const grupos = new Map<number, Set<number>>();
  caras.forEach((face, i) => {
    const root = find(i);
    const group = grupos.get(root) ?? new Set<number>();
    face.forEach((v) => group.add(v));
    grupos.set(root, group);
  });
  const componentes = [...grupos.values()];
  if (componentes.length !== diagnostico.piezasDesconectadas) {
    throw new Error("No se pudo clasificar de forma consistente los componentes del STL. No se modificó el modelo.");
  }

  // Construye cada componente desde sus caras, preservando coordenadas y triangulación.
  const brushes: Brush[] = [];
  for (const [root, vertices] of grupos) {
    const lista = [...vertices];
    const mapa = new Map(lista.map((v, i) => [v, i]));
    const puntos: number[] = [];
    lista.forEach((v) => puntos.push(coords[v]!.x, coords[v]!.y, coords[v]!.z));
    const indices: number[] = [];
    caras.forEach((face, i) => {
      if (find(i) === root) face.forEach((v) => indices.push(mapa.get(v)!));
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(puntos, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const brush = new Brush(geo, new THREE.MeshStandardMaterial());
    brush.updateMatrixWorld(true);
    brushes.push(brush);
  }

  const evaluator = new Evaluator();
  // Los STL no incluyen coordenadas UV; no deben solicitarse al evaluador CSG.
  evaluator.attributes = ["position", "normal"];
  evaluator.useGroups = false;
  const distanciaMinima = (a: Set<number>, b: Set<number>) => {
    let mejor = Infinity;
    let puntoA = new THREE.Vector3();
    let puntoB = new THREE.Vector3();
    for (const ia of a) for (const ib of b) {
      const d = coords[ia]!.distanceToSquared(coords[ib]!);
      if (d < mejor) {
        mejor = d;
        puntoA = coords[ia]!;
        puntoB = coords[ib]!;
      }
    }
    return { distancia: Math.sqrt(mejor), a: puntoA, b: puntoB };
  };
  const crearPuente = (a: THREE.Vector3, b: THREE.Vector3) => {
    const delta = new THREE.Vector3().subVectors(b, a);
    const longitud = delta.length();
    // Radio automático: también se aplica en contactos existentes para convertir
    // un contacto puntual o de arista en una unión con volumen imprimible.
    const radio = Math.max(0.05, Math.min(0.35, escala * 0.01, Math.max(longitud * 0.25, 0.05)));
    if (longitud <= 1e-5) {
      const geo = new THREE.SphereGeometry(radio, 16, 12);
      const mesh = new Brush(geo, new THREE.MeshStandardMaterial());
      mesh.position.copy(a);
      mesh.updateMatrixWorld(true);
      return mesh;
    }
    const geo = new THREE.CylinderGeometry(radio, radio, longitud + radio * 2, 16, 1, false);
    const centro = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const mesh = new Brush(geo, new THREE.MeshStandardMaterial());
    mesh.position.copy(centro);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    mesh.updateMatrixWorld(true);
    return mesh;
  };

  let acumulado = brushes[0]!;
  try {
    for (let i = 1; i < brushes.length; i++) {
      let mejorIndice = 0;
      let mejorPar = distanciaMinima(componentes[0]!, componentes[i]!);
      // Para componentes adicionales, se conectan por el par de vértices más cercano
      // al componente que se incorpora; el resultado se valida después de cada unión.
      for (let j = 0; j < i; j++) {
        const candidato = distanciaMinima(componentes[j]!, componentes[i]!);
        if (candidato.distancia < mejorPar.distancia) {
          mejorPar = candidato;
          mejorIndice = j;
        }
      }
      void mejorIndice;
      const puente = crearPuente(mejorPar.a, mejorPar.b);
      const conPuente = evaluator.evaluate(acumulado, puente, ADDITION);
      const unido = evaluator.evaluate(conPuente, brushes[i]!, ADDITION);
      if (conPuente !== acumulado) conPuente.geometry.dispose();
      if (acumulado !== brushes[0]!) acumulado.geometry.dispose();
      puente.geometry.dispose();
      acumulado = unido;
    }
    const resultado = acumulado.geometry.clone();
    resultado.computeVertexNormals();
    const validacion = inspeccionarSTL(resultado);
    if (validacion.piezasDesconectadas !== 1 || validacion.bordesAbiertos > 0 || validacion.aristasNoManifold > 0 || validacion.triangulosDegenerados > 0 || validacion.carasConOrientacionInconsistente > 0) {
      resultado.dispose();
      throw new Error("La unión no produjo un sólido continuo y cerrado. Se conserva el STL original.");
    }
    return resultado;
  } finally {
    brushes.forEach((brush) => {
      brush.geometry.dispose();
      if (Array.isArray(brush.material)) brush.material.forEach((m) => m.dispose());
      else brush.material.dispose();
    });
    if (acumulado !== brushes[0]) acumulado.geometry.dispose();
  }
}
