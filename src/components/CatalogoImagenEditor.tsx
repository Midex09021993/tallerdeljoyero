import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Check, RotateCcw, RotateCw, X } from "lucide-react";

type Perfil = "producto" | "coleccion" | "categoria" | "estado" | "portada";

type Props = {
  file: File;
  perfil?: Perfil;
  onCancel: () => void;
  onConfirm: (file: File) => void | Promise<void>;
};

type Guia = "ninguna" | "tercios" | "completa";

const PERFILES: Record<Perfil, { label: string; width: number; height: number; help: string; guiaCircular?: boolean }> = {
  producto: { label: "Producto · 1:1", width: 1200, height: 1200, help: "Formato cuadrado. La fotografía llena el cuadro sin deformarse." },
  coleccion: { label: "Colección · 4:5", width: 1200, height: 1500, help: "Formato vertical para las tarjetas; el círculo indica la zona segura de miniaturas.", guiaCircular: true },
  categoria: { label: "Categoría · 1:1", width: 1200, height: 1200, help: "Formato cuadrado con zona circular segura para el icono de categoría.", guiaCircular: true },
  estado: { label: "Estado · 9:16", width: 1080, height: 1920, help: "Formato vertical para historias y estados." },
  portada: { label: "Portada · 16:9", width: 1920, height: 1080, help: "Formato panorámico para la portada del showroom; mantén el contenido importante dentro de la zona central." },
};

const PREVIEW_WIDTH = 600;

