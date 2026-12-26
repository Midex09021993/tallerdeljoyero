import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Gem, Info, ShieldCheck, Sparkles, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PLANES_DE_PAGO } from "@/lib/suscripcion-planes";

type Periodo = "mensual" | "anual";

type PlanTarjeta = {
  id: "emprendedor" | "taller" | "profesional" | "empresarial";
  nombre: string;
  descripcion: string;
  beneficios: readonly string[];
  capacidades: readonly string[];
  etiqueta?: string;
  estilo: "base" | "destacado" | "empresarial";
};

const planes: readonly PlanTarjeta[] = [
  {
    id: "emprendedor",
    nombre: "Emprendedor",
    descripcion: "Empieza a organizar tu actividad y descubre las herramientas de AURUM LAB.",
    beneficios: ["Calculadoras para el taller", "Visor 3D público", "Catálogo digital para tus joyas", "Acceso a herramientas públicas"],
    capacidades: ["Clientes, cotizaciones, pedidos y contratos", "Ventas y catálogo digital", "Visualizador y peso 3D y AURUM Render", "Mi Nube y AURUM Transfer", "Producción, inventario, compras y gestión de equipo", "Herramientas y calculadoras para joyeros"],
    etiqueta: "100 % gratis",
    estilo: "base",
  },
  {
    id: "taller",
    nombre: "Taller",
    descripcion: "Todo lo esencial para gestionar el trabajo diario de tu taller.",
    beneficios: ["Registro de clientes y cotizaciones", "Seguimiento de pedidos, ventas y contratos", "Catálogo digital para tus joyas", "Integración del catálogo en tu propia web", "Mi Nube", "Herramientas de gestión del taller"],
    capacidades: ["Todo lo esencial de Emprendedor", "Contratos y documentos comerciales", "Ventas y seguimiento de pedidos", "Catálogo digital con imágenes y vídeos", "Mi Nube para archivos del taller", "AURUM Transfer para compartir archivos"],
    estilo: "base",
  },
  {
    id: "profesional",
    nombre: "Profesional",
    descripcion: "Más capacidad y recursos para talleres que están creciendo.",
    beneficios: ["Todo lo incluido en Taller", "Mayor capacidad de catálogo", "Más espacio para guardar archivos", "Más carpetas en Mi Nube", "Mayor capacidad de operaciones comerciales"],
    capacidades: ["Funciones del plan Taller", "Visualizador y peso 3D", "AURUM Render para materiales, gemas y escenas", "Órdenes de producción, trabajos y piezas", "Inventario, materiales y compras", "Procesos especializados: casting y corte láser", "Dominio propio desde este plan"],
    etiqueta: "Más popular",
    estilo: "destacado",
  },
  {
    id: "empresarial",
    nombre: "Empresarial",
    descripcion: "Recursos ampliados para empresas, equipos y operaciones con varias sedes.",
    beneficios: ["Capacidades empresariales ampliadas", "Gestión de equipos y varias sedes", "Recursos para cada taller y operación", "Dominio gratis para los primeros 10 clientes mientras mantengan activa su suscripción, sujeto a condiciones de configuración"],
    capacidades: ["Funciones del plan Profesional", "Gestión de usuarios, roles y permisos", "Organización por áreas y sedes", "Seguimiento de producción y control de calidad", "Analítica e informes de operación", "Administración centralizada multi-sede", "Dominio incluido para los primeros 10 clientes, sujeto a condiciones"],
    etiqueta: "Para empresas",
    estilo: "empresarial",
  },
] as const;

const precios = Object.fromEntries(PLANES_DE_PAGO.map((p) => [p.planId, p])) as Record<
  string,
  (typeof PLANES_DE_PAGO)[number]
>;

