import type { PlanComercialId } from "@/lib/planes-comerciales";

/** Planes que se venden por checkout. Los importes deben coincidir con los precios del proveedor de pagos. */
export const PLANES_DE_PAGO = [
  { planId: "taller", productId: "plan_taller", nombre: "Taller", mensual: { priceId: "taller_mensual", usd: 9 }, anual: { priceId: "taller_anual", usd: 81 } },
  { planId: "profesional", productId: "plan_profesional", nombre: "Profesional", mensual: { priceId: "profesional_mensual", usd: 24 }, anual: { priceId: "profesional_anual", usd: 216 } },
  { planId: "empresarial", productId: "plan_empresarial", nombre: "Empresarial", mensual: { priceId: "empresarial_mensual", usd: 49 }, anual: { priceId: "empresarial_anual", usd: 441 } },
] as const satisfies ReadonlyArray<{ planId: PlanComercialId; productId: string; nombre: string; mensual: { priceId: string; usd: number }; anual: { priceId: string; usd: number } }>;

export const PRECIOS_VALIDOS: readonly string[] = PLANES_DE_PAGO.flatMap((p) => [p.mensual.priceId, p.anual.priceId]);

const ORDEN_PLANES: readonly PlanComercialId[] = ["emprendedor", "taller", "profesional", "empresarial"];

export function rangoPlan(id: unknown): number {
  const indice = ORDEN_PLANES.indexOf(id as PlanComercialId);
  return indice < 0 ? 0 : indice;
}

export function planDesdeProducto(productId: unknown): PlanComercialId | null {
  return PLANES_DE_PAGO.find((p) => p.productId === productId)?.planId ?? null;
}

export function planDesdePrecio(priceId: unknown): PlanComercialId | null {
  return PLANES_DE_PAGO.find((p) => p.mensual.priceId === priceId || p.anual.priceId === priceId)?.planId ?? null;
}

export type DetallePrecio = {
  planId: PlanComercialId;
  productId: string;
  priceId: string;
  nombre: string;
  periodo: "mensual" | "anual";
  usd: number;
};

export function detallePrecio(priceId: unknown): DetallePrecio | null {
  for (const p of PLANES_DE_PAGO) {
    if (p.mensual.priceId === priceId) {
      return { planId: p.planId, productId: p.productId, priceId: p.mensual.priceId, nombre: p.nombre, periodo: "mensual", usd: p.mensual.usd };
    }
    if (p.anual.priceId === priceId) {
      return { planId: p.planId, productId: p.productId, priceId: p.anual.priceId, nombre: p.nombre, periodo: "anual", usd: p.anual.usd };
    }
  }
  return null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Empaqueta userId, participanteId y priceId en <= 127 caracteres para `custom_id` de PayPal. */
export function codificarCustomIdPayPal(userId: string, participanteId: string, priceId: string): string {
  return `${userId}|${participanteId}|${priceId}`;
}

export function decodificarCustomIdPayPal(raw: unknown): { userId: string; participanteId: string; priceId: string } | null {
  if (typeof raw !== "string") return null;
  const partes = raw.split("|");
  const [userId, participanteId, priceId] = partes;
  if (partes.length !== 3 || !userId || !participanteId || !priceId) return null;
  if (!UUID_RE.test(userId) || !UUID_RE.test(participanteId) || !PRECIOS_VALIDOS.includes(priceId)) return null;
  return { userId, participanteId, priceId };
}

/** Convierte el estado de suscripción de PayPal al estado interno compartido con Paddle. */
export function estadoDesdePayPal(status: unknown): "active" | "trialing" | "past_due" | "paused" | "canceled" {
  switch (String(status ?? "").toUpperCase()) {
    case "ACTIVE":
      return "active";
    case "APPROVAL_PENDING":
    case "APPROVED":
      return "trialing";
    case "SUSPENDED":
      return "past_due";
    case "CANCELLED":
    case "EXPIRED":
    default:
      return "canceled";
  }
}

const ESTADOS_VIGENTES = ["active", "trialing", "past_due"];

/**
 * Decide el plan que debe quedar en el taller tras un evento de suscripción.
 * Devuelve null cuando el plan del taller no debe cambiar.
 * - Compra: el plan pagado se activa de inmediato.
 * - Mejora: aplica al instante. Reducción: espera a la siguiente renovación.
 * - Cancelación efectiva (fin del periodo pagado): vuelve a Emprendedor.
 */
export function decidirPlanTaller(input: {
  evento: "creada" | "actualizada" | "cancelada";
  estado: string;
  planActual: PlanComercialId;
  planSuscripcion: PlanComercialId | null;
  renovo: boolean;
}): PlanComercialId | null {
  const { evento, estado, planActual, planSuscripcion, renovo } = input;
  let destino: PlanComercialId | null;
  if (evento === "cancelada") {
    destino = "emprendedor";
  } else {
    if (!planSuscripcion || !ESTADOS_VIGENTES.includes(estado)) return null;
    const esReduccion = rangoPlan(planSuscripcion) < rangoPlan(planActual);
    // Una compra nueva nunca rebaja un plan superior ya asignado; una reducción espera a la renovación.
    if (esReduccion && (evento === "creada" || !renovo)) return null;
    destino = planSuscripcion;
  }
  return destino === planActual ? null : destino;
}

/** Una suscripción cancelada conserva acceso hasta el fin del periodo ya pagado. */
export function suscripcionVigente(
  fila: { status: string; current_period_end: string | null } | null | undefined,
  ahora: Date = new Date(),
): boolean {
  if (!fila) return false;
  const fin = fila.current_period_end ? new Date(fila.current_period_end).getTime() : null;
  if (ESTADOS_VIGENTES.includes(fila.status)) return fin === null || fin > ahora.getTime();
  if (fila.status === "canceled") return fin !== null && fin > ahora.getTime();
  return false;
}
