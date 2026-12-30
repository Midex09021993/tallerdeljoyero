import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { confirmarSuscripcionPayPal, prepararSuscripcionPayPal } from "@/lib/paypal.functions";

declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    paypal?: any;
  }
}

let sdkPromise: Promise<void> | null = null;

export function getPayPalClientId(): string | null {
  const id = import.meta.env["VITE_LOVABLE_CONNECTOR_PAYPAL_CLIENT_ID"] as string | undefined;
  return id && id.trim().length > 0 ? id.trim() : null;
}

function loadPayPalSdk(clientId: string): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("Solo disponible en navegador"));
  if (window.paypal?.Buttons) return Promise.resolve();
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&vault=true&intent=subscription&currency=USD&locale=es_ES`;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      sdkPromise = null;
      reject(new Error("No se pudo cargar PayPal."));
    };
    document.head.appendChild(script);
  });
  return sdkPromise;
}

export function PayPalSubscriptionButton({
  priceId,
  participanteId,
  onActivated,
}: {
  priceId: string;
  participanteId: string;
  onActivated: () => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prepararFn = useServerFn(prepararSuscripcionPayPal);
  const confirmarFn = useServerFn(confirmarSuscripcionPayPal);
  const [cargando, setCargando] = useState(true);
  const [errorSdk, setErrorSdk] = useState<string | null>(null);

  useEffect(() => {
    const clientId = getPayPalClientId();
    if (!clientId) {
      setErrorSdk("PayPal no está configurado.");
      setCargando(false);
      return;
    }
    let cancelado = false;
    let buttonsInstance: { close?: () => Promise<void> } | null = null;

    setCargando(true);
    setErrorSdk(null);

    void loadPayPalSdk(clientId)
      .then(() => {
        if (cancelado || !containerRef.current || !window.paypal?.Buttons) return;
        containerRef.current.innerHTML = "";
        const buttons = window.paypal.Buttons({
          style: { shape: "rect", color: "gold", layout: "vertical", label: "subscribe", height: 42 },
          createSubscription: async (_data: unknown, actions: { subscription: { create: (opts: Record<string, string>) => Promise<string> } }) => {
            const { paypalPlanId, customId } = await prepararFn({ data: { priceId, participanteId } });
            return actions.subscription.create({ plan_id: paypalPlanId, custom_id: customId });
          },
          onApprove: async (data: { subscriptionID?: string }) => {
            if (!data.subscriptionID) {
              toast.error("No recibimos el identificador de la suscripción de PayPal.");
              return;
            }
            const res = await confirmarFn({ data: { subscriptionId: data.subscriptionID, participanteId } });
            if (!res.ok) {
              toast.error(res.error);
              return;
            }
            toast.success("Suscripción con PayPal activada. Tu plan ya está disponible.");
            onActivated();
          },
          onCancel: () => {
            toast.info("Pago con PayPal cancelado.");
          },
          onError: (err: unknown) => {
            console.error("[paypal] error en botón:", err);
            toast.error("No se pudo completar el pago con PayPal. Inténtalo nuevamente.");
          },
        });
        buttonsInstance = buttons;
        return buttons.render(containerRef.current);
      })
      .catch((e) => {
        if (!cancelado) setErrorSdk(e instanceof Error ? e.message : "No se pudo cargar PayPal.");
      })
      .finally(() => {
        if (!cancelado) setCargando(false);
      });

    return () => {
      cancelado = true;
      if (buttonsInstance?.close) void buttonsInstance.close().catch(() => undefined);
    };
  }, [priceId, participanteId, prepararFn, confirmarFn, onActivated]);

  if (errorSdk) return <p className="text-xs text-red-700">{errorSdk}</p>;

  return (
    <div className="relative min-h-[46px]">
      {cargando && (
        <div className="flex items-center gap-2 py-2 text-xs text-[#66645e]">
          <Loader2 className="size-3.5 animate-spin" />
          Cargando botón de PayPal…
        </div>
      )}
      <div ref={containerRef} />
    </div>
  );
}