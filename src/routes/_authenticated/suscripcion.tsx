import { createFileRoute } from "@tanstack/react-router";
import { Gauge, Sparkles } from "lucide-react";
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
    <AppShell titulo="Plan y consumo" subtitulo="Administra tu suscripción, revisa tus límites y controla el uso de tu espacio AURUM LAB.">
      <div className="mx-auto w-full max-w-6xl space-y-5 pb-8">
        <header className="relative overflow-hidden rounded-2xl border border-[#C5A36B]/30 bg-[linear-gradient(112deg,#FFFEFC_0%,#FFFEFC_68%,#F2EBDD_100%)] p-5 shadow-card sm:p-7">
          <div className="absolute inset-y-0 left-0 w-1 bg-[#C5A36B]" />
          <div className="flex items-start gap-3 pl-2">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-[#d6b56d] bg-[#f8efd9] text-[#946b18]"><Gauge className="size-5" /></span>
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#946b18]"><Sparkles className="size-3.5" /> Mi cuenta AURUM LAB</p>
              <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#25231f] sm:text-3xl">Tu plan, consumo y suscripción</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-[#66645e]">Consulta los recursos disponibles para tu taller, revisa el consumo y gestiona tu modalidad de pago desde un solo lugar.</p>
            </div>
          </div>
        </header>
        <ResumenPlanComercial expandidoInicial />
      </div>
    </AppShell>
  );
}
