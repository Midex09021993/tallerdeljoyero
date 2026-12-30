import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Cloud, Globe2, Gem, ShieldCheck, Sparkles } from "lucide-react";
import { PlanesPreciosAurum } from "@/components/PlanesPreciosAurum";
import { useQuery } from "@tanstack/react-query";
import { supabasePublic } from "@/integrations/supabase/client";

const faqs = [
  { q: "¿Necesito tener una página web para usar AURUM CATÁLOGO?", a: "No. Puedes comenzar con el catálogo público alojado en AURUM LAB y compartir su enlace con tus clientes." },
  { q: "¿Puedo compartir mi catálogo por WhatsApp?", a: "Sí. El catálogo público permite compartir el enlace y recibir consultas de clientes por los canales de contacto configurados." },
  { q: "¿En qué planes está incluido el catálogo?", a: "AURUM CATÁLOGO está incluido en todos los planes: Emprendedor, Taller, Profesional y Empresarial. Lo que cambia entre planes es la cantidad de productos que puedes publicar y las modalidades disponibles, como el uso de un dominio propio." },
  { q: "¿Puedo integrar el catálogo en mi página actual?", a: "Sí. Puedes solicitar la integración desde Catálogo si tienes el plan Taller, Profesional o Empresarial. Nuestro equipo te acompaña en la integración y puesta en marcha, previa revisión técnica de tu sitio. AURUM LAB revisará tu web, coordinará los accesos técnicos necesarios y realizará la instalación y las pruebas contigo. La fecha de entrega se confirma después de revisar el sitio." },
  { q: "¿Cómo obtengo un dominio propio para mi catálogo?", a: "El dominio propio está disponible en el plan Profesional según sus condiciones. Además, durante una promoción temporal de 30 días desde su activación, los clientes del plan Taller podrán contratarlo por separado. El dominio se cotiza y se paga por separado. El registro es por 1 año, con renovación anual, cuyo costo también asume el cliente. AURUM LAB acompaña la configuración. La promoción no incluye plantillas personalizadas ni cambia las capacidades del plan Taller. Las plantillas personalizadas corresponden al plan Profesional. Si AURUM LAB gestiona el registro, informaremos el precio y las condiciones antes de contratar; el registro y la eventual transferencia estarán sujetos a los requisitos del proveedor." },
  { q: "¿El plan Profesional incluye plantillas personalizadas?", a: "Sí. Los clientes del plan Profesional pueden acceder a plantillas personalizadas para adaptar la presentación de su catálogo a la identidad visual de su joyería." },
  { q: "¿AURUM LAB me ayudará a posicionar mi dominio?", a: "Sí. Los clientes que conecten un dominio propio para su catálogo recibirán acompañamiento continuo con recomendaciones de SEO y GEO para fortalecer la presencia digital de su joyería y facilitar que buscadores y motores de respuesta con inteligencia artificial comprendan su marca y sus productos. El acompañamiento no garantiza posiciones ni menciones específicas." },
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
            <h1 className="text-4xl font-black leading-[1.05] tracking-[-.04em] sm:text-5xl lg:text-6xl">Tu joyería merece un catálogo a su altura.</h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-slate-200 sm:text-lg sm:leading-8">
              Exhibe tus joyas y colecciones con una presentación profesional, conecta con tus clientes y gestiona cada pieza fácilmente desde AURUM LAB.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/auth" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#00C2B5] px-6 py-3 text-sm font-extrabold text-[#182838] shadow-lg shadow-black/15 transition hover:-translate-y-0.5 hover:bg-[#20D4C8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#182838]">
                Crear mi catálogo <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <a href="#modalidades" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/25 px-6 py-3 text-sm font-bold text-white transition hover:border-white/60 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                Conocer modalidades
              </a>
            </div>
            <p className="mt-4 text-xs leading-5 text-slate-300">AURUM CATÁLOGO está incluido en los cuatro planes. Cada plan tiene un límite de productos publicables; el dominio propio está disponible desde Profesional.</p>
          </div>
        </div>
      </section>

      <PlanesPreciosAurum />

      <section id="modalidades" aria-labelledby="formatos-title" className="relative border-b border-[#293B4A]/[0.11] bg-[#EAE6DE] px-5 py-12 sm:px-8 sm:py-16 lg:px-12">
        <div className="mx-auto max-w-[1240px]">
          <div className="mx-auto mb-8 max-w-3xl text-center">
            <p className="text-xs font-extrabold uppercase tracking-[.22em] text-[#00A99E]">Tu joyería merece su propio espacio</p>
            <h2 id="formatos-title" className="mt-3 text-3xl font-black tracking-tight text-[#182838] sm:text-4xl">Un catálogo digital. La dirección que mejor va con tu marca.</h2>
            <p className="mt-3 text-base leading-7 text-[#687887]">Elige dónde quieres mostrar tu catálogo: en AURUM LAB, en tu web actual o con tu propio dominio.</p>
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
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#687887] sm:text-base">Publica tus joyas en AURUM LAB y comparte tu catálogo con tus clientes.</p>
              <ul className="mt-5 space-y-3 text-sm leading-6 text-[#293B4A]">
                <li className="flex gap-3"><Check className="mt-1 size-4 shrink-0 text-[#00A99E]" aria-hidden="true" />Actívalo desde tu cuenta.</li>
                <li className="flex gap-3"><Check className="mt-1 size-4 shrink-0 text-[#00A99E]" aria-hidden="true" />Muestra tus productos y colecciones.</li>
                <li className="flex gap-3"><Check className="mt-1 size-4 shrink-0 text-[#00A99E]" aria-hidden="true" />Actualiza tu catálogo desde un solo lugar.</li>
              </ul>
              <div className="mt-7 border-t border-[#293B4A]/[0.08] pt-5"><p className="text-xs font-semibold text-[#687887]">Incluido en todos los planes: Emprendedor, Taller, Profesional y Empresarial.</p></div>
            </article>

            <article className="group rounded-[28px] border border-white bg-white p-6 shadow-[0_18px_50px_rgba(23,43,64,.08)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_60px_rgba(23,43,64,.13)] sm:p-8">
              <div className="flex min-h-12 items-center gap-3 rounded-2xl border border-[#293B4A]/[0.11] bg-[#F0EDE6] px-4 py-3">
                <span aria-hidden="true" className="text-sm text-[#718096]">⌑</span>
                <p className="min-w-0 truncate text-sm font-extrabold text-[#182838]">tuweb.com/catalogo</p>
                <span className="ml-auto shrink-0 rounded-full bg-[#E8F5EE] px-2.5 py-1 text-[10px] font-bold text-[#18794e]">Taller · Profesional · Empresarial</span>
              </div>
              <div className="mt-7 flex items-center gap-3">
                <div className="flex size-11 items-center justify-center rounded-2xl bg-[#EAE6DE] text-[#182838]"><Globe2 className="size-5" aria-hidden="true" /></div>
                <span className="text-xs font-extrabold uppercase tracking-[.16em] text-[#182838]"></span>
              </div>
              <h3 className="mt-4 text-2xl font-black tracking-tight text-[#182838] sm:text-3xl">En tu web</h3>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#687887] sm:text-base">Integramos tu catálogo dentro de la página web que tu joyería ya tiene. Disponible en los planes Taller, Profesional y Empresarial. Nuestro equipo te acompaña durante la integración y puesta en marcha para que tu catálogo quede conectado y listo para compartir.</p>
              <ul className="mt-5 space-y-3 text-sm leading-6 text-[#293B4A]">
                <li className="flex gap-3"><Check className="mt-1 size-4 shrink-0 text-[#00A99E]" aria-hidden="true" />Tu catálogo aparece dentro de tu web.</li>
                <li className="flex gap-3"><Check className="mt-1 size-4 shrink-0 text-[#00A99E]" aria-hidden="true" />Mantiene el estilo de tu página.</li>
                <li className="flex gap-3"><Check className="mt-1 size-4 shrink-0 text-[#00A99E]" aria-hidden="true" />Gestiona tus productos desde AURUM LAB.</li>
              </ul>
              <div className="mt-7 border-t border-[#293B4A]/[0.08] pt-5"><p className="text-xs font-semibold text-[#687887]">Disponible en Taller, Profesional y Empresarial. Acompañamiento de integración y puesta en marcha incluido.</p></div>
            </article>
            <article className="group rounded-[28px] border border-white bg-white p-6 shadow-[0_18px_50px_rgba(23,43,64,.08)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_60px_rgba(23,43,64,.13)] sm:p-8">
              <div className="flex min-h-12 items-center gap-3 rounded-2xl border border-[#293B4A]/[0.11] bg-[#F0EDE6] px-4 py-3">
                <span aria-hidden="true" className="text-sm text-[#718096]">⌑</span>
                <p className="min-w-0 truncate text-sm font-extrabold text-[#00A99E]">tujoyeria.com</p>
                <span className="ml-auto shrink-0 rounded-full bg-[#E8F5EE] px-2.5 py-1 text-[10px] font-bold text-[#18794e]">Disponible desde Profesional</span>
              </div>
              <div className="mt-7 flex items-center gap-3">
                <div className="flex size-11 items-center justify-center rounded-2xl bg-[#F0E8DA] text-[#92734B]"><Globe2 className="size-5" aria-hidden="true" /></div>
                <span className="text-xs font-extrabold uppercase tracking-[.16em] text-[#92734B]"></span>
              </div>
              <h3 className="mt-4 text-2xl font-black tracking-tight text-[#182838] sm:text-3xl">Con tu dominio</h3>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#687887] sm:text-base">Conecta tu catálogo a una dirección propia, como www.tujoyeria.com, para que tus clientes accedan directamente a tus joyas. Sigue administrando productos, colecciones y contenido desde AURUM LAB. Disponible en los planes Profesional y Empresarial, previa solicitud y validación técnica.</p>
              <ul className="mt-5 space-y-3 text-sm leading-6 text-[#293B4A]">
                <li className="flex gap-3"><Sparkles className="mt-1 size-4 shrink-0 text-[#92734B]" aria-hidden="true" />Disponible desde Profesional. La conexión no añade una mensualidad al plan; solo se paga el registro y la renovación del dominio.</li>
                <li className="flex gap-3"><Sparkles className="mt-1 size-4 shrink-0 text-[#92734B]" aria-hidden="true" />Administra tus productos, colecciones y contenido desde AURUM LAB, conservando la dirección de tu propia marca.</li>
                <li className="flex gap-3"><Sparkles className="mt-1 size-4 shrink-0 text-[#92734B]" aria-hidden="true" /><span><strong>Activa la identidad digital de tu joyería.</strong> Nuestro equipo te acompaña en la conexión y puesta en marcha de tu dominio para que tu catálogo tenga una dirección propia. Puedes adquirir el dominio con AURUM LAB o con tu proveedor de preferencia. Si AURUM LAB gestiona el registro, te informaremos el precio anual y las condiciones; el dominio se registra a nombre de AURUM LAB mientras gestionamos el servicio y podrás solicitar su entrega y transferencia si finalizas el servicio.</span></li>
              </ul>
              <div className="mt-7 border-t border-[#293B4A]/[0.08] pt-5"><p className="text-xs font-semibold text-[#687887]">Disponible en Profesional y Empresarial. Acompañamiento para conectar y poner en marcha tu dominio.</p></div>
            </article>

          </div>
        </div>
      </section>

      <section className="border-y border-[#293B4A]/[0.11] bg-white">
        <div className="mx-auto grid max-w-[1240px] gap-8 px-5 py-14 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:px-12">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[.2em] text-[#00A99E]">Pensado para el trabajo joyero</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight">Administra todo desde AURUM LAB.</h2>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="flex gap-3"><ShieldCheck className="mt-1 size-5 shrink-0 text-[#00A99E]" aria-hidden="true" /><div><h3 className="font-bold">Una gestión centralizada</h3><p className="mt-1 text-sm leading-6 text-[#687887]">Organiza productos y colecciones desde AURUM LAB.</p></div></div>
            <div className="flex gap-3"><Gem className="mt-1 size-5 shrink-0 text-[#92734B]" aria-hidden="true" /><div><h3 className="font-bold">Presentación de tus joyas</h3><p className="mt-1 text-sm leading-6 text-[#687887]">Da visibilidad a tus fotografías y piezas.</p></div></div>
            <div className="flex gap-3"><Cloud className="mt-1 size-5 shrink-0 text-[#182838]" aria-hidden="true" /><div><h3 className="font-bold">Un enlace para compartir</h3><p className="mt-1 text-sm leading-6 text-[#687887]">Comparte el catálogo en tus canales digitales.</p></div></div>
            <div className="flex gap-3"><Globe2 className="mt-1 size-5 shrink-0 text-[#00A99E]" aria-hidden="true" /><div><h3 className="font-bold">Opciones para crecer</h3><p className="mt-1 text-sm leading-6 text-[#687887]">Elige cómo quieres compartir tu catálogo.</p></div></div>
          </div>
        </div>
      </section>

      <ComunidadDestacada />

      <section aria-labelledby="faq-title" className="mx-auto max-w-[1000px] px-5 py-16 sm:px-8 sm:py-20">
        <div className="max-w-2xl"><p className="text-xs font-extrabold uppercase tracking-[.2em] text-[#00A99E]">Preguntas frecuentes</p><h2 id="faq-title" className="mt-3 text-3xl font-black tracking-tight">Lo que necesitas saber sobre AURUM CATÁLOGO.</h2></div>
        <div className="mt-8 divide-y divide-slate-200 border-y border-[#293B4A]/[0.11]">
          {faqs.map(({ q, a }) => <details key={q} className="group py-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-bold text-[#182838] marker:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00C2B5]"><span>{q}</span><span aria-hidden="true" className="text-xl text-[#92734B] transition-transform group-open:rotate-45">+</span></summary><p className="max-w-3xl pt-3 pr-8 text-sm leading-7 text-[#687887]">{a}</p></details>)}
        </div>
        <div className="mt-10 rounded-2xl border border-[#C5A36B]/40 bg-[#F0E8DA] p-5 text-sm leading-6 text-[#293B4A] sm:p-6">
          <strong className="block text-[#182838]">Información importante</strong>
          AURUM CATÁLOGO está incluido en los cuatro planes: Emprendedor, Taller, Profesional y Empresarial. Cada plan tiene un límite de productos publicables según sus capacidades. La integración dentro de una web existente está disponible en Taller, Profesional y Empresarial, con acompañamiento de nuestro equipo para su puesta en marcha. El dominio propio para AURUM CATÁLOGO está disponible desde Profesional; su conexión no añade una mensualidad al plan. El registro y la renovación del dominio se gestionan según las condiciones del proveedor, y nuestro equipo te acompaña durante la conexión y configuración. Puedes comprar el dominio a AURUM LAB o a tu proveedor preferido. Si AURUM LAB gestiona el registro, te informaremos previamente el precio anual y las condiciones; el dominio se registra a nombre de AURUM LAB mientras gestionamos el servicio y podrás solicitar su entrega y transferencia si finalizas el servicio. La activación requiere solicitud y validación técnica. Los clientes con dominio propio reciben acompañamiento continuo en SEO y GEO. El plan Profesional incluye plantillas personalizadas para adaptar el catálogo a la identidad visual de cada joyería. La publicación del catálogo no habilita pagos online.
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#293B4A]/[0.11] pt-8">
          <div><h2 className="text-xl font-extrabold">Empieza con tu catálogo digital.</h2><p className="mt-1 text-sm text-[#687887]">AURUM CATÁLOGO está incluido en todos los planes, con límites de publicación según el plan. Puedes comenzar sin dominio propio y solicitar uno desde Profesional.</p></div>
          <Link to="/auth" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#182838] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#293B4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00C2B5] focus-visible:ring-offset-2">Acceder a AURUM LAB <ArrowRight className="size-4" aria-hidden="true" /></Link>
        </div>
      </section>
    </main>
  );
}


