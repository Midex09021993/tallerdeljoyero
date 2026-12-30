import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Info, X } from "lucide-react";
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
    beneficios: ["Registro de clientes y cotizaciones", "Seguimiento de pedidos, ventas y contratos", "Catálogo digital para tus joyas", "Integración del catálogo en tu propia web", , "Mi Nube", "Herramientas de gestión del taller"],
    capacidades: ["Todo lo esencial de Emprendedor", "Contratos y documentos comerciales", "Ventas y seguimiento de pedidos", "Catálogo digital con imágenes y vídeos", "Mi Nube para archivos del taller", "AURUM Transfer para compartir archivos"],
    estilo: "base",
  },
  {
    id: "profesional",
    nombre: "Profesional",
    descripcion: "Más capacidad y recursos para talleres que están creciendo.",
    beneficios: ["Todo lo incluido en Taller", "Mayor capacidad de catálogo", "Más espacio para guardar archivos", "Más carpetas en Mi Nube", "Mayor capacidad de operaciones comerciales", "Plantillas personalizadas para tu catálogo"],
    capacidades: ["Funciones del plan Taller", "Visualizador y peso 3D", "AURUM Render para materiales, gemas y escenas", "Órdenes de producción, trabajos y piezas", "Inventario, materiales y compras", "Procesos especializados: casting y corte láser", "Dominio propio desde este plan", "Plantillas personalizadas para tu catálogo"],
    etiqueta: "Más popular",
    estilo: "destacado",
  },
  {
    id: "empresarial",
    nombre: "Empresarial",
    descripcion: "Recursos ampliados para empresas, equipos y operaciones con varias sedes.",
    beneficios: ["Capacidades empresariales ampliadas", "Gestión de equipos y varias sedes", "Recursos para cada taller y operación", "Dominio propio para el catálogo sujeto a contratación y condiciones del servicio"],
    capacidades: ["Funciones del plan Profesional", "Gestión de usuarios, roles y permisos", "Organización por áreas y sedes", "Seguimiento de producción y control de calidad", "Analítica e informes de operación", "Administración centralizada multi-sede", "Dominio propio para el catálogo sujeto a contratación y condiciones del servicio"],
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
      const { data, error } = await supabase.from("aurum_plan_quotas").select("plan_id, carpetas_mi_nube_max, productos_catalogo_max, operaciones_comerciales_mes");
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
    retry: false,
  });
  const formatoCantidad = (valor: number | null | undefined) => valor == null ? "Consultando" : valor < 0 ? "Sin límite" : String(valor);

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
                  {null}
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
                  {plan.id === "profesional" && <li className="flex items-start gap-2.5 font-bold"><span className="mt-0.5 text-[#b9954b]">✓</span><span>Tu catálogo con dominio propio</span></li>}
                </ul>
                {plan.id === "taller" && <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-3 text-center text-red-700"><p className="text-[10px] font-extrabold uppercase tracking-wide">Dominio propio para tu catálogo</p><p className="mt-1 text-[10px] font-extrabold uppercase tracking-wide">Promoción disponible hasta el 30 de enero de 2027</p><p className="mt-1 text-[10px] leading-4">El registro y la renovación anual del dominio se pagan por separado.</p></div>}

                {(() => {
                  const cuota = cuotasPlanes?.find((item) => item.plan_id === plan.id);
                                    const cuadros = [
                    { etiqueta: "Productos catálogo", valor: formatoCantidad(cuota?.productos_catalogo_max) },
                    { etiqueta: "Operaciones / mes", valor: formatoCantidad(cuota?.operaciones_comerciales_mes) },
                    { etiqueta: "Almacenamiento", valor: "Interno" },
                    { etiqueta: "Carpetas Mi Nube", valor: formatoCantidad(cuota?.carpetas_mi_nube_max) },
                  ];
                  return (
                    <div aria-hidden="true" className={`pointer-events-none absolute inset-2 z-20 grid grid-cols-2 content-center gap-3 rounded-[20px] border p-4 opacity-0 shadow-xl transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 ${destacado ? "border-[#e4ca7a]/60 bg-[#1d394a] text-white" : empresarial ? "border-[#d8c58f] bg-[#fffdf7] text-[#17232d]" : "border-[#d8c58f] bg-white text-[#17232d]"}`}>
                      {cuadros.map((cuadro) => (
                        <div key={cuadro.etiqueta} className={`flex min-h-[76px] flex-col justify-center rounded-xl border p-3 ${destacado ? "border-white/15 bg-black/15" : "border-[#e7e0d2] bg-[#f8f6f0]"}`}>
                          <p className={`text-[10px] leading-tight ${destacado ? "text-white/60" : "text-[#778087]"}`}>{cuadro.etiqueta}</p>
                          <p className="mt-2 text-xl font-extrabold leading-none tabular-nums">{cuadro.valor}</p>
                        </div>
                      ))}
                    </div>
                  );
                })()}

              </article>
            );
          })}
        </div>


        {planDetalle && (() => {
          const cuota = cuotasPlanes?.find((item) => item.plan_id === planDetalle.id);
                    const cuadros = [
            { etiqueta: "Productos catálogo", valor: formatoCantidad(cuota?.productos_catalogo_max) },
            { etiqueta: "Operaciones / mes", valor: formatoCantidad(cuota?.operaciones_comerciales_mes) },
            { etiqueta: "Almacenamiento", valor: "Interno" },
            { etiqueta: "Carpetas Mi Nube", valor: formatoCantidad(cuota?.carpetas_mi_nube_max) },
          ];
          return (
            <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#17232d]/55 p-4 backdrop-blur-sm" role="presentation" onClick={() => setPlanDetalle(null)}>
              <section role="dialog" aria-modal="true" aria-labelledby="plan-detalle-title" className="relative w-full max-w-lg rounded-2xl border border-[#d8c58f] bg-white p-5 text-[#17232d] shadow-2xl" onClick={(event) => event.stopPropagation()}>
                <button type="button" onClick={() => setPlanDetalle(null)} aria-label="Cerrar capacidades del plan" className="absolute right-3 top-3 rounded-lg p-2 text-slate-500 transition hover:bg-slate-100"><X className="size-5" /></button>
                <h3 id="plan-detalle-title" className="mb-4 pr-10 text-lg font-bold">Capacidades · {planDetalle.nombre}</h3>
                <div className="grid grid-cols-2 gap-3">
                  {cuadros.map((cuadro) => (
                    <div key={cuadro.etiqueta} className="flex min-h-[92px] flex-col justify-center rounded-xl border border-[#e7e0d2] bg-[#f8f6f0] p-3">
                      <p className="text-[10px] leading-tight text-[#778087]">{cuadro.etiqueta}</p>
                      <p className="mt-2 text-2xl font-extrabold leading-none tabular-nums">{cuadro.valor}</p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          );
        })()}

        {mostrarDominio && <div className="mx-auto mt-7 max-w-5xl rounded-2xl border border-[#d8c58f] bg-[#fffdf7] p-5 shadow-[0_8px_24px_rgba(23,35,45,.05)] sm:flex sm:items-center sm:justify-between sm:gap-6">
          <div>
            <p className="text-sm font-extrabold text-[#17232d]">Tu dominio propio para el catálogo.</p>
            <p className="mt-1 text-xs leading-6 text-[#59666c]">Conecta tu catálogo a un dominio que puedes adquirir con AURUM LAB o con el proveedor de tu preferencia. Hasta el 30 de enero de 2027, los clientes del plan Taller también pueden contratar un dominio propio mediante esta promoción temporal. El cliente asume el registro y las renovaciones anuales; AURUM LAB acompaña la configuración. Fuera de la promoción, la contratación desde Taller no estará disponible. El plan Profesional mantiene la posibilidad de dominio propio según sus condiciones. La compra del dominio no incluye plantillas personalizadas: estas corresponden al plan Profesional.</p>
            <p className="mt-3 inline-flex rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-extrabold uppercase tracking-wide text-red-700">Promoción válida hasta el 30 de enero de 2027</p>
          </div>
          <a href={mostrarDominio ? "#modalidades" : "/aurum-catalogo#modalidades"} className="mt-4 inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#b9954b] px-4 py-2 text-xs font-bold text-[#755a20] transition hover:bg-[#f8f1e2] sm:mt-0">Ver modalidades <ArrowRight className="size-4"/></a>
        </div>}
        <p className="mt-5 text-center text-[11px] leading-5 text-[#75818a]">Los importes anuales corresponden al descuento del 25 %. Consulta condiciones, funcionalidades y límites antes de contratar.</p>
      </div>

    </section>
  );
}