export function PlanesPreciosAurum({ mostrarDominio = true }: { mostrarDominio?: boolean }) {
  const [periodo, setPeriodo] = useState<Periodo>("mensual");
  const [planDetalle, setPlanDetalle] = useState<PlanTarjeta | null>(null);
  const { data: cuotasPlanes } = useQuery({
    queryKey: ["capacidades-publicas-planes"],
    queryFn: async () => {
      const { data, error } = await supabase.from("aurum_plan_quotas").select("plan_id, carpetas_mi_nube_max, almacenamiento_mib, productos_catalogo_max");
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
    retry: false,
  });
  const formatoCantidad = (valor: number | null | undefined) => valor == null ? "Consultando" : valor < 0 ? "Sin límite" : String(valor);
  const formatoAlmacenamiento = (valor: number | null | undefined) => valor == null ? "Consultando" : valor < 0 ? "Sin límite" : valor >= 1024 ? `${Number((valor / 1024).toFixed(2))} GB` : `${valor} MB`;

  return (
    <section aria-labelledby="planes-precios-aurum-title" className="relative isolate overflow-hidden bg-[#f7f8fa] px-5 py-14 text-[#17232d] sm:px-8 sm:py-16 lg:px-12">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <span className="absolute left-[17%] top-10 text-sm text-[#d7bd70]">✦</span>
        <span className="absolute right-[8%] top-1/3 text-lg text-[#d7bd70]">✧</span>
        <span className="absolute bottom-12 left-[48%] text-xl text-[#d7bd70]">✦</span>
      </div>
      <div className="relative mx-auto max-w-[1344px]">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-[10px] font-extrabold uppercase tracking-[.24em] text-[#9a7833]">Planes para cada etapa</p>
          <h2 id="planes-precios-aurum-title" className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Planes y precios</h2>
          <p className="mt-3 text-sm leading-6 text-[#59666c] sm:text-base">Compara los planes y elige el ideal para tu taller.</p>
          <p className="mt-4 text-xs font-semibold text-[#45535d]">Precios en dólares estadounidenses (USD).</p>
          <p className="mt-1 text-xs text-[#75818a]">Elige tu periodo de pago y aprovecha los descuentos.</p>
          <div className="mx-auto mt-5 inline-flex flex-wrap justify-center gap-1 rounded-2xl border border-[#e0e4e7] bg-white p-1.5 shadow-[0_4px_14px_rgba(23,35,45,.06)]" role="group" aria-label="Periodo de facturación">
            <button type="button" onClick={() => setPeriodo("mensual")} aria-pressed={periodo === "mensual"} className={`min-h-10 rounded-xl px-4 py-2 text-xs font-bold transition ${periodo === "mensual" ? "bg-[#17232d] text-white shadow-sm" : "text-[#59666c] hover:bg-[#f1f3f4]"}`}>Mensual</button>
            <button type="button" onClick={() => setPeriodo("anual")} aria-pressed={periodo === "anual"} className={`min-h-10 rounded-xl px-4 py-2 text-xs font-bold transition ${periodo === "anual" ? "bg-[#17232d] text-white shadow-sm" : "text-[#59666c] hover:bg-[#f1f3f4]"}`}>Anual · 25 % menos</button>
          </div>
        </div>

        <div className="mt-9 grid items-stretch gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {planes.map((plan) => {
            const precioPlan = precios[plan.id];
            const precio = precioPlan ? precioPlan[periodo] : null;
            const destacado = plan.estilo === "destacado";
            const empresarial = plan.estilo === "empresarial";
            return (
              <article key={plan.id} role="button" tabIndex={0} aria-label={`Ver capacidades del plan ${plan.nombre}`} onClick={() => setPlanDetalle(plan)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setPlanDetalle(plan); } }} className={`group relative flex min-w-0 cursor-pointer flex-col rounded-[24px] border p-6 shadow-[0_12px_36px_rgba(23,35,45,.06)] transition duration-300 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c5a45b] ${destacado ? "border-[#c5a45b] bg-[#1d394a] text-white ring-2 ring-[#c5a45b]/70" : empresarial ? "border-[#d8c58f] bg-gradient-to-b from-white to-[#fffdf7] text-[#17232d]" : "border-[#e2e5e7] bg-white text-[#17232d]"}`}>
                {plan.etiqueta && <span className={`absolute -top-3 left-5 rounded-full px-3 py-1 text-[9px] font-extrabold uppercase tracking-[.13em] ${destacado ? "bg-[#d9ad24] text-[#30280f]" : empresarial ? "bg-[#17232d] text-[#e7cd82]" : "bg-[#079b78] text-white"}`}>{plan.etiqueta}</span>}
                <div className="flex min-h-7 items-center justify-between gap-2">
                  <span className={`text-[10px] font-bold uppercase tracking-[.14em] ${destacado ? "text-[#d9c58a]" : empresarial ? "text-[#92733b]" : "text-[#75818a]"}`}>{plan.id === "emprendedor" ? "Para comenzar" : plan.id === "taller" ? "Para tu taller" : plan.id === "profesional" ? "Para crecer" : "Para organizaciones"}</span>
                  {destacado ? <Gem className="size-5 text-[#e5ce82]" aria-hidden="true"/> : empresarial ? <Sparkles className="size-5 text-[#a88739]" aria-hidden="true"/> : null}
                </div>
                <h3 className="mt-3 text-2xl font-extrabold tracking-tight">{plan.nombre}</h3>
                <p className={`mt-2 min-h-[58px] text-xs leading-5 ${destacado ? "text-slate-200" : "text-[#5f6b72]"}`}>{plan.descripcion}</p>
                <div className={`mt-5 flex min-h-[58px] items-end gap-2 border-b pb-5 ${destacado ? "border-white/15" : "border-[#e9e9e6]"}`}>
                  <span className="text-3xl font-black tracking-tight">{precio ? `US$${precio.usd.toFixed(2)}` : "Gratis"}</span>
                  {precio && <span className={`pb-1 text-xs ${destacado ? "text-slate-200" : "text-[#75818a]"}`}>{periodo === "mensual" ? "/ mes" : "/ año"}</span>}
                  {!precio && <span className="pb-1 text-xs text-[#75818a]">para siempre</span>}
                </div>
                <p className={`mt-4 text-[9px] font-extrabold uppercase tracking-[.18em] ${destacado ? "text-[#d9c58a]" : "text-[#92733b]"}`}>Incluye</p>
                <ul className="mt-3 flex-1 space-y-3 text-xs leading-5">
                  {plan.beneficios.map((beneficio) => <li key={beneficio} className="flex items-start gap-2.5"><span className={`mt-0.5 font-bold ${destacado ? "text-[#e8d58e]" : "text-[#a88739]"}`}>✓</span><span>{beneficio}</span></li>)}
                  {plan.id === "profesional" && <li className="flex items-start gap-2.5 font-bold"><span className="mt-0.5 text-[#b9954b]">✓</span><span>Dominio propio disponible desde este plan</span></li>}
                </ul>

                <div aria-hidden="true" className={`pointer-events-none absolute inset-2 z-20 flex flex-col overflow-y-auto rounded-[18px] border p-5 opacity-0 shadow-2xl transition-all duration-200 group-hover:opacity-100 group-focus-within:opacity-100 ${destacado ? "border-[#e4ca7a]/50 bg-[#102b3a]/[.98] text-white" : empresarial ? "border-[#d8c58f] bg-[#fffdf7]/[.98] text-[#17232d]" : "border-[#d8c58f] bg-white/[.98] text-[#17232d]"}`}>
                  <p className={`text-[9px] font-extrabold uppercase tracking-[.18em] ${destacado ? "text-[#e5ce82]" : "text-[#92733b]"}`}>AURUM LAB · Detalle del plan</p>
                  <h4 className="mt-1 text-xl font-extrabold">{plan.nombre}</h4>
                  <p className={`mt-2 text-xs leading-5 ${destacado ? "text-white/75" : "text-[#657078]"}`}>{plan.descripcion}</p>
                  <ul className="mt-4 space-y-2.5 text-xs leading-5">{plan.capacidades.map((capacidad) => <li key={capacidad} className="flex items-start gap-2"><span className={`mt-0.5 font-bold ${destacado ? "text-[#e5ce82]" : "text-[#a88739]"}`}>✓</span><span>{capacidad}</span></li>)}</ul>
                  {(() => { const cuota = cuotasPlanes?.find((item) => item.plan_id === plan.id); return <div className={`mt-4 grid grid-cols-3 gap-2 rounded-xl border p-3 ${destacado ? "border-white/15 bg-black/15" : "border-[#e7e0d2] bg-[#f8f6f0]"}`}>
                    <div><p className={`text-[9px] ${destacado ? "text-white/55" : "text-[#778087]"}`}>Productos</p><p className="mt-1 text-sm font-extrabold">{formatoCantidad(cuota?.productos_catalogo_max)}</p></div>
                    <div><p className={`text-[9px] ${destacado ? "text-white/55" : "text-[#778087]"}`}>Carpetas</p><p className="mt-1 text-sm font-extrabold">{formatoCantidad(cuota?.carpetas_mi_nube_max)}</p></div>
                    <div><p className={`text-[9px] ${destacado ? "text-white/55" : "text-[#778087]"}`}>Mi Nube</p><p className="mt-1 text-sm font-extrabold">{formatoAlmacenamiento(cuota?.almacenamiento_mib)}</p></div>
                  </div>; })()}
                  <p className={`mt-auto pt-4 text-[9px] ${destacado ? "text-white/50" : "text-[#778087]"}`}>En dispositivos táctiles, usa «Ver capacidades y límites».</p>
                </div>

              </article>
            );
          })}
        </div>


        {planDetalle && (() => {
          const cuota = cuotasPlanes?.find((item) => item.plan_id === planDetalle.id);
          const precioDetalle = precios[planDetalle.id];
          return (
            <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm" role="presentation" onClick={() => setPlanDetalle(null)}>
              <section role="dialog" aria-modal="true" aria-labelledby="plan-detalle-title" className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#c5a45b]/40 bg-[#111311] p-5 text-white shadow-2xl sm:p-6" onClick={(event) => event.stopPropagation()}>
                <button type="button" onClick={() => setPlanDetalle(null)} aria-label="Cerrar capacidades del plan" className="absolute right-4 top-4 rounded-full border border-white/10 p-2 text-white/60 transition hover:text-white"><X className="size-4" /></button>
                <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#d8bd70]">AURUM LAB · Detalle del plan</p>
                <h3 id="plan-detalle-title" className="mt-2 pr-10 font-display text-3xl italic text-white">{planDetalle.nombre}</h3>
                <p className="mt-1 text-sm font-bold text-[#d8bd70]">{precioDetalle ? `US$ ${precioDetalle[periodo].usd.toFixed(2)} ${periodo === "mensual" ? "al mes" : "al año"}` : "Gratis"}</p>
                <p className="mt-3 text-sm leading-relaxed text-white/60">{planDetalle.descripcion}</p>
                <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.025] p-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-white/75">Capacidades incluidas</h4>
                  <ul className="mt-3 space-y-2.5">
                    {planDetalle.capacidades.map((item) => <li key={item} className="flex gap-2 text-sm leading-relaxed text-white/80"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-300" /><span>{item}</span></li>)}
                  </ul>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-white/10 bg-black/20 p-3"><p className="text-[10px] text-white/45">Carpetas Mi Nube</p><p className="mt-1 text-base font-semibold text-white">{formatoCantidad(cuota?.carpetas_mi_nube_max)}</p></div>
                  <div className="rounded-lg border border-white/10 bg-black/20 p-3"><p className="text-[10px] text-white/45">Almacenamiento</p><p className="mt-1 text-base font-semibold text-white">{formatoAlmacenamiento(cuota?.almacenamiento_mib)}</p></div>
                  <div className="rounded-lg border border-white/10 bg-black/20 p-3"><p className="text-[10px] text-white/45">Productos de catálogo</p><p className="mt-1 text-base font-semibold text-white">{formatoCantidad(cuota?.productos_catalogo_max)}</p></div>
                </div>
                <p className="mt-4 text-[10px] leading-relaxed text-white/35">Las capacidades se muestran según los límites configurados para cada plan.</p>
              </section>
            </div>
          );
        })()}

        {mostrarDominio && <div className="mx-auto mt-7 max-w-5xl rounded-2xl border border-[#d8c58f] bg-[#fffdf7] p-5 shadow-[0_8px_24px_rgba(23,35,45,.05)] sm:flex sm:items-center sm:justify-between sm:gap-6">
          <div>
            <p className="text-sm font-extrabold text-[#17232d]">Tu marca, tu dirección digital.</p>
            <p className="mt-1 text-xs leading-6 text-[#59666c]">Conecta tu propio dominio desde el plan Profesional. La configuración inicial cuesta US$35 por única vez; la compra y renovación del dominio se realizan directamente con tu proveedor.</p>
          </div>
          <a href={mostrarDominio ? "#modalidades" : "/aurum-catalogo#modalidades"} className="mt-4 inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#b9954b] px-4 py-2 text-xs font-bold text-[#755a20] transition hover:bg-[#f8f1e2] sm:mt-0">Ver modalidades <ArrowRight className="size-4"/></a>
        </div>}
        <p className="mt-5 text-center text-[11px] leading-5 text-[#75818a]">Los importes anuales corresponden al descuento del 25 %. Consulta condiciones, funcionalidades y límites antes de contratar.</p>
      </div>
      {planDetalle && <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#101820]/75 p-4 backdrop-blur-sm" role="presentation" onClick={() => setPlanDetalle(null)}>
        <section role="dialog" aria-modal="true" aria-labelledby="plan-capacidades-title" className="relative max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#c5a45b]/50 bg-[#172b37] p-6 text-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
          <button type="button" onClick={() => setPlanDetalle(null)} aria-label="Cerrar capacidades del plan" className="absolute right-4 top-4 rounded-full border border-white/15 p-2 text-white/70 transition hover:bg-white/10 hover:text-white"><X className="size-4"/></button>
          <p className="text-[9px] font-extrabold uppercase tracking-[.2em] text-[#e5ce82]">AURUM LAB · Capacidades del plan</p>
          <h3 id="plan-capacidades-title" className="mt-2 pr-10 text-3xl font-extrabold">{planDetalle.nombre}</h3>
          <p className="mt-1 text-sm font-bold text-[#e5ce82]">{planDetalle.id === "emprendedor" ? "Gratis" : `US${precios[planDetalle.id]?.[periodo].usd.toFixed(2)} ${periodo === "mensual" ? "al mes" : "al año"}`}</p>
          <p className="mt-3 text-sm leading-6 text-white/65">{planDetalle.descripcion}</p>
          <h4 className="mt-5 text-xs font-extrabold uppercase tracking-wider text-[#e5ce82]">Capacidades incluidas</h4>
          <ul className="mt-3 space-y-2.5">{planDetalle.capacidades.map((capacidad) => <li key={capacidad} className="flex gap-2 text-sm leading-6 text-white/85"><span className="text-[#e5ce82]">✓</span>{capacidad}</li>)}</ul>
          {(() => { const cuota = cuotasPlanes?.find((item) => item.plan_id === planDetalle.id); return <div className="mt-5 grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-white/10 bg-white/[.04] p-3"><p className="text-[10px] text-white/55">Productos catálogo</p><p className="mt-1 text-lg font-bold">{formatoCantidad(cuota?.productos_catalogo_max)}</p></div>
            <div className="rounded-xl border border-white/10 bg-white/[.04] p-3"><p className="text-[10px] text-white/55">Carpetas Mi Nube</p><p className="mt-1 text-lg font-bold">{formatoCantidad(cuota?.carpetas_mi_nube_max)}</p></div>
            <div className="rounded-xl border border-white/10 bg-white/[.04] p-3"><p className="text-[10px] text-white/55">Almacenamiento</p><p className="mt-1 text-lg font-bold">{formatoAlmacenamiento(cuota?.almacenamiento_mib)}</p></div>
          </div>; })()}
          <p className="mt-4 text-[10px] leading-5 text-white/45">Las cantidades se consultan desde las cuotas públicas configuradas para cada plan. Las capacidades descritas son informativas y no modifican permisos ni límites operativos.</p>
        </section>
      </div>}
    </section>
  );
}
