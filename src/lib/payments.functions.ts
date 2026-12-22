import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getPaddleClient, resolverPrecioPaddle } from "@/lib/paddle.server";
import { PRECIOS_VALIDOS, planDesdePrecio, planDesdeProducto, rangoPlan, suscripcionVigente } from "@/lib/suscripcion-planes";

const entorno = z.enum(["sandbox", "live"]);
const precio = z.string().refine((v) => PRECIOS_VALIDOS.includes(v), "Precio no válido");

export const resolvePaddlePrice = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ priceId: precio, environment: entorno }).parse(d))
  .handler(async ({ data }) => resolverPrecioPaddle(data.environment, data.priceId));

export const abrirPortalSuscripcion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ environment: entorno }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: fila, error } = await context.supabase
      .from("subscriptions")
      .select("paddle_subscription_id, paddle_customer_id")
      .eq("user_id", context.userId)
      .eq("environment", data.environment)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !fila) return { url: null, error: "No encontramos una suscripción para administrar." };
    try {
      const paddle = getPaddleClient(data.environment);
      const sesion = await paddle.customerPortalSessions.create(fila.paddle_customer_id, [fila.paddle_subscription_id]);
      return { url: sesion.urls.general.overview, error: null };
    } catch (e) {
      console.error("[pagos] portal", e);
      return { url: null, error: "No se pudo abrir el portal de pagos. Inténtalo nuevamente." };
    }
  });

export const cambiarPlanSuscripcion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ priceId: precio, environment: entorno }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: fila, error } = await context.supabase
      .from("subscriptions")
      .select("paddle_subscription_id, product_id, price_id, status, current_period_end, cancel_at_period_end")
      .eq("user_id", context.userId)
      .eq("environment", data.environment)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !fila || fila.status === "canceled" || !suscripcionVigente(fila)) {
      return { ok: false as const, error: "No tienes una suscripción activa para cambiar." };
    }
    if (fila.cancel_at_period_end) {
      return { ok: false as const, error: "Tu suscripción está programada para cancelarse. Reactívala desde «Administrar suscripción» antes de cambiar de plan." };
    }
    if (fila.price_id === data.priceId) return { ok: false as const, error: "Ya tienes este plan." };
    const esReduccion = rangoPlan(planDesdePrecio(data.priceId)) < rangoPlan(planDesdeProducto(fila.product_id));
    try {
      const paddlePriceId = await resolverPrecioPaddle(data.environment, data.priceId);
      const paddle = getPaddleClient(data.environment);
      await paddle.subscriptions.update(fila.paddle_subscription_id, {
        items: [{ priceId: paddlePriceId, quantity: 1 }],
        // Mejora: se cobra la diferencia ahora. Reducción: el nuevo precio rige desde la siguiente renovación.
        prorationBillingMode: esReduccion ? "full_next_billing_period" : "prorated_immediately",
      });
      return { ok: true as const, tipo: esReduccion ? ("reduccion" as const) : ("mejora" as const) };
    } catch (e) {
      console.error("[pagos] cambio de plan", e);
      return { ok: false as const, error: "No se pudo cambiar el plan. Inténtalo nuevamente." };
    }
  });
