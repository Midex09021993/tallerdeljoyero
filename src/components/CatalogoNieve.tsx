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
  sprite: number;
};

const FPS_INTERVALO = 1000 / 30;
const DPR_MAXIMO = 1.25;
const RADIOS_SPRITE = [2.5, 3, 3.5, 4.5, 5.5, 6.5];

function crearSprites(): HTMLCanvasElement[] {
  return RADIOS_SPRITE.map((radio, indice) => {
    const detalle = indice % 3 !== 0;
    const margen = Math.ceil(radio * 2.2);
    const sprite = document.createElement("canvas");
    sprite.width = margen * 2;
    sprite.height = margen * 2;
    const ctx = sprite.getContext("2d");
    if (!ctx) return sprite;

    ctx.translate(margen, margen);
    ctx.strokeStyle = "#fff";
    ctx.fillStyle = "#fff";
    ctx.lineWidth = Math.max(1, radio * 0.25);
    ctx.lineCap = "round";

    if (detalle) {
      ctx.beginPath();
      for (let brazo = 0; brazo < 6; brazo++) {
        const angulo = (Math.PI * 2 * brazo) / 6;
        const cos = Math.cos(angulo);
        const sin = Math.sin(angulo);
        const x1 = cos * radio * 1.55;
        const y1 = sin * radio * 1.55;
        const bx = cos * radio * 0.72;
        const by = sin * radio * 0.72;
        const rama = radio * 0.38;
        ctx.moveTo(0, 0);
        ctx.lineTo(x1, y1);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(angulo + Math.PI / 3) * rama, by + Math.sin(angulo + Math.PI / 3) * rama);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(angulo - Math.PI / 3) * rama, by + Math.sin(angulo - Math.PI / 3) * rama);
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1, radio * 0.2), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, radio * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }
    return sprite;
  });
}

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
    const sprites = crearSprites();

    const dibujar = (ahora: number, animado: boolean) => {
      ctx.clearRect(0, 0, ancho, alto);
      const dt = animado
        ? Math.max(0, Math.min((ahora - (anterior || ahora)) / 1000, 0.05)) * (movimientoReducido ? 0.55 : 1)
        : 0;

      for (const copo of copos) {
        if (animado) {
          copo.y += copo.velocidad * dt;
          copo.x += (
            Math.sin(ahora / 720 + copo.fase) * copo.deriva +
            Math.sin(ahora / 1450 + copo.fase * 1.7) * copo.deriva * 0.65
          ) * dt;

          if (copo.y > alto + copo.radio * 2.5) {
            copo.y = -copo.radio * 2.5;
            copo.x = Math.random() * ancho;
          }
          if (copo.x < -16) copo.x = ancho + 12;
          if (copo.x > ancho + 16) copo.x = -12;
        }

        const amplitudPulso = movimientoReducido ? 0.02 : 0.06;
        const pulso = animado ? 1 - amplitudPulso + amplitudPulso * Math.sin(ahora / 850 + copo.fase) : 1;
        const sprite = sprites[copo.sprite];
        if (!sprite) continue;

        ctx.globalAlpha = copo.alpha * pulso;
        ctx.save();
        ctx.translate(copo.x, copo.y);
        ctx.rotate(copo.giro + (animado ? Math.sin(ahora / 1100 + copo.fase) * 0.12 : 0));
        ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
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

      const cantidadBase = ancho < 480 ? 34 : ancho < 700 ? 48 : 88;
      const cantidad = movimientoReducido ? Math.max(16, Math.round(cantidadBase * 0.7)) : cantidadBase;
      copos = Array.from({ length: cantidad }, () => ({
        x: Math.random() * ancho,
        y: Math.random() * alto,
        radio: 2 + Math.random() * 2.5,
        velocidad: 95 + Math.random() * 105,
        fase: Math.random() * Math.PI * 2,
        deriva: 22 + Math.random() * 42,
        alpha: 0.62 + Math.random() * 0.34,
        giro: Math.random() * Math.PI,
        sprite: Math.floor(Math.random() * RADIOS_SPRITE.length),
      }));
      dibujar(0, false);
    };

    const animar = (ahora: number) => {
      if (document.hidden) {
        frame = 0;
        return;
      }
      const intervalo = movimientoReducido ? 1000 / 20 : FPS_INTERVALO;
      if (anterior !== 0 && ahora - anterior < intervalo) {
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
    const cambiarMovimiento = (event: MediaQueryListEvent) => {
      movimientoReducido = event.matches;
      ajustar();
      iniciar();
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
