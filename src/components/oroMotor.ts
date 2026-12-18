/* Motor de dibujo de "Del oro a la joya": intenta el shader 3D (WebGL2) y, si no se puede, usa la versión 2D. */

import { crearEscenaGL, type EscenaGL, type ParamsGL } from "./oroEscenaGL";
import {
  alto3D, ANILLO_AJUSTE_INCL, calcularEstado, clamp01, crearMundo, dibujar, matrizAnillo, type Geom,
} from "./oroEscena2D";

export interface Motor {
  modo: "gl" | "2d";
  medir(g: Geom, dpr: number): void;
  pintar(p: number, t: number): void;
  destruir(): void;
}

const SUELO_Y = -0.765;

export function crearMotor(fx: HTMLCanvasElement, glLienzo: HTMLCanvasElement, movil: boolean): Motor {
  const ctx = fx.getContext("2d");
  const mundo = crearMundo(movil ? 900 : 1500);
  let escena: EscenaGL | null = null;
  let g: Geom = { W: 1, H: 1, sx: 0, sy: 0, u: 1 };
  let dpr = 1;
  let escala = 1;
  let ultimo = 0;
  let lentos = 0;
  let perdido = false;

  try {
    escena = crearEscenaGL(glLienzo);
  } catch {
    escena = null;
  }
  const motor: Motor = {
    modo: escena ? "gl" : "2d",
    medir,
    pintar,
    destruir() {
      glLienzo.removeEventListener("webglcontextlost", alPerder);
      escena?.destruir();
      escena = null;
    },
  };

  function alPerder(ev: Event) {
    ev.preventDefault();
    perdido = true;
    pasarA2D();
  }
  function pasarA2D() {
    escena = null;
    motor.modo = "2d";
    glLienzo.style.display = "none";
    medir(g, dpr);
  }
  glLienzo.addEventListener("webglcontextlost", alPerder);
  if (!escena) glLienzo.style.display = "none";

  function medir(geom: Geom, d: number) {
    g = geom;
    dpr = d;
    fx.width = Math.round(g.W * d);
    fx.height = Math.round(g.H * d);
    if (escena) {
      const presupuesto = movil ? 520000 : 760000;
      escala = Math.min(d, Math.sqrt(presupuesto / Math.max(1, g.W * g.H)));
      escena.resize(g.W * escala, g.H * escala);
      lentos = 0;
    }
  }

  function adaptar() {
    const ahora = performance.now();
    const dt = ahora - ultimo;
    ultimo = ahora;
    if (dt > 200 || dt <= 0) return; // pausa entre scrolls, no cuenta
    lentos = dt > 30 ? lentos + 1 : Math.max(0, lentos - 1);
    if (lentos > 24 && escala > 0.4) {
      escala = Math.max(0.4, escala * 0.82);
      lentos = 0;
      escena?.resize(g.W * escala, g.H * escala);
    }
  }

  function paramsGL(p: number, t: number): ParamsGL {
    const e = calcularEstado(p, t);
    const o = e.crisolO;
    const cy = alto3D(o.y + 0.2);
    const sn = Math.sin(o.incl);
    const centroY = cy + 0.5 * sn;
    const frac = clamp01(o.grano * 0.85 + o.m * 0.15) * o.nivel;
    const pep: ParamsGL["pepitas"] = [];
    if (e.aPep > 0.01 && p < 0.36) {
      mundo.pepitas.forEach((pp, i) => {
        pep.push({
          x: pp.x, y: alto3D(pp.y) + Math.sin(t * 1.2 + pp.fase) * 0.012, z: 0,
          r: pp.r * e.escP * 1.05, ang: e.rotP + i * 0.9, eros: e.d, sem: pp.fase,
        });
      });
    }
    if (e.sAl > 0.01) {
      mundo.suelo.forEach((s, i) => {
        pep.push({ x: s.x, y: SUELO_Y + s.r * 0.55, z: 0.115, r: s.r * 1.05 * Math.sqrt(e.sAl), ang: 0.5 + i, eros: 0, sem: s.fase });
      });
    }
    const luces: ParamsGL["luces"] = [];
    const bx = o.x + 0.5 - 0.5 * Math.cos(o.incl);
    if (o.m > 0.05 && o.nivel > 0.05 && o.alpha > 0.01) {
      luces.push({ x: bx, y: centroY + 0.12, z: 0.25, i: o.m * o.alpha * Math.sqrt(o.nivel) * 0.9 });
    }
    const gm = e.gMolde * e.mAlpha;
    if (gm > 0.01) luces.push({ x: e.moldeXd, y: alto3D(e.moldeY) - 0.15, z: 0.3, i: gm * 0.9 });
    const gr = e.calor * e.aAn;
    if (gr > 0.01) luces.push({ x: 0, y: alto3D(e.anilloY), z: 0.35, i: gr * 0.8 });
    return {
      tiempo: t,
      oscuro: e.oscuro,
      vista: [g.sx * escala, g.sy * escala, g.u * escala],
      pepitas: pep,
      crisol: { px: o.x + 0.5, py: cy, pz: 0, incl: o.incl, nivelY: centroY - 0.455 + frac * 0.42, fusion: o.m, grano: o.grano, vis: o.alpha > 0.02 ? 1 : 0 },
      molde: { x: e.moldeXd, y: alto3D(e.moldeY), z: 0, calor: e.gMolde, vis: e.mAlpha > 0.02 ? 1 : 0 },
      anillo: {
        x: 0, y: alto3D(e.anilloY), z: 0, calor: e.calor,
        m: matrizAnillo(e.giro, e.incl2 - ANILLO_AJUSTE_INCL), vis: e.aAn > 0.5 ? 1 : 0,
      },
      pedestal: { x: 0, y: alto3D(e.pedY) + 0.09, z: 0, vis: e.pAl > 0.02 ? 1 : 0 },
      luces,
    };
  }

  function pintar(p: number, t: number) {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (escena && !perdido) {
      adaptar();
      escena.render(paramsGL(p, t));
      dibujar(ctx, g, mundo, p, t, true);
    } else {
      dibujar(ctx, g, mundo, p, t, false);
    }
  }

  return motor;
}
