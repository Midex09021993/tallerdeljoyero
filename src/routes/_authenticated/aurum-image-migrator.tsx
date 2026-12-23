import { useCallback, useRef, useState } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { AlertCircle, CheckCircle2, Images, LoaderCircle, Pause, Play, RefreshCw, ScanSearch, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";

type Job = { id: string; status: string; total_found: number; total_eligible: number; total_converted: number; total_skipped: number; total_failed: number };
type Item = { id: string; source_url?: string; resource_type: string; source_bytes: number | null; status?: string; error_message?: string | null };

export const Route = createFileRoute("/_authenticated/aurum-image-migrator")({
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session?.user) throw redirect({ to: "/auth" });
    const { data: roles, error } = await supabase.from("user_roles").select("role").eq("user_id", data.session.user.id);
    if (error || !(roles ?? []).some((row) => row.role === "dueno")) throw redirect({ to: "/inicio" });
  },
  head: () => ({ meta: [{ title: "AURUM IMAGE MIGRATOR · AURUM LAB" }, { name: "description", content: "Migración segura de imágenes históricas de catálogo a WebP." }] }),
  component: AurumImageMigratorPage,
});

function blobToWebp(source: Blob): Promise<Blob> {
  return createImageBitmap(source).then((bitmap) => {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) { bitmap.close(); throw new Error("No se pudo preparar el lienzo de conversión."); }
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    return new Promise<Blob>((resolve, reject) => {
      const qualities = [0.88, 0.84, 0.8];
      const encode = (index: number) => canvas.toBlob((result) => {
        if (!result || result.type !== "image/webp") return reject(new Error("Este navegador no pudo generar WebP."));
        if (result.size > 3 * 1024 * 1024 && index < qualities.length - 1) return encode(index + 1);
        if (result.size > 8 * 1024 * 1024) return reject(new Error("La imagen convertida supera 8 MB."));
        resolve(result);
      }, "image/webp", qualities[index]);
      encode(0);
    });
  });
}

