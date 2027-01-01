import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Info, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PLANES_DE_PAGO } from "@/lib/suscripcion-planes";
import { RegistroTaller } from "@/components/RegistroTaller";
import type { PlanComercialId } from "@/lib/planes-comerciales";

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
    descripcion: "Accede a toda la plataforma AURUM LAB y comienza a organizar tu actividad joyera sin costo.",
    beneficios: ["Acceso a toda la plataforma AURUM LAB", "Calculadoras para el taller y herramientas de diseño", "Visor 3D público", "Catálogo digital para tus joyas", "Herramientas de gestión disponibles en el plan gratuito"],
    capacidades: ["Clientes, cotizaciones, pedidos y contratos", "Ventas y catálogo digital", "Visualizador y peso 3D y AURUM Render", "Mi Nube y AURUM Transfer", "Producción, inventario, compras y gestión de equipo", "Herramientas y calculadoras para joyeros"],
    etiqueta: "100 % gratis",
    estilo: "base",
  },
  {
    id: "taller",
    nombre: "Taller",
    descripcion: "Acceso a toda la plataforma AURUM LAB para gestionar tu joyería y mostrar tus creaciones en un catálogo digital.",
    beneficios: ["Acceso a toda la plataforma AURUM LAB", "Gestión de clientes, cotizaciones, pedidos, contratos y ventas", "Catálogo digital para tus joyas", "Mi Nube y AURUM Transfer", "Herramientas de diseño, fabricación y gestión disponibles en AURUM LAB", "SEO básico para el catálogo"],
    capacidades: ["Acceso a toda la plataforma AURUM LAB", "Clientes, cotizaciones, pedidos, contratos y ventas", "Catálogo digital con imágenes y vídeos", "Mi Nube y AURUM Transfer", "Herramientas de diseño, fabricación y gestión disponibles en la plataforma"],
    estilo: "base",
  },
  {
    id: "profesional",
    nombre: "Profesional",
    descripcion: "Todo lo incluido en Taller para gestionar tu joyería, más catálogo digital con dominio propio y presencia web para tu marca.",
    beneficios: ["Acceso a toda la plataforma AURUM LAB y todas las herramientas incluidas en Taller", "Catálogo digital con dominio propio", "Presencia web de tu joyería integrada con el catálogo", "Información de contacto y redes integradas", "Plantillas visuales personalizables", "SEO completo para tu presencia web y catálogo", "Mayor capacidad de catálogo, archivos y operaciones"],
    capacidades: ["Gestión de clientes, cotizaciones, pedidos, contratos y ventas en AURUM LAB", "Catálogo digital con dominio propio", "Presencia web integrada con el catálogo", "Información de contacto y redes integradas", "Plantillas visuales", "SEO completo: optimización técnica, metadatos y estructura para buscadores", "Mayor capacidad de catálogo, Mi Nube y operaciones comerciales"],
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
              <article key={plan.id} className={`relative flex min-w-0 flex-col rounded-[24px] border p-6 shadow-[0_12px_36px_rgba(23,35,45,.06)] transition duration-300 hover:-translate-y-0.5 ${destacado ? "border-[#c5a45b] bg-[#1d394a] text-white ring-2 ring-[#c5a45b]/70" : empresarial ? "border-[#d8c58f] bg-gradient-to-b from-white to-[#fffdf7] text-[#17232d]" : "border-[#e2e5e7] bg-white text-[#17232d]"}`}>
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
                {plan.id === "taller" && (
                  <div className="relative mt-4 overflow-hidden rounded-2xl border border-[#d9ad24] bg-gradient-to-br from-[#fff4c7] via-[#f8df83] to-[#e9c34b] p-3 text-center text-[#30270e] shadow-[0_8px_24px_rgba(185,145,35,.22)]">
                    <div aria-hidden="true" className="pointer-events-none absolute -right-3 -top-5 text-7xl text-white/40">✦</div>
                    <div className="relative flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#1d394a] px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-wider text-[#f8df83]">Oferta por tiempo limitado</span>
                      <span className="text-[10px] font-black uppercase tracking-wide"><span className="mr-1 text-[#6b5b35]/65 line-through decoration-2">10</span>9 instalaciones</span>
                    </div>
                    <p className="relative mt-3 text-sm font-black uppercase leading-tight tracking-wide">Tu joyería merece su propio dominio</p>
                    <p className="relative mt-1 text-[11px] font-semibold leading-4">Aprovecha la promoción para conectar tu catálogo con tu identidad web.</p>
                    <div className="relative mt-3 rounded-xl border border-[#9f7b1e]/30 bg-white/55 p-2.5 text-left">
                      <p className="text-[10px] font-extrabold uppercase leading-4">Hasta el 31 de enero de 2027 o hasta agotar las 9 instalaciones disponibles.</p>
                      <p className="mt-1 text-[9px] leading-4">El dominio se cotiza y se paga por separado. El registro es por 1 año, con renovación anual. La instalación y configuración del catálogo están incluidas en tu plan.</p>
                    </div>
                  </div>
                )}



                <div className="mt-6 grid gap-2">
                  <RegistroTaller
                    planSolicitado={plan.id as PlanComercialId}
                    periodoPago={periodo}
                    label={plan.id === "emprendedor" ? "Crear cuenta gratis" : plan.id === "empresarial" ? "Consultar plan Empresarial" : `Elegir ${plan.nombre}`}
                    className={`inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c5a45b] focus-visible:ring-offset-2 ${destacado ? "bg-[#d9ad24] text-[#17232d] hover:bg-[#ebc84d]" : "bg-[#17232d] text-white hover:bg-[#2b3c47]"}`}
                  />
                  <button type="button" onClick={() => setPlanDetalle(plan)} className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c5a45b] focus-visible:ring-offset-2 ${destacado ? "border-white/25 text-white hover:bg-white/10" : "border-[#d9d2c2] text-[#59666c] hover:border-[#b9954b] hover:bg-[#f8f6f0]"}`}>
                    <Info className="size-4" />
                    Ver capacidades
                  </button>
                </div>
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
            <p className="mt-1 text-xs leading-6 text-[#59666c]">Puedes adquirir el dominio a través de AURUM LAB o con el proveedor de tu preferencia. El dominio se cotiza y se paga por separado según la extensión y disponibilidad; el registro es por 1 año, con renovación anual. La instalación, configuración y puesta en marcha de tu catálogo están incluidas en tu plan. Promoción para clientes del plan Taller hasta el 31 de enero de 2027 o hasta agotar las 10 instalaciones disponibles, lo que ocurra primero.</p>
            <p className="mt-3 inline-flex rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-extrabold uppercase tracking-wide text-red-700">Promoción hasta el 31 de enero de 2027 o hasta agotar las 9 instalaciones disponibles</p>
          </div>
          <a href={mostrarDominio ? "#modalidades" : "/aurum-catalogo#modalidades"} className="mt-4 inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#b9954b] px-4 py-2 text-xs font-bold text-[#755a20] transition hover:bg-[#f8f1e2] sm:mt-0">Ver modalidades <ArrowRight className="size-4"/></a>
        </div>}
        <p className="mt-5 text-center text-[11px] leading-5 text-[#75818a]">Los importes anuales corresponden al descuento del 25 %. Consulta condiciones, funcionalidades y límites antes de contratar.</p>
      </div>

    </section>
  );
}
