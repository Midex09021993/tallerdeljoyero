import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Gem, ShieldCheck, Sparkles } from "lucide-react";

const URL = "https://www.tallerdeljoyero.com/comparativa/aurum-vs-apps-de-gestion";
const revisado = "20 de diciembre de 2026";

const comparisonRows = [
  { feature: "Ventas, clientes y gestión comercial", generic: "Según la aplicación", aurum: "Gestión comercial para joyerías" },
  { feature: "Cotizaciones, contratos y pedidos", generic: "Depende del proveedor", aurum: "Flujos de trabajo para talleres joyeros" },
  { feature: "AURUM RENDER · diseño y visualización 3D", generic: "No suele incluir un motor especializado en joyería", aurum: "Motor 3D con materiales para metales y gemas" },
  { feature: "AURUM CATÁLOGO · productos y colecciones", generic: "Depende del proveedor", aurum: "Catálogo digital público para joyerías" },
  { feature: "Modelos 3D en el catálogo", generic: "Depende del proveedor", aurum: "Visualización 3D pública para modelos publicados" },
  { feature: "Calculadoras técnicas de joyería", generic: "No suelen ser específicas del oficio", aurum: "Aleaciones, peso 3D, gemas, tallas y revestimiento" },
  { feature: "Mi Nube · archivos del taller", generic: "Depende del proveedor", aurum: "Espacio para organizar archivos y recursos" },
  { feature: "AURUM TRANSFER · envío de archivos", generic: "Depende del proveedor", aurum: "Herramienta de transferencia de archivos" },
  { feature: "Formación CAD 3D y recursos técnicos", generic: "No suele estar integrado", aurum: "Cursos, guías y laboratorios de formación" },
  { feature: "Comunidad y recursos del sector", generic: "No suele estar integrado", aurum: "Comunidad, directorio y recursos para joyeros" },
];

export const Route = createFileRoute("/comparativa/aurum-vs-apps-de-gestion")({
  head: () => ({
    meta: [
      { title: "Software para joyerías: compara AURUM LAB" },
      { name: "description", content: "Compara AURUM LAB con un software de gestión general. Descubre herramientas para joyerías, catálogo digital y planes desde US$ 9 al mes." },
      { name: "robots", content: "index, follow, max-image-preview:large" },
      { property: "og:type", content: "website" },
      { property: "og:title", content: "Software para joyerías | AURUM LAB" },
      { property: "og:description", content: "Gestión comercial y herramientas especializadas para el trabajo joyero. Conoce AURUM LAB y sus planes en dólares." },
      { property: "og:url", content: URL },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Software para joyerías | AURUM LAB" },
      { name: "twitter:description", content: "Compara herramientas de gestión general con las funciones especializadas de AURUM LAB." },
    ],
    links: [{ rel: "canonical", href: URL }],
    scripts: [{
      type: "application/ld+json",
      children: JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Organization",
            "@id": "https://www.tallerdeljoyero.com/#organization",
            name: "AURUM LAB",
            url: "https://www.tallerdeljoyero.com/",
          },
          {
            "@type": "WebPage",
            "@id": URL + "#webpage",
            url: URL,
            name: "Software para joyerías: compara AURUM LAB",
            description: "Comparación de software de gestión general y herramientas especializadas para joyerías.",
            dateModified: "2026-12-20",
            inLanguage: "es",
            isPartOf: { "@id": "https://www.tallerdeljoyero.com/#website" },
            about: { "@id": "https://www.tallerdeljoyero.com/#organization" },
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Inicio", item: "https://www.tallerdeljoyero.com/" },
              { "@type": "ListItem", position: 2, name: "Comparativa de software para joyerías", item: URL },
            ],
          },
        ],
      }),
    }],
  }),
  component: ComparativaPage,
});

