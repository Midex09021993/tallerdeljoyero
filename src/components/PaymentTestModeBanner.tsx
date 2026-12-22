import { getPaddleEnvironment } from "@/lib/paddle";

export function PaymentTestModeBanner() {
  if (getPaddleEnvironment() !== "sandbox") return null;
  return (
    <div className="w-full rounded-lg border border-orange-300 bg-orange-100 px-4 py-2 text-center text-xs text-orange-800">
      Los pagos realizados en la vista previa están en modo de prueba.{" "}
      <a
        href="https://docs.lovable.dev/features/payments#test-and-live-environments"
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium underline"
      >
        Más información
      </a>
    </div>
  );
}
