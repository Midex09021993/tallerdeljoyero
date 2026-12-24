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

type Arista = { cantidad: number; orientacion: number; primeraCara: number };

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
  const coordenadas: Array<readonly [number, number, number]> = [];
  const aristas = new Map<string, Arista>();
  const cantidadTriangulos = Math.floor(posicion.count / 3);
  const padreCaras = Array.from({ length: cantidadTriangulos }, (_, i) => i);
  const encontrarCara = (valor: number): number => {
    let raiz = valor;
    while (padreCaras[raiz] !== raiz) raiz = padreCaras[raiz]!;
    while (padreCaras[valor] !== valor) {
      const siguiente = padreCaras[valor]!;
      padreCaras[valor] = raiz;
      valor = siguiente;
    }
    return raiz;
  };
  const unirCaras = (a: number, b: number) => {
    const ra = encontrarCara(a), rb = encontrarCara(b);
    if (ra !== rb) padreCaras[rb] = ra;
  };
  const idVertice = (indice: number) => {
    const clave = clavePunto(posicion.getX(indice), posicion.getY(indice), posicion.getZ(indice), tolerancia);
    const existente = vertices.get(clave);
    if (existente !== undefined) return existente;
    const nuevo = coordenadas.length;
    coordenadas.push([posicion.getX(indice), posicion.getY(indice), posicion.getZ(indice)]);
    vertices.set(clave, nuevo);
    return nuevo;
  };

  let volumenFirmado = 0;
  let triangulosDegenerados = 0;
  let carasConOrientacionInconsistente = 0;
  for (let i = 0; i < posicion.count; i += 3) {
    const ids = [idVertice(i), idVertice(i + 1), idVertice(i + 2)];
    const a = coordenadas[ids[0]!]!;
    const b = coordenadas[ids[1]!]!;
    const c = coordenadas[ids[2]!]!;
    const ab = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const ac = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    if (ab.cross(ac).length() <= escala * escala * 1e-12) triangulosDegenerados++;
    volumenFirmado += (
      a[0] * (b[1] * c[2] - b[2] * c[1]) +
      a[1] * (b[2] * c[0] - b[0] * c[2]) +
      a[2] * (b[0] * c[1] - b[1] * c[0])
    ) / 6;

    for (let lado = 0; lado < 3; lado++) {
      const desde = ids[lado]!;
      const hasta = ids[(lado + 1) % 3]!;
      const bajo = Math.min(desde, hasta), alto = Math.max(desde, hasta);
      const clave = `${bajo}:${alto}`;
      const caraActual = i / 3;
      const registro = aristas.get(clave) ?? { cantidad: 0, orientacion: 0, primeraCara: caraActual };
      if (registro.cantidad > 0) unirCaras(registro.primeraCara, caraActual);
      registro.cantidad++;
      registro.orientacion += desde === bajo ? 1 : -1;
      aristas.set(clave, registro);
    }
  }

  let bordesAbiertos = 0;
  let aristasNoManifold = 0;
  for (const arista of aristas.values()) {
    if (arista.cantidad === 1) bordesAbiertos++;
    else if (arista.cantidad > 2) aristasNoManifold++;
    else if (arista.orientacion !== 0) carasConOrientacionInconsistente++;
  }
  const piezas = new Set<number>();
  for (let i = 0; i < cantidadTriangulos; i++) piezas.add(encontrarCara(i));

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
