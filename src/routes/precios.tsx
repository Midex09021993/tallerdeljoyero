import { Link, createFileRoute } from "@tanstack/react-router";
import { PlanesPreciosAurum } from "@/components/PlanesPreciosAurum";

export const Route = createFileRoute("/precios")({
  head: () => ({ meta: [{ title: "Planes y precios de AURUM LAB | Suscripciones" }, { name: "description", content: "Conoce los planes Emprendedor, Taller, Profesional y Empresarial de AURUM LAB." }, { name: "robots", content: "index, follow" }], links: [{ rel: "canonical", href: "https://www.tallerdeljoyero.com/precios" }] }),
  component: PricingPage,
});

function PricingPage() {
  return <main className="min-h-screen bg-[#f7f7f5] text-[#17232d]">
    <header className="border-b border-[#d9d2c2] bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8"><Link to="/" className="flex items-center gap-3"><img src="/brand/aurum-symbol.svg" alt="" width="38" height="38"/><span className="text-lg font-extrabold">AURUM<span className="text-[#ad8734]"> LAB</span></span></Link><Link to="/auth" className="rounded-xl bg-[#c6a45d] px-4 py-2.5 text-xs font-bold text-[#17232d] transition hover:bg-[#dec27e]">Crear mi cuenta</Link></div></header>
    <PlanesPreciosAurum />
    <footer className="border-t border-[#d9d2c2] bg-white"><nav aria-label="Información legal" className="mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-3 px-5 py-7 text-xs text-[#756b5b] sm:px-8"><Link to="/privacidad">Política de privacidad</Link><Link to="/terminos">Condiciones de servicio</Link><Link to="/reembolsos">Política de reembolsos</Link><Link to="/libro-reclamaciones">Libro de reclamaciones</Link><Link to="/">Volver al inicio</Link></nav></footer>
  </main>;
}
