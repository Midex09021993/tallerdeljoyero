import { createFileRoute } from "@tanstack/react-router";
import { verifyWebhook, EventName, type PaddleEnv } from "@/lib/paddle.server";
import { obtenerPlanComercial } from "@/lib/planes-comerciales";
import { decidirPlanTaller, planDesdeProducto } from "@/lib/suscripcion-planes";

// Endpoint público: la seguridad proviene de verificar la firma del proveedor en cada solicitud.

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Aplica al taller el plan que corresponde, solo si el usuario que pagó pertenece a ese taller. */
async function sincronizarPlanTaller(input: {
  userId: unknown;
  participanteId: unknown;
  evento: "creada" | "actualizada" | "cancelada";
  estado: string;
  productId: string | null;
  renovo: boolean;
  env: PaddleEnv;
}) {
  const { userId, participanteId } = input;
  if (typeof userId !== "string" || typeof participanteId !== "string" || !UUID.test(userId) || !UUID.test(participanteId)) {
    console.warn("[pagos] evento sin usuario o taller válido; no se cambia el plan");
    return;
  }
  const db = await admin();
  if (input.env === "sandbox") {
    // Con pagos reales en marcha, un pago de prueba nunca cambia el plan de un taller.
    const { count, error: liveError } = await db.from("subscriptions").select("id", { count: "exact", head: true }).eq("environment", "live");
    if (liveError || (count ?? 0) > 0) {
      console.log("[pagos] evento de prueba: no se cambia el plan porque ya hay pagos reales");
      return;
    }
  }
  const [{ data: cuenta }, { data: perfil }] = await Promise.all([
    db.from("participante_cuentas").select("id").eq("user_id", userId).eq("participante_id", participanteId).eq("estado", "activo").limit(1).maybeSingle(),
    db.from("profiles").select("id").eq("id", userId).eq("participante_id", participanteId).maybeSingle(),
  ]);
  if (!cuenta && !perfil) {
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

function idsLegibles(data: any) {
  const item = data?.items?.[0];
  const priceId: string | undefined = item?.price?.importMeta?.externalId;
  const productId: string | undefined = item?.product?.importMeta?.externalId;
  return priceId && productId ? { priceId, productId } : null;
}

async function handleSubscriptionCreated(data: any, env: PaddleEnv) {
  const userId = data.customData?.userId;
  if (typeof userId !== "string" || !UUID.test(userId)) {
    console.error("[pagos] suscripción sin userId en customData");
    return;
  }
  const ids = idsLegibles(data);
  if (!ids) {
    console.warn("[pagos] suscripción omitida: missing importMeta.externalId");
    return;
  }
  const db = await admin();
  const { error } = await db.from("subscriptions").upsert(
    {
      user_id: userId,
      paddle_subscription_id: data.id,
      paddle_customer_id: data.customerId,
      product_id: ids.productId,
      price_id: ids.priceId,
      status: data.status,
      current_period_start: data.currentBillingPeriod?.startsAt ?? null,
      current_period_end: data.currentBillingPeriod?.endsAt ?? null,
      environment: env,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "paddle_subscription_id" },
  );
  if (error) throw new Error(`No se pudo guardar la suscripción: ${error.message}`);
  await sincronizarPlanTaller({
    userId, participanteId: data.customData?.participanteId, evento: "creada",
    estado: data.status, productId: ids.productId, renovo: false, env,
  });
}

async function handleSubscriptionUpdated(data: any, env: PaddleEnv) {
  const db = await admin();
  const { data: previa } = await db
    .from("subscriptions")
    .select("user_id, current_period_start")
    .eq("paddle_subscription_id", data.id)
    .eq("environment", env)
    .maybeSingle();
  if (!previa) {
    // El aviso de actualización llegó antes que el de creación: se registra como alta.
    await handleSubscriptionCreated(data, env);
    return;
  }
  const ids = idsLegibles(data);
  const inicio: string | null = data.currentBillingPeriod?.startsAt ?? null;
  const { error } = await db
    .from("subscriptions")
    .update({
      status: data.status,
      ...(ids ? { product_id: ids.productId, price_id: ids.priceId } : {}),
      current_period_start: inicio,
      current_period_end: data.currentBillingPeriod?.endsAt ?? null,
      cancel_at_period_end: data.scheduledChange?.action === "cancel",
      updated_at: new Date().toISOString(),
    })
    .eq("paddle_subscription_id", data.id)
    .eq("environment", env);
  if (error) throw new Error(`No se pudo actualizar la suscripción: ${error.message}`);
  const renovo = Boolean(
    inicio && previa.current_period_start && new Date(inicio).getTime() !== new Date(previa.current_period_start).getTime(),
  );
  await sincronizarPlanTaller({
    userId: previa.user_id, participanteId: data.customData?.participanteId, evento: "actualizada",
    estado: data.status, productId: ids?.productId ?? null, renovo, env,
  });
}

async function handleSubscriptionCanceled(data: any, env: PaddleEnv) {
  const db = await admin();
  const { data: fila, error } = await db
    .from("subscriptions")
    .update({ status: "canceled", updated_at: new Date().toISOString() })
    .eq("paddle_subscription_id", data.id)
    .eq("environment", env)
    .select("user_id")
    .maybeSingle();
  if (error) throw new Error(`No se pudo cancelar la suscripción: ${error.message}`);
  if (!fila) return;
  await sincronizarPlanTaller({
    userId: fila.user_id, participanteId: data.customData?.participanteId, evento: "cancelada",
    estado: "canceled", productId: null, renovo: false, env,
  });
}

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url);
        const env: PaddleEnv = url.searchParams.get("env") === "live" ? "live" : "sandbox";
        try {
          const event = await verifyWebhook(request, env);
          switch (event.eventType) {
            case EventName.SubscriptionCreated:
              await handleSubscriptionCreated(event.data, env);
              break;
            case EventName.SubscriptionUpdated:
              await handleSubscriptionUpdated(event.data, env);
              break;
            case EventName.SubscriptionCanceled:
              await handleSubscriptionCanceled(event.data, env);
              break;
            default:
              console.log("[pagos] evento sin acción:", event.eventType);
          }
          return Response.json({ received: true });
        } catch (e) {
          console.error("[pagos] error de webhook:", e instanceof Error ? e.message : e);
          return new Response("Webhook error", { status: 400 });
        }
      },
    },
  },
});
