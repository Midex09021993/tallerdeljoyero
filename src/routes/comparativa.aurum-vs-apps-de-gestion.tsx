import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CircleHelp, Gem, ShieldCheck } from "lucide-react";

const URL = "https://www.tallerdeljoyero.com/comparativa/aurum-vs-apps-de-gestion";
const revisado = "20 de diciembre de 2026";

const faqs = [
  { q: "¿Una app de gestión general sirve para una joyería?", a: "Sí. Las apps de gestión general ofrecen herramientas para administrar ventas, gastos, inventario, clientes y otras operaciones de un negocio. Pueden ser adecuadas si esas son tus necesidades principales. AURUM LAB añade herramientas orientadas al trabajo joyero." },
  { q: "¿AURUM LAB reemplaza un sistema de facturación electrónica?", a: "No afirmamos eso. La facturación electrónica y su disponibilidad por país deben confirmarse antes de contratar. Si emitir comprobantes fiscales es indispensable para tu operación, verifica ese requisito con el proveedor correspondiente." },
  { q: "¿Puedo empezar gratis con AURUM LAB?", a: "Sí. El plan Emprendedor es gratuito. Los planes Taller y Profesional tienen precios publicados en USD y opciones de pago trimestral y anual con descuento." },
  { q: "¿AURUM CATÁLOGO incluye una tienda con mi dominio?", a: "El catálogo público está disponible según el plan. La integración dentro de una web existente y la modalidad con dominio propio continúan en preparación y no se ofrecen todavía como funciones disponibles." },
  { q: "¿Qué aplicación es mejor para mi negocio?", a: "Depende de tu flujo de trabajo. Una aplicación general puede cubrir muy bien ventas, gastos e inventario de distintos comercios. Si necesitas herramientas específicas para joyería, como calculadoras de taller, visor 3D público y gestión de cotizaciones y pedidos, evalúa AURUM LAB." },
];

const comparisonRows = [
  { feature: "Registro de ventas", generic: "Sí", aurum: "Gestión comercial disponible" },
  { feature: "Registro de gastos", generic: "Sí", aurum: "Por verificar como módulo específico" },
  { feature: "Inventario general y variantes", generic: "Sí", aurum: "Alcance y disponibilidad por verificar" },
  { feature: "Clientes", generic: "Sí", aurum: "Sí" },
  { feature: "Proveedores y empleados", generic: "Sí", aurum: "Por verificar" },
  { feature: "Reportes y estadísticas", generic: "Sí", aurum: "Por verificar por módulo y plan" },
  { feature: "Calculadoras para trabajo joyero", generic: "No identificadas en las fuentes oficiales consultadas", aurum: "Sí, herramientas técnicas para joyeros" },
  { feature: "Visor 3D público para joyería", generic: "No identificado en las fuentes oficiales consultadas", aurum: "Sí" },
  { feature: "Cotizaciones y seguimiento de pedidos", generic: "No identificado como flujo específico de joyería", aurum: "Sí" },
  { feature: "Mi Nube para archivos", generic: "No identificada en las fuentes oficiales consultadas", aurum: "Sí" },
  { feature: "Catálogo digital", generic: "Algunas ofrecen catálogo virtual; funciones según proveedor y plan", aurum: "Catálogo público disponible según plan" },
  { feature: "Integración del catálogo en tu web / dominio propio", generic: "Por verificar para el alcance comparado", aurum: "En preparación" },
  { feature: "Aplicación móvil", generic: "Sí, app móvil", aurum: "Acceso web móvil; experiencia nativa por verificar" },
  { feature: "Acceso desde computador", generic: "Plan Pro: app + web", aurum: "Plataforma web" },
  { feature: "Documento electrónico / facturación", generic: "El plan Básico indica que no incluye documento electrónico; disponibilidad en Pro por verificar", aurum: "Por verificar según país" },
];

