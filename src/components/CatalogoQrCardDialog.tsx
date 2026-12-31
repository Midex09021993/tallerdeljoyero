import { useEffect, useMemo, useState } from "react";
import { Download, Printer, QrCode, Copy, Check, ExternalLink } from "lucide-react";
import * as QRCode from "qrcode";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  publicUrl: string;
  businessName: string;
  logoUrl?: string | null;
};

type Style = "midnight" | "ivory";
type Format = "business" | "10x15" | "a5" | "a4";

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char] ?? char));

export function CatalogoQrCardDialog({ open, onOpenChange, publicUrl, businessName, logoUrl }: Props) {
  const [style, setStyle] = useState<Style>("midnight");
  const [format, setFormat] = useState<Format>("10x15");
  const [message, setMessage] = useState("Descubre nuestra colección");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [qrSvg, setQrSvg] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || !publicUrl) return;
    let cancelled = false;
    setError("");
    const options = {
      errorCorrectionLevel: "H" as const,
      margin: 4,
      width: 900,
      color: { dark: "#142838", light: "#FFFFFF" },
    };
    void Promise.all([
      QRCode.toDataURL(publicUrl, options),
      QRCode.toString(publicUrl, { ...options, type: "svg" }),
    ]).then(([png, svg]) => {
      if (!cancelled) {
        setQrDataUrl(png);
        setQrSvg(svg);
      }
    }).catch(() => {
      if (!cancelled) setError("No se pudo generar el código QR. Vuelve a intentarlo.");
    });
    return () => { cancelled = true; };
  }, [open, publicUrl]);

  const dimensions = ({ business: { width: "90mm", height: "50mm", label: "9 × 5 cm · Tarjeta de visita", ratio: "9 / 5" }, "10x15": { width: "100mm", height: "150mm", label: "10 × 15 cm · Mostrador", ratio: "2 / 3" }, a5: { width: "148mm", height: "210mm", label: "A5 · 14,8 × 21 cm", ratio: "148 / 210" }, a4: { width: "210mm", height: "297mm", label: "A4 · 21 × 29,7 cm", ratio: "210 / 297" } })[format];
  const displayName = businessName.trim() || "Nuestra joyería";
  const safeUrl = useMemo(() => {
    try { return new URL(publicUrl).toString(); } catch { return ""; }
  }, [publicUrl]);

  function descargar(data: string, filename: string, mime: string) {
    const blob = new Blob([data], { type: mime });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  async function copiarEnlace() {
    try {
      await navigator.clipboard.writeText(safeUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("No se pudo copiar el enlace. Puedes copiarlo desde la dirección pública.");
    }
  }

  async function descargarTarjetaPng() {
    if (!qrDataUrl || !safeUrl) return;
    const presets: Record<Format, { width: number; height: number }> = {
      business: { width: 1063, height: 591 },
      "10x15": { width: 1181, height: 1772 },
      a5: { width: 1748, height: 2480 },
      a4: { width: 2480, height: 3508 },
    };
    const { width, height } = presets[format];
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setError("No se pudo preparar la imagen PNG. Inténtalo de nuevo.");
      return;
    }

    const midnight = style === "midnight";
    const background = midnight ? "#172b3a" : "#f7f3e9";
    const foreground = midnight ? "#f5ead1" : "#26333b";
    const gold = midnight ? "#d7bd83" : "#a88b4e";
    const subtitle = midnight ? "#e8e0d2" : "#687078";
    const compact = format === "business";
    const scale = width / 1000;
    const center = width / 2;

    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    const glow = ctx.createRadialGradient(center, height * 0.42, 0, center, height * 0.42, width * 0.8);
    glow.addColorStop(0, midnight ? "#20394b" : "#fffdf7");
    glow.addColorStop(1, background);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    const qrImage = new Image();
    qrImage.src = qrDataUrl;
    await new Promise<void>((resolve, reject) => {
      qrImage.onload = () => resolve();
      qrImage.onerror = () => reject(new Error("QR image load failed"));
    });

    if (logoUrl) {
      try {
        const logo = new Image();
        logo.crossOrigin = "anonymous";
        logo.src = logoUrl;
        await new Promise<void>((resolve, reject) => {
          logo.onload = () => resolve();
          logo.onerror = () => reject(new Error("Logo load failed"));
        });
        const maxW = width * (compact ? 0.23 : 0.42);
        const maxH = height * (compact ? 0.10 : 0.105);
        const ratio = Math.min(maxW / logo.naturalWidth, maxH / logo.naturalHeight);
        const logoW = logo.naturalWidth * ratio;
        const logoH = logo.naturalHeight * ratio;
        ctx.drawImage(logo, center - logoW / 2, height * (compact ? 0.10 : 0.105), logoW, logoH);
      } catch {
        // El diseño se exporta igualmente si el servidor del logotipo bloquea CORS.
      }
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = gold;
    ctx.font = `600 ${compact ? 44 : Math.round(width * 0.026)}px Georgia, serif`;
    const brandY = compact ? height * 0.31 : height * 0.235;
    const maxTextWidth = width * 0.86;
    const words = displayName.split(/\\s+/);
    const lines: string[] = [];
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(candidate).width > maxTextWidth && line) {
        lines.push(line);
        line = word;
      } else line = candidate;
    }
    if (line) lines.push(line);
    const brandFontSize = compact ? 44 : Math.round(width * 0.026);
    ctx.font = `600 ${brandFontSize}px Georgia, serif`;
    lines.forEach((item, index) => ctx.fillText(item, center, brandY + index * brandFontSize * 1.18, maxTextWidth));

    ctx.fillStyle = subtitle;
    ctx.font = `${Math.max(13, Math.round(width * 0.009))}px Arial, sans-serif`;
    ctx.fillText("CATÁLOGO DIGITAL", center, brandY + lines.length * brandFontSize * 1.2 + height * 0.018);

    const messageText = message.trim() || "Descubre nuestra colección";
    const messageSize = compact ? 39 : Math.round(width * 0.023);
    ctx.fillStyle = foreground;
    ctx.font = `${messageSize}px Georgia, serif`;
    const messageWords = messageText.split(/\\s+/);
    const messageLines: string[] = [];
    let messageLine = "";
    for (const word of messageWords) {
      const candidate = messageLine ? `${messageLine} ${word}` : word;
      if (ctx.measureText(candidate).width > width * 0.78 && messageLine) {
        messageLines.push(messageLine);
        messageLine = word;
      } else messageLine = candidate;
    }
    if (messageLine) messageLines.push(messageLine);
    const messageY = compact ? height * 0.34 : height * 0.365;
    messageLines.forEach((item, index) => ctx.fillText(item, center, messageY + index * messageSize * 1.2));

    const qrSize = compact ? height * 0.43 : Math.min(width * 0.55, height * 0.31);
    const qrY = compact ? height * 0.39 : height * 0.455;
    const qrPad = qrSize * 0.075;
    ctx.fillStyle = "#ffffff";
    const radius = qrSize * 0.055;
    const qrX = center - qrSize / 2;
    ctx.beginPath();
    ctx.roundRect(qrX, qrY, qrSize, qrSize, radius);
    ctx.fill();
    ctx.drawImage(qrImage, qrX + qrPad, qrY + qrPad, qrSize - qrPad * 2, qrSize - qrPad * 2);

    ctx.fillStyle = gold;
    ctx.font = `bold ${Math.max(13, Math.round(width * 0.009))}px Arial, sans-serif`;
    ctx.fillText("ESCANEA Y DESCUBRE", center, qrY + qrSize + height * 0.035);

    if (!compact) {
      const footerY = height * 0.84;
      ctx.strokeStyle = gold;
      ctx.lineWidth = Math.max(1, width * 0.0008);
      ctx.beginPath();
      ctx.moveTo(width * 0.18, footerY);
      ctx.lineTo(width * 0.82, footerY);
      ctx.stroke();
      ctx.fillStyle = subtitle;
      ctx.font = `${Math.max(13, Math.round(width * 0.008))}px Arial, sans-serif`;
      ctx.fillText("JOYAS · DISEÑO · MOMENTOS ESPECIALES", center, footerY + height * 0.028);
      ctx.font = `${Math.max(11, Math.round(width * 0.0065))}px Arial, sans-serif`;
      ctx.fillText(safeUrl, center, footerY + height * 0.052, width * 0.82);
    }

    canvas.toBlob((blob) => {
      if (!blob) {
        setError("No se pudo generar el archivo PNG.");
        return;
      }
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `tarjeta-qr-catalogo-${format}.png`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
    }, "image/png");
  }

  function imprimirTarjeta() {
    if (!qrDataUrl || !safeUrl) return;
    const midnight = style === "midnight";
    const background = midnight ? "#172b3a" : "#f7f3e9";
    const foreground = midnight ? "#f5ead1" : "#26333b";
    const gold = midnight ? "#d7bd83" : "#a88b4e";
    const subtitle = midnight ? "#e8e0d2" : "#687078";
    const width = dimensions.width;
    const height = dimensions.height;
    const compact = format === "business";
    const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Tarjeta QR - ${escapeHtml(displayName)}</title><style>
      @page{size:${width} ${height};margin:0}
      *{box-sizing:border-box}html,body{margin:0;padding:0;width:${width};height:${height};font-family:Arial,Helvetica,sans-serif}
      body{print-color-adjust:exact;-webkit-print-color-adjust:exact}
      .card{width:${width};height:${height};background:radial-gradient(ellipse at 50% 42%,${midnight ? "#20394b" : "#fffdf7"} 0%,${background} 72%);color:${foreground};display:grid;grid-template-rows:1fr auto 1fr;align-items:center;text-align:center;padding:${compact ? "3mm 4mm" : "10mm 8mm 8mm"};overflow:hidden}
      .card.compact{grid-template-columns:1fr 1.1fr;grid-template-rows:1fr;gap:3mm}
      .card.compact .brand-block{grid-column:1;grid-row:1}.card.compact section{grid-column:2;grid-row:1}.card.compact .footer-block{display:none}
      .card.compact .logo{max-width:25mm;max-height:9mm;margin-bottom:1mm}.card.compact .brand{font-size:9pt}.card.compact .eyebrow{font-size:4pt;letter-spacing:1px;margin-top:1mm}
      .card.compact .message{font-size:6.5pt;margin:0 auto 1.5mm;line-height:1.1}.card.compact .qr-wrap{width:25mm;height:25mm;flex-basis:25mm;padding:1.5mm;border-radius:1.5mm}.card.compact .scan{font-size:4pt;letter-spacing:.8px;margin-top:1mm}
      .brand-block,.footer-block{display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%}
      .logo{display:block;max-width:42mm;max-height:19mm;width:auto;height:auto;object-fit:contain;margin:0 auto 3mm}
      .brand{font-family:Georgia,serif;font-size:20pt;line-height:1.08;font-weight:600;letter-spacing:.2px;color:${gold};max-width:100%;overflow-wrap:anywhere}
      .eyebrow{font-size:6.5pt;letter-spacing:3.2px;text-transform:uppercase;margin-top:3mm;color:${subtitle}}
      section{width:100%;display:flex;flex-direction:column;align-items:center;justify-content:center}
      .message{width:100%;font-family:Georgia,serif;font-size:16pt;line-height:1.2;max-width:82mm;margin:0 auto 6mm;text-align:center}
      .qr-wrap{background:#fff;padding:4mm;border-radius:3mm;width:55mm;height:55mm;display:flex;align-items:center;justify-content:center;margin-inline:auto;flex:0 0 55mm;box-shadow:0 1.5mm 5mm #00000012}
      .qr{width:100%;height:100%;object-fit:contain}
      .scan{font-size:7.5pt;letter-spacing:2.2px;font-weight:700;color:${gold};margin-top:5mm}
      .footer{font-size:6.5pt;letter-spacing:1.35px;color:${subtitle};border-top:0.25mm solid ${gold};padding-top:4mm;width:75mm}
      .url{font-size:5.8pt;color:${subtitle};margin-top:2.5mm;max-width:80mm;overflow-wrap:anywhere}
      @media screen{body{background:#ddd;display:flex;justify-content:center;padding:12px}.card{box-shadow:0 4px 24px #0003}}
    </style></head><body><main class="card${compact ? " compact" : ""}"><header class="brand-block">${logoUrl ? `<img class="logo" src="${escapeHtml(logoUrl)}" alt="Logotipo de ${escapeHtml(displayName)}">` : ""}<div class="brand">${escapeHtml(displayName)}</div><div class="eyebrow">CATÁLOGO DIGITAL</div></header><section><div class="message">${escapeHtml(message.trim() || "Descubre nuestra colección")}</div><div class="qr-wrap"><img class="qr" src="${qrDataUrl}" alt="Código QR del catálogo"></div><div class="scan">ESCANEA Y DESCUBRE</div></section><footer class="footer-block"><div class="footer">JOYAS · DISEÑO · MOMENTOS ESPECIALES</div><div class="url">${escapeHtml(safeUrl)}</div></footer></main><script>window.onload=()=>setTimeout(()=>window.print(),350);</script></body></html>`;
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setError("El navegador bloqueó la ventana de impresión. Permite las ventanas emergentes e inténtalo de nuevo.");
      return;
    }
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] max-w-4xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><QrCode className="size-5 text-gold" /> Tarjeta QR de tu catálogo</DialogTitle>
          <DialogDescription>Una pieza elegante para tu mostrador, tus empaques y tus clientes.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(260px,0.85fr)]">
          <div className="grid gap-4">
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setStyle("midnight")} aria-pressed={style === "midnight"} className={`rounded-xl border px-3 py-2 text-xs font-semibold ${style === "midnight" ? "border-gold bg-gold/10" : "border-border"}`}>Azul noche · Oro</button>
              <button type="button" onClick={() => setStyle("ivory")} aria-pressed={style === "ivory"} className={`rounded-xl border px-3 py-2 text-xs font-semibold ${style === "ivory" ? "border-gold bg-gold/10" : "border-border"}`}>Marfil · Oro</button>
            </div>
            <label className="grid gap-1.5 text-xs font-semibold">Mensaje de la tarjeta
              <input value={message} onChange={(event) => setMessage(event.target.value.slice(0, 64))} maxLength={64} className="h-10 rounded-xl border border-input bg-background px-3 text-sm font-normal" />
            </label>
            <label className="grid gap-1.5 text-xs font-semibold">Tamaño de impresión
              <select value={format} onChange={(event) => setFormat(event.target.value as Format)} className="h-10 rounded-xl border border-input bg-background px-3 text-sm font-normal">
                <option value="business">9 × 5 cm · Tarjeta de visita</option>
                <option value="10x15">10 × 15 cm · Tarjeta de mostrador</option>
                <option value="a5">A5 · 14,8 × 21 cm</option>
                <option value="a4">A4 · 21 × 29,7 cm</option>
              </select>
            </label>
            <div className="rounded-xl border border-border bg-muted/40 p-3">
              <p className="text-[11px] font-semibold">Enlace permanente del catálogo</p>
              <p className="mt-1 break-all text-xs text-muted-foreground">{safeUrl || "Configura primero la URL pública del catálogo."}</p>
              <button type="button" onClick={() => void copiarEnlace()} disabled={!safeUrl} className="mt-2 inline-flex items-center gap-2 text-xs font-semibold text-gold disabled:opacity-50">{copied ? <Check className="size-3.5"/> : <Copy className="size-3.5"/>}{copied ? "Enlace copiado" : "Copiar enlace"}</button>
            </div>
            {error ? <p role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-xs text-destructive">{error}</p> : null}
            <div className="grid gap-2 sm:grid-cols-2">
              <button type="button" disabled={!qrDataUrl} onClick={imprimirTarjeta} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gold px-4 py-2.5 text-xs font-semibold text-gold-foreground disabled:opacity-50"><Printer className="size-4"/> Imprimir / Guardar PDF</button>
              <button type="button" disabled={!qrSvg} onClick={() => descargar(qrSvg, "qr-catalogo.svg", "image/svg+xml")} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-xs font-semibold disabled:opacity-50"><Download className="size-4"/> Descargar QR SVG</button>
            </div>
            <button type="button" disabled={!qrDataUrl || !safeUrl} onClick={() => void descargarTarjetaPng()} className="inline-flex items-center justify-center gap-2 text-xs font-semibold text-muted-foreground disabled:opacity-50"><Download className="size-3.5"/> Descargar tarjeta PNG</button>
          </div>
          <div className="flex flex-col items-center gap-2">
            <p className="text-xs font-semibold text-muted-foreground">Vista previa · {dimensions.label}</p>
            <div className={`grid w-full max-w-[260px] grid-rows-[1fr_auto_1fr] items-center rounded-xl px-5 py-6 text-center shadow-xl ring-1 ring-black/5 ${style === "midnight" ? "bg-[radial-gradient(ellipse_at_50%_42%,#20394b_0%,#172b3a_72%)] text-[#f5ead1]" : "border border-[#e4dccb] bg-[radial-gradient(ellipse_at_50%_42%,#fffdf7_0%,#f7f3e9_72%)] text-[#26333b]"}`} style={{ aspectRatio: dimensions.ratio }}>
              <div className="flex flex-col items-center justify-center">{logoUrl ? <img src={logoUrl} alt={`Logotipo de ${displayName}`} className="mb-3 max-h-12 max-w-[150px] object-contain" /> : null}<p className={`font-serif text-xl font-semibold tracking-tight ${style === "midnight" ? "text-[#d7bd83]" : "text-[#a88b4e]"}`}>{displayName}</p><p className="mt-2 text-[8px] uppercase tracking-[0.32em] opacity-70">Catálogo digital</p></div>
              <div className="flex flex-col items-center justify-center">
                <p className="mb-5 max-w-[210px] font-serif text-lg leading-tight">{message || "Descubre nuestra colección"}</p>
                <div className="rounded-xl bg-white p-2.5 shadow-md shadow-black/10">{qrDataUrl ? <img src={qrDataUrl} alt="Código QR del catálogo" className="size-32" /> : <div className="flex size-32 items-center justify-center text-xs text-slate-500">Generando QR…</div>}</div>
                <p className={`mt-4 text-[9px] font-bold tracking-[0.22em] ${style === "midnight" ? "text-[#d7bd83]" : "text-[#a88b4e]"}`}>ESCANEA Y DESCUBRE</p>
              </div>
              <div className="flex flex-col items-center justify-center"><p className="w-full border-t border-current/30 pt-4 text-[8px] tracking-[0.16em] opacity-70">JOYAS · DISEÑO · MOMENTOS ESPECIALES</p><p className="mt-2 max-w-full break-all text-[7px] opacity-60">{safeUrl.replace(/^https?:\/\//, "")}</p></div>
            </div>
            <a href={safeUrl || "#"} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold"><ExternalLink className="size-3.5"/> Abrir catálogo público</a>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
