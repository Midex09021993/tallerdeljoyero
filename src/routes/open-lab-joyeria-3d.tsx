import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight, Bookmark, Check, ChevronDown, Clock3, GraduationCap,
  Laptop, Share2, Sparkles, Users,
} from "lucide-react";

export const Route = createFileRoute("/open-lab-joyeria-3d")({
  head: () => ({
    meta: [
      { title: "Diseña tu primera joya en 3D | Taller del Joyero" },
      { name: "description", content: "Microcurso gratuito de iniciación al diseño CAD para joyería. Aprende los fundamentos para crear y presentar tu primera pieza digital." },
      { name: "robots", content: "index, follow, max-image-preview:large" },
      { property: "og:title", content: "Diseña tu primera joya en 3D | Taller del Joyero" },
      { property: "og:description", content: "Una experiencia gratuita para descubrir el diseño digital aplicado a la joyería." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.tallerdeljoyero.com/open-lab-joyeria-3d" },
    ],
    links: [{ rel: "canonical", href: "https://www.tallerdeljoyero.com/open-lab-joyeria-3d" }],
  }),
  component: OpenLabJoyeriaPage,
});

const curso = {
  "@context": "https://schema.org",
  "@type": "Course",
  name: "Diseña tu primera joya en 3D",
  description: "Microcurso introductorio gratuito sobre fundamentos de diseño CAD aplicados a joyería.",
  inLanguage: "es-PE",
  educationalLevel: "Principiante",
  timeRequired: "PT45M",
  provider: { "@type": "Organization", name: "Taller del Joyero", url: "https://www.tallerdeljoyero.com/" },
};

const modulos = [
  {
    title: "01 · Del dibujo a la joya digital",
    duration: "10 min",
    topics: ["Qué es el diseño CAD aplicado a joyería.", "Cómo se transforma una idea en geometría tridimensional.", "Medidas y proporciones básicas de una pieza."],
  },
  {
    title: "02 · Construye la forma de un anillo",
    duration: "20 min",
    topics: ["Reconoce las partes principales de un anillo.", "Comprende el aro, el perfil y el volumen.", "Identifica qué revisar antes de fabricar un modelo."],
  },
  {
    title: "03 · Presenta tu diseño",
    duration: "15 min",
    topics: ["Diferencia geometría, material e iluminación.", "Descubre cómo se presenta una pieza con un render.", "Conoce los siguientes pasos hacia la fabricación digital."],
  },
];

function RingPractice() {
  const [diameter, setDiameter] = useState(18);
  const [width, setWidth] = useState(4);
  const [thickness, setThickness] = useState(1.6);
  const [completed, setCompleted] = useState<string[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const questions = [
    { q: "¿Qué medida describe la abertura interior del anillo?", options: ["Ancho del aro", "Diámetro interior", "Espesor"], correct: 1, why: "El diámetro interior describe la abertura del anillo." },
    { q: "¿Qué dimensión va de un borde lateral del aro al otro?", options: ["Ancho del aro", "Diámetro interior", "Altura de la piedra"], correct: 0, why: "El ancho se mide de un borde lateral al otro." },
    { q: "¿El simulador confirma que un sólido CAD está cerrado?", options: ["Sí, siempre", "Solo si se ve dorado", "No; hay que validar el modelo en Rhino"], correct: 2, why: "La vista didáctica no inspecciona archivos ni topología CAD real." },
  ];
  const score = questions.filter((q, i) => answers[i] === q.correct).length;
  const mark = (id: string) => setCompleted(items => items.includes(id) ? items.filter(item => item !== id) : [...items, id]);
  return (
    <section className="mt-8 overflow-hidden rounded-xl border border-[#e5e1d9] bg-white">
      <div className="border-b border-[#eee9df] bg-[#fffaf0] px-5 py-4">
        <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#9b742d]">Práctica interactiva · FADILAB</p>
        <h2 className="mt-1 text-lg font-bold">Configura las proporciones de un anillo</h2>
        <p className="mt-1 text-sm text-[#68727b]">Modifica las medidas y observa cómo cambia la ficha dimensional. Es una simulación conceptual, no un modelador CAD.</p>
      </div>
      <div className="grid gap-5 p-5 lg:grid-cols-[.9fr_1.1fr]">
        <div className="space-y-5">
          {[
            { id: "diameter", label: "Diámetro interior", value: diameter, min: 14, max: 22, step: .5, unit: "mm", set: setDiameter },
            { id: "width", label: "Ancho del aro", value: width, min: 2, max: 9, step: .5, unit: "mm", set: setWidth },
            { id: "thickness", label: "Espesor de sección", value: thickness, min: 1, max: 3, step: .1, unit: "mm", set: setThickness },
          ].map(item => (
            <label key={item.id} className="block">
              <span className="flex items-center justify-between gap-3 text-sm font-semibold text-[#46515b]"><span>{item.label}</span><span className="rounded-md bg-[#f7f3e9] px-2 py-1 tabular-nums text-[#906a27]">{item.value.toFixed(1)} {item.unit}</span></span>
              <input aria-label={item.label} type="range" min={item.min} max={item.max} step={item.step} value={item.value} onChange={event => item.set(Number(event.target.value))} className="mt-3 w-full accent-amber-600" />
              <span className="mt-1 flex justify-between text-[10px] text-[#92999f]"><span>{item.min} mm</span><span>{item.max} mm</span></span>
            </label>
          ))}
          <button type="button" onClick={() => { setDiameter(18); setWidth(4); setThickness(1.6); }} className="rounded-lg border border-[#e3ded4] px-3 py-2 text-xs font-semibold text-[#66717a] hover:bg-[#faf8f3]">Restablecer medidas</button>
        </div>
        <div className="rounded-xl border border-[#e9e3d8] bg-[#fbfaf7] p-4">
          <div className="flex min-h-[190px] items-center justify-center">
            <svg viewBox="0 0 340 220" className="w-full max-w-[380px]" role="img" aria-label={`Esquema conceptual de anillo: diámetro interior ${diameter} milímetros, ancho ${width} milímetros`}>
              <defs><linearGradient id="practiceGold" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f8e7a6"/><stop offset=".45" stopColor="#bd8a32"/><stop offset="1" stopColor="#f4d77e"/></linearGradient></defs>
              <ellipse cx="170" cy="112" rx={Math.max(48, 78 + (diameter - 18) * 5)} ry={Math.max(26, 46 + (diameter - 18) * 3)} fill="none" stroke="url(#practiceGold)" strokeWidth={Math.max(9, width * 2.5)} />
              <ellipse cx="170" cy="112" rx={Math.max(42, 78 + (diameter - 18) * 5)} ry={Math.max(20, 46 + (diameter - 18) * 3)} fill="none" stroke="#fff2c4" strokeWidth="1.5" opacity=".8" />
              <path d="M170 34 V190 M90 112 H250" stroke="#9ba6ae" strokeDasharray="4 4" opacity=".5"/>
              <text x="170" y="207" textAnchor="middle" fill="#77818a" fontSize="10">Vista esquemática · no a escala de fabricación</text>
            </svg>
          </div>
          <div className="grid grid-cols-3 gap-2 border-t border-[#e9e3d8] pt-3 text-center">
            <div><p className="text-[10px] text-[#858d94]">Interior</p><p className="mt-1 text-sm font-bold tabular-nums">{diameter.toFixed(1)} mm</p></div>
            <div><p className="text-[10px] text-[#858d94]">Ancho</p><p className="mt-1 text-sm font-bold tabular-nums">{width.toFixed(1)} mm</p></div>
            <div><p className="text-[10px] text-[#858d94]">Espesor</p><p className="mt-1 text-sm font-bold tabular-nums">{thickness.toFixed(1)} mm</p></div>
          </div>
        </div>
      </div>
      <div className="border-t border-[#eee9df] p-5">
        <h3 className="font-bold">Comprueba lo aprendido</h3>
        <p className="mt-1 text-xs text-[#7d858c]">Responde las tres preguntas. Puedes cambiar tus respuestas antes de terminar.</p>
        <div className="mt-4 space-y-4">
          {questions.map((q, index) => (
            <fieldset key={q.q} className="rounded-lg border border-[#ece7de] p-3">
              <legend className="px-1 text-sm font-semibold text-[#46515b]">{index + 1}. {q.q}</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {q.options.map((option, optionIndex) => <button key={option} type="button" aria-pressed={answers[index] === optionIndex} onClick={() => setAnswers(current => ({ ...current, [index]: optionIndex }))} className={`rounded-lg border px-3 py-2 text-left text-xs transition ${answers[index] === optionIndex ? "border-[#bd8a32] bg-[#fff6df] font-semibold text-[#76551e]" : "border-[#e9e5dd] text-[#68727b] hover:bg-[#faf8f3]"}`}>{option}</button>)}
              </div>
              {answers[index] !== undefined && <p className={`mt-2 text-xs leading-5 ${answers[index] === q.correct ? "text-emerald-700" : "text-[#9a6724]"}`}>{answers[index] === q.correct ? "Correcto. " : "Revisa esta idea. "}{q.why}</p>}
            </fieldset>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#f8f6f1] p-3">
          <p className="text-sm font-semibold tabular-nums text-[#4d5962]">{Object.keys(answers).length}/3 respondidas · {score}/3 correctas</p>
          <button type="button" disabled={Object.keys(answers).length !== 3} onClick={() => setAnswers({})} className="rounded-lg border border-[#e1d9ca] px-3 py-2 text-xs font-semibold text-[#76551e] disabled:opacity-40">Repetir evaluación</button>
        </div>
      </div>
      <div className="border-t border-[#eee9df] p-5">
        <h3 className="font-bold">Tu avance en esta práctica</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {([{ id: "dimensions", label: "Ajusté las medidas" }, { id: "concepts", label: "Revisé los conceptos" }, { id: "quiz", label: "Completé las preguntas" }] as const).map(({ id, label }) => <button key={id} type="button" onClick={() => mark(id)} aria-pressed={completed.includes(id)} className={`flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-semibold ${completed.includes(id) ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-[#e8e3d9] text-[#69737c]"}`}><Check className="size-4"/>{label}</button>)}
        </div>
        <p className="mt-3 text-xs text-[#838b92]">{completed.length}/3 hitos marcados. El avance se conserva mientras esta página permanezca abierta.</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eee9df] bg-[#fbfaf7] px-5 py-4">
        <span className="text-xs text-[#79828a]">Ficha de apoyo para practicar en Rhino</span>
        <a href="/recursos/open-lab-ficha-anillo.md" download className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#e9c65f] px-4 text-xs font-bold text-[#202b35] hover:bg-[#dfb83e]"><ArrowRight className="size-4"/> Descargar ficha técnica</a>
      </div>
    </section>
  );
}

function OpenLabJoyeriaPage() {
  const [tab, setTab] = useState<"info" | "reviews">("info");
  const [openModule, setOpenModule] = useState<number | null>(0);
  const [saved, setSaved] = useState(false);
  const [shareMessage, setShareMessage] = useState("");

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: "Diseña tu primera joya en 3D", url: window.location.href });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        setShareMessage("Enlace copiado.");
      }
    } catch (error) {
      if (error instanceof Error && error.name !== "AbortError") setShareMessage("No se pudo compartir. Copia el enlace desde tu navegador.");
    }
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(curso) }} />
      <main className="min-h-screen bg-[#faf9f6] text-[#202b35]">
        <header className="border-b border-[#e9e5dc] bg-white">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
            <a href="/" className="flex items-center gap-3" aria-label="Taller del Joyero, inicio">
              <span className="grid size-10 place-items-center rounded-xl bg-[#f8edcf] text-[#987128]"><GraduationCap className="size-5" /></span>
              <span><span className="block text-sm font-bold tracking-wide">TALLER DEL JOYERO</span><span className="block text-[10px] uppercase tracking-[.2em] text-[#9b7a3c]">Open Lab · FADILAB</span></span>
            </a>
            <a href="/?interes=curso#solicitar-demostracion" className="hidden rounded-xl bg-[#e9c65f] px-4 py-2.5 text-sm font-bold text-[#202b35] transition hover:bg-[#dfb83e] sm:inline-flex">Solicitar información</a>
          </div>
        </header>

        <div className="mx-auto max-w-7xl px-4 pb-16 pt-7 sm:px-8 sm:pt-9">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-flex rounded-full border border-[#ead7a5] bg-[#fff8e6] px-3 py-1 text-[10px] font-bold uppercase tracking-[.16em] text-[#987128]">Microcurso gratuito</span>
              <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">Diseña tu primera joya en 3D</h1>
              <p className="mt-2 text-sm text-[#7a838b]">Categoría: <span className="font-medium text-[#46515b]">Diseño CAD y fabricación digital para joyería</span></p>
            </div>
            <div className="flex items-center gap-2 text-sm text-[#7a838b]">
              <button type="button" onClick={() => setSaved(v => !v)} className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2 hover:bg-white" aria-pressed={saved}><Bookmark className={`size-4 ${saved ? "fill-[#e9c65f] text-[#a47b2c]" : ""}`} /> <span className="hidden sm:inline">{saved ? "Guardado" : "Lista de deseos"}</span></button>
              <button type="button" onClick={() => void share()} className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2 hover:bg-white"><Share2 className="size-4" /> Compartir</button>
            </div>
          </div>

          <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_334px]">
            <div className="min-w-0">
              <section className="relative flex aspect-[16/9] min-h-[250px] items-center justify-center overflow-hidden rounded-xl border border-[#e8e1d3] bg-[radial-gradient(ellipse_at_50%_42%,#fff8e5_0%,#f2ead8_48%,#e7e5df_100%)]">
                <div className="absolute left-[12%] top-[14%] size-32 rounded-full bg-white/50 blur-3xl" />
                <div className="absolute bottom-[8%] right-[12%] size-40 rounded-full bg-[#d5b56e]/25 blur-3xl" />
                <svg viewBox="0 0 760 430" role="img" aria-label="Ilustración de un anillo dorado con piedra central" className="relative h-full w-full max-h-[430px] drop-shadow-[0_24px_25px_rgba(77,58,24,.18)]">
                  <defs>
                    <linearGradient id="goldBand" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff0a8"/><stop offset=".25" stopColor="#b78227"/><stop offset=".48" stopColor="#f8dc79"/><stop offset=".72" stopColor="#98651d"/><stop offset="1" stopColor="#f5d879"/></linearGradient>
                    <linearGradient id="stone" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff"/><stop offset=".45" stopColor="#d9e6ed"/><stop offset="1" stopColor="#8ba6b5"/></linearGradient>
                  </defs>
                  <ellipse cx="380" cy="320" rx="210" ry="34" fill="#8c7447" opacity=".13"/>
                  <ellipse cx="380" cy="260" rx="185" ry="95" fill="none" stroke="url(#goldBand)" strokeWidth="35" transform="rotate(-13 380 260)"/>
                  <ellipse cx="380" cy="251" rx="170" ry="81" fill="none" stroke="#fff0ad" strokeWidth="3" opacity=".8" transform="rotate(-13 380 251)"/>
                  <path d="M345 150 L380 91 L415 150 L402 195 L358 195 Z" fill="url(#goldBand)" stroke="#9e742d" strokeWidth="4"/>
                  <path d="M380 76 L416 118 L380 160 L344 118 Z" fill="url(#stone)" stroke="#fff" strokeWidth="5"/>
                  <path d="M380 76 L380 160 M344 118 L416 118 M380 76 L360 118 L380 160 L400 118 Z" fill="none" stroke="#fff" strokeWidth="2" opacity=".9"/>
                  <path d="M344 150 L380 91 L416 150" fill="none" stroke="#f8e4a0" strokeWidth="7" strokeLinecap="round"/>
                  <circle cx="380" cy="118" r="5" fill="#fff"/>
                </svg>
                <span className="absolute bottom-4 left-4 rounded-full border border-white/70 bg-white/80 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.18em] text-[#876629] backdrop-blur">Experiencia introductoria · Open Lab</span>
              </section>

              <div className="mt-7 flex gap-7 border-b border-[#e5e1d9]">
                <button type="button" onClick={() => setTab("info")} className={`border-b-2 px-1 pb-3 text-sm font-semibold ${tab === "info" ? "border-[#d99c2b] text-[#b17a1f]" : "border-transparent text-[#737b82]"}`}>Información del curso</button>
                <button type="button" onClick={() => setTab("reviews")} className={`border-b-2 px-1 pb-3 text-sm font-semibold ${tab === "reviews" ? "border-[#d99c2b] text-[#b17a1f]" : "border-transparent text-[#737b82]"}`}>Reseñas</button>
              </div>

              {tab === "info" ? (
                <div className="grid gap-8 pt-7 xl:grid-cols-[minmax(0,1fr)_260px]">
                  <div className="space-y-8">
                    <section>
                      <h2 className="text-lg font-bold">Acerca de este curso</h2>
                      <p className="mt-3 text-sm leading-7 text-[#59636d]">Descubre cómo una idea puede convertirse en una joya digital. En esta experiencia introductoria conocerás los fundamentos del diseño CAD aplicado a joyería y el recorrido que sigue una pieza desde su forma inicial hasta su presentación visual.</p>
                      <p className="mt-3 text-sm leading-7 text-[#59636d]">No necesitas experiencia previa. El objetivo es que comprendas el proceso, identifiques las partes de un anillo y conozcas las posibilidades del diseño y la fabricación digital.</p>
                      <h3 className="mt-6 text-sm font-bold">Conceptos clave cubiertos:</h3>
                      <ul className="mt-3 list-disc space-y-3 pl-5 text-sm leading-6 text-[#59636d]">
                        <li>Fundamentos del diseño CAD aplicado a joyería.</li>
                        <li>Proporciones, medidas y partes principales de un anillo.</li>
                        <li>Geometría tridimensional y preparación del modelo.</li>
                        <li>Diferencia entre modelado, materiales e iluminación.</li>
                        <li>Introducción a la visualización y fabricación digital.</li>
                      </ul>
                    </section>
                    <section>
                      <h2 className="text-lg font-bold">¿Qué aprenderás?</h2>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        {["Reconocer las etapas del diseño digital de una joya.","Identificar las partes y proporciones de un anillo.","Comprender cómo se construye una forma tridimensional.","Distinguir el modelo CAD de su presentación renderizada.","Conocer el camino desde el diseño hasta la fabricación."].map(item => <div key={item} className="flex gap-2 text-sm leading-6 text-[#59636d]"><Check className="mt-1 size-4 shrink-0 text-[#b88a31]"/>{item}</div>)}
                      </div>
                    </section>
                    <section>
                      <h2 className="text-lg font-bold">Contenido del curso</h2>
                      <div className="mt-4 space-y-3">
                        {modulos.map((modulo, index) => (
                          <div key={modulo.title} className="overflow-hidden rounded-lg border border-[#e6e2da] bg-white">
                            <button type="button" onClick={() => setOpenModule(openModule === index ? null : index)} aria-expanded={openModule === index} className="flex min-h-16 w-full items-center justify-between gap-4 px-4 py-3 text-left">
                              <span className="font-semibold text-[#3a4650]">{modulo.title}</span>
                              <span className="flex shrink-0 items-center gap-3 text-xs text-[#899097]">{modulo.duration}<ChevronDown className={`size-4 text-[#d58f20] transition-transform ${openModule === index ? "rotate-180" : ""}`}/></span>
                            </button>
                            {openModule === index && <ul className="space-y-2 border-t border-[#eeeae3] px-5 py-4 text-sm leading-6 text-[#68727b]">{modulo.topics.map(topic => <li key={topic} className="flex gap-2"><span className="text-[#c28d2c]">•</span>{topic}</li>)}</ul>}
                          </div>
                        ))}
                      </div>
                    </section>
                  </div>
                  <aside className="space-y-5">
                    <section className="rounded-xl border border-[#e7e2d9] bg-white p-5">
                      <h3 className="font-bold">Un curso de</h3>
                      <div className="mt-4 flex items-center gap-3"><span className="grid size-11 place-items-center rounded-full bg-[#f8edcf] text-[#987128]"><GraduationCap className="size-5"/></span><span className="text-sm font-semibold">FADILAB · Taller del Joyero</span></div>
                    </section>
                    <section className="rounded-xl border border-[#e7e2d9] bg-white p-5">
                      <h3 className="font-bold">Materiales de apoyo</h3>
                      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-[#626d76]"><li>Guía de conceptos básicos de diseño CAD.</li><li>Ficha de referencia: partes y medidas de un anillo.</li><li>Ruta de aprendizaje para continuar practicando.</li></ul>
                      <h3 className="mt-6 font-bold">Requisitos</h3>
                      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-[#626d76]"><li>Computadora o laptop con conexión a internet.</li><li>Interés por el diseño y la fabricación de joyería.</li><li>No se requieren conocimientos previos.</li></ul>
                      <h3 className="mt-6 font-bold">Audiencia</h3>
                      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-[#626d76]"><li>Joyeros que quieren conocer el diseño digital.</li><li>Estudiantes y aprendices de joyería.</li><li>Emprendedores interesados en nuevas herramientas.</li></ul>
                    </section>
                  </aside>
                </div>
              ) : (
                <section className="py-10 text-center">
                  <div className="mx-auto grid size-12 place-items-center rounded-full bg-[#f8edcf] text-[#987128]"><Sparkles className="size-5"/></div>
                  <h2 className="mt-4 font-bold">Sé de los primeros en compartir tu experiencia</h2>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#737b82]">Este microcurso está comenzando. Cuando los participantes completen la experiencia podrán dejar sus reseñas.</p>
                </section>
              )}
            </div>

            <RingPractice />\n\n            <aside className="space-y-5 lg:sticky lg:top-6">
              <section className="overflow-hidden rounded-xl border border-[#e5e1d9] bg-white shadow-sm">
                <div className="bg-[#f3f4f6] p-6">
                  <p className="text-2xl font-bold">Gratis</p>
                  <a href="/?interes=curso#solicitar-demostracion" className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#ed8b08] px-4 text-sm font-bold uppercase tracking-[.12em] text-white transition hover:bg-[#d97b00]">Quiero participar <ArrowRight className="size-4"/></a>
                  <p className="mt-4 text-center text-xs text-[#838b92]">Solicita información para participar</p>
                </div>
                <div className="space-y-4 border-t border-[#e8e5df] p-6 text-sm text-[#58636c]">
                  <div className="flex items-center gap-3"><Laptop className="size-4"/> Nivel principiante</div>
                  <div className="flex items-center gap-3"><Users className="size-4"/> Experiencia abierta</div>
                  <div className="flex items-center gap-3"><Clock3 className="size-4"/> 45 minutos de duración</div>
                  <div className="flex items-center gap-3"><Sparkles className="size-4"/> Introducción práctica</div>
                </div>
              </section>
              <section className="rounded-xl border border-[#e5e1d9] bg-white p-5">
                <h3 className="font-bold">¿Quieres seguir aprendiendo?</h3>
                <p className="mt-2 text-sm leading-6 text-[#6d7780]">Conoce nuestros programas de formación profesional en diseño CAD 3D para joyería.</p>
                <a href="/cursos-diseno-3d" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#a47727]">Explorar formación profesional <ArrowRight className="size-4"/></a>
              </section>
            </aside>
          </div>
          {shareMessage && <p role="status" className="mt-5 text-center text-xs text-[#737b82]">{shareMessage}</p>}
        </div>
        <footer className="border-t border-[#e8e3d9] bg-white">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-7 text-center text-xs text-[#838b92] sm:px-8"><span className="font-semibold tracking-wide text-[#59636d]">TALLER DEL JOYERO · FADILAB</span><span>El arte de crear. La inteligencia de gestionar.</span></div>
        </footer>
      </main>
    </>
  );
}
