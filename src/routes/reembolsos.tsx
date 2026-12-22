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

export const Route = createFileRoute("/reembolsos")({
  head: () => ({ meta: [{ title: "Política de reembolsos | AURUM LAB" }, { name: "description", content: "Información para solicitar revisión de cobros y reembolsos de suscripciones AURUM LAB." }, { name: "robots", content: "index, follow" }] }),
  component: RefundsPage,
});

function RefundsPage() {
  return <LegalLayout eyebrow="Atención de compras" title="Política de reembolsos" updated="22 de diciembre de 2026" intro="Esta política explica cómo solicitar la revisión de un cobro relacionado con una suscripción de AURUM LAB. Se aplica sin perjuicio de los derechos obligatorios que correspondan al cliente según la legislación aplicable y de las condiciones de Paddle para la transacción.">
    <section><h2>1. Quién procesa el pago</h2><p>AURUM LAB es operado por FADILAB E.I.R.L. (RUC 20612717789). Los pagos de suscripciones se procesan mediante Paddle. Cuando Paddle actúa como Merchant of Record, Paddle gestiona la transacción y la solicitud de reembolso conforme a sus políticas y obligaciones legales. La confirmación de compra o recibo identifica la transacción y contiene los datos necesarios para localizarla.</p></section>
    <section><h2>2. Cómo solicitar una revisión</h2><ol className="list-decimal space-y-2 pl-5"><li>Localiza el correo de confirmación o recibo de Paddle.</li><li>Utiliza el enlace de soporte o gestión de compra incluido en ese recibo, cuando esté disponible.</li><li>Indica el correo utilizado en la compra, la fecha, el importe y el motivo de la solicitud. No envíes números completos de tarjeta, contraseñas ni códigos de seguridad.</li><li>Si el asunto está relacionado con el acceso o funcionamiento de AURUM LAB, contacta también con nuestro equipo para que podamos revisar el servicio.</li></ol></section>
    <section><h2>3. Casos que pueden ser revisados</h2><p>Podrán revisarse, entre otros, cobros duplicados, operaciones no reconocidas, errores de facturación, problemas relevantes de acceso o prestación del servicio y solicitudes amparadas por la normativa aplicable. Cada caso se evalúa con la información de la transacción y las condiciones legales y contractuales correspondientes.</p></section>
    <section><h2>4. Cancelar no es lo mismo que reembolsar</h2><p>La cancelación evita futuras renovaciones conforme a las condiciones de la suscripción. Por sí sola no implica la devolución automática de importes ya cobrados. Las solicitudes de devolución se revisan por separado, sin limitar los derechos irrenunciables del cliente.</p></section>
    <section><h2>5. Plazos y resultado</h2><p>El tiempo de evaluación y, si corresponde, de abono depende del proveedor de pago, el medio utilizado, la entidad financiera y la normativa aplicable. Si se aprueba una devolución, el importe se devolverá mediante el medio de pago original cuando sea posible. No se garantiza un plazo bancario específico.</p></section>
    <section><h2>6. Protección de derechos</h2><p>Nada en esta política limita los derechos de consumidores previstos en la legislación aplicable, incluidos los derechos que puedan corresponder ante servicios no prestados, cobros indebidos o incumplimientos. En caso de contradicción, prevalecerán las disposiciones legales obligatorias y las condiciones del proveedor de pagos que resulten aplicables.</p></section>
    <section><h2>7. Contacto</h2><p>Para incidencias de acceso o funcionamiento de AURUM LAB, escribe a <a href="mailto:noreply@tallerdeljoyero.com">noreply@tallerdeljoyero.com</a> e incluye una referencia de la compra, sin compartir datos sensibles de pago.</p></section>
  </LegalLayout>;
}