function AurumImageMigratorPage() {
  const [job, setJob] = useState<Job | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [itemCounts, setItemCounts] = useState({ applied: 0, pending: 0, failed: 0 });
  const [busy, setBusy] = useState(false);
  const [paused, setPaused] = useState(false);
  const [message, setMessage] = useState("Prepara un escaneo para conocer el estado de las imágenes del catálogo.");
  const [error, setError] = useState("");
  const stopRef = useRef(false);

  const call = useCallback(async (body: Record<string, unknown>) => {
    const action = typeof body["action"] === "string" ? body["action"] : "desconocida";
    const { data, error: invokeError } = await supabase.functions.invoke("aurum-image-migrator", { body });
    if (invokeError) {
      const context = (invokeError as { context?: Response }).context;
      let detail = invokeError.message || "Error de comunicación con la Edge Function.";
      let status = "";
      if (context && typeof context.clone === "function") {
        status = " HTTP " + context.status + ".";
        try {
          const payload = await context.clone().json() as { error?: unknown; message?: unknown };
          const serverMessage = typeof payload.error === "string"
            ? payload.error
            : typeof payload.message === "string" ? payload.message : "";
          if (serverMessage) detail = serverMessage;
        } catch {
          try {
            const responseText = await context.clone().text();
            if (responseText) detail = responseText.slice(0, 500);
          } catch {
            // Conserva el mensaje original del SDK si la respuesta no se puede leer.
          }
        }
      }
      throw new Error("AURUM IMAGE MIGRATOR · acción " + action + ":" + status + " " + detail);
    }
    if (data?.error) throw new Error("AURUM IMAGE MIGRATOR · acción " + action + ": " + data.error);
    return data;
  }, []);

  async function scan() {
    if (busy) return;
    setBusy(true); setError(""); setItems([]); setItemCounts({ applied: 0, pending: 0, failed: 0 }); setJob(null);
    try {
      const created = await call({ action: "create_job" });
      const result = await call({ action: "scan", job_id: created.job.id });
      const status = await call({ action: "status", job_id: created.job.id });
      setJob(status.job as Job);
      setItems((status.items ?? []) as Item[]);
      setItemCounts(status.item_counts ?? { applied: 0, pending: 0, failed: 0 });
      setMessage("Escaneo terminado. Se encontraron " + result.total_found + " referencias; " + result.total_eligible + " son candidatas a conversión.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo completar el escaneo.");
    } finally { setBusy(false); }
  }

  async function migrate() {
    if (!job || busy) return;
    stopRef.current = false; setPaused(false); setBusy(true); setError("");
    let converted = job.total_converted ?? 0;
    let failed = job.total_failed ?? 0;
    try {
      await call({ action: "resume", job_id: job.id }).catch(() => undefined);
      while (!stopRef.current) {
        const pending = await call({ action: "pending", job_id: job.id });
        const batch = (pending.items ?? []) as Item[];
        if (!batch.length) break;
        const item = batch[0];
        if (!item) break;
        try {
          if (!item.source_url) throw new Error("La referencia no contiene una URL de origen válida.");
          const response = await fetch(item.source_url, { mode: "cors", credentials: "omit" });
          if (!response.ok) throw new Error("No se pudo descargar la imagen original (" + response.status + ").");
          const webp = await blobToWebp(await response.blob());
          const { data: sessionData } = await supabase.auth.getSession();
          const token = sessionData.session?.access_token;
          if (!token) throw new Error("La sesión expiró. Vuelve a iniciar sesión.");
          const supabaseUrl = (import.meta.env as { VITE_SUPABASE_URL?: string }).VITE_SUPABASE_URL;
          const apiKey = (import.meta.env as { VITE_SUPABASE_PUBLISHABLE_KEY?: string }).VITE_SUPABASE_PUBLISHABLE_KEY;
          if (!supabaseUrl || !apiKey) throw new Error("Falta la configuración de Supabase.");
          const upload = await fetch(supabaseUrl + "/functions/v1/aurum-image-migrator", {
            method: "POST",
            headers: { Authorization: "Bearer " + token, apikey: apiKey, "Content-Type": "image/webp", "x-action": "upload", "x-job-id": job.id, "x-item-id": item.id },
            body: webp,
          });
          const uploadText = await upload.text();
          let uploaded: { ok?: boolean; error?: string } = {};
          try {
            uploaded = uploadText ? JSON.parse(uploadText) as { ok?: boolean; error?: string } : {};
          } catch {
            throw new Error("La carga WebP devolvió una respuesta no válida (HTTP " + upload.status + ").");
          }
          if (!upload.ok || !uploaded.ok) {
            throw new Error("Carga WebP (HTTP " + upload.status + "): " + (uploaded.error || "No se pudo guardar el archivo."));
          }
          await call({ action: "apply", job_id: job.id, item_id: item.id });
          converted += 1;
          setMessage("Convertidas y aplicadas: " + converted + ". Errores: " + failed + ".");
        } catch (cause) {
          failed += 1;
          const reason = cause instanceof Error ? cause.message : "Error al convertir una imagen.";
          try {
            await call({ action: "fail", job_id: job.id, item_id: item.id, error_message: reason });
          } catch (markCause) {
            setError(markCause instanceof Error ? markCause.message : reason);
            break;
          }
          setError(reason);
          setMessage("Se omitió una imagen con error y el proceso continúa con la siguiente. Errores: " + failed + ".");
        }
      }
      const status = await call({ action: "status", job_id: job.id });
      setJob(status.job as Job);
      setItems((status.items ?? []) as Item[]);
      setItemCounts(status.item_counts ?? { applied: 0, pending: 0, failed: 0 });
      if (stopRef.current) {
        await call({ action: "pause", job_id: job.id });
        setPaused(true);
        setMessage("Proceso pausado de forma segura. Puedes reanudarlo cuando quieras.");
      } else setMessage("Lote finalizado. Revisa los resultados y los elementos con error.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo continuar la migración.");
    } finally { setBusy(false); }
  }

  function pause() { stopRef.current = true; }

  async function retryFailed() {
    if (!job || busy) return;
    setBusy(true); setError("");
    try {
      const result = await call({ action: "retry_failed", job_id: job.id });
      const status = await call({ action: "status", job_id: job.id });
      setJob(status.job as Job);
      setItems((status.items ?? []) as Item[]);
      setItemCounts(status.item_counts ?? { applied: 0, pending: 0, failed: 0 });
      setMessage("Elementos reactivados para reintento: " + (result.retried ?? 0) + ".");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron reactivar los elementos.");
    } finally { setBusy(false); }
  }

  const applied = itemCounts.applied;
  const pendingCount = itemCounts.pending;
  const failedCount = itemCounts.failed;

  return <AppShell titulo="AURUM IMAGE MIGRATOR" subtitulo="Optimización global de imágenes del catálogo">
    <div className="mx-auto max-w-6xl space-y-6">
      <section className="overflow-hidden rounded-3xl border border-amber-500/20 bg-gradient-to-br from-card via-card to-amber-500/[.06] p-5 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3"><div className="grid size-12 place-items-center rounded-2xl bg-amber-500/10 text-amber-600"><Images className="size-6"/></div><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-amber-700">AURUM LAB · SISTEMA GLOBAL</p><h1 className="mt-1 text-2xl font-semibold">Migración inteligente a WebP</h1></div></div>
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/5 px-3 py-1.5 text-xs font-medium text-emerald-700"><ShieldCheck className="size-4"/> Acceso propietario</span>
        </div>
        <p className="mt-4 max-w-3xl text-sm leading-6 text-muted-foreground">Analiza imágenes de productos, galerías, colecciones, categorías, logos y portadas. Las fotografías originales se conservan; cada referencia solo se cambia después de verificar el nuevo WebP.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" onClick={scan} disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-700 disabled:opacity-50"><ScanSearch className="size-4"/> Escanear catálogo</button>
          {job && pendingCount > 0 && <button type="button" onClick={migrate} disabled={busy} className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-semibold disabled:opacity-50"><Play className="size-4"/> {paused ? "Reanudar" : "Iniciar conversión"}</button>}
          {job && failedCount > 0 && <button type="button" onClick={retryFailed} disabled={busy} className="inline-flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-2.5 text-sm font-semibold disabled:opacity-50"><RefreshCw className="size-4"/> Reintentar errores ({failedCount})</button>}
          {busy && <button type="button" onClick={pause} className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-semibold"><Pause className="size-4"/> Pausar</button>}
          <button type="button" onClick={() => { setJob(null); setItems([]); setItemCounts({ applied: 0, pending: 0, failed: 0 }); setError(""); setMessage("Prepara un escaneo para conocer el estado de las imágenes del catálogo."); }} disabled={busy} className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium disabled:opacity-50"><RefreshCw className="size-4"/> Limpiar vista</button>
        </div>
      </section>
      {error && <div role="alert" className="flex gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"><AlertCircle className="mt-0.5 size-5 shrink-0"/><span>{error}</span></div>}
      <div className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">{busy && <LoaderCircle className="mr-2 inline size-4 animate-spin"/>}{message}</div>
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[["Referencias encontradas",job?.total_found ?? 0],["Candidatas",job?.total_eligible ?? 0],["Aplicadas",applied],["Pendientes",pendingCount]].map(([label,value])=><div key={String(label)} className="rounded-2xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p></div>)}
      </section>
      {job && <section className="rounded-2xl border border-border bg-card p-5"><div className="flex items-center gap-2"><CheckCircle2 className="size-5 text-emerald-600"/><h2 className="font-semibold">Resumen del escaneo</h2></div><p className="mt-2 text-xs text-muted-foreground">Trabajo {job.id} · Estado: {job.status} · Los elementos se procesan individualmente para reducir el riesgo de interrupciones.</p><div className="mt-4 max-h-72 overflow-auto"><table className="w-full text-left text-xs"><thead className="sticky top-0 bg-card text-muted-foreground"><tr><th className="p-2">Tipo</th><th className="p-2">Tamaño original</th><th className="p-2">Estado</th></tr></thead><tbody>{items.map((item)=><tr key={item.id} className="border-t border-border"><td className="p-2">{item.resource_type}</td><td className="p-2">{item.source_bytes ? (item.source_bytes / 1024).toFixed(0) + " KB" : "Pendiente de medir"}</td><td className="p-2">{(item as Item & {status?:string}).status ?? "—"}</td></tr>)}</tbody></table></div></section>}
      <p className="text-xs leading-5 text-muted-foreground">La instalación del SQL y el despliegue de la Edge Function siguen siendo pasos manuales. Este panel no ejecuta cambios en Supabase hasta que esos componentes estén instalados.</p>
    </div>
  </AppShell>;
}
