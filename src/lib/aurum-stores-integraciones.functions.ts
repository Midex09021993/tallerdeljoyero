import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const OWNER_UID = "5d80fd40-b059-42e9-ad57-28ac5cf9899e";
const ESTADOS = ["recibida", "en_revision", "pendiente_pago", "en_instalacion", "en_pruebas", "entregada", "rechazada", "cancelada"] as const;
const PAGOS = ["pendiente", "confirmado", "reembolsado", "no_aplica"] as const;

function requireOwner(userId: string) {
  if (userId !== OWNER_UID) throw new Error("No autorizado para administrar integraciones de AURUM STORES.");
}

export const listarIntegracionesAurumStores = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    requireOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: solicitudes, error: solicitudesError }, { data: dominios, error: dominiosError }] = await Promise.all([
      supabaseAdmin.from("catalogo_solicitudes_integracion").select("*").order("created_at", { ascending: false }).limit(200),
      supabaseAdmin.from("catalogo_integraciones_dominios").select("*").order("created_at", { ascending: false }).limit(200),
    ]);
    if (solicitudesError || dominiosError) {
      const error = solicitudesError ?? dominiosError;
      if (error?.code === "42P01" || error?.code === "PGRST205") {
        throw new Error("Falta aplicar la migración SQL de integraciones externas en Supabase.");
      }
      throw new Error("No se pudieron cargar las integraciones de AURUM STORES.");
    }
    const participanteIds = [...new Set((solicitudes ?? []).map((item) => item.participante_id))];
    const { data: participantes, error: participantesError } = participanteIds.length
      ? await supabaseAdmin.from("ecosistema_participantes").select("id,nombre").in("id", participanteIds)
      : { data: [], error: null };
    if (participantesError) throw new Error("No se pudieron resolver los talleres de las solicitudes.");
    const nombres = new Map((participantes ?? []).map((item) => [item.id, item.nombre]));
    return {
      solicitudes: (solicitudes ?? []).map((item) => ({ ...item, participante_nombre: nombres.get(item.participante_id) ?? "Taller sin nombre" })),
      dominios: dominios ?? [],
    };
  });

export const actualizarIntegracionAurumStores = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Solicitud no válida.");
    const value = input as Record<string, unknown>;
    if (Object.keys(value).some((key) => !["id", "estado", "pago_estado", "notas_internas"].includes(key)) ||
      typeof value["id"] !== "string" || !/^[0-9a-f-]{36}$/i.test(value["id"])) throw new Error("Datos de integración no válidos.");
    if (value["estado"] !== undefined && !ESTADOS.includes(value["estado"] as typeof ESTADOS[number])) throw new Error("Estado no permitido.");
    if (value["pago_estado"] !== undefined && !PAGOS.includes(value["pago_estado"] as typeof PAGOS[number])) throw new Error("Estado de pago no permitido.");
    if (value["notas_internas"] !== undefined && (typeof value["notas_internas"] !== "string" || value["notas_internas"].length > 4000)) throw new Error("Las notas no pueden superar 4000 caracteres.");
    const patch: Record<string, string> = {};
    if (value["estado"] !== undefined) patch.estado = value["estado"] as string;
    if (value["pago_estado"] !== undefined) patch.pago_estado = value["pago_estado"] as string;
    if (value["notas_internas"] !== undefined) patch.notas_internas = value["notas_internas"] as string;
    if (!Object.keys(patch).length) throw new Error("No hay cambios para guardar.");
    return { id: value["id"], patch };
  })
  .handler(async ({ context, data }) => {
    requireOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: actual, error: lecturaError } = await supabaseAdmin
      .from("catalogo_solicitudes_integracion")
      .select("pago_estado")
      .eq("id", data.id)
      .maybeSingle();
    if (lecturaError || !actual) throw new Error("No se encontró la solicitud de integración.");
    const pagoFinal = data.patch["pago_estado"] ?? actual.pago_estado;
    const estadoFinal = data.patch["estado"];
    if (["en_instalacion", "en_pruebas", "entregada"].includes(estadoFinal ?? "") && pagoFinal !== "confirmado") {
      throw new Error("Confirma el pago único de US$35 antes de iniciar o entregar la instalación.");
    }
    const { error } = await supabaseAdmin.from("catalogo_solicitudes_integracion")
      .update({ ...data.patch, revisado_por: context.userId })
      .eq("id", data.id);
    if (error) throw new Error("No se pudo guardar la solicitud de integración.");
    return { actualizado: true as const };
  });
