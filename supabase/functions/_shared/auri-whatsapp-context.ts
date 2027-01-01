/**
 * Contexto comercial de AURI para WhatsApp.
 *
 * El tenant se resuelve previamente desde phone_number_id. Este módulo solo
 * acepta el participante_id obtenido de aurum_whatsapp_numeros en servidor.
 * No recibe identidad de tenant desde el webhook ni desde el remitente.
 */
export type AuriWhatsAppFaq = { pregunta: string; respuesta: string };

export type AuriWhatsAppTenantContext = {
  participanteId: string;
  nombrePublico: string;
  bienvenida: string;
  historia: {
    titulo: string | null;
    contenido: string | null;
    imagenUrl: string | null;
  };
  faq: AuriWhatsAppFaq[];
};

type ConfigRow = {
  nombre_publico?: unknown;
  auri_comercial_activo?: unknown;
  visible?: unknown;
  auri_bienvenida?: unknown;
  auri_respuestas_faq?: unknown;
  historia_titulo?: unknown;
  historia_contenido?: unknown;
  historia_imagen_url?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const clean = value.replace(/\u0000/g, "").trim().slice(0, maxLength);
  return clean || null;
}

function normalizeFaq(value: unknown): AuriWhatsAppFaq[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 20).flatMap((item) => {
    if (!isRecord(item)) return [];
    const pregunta = cleanText(item.pregunta, 300);
    const respuesta = cleanText(item.respuesta, 1200);
    return pregunta && respuesta ? [{ pregunta, respuesta }] : [];
  });
}

/**
 * Consulta solo la configuración comercial pública del participante ya
 * autenticado por la asociación phone_number_id -> participante_id.
 * Devuelve null si el catálogo o AURI no están habilitados.
 */
export async function loadAuriWhatsAppTenantContext(
  supabaseUrl: string,
  serviceRoleKey: string,
  participanteId: string,
  fetcher: typeof fetch = fetch,
): Promise<AuriWhatsAppTenantContext | null> {
  if (!supabaseUrl || !serviceRoleKey || !participanteId) return null;

  const url = new URL("/rest/v1/catalogo_configuracion", supabaseUrl);
  url.searchParams.set(
    "select",
    "nombre_publico,visible,auri_comercial_activo,auri_bienvenida,auri_respuestas_faq,historia_titulo,historia_contenido,historia_imagen_url",
  );
  url.searchParams.set("participante_id", `eq.${participanteId}`);
  url.searchParams.set("visible", "eq.true");
  url.searchParams.set("auri_comercial_activo", "eq.true");
  url.searchParams.set("limit", "1");

  const response = await fetcher(url, {
    headers: {
      apikey: serviceRoleKey,
      authorization: `Bearer ${serviceRoleKey}`,
      accept: "application/json",
    },
  });
  if (!response.ok) throw new Error("No se pudo consultar el contexto comercial de AURI.");

  const rows: unknown = await response.json();
  if (!Array.isArray(rows) || rows.length !== 1 || !isRecord(rows[0])) return null;
  const row = rows[0] as ConfigRow;
  const nombrePublico = cleanText(row.nombre_publico, 120);
  if (!nombrePublico || row.visible !== true || row.auri_comercial_activo !== true) return null;

  return {
    participanteId,
    nombrePublico,
    bienvenida: cleanText(row.auri_bienvenida, 500)
      ?? `¡Hola! Soy AURI, la asesora virtual de ${nombrePublico}. ¿En qué puedo ayudarte?`,
    historia: {
      titulo: cleanText(row.historia_titulo, 100),
      contenido: cleanText(row.historia_contenido, 10_000),
      imagenUrl: cleanText(row.historia_imagen_url, 2_048),
    },
    faq: normalizeFaq(row.auri_respuestas_faq),
  };
}
