
/* ============================================================================
   DEL ORO A LA JOYA — animación guiada por el scroll, hecha 100 % en código.

   El visitante baja por la página y la escena avanza:
   01 oro → 02 fundición → 03 vaciado → 04 temple → 05 la joya terminada.

   - Canvas 2D, sin imágenes ni videos: carga rápido y no pesa en el celular.
   - Solo se redibuja mientras la sección está a la vista.
   - Respeta "reducir movimiento": muestra la joya final y los pasos en lista.
   - El maquetado va en un <style> propio (clases .oro-*) para no depender de
     que Tailwind detecte clases nuevas; los colores usan los del sitio.
   ========================================================================== */

export type Ctx = CanvasRenderingContext2D;
export type RGB = [number, number, number];
export type Pt = [number, number];

/* ───────────────────────────── utilidades ───────────────────────────── */

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Progreso suavizado de `a` a `b` (0→1). */
export const fase = (p: number, a: number, b: number) => smooth(clamp01((p - a) / (b - a)));
/** Progreso lineal de `a` a `b` (0→1). */
export const lineal = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
export const ruido = (x: number) => Math.sin(x * 1.7) * 0.5 + Math.sin(x * 3.1 + 1.3) * 0.3 + Math.sin(x * 7.3 + 2.1) * 0.2;
export const TAU = Math.PI * 2;

