import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type JsonObject = Record<string, unknown>;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeTask(task: {
  id: string;
  status: string;
  generation_type: string;
  quality_code: string;
  credits_requested: number;
  credits_reserved: number;
  created_at: string;
}) {
  return {
    task_id: task.id,
    status: task.status,
    generation_type: task.generation_type,
    quality_code: task.quality_code,
    credits_requested: task.credits_requested,
    credits_reserved: task.credits_reserved,
    created_at: task.created_at,
  };
}

function metadataMatches(generationType: string, stored: unknown, requested: JsonObject): boolean {
  if (!isObject(stored)) return false;
  if (generationType === "text_to_3d") {
    return stored.prompt === requested.prompt;
  }
  return stored.image_path === requested.image_path &&
    stored.image_url === requested.image_url;
}

function validateMetadata(generationType: string, value: unknown): JsonObject | string {
  if (!isObject(value)) return "Los datos de entrada de la generación no son válidos.";

  if (generationType === "text_to_3d") {
    const prompt = typeof value.prompt === "string" ? value.prompt.trim() : "";
    if (prompt.length < 10 || prompt.length > 2000) {
      return "Describe el modelo con un texto de entre 10 y 2000 caracteres.";
    }
    return { prompt };
  }

  const imagePath = typeof value.image_path === "string" ? value.image_path.trim() : "";
  const imageUrl = typeof value.image_url === "string" ? value.image_url.trim() : "";

  if (!imagePath && !imageUrl) {
    return "La generación desde imagen requiere image_path o image_url.";
  }
  if (imagePath && (
    imagePath.length > 500 ||
    imagePath.startsWith("/") ||
    imagePath.split("/").some((part) => part === ".." || part === "")
  )) {
    return "La ruta de la imagen no es válida.";
  }
  if (imageUrl) {
    try {
      const parsed = new URL(imageUrl);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password || imageUrl.length > 4000) {
        return "La URL de la imagen debe ser HTTPS y válida.";
      }
    } catch {
      return "La URL de la imagen no es válida.";
    }
  }

  return {
    ...(imagePath ? { image_path: imagePath } : {}),
    ...(imageUrl ? { image_url: imageUrl } : {}),
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);

  const bearer = (req.headers.get("Authorization") ?? "").match(/^Bearer\s+(.+)$/i)?.[1];
  if (!bearer) return json({ error: "Inicia sesión para crear una tarea." }, 401);

  const contentLength = Number(req.headers.get("Content-Length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > 24_000) {
    return json({ error: "La solicitud supera el tamaño permitido." }, 413);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return json({ error: "El servicio de creación de tareas no está configurado." }, 503);
  }

  try {
    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${bearer}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await authClient.auth.getUser();
    if (authError || !authData.user) return json({ error: "La sesión no es válida." }, 401);

    const body = await req.json().catch(() => null);
    if (!isObject(body)) return json({ error: "El cuerpo de la solicitud no es válido." }, 400);

    const participanteId = typeof body.participante_id === "string" ? body.participante_id.trim() : "";
    const generationType = typeof body.generation_type === "string" ? body.generation_type : "";
    const qualityCode = typeof body.quality_code === "string" ? body.quality_code.trim() : "";
    const idempotencyKey = typeof body.idempotency_key === "string" ? body.idempotency_key.trim() : "";

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(participanteId)) {
      return json({ error: "El taller seleccionado no es válido." }, 400);
    }
    if (generationType !== "image_to_3d" && generationType !== "text_to_3d") {
      return json({ error: "La modalidad de generación no es válida." }, 400);
    }
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(qualityCode)) {
      return json({ error: "La calidad seleccionada no es válida." }, 400);
    }
    if (!/^[a-zA-Z0-9._:-]{8,128}$/.test(idempotencyKey)) {
      return json({ error: "La clave de idempotencia no es válida." }, 400);
    }

    const requestMetadata = validateMetadata(generationType, body.request_metadata);
    if (typeof requestMetadata === "string") return json({ error: requestMetadata }, 400);
    if (JSON.stringify(requestMetadata).length > 16_000) {
      return json({ error: "Los datos de entrada superan el tamaño permitido." }, 413);
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const ai = admin.schema("aurum_ai");

    // Membership must be proven by an active account link or the legacy profile link.
    // The selected participant must also remain active in the ecosystem.
    const [{ data: account, error: accountError }, { data: profile, error: profileError }] = await Promise.all([
      admin.from("participante_cuentas")
        .select("participante_id")
        .eq("user_id", authData.user.id)
        .eq("participante_id", participanteId)
        .eq("estado", "activo")
        .limit(1)
        .maybeSingle(),
      admin.from("profiles")
        .select("participante_id, activo, acceso_desde, acceso_hasta")
        .eq("id", authData.user.id)
        .maybeSingle(),
    ]);
    if (accountError || profileError) throw accountError ?? profileError;

    const today = new Date().toISOString().slice(0, 10);
    const profileBlocked = profile && (
      profile.activo === false ||
      (profile.acceso_desde && today < profile.acceso_desde) ||
      (profile.acceso_hasta && today > profile.acceso_hasta)
    );
    if (profileBlocked) return json({ error: "Tu cuenta no tiene acceso activo." }, 403);

    if (!account && profile?.participante_id !== participanteId) {
      return json({ error: "No tienes acceso al taller seleccionado." }, 403);
    }

    const { data: participant, error: participantError } = await admin
      .from("ecosistema_participantes")
      .select("id")
      .eq("id", participanteId)
      .eq("estado", "activo")
      .maybeSingle();
    if (participantError) throw participantError;
    if (!participant) return json({ error: "El taller seleccionado no está activo." }, 403);

    // Return a prior task only to the same user and for the same generation request.
    const { data: existing, error: existingError } = await ai
      .from("tasks")
      .select("id, user_id, status, generation_type, quality_code, credits_requested, credits_reserved, request_metadata, created_at")
      .eq("participante_id", participanteId)
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();
    if (existingError) throw existingError;
    if (existing) {
      if (existing.user_id !== authData.user.id) {
        return json({ error: "La clave de idempotencia ya está siendo utilizada." }, 409);
      }
      if (
        existing.generation_type !== generationType ||
        existing.quality_code !== qualityCode ||
        !metadataMatches(generationType, existing.request_metadata, requestMetadata)
      ) {
        return json({ error: "La clave ya corresponde a una solicitud diferente." }, 409);
      }
      return json({ task: safeTask(existing), reused: true });
    }

    const now = new Date().toISOString();
    const { data: rate, error: rateError } = await ai
      .from("generation_rates")
      .select("aurum_credits")
      .eq("generation_type", generationType)
      .eq("quality_code", qualityCode)
      .eq("active", true)
      .lte("valid_from", now)
      .or(`valid_until.is.null,valid_until.gt.${now}`)
      .order("valid_from", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (rateError) throw rateError;
    if (!rate || !Number.isInteger(rate.aurum_credits) || rate.aurum_credits <= 0) {
      return json({ error: "No existe una tarifa activa para esta modalidad y calidad." }, 409);
    }

    // Meshy is never activated here. If the provider is disabled or unhealthy,
    // stop before reserving credits or creating a task.
    const { data: provider, error: providerError } = await ai
      .from("provider_account")
      .select("enabled, balance_status")
      .eq("provider_code", "meshy")
      .maybeSingle();
    if (providerError) throw providerError;
    if (!provider?.enabled || provider.balance_status !== "healthy") {
      return json({ error: "La generación 3D está temporalmente deshabilitada." }, 503);
    }

    const { data: taskId, error: reserveError } = await ai.rpc("reserve_task_credits", {
      p_participante_id: participanteId,
      p_user_id: authData.user.id,
      p_idempotency_key: idempotencyKey,
      p_generation_type: generationType,
      p_quality_code: qualityCode,
      p_request_metadata: requestMetadata,
    });
    if (reserveError || typeof taskId !== "string") {
      const message = reserveError?.message ?? "";
      if (message.includes("Créditos AURUM insuficientes")) {
        return json({ error: "No tienes créditos suficientes para esta generación." }, 402);
      }
      if (message.includes("Tarifa de generación no configurada")) {
        return json({ error: "No existe una tarifa activa para esta modalidad y calidad." }, 409);
      }
      if (message.includes("servicio de generación no está disponible")) {
        return json({ error: "La generación 3D está temporalmente deshabilitada." }, 503);
      }
      console.error("[aurum-ai-create] reserve failed", reserveError?.code ?? "unknown");
      return json({ error: "No se pudo reservar los créditos para la tarea." }, 409);
    }

    const { data: task, error: taskError } = await ai
      .from("tasks")
      .select("id, user_id, status, generation_type, quality_code, credits_requested, credits_reserved, request_metadata, created_at")
      .eq("id", taskId)
      .eq("participante_id", participanteId)
      .maybeSingle();
    if (taskError || !task) {
      // reserve_task_credits may return an existing task during a concurrent
      // idempotent request. Releasing here could therefore cancel another
      // request's valid reservation; leave reconciliation to a safe retry.
      console.error("[aurum-ai-create] reserved task could not be read", taskError?.code ?? "not_found");
      return json({ error: "No se pudo recuperar la tarea. Reintenta con la misma clave de solicitud." }, 500);
    }
    if (task.user_id !== authData.user.id) {
      return json({ error: "La clave de idempotencia ya está siendo utilizada." }, 409);
    }
    if (
      task.generation_type !== generationType ||
      task.quality_code !== qualityCode ||
      !metadataMatches(generationType, task.request_metadata, requestMetadata)
    ) {
      return json({ error: "La clave ya corresponde a una solicitud diferente." }, 409);
    }

    return json({ task: safeTask(task), reused: false }, 201);
  } catch (error) {
    console.error("[aurum-ai-create] request failed", error instanceof Error ? error.name : "unknown");
    return json({ error: "No se pudo procesar la solicitud de creación de tarea." }, 500);
  }
});
