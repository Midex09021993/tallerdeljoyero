import { describe, expect, test } from "bun:test";
import * as THREE from "three";
import { inspeccionarSTL } from "../src/lib/impresion3d/inspeccion-stl";

const tetra = (caras = [[0, 2, 1], [0, 1, 3], [1, 2, 3], [2, 0, 3]]) => {
  const puntos = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const datos = caras.flatMap((cara) => cara.flatMap((id) => puntos[id]!));
  const geometria = new THREE.BufferGeometry();
  geometria.setAttribute("position", new THREE.Float32BufferAttribute(datos, 3));
  return geometria;
};

describe("Inspección STL", () => {
  test("reconoce una malla cerrada aunque STL repita vértices por triángulo", () => {
    const informe = inspeccionarSTL(tetra());
    expect(informe.bordesAbiertos).toBe(0);
    expect(informe.aristasNoManifold).toBe(0);
    expect(informe.triangulosDegenerados).toBe(0);
    expect(informe.carasConOrientacionInconsistente).toBe(0);
    expect(informe.piezasDesconectadas).toBe(1);
  });

  test("detecta los bordes abiertos de una cara ausente", () => {
    const informe = inspeccionarSTL(tetra([[0, 2, 1], [0, 1, 3], [1, 2, 3]]));
    expect(informe.bordesAbiertos).toBe(3);
  });

  test("detecta aristas no-manifold", () => {
    const informe = inspeccionarSTL(tetra([[0, 2, 1], [0, 1, 3], [1, 2, 3], [2, 0, 3], [0, 2, 1]]));
    expect(informe.aristasNoManifold).toBeGreaterThan(0);
  });

  test("detecta triángulos degenerados", () => {
    const informe = inspeccionarSTL(tetra([[0, 2, 1], [0, 1, 3], [1, 2, 3], [2, 0, 0]]));
    expect(informe.triangulosDegenerados).toBe(1);
  });

  test("detecta orientación inconsistente entre caras vecinas", () => {
    const informe = inspeccionarSTL(tetra([[0, 2, 1], [0, 1, 3], [1, 3, 2], [2, 0, 3]]));
    expect(informe.carasConOrientacionInconsistente).toBeGreaterThan(0);
  });

  test("no une componentes que solo se tocan en un vértice", () => {
    const primero = tetra();
    const segundo = tetra().scale(-1, -1, -1);
    const datos = [
      ...Array.from(primero.getAttribute("position").array),
      ...Array.from(segundo.getAttribute("position").array),
    ];
    const geometria = new THREE.BufferGeometry();
    geometria.setAttribute("position", new THREE.Float32BufferAttribute(datos, 3));
    expect(inspeccionarSTL(geometria).piezasDesconectadas).toBe(2);
  });

  test("cuenta componentes desconectados", () => {
    const base = tetra();
    const otra = tetra().translate(3, 0, 0);
    const datos = [
      ...Array.from(base.getAttribute("position").array),
      ...Array.from(otra.getAttribute("position").array),
    ];
    const geometria = new THREE.BufferGeometry();
    geometria.setAttribute("position", new THREE.Float32BufferAttribute(datos, 3));
    expect(inspeccionarSTL(geometria).piezasDesconectadas).toBe(2);
  });
});
