import { useEffect, useRef } from "react";

type Copo = { x: number; y: number; radio: number; velocidad: number; fase: number; deriva: number; alpha: number; giro: number; detalle: boolean };

export function CatalogoNieve() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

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
          copo.x += (Math.sin(ahora / 720 + copo.fase) * copo.deriva + Math.sin(ahora / 1450 + copo.fase * 1.7) * copo.deriva * 0.65) * dt;
          if (copo.y > alto + copo.radio * 2) {
            copo.y = -copo.radio * 2;
            copo.x = Math.random() * ancho;
          }
          if (copo.x < -12) copo.x = ancho + 8;
          if (copo.x > ancho + 12) copo.x = -8;
        }
        const pulso = animado ? 0.9 + 0.1 * Math.sin(ahora / 850 + copo.fase) : 1;
        ctx.save();
        ctx.translate(copo.x, copo.y);
        ctx.rotate(copo.giro + (animado ? Math.sin(ahora / 1100 + copo.fase) * 0.2 : 0));
        ctx.globalAlpha = copo.alpha * pulso;
        ctx.strokeStyle = "#ffffff";
        ctx.fillStyle = "#ffffff";
        ctx.lineWidth = Math.max(1.15, copo.radio * 0.34);
        ctx.lineCap = "round";
        ctx.shadowColor = "rgba(255,255,255,.95)";
        ctx.shadowBlur = copo.radio * 2.8;
        if (copo.detalle) {
          for (let brazo = 0; brazo < 6; brazo++) {
            ctx.save();
            ctx.rotate((Math.PI * 2 * brazo) / 6);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, -copo.radio * 1.65);
            ctx.moveTo(0, -copo.radio * 0.72);
            ctx.lineTo(-copo.radio * 0.38, -copo.radio * 1.08);
            ctx.moveTo(0, -copo.radio * 0.72);
            ctx.lineTo(copo.radio * 0.38, -copo.radio * 1.08);
            ctx.stroke();
            ctx.restore();
          }
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(1, copo.radio * 0.24), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, copo.radio * 0.78, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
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
      copos = Array.from({ length: ancho < 700 ? 64 : 124 }, () => ({
        x: Math.random() * ancho,
        y: Math.random() * alto,
        radio: 2.2 + Math.random() * 3.8,
        velocidad: 105 + Math.random() * 75,
        fase: Math.random() * Math.PI * 2,
        deriva: 34 + Math.random() * 42,
        alpha: 0.68 + Math.random() * 0.28,
        giro: Math.random() * Math.PI,
        detalle: Math.random() > 0.24,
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
    iniciar();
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
