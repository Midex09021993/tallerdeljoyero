import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check, Cloud, Globe2, Gem, ShieldCheck, Sparkles } from "lucide-react";

const faqs = [
  { q: "¿Necesito tener una página web para usar AURUM CATÁLOGO?", a: "No. Puedes comenzar con el catálogo público alojado en AURUM LAB y compartir su enlace con tus clientes." },
  { q: "¿Puedo compartir mi catálogo por WhatsApp?", a: "Sí. El catálogo público permite compartir el enlace y recibir consultas de clientes por los canales de contacto configurados." },
  { q: "¿En qué planes está incluido el catálogo?", a: "El catálogo público está disponible en los planes Emprendedor, Taller y Profesional." },
  { q: "¿Puedo integrar el catálogo en mi página actual?", a: "Sí. Puedes solicitar la instalación desde Catálogo si tienes el plan Taller (US$9/mes) o Profesional (US$24/mes). La configuración inicial cuesta US$35, en un solo pago. AURUM LAB revisará tu web, coordinará los accesos técnicos necesarios y realizará la instalación y las pruebas contigo. La fecha de entrega se confirma después de revisar el sitio." },
  { q: "¿Puedo usar mi propio dominio?", a: "La modalidad de dominio propio está en preparación. Estará disponible para el plan Profesional y también formará parte del beneficio de lanzamiento del plan Empresarial: los primeros 10 clientes Empresariales recibirán el dominio sin costo mientras mantengan activa su suscripción de US$49/mes. En el plan Profesional, el dominio se contrata y renueva con el proveedor, con costo anual. La configuración inicial prevista para esta modalidad es de US$35, en un solo pago." },
  { q: "¿El catálogo permite cobrar online?", a: "La disponibilidad de un catálogo público no implica que los pagos online estén habilitados. Consulta las funciones vigentes antes de ofrecer medios de pago." },
];

export const Route = createFileRoute("/aurum-catalogo")({
  head: () => ({
    meta: [
      { title: "Catálogo Digital para Joyerías | AURUM CATÁLOGO" },
      { name: "description", content: "Crea tu catálogo digital para joyerías con AURUM CATÁLOGO. Muestra tus joyas, comparte por WhatsApp y recibe consultas desde AURUM LAB." },
      { name: "robots", content: "index, follow, max-image-preview:large" },
      { property: "og:type", content: "website" },
      { property: "og:title", content: "Catálogo Digital para Joyerías | AURUM CATÁLOGO" },
      { property: "og:description", content: "Presenta tus colecciones en un catálogo digital para joyeros. Organiza productos, comparte enlaces y recibe consultas." },
      { property: "og:url", content: "https://www.tallerdeljoyero.com/aurum-catalogo" },
    ],
    links: [{ rel: "canonical", href: "https://www.tallerdeljoyero.com/aurum-catalogo" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              "@id": "https://www.tallerdeljoyero.com/#organization",
              name: "AURUM LAB",
              alternateName: "Taller del Joyero",
              url: "https://www.tallerdeljoyero.com/",
              logo: "https://www.tallerdeljoyero.com/icon-512.png",
            },
            {
              "@type": "SoftwareApplication",
              "@id": "https://www.tallerdeljoyero.com/aurum-catalogo#software",
              name: "AURUM CATÁLOGO",
              applicationCategory: "BusinessApplication",
              operatingSystem: "Web",
              description: "Catálogo digital para joyerías integrado en AURUM LAB.",
              url: "https://www.tallerdeljoyero.com/aurum-catalogo",
              isPartOf: { "@id": "https://www.tallerdeljoyero.com/#organization" },
            },
            {
              "@type": "FAQPage",
              mainEntity: faqs.map(({ q, a }) => ({
                "@type": "Question",
                name: q,
                acceptedAnswer: { "@type": "Answer", text: a },
              })),
            },
          ],
        }),
      },
    ],
  }),
  component: AurumStoresPage,
});

