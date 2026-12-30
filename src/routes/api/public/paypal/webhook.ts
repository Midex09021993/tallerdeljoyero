import { createFileRoute } from "@tanstack/react-router";
import {
  decodificarCustomIdPayPal,
  estadoDesdePayPal,
} from "@/lib/suscripcion-planes";
import { adminDb, sincronizarPlanTaller } from "@/lib/suscripcion-sync.server";
import {
  detectarEntornoPayPal,
  getPayPalSubscription,
  resolverPrecioDesdePayPalPlan,
  verifyPayPalWebhookSignature,
} from "@/lib/paypal.server";

// Endpoint público: la seguridad proviene de verificar la firma con PayPal en cada solicitud.

async function procesarEventoSuscripcion(subscriptionId: string, tipoEvento: string) {
  const sub = await getPayPalSubscription(subscriptionId);
  const env = detectarEntornoPayPal(sub.links);
  const db = await adminDb();
  const { data: previa } = await db
    .from("subscriptions")
    .select("user_id, participante_id, current_period_start, product_id, price_id")
    .eq("paddle_subscription_id", sub.id)
    .maybeSingle();

  const custom = decodificarCustomIdPayPal(sub.custom_id);
  const userId = previa?.user_id ?? custom?.userId ?? null;
  const participanteId = previa?.participante_id ?? custom?.participanteId ?? null;
  if (!userId) {
    console.warn("[paypal-webhook] suscripción sin usuario identificable:", sub.id);
    return;
  }

  const mapeo = await resolverPrecioDesdePayPalPlan(sub.plan_id);
  const productId = mapeo?.productId ?? previa?.product_id ?? null;
  const priceId = mapeo?.priceId ?? previa?.price_id ?? null;
  if (!productId || !priceId) {
    console.warn("[paypal-webhook] plan de PayPal no reconocido:", sub.plan_id);
    return;
  }

  const status = estadoDesdePayPal(sub.status);
  const inicio = sub.billing_info?.last_payment?.time ?? sub.start_time ?? null;
  const fin = sub.billing_info?.next_billing_time ?? null;
  const renovo = Boolean(
    inicio && previa?.current_period_start && new Date(inicio).getTime() !== new Date(previa.current_period_start).getTime(),
  );

  const { error } = await db.from("subscriptions").upsert(
    {
      user_id: userId,
      provider: "paypal",
      participante_id: participanteId,
      paddle_subscription_id: sub.id,
      paddle_customer_id: sub.subscriber?.payer_id ?? sub.subscriber?.email_address ?? "paypal",
      product_id: productId,
      price_id: priceId,
      status,
      current_period_start: inicio,
      current_period_end: fin,
      cancel_at_period_end: status === "canceled",
      environment: env,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "paddle_subscription_id" },
  );
  if (error) throw new Error(`No se pudo actualizar suscripción PayPal: ${error.message}`);

  const finPasado = fin ? new Date(fin).getTime() <= Date.now() : true;
  if (tipoEvento === "BILLING.SUBSCRIPTION.EXPIRED" || (status === "canceled" && finPasado)) {
    await sincronizarPlanTaller({
      userId,
      participanteId,
      evento: "cancelada",
      estado: "canceled",
      productId: null,
      renovo: false,
      env,
    });
    return;
  }

  await sincronizarPlanTaller({
    userId,
    participanteId,
    evento: previa ? "actualizada" : "creada",
    estado: status,
    productId,
    renovo: renovo || tipoEvento === "PAYMENT.SALE.COMPLETED",
    env,
  });
}

export const Route = createFileRoute("/api/public/paypal/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let event: Record<string, unknown>;
        try {
          event = (await request.json()) as Record<string, unknown>;
        } catch {
          return new Response("Invalid JSON", { status: 400 });
        }
        try {
          const verified = await verifyPayPalWebhookSignature(request, event);
          if (!verified) return new Response("Invalid signature", { status: 400 });

          const eventType = String(event["event_type"] ?? "");
          const resource = (event["resource"] ?? {}) as Record<string, unknown>;
          const subscriptionId =
            eventType === "PAYMENT.SALE.COMPLETED"
              ? (typeof resource["billing_agreement_id"] === "string" ? resource["billing_agreement_id"] : null)
              : (typeof resource["id"] === "string" ? resource["id"] : null);

          if (
            subscriptionId &&
            [
              "BILLING.SUBSCRIPTION.ACTIVATED",
              "BILLING.SUBSCRIPTION.UPDATED",
              "BILLING.SUBSCRIPTION.CANCELLED",
              "BILLING.SUBSCRIPTION.SUSPENDED",
              "BILLING.SUBSCRIPTION.EXPIRED",
              "BILLING.SUBSCRIPTION.PAYMENT.FAILED",
              "PAYMENT.SALE.COMPLETED",
            ].includes(eventType)
          ) {
            await procesarEventoSuscripcion(subscriptionId, eventType);
          } else {
            console.log("[paypal-webhook] evento sin acción:", eventType);
          }
          return Response.json({ received: true });
        } catch (e) {
          console.error("[paypal-webhook] error:", e instanceof Error ? e.message : e);
          return new Response("Webhook error", { status: 400 });
        }
      },
    },
  },
});