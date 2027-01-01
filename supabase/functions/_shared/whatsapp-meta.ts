/**
 * Verificación criptográfica compartida para webhooks de Meta.
 * No registra secretos ni interpreta el contenido del webhook.
 */
function hexToBytes(value: string): Uint8Array | null {
  if (!/^(?:[0-9a-f]{2})+$/i.test(value)) return null;
  const bytes = new Uint8Array(value.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

export async function verifyMetaWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string,
): Promise<boolean> {
  if (!signatureHeader || !appSecret || !/^sha256=[0-9a-f]{64}$/i.test(signatureHeader)) return false;

  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(appSecret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const signature = hexToBytes(signatureHeader.slice("sha256=".length));
    if (!signature) return false;
    // Build an ArrayBuffer-backed view for compatibility with current Deno WebCrypto types.
    const signatureBuffer = new ArrayBuffer(signature.byteLength);
    new Uint8Array(signatureBuffer).set(signature);
    return await crypto.subtle.verify(
      "HMAC",
      key,
      signatureBuffer,
      new TextEncoder().encode(rawBody),
    );
  } catch {
    return false;
  }
}

export type MetaWebhookChallenge = {
  mode: string | null;
  token: string | null;
  challenge: string | null;
};

/**
 * Devuelve el challenge únicamente para una suscripción solicitada con el
 * verify token configurado en servidor. El llamador debe responder 403 si null.
 */
export function resolveMetaWebhookChallenge(
  query: MetaWebhookChallenge,
  expectedVerifyToken: string,
): string | null {
  if (
    query.mode !== "subscribe" ||
    !query.token ||
    !expectedVerifyToken ||
    query.token !== expectedVerifyToken ||
    query.challenge === null
  ) return null;

  return query.challenge;
}

export type MetaIncomingMessage = {
  messageId: string;
  phoneNumberId: string;
  from: string;
  timestamp: string | null;
  type: string;
  text: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Extrae solo mensajes entrantes del webhook Cloud API.
 * Ignora statuses y estructuras desconocidas; no confía en datos de tenant
 * suministrados por el remitente. La asociación se hace por phone_number_id.
 */
export function extractMetaIncomingMessages(payload: unknown): MetaIncomingMessage[] {
  if (!isRecord(payload) || payload.object !== "whatsapp_business_account" || !Array.isArray(payload.entry)) return [];
  const messages: MetaIncomingMessage[] = [];

  for (const entry of payload.entry.slice(0, 50)) {
    if (!isRecord(entry) || !Array.isArray(entry.changes)) continue;
    for (const change of entry.changes.slice(0, 50)) {
      if (!isRecord(change) || change.field !== "messages" || !isRecord(change.value)) continue;
      const value = change.value;
      const metadata = isRecord(value.metadata) ? value.metadata : null;
      const phoneNumberId = metadata && typeof metadata.phone_number_id === "string" ? metadata.phone_number_id.trim() : "";
      if (!phoneNumberId || phoneNumberId.length > 128 || !Array.isArray(value.messages)) continue;

      for (const message of value.messages.slice(0, 100)) {
        if (!isRecord(message) || typeof message.id !== "string" || typeof message.from !== "string") continue;
        const messageId = message.id.trim();
        const from = message.from.trim();
        if (!messageId || messageId.length > 256 || !/^\d{6,20}$/.test(from)) continue;
        const type = typeof message.type === "string" ? message.type.slice(0, 40) : "unknown";
        const textObject = isRecord(message.text) ? message.text : null;
        const text = type === "text" && textObject && typeof textObject.body === "string"
          ? textObject.body.replace(/\u0000/g, "").slice(0, 4096)
          : null;
        messages.push({
          messageId,
          phoneNumberId,
          from,
          timestamp: typeof message.timestamp === "string" && /^\d{1,16}$/.test(message.timestamp) ? message.timestamp : null,
          type,
          text,
        });
      }
    }
  }

  return messages;
}