function AurumStoresPage() {
  return (
    <main className="min-h-screen bg-[#F6F4EF] text-[#182838]">
      <section className="relative isolate overflow-hidden bg-[#182838] text-white">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_78%_25%,rgba(197,164,91,.22),transparent_38%),radial-gradient(ellipse_at_12%_90%,rgba(31,126,117,.2),transparent_42%)]" />
        <div className="relative mx-auto max-w-[1240px] px-5 pb-16 pt-8 sm:px-8 sm:pb-24 sm:pt-12 lg:px-12">
          <Link to="/" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[#D9BD8B] transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00C2B5]">
            <ArrowRight className="size-4 rotate-180" aria-hidden="true" /> Volver a AURUM LAB
          </Link>
          <div className="mt-14 max-w-3xl sm:mt-20">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#C5A36B]/50 bg-[#C5A36B]/10 px-4 py-2 text-[11px] font-bold uppercase tracking-[.2em] text-[#D9BD8B]">
              <Gem className="size-4" aria-hidden="true" /> AURUM CATÁLOGO
            </span>
            <h1 className="mt-6 text-4xl font-black leading-[1.05] tracking-[-.04em] sm:text-5xl lg:text-6xl">Catálogo digital para joyerías, creado para tu taller.</h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-slate-200 sm:text-lg sm:leading-8">
              Presenta tus joyas en un catálogo digital, comparte tus colecciones y recibe consultas de tus clientes. Administra tus productos desde AURUM LAB.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/auth" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#00C2B5] px-6 py-3 text-sm font-extrabold text-[#182838] shadow-lg shadow-black/15 transition hover:-translate-y-0.5 hover:bg-[#20D4C8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#182838]">
                Crear mi catálogo <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <a href="#modalidades" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/25 px-6 py-3 text-sm font-bold text-white transition hover:border-white/60 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                Conocer modalidades
              </a>
            </div>
            <p className="mt-4 text-xs leading-5 text-slate-300">Catálogo público disponible en Emprendedor, Taller y Profesional.</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="formatos-title" className="relative border-b border-[#293B4A]/[0.11] bg-[#EAE6DE] px-5 py-12 sm:px-8 sm:py-16 lg:px-12">
        <div className="mx-auto max-w-[1240px]">
          <div className="mx-auto mb-8 max-w-3xl text-center">
            <p className="text-xs font-extrabold uppercase tracking-[.22em] text-[#00A99E]">Tu joyería merece su propio espacio</p>
            <h2 id="formatos-title" className="mt-3 text-3xl font-black tracking-tight text-[#182838] sm:text-4xl">Una tienda digital. La dirección que mejor va con tu marca.</h2>
            <p className="mt-3 text-base leading-7 text-[#687887]">Comparte tu catálogo desde AURUM LAB o intégralo en la página web que ya utiliza tu joyería.</p>
          </div>

          <div className="grid gap-5 lg:grid-cols-3 lg:gap-6">
            <article className="group rounded-[28px] border border-white bg-white p-6 shadow-[0_18px_50px_rgba(23,43,64,.08)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_60px_rgba(23,43,64,.13)] sm:p-8">
              <div className="flex min-h-12 items-center gap-3 rounded-2xl border border-[#293B4A]/[0.11] bg-[#F0EDE6] px-4 py-3">
                <span aria-hidden="true" className="text-sm text-[#718096]">⌑</span>
                <p className="min-w-0 truncate text-sm font-extrabold"><span className="text-[#182838]">tallerdeljoyero.com</span><span className="text-[#182838]">/tujoyeria</span></p>
                <span className="ml-auto shrink-0 rounded-full bg-[#E8F5EE] px-2.5 py-1 text-[10px] font-bold text-[#18794e]">Disponible</span>
              </div>
              <div className="mt-7 flex items-center gap-3">
                <div className="flex size-11 items-center justify-center rounded-2xl bg-[#EAE6DE] text-[#182838]"><Cloud className="size-5" aria-hidden="true" /></div>
                <span className="text-xs font-extrabold uppercase tracking-[.16em] text-[#182838]"></span>
              </div>
              <h3 className="mt-4 text-2xl font-black tracking-tight text-[#182838] sm:text-3xl">En AURUM LAB</h3>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#687887] sm:text-base">Tu catálogo funciona sobre la plataforma de Taller del Joyero y tiene una dirección propia: tallerdeljoyero.com/tujoyeria.</p>
              <ul className="mt-5 space-y-3 text-sm leading-6 text-[#293B4A]">
                <li className="flex gap-3"><Check className="mt-1 size-4 shrink-0 text-[#00A99E]" aria-hidden="true" />Activación desde tu espacio AURUM LAB.</li>
                <li className="flex gap-3"><Check className="mt-1 size-4 shrink-0 text-[#00A99E]" aria-hidden="true" />Productos, fotografías y colecciones en tu catálogo público.</li>
                <li className="flex gap-3"><Check className="mt-1 size-4 shrink-0 text-[#00A99E]" aria-hidden="true" />Administra tu catálogo desde AURUM LAB.</li>
              </ul>
              <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#293B4A]/[0.08] pt-5">
                <div className="flex flex-wrap items-center gap-2 text-xs"><span className="font-semibold text-[#687887]">Planes</span><span className="rounded-full bg-[#E8F5EE] px-3 py-1.5 font-bold text-[#18794e]">Emprendedor</span><span className="rounded-full bg-[#E8F5EE] px-3 py-1.5 font-bold text-[#18794e]">Taller</span><span className="rounded-full bg-[#E8F5EE] px-3 py-1.5 font-bold text-[#18794e]">Profesional</span></div>
                <Link to="/auth" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#182838] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#293B4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00C2B5] focus-visible:ring-offset-2">Crear mi catálogo <ArrowRight className="size-4" aria-hidden="true" /></Link>
              </div>
            </article>

            <article className="group rounded-[28px] border border-white bg-white p-6 shadow-[0_18px_50px_rgba(23,43,64,.08)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_60px_rgba(23,43,64,.13)] sm:p-8">
              <div className="flex min-h-12 items-center gap-3 rounded-2xl border border-[#293B4A]/[0.11] bg-[#F0EDE6] px-4 py-3">
                <span aria-hidden="true" className="text-sm text-[#718096]">⌑</span>
                <p className="min-w-0 truncate text-sm font-extrabold text-[#182838]">tuweb.com/catalogo</p>
                <span className="ml-auto shrink-0 rounded-full bg-[#E8F5EE] px-2.5 py-1 text-[10px] font-bold text-[#18794e]">Taller y Profesional</span>
              </div>
              <div className="mt-7 flex items-center gap-3">
                <div className="flex size-11 items-center justify-center rounded-2xl bg-[#EAE6DE] text-[#182838]"><Globe2 className="size-5" aria-hidden="true" /></div>
                <span className="text-xs font-extrabold uppercase tracking-[.16em] text-[#182838]"></span>
              </div>
              <h3 className="mt-4 text-2xl font-black tracking-tight text-[#182838] sm:text-3xl">En tu web</h3>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#687887] sm:text-base">Solicita la instalación de AURUM CATÁLOGO dentro de la web que ya tiene tu joyería. Disponible para los planes Taller (US$9/mes) y Profesional (US$24/mes), con configuración inicial de US$35 en un solo pago. AURUM LAB revisará tu sitio, coordinará los accesos técnicos necesarios y realizará la instalación y las pruebas. La entrega se programa después de validar la web y sus requisitos.</p>
              <ul className="mt-5 space-y-3 text-sm leading-6 text-[#293B4A]">
                <li className="flex gap-3"><Check className="mt-1 size-4 shrink-0 text-[#00A99E]" aria-hidden="true" />Tu catálogo dentro de tu página actual.</li>
                <li className="flex gap-3"><Check className="mt-1 size-4 shrink-0 text-[#00A99E]" aria-hidden="true" />Conserva la identidad visual de tu sitio.</li>
                <li className="flex gap-3"><Check className="mt-1 size-4 shrink-0 text-[#00A99E]" aria-hidden="true" />Administra tus productos y colecciones desde AURUM LAB.</li>
              </ul>

            </article>
            <article className="group rounded-[28px] border border-white bg-white p-6 shadow-[0_18px_50px_rgba(23,43,64,.08)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_60px_rgba(23,43,64,.13)] sm:p-8">
              <div className="flex min-h-12 items-center gap-3 rounded-2xl border border-[#293B4A]/[0.11] bg-[#F0EDE6] px-4 py-3">
                <span aria-hidden="true" className="text-sm text-[#718096]">⌑</span>
                <p className="min-w-0 truncate text-sm font-extrabold text-[#00A99E]">tujoyeria.com</p>
                <span className="ml-auto shrink-0 rounded-full bg-[#F0E8DA] px-2.5 py-1 text-[10px] font-bold text-[#92734B]">Próximamente · Profesional y Empresarial</span>
              </div>
              <div className="mt-7 flex items-center gap-3">
                <div className="flex size-11 items-center justify-center rounded-2xl bg-[#F0E8DA] text-[#92734B]"><Globe2 className="size-5" aria-hidden="true" /></div>
                <span className="text-xs font-extrabold uppercase tracking-[.16em] text-[#92734B]"></span>
              </div>
              <h3 className="mt-4 text-2xl font-black tracking-tight text-[#182838] sm:text-3xl">Con tu dominio</h3>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#687887] sm:text-base">Estamos preparando esta modalidad para que tu catálogo funcione con un dominio propio, como www.tujoyeria.com, conectado a la gestión de AURUM LAB. Estará disponible para el plan Profesional y tendrá un beneficio especial en Empresarial: los primeros 10 clientes de este plan (US$49/mes) recibirán el dominio sin costo mientras mantengan activa su suscripción. En Profesional, el dominio se contrata y renueva con el proveedor, con pago anual. La configuración inicial prevista para esta modalidad es de US$35, en un solo pago. La activaremos cuando terminemos de validar la configuración técnica de dominios y certificados. Por ahora, no solicites esta modalidad desde el formulario de integración en web existente.</p>
              <ul className="mt-5 space-y-3 text-sm leading-6 text-[#293B4A]">
                <li className="flex gap-3"><Sparkles className="mt-1 size-4 shrink-0 text-[#92734B]" aria-hidden="true" />Plan Profesional: dominio contratado y renovado por ti, con pago anual al proveedor.</li>
                <li className="flex gap-3"><Sparkles className="mt-1 size-4 shrink-0 text-[#92734B]" aria-hidden="true" />Plan Empresarial: dominio gratis para los primeros 10 clientes mientras mantengan activa su suscripción de US$49/mes.</li>
                <li className="flex gap-3"><Sparkles className="mt-1 size-4 shrink-0 text-[#92734B]" aria-hidden="true" />Sin mensualidad adicional de AURUM LAB por usar tu dominio.</li>
              </ul>

            </article>

          </div>
        </div>
      </section>

      <section className="border-y border-[#293B4A]/[0.11] bg-white">
        <div className="mx-auto grid max-w-[1240px] gap-8 px-5 py-14 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:px-12">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[.2em] text-[#00A99E]">Pensado para el trabajo joyero</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight">Tu catálogo conectado a la gestión de tu taller.</h2>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="flex gap-3"><ShieldCheck className="mt-1 size-5 shrink-0 text-[#00A99E]" aria-hidden="true" /><div><h3 className="font-bold">Una gestión centralizada</h3><p className="mt-1 text-sm leading-6 text-[#687887]">Organiza productos y colecciones desde AURUM LAB.</p></div></div>
            <div className="flex gap-3"><Gem className="mt-1 size-5 shrink-0 text-[#92734B]" aria-hidden="true" /><div><h3 className="font-bold">Presentación de tus joyas</h3><p className="mt-1 text-sm leading-6 text-[#687887]">Da visibilidad a tus fotografías y piezas.</p></div></div>
            <div className="flex gap-3"><Cloud className="mt-1 size-5 shrink-0 text-[#182838]" aria-hidden="true" /><div><h3 className="font-bold">Un enlace para compartir</h3><p className="mt-1 text-sm leading-6 text-[#687887]">Comparte el catálogo en tus canales digitales.</p></div></div>
            <div className="flex gap-3"><Globe2 className="mt-1 size-5 shrink-0 text-[#00A99E]" aria-hidden="true" /><div><h3 className="font-bold">Opciones para crecer</h3><p className="mt-1 text-sm leading-6 text-[#687887]">Integra tu catálogo en tu web y administra productos y colecciones desde un solo lugar.</p></div></div>
          </div>
        </div>
      </section>

      <section aria-labelledby="faq-title" className="mx-auto max-w-[1000px] px-5 py-16 sm:px-8 sm:py-20">
        <div className="max-w-2xl"><p className="text-xs font-extrabold uppercase tracking-[.2em] text-[#00A99E]">Preguntas frecuentes</p><h2 id="faq-title" className="mt-3 text-3xl font-black tracking-tight">Lo que necesitas saber sobre AURUM CATÁLOGO.</h2></div>
        <div className="mt-8 divide-y divide-slate-200 border-y border-[#293B4A]/[0.11]">
          {faqs.map(({ q, a }) => <details key={q} className="group py-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-bold text-[#182838] marker:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00C2B5]"><span>{q}</span><span aria-hidden="true" className="text-xl text-[#92734B] transition-transform group-open:rotate-45">+</span></summary><p className="max-w-3xl pt-3 pr-8 text-sm leading-7 text-[#687887]">{a}</p></details>)}
        </div>
        <div className="mt-10 rounded-2xl border border-[#C5A36B]/40 bg-[#F0E8DA] p-5 text-sm leading-6 text-[#293B4A] sm:p-6">
          <strong className="block text-[#182838]">Información importante</strong>
          El catálogo público está disponible en los planes Emprendedor, Taller y Profesional. Puedes solicitar la instalación en una web existente con los planes Taller (US$9/mes) y Profesional (US$24/mes); la configuración inicial cuesta US$35, por única vez. AURUM LAB revisará el sitio y coordinará la instalación y las pruebas antes de confirmar la entrega. La modalidad con dominio propio continúa en preparación. En Profesional, el dominio tendrá costo anual a cargo del cliente; en Empresarial (US$49/mes), los primeros 10 clientes recibirán el dominio gratis mientras mantengan activa su suscripción. La publicación de un catálogo no significa que los pagos online estén habilitados.
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#293B4A]/[0.11] pt-8">
          <div><h2 className="text-xl font-extrabold">Empieza con tu catálogo digital.</h2><p className="mt-1 text-sm text-[#687887]">Disponible en AURUM LAB para planes Taller y Profesional.</p></div>
          <Link to="/auth" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#182838] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#293B4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00C2B5] focus-visible:ring-offset-2">Acceder a AURUM LAB <ArrowRight className="size-4" aria-hidden="true" /></Link>
        </div>
      </section>
    </main>
  );
}