export const Route = createFileRoute("/comparativa/aurum-vs-apps-de-gestion")({
  head: () => ({
    meta: [
      { title: "Software para joyerías: AURUM vs apps genéricas" },
      { name: "description", content: "Compara AURUM LAB con apps genéricas de gestión. Revisa funciones, precios y herramientas para clientes, cotizaciones y trabajo joyero." },
      { name: "robots", content: "index, follow, max-image-preview:large" },
      { property: "og:type", content: "website" },
      { property: "og:title", content: "AURUM LAB vs apps genéricas de gestión" },
      { property: "og:description", content: "Una comparación honesta para elegir software de gestión para tu taller de joyería." },
      { property: "og:url", content: URL },
    ],
    links: [{ rel: "canonical", href: URL }],
    scripts: [{
      type: "application/ld+json",
      children: JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "Organization", "@id": "https://www.tallerdeljoyero.com/#organization", name: "AURUM LAB", url: "https://www.tallerdeljoyero.com/" },
          { "@type": "WebPage", "@id": URL + "#webpage", url: URL, name: "AURUM LAB vs apps genéricas de gestión", dateModified: "2026-12-20", isPartOf: { "@id": "https://www.tallerdeljoyero.com/#website" } },
          { "@type": "FAQPage", mainEntity: faqs.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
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
        <div className="relative mx-auto max-w-[1240px] px-5 pb-16 pt-8 sm:px-8 sm:pb-24 lg:px-12">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-[#dfc78e] hover:text-white"><ArrowRight className="size-4 rotate-180" /> Volver a AURUM LAB</Link>
          <div className="mt-14 max-w-4xl sm:mt-20">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#d0b477]/40 bg-white/5 px-4 py-2 text-[10px] font-bold uppercase tracking-[.2em] text-[#e5cf9b]"><Gem className="size-4" /> Guía para talleres de joyería</span>
            <h1 className="mt-6 text-4xl font-black leading-[1.04] tracking-[-.045em] sm:text-5xl lg:text-6xl">Tu taller no es un negocio genérico. Tu software tampoco debería serlo.</h1>
            <p className="mt-6 max-w-3xl text-base leading-8 text-slate-200 sm:text-lg">Una app general puede ayudarte a ordenar ventas, gastos e inventario. AURUM LAB está desarrollado alrededor de las tareas y herramientas del oficio joyero. Aquí puedes comparar ambos enfoques con información pública y verificable.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/auth" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#d1b16c] px-6 py-3 text-sm font-extrabold text-[#172b40] transition hover:bg-[#e5ca8b]">Crear cuenta gratis <ArrowRight className="size-4" /></Link>
              <a href="#comparacion" className="inline-flex min-h-12 items-center rounded-xl border border-white/25 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10">Ver comparación</a>
            </div>
            <p className="mt-5 text-xs text-slate-300">Información revisada en {revisado}. Los precios y funciones pueden cambiar; consulta siempre las fuentes oficiales.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 py-14 sm:px-8 lg:px-12">
        <div className="grid gap-5 md:grid-cols-2">
          <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-slate-100 text-slate-700"><ShieldCheck className="size-5" /></span><p className="text-xs font-bold uppercase tracking-[.16em] text-slate-500">Gestión general</p></div>
            <h2 className="mt-5 text-2xl font-extrabold">Apps de gestión general</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600">Son una alternativa práctica para negocios de distintos rubros que necesitan registrar ventas, gastos, inventario, clientes, proveedores y revisar reportes desde el móvil o la web, según el proveedor y el plan.</p>
          </article>
          <article className="rounded-3xl border border-[#d4bd82] bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-[#f5efdf] text-[#92743b]"><Gem className="size-5" /></span><p className="text-xs font-bold uppercase tracking-[.16em] text-[#92743b]">Especializado en joyería</p></div>
            <h2 className="mt-5 text-2xl font-extrabold">AURUM LAB</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600">Integra herramientas técnicas para joyeros, visor 3D público, registro de clientes y cotizaciones, seguimiento comercial, Mi Nube y catálogo digital. La disponibilidad de cada recurso depende del plan y de la configuración de tu espacio.</p>
            <Link to="/aurum-catalogo" className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#92743b] underline underline-offset-4">Conocer AURUM CATÁLOGO <ArrowRight className="size-4" /></Link>
          </article>
        </div>
      </section>

      <section id="comparacion" className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-[1240px] px-5 py-14 sm:px-8 lg:px-12">
          <div className="max-w-3xl"><p className="text-xs font-extrabold uppercase tracking-[.2em] text-[#92743b]">Comparación de funciones</p><h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Dos enfoques para necesidades distintas.</h2><p className="mt-4 text-sm leading-7 text-slate-600">La tabla resume lo que los proveedores describen en sus páginas oficiales. «No identificado» significa que no encontramos esa función descrita en las fuentes revisadas; no demuestra que no exista.</p></div>
          <div className="mt-8 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead><tr className="bg-[#142b3b] text-white"><th className="w-[31%] px-5 py-4 font-bold">Función</th><th className="w-[34.5%] px-5 py-4 font-bold">Apps de gestión general</th><th className="px-5 py-4 font-bold">AURUM LAB</th></tr></thead>
              <tbody>{comparisonRows.map((row, index) => <tr key={row.feature} className={index % 2 === 0 ? "bg-white" : "bg-[#f7f8fa]"}><th scope="row" className="px-5 py-4 font-semibold text-[#24394b]">{row.feature}</th><td className="px-5 py-4 leading-6 text-slate-600">{row.generic}</td><td className="px-5 py-4 leading-6 text-slate-700">{row.aurum}</td></tr>)}</tbody>
            </table>
          </div>
          <p className="mt-4 text-xs leading-6 text-slate-500">Las apps de gestión general suelen destacar por ventas, inventario, reportes y acceso móvil. Las funciones concretas varían según cada proveedor y plan. AURUM LAB se diferencia por herramientas y flujos relacionados con joyería.</p>
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 py-14 sm:px-8 lg:px-12">
        <div className="grid items-start gap-8 lg:grid-cols-[.8fr_1.2fr]">
          <div><p className="text-xs font-extrabold uppercase tracking-[.2em] text-[#92743b]">Precios de referencia · Hispanoamérica</p><h2 className="mt-3 text-3xl font-black tracking-tight">Compara también el presupuesto.</h2><p className="mt-4 text-sm leading-7 text-slate-600">Los importes de referencia se muestran en USD para facilitar la comparación con AURUM LAB. La tarifa original de la app general está publicada en soles peruanos y se convierte aquí a dólares con un tipo de cambio referencial de 1 USD = S/ 3.4826 (19 de diciembre de 2026). Es una referencia de precio para el mercado peruano, no una tarifa regional uniforme: impuestos, moneda y condiciones pueden variar según el país.</p></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <article className="rounded-2xl border border-slate-200 bg-white p-6"><p className="text-xs font-bold uppercase tracking-[.16em] text-slate-500">Gestión general · Básico (app)</p><p className="mt-3 text-3xl font-black">USD 10.05<span className="text-sm font-semibold text-slate-500"> / mes</span></p><p className="mt-2 text-xs leading-5 text-slate-500">Equivalente referencial de S/ 34.99, convertido a dólares. Plan de entrada para gestión desde el celular; no incluye acceso desde computador ni documento electrónico.</p></article>
            <article className="rounded-2xl border border-slate-200 bg-white p-6"><p className="text-xs font-bold uppercase tracking-[.16em] text-slate-500">Gestión general · Pro (app + web)</p><p className="mt-3 text-3xl font-black">USD 20.10<span className="text-sm font-semibold text-slate-500"> / mes</span></p><p className="mt-2 text-xs leading-5 text-slate-500">Equivalente referencial de S/ 69.99, convertido a dólares. Incluye acceso desde celular y computador, además de funciones ampliadas como creación de recetas.</p></article>
            <article className="rounded-2xl border border-[#d4bd82] bg-[#fffdf8] p-6 sm:col-span-2"><p className="text-xs font-bold uppercase tracking-[.16em] text-[#92743b]">AURUM LAB · planes publicados</p><div className="mt-4 grid gap-4 sm:grid-cols-3"><div><p className="text-sm font-semibold">Emprendedor</p><p className="mt-1 text-2xl font-black">Gratis</p></div><div><p className="text-sm font-semibold">Taller</p><p className="mt-1 text-2xl font-black">USD 9<span className="text-xs font-semibold text-slate-500"> / mes</span></p></div><div><p className="text-sm font-semibold">Profesional</p><p className="mt-1 text-2xl font-black">USD 24<span className="text-xs font-semibold text-slate-500"> / mes</span></p></div></div><p className="mt-4 text-xs leading-5 text-slate-500">Empresarial: precio a medida. Descuento publicado: 10 % trimestral y 25 % anual. Consulta las condiciones antes de suscribirte.</p><a href="/#planes" className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#92743b] underline underline-offset-4">Ver planes AURUM LAB <ArrowRight className="size-4" /></a></article>
          </div>
        </div>


      <section className="border-t border-slate-200 bg-[#f8f9fb]">
        <div className="mx-auto max-w-[1240px] px-5 py-14 sm:px-8 lg:px-12">
          <div className="max-w-3xl">
            <p className="text-xs font-extrabold uppercase tracking-[.2em] text-[#92743b]">Otra forma de comparar la inversión</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">¿Contratar un catálogo web o trabajar con AURUM LAB?</h2>
            <p className="mt-4 text-sm leading-7 text-slate-600">Si solo necesitas mostrar tus joyas, puedes contratar el desarrollo de un catálogo web. Si además necesitas herramientas para administrar el trabajo de tu joyería, compara ese costo con una plataforma especializada.</p>
          </div>
          <div className="mt-8 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr className="bg-[#142b3b] text-white">
                  <th className="w-[28%] px-5 py-4 font-bold">Concepto</th>
                  <th className="w-[24%] px-5 py-4 font-bold">Catálogo web externo</th>
                  <th className="w-[24%] px-5 py-4 font-bold">AURUM LAB · Taller</th>
                  <th className="px-5 py-4 font-bold">AURUM LAB · Profesional</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["Desarrollo o alta inicial", "S/ 1,400 (pago único)", "S/ 0", "S/ 0"],
                  ["Primer año", "S/ 1,400; dominio .com y hosting incluidos según proveedor", "S/ 375.84", "S/ 1,002.24"],
                  ["Pago mensual equivalente", "No aplica", "S/ 31.32", "S/ 83.52"],
                  ["Renovación desde el segundo año", "Consultar al proveedor; no publicada en la referencia usada", "S/ 375.84 al año", "S/ 1,002.24 al año"],
                  ["Total de suscripción a 3 años", "S/ 1,400 + renovaciones de dominio/hosting", "S/ 1,127.52", "S/ 3,006.72"],
                  ["Catálogo de productos", "Sí, según alcance contratado", "Sí, según plan", "Sí, según plan"],
                  ["Herramientas de gestión para joyería", "No incluidas normalmente; se cotizan aparte", "Incluidas según plan", "Incluidas según plan"],
                ].map(([label, external, taller, profesional], index) => (
                  <tr key={label} className={index % 2 === 0 ? "bg-white" : "bg-[#f7f8fa]"}>
                    <th scope="row" className="px-5 py-4 font-semibold text-[#24394b]">{label}</th>
                    <td className="px-5 py-4 leading-6 text-slate-600">{external}</td>
                    <td className="px-5 py-4 leading-6 text-slate-700">{taller}</td>
                    <td className="px-5 py-4 leading-6 text-slate-700">{profesional}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs leading-6 text-slate-500">Referencia de catálogo externo: ERuiz Tech publica S/ 1,400 para un catálogo online e indica que incluye hosting y dominio .com el primer año. Ese proveedor no publica en la referencia consultada la renovación anual, por eso no inventamos un total externo a tres años. Los precios AURUM se convierten con US$ 1 = S/ 3.48 y se calculan sin descuentos promocionales. El catálogo externo y AURUM LAB no son servicios equivalentes: el primero desarrolla una web; AURUM LAB ofrece además herramientas de gestión especializadas.</p>
          <p className="mt-3 text-xs text-slate-500">Fuente externa: <a href="https://agencia.eruizgroup.com/guias/cuanto-cuesta-una-pagina-web-en-peru/" target="_blank" rel="noreferrer" className="font-semibold text-[#92743b] underline underline-offset-2">ERuiz Tech · precios de páginas web en Perú 2026</a>. <a href="/#planes" className="ml-2 font-semibold text-[#92743b] underline underline-offset-2">Consultar planes AURUM LAB</a>.</p>
        </div>
      </section>

      </section>

      <section className="border-y border-slate-200 bg-[#eef2f6]">
        <div className="mx-auto grid max-w-[1240px] gap-8 px-5 py-14 sm:px-8 lg:grid-cols-2 lg:px-12">
          <div><p className="text-xs font-extrabold uppercase tracking-[.2em] text-[#92743b]">Elige según tu operación</p><h2 className="mt-3 text-3xl font-black tracking-tight">¿Cuándo conviene cada opción?</h2></div>
          <div className="space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="font-bold">Una app general puede ser adecuada si…</h3><p className="mt-2 text-sm leading-7 text-slate-600">Tu prioridad es registrar ventas y gastos, controlar inventario general, administrar clientes y proveedores, y consultar reportes de un comercio de distintos rubros.</p></div>
            <div className="rounded-2xl border border-[#d4bd82] bg-white p-5"><h3 className="font-bold">AURUM LAB puede encajar si…</h3><p className="mt-2 text-sm leading-7 text-slate-600">Tu trabajo incluye cotizar piezas, dar seguimiento a pedidos, usar calculadoras de taller, visualizar diseños en 3D y organizar archivos y colecciones de joyería.</p></div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1000px] px-5 py-14 sm:px-8 lg:px-12">
        <div className="max-w-2xl"><p className="text-xs font-extrabold uppercase tracking-[.2em] text-[#92743b]">Preguntas frecuentes</p><h2 className="mt-3 text-3xl font-black tracking-tight">Antes de elegir tu software para joyería.</h2></div>
        <div className="mt-7 divide-y divide-slate-200 border-y border-slate-200">{faqs.map(({ q, a }) => <details key={q} className="group py-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold"><span>{q}</span><CircleHelp className="size-5 shrink-0 text-[#92743b]" /></summary><p className="max-w-3xl pt-3 text-sm leading-7 text-slate-600">{a}</p></details>)}</div>
        <div className="mt-10 rounded-3xl bg-[#142b3b] p-7 text-white sm:p-10"><div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between"><div className="max-w-xl"><p className="text-xs font-bold uppercase tracking-[.2em] text-[#dfc78e]">Empieza sin compromiso</p><h2 className="mt-3 text-3xl font-black">Organiza tu taller con herramientas pensadas para joyeros.</h2><p className="mt-3 text-sm leading-7 text-slate-300">Crea tu cuenta gratuita y conoce AURUM LAB desde dentro.</p></div><Link to="/auth" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#d1b16c] px-6 py-3 text-sm font-extrabold text-[#172b40] hover:bg-[#e5ca8b]">Crear cuenta gratis <ArrowRight className="size-4" /></Link></div></div>
        <div className="mt-8 rounded-xl border border-slate-200 bg-white p-5 text-xs leading-6 text-slate-500"><p className="font-bold text-slate-700">Fuentes y transparencia</p><p className="mt-2">AURUM LAB: <a href="/#planes" className="underline underline-offset-2">planes publicados</a> y <Link to="/aurum-catalogo" className="underline underline-offset-2">AURUM CATÁLOGO</Link>. Revisión: {revisado}.</p><p className="mt-2">Esta página presenta una comparación orientativa entre software de gestión general y herramientas especializadas para joyería. Las funciones, precios y condiciones de otras aplicaciones dependen de cada proveedor y pueden cambiar. Verifica siempre la información contractual y las características vigentes antes de contratar.</p></div>
      </section>
      <footer className="border-t border-slate-200 bg-white"><div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-5 py-7 text-xs text-slate-500 sm:px-8 lg:px-12"><Link to="/" className="font-bold tracking-wide text-[#172b40]">AURUM LAB · Taller del Joyero</Link><Link to="/" className="inline-flex items-center gap-2 font-semibold hover:text-[#92743b]">Volver al inicio <ArrowRight className="size-3.5" /></Link></div></footer>
    </main>
  );
}
