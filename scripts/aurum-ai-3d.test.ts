import { describe, expect, test } from "bun:test";
import * as THREE from "three";
import { pesoGramos, repararMalla, revisarMalla, soldar } from "../src/lib/aurum-ai-3d/calidad";
import { quitarFondo } from "../src/lib/aurum-ai-3d/fondo";
import { muestrearVolumen } from "../src/lib/aurum-ai-3d/muestreo";
import { generarRelieve } from "../src/lib/aurum-ai-3d/relieve";
import { conservarCuerpoPrincipal, exportarSTL, extraerSuperficie, nombreBase } from "../src/lib/aurum-ai-3d/malla";

const LADO = 40;

/** Mide la malla con su dimensión mayor escalada a `mm`. */
function analizarMalla(geometria: THREE.BufferGeometry, mm: number) {
  geometria.computeBoundingBox();
  const t = geometria.boundingBox!.getSize(new THREE.Vector3());
  const f = mm / Math.max(t.x, t.y, t.z);
  const informe = revisarMalla(geometria.clone().scale(f, f, f));
  return { ...informe, aristasAbiertas: informe.bordesAbiertos };
}
function campo(esferas: [number, number, number, number][]) {
  const datos = new Float32Array(LADO ** 3);
  for (let z = 0; z < LADO; z += 1)
    for (let y = 0; y < LADO; y += 1)
      for (let x = 0; x < LADO; x += 1)
        for (const [cx, cy, cz, r] of esferas) {
          const i = x + y * LADO + z * LADO * LADO;
          datos[i] = Math.max(datos[i]!, 25 + (r - Math.hypot(x - cx, y - cy, z - cz)) * 10);
        }
  return datos;
}

describe("AURUM AI 3D: malla", () => {
  test("el STL solo contiene los triángulos reales", () => {
    const malla = extraerSuperficie(campo([[20, 20, 20, 10]]), LADO, 25)!;
    const stl = exportarSTL(malla, 25);
    const triangulos = stl.getUint32(80, true);
    expect(triangulos).toBe(malla.getIndex()!.count / 3);
    expect(triangulos).toBeLessThan(20_000);
    expect(stl.byteLength).toBe(84 + triangulos * 50);
  });

  test("queda cerrada aunque toque el borde y tiene el tamaño pedido", () => {
    const malla = extraerSuperficie(campo([[0, 20, 20, 12]]), LADO, 25)!;
    const informe = analizarMalla(conservarCuerpoPrincipal(malla).geometria, 30);
    expect(informe.aristasAbiertas).toBe(0);
    expect(Math.max(informe.ancho, informe.alto, informe.fondo)).toBeCloseTo(30, 4);
  });

  test("el volumen de una esfera es correcto", () => {
    const informe = analizarMalla(extraerSuperficie(campo([[20, 20, 20, 10]]), LADO, 25)!, 20);
    expect(Math.abs(informe.volumenMm3 / ((4 / 3) * Math.PI * 1000) - 1)).toBeLessThan(0.05);
  });

  test("elimina los fragmentos flotantes", () => {
    const malla = extraerSuperficie(campo([[14, 20, 20, 9], [33, 20, 20, 3]]), LADO, 25)!;
    const { geometria, fragmentosEliminados } = conservarCuerpoPrincipal(malla);
    expect(fragmentosEliminados).toBe(1);
    expect(analizarMalla(geometria, 18).alto).toBeCloseTo(18, 0);
  });

  test("devuelve null si no hay superficie", () => {
    expect(extraerSuperficie(new Float32Array(LADO ** 3), LADO, 25)).toBeNull();
  });

  test("quita la extensión del nombre", () => {
    expect(nombreBase("flor.final.jpg")).toBe("flor.final");
    expect(nombreBase(undefined)).toBe("escultura");
  });
});

describe("AURUM AI 3D: muestreo", () => {
  // Densidad exponencial, como la de TripoSR: una esfera de radio 0,5.
  const esfera = async (puntos: Float32Array) => {
    const d = new Float32Array(puntos.length / 3);
    for (let i = 0; i < d.length; i += 1) {
      d[i] = 25 * Math.exp(150 * (0.5 - Math.hypot(puntos[i * 3]!, puntos[i * 3 + 1]!, puntos[i * 3 + 2]!)));
    }
    return d;
  };

  test("la pasada fina da una superficie precisa y cerrada calculando menos puntos", async () => {
    let evaluados = 0;
    const { campo, lado, nivel } = await muestrearVolumen(
      async (p) => { evaluados += p.length / 3; return esfera(p); },
      { celdas: 40, factor: 2, umbral: 25, lote: 4096 },
    );
    expect(lado).toBe(81);
    expect(evaluados).toBeLessThan(lado ** 3 * 0.6);
    const malla = extraerSuperficie(campo, lado, nivel)!;
    const informe = analizarMalla(malla, 10);
    expect(informe.aristasAbiertas).toBe(0);
    // Radio medido en las unidades de la malla (rejilla normalizada a [-1, 1]).
    malla.center();
    const posicion = malla.getAttribute("position");
    let minimo = Infinity, maximo = 0;
    for (let i = 0; i < posicion.count; i += 1) {
      const r = Math.hypot(posicion.getX(i), posicion.getY(i), posicion.getZ(i));
      minimo = Math.min(minimo, r);
      maximo = Math.max(maximo, r);
    }
    expect((maximo - minimo) / maximo).toBeLessThan(0.02);
  });
});

