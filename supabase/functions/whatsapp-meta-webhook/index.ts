import { loadAuriWhatsAppTenantContext } from "../_shared/auri-whatsapp-context.ts";
import {
  extractMetaIncomingMessages,
  resolveMetaWebhookChallenge,
  verifyMetaWebhookSignature,
} from "../_shared/whatsapp-meta.ts";

const MAX_BODY_BYTES = 1_000_000;

function jsonResponse(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function requiredEnv(name: string): string | null {
  const value = Deno.env.get(name)?.trim();
  return value || null;
}

async function findActiveNumber(
  supabaseUrl: string,
  serviceRoleKey: string,
  phoneNumberId: string,
): Promise<{ participante_id: string } | null> {
  const url = new URL("/rest/v1/aurum_whatsapp_numeros", supabaseUrl);
  url.searchParams.set("select", "participante_id");
  url.searchParams.set("phone_number_id", `eq.${phoneNumberId}`);
  url.searchParams.set("activo", "eq.true");
  url.searchParams.set("limit", "1");

  const response = await fetch(url, {
    headers: {
      apikey: serviceRoleKey,
      authorization: `Bearer ${serviceRoleKey}`,
      accept: "application/json",
    },
  });
  if (!response.ok) throw new Error("No se pudo consultar la asociación del número de WhatsApp.");
  const rows: unknown = await response.json();
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const first = rows[0] as Record<string, unknown>;
  return typeof first.participante_id === "string"
    ? { participante_id: first.participante_id }
    : null;
}

async function storeMessage(
  supabaseUrl: string,
  serviceRoleKey: string,
  message: ReturnType<typeof extractMetaIncomingMessages>[number],
  participanteId: string,
): Promise<void> {
  const response = await fetch(new URL("/rest/v1/aurum_whatsapp_mensajes", supabaseUrl), {
    method: "POST",
    headers: {
      apikey: serviceRoleKey,
      authorization: `Bearer ${serviceRoleKey}`,
      "content-type": "application/json",
      prefer: "resolution=ignore-duplicates,return=minimal",
    },
    body: JSON.stringify({
      participante_id: participanteId,
      phone_number_id: message.phoneNumberId,
      message_id: message.messageId,
      remitente: message.from,
      timestamp_meta: message.timestamp
        ? new Date(Number(message.timestamp) * 1000).toISOString()
        : null,
      tipo: message.type,
      contenido_texto: message.text,
    }),
  });
  if (!response.ok) throw new Error("No se pudo guardar un mensaje entrante de WhatsApp.");
}

Deno.serve(async (request: Request): Promise<Response> => {
  const verifyToken = requiredEnv("WHATSAPP_META_VERIFY_TOKEN");
  const appSecret = requiredEnv("WHATSAPP_META_APP_SECRET");
  const supabaseUrl = requiredEnv("SUPABASE_URL");
  const serviceRoleKey = requiredEnv("SUPABASE_SERVICE_ROLE_KEY");

  if (request.method === "GET") {
    if (!verifyToken) return jsonResponse(503, { error: "Webhook no configurado." });
    const url = new URL(request.url);
    const challenge = resolveMetaWebhookChallenge({
      mode: url.searchParams.get("hub.mode"),
      token: url.searchParams.get("hub.verify_token"),
      challenge: url.searchParams.get("hub.challenge"),
    }, verifyToken);
    return challenge === null
      ? new Response("Forbidden", { status: 403 })
      : new Response(challenge, { status: 200, headers: { "content-type": "text/plain; charset=utf-8" } });
  }

  if (request.method !== "POST") {
    return new Response("Method not allowed", {
      status: 405,
      headers: { allow: "GET, POST" },
    });
  }

  if (!appSecret || !supabaseUrl || !serviceRoleKey) {
    return jsonResponse(503, { error: "Webhook no configurado." });
  }

  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
    return jsonResponse(413, { error: "Payload demasiado grande." });
  }

  const validSignature = await verifyMetaWebhookSignature(
    rawBody,
    request.headers.get("x-hub-signature-256"),
    appSecret,
  );
  if (!validSignature) return new Response("Unauthorized", { status: 401 });

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonResponse(400, { error: "JSON inválido." });
  }

  const messages = extractMetaIncomingMessages(payload);
  if (messages.length === 0) return jsonResponse(200, { received: true, stored: 0 });

  try {
    let stored = 0;
    const numberCache = new Map<string, string | null>();

    for (const message of messages) {
      let participantId = numberCache.get(message.phoneNumberId);
      if (participantId === undefined) {
        const association = await findActiveNumber(supabaseUrl, serviceRoleKey, message.phoneNumberId);
        participantId = association?.participante_id ?? null;
        numberCache.set(message.phoneNumberId, participantId);
      }
      // Números desconocidos o aún inactivos se ignoran; no se asigna tenant por remitente.
      if (!participantId) continue;

      // Solo se conserva contenido cuando el catálogo está visible y AURI
      // comercial está activada para el participante asociado al número.
      const context = await loadAuriWhatsAppTenantContext(
        supabaseUrl,
        serviceRoleKey,
        participantId,
      );
      if (!context) continue;

      await storeMessage(supabaseUrl, serviceRoleKey, message, participantId);
      stored += 1;
    }

    return jsonResponse(200, { received: true, stored });
  } catch {
    // 5xx permite que Meta reintente; message_id UNIQUE evita duplicados.
    return jsonResponse(500, { error: "No se pudieron procesar los mensajes." });
  }
});
