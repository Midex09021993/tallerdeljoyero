import { Link, createFileRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";

function LegalLayout({ eyebrow, title, updated, intro, children }: { eyebrow: string; title: string; updated: string; intro: string; children: ReactNode }) {
  return (
    <main className="min-h-screen bg-[#f7f7f5] text-[#17232d]">
      <header className="border-b border-[#d9d2c2] bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <Link to="/" className="flex items-center gap-3" aria-label="AURUM LAB, inicio">
            <img src="/brand/aurum-symbol.svg" alt="" width="38" height="38" />
            <span className="text-lg font-extrabold tracking-tight">AURUM<span className="text-[#ad8734]"> LAB</span></span>
          </Link>
          <Link to="/precios" className="text-xs font-semibold text-[#806321] transition hover:text-[#b18a22]">Planes y precios</Link>
        </div>
      </header>
      <article className="mx-auto max-w-4xl px-5 py-12 sm:px-8 sm:py-16">
        <p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#9a7833]">{eyebrow}</p>
        <h1 className="mt-3 font-serif text-4xl font-semibold tracking-tight text-[#17232d] sm:text-5xl">{title}</h1>
        <p className="mt-3 text-xs text-[#777168]">Última actualización: {updated}</p>
        <p className="mt-8 max-w-3xl text-base leading-8 text-[#4e5b61]">{intro}</p>
        <div className="mt-10 space-y-8 text-sm leading-7 text-[#46535a] [&_h2]:mb-2 [&_h2]:font-serif [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-[#17232d] [&_a]:font-semibold [&_a]:text-[#8a6822] [&_a]:underline [&_a]:underline-offset-4 [&_li]:ml-5 [&_li]:list-disc">
          {children}
        </div>
      </article>
      <footer className="border-t border-[#d9d2c2] bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-5 py-6 text-xs text-[#777168] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span>© {new Date().getFullYear()} AURUM LAB · Taller del Joyero</span>
          <nav aria-label="Información legal" className="flex flex-wrap gap-x-5 gap-y-2">
            <Link to="/privacidad">Privacidad</Link><Link to="/terminos">Condiciones</Link><Link to="/reembolsos">Reembolsos</Link>
          </nav>
        </div>
      </footer>
    </main>
  );
}

export const Route = createFileRoute("/privacidad")({
  head: () => ({ meta: [{ title: "Política de privacidad | AURUM LAB" }, { name: "description", content: "Conoce cómo AURUM LAB recopila, utiliza, protege y conserva tus datos personales." }, { name: "robots", content: "index, follow" }] }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return <LegalLayout eyebrow="Transparencia y confianza" title="Política de privacidad" updated="22 de diciembre de 2026" intro="Esta política explica cómo AURUM LAB, plataforma operada bajo la marca Taller del Joyero, trata los datos personales de las personas que visitan el sitio, crean una cuenta o utilizan sus herramientas y servicios.">
    <section><h2>1. Responsable del tratamiento</h2><p>AURUM LAB es un servicio digital de Taller del Joyero. El titular del servicio es responsable del tratamiento de los datos personales descrito en esta política. La identidad legal completa y el domicilio del titular se informarán en la documentación contractual y de facturación aplicable. Para consultas generales puede utilizarse <a href="mailto:noreply@tallerdeljoyero.com">noreply@tallerdeljoyero.com</a>.</p></section>
    <section><h2>2. Datos que podemos tratar</h2><ul><li>Datos de identificación y contacto, como nombre, correo, teléfono, país y datos del taller o empresa.</li><li>Datos de cuenta, autenticación, preferencias y configuración.</li><li>Información que el usuario incorpora a la plataforma: clientes, productos, catálogos, pedidos, diseños, archivos y contenido de trabajo.</li><li>Datos técnicos y de uso, como dirección IP, dispositivo, navegador, registros de seguridad y actividad dentro del servicio.</li><li>Información de suscripción y estado de pago. Los datos completos de tarjeta se procesan en la plataforma del proveedor de pagos y no deben enviarse a AURUM LAB por correo o formularios.</li></ul></section>
    <section><h2>3. Finalidades</h2><p>Tratamos los datos para crear y administrar cuentas; prestar las funciones contratadas; alojar y mostrar catálogos y archivos según la configuración del usuario; gestionar soporte, seguridad y prevención del fraude; administrar suscripciones y pagos; cumplir obligaciones legales; y mejorar el funcionamiento, rendimiento y experiencia del servicio.</p></section>
    <section><h2>4. Base y consentimiento</h2><p>El tratamiento se realiza, según corresponda, para ejecutar la relación contractual o medidas solicitadas antes de contratar, cumplir obligaciones legales, atender intereses legítimos de seguridad y operación, o sobre la base del consentimiento cuando sea requerido. Cuando el tratamiento dependa del consentimiento, este podrá retirarse sin afectar la licitud del tratamiento anterior.</p></section>
    <section><h2>5. Proveedores y transferencias</h2><p>Para operar el servicio podemos utilizar proveedores tecnológicos de alojamiento, infraestructura, autenticación, almacenamiento, comunicaciones y procesamiento de pagos. Entre ellos se encuentra Supabase para servicios de infraestructura de datos y Paddle para el procesamiento de pagos y la venta como Merchant of Record cuando corresponda. Estos proveedores pueden tratar datos desde otros países, con las salvaguardas contractuales y legales aplicables.</p></section>
    <section><h2>6. Conservación y seguridad</h2><p>Conservamos los datos durante el tiempo necesario para prestar el servicio, mantener la cuenta, atender reclamaciones y cumplir obligaciones legales. Aplicamos medidas técnicas y organizativas razonables para proteger la información; ningún sistema conectado a Internet puede garantizar seguridad absoluta. El usuario debe mantener la confidencialidad de sus credenciales y utilizar permisos de acceso adecuados.</p></section>
    <section><h2>7. Derechos de las personas</h2><p>El titular de los datos puede ejercer los derechos que reconozca la normativa aplicable, incluidos acceso, rectificación, cancelación o supresión y oposición, así como solicitar información sobre el tratamiento. Las solicitudes deben identificar la cuenta y el derecho que se desea ejercer. Podremos solicitar información razonable para verificar la identidad antes de responder.</p></section>
    <section><h2>8. Cookies y tecnologías similares</h2><p>El sitio puede utilizar almacenamiento local, cookies o tecnologías necesarias para mantener sesiones, recordar preferencias, proteger la plataforma y medir el uso. La desactivación de tecnologías esenciales puede impedir el funcionamiento de determinadas características.</p></section>
    <section><h2>9. Menores</h2><p>AURUM LAB está dirigido a personas y negocios que pueden contratar servicios profesionales. No está diseñado para recopilar deliberadamente datos de menores sin la intervención y autorización que exija la ley.</p></section>
    <section><h2>10. Cambios y contacto</h2><p>Podemos actualizar esta política para reflejar cambios legales, técnicos u operativos. Publicaremos la versión vigente en esta página e indicaremos su fecha de actualización. Para consultas relacionadas con privacidad, escribe a <a href="mailto:noreply@tallerdeljoyero.com">noreply@tallerdeljoyero.com</a>.</p></section>
  </LegalLayout>;
}
