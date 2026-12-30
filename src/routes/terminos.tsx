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
            <Link to="/privacidad">Privacidad</Link><Link to="/terminos">Condiciones</Link><Link to="/reembolsos">Reembolsos</Link><Link to="/libro-reclamaciones">Libro de reclamaciones</Link>
          </nav>
        </div>
      </footer>
    </main>
  );
}

export const Route = createFileRoute("/terminos")({
  head: () => ({ meta: [{ title: "Condiciones de servicio | AURUM LAB" }, { name: "description", content: "Condiciones de uso, suscripción y contratación de los servicios AURUM LAB." }, { name: "robots", content: "index, follow" }], links: [{ rel: "canonical", href: "https://www.tallerdeljoyero.com/terminos" }] }),
  component: TermsPage,
});

function TermsPage() {
  return <LegalLayout eyebrow="Condiciones de contratación" title="Condiciones de servicio" updated="26 de diciembre de 2026" intro="Estas condiciones regulan el acceso y uso de AURUM LAB, una plataforma digital para talleres y profesionales de la joyería. Al crear una cuenta o utilizar una función de pago, el usuario acepta las condiciones aplicables.">
    <section><h2>1. Identificación del servicio</h2><p>AURUM LAB es una plataforma digital para talleres y profesionales de la joyería, bajo la marca Taller del Joyero. La información aplicable a cada contratación se muestra en el proceso de compra y en los comprobantes correspondientes.</p></section>
    <section><h2>2. Cuenta y uso permitido</h2><p>El usuario debe proporcionar información veraz, mantener sus credenciales seguras y utilizar la plataforma conforme a la ley. Es responsable de las personas a las que concede acceso y del contenido que incorpora. No debe utilizar el servicio para actividades ilícitas, vulnerar derechos de terceros, interferir con la seguridad o intentar acceder a cuentas o datos ajenos.</p></section>
    <section><h2>3. Servicios y planes</h2><p>Las funciones disponibles dependen del plan contratado y de las características publicadas en la página de <Link to="/precios">planes y precios</Link>. El plan Emprendedor es gratuito. Los planes Taller, Profesional y Empresarial son de pago. Las capacidades, límites y condiciones especiales se describen en la información comercial vigente y en el proceso de contratación.</p></section>
    <section><h2>4. Suscripciones, cobros y renovaciones</h2><p>Las suscripciones de pago se contratan por el periodo que se muestre en el checkout. Salvo que el checkout indique otra cosa, una suscripción se renueva automáticamente al finalizar cada periodo y se cobra el precio aplicable entonces, hasta que el usuario la cancele. El usuario puede gestionar la suscripción mediante las herramientas del proveedor de pagos o los canales que se indiquen en su confirmación de compra. Los cambios de plan, prorrateos, fechas efectivas y diferencias de precio se mostrarán en el proceso de cambio o serán comunicados antes de confirmar la operación.</p></section>
    <section><h2>5. Proveedor de pagos y Merchant of Record</h2><p>Los pagos de suscripciones se procesan mediante Paddle. Cuando Paddle actúa como Merchant of Record (MoR), Paddle es el vendedor registrado frente al cliente para esa transacción y gestiona el procesamiento del pago, los impuestos indirectos y los documentos de compra conforme a sus propias condiciones. AURUM LAB presta el servicio de software. La información del vendedor, los importes, moneda, impuestos y condiciones finales aplicables se muestran en el checkout y en el comprobante emitido por Paddle. El usuario también queda sujeto a los términos y políticas de Paddle aplicables a la compra.</p></section>
    <section><h2>6. Cancelación y cambios de plan</h2><p>El usuario puede solicitar la cancelación de su suscripción desde los medios habilitados. La cancelación detiene las renovaciones futuras; el acceso al plan de pago podrá mantenerse hasta el final del periodo ya abonado, salvo que se indique expresamente otra condición. Las consecuencias de una mejora o reducción de plan, incluidos los cambios de precio y capacidad, se informarán antes de confirmar el cambio.</p></section>
    <section><h2>7. Contenido y propiedad intelectual</h2><p>El usuario conserva los derechos que tenga sobre sus diseños, fotografías, catálogos y demás contenido. Concede a AURUM LAB únicamente los permisos técnicos necesarios para alojar, procesar, reproducir y mostrar ese contenido con el fin de prestar las funciones que el usuario solicita. La plataforma, su software, marca, interfaz y materiales propios pertenecen a sus respectivos titulares y no se transfieren por el uso del servicio.</p></section>
    <section><h2>8. Disponibilidad y soporte</h2><p>Trabajamos para mantener la plataforma disponible y segura, pero pueden producirse interrupciones por mantenimiento, incidencias, conectividad o servicios de terceros. Cuando sea razonablemente posible, procuraremos comunicar mantenimientos relevantes. El soporte se presta mediante los canales publicados en el sitio.</p></section>
    <section><h2>9. Suspensión y terminación</h2><p>Podemos restringir temporalmente el acceso cuando sea necesario para proteger la plataforma, investigar usos no permitidos, cumplir una obligación legal o atender un riesgo de seguridad. Cuando sea posible, informaremos al usuario y permitiremos subsanar la causa. La terminación no elimina obligaciones de pago ya devengadas ni derechos que deban subsistir por ley.</p></section>
    <section><h2>10. Responsabilidad y ley aplicable</h2><p>Estas condiciones se interpretan conforme a la legislación aplicable al titular y a la relación de consumo o empresarial correspondiente. Nada de lo aquí indicado limita derechos irrenunciables del consumidor ni excluye responsabilidades que legalmente no puedan excluirse. Las limitaciones permitidas se aplicarán únicamente en la medida autorizada por la ley.</p></section>
    <section><h2>11. Dominios gestionados por AURUM LAB</h2><p>Cuando el cliente solicite a AURUM LAB la gestión de un dominio para publicar su catálogo, AURUM LAB podrá tramitar su registro y administrar su configuración técnica. Durante la prestación del servicio, el registro del dominio se realizará a nombre de AURUM LAB. Antes de solicitar el registro, AURUM LAB informará al cliente sobre la disponibilidad del nombre elegido, la extensión, el precio aplicable y el coste de renovación anual. El coste del dominio y sus renovaciones es independiente del precio del plan y de cualquier cargo de configuración inicial que se informe por separado.</p><p>Los dominios se gestionan por periodos anuales y su continuidad depende de que se abone la renovación antes de la fecha de vencimiento. AURUM LAB comunicará al cliente la tarifa y las instrucciones de renovación con antelación razonable, según la información y los plazos disponibles del registrador. El cliente debe atender oportunamente los importes comunicados para evitar la expiración o pérdida del dominio.</p><p>Si el cliente cancela o termina su plan o deja de utilizar el servicio de AURUM LAB, podrá solicitar la entrega y transferencia del dominio para continuar utilizándolo por su cuenta. AURUM LAB colaborará con el procedimiento de transferencia y facilitará la información o autorizaciones que correspondan, siempre que el dominio siga vigente y la transferencia esté permitida por las reglas del registrador y del registro de la extensión. Cualquier coste externo obligatorio, bloqueo temporal, plazo técnico o requisito de verificación será informado al cliente y deberá cumplirse para completar la transferencia. La finalización del plan no implica por sí sola que el dominio se transfiera automáticamente; el cliente debe solicitarlo y coordinar el proceso antes de su vencimiento.</p><p>Si el cliente contrata el dominio directamente con un proveedor externo, la compra, titularidad registral, administración y renovación se rigen por las condiciones de ese proveedor. En ese caso, AURUM LAB solo realiza la conexión técnica solicitada y no administra el registro del dominio.</p></section>    <section><h2>12. Modificaciones y contacto</h2><p>Podremos actualizar estas condiciones por cambios del servicio o de la normativa. Los cambios relevantes se comunicarán por medios razonables y se aplicarán según la ley. Para consultas generales: <a href="mailto:fabricaciondigital@hotmail.com">fabricaciondigital@hotmail.com</a>.</p></section>
  </LegalLayout>;
}
