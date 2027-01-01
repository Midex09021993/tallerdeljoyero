import { describe, expect, test } from "bun:test";
import { loadAuriWhatsAppTenantContext } from "../supabase/functions/_shared/auri-whatsapp-context";

const validRow = {
  nombre_publico: "Joyas Bolívar",
  visible: true,
  auri_comercial_activo: true,
  auri_bienvenida: "Bienvenido a Joyas Bolívar",
  auri_respuestas_faq: [
    { pregunta: "¿Dónde están?", respuesta: "En Trujillo." },
    { pregunta: "Inválida", respuesta: 4 },
  ],
  historia_titulo: "Nuestra historia",
  historia_contenido: "Historia exclusiva de Joyas Bolívar.",
  historia_imagen_url: "https://example.com/historia.webp",
};

describe("AURI WhatsApp tenant context", () => {
  test("loads only the participant-scoped public catalog context", async () => {
    let requestedUrl = "";
    let requestedAuthorization = "";
    const context = await loadAuriWhatsAppTenantContext(
      "https://project.supabase.co",
      "service-role-test",
      "participant-123",
      async (input, init) => {
        requestedUrl = String(input);
        requestedAuthorization = new Headers(init?.headers).get("authorization") ?? "";
        return new Response(JSON.stringify([validRow]), { status: 200 });
      },
    );

    const url = new URL(requestedUrl);
    expect(url.pathname).toBe("/rest/v1/catalogo_configuracion");
    expect(url.searchParams.get("participante_id")).toBe("eq.participant-123");
    expect(url.searchParams.get("visible")).toBe("eq.true");
    expect(url.searchParams.get("auri_comercial_activo")).toBe("eq.true");
    expect(requestedAuthorization).toBe("Bearer service-role-test");
    expect(context).toEqual({
      participanteId: "participant-123",
      nombrePublico: "Joyas Bolívar",
      bienvenida: "Bienvenido a Joyas Bolívar",
      historia: {
        titulo: "Nuestra historia",
        contenido: "Historia exclusiva de Joyas Bolívar.",
        imagenUrl: "https://example.com/historia.webp",
      },
      faq: [{ pregunta: "¿Dónde están?", respuesta: "En Trujillo." }],
    });
  });

  test("returns null when the catalog or AURI is disabled", async () => {
    const context = await loadAuriWhatsAppTenantContext(
      "https://project.supabase.co",
      "service-role-test",
      "participant-123",
      async () => new Response(JSON.stringify([{ ...validRow, auri_comercial_activo: false }]), { status: 200 }),
    );
    expect(context).toBeNull();
  });

  test("returns null when no tenant configuration exists", async () => {
    const context = await loadAuriWhatsAppTenantContext(
      "https://project.supabase.co",
      "service-role-test",
      "participant-123",
      async () => new Response("[]", { status: 200 }),
    );
    expect(context).toBeNull();
  });

  test("fails closed when the database request fails", async () => {
    await expect(loadAuriWhatsAppTenantContext(
      "https://project.supabase.co",
      "service-role-test",
      "participant-123",
      async () => new Response("unavailable", { status: 503 }),
    )).rejects.toThrow("No se pudo consultar el contexto comercial de AURI.");
  });
});