export function CatalogoImagenEditor({ file, perfil: perfilInicial = "producto", onCancel, onConfirm }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bitmapRef = useRef<ImageBitmap | null>(null);
  const dragRef = useRef<{ x: number; y: number; offsetX: number; offsetY: number } | null>(null);
  const [dimensiones, setDimensiones] = useState<{ width: number; height: number } | null>(null);
  const [perfil, setPerfil] = useState<Perfil>(perfilInicial);
  const [zoom, setZoom] = useState(1);
  const [rotacion, setRotacion] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [guia, setGuia] = useState<Guia>("tercios");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let activo = true;
    setError(null);
    void createImageBitmap(file, { imageOrientation: "from-image" }).then((bitmap) => {
      if (!activo) { bitmap.close(); return; }
      bitmapRef.current?.close();
      bitmapRef.current = bitmap;
      setDimensiones({ width: bitmap.width, height: bitmap.height });
      setZoom(1);
      setRotacion(0);
      setOffset({ x: 0, y: 0 });
    }).catch(() => { if (activo) setError("No se pudo abrir esta fotografía. Prueba con JPG, PNG o WebP."); });
    return () => {
      activo = false;
      bitmapRef.current?.close();
      bitmapRef.current = null;
    };
  }, [file]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const bitmap = bitmapRef.current;
    if (!canvas || !bitmap || !dimensiones) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const width = canvas.width;
    const height = canvas.height;
    // Keep the canvas pixels transparent; the beige preview background is CSS-only.
    ctx.clearRect(0, 0, width, height);

    const quarterTurn = Math.abs(rotacion % 180) === 90;
    const visualWidth = quarterTurn ? dimensiones.height : dimensiones.width;
    const visualHeight = quarterTurn ? dimensiones.width : dimensiones.height;
    // Cover: el lienzo siempre queda completamente cubierto, sin bandas vacías.
    const scale = Math.max(width / visualWidth, height / visualHeight) * zoom;
    ctx.save();
    ctx.translate(width / 2 + offset.x, height / 2 + offset.y);
    ctx.rotate((rotacion * Math.PI) / 180);
    ctx.scale(scale, scale);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, -dimensiones.width / 2, -dimensiones.height / 2);
    ctx.restore();

    if (guia !== "ninguna") {
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,.88)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      const divisions = guia === "tercios" ? [1 / 3, 2 / 3] : Array.from({ length: 9 }, (_, i) => (i + 1) / 10);
      divisions.forEach((position) => {
        const pointX = position * width;
        const pointY = position * height;
        ctx.beginPath(); ctx.moveTo(pointX, 0); ctx.lineTo(pointX, height); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, pointY); ctx.lineTo(width, pointY); ctx.stroke();
      });
      ctx.setLineDash([]);
      ctx.strokeStyle = "rgba(28,40,48,.55)";
      ctx.strokeRect(12, 12, width - 24, height - 24);
      ctx.restore();
    }

    if (PERFILES[perfil].guiaCircular) {
      ctx.save();
      ctx.strokeStyle = "rgba(5,125,98,.95)";
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 7]);
      const diameter = Math.min(width * .72, height * .58);
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, diameter / 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (perfil === "portada") {
      ctx.save();
      const safeWidth = width * .72;
      const safeHeight = height * .72;
      ctx.fillStyle = "rgba(12,25,35,.10)";
      ctx.fillRect(0, 0, (width - safeWidth) / 2, height);
      ctx.fillRect((width + safeWidth) / 2, 0, (width - safeWidth) / 2, height);
      ctx.strokeStyle = "rgba(255,255,255,.92)";
      ctx.setLineDash([7, 6]);
      ctx.strokeRect((width - safeWidth) / 2, (height - safeHeight) / 2, safeWidth, safeHeight);
      ctx.restore();
    }
  }, [dimensiones, zoom, rotacion, offset, guia, perfil]);

  function mover(event: ReactPointerEvent<HTMLCanvasElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const scaleX = event.currentTarget.width / Math.max(1, rect.width);
    const scaleY = event.currentTarget.height / Math.max(1, rect.height);
    setOffset({ x: drag.offsetX + (event.clientX - drag.x) * scaleX, y: drag.offsetY + (event.clientY - drag.y) * scaleY });
  }

  async function confirmar() {
    const canvas = canvasRef.current;
    const bitmap = bitmapRef.current;
    if (!canvas || !bitmap || !dimensiones) return;
    setGuardando(true);
    setError(null);
    try {
      const formato = PERFILES[perfil];
      const output = document.createElement("canvas");
      output.width = formato.width;
      output.height = formato.height;
      const ctx = output.getContext("2d");
      if (!ctx) throw new Error("No se pudo preparar la imagen final.");
      // Do not paint a background: preserve the source image's alpha channel.
      const quarterTurn = Math.abs(rotacion % 180) === 90;
      const visualWidth = quarterTurn ? dimensiones.height : dimensiones.width;
      const visualHeight = quarterTurn ? dimensiones.width : dimensiones.height;
      const scale = Math.max(formato.width / visualWidth, formato.height / visualHeight) * zoom;
      // Aplicar exactamente la misma transformación que en la previsualización.
      ctx.save();
      ctx.translate(
        formato.width / 2 + offset.x * (formato.width / canvas.width),
        formato.height / 2 + offset.y * (formato.height / canvas.height),
      );
      ctx.rotate((rotacion * Math.PI) / 180);
      ctx.scale(scale, scale);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bitmap, -dimensiones.width / 2, -dimensiones.height / 2);
      ctx.restore();
      // Priorizar detalle fotográfico: empezar con calidad alta y reducir solo
      // cuando el archivo resultante supera el umbral de peso del catálogo.
      const exportar = (source: HTMLCanvasElement, mime: "image/webp" | "image/png", quality?: number) =>
        new Promise<Blob>((resolve, reject) => {
          source.toBlob(
            (value) => {
              if (!value) reject(new Error("No se pudo preparar la fotografía. Prueba con otra imagen."));
              else if (value.type !== mime) reject(new Error("Este navegador no admite la codificación de este formato."));
              else resolve(value);
            },
            mime,
            quality,
          );
        });

      // Optimize automatically at upload time: reduce quality first, then
      // dimensions only when needed. Alpha is preserved in WebP and PNG.
      const maxBytes = 1.5 * 1024 * 1024;
      const qualities = [0.86, 0.82, 0.78, 0.74, 0.70, 0.66];
      const scales = [1, 0.9, 0.8, 0.7, 0.6];
      let mime: "image/webp" | "image/png" = "image/webp";
      let extension = "webp";
      let blob: Blob | null = null;
      let usedFallback = false;

      for (const scaleFactor of scales) {
        const candidate = document.createElement("canvas");
        candidate.width = Math.max(1, Math.round(formato.width * scaleFactor));
        candidate.height = Math.max(1, Math.round(formato.height * scaleFactor));
        const candidateContext = candidate.getContext("2d");
        if (!candidateContext) throw new Error("No se pudo optimizar la fotografía.");
        candidateContext.clearRect(0, 0, candidate.width, candidate.height);
        candidateContext.imageSmoothingEnabled = true;
        candidateContext.imageSmoothingQuality = "high";
        candidateContext.drawImage(output, 0, 0, candidate.width, candidate.height);

        for (const quality of qualities) {
          try {
            blob = await exportar(candidate, "image/webp", quality);
            if (blob.size <= maxBytes) break;
          } catch {
            usedFallback = true;
            break;
          }
        }
        if (usedFallback || (blob && blob.size <= maxBytes)) break;
      }

      if (usedFallback || !blob) {
        mime = "image/png";
        extension = "png";
        const fallbackCanvas = document.createElement("canvas");
        fallbackCanvas.width = formato.width;
        fallbackCanvas.height = formato.height;
        const fallbackContext = fallbackCanvas.getContext("2d");
        if (!fallbackContext) throw new Error("No se pudo preparar la fotografía PNG.");
        fallbackContext.clearRect(0, 0, fallbackCanvas.width, fallbackCanvas.height);
        fallbackContext.drawImage(output, 0, 0);
        blob = await exportar(fallbackCanvas, "image/png");
      }

      const base = file.name.replace(/\\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 80) || "joya";
      await onConfirm(new File([blob], base + "-" + formato.width + "x" + formato.height + "." + extension, { type: mime, lastModified: Date.now() }));
      setGuardando(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo preparar la fotografía.");
      setGuardando(false);
    }
  }

  const formatoActual = PERFILES[perfil];
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="catalogo-editor-title">
      <div className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl">
        <div className="z-10 flex shrink-0 items-center justify-between border-b border-border bg-background/95 px-4 py-3 backdrop-blur sm:px-5">
          <div><h2 id="catalogo-editor-title" className="text-base font-semibold">AURUM Image Studio</h2><p className="mt-1 text-xs text-muted-foreground">Encuadra la fotografía para su destino. Arrastra para posicionar.</p></div>
          <button type="button" onClick={onCancel} disabled={guardando} className="rounded-lg p-2 text-muted-foreground hover:bg-surface-muted" aria-label="Cerrar editor"><X className="size-5" /></button>
        </div>
        <div className="grid min-h-0 gap-3 overflow-y-auto p-3 sm:gap-4 sm:p-4 lg:grid-cols-[minmax(250px,0.8fr)_minmax(0,1.2fr)] lg:items-start">
          <section className="grid gap-2">
            <span className="text-xs font-semibold">Formato de destino</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {(Object.entries(PERFILES) as [Perfil, typeof PERFILES[Perfil]][]).map(([key, item]) => (
                <button key={key} type="button" onClick={() => { setPerfil(key); setZoom(1); setOffset({ x: 0, y: 0 }); }} aria-pressed={perfil === key} className={"rounded-xl border px-3 py-2.5 text-xs font-semibold transition " + (perfil === key ? "border-gold bg-gold/10 text-foreground" : "border-border hover:bg-surface-muted")}>{item.label}</button>
              ))}
            </div>
            <p className="text-[11px] text-muted-foreground">{formatoActual.help} · {formatoActual.width} × {formatoActual.height} px</p>
            <p className="text-[10px] text-muted-foreground">Salida WebP optimizada conservando transparencias; si el navegador no puede codificarla, se usa PNG. Objetivo máximo 1,5 MB cuando la imagen lo permite. La fotografía original no se modifica.</p>
          </section>
          <div className="mx-auto flex w-full min-w-0 max-w-[620px] flex-col items-center lg:sticky lg:top-0">
            <canvas
              ref={canvasRef}
              width={PREVIEW_WIDTH}
              height={Math.round(PREVIEW_WIDTH * formatoActual.height / formatoActual.width)}
              className="block w-full touch-none cursor-grab rounded-xl border border-border bg-surface-muted shadow-inner active:cursor-grabbing"
              style={{ aspectRatio: formatoActual.width + " / " + formatoActual.height, width: "auto", maxWidth: "100%", maxHeight: "42dvh" }}
              onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); dragRef.current = { x: event.clientX, y: event.clientY, offsetX: offset.x, offsetY: offset.y }; }}
              onPointerMove={mover}
              onPointerUp={() => { dragRef.current = null; }}
              onPointerCancel={() => { dragRef.current = null; }}
              aria-label={"Lienzo para encuadrar la fotografía en formato " + formatoActual.label}
            />
            <p className="mt-2 text-center text-[11px] text-muted-foreground">Vista previa del recorte final · Las guías no se exportan</p>
          </div>
          <section className="grid gap-3 rounded-xl border border-border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-semibold">Guías de composición</span><span className="text-[10px] text-muted-foreground">Solo referencia visual</span></div>
            <div className="grid grid-cols-3 gap-2">
              {([{ value: "ninguna", label: "Sin guías" }, { value: "tercios", label: "Tercios" }, { value: "completa", label: "Completa" }] as const).map((item) => (
                <button key={item.value} type="button" onClick={() => setGuia(item.value)} aria-pressed={guia === item.value} className={`rounded-full border px-3 py-2 text-xs font-medium transition ${guia === item.value ? "border-gold bg-gold/10 text-foreground" : "border-border hover:bg-surface-muted"}`}>{item.label}</button>
              ))}
            </div>
          </section>
          <section className="grid gap-3 rounded-xl border border-border p-3">
            <div className="flex items-center justify-between"><label htmlFor="catalogo-editor-zoom" className="text-xs font-semibold">Ampliar / reducir</label><span className="text-xs tabular-nums text-muted-foreground">{Math.round(zoom * 100)}%</span></div>
            <input id="catalogo-editor-zoom" type="range" min="0.5" max="3" step="0.05" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} className="w-full accent-amber-600" aria-label="Reducir o ampliar la fotografía del 50 al 300 por ciento" />
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setRotacion((value) => (value + 270) % 360)} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-surface-muted"><RotateCcw className="size-4" /> Girar izquierda</button>
              <button type="button" onClick={() => setRotacion((value) => (value + 90) % 360)} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-surface-muted"><RotateCw className="size-4" /> Girar derecha</button>
              <button type="button" onClick={() => { setZoom(1); setRotacion(0); setOffset({ x: 0, y: 0 }); }} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-surface-muted"><RotateCcw className="size-4" /> Restablecer</button>
            </div>
          </section>
          {error ? <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-xs text-destructive">{error}</p> : null}
          <div className="sticky bottom-0 z-10 flex shrink-0 flex-col-reverse gap-2 border-t border-border bg-background/95 px-3 py-3 backdrop-blur sm:flex-row sm:justify-end sm:px-4">
            <button type="button" onClick={onCancel} disabled={guardando} className="rounded-xl border border-border px-4 py-2.5 text-xs font-semibold">Cancelar</button>
            <button type="button" onClick={() => void confirmar()} disabled={!dimensiones || guardando} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gold px-4 py-2.5 text-xs font-semibold text-gold-foreground disabled:opacity-50"><Check className="size-4" />{guardando ? "Preparando fotografía…" : "Usar esta fotografía"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
