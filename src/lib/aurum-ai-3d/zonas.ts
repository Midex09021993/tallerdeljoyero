/**
 * Zonas de altura de un relieve: qué parte de la foto es marco, hoja, pétalo,
 * etc. y cuánto sobresale. Las propone Gemini y el usuario puede ajustarlas.
 */
export type FormaZona = "plano" | "redondeado" | "cresta";

export type Zona = {
  nombre: string;
  /** 0 = a ras de la base, 1 = lo más alto de la pieza. */
  nivel: number;
  forma: FormaZona;
  /** Contorno cerrado, en fracciones (0–1) del ancho y del alto de la imagen. */
  puntos: [number, number][];
};

const MAXIMO_ZONAS = 80;
const MAXIMO_PUNTOS = 120;
const limitar = (n: number) => Math.max(0, Math.min(1, n));

/**
 * Valida la respuesta del modelo: `{ zonas: [{ nombre, nivel 0–100, forma,
 * contorno: [[y, x], …] 0–1000 }] }`. Gemini da los puntos como [y, x].
 */
export function leerZonas(data: unknown): Zona[] {
  const lista = (data as { zonas?: unknown } | null)?.zonas;
  if (!Array.isArray(lista)) return [];
  const zonas: Zona[] = [];
  for (const item of lista.slice(0, MAXIMO_ZONAS)) {
    const z = item as { nombre?: unknown; nivel?: unknown; forma?: unknown; contorno?: unknown } | null;
    if (!z || !Array.isArray(z.contorno) || typeof z.nivel !== "number" || !Number.isFinite(z.nivel)) continue;
    const puntos: [number, number][] = [];
    for (const par of z.contorno.slice(0, MAXIMO_PUNTOS)) {
      if (!Array.isArray(par) || !Number.isFinite(par[0]) || !Number.isFinite(par[1])) continue;
      puntos.push([limitar(Number(par[1]) / 1000), limitar(Number(par[0]) / 1000)]);
    }
    if (puntos.length < 3) continue;
    zonas.push({
      nombre: (typeof z.nombre === "string" ? z.nombre.trim().slice(0, 60) : "") || `Zona ${zonas.length + 1}`,
      nivel: limitar(z.nivel / 100),
      forma: z.forma === "plano" || z.forma === "cresta" ? z.forma : "redondeado",
      puntos,
    });
  }
  return zonas;
}

function area(puntos: [number, number][]) {
  let suma = 0;
  for (let i = 0; i < puntos.length; i += 1) {
    const [x0, y0] = puntos[i]!, [x1, y1] = puntos[(i + 1) % puntos.length]!;
    suma += x0 * y1 - x1 * y0;
  }
  return Math.abs(suma) / 2;
}

/**
 * Índice de la zona de cada píxel (-1 sin zona). Se pintan de mayor a menor
 * área, para que un detalle nunca quede tapado por la zona que lo contiene.
 */
export function rasterizarZonas(zonas: Zona[], ancho: number, alto: number): Int16Array {
  const mapa = new Int16Array(ancho * alto).fill(-1);
  const orden = zonas.map((_, i) => i).sort((a, b) => area(zonas[b]!.puntos) - area(zonas[a]!.puntos));
  for (const indice of orden) {
    const puntos = zonas[indice]!.puntos;
    for (let y = 0; y < alto; y += 1) {
      const centro = (y + 0.5) / alto;
      const cruces: number[] = [];
      for (let i = 0; i < puntos.length; i += 1) {
        const [x0, y0] = puntos[i]!, [x1, y1] = puntos[(i + 1) % puntos.length]!;
        if (y0 <= centro !== y1 <= centro) cruces.push((x0 + ((centro - y0) / (y1 - y0)) * (x1 - x0)) * ancho);
      }
      cruces.sort((a, b) => a - b);
      for (let c = 0; c + 1 < cruces.length; c += 2) {
        const hasta = Math.min(ancho, Math.ceil(cruces[c + 1]! - 0.5));
        for (let x = Math.max(0, Math.ceil(cruces[c]! - 0.5)); x < hasta; x += 1) mapa[y * ancho + x] = indice;
      }
    }
  }
  return mapa;
}
