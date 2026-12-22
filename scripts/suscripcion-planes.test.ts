import { describe, expect, test } from "bun:test";
import { PLANES_DE_PAGO, decidirPlanTaller, suscripcionVigente } from "../src/lib/suscripcion-planes";

describe("Reglas de suscripción AURUM LAB", () => {
  test("precios: US$9, US$24 y US$49 al mes; anual con 25 % de descuento", () => {
    expect(PLANES_DE_PAGO.map((p) => p.mensual.usd)).toEqual([9, 24, 49]);
    for (const p of PLANES_DE_PAGO) expect(p.anual.usd).toBe(p.mensual.usd * 12 * 0.75);
  });

  test("al pagar, el plan se activa de inmediato", () => {
    expect(decidirPlanTaller({ evento: "creada", estado: "active", planActual: "emprendedor", planSuscripcion: "taller", renovo: false })).toBe("taller");
    // Una compra nueva no rebaja un plan superior ya asignado al taller.
    expect(decidirPlanTaller({ evento: "creada", estado: "active", planActual: "empresarial", planSuscripcion: "taller", renovo: false })).toBeNull();
  });

  test("la mejora aplica al instante", () => {
    expect(decidirPlanTaller({ evento: "actualizada", estado: "active", planActual: "taller", planSuscripcion: "profesional", renovo: false })).toBe("profesional");
  });

  test("la reducción espera a la siguiente renovación", () => {
    const base = { evento: "actualizada", estado: "active", planActual: "profesional", planSuscripcion: "taller" } as const;
    expect(decidirPlanTaller({ ...base, renovo: false })).toBeNull();
    expect(decidirPlanTaller({ ...base, renovo: true })).toBe("taller");
  });

  test("al cancelar conserva el plan hasta el fin del periodo pagado y luego vuelve a Emprendedor", () => {
    // Cancelación programada: el proveedor avisa una actualización; el plan no cambia.
    expect(decidirPlanTaller({ evento: "actualizada", estado: "active", planActual: "taller", planSuscripcion: "taller", renovo: false })).toBeNull();
    // Cancelación efectiva al terminar el periodo.
    expect(decidirPlanTaller({ evento: "cancelada", estado: "canceled", planActual: "taller", planSuscripcion: null, renovo: false })).toBe("emprendedor");
    const ahora = new Date("2026-12-22T00:00:00Z");
    expect(suscripcionVigente({ status: "canceled", current_period_end: "2027-01-10T00:00:00Z" }, ahora)).toBe(true);
    expect(suscripcionVigente({ status: "canceled", current_period_end: "2026-12-01T00:00:00Z" }, ahora)).toBe(false);
  });
});
