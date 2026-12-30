import { detallePrecio } from "@/lib/suscripcion-planes";
import { adminDb, type EntornoPagos } from "@/lib/suscripcion-sync.server";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/paypal";

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`${key} is not configured`);
  return value;
}

export function getPayPalClientKey(): string {
  const clientId = requireEnv("PAYPAL_CLIENT_ID");
  return clientId.slice(0, 24);
}

export function detectarEntornoPayPal(links?: Array<{ href?: string }>): EntornoPagos {
  const href = links?.find((l) => typeof l.href === "string")?.href ?? "";
  return href.includes("sandbox.paypal.com") ? "sandbox" : "live";
}

export async function paypalRequest<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const lovableKey = requireEnv("LOVABLE_API_KEY");
  const paypalKey = requireEnv("PAYPAL_API_KEY");
  const res = await fetch(`${GATEWAY_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": paypalKey,
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(init.headers ?? {}),
    },
  });
  if (res.status === 204) return undefined as T;
  if (!res.ok) {
    const errorBody = await res.text();
    console.error(`[paypal] ${init.method ?? "GET"} ${path} failed [${res.status}]: ${errorBody}`);
    throw new Error(`PayPal ${res.status}: ${errorBody}`);
  }
  return (await res.json()) as T;
}

export type PayPalSubscriptionResource = {
  id: string;
  plan_id: string;
  status: string;
  custom_id?: string;
  start_time?: string;
  billing_info?: {
    next_billing_time?: string;
    last_payment?: { time?: string };
  };
  subscriber?: {
    payer_id?: string;
    email_address?: string;
  };
  links?: Array<{ href?: string; rel?: string; method?: string }>;
};

/** Garantiza que el plan recurrente de PayPal exista para el `priceId` y el `PAYPAL_CLIENT_ID` activo. */
export async function ensurePayPalPlan(priceId: string): Promise<{
  paypalPlanId: string;
  paypalProductId: string;
  environment: EntornoPagos;
}> {
  const detalle = detallePrecio(priceId);
  if (!detalle) throw new Error(`Precio no válido: ${priceId}`);

  const clientKey = getPayPalClientKey();
  const db = await adminDb();
  const { data: cached } = await db
    .from("paypal_billing_plans")
    .select("paypal_plan_id, paypal_product_id, environment")
    .eq("client_key", clientKey)
    .eq("price_id", priceId)
    .maybeSingle();

  if (cached) {
    return {
      paypalPlanId: cached.paypal_plan_id,
      paypalProductId: cached.paypal_product_id,
      environment: cached.environment === "live" ? "live" : "sandbox",
    };
  }

  // Reutiliza el producto PayPal si otro periodo (mensual/anual) del mismo plan ya se creó.
  const { data: sibling } = await db
    .from("paypal_billing_plans")
    .select("paypal_product_id, environment")
    .eq("client_key", clientKey)
    .eq("product_id", detalle.productId)
    .limit(1)
    .maybeSingle();

  let paypalProductId = sibling?.paypal_product_id ?? "";
  let environment: EntornoPagos = sibling?.environment === "live" ? "live" : "sandbox";

  if (!paypalProductId) {
    const prod = await paypalRequest<{ id: string; links?: Array<{ href?: string }> }>("/v1/catalogs/products", {
      method: "POST",
      headers: { "PayPal-Request-Id": `aurum-prod-${detalle.productId}-${clientKey}` },
      body: JSON.stringify({
        name: `AURUM LAB - Plan ${detalle.nombre}`,
        description: `Suscripción AURUM LAB plan ${detalle.nombre} para talleres de joyería`,
        type: "SERVICE",
        category: "SOFTWARE",
      }),
    });
    paypalProductId = prod.id;
    environment = detectarEntornoPayPal(prod.links);
  }

  const plan = await paypalRequest<{ id: string; links?: Array<{ href?: string }> }>("/v1/billing/plans", {
    method: "POST",
    headers: { "PayPal-Request-Id": `aurum-plan-${detalle.priceId}-${clientKey}` },
    body: JSON.stringify({
      product_id: paypalProductId,
      name: `AURUM LAB ${detalle.nombre} (${detalle.periodo === "mensual" ? "Mensual" : "Anual"})`,
      description: `Plan ${detalle.nombre} · cobro ${detalle.periodo} en USD`,
      status: "ACTIVE",
      billing_cycles: [
        {
          frequency: { interval_unit: detalle.periodo === "mensual" ? "MONTH" : "YEAR", interval_count: 1 },
          tenure_type: "REGULAR",
          sequence: 1,
          total_cycles: 0,
          pricing_scheme: { fixed_price: { value: detalle.usd.toFixed(2), currency_code: "USD" } },
        },
      ],
      payment_preferences: {
        auto_bill_outstanding: true,
        setup_fee_failure_action: "CONTINUE",
        payment_failure_threshold: 3,
      },
    }),
  });

  environment = detectarEntornoPayPal(plan.links);

  const { error } = await db.from("paypal_billing_plans").upsert(
    {
      client_key: clientKey,
      price_id: detalle.priceId,
      product_id: detalle.productId,
      paypal_product_id: paypalProductId,
      paypal_plan_id: plan.id,
      environment,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "client_key,price_id" },
  );
  if (error) throw new Error(`No se pudo guardar el plan de PayPal: ${error.message}`);

  return { paypalPlanId: plan.id, paypalProductId, environment };
}

export async function resolverPrecioDesdePayPalPlan(paypalPlanId: string): Promise<{ priceId: string; productId: string } | null> {
  const db = await adminDb();
  const { data } = await db
    .from("paypal_billing_plans")
    .select("price_id, product_id")
    .eq("paypal_plan_id", paypalPlanId)
    .limit(1)
    .maybeSingle();
  return data ? { priceId: data.price_id, productId: data.product_id } : null;
}

export async function getPayPalSubscription(subscriptionId: string): Promise<PayPalSubscriptionResource> {
  return paypalRequest<PayPalSubscriptionResource>(`/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}`);
}

export async function cancelPayPalSubscription(subscriptionId: string, reason: string): Promise<void> {
  await paypalRequest(`/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`, {
    method: "POST",
    headers: { "PayPal-Request-Id": `aurum-cancel-${subscriptionId}` },
    body: JSON.stringify({ reason }),
  });
}

export async function revisePayPalSubscription(subscriptionId: string, paypalPlanId: string, requestId: string): Promise<{ approveUrl: string | null }> {
  const res = await paypalRequest<{ links?: Array<{ href?: string; rel?: string }> }>(
    `/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}/revise`,
    {
      method: "POST",
      headers: { "PayPal-Request-Id": requestId },
      body: JSON.stringify({ plan_id: paypalPlanId }),
    },
  );
  const approveUrl = res.links?.find((l) => l.rel === "approve")?.href ?? null;
  return { approveUrl };
}

export async function verifyPayPalWebhookSignature(request: Request, rawEvent: Record<string, unknown>): Promise<boolean> {
  const auth_algo = request.headers.get("paypal-auth-algo");
  const cert_url = request.headers.get("paypal-cert-url");
  const transmission_id = request.headers.get("paypal-transmission-id");
  const transmission_sig = request.headers.get("paypal-transmission-sig");
  const transmission_time = request.headers.get("paypal-transmission-time");
  if (!auth_algo || !cert_url || !transmission_id || !transmission_sig || !transmission_time) return false;

  // Busca los webhooks registrados en PayPal que apuntan a /api/public/paypal/webhook.
  const list = await paypalRequest<{ webhooks?: Array<{ id: string; url: string }> }>("/v1/notifications/webhooks");
  const matching = (list.webhooks ?? []).filter((w) => w.url.includes("/api/public/paypal/webhook"));
  if (matching.length === 0) return false;

  for (const wh of matching) {
    const verified = await paypalRequest<{ verification_status?: string }>("/v1/notifications/verify-webhook-signature", {
      method: "POST",
      body: JSON.stringify({
        auth_algo,
        cert_url,
        transmission_id,
        transmission_sig,
        transmission_time,
        webhook_id: wh.id,
        webhook_event: rawEvent,
      }),
    });
    if (verified.verification_status === "SUCCESS") return true;
  }
  return false;
}