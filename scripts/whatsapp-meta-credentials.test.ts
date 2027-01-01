import { describe, expect, test } from "bun:test";
import { loadWhatsAppMetaCredential } from "../supabase/functions/_shared/whatsapp-meta-credentials";

const validCredential = {
  participante_id: "participant-1",
  phone_number_id: "123456789012345",
  waba_id: "123456789012345",
  access_token: "EAAG" + "x".repeat(48),
  token_expires_at: "2030-01-01T00:00:00.000Z",
};

describe("WhatsApp Meta Vault credential resolver", () => {
  test("requests credential only by the Meta phone_number_id through the server RPC", async () => {
    let requestedUrl = "";
    let requestedBody = "";
    let authorization = "";
    const result = await loadWhatsAppMetaCredential(
      "https://project.supabase.co",
      "service-role-secret",
      validCredential.phone_number_id,
      async (input, init) => {
        requestedUrl = String(input);
        requestedBody = String(init?.body);
        authorization = new Headers(init?.headers).get("authorization") ?? "";
        return new Response(JSON.stringify([validCredential]), { status: 200 });
      },
      Date.parse("2029-01-01T00:00:00.000Z"),
    );

    expect(requestedUrl).toBe("https://project.supabase.co/rest/v1/rpc/aurum_whatsapp_obtener_credencial");
    expect(requestedBody).toBe(JSON.stringify({ p_phone_number_id: validCredential.phone_number_id }));
    expect(authorization).toBe("Bearer service-role-secret");
    expect(result?.participanteId).toBe("participant-1");
    expect(result?.accessToken).toBe(validCredential.access_token);
  });

  test("rejects mismatched phone number IDs and malformed credentials", async () => {
    const mismatch = await loadWhatsAppMetaCredential(
      "https://project.supabase.co", "key", validCredential.phone_number_id,
      async () => new Response(JSON.stringify([{ ...validCredential, phone_number_id: "999999999999999" }]), { status: 200 }),
    );
    expect(mismatch).toBeNull();

    const malformed = await loadWhatsAppMetaCredential(
      "https://project.supabase.co", "key", validCredential.phone_number_id,
      async () => new Response(JSON.stringify([{ ...validCredential, waba_id: "not-an-id" }]), { status: 200 }),
    );
    expect(malformed).toBeNull();
  });

  test("rejects expired and near-expiry tokens", async () => {
    const expired = await loadWhatsAppMetaCredential(
      "https://project.supabase.co", "key", validCredential.phone_number_id,
      async () => new Response(JSON.stringify([{ ...validCredential, token_expires_at: "2028-01-01T00:00:00.000Z" }]), { status: 200 }),
      Date.parse("2029-01-01T00:00:00.000Z"),
    );
    expect(expired).toBeNull();
  });

  test("fails closed for missing credentials and database errors", async () => {
    const missing = await loadWhatsAppMetaCredential(
      "https://project.supabase.co", "key", validCredential.phone_number_id,
      async () => new Response("[]", { status: 200 }),
    );
    expect(missing).toBeNull();

    await expect(loadWhatsAppMetaCredential(
      "https://project.supabase.co", "key", validCredential.phone_number_id,
      async () => new Response("unavailable", { status: 503 }),
    )).rejects.toThrow("No se pudo recuperar la credencial Meta del número.");
  });
});