function ComparativaPage() {
  return (
    <main className="min-h-screen bg-[#f5f7fa] text-[#172b40]">
      <section className="relative isolate overflow-hidden bg-[#142b3b] text-white">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_20%,rgba(197,164,91,.25),transparent_38%),radial-gradient(ellipse_at_12%_95%,rgba(0,194,181,.14),transparent_42%)]" />
        <div className="relative mx-auto max-w-[1240px] px-5 pb-14 pt-8 sm:px-8 sm:pb-20 lg:px-12">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-[#dfc78e] hover:text-white"><ArrowRight className="size-4 rotate-180" /> AURUM LAB</Link>
          <div className="mt-14 max-w-4xl sm:mt-20">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#d0b477]/40 bg-white/5 px-4 py-2 text-[10px] font-bold uppercase tracking-[.2em] text-[#e5cf9b]"><Gem className="size-4" /> Software especializado en joyería</span>
            <h1 className="mt-6 text-4xl font-black leading-[1.04] tracking-[-.045em] sm:text-5xl lg:text-6xl">Tu joyería necesita más que un software genérico.</h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-slate-200 sm:text-lg">Diseño 3D, catálogo digital, herramientas técnicas, archivos, formación y gestión en una sola plataforma.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/auth" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#d1b16c] px-6 py-3 text-sm font-extrabold text-[#172b40] transition hover:bg-[#e5ca8b]">Crear cuenta gratis <ArrowRight className="size-4" /></Link>
              <a href="#comparacion" className="inline-flex min-h-12 items-center rounded-xl border border-white/25 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10">Comparar funciones</a>
            </div>
          </div>
        </div>
      </section>

      <section id="comparacion" className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-[1240px] px-5 py-14 sm:px-8 lg:px-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[.2em] text-[#92743b]">El ecosistema AURUM LAB</p>
              <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Mucho más que gestión: todo el ecosistema joyero.</h2>
            </div>
            <p className="max-w-sm text-sm leading-6 text-slate-500">Las funciones de software general dependen de cada proveedor. AURUM LAB reúne módulos especializados en joyería.</p>
          </div>
          <div className="mt-8 overflow-x-auto rounded-2xl border border-slate-200 shadow-sm">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead><tr className="bg-[#142b3b] text-white"><th className="w-[38%] px-5 py-4 font-bold">Función</th><th className="w-[29%] px-5 py-4 font-bold">Software general</th><th className="px-5 py-4 font-bold">AURUM LAB</th></tr></thead>
              <tbody>{comparisonRows.map((row, index) => <tr key={row.feature} className={index % 2 === 0 ? "bg-white" : "bg-[#f7f8fa]"}><th scope="row" className="px-5 py-4 font-semibold text-[#24394b]">{row.feature}</th><td className="px-5 py-4 leading-6 text-slate-600">{row.generic}</td><td className="px-5 py-4 leading-6 font-medium text-slate-800">{row.aurum}</td></tr>)}</tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-slate-500">Las funciones AURUM indicadas dependen del módulo, permisos y plan aplicable.</p>
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 py-14 sm:px-8 lg:px-12">
        <div className="grid gap-6 lg:grid-cols-[.8fr_1.2fr] lg:items-center">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[.2em] text-[#92743b]">Planes AURUM LAB</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Empieza con el plan que acompaña tu taller.</h2>
            <p className="mt-4 text-sm leading-7 text-slate-600">Precios expresados en dólares estadounidenses (USD), para que puedas compararlos desde cualquier país.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <article className="rounded-2xl border border-slate-200 bg-white p-6">
              <p className="text-xs font-bold uppercase tracking-[.14em] text-slate-500">Emprendedor</p>
              <p className="mt-3 text-3xl font-black">Gratis</p>
              <p className="mt-2 text-sm text-slate-500">Para comenzar.</p>
            </article>
            <article className="rounded-2xl border border-[#d4bd82] bg-[#fffdf8] p-6">
              <p className="text-xs font-bold uppercase tracking-[.14em] text-[#92743b]">Taller</p>
              <p className="mt-3 text-3xl font-black">US$ 9<span className="text-sm font-semibold text-slate-500"> / mes</span></p>
              <p className="mt-2 text-sm text-slate-500">Para organizar tu operación.</p>
            </article>
            <article className="rounded-2xl border border-[#142b3b] bg-[#142b3b] p-6 text-white">
              <p className="text-xs font-bold uppercase tracking-[.14em] text-[#dfc78e]">Profesional</p>
              <p className="mt-3 text-3xl font-black">US$ 24<span className="text-sm font-semibold text-slate-300"> / mes</span></p>
              <p className="mt-2 text-sm text-slate-300">Para llevar tu joyería más lejos.</p>
            </article>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4">
          <p className="text-sm text-slate-600"><span className="font-bold text-[#172b40]">Empresarial:</span> solución y precio a medida. Descuentos disponibles según periodicidad de pago.</p>
          <a href="/#planes" className="inline-flex items-center gap-2 text-sm font-bold text-[#92743b] underline underline-offset-4">Ver todos los planes <ArrowRight className="size-4" /></a>
        </div>
      </section>

      <section className="border-y border-slate-200 bg-[#eef2f6]">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-6 px-5 py-12 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-12">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.2em] text-[#92743b]"><Sparkles className="size-4" /> Diseñado para joyeros</div>
            <h2 className="mt-3 text-3xl font-black tracking-tight">Haz que tu software trabaje como tu taller.</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600">Centraliza la gestión y accede a herramientas especializadas desde AURUM LAB.</p>
          </div>
          <Link to="/auth" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#142b3b] px-6 py-3 text-sm font-extrabold text-white transition hover:bg-[#203d52]">Crear cuenta gratis <ArrowRight className="size-4" /></Link>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-5 py-7 text-xs text-slate-500 sm:px-8 lg:px-12">
          <Link to="/" className="font-bold tracking-wide text-[#172b40]">AURUM LAB · Taller del Joyero</Link>
          <span>Contenido revisado: {revisado}</span>
        </div>
      </footer>
    </main>
  );
}
