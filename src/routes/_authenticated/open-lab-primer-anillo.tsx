import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft } from "lucide-react";
import { OpenLabRingPractice } from "@/components/aula/OpenLabRingPractice";
import { completarOpenLabPrimerAnillo } from "@/lib/aula-formacion.functions";

export const Route = createFileRoute("/_authenticated/open-lab-primer-anillo")({
  head: () => ({ meta: [{ title: "Laboratorio · Diseña tu primer anillo | AURUM LAB" }] }),
  component: OpenLabRingPage,
});

function OpenLabRingPage() {
  const completar = useServerFn(completarOpenLabPrimerAnillo);
  return (
    <main className="min-h-screen bg-[#f7f6f2] px-4 py-6 text-[#1d2b39] sm:px-7">
      <div className="mx-auto max-w-6xl">
        <Link to="/aula-formacion" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[#65788a] hover:text-[#9b742d]">
          <ArrowLeft className="size-4"/> Volver al Aula Virtual
        </Link>
        <header className="mt-5 flex items-center gap-3">
          <img src="/brand/aurum-symbol.svg" alt="AURUM LAB" width="42" height="42" className="size-10 object-contain"/>
          <div><p className="text-sm font-extrabold tracking-wide">AURUM LAB</p><p className="text-[10px] uppercase tracking-[.18em] text-[#9b7a3c]">Aula Virtual · Open Lab</p></div>
        </header>
        <OpenLabRingPractice onComplete={() => completar({ data: {} })}/>
      </div>
    </main>
  );
}
