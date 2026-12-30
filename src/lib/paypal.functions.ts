import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  PRECIOS_VALIDOS,
  codificarCustomIdPayPal,
  decodificarCustomIdPayPal,
  estadoDesdePayPal,
  planDesdePrecio,
  planDesdeProducto,
  rangoPlan,
  suscripcionVigente,
} from "@/lib/suscripcion-planes";

const precioSchema = z.string().refine((v) => PRECIOS_VALIDOS.includes(v), "Precio no válido");
const uuidSchema = z.string().uuid();
const subIdSchema = z.string().min(4).max(120);

/** Devuelve solo el client ID público de PayPal (nunca las claves privadas). */
export const obtenerConfigPayPal = createServerFn({ method: "GET" }).handler(async () => {
  const clientId = process.env["PAYPAL_CLIENT_ID"]?.trim() || null;
  const configurado = Boolean(clientId && process.env["PAYPAL_API_KEY"] && process.env["LOVABLE_API_KEY"]);
  return { clientId: configurado ? clientId : null };
});

export const prepararSuscripcionPayPal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ priceId: precioSchema, participanteId: uuidSchema }).parse(d))
  .handler(async ({ data, context }) => {
    const { usuarioPerteneceATaller } = await import("@/lib/suscripcion-sync.server");
    if (!(await usuarioPerteneceATaller(context.userId, data.participanteId))) {
      throw new Error("No tienes permiso para suscribir este taller.");
    }
    const { ensurePayPalPlan } = await import("@/lib/paypal.server");
    const { paypalPlanId, environment } = await ensurePayPalPlan(data.priceId);
    return {
      paypalPlanId,
      environment,
      customId: codificarCustomIdPayPal(context.userId, data.participanteId, data.priceId),
    };
  });

export const confirmarSuscripcionPayPal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ subscriptionId: subIdSchema, participanteId: uuidSchema }).parse(d))
  .handler(async ({ data, context }) => {
    const { adminDb, sincronizarPlanTaller, usuarioPerteneceATaller } = await import("@/lib/suscripcion-sync.server");
    if (!(await usuarioPerteneceATaller(context.userId, data.participanteId))) {
      return { ok: false as const, error: "No tienes permiso para activar este taller." };
    }
    const { detectarEntornoPayPal, getPayPalSubscription, resolverPrecioDesdePayPalPlan } = await import("@/lib/paypal.server");
    const sub = await getPayPalSubscription(data.subscriptionId);
    const custom = decodificarCustomIdPayPal(sub.custom_id);
    if (custom && (custom.userId !== context.userId || custom.participanteId !== data.participanteId)) {
      return { ok: false as const, error: "Esta suscripción de PayPal no corresponde a tu cuenta." };
    }
    const mapeo = await resolverPrecioDesdePayPalPlan(sub.plan_id);
    if (!mapeo) {
      return { ok: false as const, error: "No pudimos verificar el plan seleccionado en PayPal." };
    }
    const status = estadoDesdePayPal(sub.status);
    const env = detectarEntornoPayPal(sub.links);
    const db = await adminDb();
    const { error } = await db.from("subscriptions").upsert(
      {
        user_id: context.userId,
        provider: "paypal",
        participante_id: data.participanteId,
        paddle_subscription_id: sub.id,
        paddle_customer_id: sub.subscriber?.payer_id ?? sub.subscriber?.email_address ?? "paypal",
        product_id: mapeo.productId,
        price_id: mapeo.priceId,
        status,
        current_period_start: sub.billing_info?.last_payment?.time ?? sub.start_time ?? new Date().toISOString(),
        current_period_end: sub.billing_info?.next_billing_time ?? null,
        cancel_at_period_end: status === "canceled",
        environment: env,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "paddle_subscription_id" },
    );
    if (error) return { ok: false as const, error: `No se pudo guardar la suscripción: ${error.message}` };

    await sincronizarPlanTaller({
      userId: context.userId,
      participanteId: data.participanteId,
      evento: "creada",
      estado: status,
      productId: mapeo.productId,
      renovo: false,
      env,
    });
    return { ok: true as const, status, environment: env };
  });

export const cancelarSuscripcionPayPal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ subscriptionId: subIdSchema }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: fila, error } = await context.supabase
      .from("subscriptions")
      .select("paddle_subscription_id, provider, status, current_period_end")
      .eq("user_id", context.userId)
      .eq("paddle_subscription_id", data.subscriptionId)
      .eq("provider", "paypal")
      .maybeSingle();
    if (error || !fila) return { ok: false as const, error: "No encontramos una suscripción de PayPal activa." };
    if (fila.status === "canceled") return { ok: false as const, error: "Esta suscripción ya está cancelada." };

    const { cancelPayPalSubscription } = await import("@/lib/paypal.server");
    await cancelPayPalSubscription(fila.paddle_subscription_id, "Cancelado por el usuario desde AURUM LAB");

    const { adminDb } = await import("@/lib/suscripcion-sync.server");
    const db = await adminDb();
    // Conserva current_period_end para mantener acceso hasta el fin del periodo ya pagado.
    await db
      .from("subscriptions")
      .update({ status: "canceled", cancel_at_period_end: true, updated_at: new Date().toISOString() })
      .eq("paddle_subscription_id", fila.paddle_subscription_id);

    return { ok: true as const };
  });

export const cambiarPlanPayPal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ priceId: precioSchema, subscriptionId: subIdSchema }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: fila, error } = await context.supabase
      .from("subscriptions")
      .select("paddle_subscription_id, provider, product_id, price_id, status, current_period_end, cancel_at_period_end, participante_id, environment")
      .eq("user_id", context.userId)
      .eq("paddle_subscription_id", data.subscriptionId)
      .eq("provider", "paypal")
      .maybeSingle();
    if (error || !fila || fila.status === "canceled" || !suscripcionVigente(fila)) {
      return { ok: false as const, error: "No tienes una suscripción de PayPal activa para cambiar." };
    }
    if (fila.price_id === data.priceId) return { ok: false as const, error: "Ya tienes este plan." };

    const esReduccion = rangoPlan(planDesdePrecio(data.priceId)) < rangoPlan(planDesdeProducto(fila.product_id));
    const { ensurePayPalPlan, revisePayPalSubscription } = await import("@/lib/paypal.server");
    const { paypalPlanId } = await ensurePayPalPlan(data.priceId);
    const { approveUrl } = await revisePayPalSubscription(
      fila.paddle_subscription_id,
      paypalPlanId,
      `aurum-revise-${fila.paddle_subscription_id}-${data.priceId}-${Date.now()}`,
    );
    return { ok: true as const, approveUrl, tipo: esReduccion ? ("reduccion" as const) : ("mejora" as const) };
  });