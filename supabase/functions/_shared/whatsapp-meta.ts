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
    return await crypto.subtle.verify(
      "HMAC",
      key,
      signature,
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
