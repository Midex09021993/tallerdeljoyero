import * as THREE from "three";

export type InformeInspeccionSTL = {
  volumenMm3: number;
  dimensionesMm: [number, number, number];
  bordesAbiertos: number;
  aristasNoManifold: number;
  triangulosDegenerados: number;
  carasConOrientacionInconsistente: number;
  piezasDesconectadas: number;
  triangulos: number;
};

type Arista = { cantidad: number; orientacion: number };

const clavePunto = (x: number, y: number, z: number, tolerancia: number) =>
  [x, y, z].map((valor) => Math.round(valor / tolerancia)).join(",");

/** Inspección topológica conservadora para STL indexados y no indexados. No modifica la geometría. */
export function inspeccionarSTL(geometria: THREE.BufferGeometry): InformeInspeccionSTL {
  const posicion = geometria.getAttribute("position");
  if (!posicion || posicion.count < 3 || posicion.count % 3 !== 0) {
    throw new Error("La malla STL no contiene una geometría triangular válida.");
  }

  geometria.computeBoundingBox();
  const caja = geometria.boundingBox;
  if (!caja) throw new Error("No se pudieron calcular las dimensiones del modelo.");

  const dimensiones = caja.getSize(new THREE.Vector3());
  const escala = Math.max(dimensiones.x, dimensiones.y, dimensiones.z, 1);
  const tolerancia = escala * 1e-6;
  const vertices = new Map<string, number>();
  const aristas = new Map<string, Arista>();
  const padre: number[] = [];
  const encontrar = (valor: number): number => {
    let raiz = valor;
    while (padre[raiz] !== raiz) raiz = padre[raiz]!;
    while (padre[valor] !== valor) {
      const siguiente = padre[valor]!;
      padre[valor] = raiz;
      valor = siguiente;
    }
    return raiz;
  };
  const unir = (a: number, b: number) => {
    const ra = encontrar(a), rb = encontrar(b);
    if (ra !== rb) padre[rb] = ra;
  };
  const idVertice = (indice: number) => {
    const clave = clavePunto(posicion.getX(indice), posicion.getY(indice), posicion.getZ(indice), tolerancia);
    const existente = vertices.get(clave);
    if (existente !== undefined) return existente;
    const nuevo = padre.length;
    padre.push(nuevo);
    vertices.set(clave, nuevo);
    return nuevo;
  };

  let volumenFirmado = 0;
  let triangulosDegenerados = 0;
  let carasConOrientacionInconsistente = 0;
  const cantidadTriangulos = Math.floor(posicion.count / 3);

  for (let i = 0; i < posicion.count; i += 3) {
    const ids = [idVertice(i), idVertice(i + 1), idVertice(i + 2)];
    const puntos = ids.map((id) => {
      for (const [clave, valor] of vertices) if (valor === id) {
        const [x, y, z] = clave.split(",").map(Number);
        return [x * tolerancia, y * tolerancia, z * tolerancia] as const;
      }
      return [0, 0, 0] as const;
    });
    const [a, b, c] = puntos;
    const ab = new THREE.Vector3(b![0] - a![0], b![1] - a![1], b![2] - a![2]);
    const ac = new THREE.Vector3(c![0] - a![0], c![1] - a![1], c![2] - a![2]);
    if (ab.cross(ac).length() <= escala * escala * 1e-12) triangulosDegenerados++;
    volumenFirmado += (
      a![0] * (b![1] * c![2] - b![2] * c![1]) +
      a![1] * (b![2] * c![0] - b![0] * c![2]) +
      a![2] * (b![0] * c![1] - b![1] * c![0])
    ) / 6;

    for (let lado = 0; lado < 3; lado++) {
      const desde = ids[lado]!;
      const hasta = ids[(lado + 1) % 3]!;
      const bajo = Math.min(desde, hasta), alto = Math.max(desde, hasta);
      const clave = `${bajo}:${alto}`;
      const registro = aristas.get(clave) ?? { cantidad: 0, orientacion: 0 };
      registro.cantidad++;
      registro.orientacion += desde === bajo ? 1 : -1;
      aristas.set(clave, registro);
    }
    unir(ids[0]!, ids[1]!);
    unir(ids[1]!, ids[2]!);
  }

  let bordesAbiertos = 0;
  let aristasNoManifold = 0;
  for (const arista of aristas.values()) {
    if (arista.cantidad === 1) bordesAbiertos++;
    else if (arista.cantidad > 2) aristasNoManifold++;
    else if (arista.orientacion !== 0) carasConOrientacionInconsistente++;
  }
  const piezas = new Set<number>();
  for (let i = 0; i < padre.length; i++) piezas.add(encontrar(i));

  return {
    volumenMm3: Math.abs(volumenFirmado),
    dimensionesMm: [dimensiones.x, dimensiones.y, dimensiones.z],
    bordesAbiertos,
    aristasNoManifold,
    triangulosDegenerados,
    carasConOrientacionInconsistente,
    piezasDesconectadas: piezas.size,
    triangulos: cantidadTriangulos,
  };
}
