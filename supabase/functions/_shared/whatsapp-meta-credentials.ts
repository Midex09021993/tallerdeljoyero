/**
 * Acceso server-side a credenciales Meta guardadas en Supabase Vault.
 * Nunca registra, devuelve al cliente ni persiste el access token en logs.
 */
export type WhatsAppMetaCredential = {
  participanteId: string;
  phoneNumberId: string;
  wabaId: string;
  accessToken: string;
  tokenExpiresAt: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export async function loadWhatsAppMetaCredential(
  supabaseUrl: string,
  serviceRoleKey: string,
  phoneNumberId: string,
  fetcher: typeof fetch = fetch,
  now = Date.now(),
): Promise<WhatsAppMetaCredential | null> {
  if (!supabaseUrl || !serviceRoleKey || !phoneNumberId) return null;
  if (phoneNumberId.length > 128) return null;

  const response = await fetcher(
    new URL("/rest/v1/rpc/aurum_whatsapp_obtener_credencial", supabaseUrl),
    {
      method: "POST",
      headers: {
        apikey: serviceRoleKey,
        authorization: `Bearer ${serviceRoleKey}`,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({ p_phone_number_id: phoneNumberId }),
    },
  );
  if (response.status === 404 || response.status === 204) return null;
  if (!response.ok) throw new Error("No se pudo recuperar la credencial Meta del número.");

  const payload: unknown = await response.json();
  const row = Array.isArray(payload) ? payload[0] : payload;
  if (!isRecord(row)) return null;

  const participanteId = typeof row.participante_id === "string" ? row.participante_id : "";
  const returnedPhoneId = typeof row.phone_number_id === "string" ? row.phone_number_id : "";
  const wabaId = typeof row.waba_id === "string" ? row.waba_id : "";
  const accessToken = typeof row.access_token === "string" ? row.access_token : "";
  const tokenExpiresAt = typeof row.token_expires_at === "string" ? row.token_expires_at : null;

  // Comprobación de vínculo exacto para impedir confusión entre tenants.
  if (
    !participanteId ||
    returnedPhoneId !== phoneNumberId ||
    !/^\d{5,32}$/.test(wabaId) ||
    accessToken.length < 20 ||
    accessToken.length > 8192
  ) return null;

  if (tokenExpiresAt) {
    const expiresAt = Date.parse(tokenExpiresAt);
    if (!Number.isFinite(expiresAt) || expiresAt <= now + 5 * 60 * 1000) return null;
  }

  return { participanteId, phoneNumberId, wabaId, accessToken, tokenExpiresAt };
}
