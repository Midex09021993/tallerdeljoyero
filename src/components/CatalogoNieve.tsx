import { useEffect, useRef } from "react";

type Copo = {
  x: number;
  y: number;
  radio: number;
  velocidad: number;
  fase: number;
  deriva: number;
  alpha: number;
  giro: number;
  detalle: boolean;
};

const FPS_INTERVALO = 1000 / 24;
const DPR_MAXIMO = 1.5;

export function CatalogoNieve() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d", { alpha: true, desynchronized: true });
    if (!canvas || !ctx) return;

    let ancho = 0;
    let alto = 0;
    let frame = 0;
    let frameResize = 0;
    let anterior = 0;
    let copos: Copo[] = [];
    let movimientoReducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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

        const pulso = animado ? 0.94 + 0.06 * Math.sin(ahora / 850 + copo.fase) : 1;
        ctx.globalAlpha = copo.alpha * pulso;
        ctx.save();
        ctx.translate(copo.x, copo.y);
        ctx.rotate(copo.giro + (animado ? Math.sin(ahora / 1100 + copo.fase) * 0.16 : 0));
        ctx.strokeStyle = "#fff";
        ctx.fillStyle = "#fff";
        ctx.lineWidth = Math.max(1, copo.radio * 0.28);
        ctx.lineCap = "round";

        if (copo.detalle) {
          // Un único path por copo: evita seis save/restore y seis stroke independientes.
          ctx.beginPath();
          for (let brazo = 0; brazo < 6; brazo++) {
            const angulo = (Math.PI * 2 * brazo) / 6;
            const cos = Math.cos(angulo);
            const sin = Math.sin(angulo);
            const x1 = cos * copo.radio * 1.55;
            const y1 = sin * copo.radio * 1.55;
            const bx = cos * copo.radio * 0.72;
            const by = sin * copo.radio * 0.72;
            const rama = copo.radio * 0.38;
            ctx.moveTo(0, 0);
            ctx.lineTo(x1, y1);
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + Math.cos(angulo + Math.PI / 3) * rama, by + Math.sin(angulo + Math.PI / 3) * rama);
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + Math.cos(angulo - Math.PI / 3) * rama, by + Math.sin(angulo - Math.PI / 3) * rama);
          }
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(1, copo.radio * 0.2), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, copo.radio * 0.72, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    };

    const ajustar = () => {
      const escala = Math.min(window.devicePixelRatio || 1, DPR_MAXIMO);
      ancho = window.innerWidth;
      alto = window.innerHeight;
      canvas.width = Math.round(ancho * escala);
      canvas.height = Math.round(alto * escala);
      canvas.style.width = `${ancho}px`;
      canvas.style.height = `${alto}px`;
      ctx.setTransform(escala, 0, 0, escala, 0, 0);
      copos = Array.from({ length: ancho < 700 ? 30 : 65 }, () => ({
        x: Math.random() * ancho,
        y: Math.random() * alto,
        radio: 2 + Math.random() * 3.5,
        velocidad: 85 + Math.random() * 65,
        fase: Math.random() * Math.PI * 2,
        deriva: 24 + Math.random() * 32,
        alpha: 0.62 + Math.random() * 0.3,
        giro: Math.random() * Math.PI,
        detalle: Math.random() > 0.38,
      }));
      dibujar(0, false);
    };

    const animar = (ahora: number) => {
      if (document.hidden || movimientoReducido) {
        frame = 0;
        return;
      }
      if (anterior !== 0 && ahora - anterior < FPS_INTERVALO) {
        frame = requestAnimationFrame(animar);
        return;
      }
      dibujar(ahora, true);
      anterior = ahora;
      frame = requestAnimationFrame(animar);
    };

    const iniciar = () => {
      if (!document.hidden && !movimientoReducido && frame === 0) {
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
    const cambiarMovimiento = (event: MediaQueryListEvent) => {
      movimientoReducido = event.matches;
      if (movimientoReducido) {
        pausar();
        dibujar(0, false);
      } else {
        iniciar();
      }
    };
    const redimensionar = () => {
      if (frameResize) cancelAnimationFrame(frameResize);
      frameResize = requestAnimationFrame(() => {
        frameResize = 0;
        ajustar();
      });
    };

    ajustar();
    iniciar();
    window.addEventListener("resize", redimensionar, { passive: true });
    document.addEventListener("visibilitychange", visibilidad);
    const preferenciaMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)");
    preferenciaMovimiento.addEventListener("change", cambiarMovimiento);

    return () => {
      pausar();
      if (frameResize) cancelAnimationFrame(frameResize);
      window.removeEventListener("resize", redimensionar);
      document.removeEventListener("visibilitychange", visibilidad);
      preferenciaMovimiento.removeEventListener("change", cambiarMovimiento);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] h-screen w-screen" />;
}
