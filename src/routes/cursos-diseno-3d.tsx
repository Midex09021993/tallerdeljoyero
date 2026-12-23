import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, GraduationCap, Sparkles } from "lucide-react";

export const Route = createFileRoute("/cursos-diseno-3d")({
  head: () => ({
    meta: [
      { title: "Cursos de Diseño 3D y Formación en Joyería | AURUM LAB" },
      { name: "description", content: "Explora los cursos profesionales y experiencias prácticas de formación en diseño CAD 3D para joyería de AURUM LAB." },
      { name: "robots", content: "index, follow, max-image-preview:large" },
    ],
    links: [{ rel: "canonical", href: "https://www.tallerdeljoyero.com/cursos-diseno-3d" }],
  }),
  component: CatalogoCursosPage,
});

function CatalogoCursosPage() {
  return (
    <main className="min-h-screen bg-[#faf9f6] text-[#1d2b39]">
      <header className="border-b border-[#e7e2d8] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-7 lg:px-10">
          <Link to="/" className="flex items-center gap-2.5" aria-label="Ir a AURUM LAB">
            <img src="/brand/aurum-symbol.svg" alt="AURUM LAB" width="42" height="34" className="h-9 w-10 shrink-0 object-contain" />
            <span><span className="block text-sm font-bold tracking-wide">AURUM LAB</span><span className="block text-[9px] uppercase tracking-[.2em] text-[#718096]">Formación profesional</span></span>
          </Link>
          <Link to="/auth" className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#e9c65f] px-4 text-xs font-bold text-[#202b35] shadow-sm transition hover:bg-[#dfb83e]">Registro gratuito <ArrowRight className="size-4" /></Link>
        </div>
      </header>
      <section className="border-b border-[#e6e2d9] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-7 lg:px-10 lg:py-16">
          <p className="text-[10px] font-bold uppercase tracking-[.22em] text-[#a17a2e]">Catálogo de formación AURUM LAB</p>
          <h1 className="mt-3 max-w-3xl font-display text-3xl font-semibold tracking-tight sm:text-4xl">Elige cómo quieres aprender</h1>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-[#64778a]">Encuentra una ruta profesional completa o comienza con una experiencia práctica gratuita. Cada propuesta tiene su propio contenido y modalidad.</p>
          <div className="mt-8 grid gap-5 lg:grid-cols-2">
            <article className="flex h-full flex-col rounded-2xl border border-[#e5d7b5] bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex rounded-full bg-[#fff5d9] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.14em] text-[#8e6926]">Programa profesional</span>
                <span className="text-xs font-semibold text-[#8b6b32]">Matrícula cerrada</span>
              </div>
              <div className="mt-5 flex items-start gap-3">
                <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#fff3cc] text-[#9d772e]"><GraduationCap className="size-6" /></span>
                <div><h2 className="text-lg font-bold leading-snug text-[#26394b]">Diseño CAD 3D para Joyería · Nivel 1</h2><p className="mt-1 text-xs text-[#7a8792]">20 horas · 10 sesiones · clases online en vivo</p></div>
              </div>
              <p className="mt-4 flex-1 text-sm leading-6 text-[#65788a]">Formación progresiva con docente, laboratorios de Rhinoceros, AURI Tutor y proyecto integrador.</p>
              <Link to="/curso-diseno-cad-3d-joyeria" className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#d9c28b] bg-[#fffaf0] px-4 text-sm font-bold text-[#765a24] transition hover:bg-[#fff2cf]">Ver programa completo <ArrowRight className="size-4" /></Link>
            </article>
            <article className="flex h-full flex-col rounded-2xl border border-[#dfe6e9] bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex rounded-full bg-[#edf4f7] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.14em] text-[#496476]">Open Lab</span>
                <span className="text-xs font-semibold text-emerald-700">Acceso gratuito</span>
              </div>
              <div className="mt-5 flex items-start gap-3">
                <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#edf4f7] text-[#496476]"><Sparkles className="size-6" /></span>
                <div><h2 className="text-lg font-bold leading-snug text-[#26394b]">Diseña tu primera joya en 3D</h2><p className="mt-1 text-xs text-[#7a8792]">45 minutos · 3 módulos · nivel principiante</p></div>
              </div>
              <p className="mt-4 flex-1 text-sm leading-6 text-[#65788a]">Microcurso interactivo para conocer las proporciones de un anillo, practicar conceptos CAD y comprobar lo aprendido.</p>
              <Link to="/open-lab-joyeria-3d" className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#e9c65f] px-4 text-sm font-bold text-[#202b35] transition hover:bg-[#dfb83e]">Comenzar Open Lab <ArrowRight className="size-4" /></Link>
            </article>
          </div>
        </div>
      </section>
      <footer className="bg-[#203243] text-white"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-xs text-white/65 sm:px-7 lg:px-10"><span>AURUM LAB · Formación para profesionales de la joyería</span><span>El arte de crear. La inteligencia de gestionar.</span></div></footer>
    </main>
  );
}
