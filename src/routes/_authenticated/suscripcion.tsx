import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { ResumenPlanComercial } from "@/components/ResumenPlanComercial";

export const Route = createFileRoute("/_authenticated/suscripcion")({
  head: () => ({
    meta: [
      { title: "Plan y consumo — AURUM LAB" },
      { name: "description", content: "Consulta tu plan, consumo, almacenamiento y administra tu suscripción de AURUM LAB." },
    ],
  }),
  component: SuscripcionPage,
});

function SuscripcionPage() {
  return (
    <AppShell titulo="Plan y consumo" ocultarEncabezado>
      <div className="mx-auto w-full max-w-6xl pb-8">
        <ResumenPlanComercial expandidoInicial />
      </div>
    </AppShell>
  );
}
