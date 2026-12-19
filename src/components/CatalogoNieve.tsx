import { useEffect, useRef } from "react";

type Copo = { x: number; y: number; radio: number; velocidad: number; fase: number; deriva: number; alpha: number };

export function CatalogoNieve() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const movimientoReducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let ancho = 0;
    let alto = 0;
    let frame = 0;
    let anterior = 0;
    let copos: Copo[] = [];

    const dibujar = (ahora: number, animado: boolean) => {
      ctx.clearRect(0, 0, ancho, alto);
      const dt = animado ? Math.max(0, Math.min((ahora - (anterior || ahora)) / 1000, 0.05)) : 0;
      for (const copo of copos) {
        if (animado) {
          copo.y += copo.velocidad * dt;
          copo.x += (Math.sin(ahora / 1300 + copo.fase) * copo.deriva) * dt;
          if (copo.y > alto + copo.radio * 2) {
            copo.y = -copo.radio * 2;
            copo.x = Math.random() * ancho;
          }
          if (copo.x < -12) copo.x = ancho + 8;
          if (copo.x > ancho + 12) copo.x = -8;
        }
        ctx.globalAlpha = copo.alpha * (animado ? 0.88 + 0.12 * Math.sin(ahora / 900 + copo.fase) : 0.65);
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = "#ffffff";
        ctx.shadowBlur = copo.radio * 2.2;
        ctx.beginPath();
        ctx.arc(copo.x, copo.y, copo.radio, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
      ctx.globalAlpha = 1;
    };

    const ajustar = () => {
      const escala = Math.min(window.devicePixelRatio || 1, 2);
      ancho = window.innerWidth;
      alto = window.innerHeight;
      canvas.width = Math.round(ancho * escala);
      canvas.height = Math.round(alto * escala);
      ctx.setTransform(escala, 0, 0, escala, 0, 0);
      copos = Array.from({ length: ancho < 700 ? 32 : 58 }, () => ({
        x: Math.random() * ancho,
        y: Math.random() * alto,
        radio: 1.2 + Math.random() * 2.7,
        velocidad: 24 + Math.random() * 38,
        fase: Math.random() * Math.PI * 2,
        deriva: 5 + Math.random() * 16,
        alpha: 0.42 + Math.random() * 0.42,
      }));
      dibujar(0, false);
    };

    const animar = (ahora: number) => {
      if (document.hidden) { frame = 0; return; }
      if (anterior !== 0 && ahora - anterior < 33) {
        frame = requestAnimationFrame(animar);
        return;
      }
      dibujar(ahora, true);
      anterior = ahora;
      frame = requestAnimationFrame(animar);
    };
    const iniciar = () => {
      if (!document.hidden && frame === 0) {
        anterior = 0;
        frame = requestAnimationFrame(animar);
      }
    };
    const pausar = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      anterior = 0;
    };
    const visibilidad = () => document.hidden ? pausar() : iniciar();

    ajustar();
    if (movimientoReducido) dibujar(0, false);
    else iniciar();
    window.addEventListener("resize", ajustar, { passive: true });
    document.addEventListener("visibilitychange", visibilidad);
    return () => {
      pausar();
      window.removeEventListener("resize", ajustar);
      document.removeEventListener("visibilitychange", visibilidad);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] h-screen w-screen" />;
}