type JoyeríaComunidad = {
  participante_id: string;
  nombre: string;
  descripcion: string | null;
  slug: string | null;
  catalogo_visible: boolean;
  catalogo_dominio?: string | null;
  productos_publicados: number;
  identidad_nombre: string | null;
  identidad_logo: string | null;
  identidad_ciudad: string | null;
  identidad_pais: string | null;
};

function ComunidadDestacada() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "320px 0px" },
    );

    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  const { data = [], isLoading, isError } = useQuery({
    queryKey: ["aurum-catalogo-comunidad-destacada"],
    enabled: visible,
    queryFn: async () => {
      const { data, error } = await (supabasePublic as any).rpc("obtener_directorio_comunidad_publica_ranking");
      if (error) throw error;
      return ((data ?? []) as JoyeríaComunidad[])
        .filter((item) => item.catalogo_visible && Boolean(item.slug) && item.productos_publicados >= 3)
        .slice(0, 3);
    },
    staleTime: 60_000,
    retry: 1,
  });

  return (
    <section ref={sectionRef} aria-labelledby="comunidad-destacada-title" className="border-y border-[#293B4A]/[0.11] bg-white px-5 py-14 sm:px-8 sm:py-18 lg:px-12">
      <div className="mx-auto max-w-[1240px]">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-extrabold uppercase tracking-[.2em] text-[#00A99E]">Comunidad AURUM LAB</p>
            <h2 id="comunidad-destacada-title" className="mt-3 text-3xl font-black tracking-tight text-[#182838] sm:text-4xl">Joyerías que ya muestran su trabajo.</h2>
            <p className="mt-3 text-sm leading-7 text-[#687887] sm:text-base">Conoce talleres y joyerías reales de nuestra comunidad y descubre cómo presentan sus colecciones con AURUM CATÁLOGO.</p>
          </div>
          <Link to="/directorio" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#b9954b] px-5 py-3 text-sm font-bold text-[#755a20] transition hover:bg-[#f8f1e2]">Explorar la comunidad <ArrowRight className="size-4" aria-hidden="true" /></Link>
        </div>
        {!visible || isLoading ? (
          <div className="mt-8 grid gap-4 sm:grid-cols-3">{[0, 1, 2].map((item) => <div key={item} className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-[#F8F7F4]" />)}</div>
        ) : isError ? (
          <p className="mt-8 rounded-xl border border-slate-200 bg-[#F8F7F4] p-5 text-sm text-[#687887]">La comunidad está disponible en el directorio público.</p>
        ) : data.length > 0 ? (
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {data.map((item) => {
              const name = item.identidad_nombre?.trim() || item.nombre;
              const location = [item.identidad_ciudad, item.identidad_pais].filter(Boolean).join(" · ");
              const href = item.catalogo_dominio ? `https://${item.catalogo_dominio}/` : `/${encodeURIComponent(item.slug || "")}`;
              return (
                <article key={item.participante_id} className="flex min-w-0 items-center gap-4 rounded-2xl border border-[#293B4A]/[0.11] bg-[#F8F7F4] p-5 transition hover:border-[#b9954b]">
                  {item.identidad_logo ? <img src={item.identidad_logo} alt={`Logo de ${name}`} width={64} height={64} loading="lazy" decoding="async" className="size-16 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-2" /> : <div className="grid size-16 shrink-0 place-items-center rounded-xl border border-[#d8c79f] bg-white text-lg font-bold text-[#92734B]">{name.slice(0, 2).toLocaleUpperCase("es")}</div>}
                  <div className="min-w-0 flex-1"><h3 className="truncate font-bold text-[#182838]">{name}</h3><p className="mt-1 truncate text-xs text-[#687887]">{location || "Comunidad joyera"}</p><p className="mt-1 text-xs text-[#687887]">{item.productos_publicados} {item.productos_publicados === 1 ? "producto publicado" : "productos publicados"}</p><a href={href} target={item.catalogo_dominio ? "_blank" : undefined} rel={item.catalogo_dominio ? "noopener noreferrer" : undefined} className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#92734B] hover:underline">Ver catálogo <ArrowRight className="size-3.5" aria-hidden="true" /></a></div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="mt-8 text-sm text-[#687887]">Explora los talleres y joyerías que forman parte de nuestra comunidad.</p>
        )}
      </div>
    </section>
  );
}