describe("AURUM AI 3D: fondo", () => {
  function imagen(fondo: number[], objeto: number[]) {
    const datos = new Uint8ClampedArray(10 * 10 * 4);
    for (let y = 0; y < 10; y += 1)
      for (let x = 0; x < 10; x += 1) datos.set(x >= 3 && x < 7 && y >= 3 && y < 7 ? objeto : fondo, (y * 10 + x) * 4);
    return datos;
  }

  test("quita fondos claros y oscuros", () => {
    expect(quitarFondo(imagen([250, 250, 250, 255], [180, 140, 40, 255]), 10, 10, 38)).toBe(0.16);
    expect(quitarFondo(imagen([10, 10, 12, 255], [180, 140, 40, 255]), 10, 10, 38)).toBe(0.16);
  });

  test("respeta una imagen que ya es transparente", () => {
    expect(quitarFondo(imagen([0, 0, 0, 0], [0, 0, 0, 255]), 10, 10, 38)).toBe(0.16);
  });
});

describe("AURUM AI 3D: control de calidad y reparación", () => {
  const cubo = () => soldar(new THREE.BoxGeometry(10, 10, 10));
  const conCaras = (cambiar: (indices: number[], posiciones: number[]) => void) => {
    const g = cubo();
    const indices = Array.from(g.getIndex()!.array);
    const posiciones = Array.from(g.getAttribute("position").array);
    cambiar(indices, posiciones);
    const nueva = new THREE.BufferGeometry();
    nueva.setAttribute("position", new THREE.Float32BufferAttribute(posiciones, 3));
    nueva.setIndex(indices);
    return nueva;
  };
  const comprobarReparado = (g: THREE.BufferGeometry) => {
    expect(revisarMalla(g).valida).toBe(false);
    const informe = revisarMalla(repararMalla(g));
    expect(informe.valida).toBe(true);
    expect(informe.piezas).toBe(1);
    expect(informe.volumenMm3).toBeCloseTo(1000, 1);
  };

  test("un cubo correcto pasa y da su peso", () => {
    const informe = revisarMalla(cubo());
    expect(informe.valida).toBe(true);
    expect(informe.volumenMm3).toBeCloseTo(1000, 3);
    expect(pesoGramos(informe.volumenMm3, 15.5)).toBeCloseTo(15.5, 3);
  });
  test("tapa agujeros", () => comprobarReparado(conCaras((i) => i.splice(0, 3))));
  test("tapa un agujero de una cara completa", () => comprobarReparado(conCaras((i) => i.splice(0, 6))));
  test("endereza una cara invertida", () => comprobarReparado(conCaras((i) => { [i[1], i[2]] = [i[2]!, i[1]!]; })));
  test("endereza una malla entera del revés", () => comprobarReparado(conCaras((i) => i.reverse())));
  test("quita caras repetidas (no-manifold)", () => comprobarReparado(conCaras((i) => i.push(i[0]!, i[1]!, i[2]!))));
  test("quita triángulos degenerados", () => comprobarReparado(conCaras((i) => i.push(i[0]!, i[1]!, i[1]!))));
  test("quita una aleta suelta en una arista", () =>
    comprobarReparado(conCaras((i, p) => { p.push(20, 20, 20); i.push(i[0]!, i[1]!, p.length / 3 - 1); })));
  test("cuenta las piezas y conserva las grandes", () => {
    const a = cubo().toNonIndexed().getAttribute("position").array;
    const b = cubo().toNonIndexed().translate(30, 0, 0).getAttribute("position").array;
    const dos = new THREE.BufferGeometry();
    dos.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b], 3));
    expect(revisarMalla(soldar(dos)).piezas).toBe(2);
    expect(revisarMalla(repararMalla(dos)).piezas).toBe(2);
  });
});

describe("AURUM AI 3D: relieve", () => {
  const opciones = { tamanoMm: 30, relieveMm: 3, baseMm: 1, volumen: 0.7, detalle: 0.5, invertir: false };
  function disco(extra: (x: number, y: number) => boolean = () => false) {
    const rgba = new Uint8ClampedArray(64 * 64 * 4);
    for (let y = 0; y < 64; y += 1)
      for (let x = 0; x < 64; x += 1) {
        if (Math.hypot(x - 31.5, y - 31.5) < 24 || extra(x, y)) rgba.set([200, 180 + (x % 7) * 8, 160, 255], (y * 64 + x) * 4);
      }
    return rgba;
  }

  test("es una pieza cerrada, de una sola parte y con las medidas pedidas", () => {
    const informe = revisarMalla(generarRelieve(disco(), 64, 64, opciones));
    expect(informe.valida).toBe(true);
    expect(informe.piezas).toBe(1);
    expect(informe.ancho).toBeGreaterThan(28.5);
    expect(informe.ancho).toBeLessThanOrEqual(30.001);
    expect(informe.fondo).toBeCloseTo(4, 3);
  });

  test("sigue siendo válida con contactos en diagonal y motas sueltas", () => {
    const rgba = disco((x, y) => (x < 8 && y < 8 && (x + y) % 2 === 0) || (x === 60 && y === 60));
    const informe = revisarMalla(generarRelieve(rgba, 64, 64, opciones));
    expect(informe.valida).toBe(true);
    expect(informe.piezas).toBe(1);
  });

  test("avisa si no hay objeto", () => {
    expect(() => generarRelieve(new Uint8ClampedArray(16 * 16 * 4), 16, 16, opciones)).toThrow();
  });
});
