import { obtenerPlanComercial } from "@/lib/planes-comerciales";
import { decidirPlanTaller, planDesdeProducto } from "@/lib/suscripcion-planes";

export type EntornoPagos = "sandbox" | "live";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function adminDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export async function usuarioPerteneceATaller(userId: string, participanteId: string): Promise<boolean> {
  if (!UUID.test(userId) || !UUID.test(participanteId)) return false;
  const db = await adminDb();
  const [{ data: cuenta }, { data: perfil }] = await Promise.all([
    db.from("participante_cuentas").select("id").eq("user_id", userId).eq("participante_id", participanteId).eq("estado", "activo").limit(1).maybeSingle(),
    db.from("profiles").select("id").eq("id", userId).eq("participante_id", participanteId).maybeSingle(),
  ]);
  return Boolean(cuenta || perfil);
}

/** Aplica al taller el plan que corresponde, solo si el usuario que pagó pertenece a ese taller. */
export async function sincronizarPlanTaller(input: {
  userId: unknown;
  participanteId: unknown;
  evento: "creada" | "actualizada" | "cancelada";
  estado: string;
  productId: string | null;
  renovo: boolean;
  env: EntornoPagos;
}) {
  const { userId, participanteId } = input;
  if (typeof userId !== "string" || typeof participanteId !== "string" || !UUID.test(userId) || !UUID.test(participanteId)) {
    console.warn("[pagos] evento sin usuario o taller válido; no se cambia el plan");
    return;
  }
  const db = await adminDb();
  if (input.env === "sandbox") {
    // Con pagos reales en marcha, un pago de prueba nunca cambia el plan de un taller.
    const { count, error: liveError } = await db.from("subscriptions").select("id", { count: "exact", head: true }).eq("environment", "live");
    if (liveError || (count ?? 0) > 0) {
      console.log("[pagos] evento de prueba: no se cambia el plan porque ya hay pagos reales");
      return;
    }
  }
  if (!(await usuarioPerteneceATaller(userId, participanteId))) {
    console.warn("[pagos] el usuario no pertenece al taller indicado; no se cambia el plan");
    return;
  }
  const { data: participante, error } = await db.from("ecosistema_participantes").select("id, metadata").eq("id", participanteId).maybeSingle();
  if (error || !participante) {
    console.error("[pagos] no se pudo leer el taller", error);
    return;
  }
  const metadata = (participante.metadata && typeof participante.metadata === "object" && !Array.isArray(participante.metadata)
    ? participante.metadata
    : {}) as Record<string, unknown>;
  const planActual = obtenerPlanComercial(metadata["plan_comercial"])?.id ?? "emprendedor";
  const destino = decidirPlanTaller({
    evento: input.evento,
    estado: input.estado,
    planActual,
    planSuscripcion: planDesdeProducto(input.productId),
    renovo: input.renovo,
  });
  if (!destino) return;
  const { error: updateError } = await db
    .from("ecosistema_participantes")
    .update({ metadata: { ...metadata, plan_comercial: destino } as never })
    .eq("id", participanteId);
  if (updateError) throw new Error(`No se pudo actualizar el plan del taller: ${updateError.message}`);
}