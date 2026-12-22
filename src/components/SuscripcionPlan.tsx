import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CreditCard, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSesion } from "@/lib/auth";
import { getPaddleEnvironment } from "@/lib/paddle";
import { abrirPortalSuscripcion, cambiarPlanSuscripcion } from "@/lib/payments.functions";
import { PLANES_DE_PAGO, planDesdeProducto, rangoPlan, suscripcionVigente } from "@/lib/suscripcion-planes";
import { usePaddleCheckout } from "@/hooks/usePaddleCheckout";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";

const fecha = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Lima" }) : "";

export function SuscripcionPlan() {
  const { data: sesion } = useSesion();
  const qc = useQueryClient();
  const userId = sesion?.user.id ?? null;
  const participanteId = sesion?.participante?.id ?? null;
  const [periodo, setPeriodo] = useState<"mensual" | "anual">("mensual");
  const [pagoReciente, setPagoReciente] = useState(false);
  const { openCheckout, loading: abriendoPago } = usePaddleCheckout();

  // Tras volver del pago, la confirmación puede tardar unos segundos en llegar.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("pago") !== "ok") return;
    setPagoReciente(true);
    const fin = window.setTimeout(() => setPagoReciente(false), 45_000);
    return () => window.clearTimeout(fin);
  }, []);

  const suscripcion = useQuery({
    queryKey: ["suscripcion-plan", userId],
    enabled: Boolean(userId),
    refetchInterval: pagoReciente ? 3000 : false,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subscriptions")
        .select("product_id, price_id, status, current_period_end, cancel_at_period_end")
        .eq("user_id", userId!)
        .eq("environment", getPaddleEnvironment())
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const fila = suscripcion.data ?? null;
  const vigente = suscripcionVigente(fila);
  const gestionable = vigente && fila?.status !== "canceled";
  const planSuscrito = vigente ? planDesdeProducto(fila?.product_id) : null;

  useEffect(() => {
    if (pagoReciente && vigente) {
      setPagoReciente(false);
      void qc.invalidateQueries({ queryKey: ["resumen-plan-comercial"] });
    }
  }, [pagoReciente, vigente, qc]);

  const refrescar = () => {
    void qc.invalidateQueries({ queryKey: ["suscripcion-plan"] });
    void qc.invalidateQueries({ queryKey: ["resumen-plan-comercial"] });
  };

  const portalFn = useServerFn(abrirPortalSuscripcion);
  const portal = useMutation({
    mutationFn: () => portalFn({ data: { environment: getPaddleEnvironment() } }),
    onSuccess: (r) => {
      if (r.url) window.open(r.url, "_blank", "noopener");
      else toast.error(r.error ?? "No se pudo abrir el portal de pagos.");
    },
    onError: () => toast.error("No se pudo abrir el portal de pagos."),
  });

  const cambiarFn = useServerFn(cambiarPlanSuscripcion);
  const cambiar = useMutation({
    mutationFn: (priceId: string) => cambiarFn({ data: { priceId, environment: getPaddleEnvironment() } }),
    onSuccess: (r) => {
      if (!r.ok) { toast.error(r.error); return; }
      toast.success(r.tipo === "mejora"
        ? "Plan mejorado. Se cobró la diferencia y el nuevo plan ya está activo."
        : "Cambio registrado. El nuevo plan se aplicará en tu próxima renovación.");
      window.setTimeout(refrescar, 4000);
    },
    onError: () => toast.error("No se pudo cambiar el plan."),
  });

  if (!userId || !participanteId || !sesion?.esAdmin) return null;

  const suscribirse = async (priceId: string) => {
    try {
      await openCheckout({
        priceId,
        customerEmail: sesion.user.email,
        customData: { userId, participanteId },
        successUrl: `${window.location.origin}/inicio?pago=ok`,
      });
    } catch {
      toast.error("No se pudo abrir el pago. Inténtalo nuevamente.");
    }
  };

  const ocupado = abriendoPago || cambiar.isPending;

  return (
    <div className="border-t border-[#e5dfd2] bg-[#fffdf8] px-4 py-4 sm:px-5">
      <PaymentTestModeBanner />
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-medium text-[#25231f]"><CreditCard className="size-4 shrink-0 text-[#946b18]" />Suscripción</div>
          <p className="mt-1 text-xs text-[#66645e]" aria-live="polite">
            {pagoReciente && !vigente ? "Confirmando tu pago…"
              : !fila || !vigente ? "Aún no tienes una suscripción de pago. Precios en dólares (USD)."
              : fila.status === "past_due" ? "No pudimos cobrar tu última renovación. Actualiza tu medio de pago para conservar el plan."
              : fila.status === "canceled" || fila.cancel_at_period_end ? `Suscripción cancelada: conservas tu plan hasta el ${fecha(fila.current_period_end)}.`
              : `Suscripción activa. Se renueva el ${fecha(fila.current_period_end)}.`}
          </p>
        </div>
        {gestionable && (
          <button type="button" onClick={() => portal.mutate()} disabled={portal.isPending}
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#d6b56d] px-4 py-2 text-xs font-bold text-[#6f5216] transition hover:bg-[#f8efd9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b99a50] disabled:opacity-60">
            {portal.isPending && <Loader2 className="size-3.5 animate-spin" />}Administrar suscripción
          </button>
        )}
      </div>

      <div className="mt-4 flex w-fit gap-1 rounded-xl border border-[#e5dfd2] bg-white p-1" role="group" aria-label="Periodo de pago">
        {(["mensual", "anual"] as const).map((op) => (
          <button key={op} type="button" onClick={() => setPeriodo(op)} aria-pressed={periodo === op}
            className={"rounded-lg px-3 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b99a50] " + (periodo === op ? "bg-[#25231f] text-white" : "text-[#66645e] hover:bg-[#f5f2eb]")}>
            {op === "mensual" ? "Mensual" : "Anual · 25 % menos"}
          </button>
        ))}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {PLANES_DE_PAGO.map((plan) => {
          const precio = plan[periodo];
          const esActual = gestionable && fila?.price_id === precio.priceId;
          const esMejora = rangoPlan(plan.planId) >= rangoPlan(planSuscrito);
          return (
            <div key={plan.planId} className={"flex flex-col rounded-xl border bg-white p-3 " + (esActual ? "border-[#b99a50]" : "border-[#e5dfd2]")}>
              <p className="text-sm font-bold text-[#25231f]">{plan.nombre}</p>
              <p className="mt-1 text-lg font-extrabold tabular-nums text-[#25231f]">US$ {precio.usd}<span className="ml-1 text-xs font-medium text-[#66645e]">{periodo === "mensual" ? "al mes" : "al año"}</span></p>
              <button type="button" disabled={ocupado || esActual}
                onClick={() => (gestionable ? cambiar.mutate(precio.priceId) : void suscribirse(precio.priceId))}
                className="mt-3 inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#9a741f] px-3 py-2 text-xs font-bold text-white transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b99a50] disabled:cursor-not-allowed disabled:bg-[#e8e3d9] disabled:text-[#66645e]">
                {ocupado && !esActual && <Loader2 className="size-3.5 animate-spin" />}
                {esActual ? "Tu plan actual" : !gestionable ? "Suscribirme" : esMejora ? "Cambiar a este plan" : "Cambiar en la renovación"}
              </button>
            </div>
          );
        })}
      </div>
      {gestionable && <p className="mt-3 text-xs text-[#66645e]">Las mejoras se aplican al instante cobrando la diferencia. Las reducciones se aplican en tu próxima renovación.</p>}
    </div>
  );
}