export function semilla(n: number) {
  let s = n >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const css = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const mezcla = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export const RAMPA_ORO: [number, RGB][] = [
  [0, hex("#3b2607")], [0.2, hex("#7a5217")], [0.4, hex("#b8862b")], [0.6, hex("#e0b24f")],
  [0.8, hex("#f6dc8c")], [0.92, hex("#fff1c2")], [1, hex("#ffffff")],
];
const RAMPA_BRASA: [number, RGB][] = [
  [0, hex("#3a0c00")], [0.3, hex("#b52a05")], [0.6, hex("#ff7a1a")], [0.85, hex("#ffc45a")], [1, hex("#fff0b0")],
];

export function rampa(r: [number, RGB][], t: number): RGB {
  const x = clamp01(t);
  for (let i = 1; i < r.length; i++) {
    const anterior = r[i - 1];
    const siguiente = r[i];
    if (!anterior || !siguiente) continue;
    if (x <= siguiente[0]) return mezcla(anterior[1], siguiente[1], (x - anterior[0]) / (siguiente[0] - anterior[0]));
  }
  return r[r.length - 1]?.[1] ?? [0, 0, 0];
}

const norm3 = (v: [number, number, number]): [number, number, number] => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const LUZ = norm3([-0.35, 0.62, 0.7]);
const MEDIO = norm3([LUZ[0], LUZ[1], LUZ[2] + 1]);

/** Brillo de metal pulido (0‑1) según la normal ya rotada a la vista. */
function brilloMetal(nx: number, ny: number, nz: number) {
  const d = Math.max(0, nx * LUZ[0] + ny * LUZ[1] + nz * LUZ[2]);
  const h = Math.max(0, nx * MEDIO[0] + ny * MEDIO[1] + nz * MEDIO[2]);
  const bandas = 0.5 + 0.5 * Math.sin(nx * 5.4 + ny * 3.4 + 1.1);
  const cielo = 0.5 + 0.5 * ny;
  return clamp01(0.16 + 0.38 * d + 0.26 * cielo * bandas + 0.55 * Math.pow(h, 26));
}

function colorMetal(t: number, calor: number): RGB {
  const oro = rampa(RAMPA_ORO, t);
  return calor > 0.01 ? mezcla(oro, rampa(RAMPA_BRASA, 0.25 + t * 0.75), clamp01(calor)) : oro;
}

function poli(ctx: Ctx, pts: Pt[]) {
  const primero = pts[0];
  if (!primero) return;
  ctx.beginPath();
  ctx.moveTo(primero[0], primero[1]);
  for (let i = 1; i < pts.length; i++) {
    const punto = pts[i];
    if (punto) ctx.lineTo(punto[0], punto[1]);
  }
  ctx.closePath();
}

export function destello(ctx: Ctx, x: number, y: number, s: number, a: number) {
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = clamp01(a);
  const g = ctx.createRadialGradient(x, y, 0, x, y, s * 0.55);
  g.addColorStop(0, "rgba(255,248,220,1)");
  g.addColorStop(1, "rgba(255,230,160,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, s * 0.55, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,250,235,0.95)";
  ctx.lineCap = "round";
  ctx.lineWidth = s * 0.035;
  ctx.beginPath();
  ctx.moveTo(x - s, y); ctx.lineTo(x + s, y);
  ctx.moveTo(x, y - s); ctx.lineTo(x, y + s);
  ctx.stroke();
  ctx.lineWidth = s * 0.02;
  const d = s * 0.5;
  ctx.beginPath();
  ctx.moveTo(x - d, y - d); ctx.lineTo(x + d, y + d);
  ctx.moveTo(x - d, y + d); ctx.lineTo(x + d, y - d);
  ctx.stroke();
  ctx.restore();
}

export function brillo(ctx: Ctx, x: number, y: number, r: number, color: string, a: number) {
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = clamp01(a);
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/* ───────────────────────── datos de la escena ───────────────────────── */

export interface Pepita { x: number; y: number; r: number; fase: number; pts: Pt[]; facetas: number[]; brillos: number[] }
interface Grano { ox: number; oy: number; tx: number; ty: number; retraso: number; arco: number; giro: number; tam: number; col: string }
export interface Mundo {
  pepitas: Pepita[];
  granos: Grano[];
  motas: Pt[]; // granalla dentro del crisol
  chispas: { a: number; r: number; f: number }[];
  burbujas: { x: number; v: number; f: number; r: number }[];
  gotas: { x: number; v: number; f: number }[];
  vapor: { x: number; f: number; r: number }[];
  corcho: { x: number; y: number; r: number }[];
  suelo: Pepita[];
  rotCongelada: number;
}

export const ROT_PEPITA = (p: number) => 0.4 + Math.min(p, 0.2) * 5;

function crearPepita(rnd: () => number, x: number, y: number, r: number): Pepita {
  const n = 15;
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU + (rnd() - 0.5) * 0.25;
    const rad = r * (0.68 + 0.5 * rnd());
    pts.push([Math.cos(ang) * rad, Math.sin(ang) * rad * 0.85]);
  }
  return {
    x, y, r, fase: rnd() * 6, pts,
    facetas: pts.map(() => rnd()),
    brillos: [Math.floor(rnd() * n), Math.floor(rnd() * n), Math.floor(rnd() * n)],
  };
}

function dentro(pts: Pt[], x: number, y: number) {
  let c = false;
  if (pts.length < 3) return false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const puntoI = pts[i];
    const puntoJ = pts[j];
    if (!puntoI || !puntoJ) continue;
    const [xi, yi] = puntoI;
    const [xj, yj] = puntoJ;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

export function crearMundo(granosTotal: number): Mundo {
  const rnd = semilla(20240611);
  const pepitas = [crearPepita(rnd, -0.3, -0.3, 0.2), crearPepita(rnd, 0.3, -0.42, 0.23)];
  const rotC = ROT_PEPITA(1);
  const granos: Grano[] = [];
  let guard = 0;
  while (granos.length < granosTotal && guard++ < granosTotal * 40) {
    const idx = granos.length % 2;
    const pp = pepitas[idx];
    if (!pp) continue;
    const lx = (rnd() - 0.5) * pp.r * 2.4;
    const ly = (rnd() - 0.5) * pp.r * 2.0;
    if (!dentro(pp.pts, lx, ly)) continue;
    const rr = rotC + idx * 0.9;
    const c = Math.cos(rr);
    const s = Math.sin(rr);
    const ox = pp.x + lx * c - ly * s;
    const oy = pp.y + lx * s + ly * c;
    granos.push({
      ox, oy,
      tx: (rnd() - 0.5) * 0.74,
      ty: 0.2 + (rnd() - 0.5) * 0.08,
      retraso: clamp01((ox + 0.6) / 1.2) * 0.45 + rnd() * 0.2,
      arco: 0.1 + rnd() * 0.22,
      giro: (rnd() - 0.5) * 0.5,
      tam: 0.005 + rnd() * 0.009,
      col: css(rampa(RAMPA_ORO, 0.4 + rnd() * 0.5)),
    });
  }
  const motas: Pt[] = [];
  for (let i = 0; i < 260; i++) {
    const a = rnd() * TAU;
    const r = Math.sqrt(rnd());
    motas.push([Math.cos(a) * r * 0.43, 0.2 + Math.sin(a) * r * 0.085]);
  }
  return {
    pepitas, granos, motas,
    chispas: Array.from({ length: 22 }, () => ({ a: rnd() * TAU, r: Math.sqrt(rnd()), f: rnd() * 6 })),
    burbujas: Array.from({ length: 16 }, () => ({ x: (rnd() - 0.5) * 0.4, v: 0.5 + rnd() * 0.7, f: rnd() * 0.12, r: 0.006 + rnd() * 0.01 })),
    gotas: Array.from({ length: 14 }, () => ({ x: (rnd() - 0.5) * 0.36, v: 0.7 + rnd() * 0.6, f: rnd() * 0.04 })),
    vapor: Array.from({ length: 10 }, () => ({ x: (rnd() - 0.5) * 0.4, f: rnd() * 0.05, r: 0.06 + rnd() * 0.06 })),
    corcho: Array.from({ length: 90 }, () => ({ x: rnd() * 2 - 1, y: rnd(), r: 0.002 + rnd() * 0.004 })),
    suelo: [
      crearPepita(rnd, -0.66, 0.77, 0.05), crearPepita(rnd, -0.52, 0.8, 0.034),
      crearPepita(rnd, 0.6, 0.79, 0.045), crearPepita(rnd, 0.5, 0.74, 0.03),
    ],
    rotCongelada: rotC,
  };
}

/* ───────────────────────────── dibujo ───────────────────────────── */

export function dibujarPepita(ctx: Ctx, pp: Pepita, t: number, rot: number, alpha: number, escala: number, flota = true) {
  if (alpha <= 0.01) return;
  const n = pp.pts.length;
  ctx.save();
  ctx.translate(pp.x, pp.y + (flota ? Math.sin(t * 1.3 + pp.fase) * 0.018 : 0));
  ctx.rotate(rot);
  ctx.scale(escala, escala);
  ctx.globalAlpha = alpha;
  const cx = -pp.r * 0.12;
  const cy = -pp.r * 0.16;
  const luzAng = -2.2;
  for (let i = 0; i < n; i++) {
    const a = pp.pts[i];
    const b = pp.pts[(i + 1) % n];
    if (!a || !b) continue;
    const ang = Math.atan2((a[1] + b[1]) / 2, (a[0] + b[0]) / 2) + rot;
    const br = 0.5 + 0.5 * Math.cos(ang - luzAng);
    const faceta = pp.facetas[i] ?? 0.5;
    const tono = 0.2 + 0.5 * br + (faceta - 0.5) * 0.3;
    ctx.fillStyle = css(rampa(RAMPA_ORO, tono));
    poli(ctx, [[cx, cy], a, b]);
    ctx.fill();
    ctx.strokeStyle = css(rampa(RAMPA_ORO, tono), 1);
    ctx.lineWidth = 0.003;
    ctx.stroke();
  }
  // grietas y contorno
  ctx.strokeStyle = "rgba(60,35,5,0.28)";
  ctx.lineWidth = 0.004;
  ctx.beginPath();
  for (let i = 0; i < n; i += 2) {
    const punto = pp.pts[i];
    if (punto) { ctx.moveTo(cx, cy); ctx.lineTo(punto[0] * 0.92, punto[1] * 0.92); }
  }
  ctx.stroke();
  poli(ctx, pp.pts);
  ctx.strokeStyle = "rgba(60,35,5,0.4)";
  ctx.lineWidth = 0.005;
  ctx.stroke();
  // lomos claros
  ctx.fillStyle = "rgba(255,244,200,0.28)";
  for (let i = 0; i < 3; i++) {
    const indice = pp.brillos[i];
    const q = indice === undefined ? undefined : pp.pts[indice];
    if (!q) continue;
    ctx.beginPath();
    ctx.ellipse(q[0] * 0.55, q[1] * 0.55, pp.r * 0.12, pp.r * 0.06, ang3(i), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // destellos (en coordenadas del mundo, sin rotar)
  for (let i = 0; i < 3; i++) {
    const indice = pp.brillos[i];
    const q = indice === undefined ? undefined : pp.pts[indice];
    if (!q) continue;
    const c = Math.cos(rot), s = Math.sin(rot);
    const wx = pp.x + (q[0] * c - q[1] * s) * escala;
    const wy = pp.y + (flota ? Math.sin(t * 1.3 + pp.fase) * 0.018 : 0) + (q[0] * s + q[1] * c) * escala;
    const pulso = Math.pow(Math.max(0, Math.sin(t * 2.1 + i * 2.3 + pp.fase)), 8);
    destello(ctx, wx, wy, pp.r * 0.38, pulso * alpha);
  }
}
const ang3 = (i: number) => i * 1.3 + 0.4;

/* ── anillo de sello (geometría 3D simple proyectada) ── */

interface Cara { p: Pt[]; z: number; c: string }

export function anillo(ctx: Ctx, x: number, y: number, esc: number, giro: number, inclina: number, calor: number, alpha: number): Pt {
  const R = 0.25, MIT = 0.085, G = 0.032;
  const cI = Math.cos(inclina), sI = Math.sin(inclina), cg = Math.cos(giro), sg = Math.sin(giro);
  const rot = (px: number, py: number, pz: number): [number, number, number] => {
    const x1 = px * cg + pz * sg;
    const z1 = -px * sg + pz * cg;
    return [x1, py * cI - z1 * sI, py * sI + z1 * cI];
  };
  const proy = (v: [number, number, number]): Pt => [x + v[0] * esc, y - v[1] * esc];
  const caras: Cara[] = [];
  const N = 64;
  const tono = (n: [number, number, number], k = 1, extra = 0) => css(colorMetal(clamp01(brilloMetal(n[0], n[1], n[2]) * k + extra), calor));

  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * TAU, a1 = ((i + 1.15) / N) * TAU, am = ((i + 0.5) / N) * TAU;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const nOut = rot(Math.cos(am), Math.sin(am), 0);
    if (nOut[2] > 0) {
      const q: Pt[] = [
        proy(rot(R * c0, R * s0, MIT)), proy(rot(R * c1, R * s1, MIT)),
        proy(rot(R * c1, R * s1, -MIT)), proy(rot(R * c0, R * s0, -MIT)),
      ];
      caras.push({ p: q, z: rot(R * Math.cos(am), R * Math.sin(am), 0)[2], c: tono(nOut) });
    } else {
      const ri = R - G;
      const nIn = rot(-Math.cos(am), -Math.sin(am), 0);
      const q: Pt[] = [
        proy(rot(ri * c0, ri * s0, MIT)), proy(rot(ri * c1, ri * s1, MIT)),
        proy(rot(ri * c1, ri * s1, -MIT)), proy(rot(ri * c0, ri * s0, -MIT)),
      ];
      caras.push({ p: q, z: rot(ri * Math.cos(am), ri * Math.sin(am), 0)[2] - 0.01, c: tono(nIn, 0.72) });
    }
    // cantos frontal y trasero
    for (const sgn of [1, -1]) {
      const nE = rot(0, 0, sgn);
      if (nE[2] <= 0.02) continue;
      const ri = R - G;
      const q: Pt[] = [
        proy(rot(R * c0, R * s0, MIT * sgn)), proy(rot(R * c1, R * s1, MIT * sgn)),
        proy(rot(ri * c1, ri * s1, MIT * sgn)), proy(rot(ri * c0, ri * s0, MIT * sgn)),
      ];
      caras.push({ p: q, z: rot(R * Math.cos(am), R * Math.sin(am), MIT * sgn)[2] + 0.005, c: tono(nE, 1.05, 0.1) });
    }
  }

  // sello: óvalo con pared y cara superior
  const ax = 0.15, az = 0.115, yAlto = R + 0.045, yBajo = R - 0.02, M = 30;
  for (let i = 0; i < M; i++) {
    const b0 = (i / M) * TAU, b1 = ((i + 1.1) / M) * TAU, bm = ((i + 0.5) / M) * TAU;
    const nW = rot(Math.cos(bm) / ax, 0, Math.sin(bm) / az);
    const l = Math.hypot(nW[0], nW[1], nW[2]) || 1;
    const nn: [number, number, number] = [nW[0] / l, nW[1] / l, nW[2] / l];
    if (nn[2] <= 0) continue;
    const q: Pt[] = [
      proy(rot(ax * Math.cos(b0), yAlto, az * Math.sin(b0))), proy(rot(ax * Math.cos(b1), yAlto, az * Math.sin(b1))),
      proy(rot(ax * Math.cos(b1), yBajo, az * Math.sin(b1))), proy(rot(ax * Math.cos(b0), yBajo, az * Math.sin(b0))),
    ];
    caras.push({ p: q, z: rot(ax * Math.cos(bm), (yAlto + yBajo) / 2, az * Math.sin(bm))[2] + 0.02, c: tono(nn, 1, 0.04) });
  }
  const nTop = rot(0, 1, 0);
  const placaCentro: Pt = proy(rot(0, yAlto, 0));
  const topPts: Pt[] = [];
  for (let i = 0; i < M; i++) topPts.push(proy(rot(ax * Math.cos((i / M) * TAU), yAlto, az * Math.sin((i / M) * TAU))));
  const hundPts: Pt[] = [];
  for (let i = 0; i < M; i++) hundPts.push(proy(rot(ax * 0.74 * Math.cos((i / M) * TAU), yAlto, az * 0.74 * Math.sin((i / M) * TAU))));

  caras.sort((a, b) => a.z - b.z);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = "round";
  for (const c of caras) {
    poli(ctx, c.p);
    ctx.fillStyle = c.c;
    ctx.fill();
    ctx.strokeStyle = c.c;
    ctx.lineWidth = 0.004;
    ctx.stroke();
  }
  if (nTop[2] > 0) {
    const bt = brilloMetal(nTop[0], nTop[1], nTop[2]);
    poli(ctx, topPts);
    ctx.fillStyle = css(colorMetal(clamp01(bt + 0.06), calor));
    ctx.fill();
    ctx.strokeStyle = css(colorMetal(clamp01(bt + 0.28), calor));
    ctx.lineWidth = 0.006;
    ctx.stroke();
    poli(ctx, hundPts);
    ctx.fillStyle = css(colorMetal(clamp01(bt - 0.07), calor));
    ctx.fill();
    ctx.strokeStyle = "rgba(70,40,5,0.35)";
    ctx.lineWidth = 0.003;
    ctx.stroke();
    // reflejo suave sobre la cara del sello
    ctx.save();
    poli(ctx, hundPts);
    ctx.clip();
    const g = ctx.createLinearGradient(placaCentro[0] - 0.12 * esc, placaCentro[1] - 0.08 * esc, placaCentro[0] + 0.1 * esc, placaCentro[1] + 0.08 * esc);
    g.addColorStop(0, "rgba(255,250,230,0.55)");
    g.addColorStop(0.45, "rgba(255,250,230,0)");
    g.addColorStop(1, "rgba(255,250,230,0.12)");
    ctx.fillStyle = g;
    ctx.fillRect(placaCentro[0] - 0.3 * esc, placaCentro[1] - 0.3 * esc, 0.6 * esc, 0.6 * esc);
    ctx.restore();
  }
  ctx.restore();
  return placaCentro;
}

/* ── crisol, antorcha, molde, vaso, pedestal ── */

export interface OpcCrisol { x: number; y: number; incl: number; m: number; grano: number; nivel: number; t: number; alpha: number }

export function crisol(ctx: Ctx, mundo: Mundo, o: OpcCrisol) {
  if (o.alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = o.alpha;
  ctx.translate(o.x + 0.5, o.y + 0.2);
  ctx.rotate(o.incl);
  ctx.translate(-0.5, -0.2);

  // asa y pico
  ctx.fillStyle = "#23272c";
  ctx.beginPath();
  ctx.moveTo(0.44, 0.34); ctx.lineTo(0.84, 0.36); ctx.quadraticCurveTo(0.9, 0.38, 0.84, 0.42); ctx.lineTo(0.46, 0.44);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(190,195,202,0.35)";
  ctx.lineWidth = 0.006;
  ctx.stroke();
  ctx.fillStyle = "#2b3035";
  ctx.beginPath();
  ctx.moveTo(0.42, 0.12); ctx.lineTo(0.7, 0.17); ctx.lineTo(0.5, 0.29);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // cuerpo
  const gc = ctx.createLinearGradient(-0.52, 0, 0.52, 0);
  gc.addColorStop(0, "#14161a"); gc.addColorStop(0.28, "#474d54"); gc.addColorStop(0.5, "#2a2e33"); gc.addColorStop(1, "#121417");
  ctx.fillStyle = gc;
  ctx.beginPath();
  ctx.moveTo(-0.5, 0.2);
  ctx.bezierCurveTo(-0.53, 0.5, -0.27, 0.69, 0, 0.69);
  ctx.bezierCurveTo(0.27, 0.69, 0.53, 0.5, 0.5, 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(170,176,184,0.3)";
  ctx.lineWidth = 0.006;
  ctx.stroke();

  // borde exterior del aro
  ctx.beginPath();
  ctx.ellipse(0, 0.2, 0.5, 0.12, 0, 0, TAU);
  ctx.fillStyle = "#3b4047";
  ctx.fill();
  ctx.strokeStyle = "rgba(205,210,216,0.55)";
  ctx.lineWidth = 0.007;
  ctx.stroke();

  // interior
  ctx.beginPath();
  ctx.ellipse(0, 0.2, 0.455, 0.098, 0, 0, TAU);
  ctx.fillStyle = "#0d0f11";
  ctx.fill();

  const rr = Math.sqrt(clamp01(o.nivel));
  if (rr > 0.02) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0.2, 0.455, 0.098, 0, 0, TAU);
    ctx.clip();
    // granalla
    const cob = o.grano * (1 - o.m);
    if (cob > 0.01) {
      for (let i = 0; i < mundo.motas.length; i++) {
        const q = mundo.motas[i];
        if (!q) continue;
        ctx.fillStyle = css(rampa(RAMPA_ORO, 0.35 + ((i * 37) % 100) / 180), clamp01(cob) * 0.95);
        ctx.beginPath();
        ctx.ellipse(q[0], q[1], 0.011, 0.007, 0, 0, TAU);
        ctx.fill();
      }
    }
    // metal líquido
    if (o.m > 0.01) {
      ctx.save();
      ctx.globalAlpha *= o.m;
      const lg = ctx.createRadialGradient(0, 0.2, 0, 0, 0.2, 0.46 * rr);
      lg.addColorStop(0, "#fff3b0"); lg.addColorStop(0.4, "#ffc247"); lg.addColorStop(0.8, "#ff7314"); lg.addColorStop(1, "#a62a00");
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.ellipse(0, 0.2, 0.455 * rr, 0.098 * rr, 0, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = "lighter";
      for (const c of mundo.chispas) {
        const k = Math.max(0, Math.sin(o.t * 1.6 + c.f * 3));
        const px = Math.cos(c.a + o.t * 0.15) * c.r * 0.4 * rr;
        const py = 0.2 + Math.sin(c.a + o.t * 0.15) * c.r * 0.075 * rr;
        ctx.fillStyle = `rgba(255,236,160,${0.25 + k * 0.6})`;
        ctx.beginPath();
        ctx.ellipse(px, py, 0.012 + k * 0.008, 0.006, 0, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();
  // halo del metal fundido
  if (o.m > 0.05 && o.nivel > 0.05) {
    const c = Math.cos(o.incl), s = Math.sin(o.incl);
    const wx = o.x + 0.5 + (-0.5) * c - 0 * s;
    const wy = o.y + 0.2 + (-0.5) * s;
    brillo(ctx, wx, wy, 0.75, "rgba(255,140,40,0.55)", o.m * o.alpha * (0.85 + 0.15 * ruido(o.t * 4)) * Math.sqrt(o.nivel));
  }
}

/** Punta del pico del crisol en coordenadas de escena. */
export function puntaPico(o: { x: number; y: number; incl: number }): Pt {
  const dx = 0.7 - 0.5, dy = 0.17 - 0.2;
  const c = Math.cos(o.incl), s = Math.sin(o.incl);
  return [o.x + 0.5 + dx * c - dy * s, o.y + 0.2 + dx * s + dy * c];
}

export function antorcha(ctx: Ctx, t: number, f: number, desliza: number) {
  if (f <= 0.01 && desliza >= 0.99) return;
  const dest: Pt = [0.0, 0.2];
  const punta: Pt = [0.5 + desliza * 0.6, -0.1 - desliza * 0.3];
  const ang = Math.atan2(dest[1] - punta[1], dest[0] - punta[0]);
  ctx.save();
  ctx.translate(punta[0], punta[1]);
  ctx.rotate(ang);
  // cuerpo (hacia atrás desde la punta)
  const gt = ctx.createLinearGradient(0, -0.035, 0, 0.035);
  gt.addColorStop(0, "#e1e5e9"); gt.addColorStop(0.5, "#8d949b"); gt.addColorStop(1, "#4b5157");
  ctx.fillStyle = gt;
  ctx.fillRect(-0.55, -0.026, 0.55, 0.052);
  ctx.fillStyle = "#c58f3a";
  ctx.fillRect(-0.95, -0.05, 0.4, 0.1);
  ctx.fillStyle = "#2c3036";
  ctx.fillRect(-0.04, -0.034, 0.05, 0.068);
  // llama
  if (f > 0.01) {
    const fl = 0.9 + 0.12 * ruido(t * 9);
    const L = 0.52 * f * fl, w = 0.14 * (0.95 + 0.1 * ruido(t * 7 + 2));
    ctx.globalCompositeOperation = "lighter";
    const capa = (len: number, wd: number, c0: string, c1: string, a: number) => {
      const g = ctx.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, c0); g.addColorStop(1, c1);
      ctx.globalAlpha = a * Math.min(1, f * 1.4);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -wd * 0.45);
      ctx.quadraticCurveTo(len * 0.55, -wd * 1.15, len, 0);
      ctx.quadraticCurveTo(len * 0.55, wd * 1.15, 0, wd * 0.45);
      ctx.closePath();
      ctx.fill();
    };
    capa(L, w, "rgba(255,170,60,0.85)", "rgba(255,90,10,0)", 0.85);
    capa(L * 0.78, w * 0.66, "rgba(255,240,170,0.95)", "rgba(255,200,90,0)", 0.9);
    capa(L * 0.5, w * 0.36, "rgba(190,225,255,1)", "rgba(80,140,255,0)", 0.95);
  }
  ctx.restore();
}

export function molde(ctx: Ctx, x: number, y: number, alpha: number, g: number) {
  if (alpha <= 0.01) return;
  const rx = 0.17, ry = 0.05, h = 0.34;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  // placa base
  const gp = ctx.createLinearGradient(0, h, 0, h + 0.07);
  gp.addColorStop(0, "#dfe3e7"); gp.addColorStop(1, "#6c747c");
  ctx.fillStyle = gp;
  ctx.fillRect(-0.32, h - 0.005, 0.64, 0.065);
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.fillRect(-0.32, h - 0.005, 0.64, 0.006);
  // cuerpo
  const gr = ctx.createLinearGradient(-rx, 0, rx, 0);
  gr.addColorStop(0, "#59616a"); gr.addColorStop(0.18, "#b8c0c8"); gr.addColorStop(0.38, "#f0f3f6");
  gr.addColorStop(0.6, "#a4acb4"); gr.addColorStop(0.85, "#656d76"); gr.addColorStop(1, "#4a5159");
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.moveTo(-rx, 0);
  ctx.lineTo(-rx, h);
  ctx.ellipse(0, h, rx, ry, 0, Math.PI, 0, true);
  ctx.lineTo(rx, 0);
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI, true);
  ctx.closePath();
  ctx.fill();
  // tapa
  const gtp = ctx.createLinearGradient(-rx, -ry, rx, ry);
  gtp.addColorStop(0, "#f4f6f8"); gtp.addColorStop(1, "#8d959d");
  ctx.fillStyle = gtp;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#17120e";
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.5, ry * 0.5, 0, 0, TAU);
  ctx.fill();
  // ranura que deja ver el metal caliente
  ctx.fillStyle = "#0f0c0a";
  ctx.fillRect(-0.02, 0.075, 0.04, 0.2);
  ctx.restore();
  if (g > 0.01) {
    brillo(ctx, x, y, 0.28, "rgba(255,140,40,0.95)", g * alpha);
    ctx.save();
    ctx.globalAlpha = alpha * g;
    ctx.translate(x, y);
    const gs = ctx.createLinearGradient(0, 0.075, 0, 0.275);
    gs.addColorStop(0, "#fff0a0"); gs.addColorStop(0.5, "#ff9a22"); gs.addColorStop(1, "#c4380a");
    ctx.fillStyle = gs;
    ctx.fillRect(-0.017, 0.08, 0.034, 0.19);
    ctx.restore();
    brillo(ctx, x, y + 0.17, 0.22, "rgba(255,120,30,0.75)", g * alpha);
  }
}

export function chorro(ctx: Ctx, a: Pt, b: Pt, ancho: number, alpha: number, t: number) {
  if (alpha <= 0.01) return;
  const c: Pt = [a[0] + (b[0] - a[0]) * 0.12, a[1] + (b[1] - a[1]) * 0.6];
  ctx.save();
  ctx.lineCap = "round";
  ctx.globalCompositeOperation = "lighter";
  const trazo = (w: number, col: string, al: number) => {
    ctx.globalAlpha = clamp01(alpha * al);
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.quadraticCurveTo(c[0] + 0.004 * ruido(t * 20), c[1], b[0], b[1]);
    ctx.stroke();
  };
  trazo(ancho * 3.4, "rgba(255,110,20,0.35)", 1);
  trazo(ancho * 1.7, "rgba(255,170,50,0.9)", 1);
  trazo(ancho * 0.7, "rgba(255,246,190,1)", 1);
  ctx.restore();
  brillo(ctx, b[0], b[1], 0.12, "rgba(255,200,90,0.9)", alpha);
}

export function vasoAtras(ctx: Ctx, x: number, y: number, alpha: number, aguaY: number) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  const rt = 0.36, rb = 0.3, h = 0.58, ry = 0.075;
  // cuerpo de agua
  const ga = ctx.createLinearGradient(0, aguaY, 0, h);
  ga.addColorStop(0, "rgba(176,214,232,0.5)"); ga.addColorStop(1, "rgba(120,170,200,0.55)");
  ctx.fillStyle = ga;
  const wl = lerp(rt, rb, (aguaY) / h);
  ctx.beginPath();
  ctx.moveTo(-wl, aguaY);
  ctx.lineTo(-rb, h);
  ctx.ellipse(0, h, rb, ry * 0.85, 0, Math.PI, 0, true);
  ctx.lineTo(wl, aguaY);
  ctx.ellipse(0, aguaY, wl, ry * 0.95, 0, 0, Math.PI, true);
  ctx.closePath();
  ctx.fill();
  // aro trasero
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 0.006;
  ctx.beginPath();
  ctx.ellipse(0, 0, rt, ry, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

export function vasoFrente(ctx: Ctx, x: number, y: number, alpha: number, aguaY: number, ondas: number) {
  if (alpha <= 0.01) return;
  const rt = 0.36, rb = 0.3, h = 0.58, ry = 0.075;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  const wl = lerp(rt, rb, aguaY / h);
  // superficie del agua
  ctx.fillStyle = "rgba(215,238,248,0.32)";
  ctx.beginPath();
  ctx.ellipse(0, aguaY, wl, ry * 0.95, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  ctx.lineWidth = 0.004;
  ctx.stroke();
  // ondas
  if (ondas > 0 && ondas < 1) {
    for (let k = 0; k < 3; k++) {
      const q = clamp01(ondas * 1.3 - k * 0.18);
      if (q <= 0 || q >= 1) continue;
      ctx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - q)})`;
      ctx.lineWidth = 0.005;
      ctx.beginPath();
      ctx.ellipse(0, aguaY, 0.06 + q * (wl - 0.07), (0.06 + q * (wl - 0.07)) * 0.2, 0, 0, TAU);
      ctx.stroke();
    }
  }
  // velo de agua por delante
  const gf = ctx.createLinearGradient(0, aguaY, 0, h);
  gf.addColorStop(0, "rgba(190,225,240,0.18)"); gf.addColorStop(1, "rgba(120,170,200,0.28)");
  ctx.fillStyle = gf;
  ctx.beginPath();
  ctx.moveTo(-wl, aguaY);
  ctx.ellipse(0, aguaY, wl, ry * 0.95, 0, Math.PI, 0, true);
  ctx.lineTo(rb, h);
  ctx.ellipse(0, h, rb, ry * 0.85, 0, 0, Math.PI);
  ctx.lineTo(-rb, h);
  ctx.closePath();
  ctx.fill();
  // paredes y reflejos
  const gw = ctx.createLinearGradient(-rt, 0, rt, 0);
  gw.addColorStop(0, "rgba(255,255,255,0.75)"); gw.addColorStop(0.1, "rgba(255,255,255,0.12)");
  gw.addColorStop(0.9, "rgba(255,255,255,0.12)"); gw.addColorStop(1, "rgba(255,255,255,0.6)");
  ctx.strokeStyle = gw;
  ctx.lineWidth = 0.008;
  ctx.beginPath();
  ctx.moveTo(-rt, 0); ctx.lineTo(-rb, h);
  ctx.moveTo(rt, 0); ctx.lineTo(rb, h);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, h, rb, ry * 0.85, 0, 0, Math.PI);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 0.007;
  ctx.beginPath();
  ctx.ellipse(0, 0, rt, ry, 0, 0, Math.PI);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.3)";
  ctx.beginPath();
  ctx.roundRect(-0.27, 0.04, 0.03, 0.44, 0.015);
  ctx.fill();
  ctx.restore();
}

export function pedestal(ctx: Ctx, mundo: Mundo, x: number, y: number, alpha: number) {
  if (alpha <= 0.01) return;
  const rx = 0.3, ry = 0.07, h = 0.28;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(70,48,12,0.16)";
  ctx.beginPath();
  ctx.ellipse(0.04, h + 0.02, rx * 1.18, ry * 1.1, 0, 0, TAU);
  ctx.fill();
  const g = ctx.createLinearGradient(-rx, 0, rx, 0);
  g.addColorStop(0, "#b8a077"); g.addColorStop(0.3, "#e6d5b0"); g.addColorStop(0.65, "#d3bf93"); g.addColorStop(1, "#a58c60");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-rx, 0);
  ctx.lineTo(-rx, h);
  ctx.ellipse(0, h, rx, ry, 0, Math.PI, 0, true);
  ctx.lineTo(rx, 0);
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI, true);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#e9dab6";
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(120,92,50,0.5)";
  for (const m of mundo.corcho) {
    const px = m.x * rx * 0.96;
    if (m.y < 0.35) {
      const qy = (m.y / 0.35 - 0.5) * 2 * ry * Math.sqrt(Math.max(0, 1 - (m.x * m.x)));
      ctx.beginPath(); ctx.arc(px, qy * 0.9, m.r, 0, TAU); ctx.fill();
    } else {
      const base = ry * Math.sqrt(Math.max(0, 1 - m.x * m.x));
      ctx.beginPath(); ctx.arc(px, ((m.y - 0.35) / 0.65) * (h - 0.02) + base * 0.4, m.r, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

/* ─────────────────────── composición de la escena ─────────────────────── */

export interface Geom { W: number; H: number; sx: number; sy: number; u: number }

/** Dónde empieza cada capítulo (0‑1 del recorrido). */
export const CAPITULOS = [0, 0.2, 0.5, 0.7, 0.88];
export const FONDO_CLARO: RGB = hex("#f6f1e6");
export const FONDO_OSCURO: RGB = hex("#1c1612");

export function nivelOscuro(p: number) {
  return clamp01(fase(p, 0.22, 0.3) - fase(p, 0.82, 0.9));
}

/* ───────────── cámara compartida con el shader 3D ───────────── */

/** Cámara ortográfica inclinada 14° hacia abajo (la misma que usa el shader). */
export const CAM = { sp: 0.24192, cp: 0.9703 };
/** Altura 3D (eje Y hacia arriba) a partir de la coordenada vertical 2D del escenario. */
export const alto3D = (ys: number) => -ys / CAM.cp;
/** Proyecta un punto 3D al escenario 2D (x a la derecha, y hacia abajo). */
export const proyectar = (x: number, y: number, z: number): Pt => [x, -y * CAM.cp + z * CAM.sp];

/** Matriz 3×3 (por filas) que lleva el anillo de su espacio local al mundo: giro sobre Y y luego inclinación sobre X. */
export function matrizAnillo(giro: number, incl: number): number[] {
  const cg = Math.cos(giro), sg = Math.sin(giro), ci = Math.cos(incl), si = Math.sin(incl);
  return [cg, 0, sg, si * sg, ci, -si * cg, -ci * sg, si, ci * cg];
}

/* ───────────── estado de la escena según el scroll ───────────── */

export interface Estado {
  p: number; t: number; oscuro: number;
  rotP: number; aPep: number; escP: number; d: number;
  entra: number; sale: number;
  crisolO: OpcCrisol; antF: number; antD: number;
  moldeX: number; moldeY: number; mAlpha: number; gMolde: number; moldeXd: number;
  sp: number; anchoChorro: number;
  vAl: number; vY: number; aguaY: number;
  sube: number; anilloY: number; calor: number; aAn: number; giro: number; incl2: number;
  rip: number; gt: number; fin: number;
  pAl: number; pedY: number; sAl: number;
}

export function calcularEstado(p: number, t: number): Estado {
  const entra = fase(p, 0.22, 0.32);
  const sale = fase(p, 0.68, 0.74);
  const mover = fase(p, 0.5, 0.6);
  const incl = 0.85 * fase(p, 0.52, 0.62) - 0.85 * fase(p, 0.66, 0.7);
  const sube = fase(p, 0.88, 0.96);
  const caida = lineal(p, 0.75, 0.82);
  const moldeX = 0.42;
  return {
    p, t, oscuro: nivelOscuro(p),
    rotP: ROT_PEPITA(p),
    aPep: 1 - fase(p, 0.2, 0.27),
    escP: 1 + 0.06 * lineal(p, 0.17, 0.22),
    d: lineal(p, 0.2, 0.34),
    entra, sale,
    crisolO: {
      x: lerp(0, -0.2, mover) - sale * 1.3,
      y: (1 - entra) * 0.95 + lerp(0, -0.4, mover),
      incl,
      m: fase(p, 0.37, 0.5),
      grano: fase(p, 0.3, 0.37),
      nivel: 1 - fase(p, 0.57, 0.67),
      t,
      alpha: fase(p, 0.22, 0.28) * (1 - sale),
    },
    antF: fase(p, 0.34, 0.38) * (1 - fase(p, 0.5, 0.54)),
    antD: 1 - fase(p, 0.32, 0.36) + fase(p, 0.5, 0.56),
    moldeX, moldeY: 0.34,
    mAlpha: fase(p, 0.46, 0.5) * (1 - sale),
    gMolde: fase(p, 0.56, 0.66) * (1 - 0.5 * sale),
    moldeXd: moldeX + (1 - fase(p, 0.46, 0.54)) * 0.9 + sale * 1.1,
    sp: fase(p, 0.54, 0.58) * (1 - fase(p, 0.66, 0.7)),
    anchoChorro: 0.036 * (1 - 0.45 * lineal(p, 0.58, 0.68)),
    vAl: fase(p, 0.71, 0.77) * (1 - fase(p, 0.9, 0.96)),
    vY: 0.12 + (1 - fase(p, 0.71, 0.77)) * 0.3 + fase(p, 0.9, 0.96) * 0.5,
    aguaY: 0.28,
    sube,
    anilloY: lerp(lerp(-0.95, 0.4, caida * caida), 0.12, sube) + sube * Math.sin(t * 1.5) * 0.012,
    calor: 1 - fase(p, 0.81, 0.87),
    aAn: fase(p, 0.74, 0.76),
    giro: 0.95 + 0.35 * Math.sin(t * 0.7) + 6 * (1 - sube) * (1 - sube) + 12 * (1 - fase(p, 0.74, 0.9)),
    incl2: lerp(0.35, 0.46, sube),
    rip: lineal(p, 0.81, 0.9),
    gt: lineal(p, 0.9, 0.98),
    fin: fase(p, 0.95, 0.985) * (0.7 + 0.3 * Math.sin(t * 2.4)),
    pAl: fase(p, 0.9, 0.96),
    pedY: 0.46 + (1 - fase(p, 0.9, 0.96)) * 0.35,
    sAl: fase(p, 0.92, 0.98),
  };
}

/** Resplandor del metal fundido en el crisol (cuando el cuerpo lo dibuja el shader 3D). */
export function haloCrisol(ctx: Ctx, o: OpcCrisol) {
  if (o.m > 0.05 && o.nivel > 0.05 && o.alpha > 0.01) {
    const c = Math.cos(o.incl), s = Math.sin(o.incl);
    brillo(ctx, o.x + 0.5 - 0.5 * c, o.y + 0.2 - 0.5 * s, 0.75, "rgba(255,140,40,0.55)", o.m * o.alpha * (0.85 + 0.15 * ruido(o.t * 4)) * Math.sqrt(o.nivel));
  }
}

/** Resplandor del molde caliente (cuando el cuerpo lo dibuja el shader 3D). */
export function brilloMolde(ctx: Ctx, x: number, y: number, alpha: number, g: number) {
  if (g <= 0.01 || alpha <= 0.01) return;
  brillo(ctx, x, y, 0.28, "rgba(255,140,40,0.95)", g * alpha);
  brillo(ctx, x, y + 0.17, 0.22, "rgba(255,120,30,0.75)", g * alpha);
}

/** Dibuja la escena. Con `soloFx` omite los objetos que ya pinta el shader 3D (queda solo polvo, llama, chorro, vidrio, agua y destellos). */
export function dibujar(ctx: Ctx, g: Geom, mundo: Mundo, p: number, t: number, soloFx = false) {
  const e = calcularEstado(p, t);
  ctx.clearRect(0, 0, g.W, g.H);
  ctx.save();
  ctx.translate(g.sx, g.sy);
  ctx.scale(g.u, g.u);
  ctx.lineJoin = "round";

  if (!soloFx) {
    // luz de ambiente detrás de la escena
    const luz = ctx.createRadialGradient(0, 0.1, 0, 0, 0.1, 1.15);
    luz.addColorStop(0, `rgba(255,190,110,${0.07 + 0.22 * e.oscuro})`);
    luz.addColorStop(1, "rgba(255,190,110,0)");
    ctx.fillStyle = luz;
    ctx.fillRect(-1.6, -1.4, 3.2, 2.8);
    mundo.pepitas.forEach((pp, i) => dibujarPepita(ctx, pp, t, e.rotP + i * 0.9, e.aPep, e.escP));
  }

  /* polvo de oro que cae al crisol */
  if (e.d > 0 && e.d < 1) {
    for (const gr of mundo.granos) {
      const k = clamp01((e.d - gr.retraso * 0.5) / 0.5);
      if (k <= 0) continue;
      const s = smooth(k);
      const x = lerp(gr.ox, gr.tx, s) + Math.sin(k * Math.PI) * gr.giro;
      const y = lerp(gr.oy, gr.ty, s * s) - Math.sin(k * Math.PI) * gr.arco;
      ctx.globalAlpha = k > 0.88 ? (1 - k) / 0.12 : 1;
      ctx.fillStyle = gr.col;
      ctx.fillRect(x, y, gr.tam, gr.tam * 0.8);
    }
    ctx.globalAlpha = 1;
  }

  /* crisol, antorcha, molde, chorro */
  antorcha(ctx, t, e.antF, e.antD);
  if (soloFx) brilloMolde(ctx, e.moldeXd, e.moldeY, e.mAlpha, e.gMolde);
  else molde(ctx, e.moldeXd, e.moldeY, e.mAlpha, e.gMolde);
  if (soloFx) haloCrisol(ctx, e.crisolO);
  else crisol(ctx, mundo, e.crisolO);
  if (e.sp > 0.01) chorro(ctx, puntaPico(e.crisolO), [e.moldeX, e.moldeY], e.anchoChorro, e.sp, t);

  /* temple y joya */
  vasoAtras(ctx, 0, e.vY, e.vAl, e.aguaY);
  if (e.aAn > 0.01) {
    if (e.calor > 0.02) brillo(ctx, 0, e.anilloY, 0.5, "rgba(255,120,30,0.8)", e.calor * e.aAn);
    let centroPlaca: Pt;
    if (soloFx) {
      const m = matrizAnillo(e.giro, e.incl2 - ANILLO_AJUSTE_INCL);
      const v: [number, number, number] = [0, 0.292, 0];
      const w: [number, number, number] = [
        (m[0] ?? 0) * v[0] + (m[1] ?? 0) * v[1] + (m[2] ?? 0) * v[2],
        (m[3] ?? 0) * v[0] + (m[4] ?? 0) * v[1] + (m[5] ?? 0) * v[2],
        (m[6] ?? 0) * v[0] + (m[7] ?? 0) * v[1] + (m[8] ?? 0) * v[2],
      ];
      const q = proyectar(w[0], alto3D(e.anilloY) + w[1], w[2]);
      centroPlaca = q;
    } else {
      centroPlaca = anillo(ctx, 0, e.anilloY, 1, e.giro, e.incl2, e.calor, e.aAn);
    }
    if (e.rip > 0 && e.rip < 1) {
      for (const b of mundo.burbujas) {
        const k = clamp01((e.rip - b.f) / 0.9);
        if (k <= 0) continue;
        const by = e.aguaY + 0.2 - k * b.v * 0.3;
        if (by < e.aguaY) continue;
        ctx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - k)})`;
        ctx.lineWidth = 0.003;
        ctx.beginPath();
        ctx.arc(b.x, by + e.vY, b.r, 0, TAU);
        ctx.stroke();
      }
      for (const v of mundo.vapor) {
        const k = clamp01((e.rip - v.f) / 0.7);
        if (k <= 0 || k >= 1) continue;
        brillo(ctx, v.x + Math.sin(k * 5 + v.x * 9) * 0.03, e.vY + e.aguaY - k * 0.5, v.r * (1 + k), "rgba(255,255,255,0.5)", 0.3 * (1 - k) * e.vAl);
      }
    }
    if (e.gt > 0 && e.gt < 1) {
      for (const go of mundo.gotas) {
        const k = clamp01((e.gt - go.f) / 0.7);
        if (k <= 0) continue;
        ctx.fillStyle = `rgba(210,235,248,${0.85 * (1 - k)})`;
        ctx.beginPath();
        ctx.ellipse(go.x, 0.3 + k * k * go.v * 0.55, 0.006, 0.01, 0, 0, TAU);
        ctx.fill();
      }
    }
    // destello final sobre el sello
    destello(ctx, centroPlaca[0] - 0.03, centroPlaca[1] - 0.01, 0.12, e.fin * Math.pow(Math.max(0, Math.sin(t * 1.6)), 4) + (p > 0.95 && p < 0.985 ? 0.8 : 0));
  }
  vasoFrente(ctx, 0, e.vY, e.vAl, e.aguaY, lineal(p, 0.81, 0.92));

  if (!soloFx) {
    pedestal(ctx, mundo, 0, e.pedY, e.pAl);
    mundo.suelo.forEach((s, i) => dibujarPepita(ctx, s, t, 0.5 + i, e.sAl, 1, false));
  }
  ctx.restore();
}

/** La cámara del shader ya mira 14° desde arriba; el anillo necesita menos inclinación propia que en la versión 2D. */
export const ANILLO_AJUSTE_INCL = 0.2;
