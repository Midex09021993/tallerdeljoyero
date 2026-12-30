import { createFileRoute } from "@tanstack/react-router";
import { verifyWebhook, EventName, type PaddleEnv } from "@/lib/paddle.server";
import { adminDb, sincronizarPlanTaller } from "@/lib/suscripcion-sync.server";

// Endpoint público: la seguridad proviene de verificar la firma del proveedor en cada solicitud.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  const db = await adminDb();
  const participanteId = typeof data.customData?.participanteId === "string" && UUID.test(data.customData.participanteId)
    ? data.customData.participanteId
    : null;
  const { error } = await db.from("subscriptions").upsert(
    {
      user_id: userId,
      provider: "paddle",
      participante_id: participanteId,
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
  const db = await adminDb();
  const { data: previa } = await db
    .from("subscriptions")
    .select("user_id, participante_id, current_period_start")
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
    userId: previa.user_id, participanteId: data.customData?.participanteId ?? previa.participante_id, evento: "actualizada",
    estado: data.status, productId: ids?.productId ?? null, renovo, env,
  });
}

async function handleSubscriptionCanceled(data: any, env: PaddleEnv) {
  const db = await adminDb();
  const { data: fila, error } = await db
    .from("subscriptions")
    .update({ status: "canceled", updated_at: new Date().toISOString() })
    .eq("paddle_subscription_id", data.id)
    .eq("environment", env)
    .select("user_id, participante_id")
    .maybeSingle();
  if (error) throw new Error(`No se pudo cancelar la suscripción: ${error.message}`);
  if (!fila) return;
  await sincronizarPlanTaller({
    userId: fila.user_id, participanteId: data.customData?.participanteId ?? fila.participante_id, evento: "cancelada",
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
