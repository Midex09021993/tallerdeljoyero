import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-action, x-job-id, x-item-id",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function storagePathFromUrl(value: unknown, supabaseUrl: string): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value);
    const base = new URL(supabaseUrl);
    if (url.origin !== base.origin) return null;
    const marker = "/storage/v1/object/public/catalogo-joyas/";
    const at = url.pathname.indexOf(marker);
    if (at < 0) return null;
    const path = decodeURIComponent(url.pathname.slice(at + marker.length));
    if (!path || path.length > 1024 || path.startsWith("/") || path.includes("\\") ||
      path.split("/").some((part) => !part || part === "." || part === "..")) return null;
    return path;
  } catch {
    return null;
  }
}

function refsFromRow(table: string, row: Record<string, unknown>, supabaseUrl: string) {
  const refs: Array<Record<string, unknown>> = [];
  const add = (field: string, value: unknown, type: string, index: number | null = null) => {
    const path = storagePathFromUrl(value, supabaseUrl);
    if (!path) return;
    refs.push({
      participante_id: row.participante_id,
      source_bucket: "catalogo-joyas",
      source_path: path,
      source_url: value,
      resource_type: type,
      resource_table: table,
      resource_id: row.id,
      resource_field: field,
      array_index: index,
      status: /\.webp(?:$|[?#])/i.test(String(value)) ? "skipped" : "pending",
    });
  };

  if (table === "catalogo_productos") {
    add("imagen_principal_url", row.imagen_principal_url, "product_main");
    if (Array.isArray(row.galeria)) row.galeria.forEach((url, index) => add("galeria", url, "product_gallery", index));
  } else if (table === "catalogo_colecciones") {
    add("imagen_url", row.imagen_url, "collection_cover");
  } else if (table === "catalogo_categorias") {
    add("imagen_portada_url", row.imagen_portada_url, "category_cover");
  } else if (table === "catalogo_configuracion") {
    add("logo_url", row.logo_url, "catalog_logo");
    if (Array.isArray(row.imagenes_portada)) {
      row.imagenes_portada.forEach((entry, index) => {
        if (entry && typeof entry === "object" && !Array.isArray(entry)) {
          add(`imagenes_portada:${index}`, (entry as Record<string, unknown>).imagen_url, "catalog_cover", index);
        } else add("imagenes_portada", entry, "catalog_cover", index);
      });
    }
  }
  return refs;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const authorization = req.headers.get("Authorization");
    if (!url || !anonKey || !serviceKey) return json({ error: "Servicio no configurado." }, 503);
    if (!authorization?.startsWith("Bearer ")) return json({ error: "Debes iniciar sesión." }, 401);

    const authClient = createClient(url, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await authClient.auth.getUser();
    const user = authData.user;
    if (authError || !user) return json({ error: "La sesión no es válida." }, 401);

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: roles, error: rolesError } = await admin.from("user_roles").select("role").eq("user_id", user.id);
    if (rolesError) throw rolesError;
    if (!(roles ?? []).some((row) => row.role === "dueno")) return json({ error: "Solo el dueño general puede utilizar el migrador global." }, 403);

    const action = req.headers.get("x-action") ?? "json";
    if (action === "upload") {
      const jobId = req.headers.get("x-job-id") ?? "";
      const itemId = req.headers.get("x-item-id") ?? "";
      if (!jobId || !itemId) return json({ error: "Faltan identificadores del lote." }, 400);
      const { data: item, error: itemError } = await admin.from("aurum_image_migration_items")
        .select("id,job_id,participante_id,status").eq("id", itemId).eq("job_id", jobId).maybeSingle();
      if (itemError) throw itemError;
      if (!item || !item.participante_id || !["pending", "failed", "processing"].includes(item.status)) return json({ error: "Elemento no disponible para conversión." }, 404);
      const { data: uploadJob, error: uploadJobError } = await admin.from("aurum_image_migration_jobs")
        .select("id,created_by,status").eq("id", jobId).maybeSingle();
      if (uploadJobError) throw uploadJobError;
      if (!uploadJob || uploadJob.created_by !== user.id || !["ready", "running", "paused"].includes(uploadJob.status)) {
        return json({ error: "Trabajo no disponible para carga." }, 403);
      }
      const mime = req.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
      const bytes = new Uint8Array(await req.arrayBuffer());
      if (mime !== "image/webp" || bytes.length < 16 || bytes.length > 8 * 1024 * 1024 ||
        String.fromCharCode(...bytes.slice(0, 4)) !== "RIFF" || String.fromCharCode(...bytes.slice(8, 12)) !== "WEBP") {
        return json({ error: "El archivo debe ser WebP válido de hasta 8 MB." }, 400);
      }
      const targetPath = `${item.participante_id}/aurum-image-migrator/${jobId}/${itemId}.webp`;
      const { error: uploadError } = await admin.storage.from("catalogo-joyas").upload(targetPath, bytes, {
        contentType: "image/webp", upsert: true, cacheControl: "31536000",
      });
      if (uploadError) throw uploadError;
      const { data: publicData } = admin.storage.from("catalogo-joyas").getPublicUrl(targetPath);
      const { error: updateError } = await admin.from("aurum_image_migration_items").update({
        target_path: targetPath, target_url: publicData.publicUrl, target_bytes: bytes.length,
        target_mime: "image/webp", status: "verified", verified_at: new Date().toISOString(), error_message: null,
      }).eq("id", itemId).eq("job_id", jobId);
      if (updateError) throw updateError;
      return json({ ok: true, item_id: itemId, bytes: bytes.length, target_url: publicData.publicUrl });
    }

    const body = await req.json().catch(() => ({}));
    if (body.action === "create_job") {
      const { data, error } = await admin.from("aurum_image_migration_jobs")
        .insert({ created_by: user.id, status: "scanning", batch_size: 5 })
        .select("id,status,created_at").single();
      if (error) throw error;
      return json({ ok: true, job: data });
    }

    if (body.action === "scan") {
      const jobId = typeof body.job_id === "string" ? body.job_id : "";
      if (!jobId) return json({ error: "Falta job_id." }, 400);
      const { data: job, error: jobError } = await admin.from("aurum_image_migration_jobs")
        .select("id,status,created_by").eq("id", jobId).maybeSingle();
      if (jobError) throw jobError;
      if (!job || job.created_by !== user.id || job.status !== "scanning") return json({ error: "Trabajo no disponible." }, 404);

      const tables = [
        ["catalogo_productos", "id,participante_id,imagen_principal_url,galeria"],
        ["catalogo_colecciones", "id,participante_id,imagen_url"],
        ["catalogo_categorias", "id,participante_id,imagen_portada_url"],
        ["catalogo_configuracion", "id,participante_id,logo_url,imagenes_portada"],
      ] as const;
      let found = 0, eligible = 0, skipped = 0;
      for (const [table, columns] of tables) {
        let from = 0;
        while (true) {
          const { data: rows, error } = await admin.from(table).select(columns).range(from, from + 499);
          if (error) throw error;
          if (!rows?.length) break;
          for (const row of rows as unknown as Record<string, unknown>[]) {
            const refs = refsFromRow(table, row, url);
            if (!refs.length) continue;
            found += refs.length;
            eligible += refs.filter((ref) => ref.status === "pending").length;
            skipped += refs.filter((ref) => ref.status === "skipped").length;
            const { error: insertError } = await admin.from("aurum_image_migration_items").upsert(
              refs.map((ref) => ({ ...ref, job_id: jobId })),
              { onConflict: "job_id,source_bucket,source_path,resource_table,resource_id,resource_field,array_index_key", ignoreDuplicates: true },
            );
            if (insertError) throw insertError;
          }
          if (rows.length < 500) break;
          from += 500;
          if (from >= 20000) throw new Error("El escaneo superó el límite seguro de 20 000 registros por tabla. Divide la operación en trabajos más pequeños.");
        }
      }
      const { error: finishError } = await admin.from("aurum_image_migration_jobs").update({
        status: "ready", total_found: found, total_eligible: eligible, total_skipped: skipped,
      }).eq("id", jobId).eq("created_by", user.id);
      if (finishError) throw finishError;
      return json({ ok: true, job_id: jobId, total_found: found, total_eligible: eligible, total_skipped: skipped });
    }

    if (body.action === "pause" || body.action === "resume") {
      const jobId = typeof body.job_id === "string" ? body.job_id : "";
      const nextStatus = body.action === "pause" ? "paused" : "running";
      const { data: job, error } = await admin.from("aurum_image_migration_jobs")
        .update({ status: nextStatus, last_error: null })
        .eq("id", jobId).eq("created_by", user.id)
        .in("status", body.action === "pause" ? ["ready", "running"] : ["paused", "ready"])
        .select("id,status").maybeSingle();
      if (error) throw error;
      if (!job) return json({ error: "No se pudo cambiar el estado del trabajo." }, 409);
      return json({ ok: true, job });
    }

    if (body.action === "fail") {
      const jobId = typeof body.job_id === "string" ? body.job_id : "";
      const itemId = typeof body.item_id === "string" ? body.item_id : "";
      const message = typeof body.error_message === "string" ? body.error_message.slice(0, 1000) : "Error de conversión.";
      const { data: job, error: jobError } = await admin.from("aurum_image_migration_jobs")
        .select("id,total_failed").eq("id", jobId).eq("created_by", user.id).maybeSingle();
      if (jobError) throw jobError;
      if (!job) return json({ error: "Trabajo no encontrado." }, 404);
      const { data: item, error: itemError } = await admin.from("aurum_image_migration_items")
        .select("id,attempts,status").eq("id", itemId).eq("job_id", jobId)
        .in("status", ["pending", "processing", "verified"]).maybeSingle();
      if (itemError) throw itemError;
      if (!item) return json({ error: "Elemento no disponible para marcar como fallido." }, 409);
      const { error: updateError } = await admin.from("aurum_image_migration_items").update({
        status: "failed", attempts: (item.attempts ?? 0) + 1, error_message: message,
      }).eq("id", itemId);
      if (updateError) throw updateError;
      const { error: countError } = await admin.from("aurum_image_migration_jobs")
        .update({ total_failed: (job.total_failed ?? 0) + 1, last_error: message })
        .eq("id", jobId).eq("created_by", user.id);
      if (countError) throw countError;
      return json({ ok: true, item_id: itemId, status: "failed" });
    }

    if (body.action === "retry_failed") {
      const jobId = typeof body.job_id === "string" ? body.job_id : "";
      const { data: job, error: jobError } = await admin.from("aurum_image_migration_jobs")
        .select("id,created_by,status").eq("id", jobId).eq("created_by", user.id).maybeSingle();
      if (jobError) throw jobError;
      if (!job || !["ready", "paused", "running", "completed"].includes(job.status)) return json({ error: "Trabajo no disponible para reintentos." }, 409);
      const { data, error } = await admin.from("aurum_image_migration_items")
        .update({ status: "pending", error_message: null })
        .eq("job_id", jobId).eq("status", "failed").lt("attempts", 3).select("id");
      if (error) throw error;
      if (data?.length) {
        const { error: reopenError } = await admin.from("aurum_image_migration_jobs")
          .update({ status: "ready", finished_at: null, last_error: null })
          .eq("id", jobId).eq("created_by", user.id);
        if (reopenError) throw reopenError;
      }
      return json({ ok: true, retried: data?.length ?? 0 });
    }

    if (body.action === "status") {
      const jobId = typeof body.job_id === "string" ? body.job_id : "";
      const { data: job, error } = await admin.from("aurum_image_migration_jobs").select("*")
        .eq("id", jobId).eq("created_by", user.id).maybeSingle();
      if (error) throw error;
      if (!job) return json({ error: "Trabajo no encontrado." }, 404);
      const [{ data: items, error: itemsError }, appliedCount, pendingCount, failedCount] = await Promise.all([
        admin.from("aurum_image_migration_items")
          .select("id,resource_type,status,source_bytes,target_bytes,error_message")
          .eq("job_id", jobId).order("created_at").limit(1000),
        admin.from("aurum_image_migration_items").select("id", { count: "exact", head: true }).eq("job_id", jobId).eq("status", "applied"),
        admin.from("aurum_image_migration_items").select("id", { count: "exact", head: true }).eq("job_id", jobId).eq("status", "pending"),
        admin.from("aurum_image_migration_items").select("id", { count: "exact", head: true }).eq("job_id", jobId).eq("status", "failed"),
      ]);
      if (itemsError) throw itemsError;
      if (appliedCount.error) throw appliedCount.error;
      if (pendingCount.error) throw pendingCount.error;
      if (failedCount.error) throw failedCount.error;
      return json({
        ok: true,
        job,
        items: items ?? [],
        item_counts: {
          applied: appliedCount.count ?? 0,
          pending: pendingCount.count ?? 0,
          failed: failedCount.count ?? 0,
        },
      });
    }

    if (body.action === "pending") {
      const jobId = typeof body.job_id === "string" ? body.job_id : "";
      const { data: job, error: jobError } = await admin.from("aurum_image_migration_jobs")
        .select("id,status,created_by").eq("id", jobId).eq("created_by", user.id).maybeSingle();
      if (jobError) throw jobError;
      if (!job || !["ready", "running", "paused"].includes(job.status)) return json({ error: "Trabajo no disponible." }, 409);
      if (job.status === "paused") return json({ ok: true, paused: true, items: [] });
      const { data, error } = await admin.from("aurum_image_migration_items")
        .select("id,source_url,source_path,resource_type,source_bytes,status")
        .eq("job_id", jobId).eq("status", "pending").order("created_at").limit(1);
      if (error) throw error;
      if (!data?.length) {
        const { error: finishError } = await admin.from("aurum_image_migration_jobs")
          .update({ status: "completed", finished_at: new Date().toISOString() })
          .eq("id", jobId).eq("created_by", user.id).eq("status", "running");
        if (finishError) throw finishError;
      }
      return json({ ok: true, items: data ?? [] });
    }

    if (body.action === "apply") {
      const itemId = typeof body.item_id === "string" ? body.item_id : "";
      const jobId = typeof body.job_id === "string" ? body.job_id : "";
      if (!itemId || !jobId) return json({ error: "Faltan identificadores del trabajo o elemento." }, 400);

      const { data: applyJob, error: applyJobError } = await admin.from("aurum_image_migration_jobs")
        .select("id,status,created_by").eq("id", jobId).eq("created_by", user.id).maybeSingle();
      if (applyJobError) throw applyJobError;
      if (!applyJob || !["ready", "running", "paused"].includes(applyJob.status)) {
        return json({ error: "Trabajo no disponible para aplicar cambios." }, 403);
      }

      const { data: item, error: itemError } = await admin.from("aurum_image_migration_items").select("*")
        .eq("id", itemId).eq("job_id", jobId).eq("status", "verified").maybeSingle();
      if (itemError) throw itemError;
      if (!item?.target_url || !item.target_path) return json({ error: "La imagen nueva no está verificada." }, 409);
      if (!item.participante_id || !item.resource_id || !item.resource_field) {
        return json({ error: "El elemento no contiene una referencia de catálogo válida." }, 409);
      }

      let alreadyApplied = false;
      let updateError: unknown = null;
      const table = item.resource_table;
      const arrayIndex = item.array_index;
      const isArrayReference = typeof arrayIndex === "number" && Number.isInteger(arrayIndex) && arrayIndex >= 0;

      if (table === "catalogo_productos" && item.resource_field === "galeria" && isArrayReference) {
        const { data: row, error } = await admin.from(table).select("galeria")
          .eq("id", item.resource_id).eq("participante_id", item.participante_id).maybeSingle();
        if (error) throw error;
        const gallery = Array.isArray(row?.galeria) ? [...row.galeria] : [];
        const currentValue = gallery[arrayIndex];
        if (currentValue === item.target_url) {
          alreadyApplied = true;
        } else {
          if (currentValue !== item.source_url) return json({ error: "La galería cambió desde el escaneo. Se conserva la imagen original." }, 409);
          gallery[arrayIndex] = item.target_url;
          const result = await admin.from(table).update({ galeria: gallery })
            .eq("id", item.resource_id).eq("participante_id", item.participante_id)
            .eq("galeria", JSON.stringify(row?.galeria ?? [])).select("id").maybeSingle();
          updateError = result.error;
          if (!updateError && !result.data) return json({ error: "La galería cambió durante la actualización. Se conserva la imagen original." }, 409);
        }
      } else if (table === "catalogo_configuracion" && item.resource_field === "imagenes_portada" && isArrayReference) {
        const { data: row, error } = await admin.from(table).select("imagenes_portada")
          .eq("id", item.resource_id).eq("participante_id", item.participante_id).maybeSingle();
        if (error) throw error;
        const images = Array.isArray(row?.imagenes_portada) ? [...row.imagenes_portada] : [];
        const entry = images[arrayIndex];
        const currentUrl = entry && typeof entry === "object" && !Array.isArray(entry)
          ? (entry as Record<string, unknown>).imagen_url
          : entry;
        if (currentUrl === item.target_url) {
          alreadyApplied = true;
        } else {
          if (currentUrl !== item.source_url) return json({ error: "La portada cambió desde el escaneo. Se conserva la imagen original." }, 409);
          if (entry && typeof entry === "object" && !Array.isArray(entry)) {
            images[arrayIndex] = { ...(entry as Record<string, unknown>), imagen_url: item.target_url };
          } else {
            images[arrayIndex] = item.target_url;
          }
          const result = await admin.from(table).update({ imagenes_portada: images })
            .eq("id", item.resource_id).eq("participante_id", item.participante_id)
            .eq("imagenes_portada", JSON.stringify(row?.imagenes_portada ?? [])).select("id").maybeSingle();
          updateError = result.error;
          if (!updateError && !result.data) return json({ error: "Las portadas cambiaron durante la actualización. Se conserva la imagen original." }, 409);
        }
      } else {
        const allowedScalarFields: Record<string, string[]> = {
          catalogo_productos: ["imagen_principal_url"],
          catalogo_colecciones: ["imagen_url"],
          catalogo_categorias: ["imagen_portada_url"],
          catalogo_configuracion: ["logo_url"],
        };
        if (isArrayReference || !allowedScalarFields[table]?.includes(item.resource_field)) {
          return json({ error: "La referencia utiliza una tabla o campo no permitido." }, 400);
        }
        const { data: row, error } = await (admin as any).from(table).select(item.resource_field)
          .eq("id", item.resource_id).eq("participante_id", item.participante_id).maybeSingle();
        if (error) throw error;
        const currentValue = row?.[item.resource_field];
        if (currentValue === item.target_url) {
          alreadyApplied = true;
        } else {
          if (currentValue !== item.source_url) return json({ error: "La referencia cambió desde el escaneo. Se conserva la imagen original." }, 409);
          const result = await (admin as any).from(table).update({ [item.resource_field]: item.target_url })
            .eq("id", item.resource_id).eq("participante_id", item.participante_id)
            .eq(item.resource_field, item.source_url).select("id").maybeSingle();
          updateError = result.error;
          if (!updateError && !result.data) return json({ error: "La referencia cambió durante la actualización. Se conserva la imagen original." }, 409);
        }
      }

      if (updateError) throw updateError;

      // El destino puede estar ya aplicado si una ejecución anterior perdió la respuesta.
      // El estado cambia solo desde verified; así los reintentos no duplican el contador.
      const { data: markedItem, error: markError } = await admin.from("aurum_image_migration_items").update({
        status: "applied", applied_at: new Date().toISOString(), error_message: null,
      }).eq("id", itemId).eq("job_id", jobId).eq("status", "verified").select("id").maybeSingle();
      if (markError) throw markError;

      if (markedItem) {
        const { data: job, error: jobError } = await admin.from("aurum_image_migration_jobs")
          .select("total_converted").eq("id", jobId).eq("created_by", user.id).maybeSingle();
        if (jobError) throw jobError;
        if (job) {
          const { error: countError } = await admin.from("aurum_image_migration_jobs")
            .update({ total_converted: (job.total_converted ?? 0) + 1, last_error: null })
            .eq("id", jobId).eq("created_by", user.id);
          if (countError) throw countError;
        }
      }

      return json({ ok: true, item_id: itemId, status: "applied", already_applied: alreadyApplied });
    }

    return json({ error: "Acción no reconocida." }, 400);
  } catch (error) {
    console.error("aurum-image-migrator", error);
    const detail = error && typeof error === "object"
      ? (typeof (error as Record<string, unknown>).message === "string"
          ? (error as Record<string, unknown>).message
          : typeof (error as Record<string, unknown>).details === "string"
            ? (error as Record<string, unknown>).details
            : typeof (error as Record<string, unknown>).hint === "string"
              ? (error as Record<string, unknown>).hint
              : "Error interno.")
      : error instanceof Error ? error.message : "Error interno.";
    return json({ error: detail }, 500);
  }
});
