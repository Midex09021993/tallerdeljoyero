import { useEffect, useRef } from "react";

const COLORES = ["#B91C1C", "#EF4444", "#F87171", "#DC2626"];

type Estrella = { x: number; y: number; r: number; v: number; fase: number; color: string };

export function EstrellasNavidad() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const lienzo = ref.current;
    const ctx = lienzo?.getContext("2d");
    if (!lienzo || !ctx) return;

    const movimientoReducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const velocidadMovimiento = movimientoReducido ? 0.65 : 1;
    let ancho = 0, alto = 0, cuadro = 0, antes = 0;
    let estrellas: Estrella[] = [];

    const dibujar = (ahora: number, animado: boolean) => {
      ctx.clearRect(0, 0, ancho, alto);
      const dt = animado ? Math.max(0, Math.min((ahora - (antes || ahora)) / 1000, 0.05)) : 0;
      for (const e of estrellas) {
        if (animado) {
          e.y += e.v * velocidadMovimiento * dt;
          e.x += Math.sin(ahora / 1000 + e.fase) * 12 * dt;
          if (e.y > alto + e.r) {
            e.y = -e.r;
            e.x = Math.random() * ancho;
          }
        }
        ctx.globalAlpha = animado ? 0.78 + 0.22 * Math.sin(ahora / 500 + e.fase) : 0.9;
        ctx.fillStyle = e.color;
        ctx.shadowColor = e.color;
        ctx.shadowBlur = 7;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y - e.r * 1.35);
        ctx.lineTo(e.x + e.r * 0.24, e.y - e.r * 0.24);
        ctx.lineTo(e.x + e.r * 1.35, e.y);
        ctx.lineTo(e.x + e.r * 0.24, e.y + e.r * 0.24);
        ctx.lineTo(e.x, e.y + e.r * 1.35);
        ctx.lineTo(e.x - e.r * 0.24, e.y + e.r * 0.24);
        ctx.lineTo(e.x - e.r * 1.35, e.y);
        ctx.lineTo(e.x - e.r * 0.24, e.y - e.r * 0.24);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    };

    const ajustar = () => {
      const escala = Math.min(window.devicePixelRatio || 1, 2);
      ancho = window.innerWidth; alto = window.innerHeight;
      lienzo.width = Math.round(ancho * escala); lienzo.height = Math.round(alto * escala);
      ctx.setTransform(escala, 0, 0, escala, 0, 0);
      estrellas = Array.from({ length: ancho < 700 ? 12 : 24 }, () => {
        // Mantiene el brillo en los márgenes para no tapar títulos, botones ni imágenes.
        const enBordeLateral = Math.random() < 0.72;
        const x = enBordeLateral
          ? (Math.random() < 0.5 ? Math.random() * ancho * 0.075 : ancho * (0.925 + Math.random() * 0.075))
          : Math.random() * ancho;
        const y = enBordeLateral
          ? Math.random() * alto
          : (Math.random() < 0.5 ? Math.random() * alto * 0.09 : alto * (0.91 + Math.random() * 0.09));
        return {
          x, y, r: 3 + Math.random() * 4.5,
          v: 22 + Math.random() * 32, fase: Math.random() * Math.PI * 2,
          color: COLORES[Math.floor(Math.random() * COLORES.length)] ?? "#ffffff",
        };
      });
      dibujar(0, false);
    };

    const animar = (ahora: number) => {
      if (document.hidden) { cuadro = 0; return; }
      // Limita el efecto decorativo a ~30 FPS para reducir trabajo del canvas.
      if (antes !== 0 && ahora - antes < 33) {
        cuadro = requestAnimationFrame(animar);
        return;
      }
      dibujar(ahora, true);
      antes = ahora;
      cuadro = requestAnimationFrame(animar);
    };
    const iniciar = () => {
      if (!document.hidden && cuadro === 0) { antes = 0; cuadro = requestAnimationFrame(animar); }
    };
    const pausar = () => { if (cuadro) cancelAnimationFrame(cuadro); cuadro = 0; antes = 0; };
    const visibilidad = () => document.hidden ? pausar() : iniciar();

    ajustar(); iniciar();
    window.addEventListener("resize", ajustar, { passive: true });
    document.addEventListener("visibilitychange", visibilidad);
    return () => { pausar(); window.removeEventListener("resize", ajustar); document.removeEventListener("visibilitychange", visibilidad); };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] h-screen w-screen" />;
}
