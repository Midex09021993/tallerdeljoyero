import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { inscribirOpenLabPrimerAnillo } from "@/lib/aula-formacion.functions";

export const Route = createFileRoute("/_authenticated/open-lab-inscripcion")({
  component: InscripcionOpenLabPage,
});

function InscripcionOpenLabPage() {
  const inscribir = useServerFn(inscribirOpenLabPrimerAnillo);
  const [error, setError] = useState("");
  const [intentado, setIntentado] = useState(false);

  useEffect(() => {
    let vigente = true;
    void inscribir({ data: {} })
      .then(() => {
        if (vigente) window.location.replace("/aula-formacion");
      })
      .catch((cause: unknown) => {
        if (vigente) {
          setError(cause instanceof Error ? cause.message : "No se pudo completar la matrícula.");
          setIntentado(true);
        }
      });
    return () => { vigente = false; };
  }, [inscribir]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f6f2] px-4 py-10 text-[#1d2b39]">
      <section className="w-full max-w-md rounded-2xl border border-[#e8e1d4] bg-white p-7 text-center shadow-sm">
        {error ? (
          <>
            <h1 className="text-xl font-bold">No pudimos completar tu inscripción</h1>
            <p role="alert" className="mt-3 text-sm leading-6 text-[#687783]">{error}</p>
            <Link to="/open-lab-joyeria-3d" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#e9c65f] px-5 text-sm font-bold text-[#202b35]">
              Volver al Open Lab <ArrowRight className="size-4"/>
            </Link>
          </>
        ) : (
          <>
            <LoaderCircle className="mx-auto size-9 animate-spin text-[#b58b35]" aria-hidden="true"/>
            <h1 className="mt-4 text-xl font-bold">Preparando tu aula</h1>
            <p className="mt-2 text-sm leading-6 text-[#687783]">Estamos vinculando tu cuenta al microcurso gratuito. Enseguida entrarás al Aula Virtual.</p>
            {intentado ? <p role="status" className="sr-only">Comprobando matrícula…</p> : null}
          </>
        )}
      </section>
    </main>
  );
}
