import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CreditCard, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSesion } from "@/lib/auth";
import { getPaddleEnvironment } from "@/lib/paddle";
import { abrirPortalSuscripcion, cambiarPlanSuscripcion } from "@/lib/payments.functions";
import { cambiarPlanPayPal, cancelarSuscripcionPayPal, obtenerConfigPayPal } from "@/lib/paypal.functions";
import { PLANES_DE_PAGO, planDesdeProducto, rangoPlan, suscripcionVigente } from "@/lib/suscripcion-planes";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";
import { PayPalSubscriptionButton, getPayPalClientId } from "@/components/PayPalSubscriptionButton";

const fecha = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Lima" }) : "";

export function SuscripcionPlan() {
  const { data: sesion } = useSesion();
  const qc = useQueryClient();
  const userId = sesion?.user.id ?? null;
  const participanteId = sesion?.participante?.id ?? null;
  const [periodo, setPeriodo] = useState<"mensual" | "anual">("mensual");
  const [metodo, setMetodo] = useState<"paddle" | "paypal" | "yape">("paypal");
  const [precioPayPal, setPrecioPayPal] = useState<string | null>(null);
  const [pagoReciente, setPagoReciente] = useState(false);
  const envClientId = getPayPalClientId();
  const configPayPalFn = useServerFn(obtenerConfigPayPal);
  const configPayPal = useQuery({
    queryKey: ["paypal-client-config"],
    enabled: !envClientId && Boolean(userId),
    staleTime: 5 * 60_000,
    queryFn: () => configPayPalFn(),
  });
  const paypalClientId = envClientId ?? configPayPal.data?.clientId ?? null;
  const paypalDisponible = Boolean(paypalClientId);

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
        .select("paddle_subscription_id, provider, product_id, price_id, status, current_period_end, cancel_at_period_end")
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
  const esPayPalActivo = gestionable && fila?.provider === "paypal";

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

  const cancelarPayPalFn = useServerFn(cancelarSuscripcionPayPal);
  const cancelarPayPal = useMutation({
    mutationFn: (subscriptionId: string) => cancelarPayPalFn({ data: { subscriptionId } }),
    onSuccess: (r) => {
      if (!r.ok) { toast.error(r.error); return; }
      toast.success("Suscripción de PayPal cancelada. Conservarás tu plan hasta el fin del periodo ya pagado.");
      refrescar();
    },
    onError: () => toast.error("No se pudo cancelar la suscripción de PayPal."),
  });

  const cambiarPayPalFn = useServerFn(cambiarPlanPayPal);
  const cambiarPayPal = useMutation({
    mutationFn: ({ priceId, subscriptionId }: { priceId: string; subscriptionId: string }) =>
      cambiarPayPalFn({ data: { priceId, subscriptionId } }),
    onSuccess: (r) => {
      if (!r.ok) { toast.error(r.error); return; }
      if (r.approveUrl) {
        window.open(r.approveUrl, "_blank", "noopener");
        toast.info("Confirma el cambio de plan en la ventana de PayPal que se abrió.");
      } else {
        toast.success("Cambio de plan enviado a PayPal.");
      }
      window.setTimeout(refrescar, 4000);
    },
    onError: () => toast.error("No se pudo cambiar el plan en PayPal."),
  });

  if (!userId || !participanteId || !sesion?.esAdmin) return null;

  const ocupado = cambiar.isPending || cambiarPayPal.isPending || cancelarPayPal.isPending;
  const planSeleccionadoPayPal = precioPayPal
    ? PLANES_DE_PAGO.find((p) => p.mensual.priceId === precioPayPal || p.anual.priceId === precioPayPal) ?? null
    : null;

  return (
    <section className="overflow-hidden rounded-2xl border border-[#d6b56d] bg-[#fffdf8] px-4 py-4 text-[#25231f] shadow-card sm:px-5" aria-label="Suscripción y pagos">
      <PaymentTestModeBanner />
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-medium text-[#25231f]"><CreditCard className="size-4 shrink-0 text-[#946b18]" />Suscripción</div>
          <p className="mt-1 text-xs text-[#66645e]" aria-live="polite">
            {pagoReciente && !vigente ? "Confirmando tu pago…"
              : !fila || !vigente ? "Aún no tienes una suscripción de pago. Precios en dólares (USD)."
              : fila.status === "past_due" ? "No pudimos cobrar tu última renovación. Actualiza tu medio de pago para conservar el plan."
              : fila.status === "canceled" || fila.cancel_at_period_end ? `Suscripción cancelada: conservas tu plan hasta el ${fecha(fila.current_period_end)}.`
              : `Suscripción activa${esPayPalActivo ? " con PayPal" : ""}. ${fila.current_period_end ? `Se renueva el ${fecha(fila.current_period_end)}.` : "Renovación automática activa."}`}
          </p>
        </div>
        {gestionable && !esPayPalActivo && (
          <button type="button" onClick={() => portal.mutate()} disabled={portal.isPending}
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#d6b56d] px-4 py-2 text-xs font-bold text-[#6f5216] transition hover:bg-[#f8efd9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b99a50] disabled:opacity-60">
            {portal.isPending && <Loader2 className="size-3.5 animate-spin" />}Administrar suscripción
          </button>
        )}
        {esPayPalActivo && fila?.paddle_subscription_id && (
          <button type="button" disabled={cancelarPayPal.isPending}
            onClick={() => {
              if (window.confirm("¿Cancelar tu suscripción recurrente en PayPal? Conservarás tu plan hasta el fin del periodo ya pagado.")) {
                cancelarPayPal.mutate(fila.paddle_subscription_id);
              }
            }}
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#d6b56d] px-4 py-2 text-xs font-bold text-[#6f5216] transition hover:bg-[#f8efd9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b99a50] disabled:opacity-60">
            {cancelarPayPal.isPending && <Loader2 className="size-3.5 animate-spin" />}Cancelar suscripción
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-start gap-x-3 gap-y-3">
        <div className="flex w-fit flex-col gap-2">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[#77736b]">Periodo de pago</p>
          <div className="flex w-fit gap-1 rounded-xl border border-[#e5dfd2] bg-white p-1" role="group" aria-label="Periodo de pago">
            {(["mensual", "anual"] as const).map((op) => (
              <button key={op} type="button" onClick={() => { setPeriodo(op); setPrecioPayPal(null); }} aria-pressed={periodo === op}
                className={"rounded-lg px-3 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b99a50] " + (periodo === op ? "bg-[#25231f] text-white" : "text-[#66645e] hover:bg-[#f5f2eb]")}>
                {op === "mensual" ? "Mensual" : "Anual · 25 % menos"}
              </button>
            ))}
          </div>
        </div>
        {!gestionable && (
          <div className="flex w-full flex-col gap-2 sm:w-auto">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#77736b]">Forma de pago</p>
            <div className="flex w-fit flex-wrap gap-1 rounded-xl border border-[#e5dfd2] bg-white p-1" role="group" aria-label="Forma de pago">
            <button type="button" aria-pressed={metodo === "paypal"} onClick={() => { setMetodo("paypal"); setPrecioPayPal(null); }}
              className={"rounded-lg px-3 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b99a50] " + (metodo === "paypal" ? "bg-[#25231f] text-white" : "text-[#66645e] hover:bg-[#f5f2eb]")}>
              PayPal
            </button>
            <button type="button" aria-pressed={metodo === "yape"} onClick={() => { setMetodo("yape"); setPrecioPayPal(null); }}
              className={"rounded-lg px-3 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b99a50] " + (metodo === "yape" ? "bg-[#25231f] text-white" : "text-[#66645e] hover:bg-[#f5f2eb]")}>
              Yape · Perú
            </button>
            <button type="button" disabled aria-disabled="true" title="Pago con tarjeta temporalmente no disponible"
              className="cursor-not-allowed rounded-lg px-3 py-2 text-xs font-bold text-[#99958c] opacity-60">
              Tarjeta / Paddle · Próximamente
            </button>
            </div>
            <p className="max-w-xl text-xs leading-relaxed text-[#77736b]">
              PayPal: suscripción con cobro automático. Yape: pago manual disponible solo en Perú; debes enviar tu comprobante y esperar la validación de AURUM LAB.
            </p>
          </div>
        )}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {PLANES_DE_PAGO.map((plan) => {
          const precio = plan[periodo];
          const esActual = gestionable && fila?.price_id === precio.priceId;
          const esMejora = rangoPlan(plan.planId) >= rangoPlan(planSuscrito);
          const seleccionadoPayPal = !gestionable && metodo === "paypal" && precioPayPal === precio.priceId;
          return (
            <div key={plan.planId} className={"flex flex-col rounded-xl border bg-white p-3 " + (esActual || seleccionadoPayPal ? "border-[#b99a50]" : "border-[#e5dfd2]")}>
              <p className="text-sm font-bold text-[#25231f]">{plan.nombre}</p>
              <p className="mt-1 text-lg font-extrabold tabular-nums text-[#25231f]">US$ {precio.usd}<span className="ml-1 text-xs font-medium text-[#66645e]">{periodo === "mensual" ? "al mes" : "al año"}</span></p>
              <button type="button" disabled={ocupado || esActual || (!gestionable && metodo === "paypal" && !paypalDisponible)}
                onClick={() => {
                  if (gestionable) {
                    if (esPayPalActivo && fila?.paddle_subscription_id) {
                      cambiarPayPal.mutate({ priceId: precio.priceId, subscriptionId: fila.paddle_subscription_id });
                    } else {
                      cambiar.mutate(precio.priceId);
                    }
                  } else if (metodo === "yape" || (metodo === "paypal" && paypalDisponible)) {
                    setPrecioPayPal(precio.priceId);
                  }
                }}
                className="mt-3 inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#9a741f] px-3 py-2 text-xs font-bold text-white transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b99a50] disabled:cursor-not-allowed disabled:bg-[#e8e3d9] disabled:text-[#66645e]">
                {ocupado && !esActual && <Loader2 className="size-3.5 animate-spin" />}
                {esActual ? "Tu plan actual"
                  : !gestionable ? (metodo === "yape" ? (seleccionadoPayPal ? "Seleccionado · Yape" : "Elegir con Yape") : (paypalDisponible ? (seleccionadoPayPal ? "Seleccionado · PayPal" : "Elegir con PayPal") : "PayPal no disponible"))
                  : esMejora ? "Cambiar a este plan" : "Cambiar en la renovación"}
              </button>
            </div>
          );
        })}
      </div>
      {!gestionable && metodo === "paypal" && precioPayPal && planSeleccionadoPayPal && paypalClientId && (
        <div className="mt-4 max-w-sm rounded-xl border border-[#d6b56d] bg-white p-4">
          <p className="mb-3 text-xs font-semibold text-[#25231f]">
            Plan {planSeleccionadoPayPal.nombre} ({periodo === "mensual" ? `US$ ${planSeleccionadoPayPal.mensual.usd}/mes` : `US$ ${planSeleccionadoPayPal.anual.usd}/año`}) · cobro recurrente con PayPal
          </p>
          <PayPalSubscriptionButton
            clientId={paypalClientId}
            priceId={precioPayPal}
            participanteId={participanteId}
            onActivated={() => {
              setPrecioPayPal(null);
              refrescar();
            }}
          />
        </div>
      )}
      {!gestionable && metodo === "yape" && precioPayPal && planSeleccionadoPayPal && (
        <div className="mt-4 grid gap-4 rounded-xl border border-[#d6b56d] bg-white p-4 sm:grid-cols-[minmax(0,1fr)_220px] sm:items-center">
          <div>
            <p className="text-sm font-bold text-[#25231f]">Pago {periodo === "mensual" ? "mensual" : "anual"} con Yape · Solo Perú</p>
            <p className="mt-1 text-sm text-[#514d45]">Plan {planSeleccionadoPayPal.nombre}: <strong>US$ {planSeleccionadoPayPal[periodo].usd} {periodo === "mensual" ? "al mes" : "al año"}</strong>.</p>
            <p className="mt-2 text-xs leading-relaxed text-[#66645e]">Escanea el QR y realiza el pago. Después, envía el comprobante por WhatsApp. El equipo de AURUM LAB verificará el pago y activará tu plan manualmente. No se realizará ningún cobro automático.</p>
            <a href={`https://wa.me/51945579010?text=${encodeURIComponent(`Hola, realicé el pago ${periodo === "mensual" ? "mensual" : "anual"} de AURUM LAB mediante Yape para el plan ${planSeleccionadoPayPal.nombre} (US$ ${planSeleccionadoPayPal[periodo].usd}). Adjunto mi comprobante para verificación.`)}`} target="_blank" rel="noreferrer"
              className="mt-3 inline-flex min-h-10 items-center justify-center rounded-lg bg-[#168b59] px-4 py-2 text-xs font-bold text-white transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#168b59]">
              Enviar comprobante por WhatsApp
            </a>
            <p className="mt-2 text-[11px] text-[#77736b]">WhatsApp: +51 945 579 010 · Titular Yape: Miguel Ángel Delgado Vergara</p>
          </div>
          <div className="mx-auto w-full max-w-[220px] rounded-xl border border-[#e5dfd2] bg-white p-2">
            <img src="/yape-aurum-lab.svg" alt="Código QR de Yape para pagar la suscripción de AURUM LAB" className="block h-auto w-full" />
            <p className="mt-1 text-center text-[11px] font-semibold text-[#514d45]">Escanea con Yape</p>
          </div>
        </div>
      )}
      {gestionable && <p className="mt-3 text-xs text-[#66645e]">Las mejoras se aplican al instante cobrando la diferencia. Las reducciones se aplican en tu próxima renovación.</p>}
    </section>
  );
}
