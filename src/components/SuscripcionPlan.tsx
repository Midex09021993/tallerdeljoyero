import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CreditCard, Database, Loader2, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSesion } from "@/lib/auth";
import { TODAS_LAS_SEDES, useSedeFiltroDueno } from "@/hooks/use-sede-filtro-dueno";
import { getPaddleEnvironment } from "@/lib/paddle";
import { abrirPortalSuscripcion, cambiarPlanSuscripcion } from "@/lib/payments.functions";
import { cambiarPlanPayPal, cancelarSuscripcionPayPal, obtenerConfigPayPal } from "@/lib/paypal.functions";
import { PLANES_DE_PAGO, planDesdeProducto, rangoPlan, suscripcionVigente } from "@/lib/suscripcion-planes";
import { obtenerPlanComercial } from "@/lib/planes-comerciales";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";
import { PayPalSubscriptionButton, getPayPalClientId } from "@/components/PayPalSubscriptionButton";
import { listarIntegracionesAurumStores } from "@/lib/aurum-stores-integraciones.functions";

const fecha = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Lima" }) : "";

export function SuscripcionPlan() {
  const { data: sesion } = useSesion();
  const qc = useQueryClient();
  const userId = sesion?.user.id ?? null;
  const { esDueno, sedeFiltro, sedeSeleccionada } = useSedeFiltroDueno();
  const participanteSeleccionado = esDueno && sedeFiltro !== TODAS_LAS_SEDES
    ? sesion?.participantes.find((item) => item.sede_id === sedeFiltro) ?? null
    : sesion?.participante ?? null;
  const participanteId = participanteSeleccionado?.id ?? null;
  const vistaPlanOtraSede = Boolean(esDueno && sedeFiltro !== TODAS_LAS_SEDES && participanteSeleccionado);
  const [periodo, setPeriodo] = useState<"mensual" | "anual">("mensual");
  const [metodo, setMetodo] = useState<"paddle" | "paypal" | "yape">("paypal");
  const [precioPayPal, setPrecioPayPal] = useState<string | null>(null);
  const [mostrarPeriodosPago, setMostrarPeriodosPago] = useState(false);
  const [planObjetivoId, setPlanObjetivoId] = useState<string | null>(null);
  const [pagoReciente, setPagoReciente] = useState(false);
  const envClientId = getPayPalClientId();
  const configPayPalFn = useServerFn(obtenerConfigPayPal);
  const listarDominiosOwner = useServerFn(listarIntegracionesAurumStores);
  const configPayPal = useQuery({
    queryKey: ["paypal-client-config"],
    enabled: !envClientId && Boolean(userId),
    staleTime: 5 * 60_000,
    queryFn: () => configPayPalFn(),
  });
  const paypalClientId = envClientId ?? configPayPal.data?.clientId ?? null;
  const paypalDisponible = Boolean(paypalClientId);

  // Tras volver del pago, la confirmación puede tardar unos segundos en llegar.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("pago") !== "ok") return;
    setPagoReciente(true);
    const fin = window.setTimeout(() => setPagoReciente(false), 45_000);
    return () => window.clearTimeout(fin);
  }, []);

  const suscripcion = useQuery({
    queryKey: ["suscripcion-plan", userId],
    enabled: Boolean(userId),
    refetchInterval: pagoReciente ? 3000 : false,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subscriptions")
        .select("paddle_subscription_id, provider, product_id, price_id, status, created_at, current_period_start, current_period_end, cancel_at_period_end")
        .eq("user_id", userId!)
        .eq("environment", getPaddleEnvironment())
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const fila = suscripcion.data ?? null;
  const vigente = suscripcionVigente(fila);
  const dominiosSede = useQuery({
    queryKey: ["dominios-vigencia-sede-owner", participanteId],
    enabled: Boolean(esDueno && participanteId),
    staleTime: 60_000,
    queryFn: async () => {
      const resultado = await listarDominiosOwner();
      return resultado.dominios.filter((dominio) => dominio.participante_id === participanteId);
    },
  });
  const dominiosParticipante = useQuery({
    queryKey: ["dominios-plan-consumo", participanteId],
    enabled: Boolean(participanteId && !vistaPlanOtraSede),
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("catalogo_integraciones_dominios")
        .select("id, dominio, estado, modo_uso, fecha_inicio, fecha_fin, host_canonico, revocado_at")
        .eq("participante_id", participanteId!)
        .is("revocado_at", null)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const dominiosUnicos = <T extends { dominio: string; host_canonico: string | null }>(dominios: T[]) => {
    const canonicos = dominios.filter((dominio) =>
      dominio.host_canonico ? dominio.dominio === dominio.host_canonico : true
    );
    return canonicos.filter((dominio, index, lista) =>
      lista.findIndex((item) => (item.host_canonico ?? item.dominio) === (dominio.host_canonico ?? dominio.dominio)) === index
    );
  };
  const comparativa = useQuery({
    queryKey: ["comparativa-ascenso-plan", participanteId],
    enabled: Boolean(participanteId),
    staleTime: 60_000,
    queryFn: async () => {
      const { data: participante, error: participanteError } = await supabase
        .from("ecosistema_participantes")
        .select("metadata")
        .eq("id", participanteId!)
        .maybeSingle();
      if (participanteError) throw participanteError;
      const metadata = participante?.metadata as Record<string, unknown> | null;
      const planMetadata = obtenerPlanComercial(metadata?.["plan_comercial"])?.id ?? null;
      const { data: cuotas, error: cuotasError } = await supabase
        .from("aurum_plan_quotas")
        .select("plan_id, productos_catalogo_max, operaciones_comerciales_mes, almacenamiento_mib, usos_render_mes, carpetas_mi_nube_max")
        .in("plan_id", ["emprendedor", "taller", "profesional", "empresarial"]);
      if (cuotasError) throw cuotasError;
      return { planMetadata, cuotas: cuotas ?? [] };
    },
  });
  const gestionable = vigente && fila?.status !== "canceled";
  const planSuscrito = vigente ? planDesdeProducto(fila?.product_id) : null;
  const esPayPalActivo = gestionable && fila?.provider === "paypal";

  useEffect(() => {
    if (pagoReciente && vigente) {
      setPagoReciente(false);
      void qc.invalidateQueries({ queryKey: ["resumen-plan-comercial"] });
    }
  }, [pagoReciente, vigente, qc]);

  const refrescar = () => {
    void qc.invalidateQueries({ queryKey: ["suscripcion-plan"] });
    void qc.invalidateQueries({ queryKey: ["resumen-plan-comercial"] });
  };

  const portalFn = useServerFn(abrirPortalSuscripcion);
  const portal = useMutation({
    mutationFn: () => portalFn({ data: { environment: getPaddleEnvironment() } }),
    onSuccess: (r) => {
      if (r.url) window.open(r.url, "_blank", "noopener");
      else toast.error(r.error ?? "No se pudo abrir el portal de pagos.");
    },
    onError: () => toast.error("No se pudo abrir el portal de pagos."),
  });

  const cambiarFn = useServerFn(cambiarPlanSuscripcion);
  const cambiar = useMutation({
    mutationFn: (priceId: string) => cambiarFn({ data: { priceId, environment: getPaddleEnvironment() } }),
    onSuccess: (r) => {
      if (!r.ok) { toast.error(r.error); return; }
      toast.success(r.tipo === "mejora"
        ? "Plan mejorado. Se cobró la diferencia y el nuevo plan ya está activo."
        : "Cambio registrado. El nuevo plan se aplicará en tu próxima renovación.");
      window.setTimeout(refrescar, 4000);
    },
    onError: () => toast.error("No se pudo cambiar el plan."),
  });

  const cancelarPayPalFn = useServerFn(cancelarSuscripcionPayPal);
  const cancelarPayPal = useMutation({
    mutationFn: (subscriptionId: string) => cancelarPayPalFn({ data: { subscriptionId } }),
    onSuccess: (r) => {
      if (!r.ok) { toast.error(r.error); return; }
      toast.success("Suscripción de PayPal cancelada. Conservarás tu plan hasta el fin del periodo ya pagado.");
      refrescar();
    },
    onError: () => toast.error("No se pudo cancelar la suscripción de PayPal."),
  });

  const cambiarPayPalFn = useServerFn(cambiarPlanPayPal);
  const cambiarPayPal = useMutation({
    mutationFn: ({ priceId, subscriptionId }: { priceId: string; subscriptionId: string }) =>
      cambiarPayPalFn({ data: { priceId, subscriptionId } }),
    onSuccess: (r) => {
      if (!r.ok) { toast.error(r.error); return; }
      if (r.approveUrl) {
        window.open(r.approveUrl, "_blank", "noopener");
        toast.info("Confirma el cambio de plan en la ventana de PayPal que se abrió.");
      } else {
        toast.success("Cambio de plan enviado a PayPal.");
      }
      window.setTimeout(refrescar, 4000);
    },
    onError: () => toast.error("No se pudo cambiar el plan en PayPal."),
  });

  if (!userId || !participanteId || !sesion?.esAdmin) return null;

  if (esDueno && !vistaPlanOtraSede) {
    return (
      <section className="rounded-2xl border border-[#d6b56d] bg-[#fffdf8] p-5 text-[#25231f] shadow-card" aria-label="Plan de la sede">
        <p className="text-xs font-bold uppercase tracking-normal text-[#946b18]">Plan y consumo</p>
        <h2 className="mt-1 text-lg font-bold">Selecciona una sede</h2>
        <p className="mt-1 text-sm text-[#66645e]">Elige una sede en «Trabajar por sede» desde Inicio para consultar su plan comercial y capacidades.</p>
      </section>
    );
  }

  if (vistaPlanOtraSede) {
    const planId = comparativa.data?.planMetadata ?? "emprendedor";
    const plan = obtenerPlanComercial(planId);
    const cuota = comparativa.data?.cuotas.find((item) => item.plan_id === planId);
    const limite = (value: number | null | undefined) => value == null ? "No configurado" : value < 0 ? "Ilimitado" : value.toLocaleString("es-PE");
    const almacenamiento = cuota?.almacenamiento_mib == null ? "No configurado" : cuota.almacenamiento_mib < 0 ? "Ilimitado" : cuota.almacenamiento_mib >= 1024 ? `${(cuota.almacenamiento_mib / 1024).toFixed(1)} GB` : `${cuota.almacenamiento_mib} MB`;
    return (
      <section className="overflow-hidden rounded-2xl border border-[#d6b56d] bg-[#fffdf8] text-[#25231f] shadow-card" aria-label="Plan de la sede seleccionada">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#1d394a] p-5 text-white">
          <div><p className="text-[10px] font-bold uppercase tracking-[.10em] text-[#e5c76e]">Plan comercial de la sede</p><h2 className="mt-1 text-2xl font-extrabold">{sedeSeleccionada?.nombre ?? participanteSeleccionado?.nombre ?? "Sede seleccionada"}</h2><p className="mt-1 text-sm text-white/75">Plan {plan?.nombre ?? "Emprendedor"} · {plan?.precioEtiqueta ?? "Gratis"}</p></div>
          <span className="rounded-full border border-[#e5c76e]/60 bg-[#d9ad24] px-3 py-1.5 text-xs font-bold text-[#30280f]">Plan asignado</span>
        </div>
        <div className="p-5"><h3 className="text-sm font-bold">Capacidades asignadas</h3>
          {comparativa.isLoading ? <p className="mt-3 text-sm text-[#77736b]">Cargando plan de la sede…</p> : comparativa.isError ? <p className="mt-3 text-sm text-amber-700">No se pudo consultar el plan de esta sede. Verifica los permisos de lectura.</p> : (
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[[ "Productos publicados en catálogo", limite(cuota?.productos_catalogo_max) ], [ "Operaciones comerciales al mes", limite(cuota?.operaciones_comerciales_mes) ], [ "Carpetas en Mi Nube", limite(cuota?.carpetas_mi_nube_max) ], [ "Almacenamiento", almacenamiento ], [ "Usos de AURUM RENDER al mes", limite(cuota?.usos_render_mes) ]].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-[#e8e2d7] bg-white p-4"><p className="text-xs text-[#77736b]">{label}</p><p className="mt-2 text-lg font-extrabold">{value}</p></div>
              ))}
            </div>
          )}
          <div className="mt-5 border-t border-[#e8e2d7] pt-4">
            <h3 className="text-sm font-bold">Dominio propio</h3>
            {dominiosSede.isLoading ? <p className="mt-2 text-xs text-[#77736b]">Consultando dominios…</p> : dominiosSede.isError ? <p className="mt-2 text-xs text-amber-700">No se pudo consultar el dominio.</p> : dominiosUnicos((dominiosSede.data ?? []).filter((d) => d.modo_uso === "dominio_propio" && !d.revocado_at)).length ? (
              <div className="mt-2 space-y-2">
                {dominiosUnicos((dominiosSede.data ?? []).filter((d) => d.modo_uso === "dominio_propio" && !d.revocado_at)).map((d) => (
                  <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#c5dce5] bg-gradient-to-r from-[#f7fcfe] to-white p-3 shadow-sm">
                    <div><p className="text-sm font-semibold">{d.host_canonico ?? d.dominio}</p><p className="mt-1 text-xs text-[#77736b]">Inicio: {d.fecha_inicio ? fecha(d.fecha_inicio) : "Sin asignar"} · Se renueva: {d.fecha_fin ? fecha(d.fecha_fin) : "Sin asignar"}</p></div>
                    <span className={d.estado === "verificado" ? "inline-flex items-center gap-1.5 rounded-full bg-[#e8f6ee] px-3 py-1 text-xs font-semibold text-[#23734a]" : "rounded-full bg-[#f5f0e3] px-3 py-1 text-xs font-semibold text-[#80631f]"}>
                      {d.estado === "verificado" ? <><span aria-hidden="true" className="size-2 rounded-full bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.12)]" />Online</> : d.estado}
                    </span>
                  </div>
                ))}
              </div>
            ) : <p className="mt-2 text-xs text-[#77736b]">Esta sede no tiene un dominio propio registrado.</p>}
          </div>
          <div className="mt-5 rounded-xl border border-[#d8e4e8] bg-[#f5fafc] p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-[#31566a]">Hosting y continuidad del catálogo</p>
            <p className="mt-2 text-sm leading-relaxed text-[#4f5e65]">Mientras la suscripción AURUM LAB esté activa, el plan cubre el hosting del catálogo, la infraestructura y el mantenimiento de la plataforma. El dominio propio tiene una vigencia independiente.</p>
            <p className="mt-2 text-xs leading-relaxed text-[#68777d]">Si la suscripción termina, se contempla una transición de 30 días para coordinar la migración a un hosting propio. Durante ese periodo, el catálogo permanece en modo consulta y no se permiten modificaciones.</p>
          </div>
          <p className="mt-4 text-xs text-[#77736b]">Vista de supervisión del dueño. Los pagos y la suscripción de esta sede se gestionan por separado; aquí no se realizan cambios ni cobros.</p>
        </div>
      </section>
    );
  }

  const ocupado = cambiar.isPending || cambiarPayPal.isPending || cancelarPayPal.isPending;
  const planSeleccionadoPayPal = precioPayPal
    ? PLANES_DE_PAGO.find((p) => p.mensual.priceId === precioPayPal || p.anual.priceId === precioPayPal) ?? null
    : null;

  return (
    <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-[#d6b56d] bg-[#fffdf8] px-3 py-3 text-[#25231f] shadow-card sm:px-4 sm:py-4 lg:px-5" aria-label="Suscripción y pagos">
      <PaymentTestModeBanner />
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-medium text-[#25231f]"><CreditCard className="size-4 shrink-0 text-[#946b18]" />Suscripción</div>
          <p className="mt-1 text-xs text-[#66645e]" aria-live="polite">
            {pagoReciente && !vigente ? "Confirmando tu pago…"
              : !fila || !vigente ? ""
              : fila.status === "past_due" ? "No pudimos cobrar tu última renovación. Actualiza tu medio de pago para conservar el plan."
              : fila.status === "canceled" || fila.cancel_at_period_end ? `Plan activo desde el ${fecha(fila.created_at)}. Suscripción cancelada: conservas el acceso hasta el ${fecha(fila.current_period_end)}.`
              : `Plan activo desde el ${fecha(fila.created_at)}. ${fila.current_period_end ? `Próximo pago y renovación: ${fecha(fila.current_period_end)}.` : "Fecha de próxima renovación pendiente de confirmación del proveedor."}`}
          </p>
        </div>
        {gestionable && !esPayPalActivo && (
          <button type="button" onClick={() => portal.mutate()} disabled={portal.isPending}
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#d6b56d] px-4 py-2 text-xs font-bold text-[#6f5216] transition hover:bg-[#f8efd9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b99a50] disabled:opacity-60">
            {portal.isPending && <Loader2 className="size-3.5 animate-spin" />}Administrar suscripción
          </button>
        )}
        {esPayPalActivo && fila?.paddle_subscription_id && (
          <button type="button" disabled={cancelarPayPal.isPending}
            onClick={() => {
              if (window.confirm("¿Cancelar tu suscripción recurrente en PayPal? Conservarás tu plan hasta el fin del periodo ya pagado.")) {
                cancelarPayPal.mutate(fila.paddle_subscription_id);
              }
            }}
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#d6b56d] px-4 py-2 text-xs font-bold text-[#6f5216] transition hover:bg-[#f8efd9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b99a50] disabled:opacity-60">
            {cancelarPayPal.isPending && <Loader2 className="size-3.5 animate-spin" />}Cancelar suscripción
          </button>
        )}
      </div>

      <div className="mt-4 grid min-w-0 grid-cols-1 items-start gap-4 xl:grid-cols-2 xl:gap-5">
        <div className="min-w-0 space-y-4">
      <div className="rounded-xl border border-[#9ac9d8] bg-gradient-to-br from-[#edf8fc] via-[#f5fbfd] to-[#e7f3f8] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]" aria-label="Dominio propio de la joyería">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-normal text-[#946b18]">Dominio propio</p>
            
          </div>
          {dominiosParticipante.isLoading ? <span className="text-xs text-[#77736b]">Consultando…</span> : null}
        </div>
        {dominiosParticipante.isError ? (
          <p className="mt-2 text-xs text-amber-700">No se pudo consultar la información del dominio.</p>
        ) : dominiosUnicos((dominiosParticipante.data ?? []).filter((d) => d.modo_uso === "dominio_propio" && !d.revocado_at)).length ? (
          <div className="mt-3 space-y-2">
            {dominiosUnicos((dominiosParticipante.data ?? []).filter((d) => d.modo_uso === "dominio_propio" && !d.revocado_at)).map((d) => (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#c5dce5] bg-white/80 p-3 shadow-sm">
                <div className="min-w-0">
                  <p className="break-all text-sm font-semibold">{d.host_canonico ?? d.dominio}</p>
                  <p className="mt-1 text-xs text-[#77736b]">Inicio del servicio: {d.fecha_inicio ? fecha(d.fecha_inicio) : "Por confirmar"} · Se renueva: {d.fecha_fin ? fecha(d.fecha_fin) : "Por confirmar"}</p>
                </div>
                <span className={d.estado === "verificado" ? "inline-flex items-center gap-1.5 rounded-full bg-[#e8f6ee] px-3 py-1 text-xs font-semibold text-[#23734a]" : "rounded-full bg-[#f5f0e3] px-3 py-1 text-xs font-semibold text-[#80631f]"}>
                  {d.estado === "verificado" ? <><span aria-hidden="true" className="size-2 rounded-full bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.12)]" />Online</> : d.estado}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-xs text-[#77736b]">Esta joyería no tiene un dominio propio registrado.</p>
        )}
      </div>

      <section className="rounded-xl border border-[#d8e4e8] bg-gradient-to-br from-[#f5fafc] to-white p-4" aria-label="Beneficios del hosting AURUM LAB">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-[#e4f0f5] p-2 text-[#31566a]"><Database className="size-5" /></div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#946b18]">Tu catálogo, respaldado por AURUM LAB</p>
            <h3 className="mt-1 text-base font-bold text-[#25231f]">Tu plan mantiene tu joyería online</h3>
            <p className="mt-1 text-xs leading-relaxed text-[#66645e]">Mientras tu suscripción esté activa, AURUM LAB cubre el hosting donde funciona tu catálogo, la infraestructura y el mantenimiento de la plataforma. Tú administras tus productos y la presencia digital de tu joyería desde un solo lugar.</p>
          </div>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <div className="rounded-lg border border-[#e5edf0] bg-white p-3"><p className="text-xs font-bold text-[#31566a]">Catálogo disponible</p><p className="mt-1 text-xs leading-relaxed text-[#77736b]">Tu escaparate digital continúa accesible bajo tu dominio.</p></div>
          <div className="rounded-lg border border-[#e5edf0] bg-white p-3"><p className="text-xs font-bold text-[#31566a]">Hosting e infraestructura</p><p className="mt-1 text-xs leading-relaxed text-[#77736b]">AURUM LAB se encarga del alojamiento y la operación técnica.</p></div>
          <div className="rounded-lg border border-[#e5edf0] bg-white p-3"><p className="text-xs font-bold text-[#31566a]">Mantenimiento y mejoras</p><p className="mt-1 text-xs leading-relaxed text-[#77736b]">La plataforma recibe mantenimiento mientras tu plan está vigente.</p></div>
          <div className="rounded-lg border border-[#e5edf0] bg-white p-3"><p className="text-xs font-bold text-[#31566a]">Gestión centralizada</p><p className="mt-1 text-xs leading-relaxed text-[#77736b]">Administra el catálogo y las herramientas de tu plan en AURUM LAB.</p></div>
        </div>
        <div className="mt-3 rounded-lg border border-[#e8dfc9] bg-[#fffdf7] p-3">
          <p className="text-xs font-bold text-[#72591f]">¿Qué ocurre si cancelas tu suscripción?</p>
          <p className="mt-1 text-xs leading-relaxed text-[#6f6756]">Conservas el servicio completo hasta el final del periodo pagado. Después comienza una transición de 30 días: tu catálogo permanece disponible en modo consulta, sin edición, para coordinar su migración a un hosting propio. Al terminar el plazo, se desconecta del hosting de AURUM LAB si no se ha acordado una extensión.</p>
          <p className="mt-2 text-xs font-semibold text-[#31566a]">Tu dominio anual y el hosting de AURUM LAB son servicios distintos. Mantener tu plan activo evita interrupciones y mantiene tu catálogo administrado en nuestra plataforma.</p>
        </div>
      </section>

        </div>
        <div className="min-w-0">
      {(() => {
        const planActualId = (vigente ? planDesdeProducto(fila?.product_id) : null)
          ?? comparativa.data?.planMetadata
          ?? "emprendedor";
        const siguientePlan = (planObjetivoId
          ? PLANES_DE_PAGO.find((plan) => plan.planId === planObjetivoId && rangoPlan(plan.planId) >= rangoPlan(planActualId))
          : null) ?? PLANES_DE_PAGO.find((plan) => rangoPlan(plan.planId) > rangoPlan(planActualId));
        const planProfesional = PLANES_DE_PAGO.find((plan) => plan.planId === "profesional" && rangoPlan(plan.planId) > rangoPlan(planActualId));
        const planTaller = PLANES_DE_PAGO.find((plan) => plan.planId === "taller" && rangoPlan(plan.planId) > rangoPlan(planActualId));
        const planesComparables = [planTaller, planProfesional].filter((plan) => plan != null);
        const cuotaActual = comparativa.data?.cuotas.find((cuota) => cuota.plan_id === planActualId);
        const cuotaSiguiente = siguientePlan
          ? comparativa.data?.cuotas.find((cuota) => cuota.plan_id === siguientePlan.planId)
          : null;
        const formatoLimite = (valor: number | null | undefined) =>
          valor == null ? "No configurado" : valor < 0 ? "Ilimitado" : valor.toLocaleString("es-PE");
        const formatoAlmacenamiento = (valor: number | null | undefined) =>
          valor == null ? "No configurado" : valor < 0 ? "Ilimitado" : valor >= 1024 ? `${(valor / 1024).toFixed(1)} GB` : `${valor} MB`;
        const filasComparativa = [
          { etiqueta: "Productos publicados en catálogo", actual: formatoLimite(cuotaActual?.productos_catalogo_max), nuevo: formatoLimite(cuotaSiguiente?.productos_catalogo_max), actualNum: cuotaActual?.productos_catalogo_max, nuevoNum: cuotaSiguiente?.productos_catalogo_max },
          { etiqueta: "Operaciones comerciales al mes", actual: formatoLimite(cuotaActual?.operaciones_comerciales_mes), nuevo: formatoLimite(cuotaSiguiente?.operaciones_comerciales_mes), actualNum: cuotaActual?.operaciones_comerciales_mes, nuevoNum: cuotaSiguiente?.operaciones_comerciales_mes },
          { etiqueta: "Carpetas en Mi Nube", actual: formatoLimite(cuotaActual?.carpetas_mi_nube_max), nuevo: formatoLimite(cuotaSiguiente?.carpetas_mi_nube_max), actualNum: cuotaActual?.carpetas_mi_nube_max, nuevoNum: cuotaSiguiente?.carpetas_mi_nube_max },

          { etiqueta: "Almacenamiento", actual: "Interno", nuevo: "Interno", actualNum: undefined, nuevoNum: undefined },
          { etiqueta: "Acceso a la plataforma AURUM LAB", actual: "Incluido", nuevo: "Incluido", actualNum: undefined, nuevoNum: undefined },
          { etiqueta: "Presencia digital", actual: ["profesional", "empresarial"].includes(planActualId) ? "Web profesional" : "Catálogo digital", nuevo: ["profesional", "empresarial"].includes(siguientePlan.planId) ? "Web profesional" : "Catálogo digital", actualNum: undefined, nuevoNum: undefined },
          { etiqueta: "Dominio propio", actual: ["profesional", "empresarial"].includes(planActualId) ? "Disponible" : "No incluido", nuevo: ["profesional", "empresarial"].includes(siguientePlan.planId) ? "Disponible" : "No incluido", actualNum: undefined, nuevoNum: undefined },
          { etiqueta: "Portada e historia de la joyería", actual: ["profesional", "empresarial"].includes(planActualId) ? "Incluidas" : "No incluidas", nuevo: ["profesional", "empresarial"].includes(siguientePlan.planId) ? "Incluidas" : "No incluidas", actualNum: undefined, nuevoNum: undefined },
          { etiqueta: "Secciones informativas y plantillas", actual: ["profesional", "empresarial"].includes(planActualId) ? "Personalizables" : "No incluidas", nuevo: ["profesional", "empresarial"].includes(siguientePlan.planId) ? "Personalizables" : "No incluidas", actualNum: undefined, nuevoNum: undefined },
          { etiqueta: "Configuración SEO", actual: ["profesional", "empresarial"].includes(planActualId) ? "Ampliada" : "Básica", nuevo: ["profesional", "empresarial"].includes(siguientePlan.planId) ? "Ampliada" : "Básica", actualNum: undefined, nuevoNum: undefined },
        ];
        const ahorroAnual = siguientePlan ? siguientePlan.mensual.usd * 12 - siguientePlan.anual.usd : 0;
        const textoAumento = (actual: number | undefined, nuevo: number | undefined) => {
          if (actual == null || nuevo == null || actual < 0 || nuevo < 0 || actual === 0 || nuevo <= actual) return null;
          const factor = nuevo / actual;
          return factor >= 2 ? `${Number.isInteger(factor) ? factor : factor.toFixed(1)}× más` : `+${Math.round((factor - 1) * 100)} %`;
        };
        return siguientePlan ? (
          <div className="min-w-0 overflow-hidden rounded-2xl border border-[#c5a45b] bg-white shadow-[0_12px_32px_rgba(23,35,45,0.10)] sm:rounded-[24px]">
            <div className="relative min-w-0 overflow-hidden border-b border-[#c5a45b]/50 bg-[#1d394a] p-4 text-white sm:p-5 lg:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  {precioPayPal ? (
                    <h3 className="text-xl font-extrabold tracking-tight text-white">Resumen de pago</h3>
                  ) : (
                    <div className="inline-flex min-w-[190px] flex-col rounded-xl border border-white/20 bg-white/10 px-5 py-4 shadow-sm backdrop-blur-sm">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-white/70">Tu inversión</p>
                      <p className="mt-1 text-3xl font-extrabold tabular-nums text-[#f0cf72]">
                        {PLANES_DE_PAGO.find((plan) => plan.planId === planActualId)
                          ? `US$ ${PLANES_DE_PAGO.find((plan) => plan.planId === planActualId)!.mensual.usd}`
                          : "Gratis"}
                      </p>
                      <p className="text-xs text-white/75">
                        {PLANES_DE_PAGO.some((plan) => plan.planId === planActualId) ? "por mes" : "Plan Emprendedor"}
                      </p>
                    </div>
                  )}
                </div>
                {precioPayPal && (
                  <div className="w-full min-w-0 rounded-xl border border-white/20 bg-white/10 p-3 text-left backdrop-blur-sm sm:w-auto sm:min-w-[145px] sm:text-right">
                    <p className="text-[10px] font-bold uppercase tracking-normal text-white/65">Total a pagar</p>
                    {periodo === "anual" && (
                      <p className="mt-1 text-sm font-semibold tabular-nums text-white/55 line-through decoration-2">
                        US$ {siguientePlan.mensual.usd * 12}
                      </p>
                    )}
                    <p className="text-2xl font-extrabold tabular-nums text-[#f0cf72]">
                      US$ {siguientePlan[periodo].usd}
                    </p>
                    <p className="text-xs text-white/70">{periodo === "mensual" ? "por mes" : "por año · 25 % menos"}</p>
                    {periodo === "anual" && ahorroAnual > 0 && <p className="mt-2 inline-flex rounded-full bg-[#edf5ed] px-2 py-1 text-[10px] font-bold text-[#397448]">Ahorras US$ {ahorroAnual} al año</p>}
                  </div>
                )}
              </div>
            </div>
            <div className="min-w-0 p-3 sm:p-4 lg:p-6">
              {planesComparables.length > 1 && (
                <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#e8e2d7] bg-[#fbfaf7] p-3">
                  <span className="mr-1 text-xs font-semibold text-[#66645e]">Comparar con:</span>
                  {planesComparables.map((plan) => {
                    const seleccionado = plan.planId === siguientePlan.planId;
                    return (
                      <button
                        key={plan.planId}
                        type="button"
                        aria-pressed={seleccionado}
                        onClick={() => {
                          setPlanObjetivoId(plan.planId);
                          setPrecioPayPal(null);
                        }}
                        className={seleccionado
                          ? "rounded-full border border-[#9a741f] bg-[#1d394a] px-4 py-2 text-xs font-bold text-white"
                          : "rounded-full border border-[#d9d1c1] bg-white px-4 py-2 text-xs font-semibold text-[#514d45] transition hover:border-[#b99a50] hover:bg-[#f8f3e8]"}
                      >
                        {plan.nombre} · US$ {plan[periodo].usd}
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.10em] text-[#9a741f]">La diferencia se nota</p>
                  <h4 className="mt-1 text-lg font-bold tracking-tight text-[#25231f]">Esto es lo que desbloqueas</h4>
                  
                </div>
                <span className="rounded-full border border-[#d8c58f] bg-[#fbf7ee] px-3 py-1.5 text-[10px] font-bold uppercase tracking-normal text-[#8a6a25]">Comparativa de beneficios</span>
              </div>
              <div className="grid min-w-0 grid-cols-1 items-stretch gap-3 sm:gap-4 lg:grid-cols-2">
                {[
                  { nombre: obtenerPlanComercial(planActualId)?.nombre ?? "Plan actual", valor: "actual" as const, destacado: false },
                  { nombre: siguientePlan.nombre, valor: "nuevo" as const, destacado: true },
                ].map((planColumna) => (
                  <section key={planColumna.valor} className={planColumna.destacado ? "overflow-hidden rounded-xl border-2 border-[#c5a45b] bg-gradient-to-b from-[#fffdf7] to-[#fbf7ee] shadow-[0_8px_24px_rgba(154,116,31,0.10)]" : "overflow-hidden rounded-xl border border-[#e6dfd2] bg-white"}>
                    <div className={planColumna.destacado ? "border-b border-[#e6d8b5] bg-[#f5edda] px-4 py-3" : "border-b border-[#eee9df] bg-[#f8f6f0] px-4 py-3"}>
                      <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-[#8a6a25]">{planColumna.destacado ? "Tu próximo nivel" : "Tu nivel actual"}</p>
                      <h5 className="mt-1 text-lg font-extrabold text-[#25231f]">{planColumna.nombre}</h5>
                    </div>
                    <div className="divide-y divide-[#eee9df] px-4">
                      {filasComparativa.map((item) => (
                        <div key={item.etiqueta} className="flex min-h-[57px] items-center justify-between gap-3 py-3">
                          <span className="min-w-0 text-xs font-medium leading-snug text-[#66645e]">{item.etiqueta}</span>
                          <span className={planColumna.destacado ? "shrink-0 text-right text-sm font-extrabold tabular-nums text-[#946b18]" : "shrink-0 text-right text-sm font-bold tabular-nums text-[#514d45]"}>
                            {item[planColumna.valor]}
                          </span>
                        </div>
                      ))}
                    </div>
                    {planColumna.destacado && <div className="border-t border-[#e6d8b5] bg-[#fbf7ee] px-4 py-2.5 text-[10px] font-semibold text-[#8a6a25]">Más capacidad para impulsar tu joyería.</div>}
                  </section>
                ))}
              </div>

              {gestionable && (
                <button type="button" disabled={ocupado}
                  onClick={() => {
                    if (esPayPalActivo && fila?.paddle_subscription_id) {
                      cambiarPayPal.mutate({ priceId: siguientePlan[periodo].priceId, subscriptionId: fila.paddle_subscription_id });
                    } else {
                      cambiar.mutate(siguientePlan[periodo].priceId);
                    }
                  }}
                  className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#9a741f] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#856319] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b99a50] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-[#e8e3d9] disabled:text-[#66645e] sm:w-auto">
                  {ocupado && <Loader2 className="size-4 animate-spin" />}
                  { `Ascender a ${siguientePlan.nombre}` }
                </button>
              )}
              {!gestionable && (
                <div className="mt-5 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#77736b]">Elige cómo deseas pagar</p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button type="button" disabled={!paypalDisponible}
                      onClick={() => { setMetodo("paypal"); setPrecioPayPal(null); setMostrarPeriodosPago(true); }}
                      className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#1d394a] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#294d62] disabled:cursor-not-allowed disabled:opacity-50">
                      Continuar con PayPal
                    </button>
                    <button type="button"
                      onClick={() => { setMetodo("yape"); setPrecioPayPal(null); setMostrarPeriodosPago(true); }}
                      className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[#168b59] bg-white px-4 py-3 text-sm font-bold text-[#168b59] transition hover:bg-[#f0faf5]">
                      Yape · Perú
                    </button>
                  </div>
                  {mostrarPeriodosPago && (
                    <div className="rounded-xl border border-[#e5dfd2] bg-[#fbfaf7] p-3">
                      <p className="mb-2 text-xs font-semibold text-[#514d45]">Selecciona el plan que deseas pagar:</p>
                      <div className="mb-3 grid grid-cols-2 gap-2">
                        {PLANES_DE_PAGO.filter((plan) => rangoPlan(plan.planId) >= rangoPlan(planActualId)).map((plan) => (
                          <button key={plan.planId} type="button"
                            aria-pressed={siguientePlan.planId === plan.planId}
                            onClick={() => { setPlanObjetivoId(plan.planId); setPrecioPayPal(null); }}
                            className={siguientePlan.planId === plan.planId
                              ? "min-h-11 rounded-lg border border-[#9a741f] bg-[#1d394a] px-3 py-2 text-xs font-bold text-white"
                              : "min-h-11 rounded-lg border border-[#d9d1c1] bg-white px-3 py-2 text-xs font-bold text-[#514d45] transition hover:border-[#b99a50] hover:bg-[#f8f3e8]"}>
                            {plan.nombre} · US$ {plan.mensual.usd}/mes
                          </button>
                        ))}
                      </div>
                      <p className="mb-2 text-xs font-semibold text-[#514d45]">Selecciona el periodo para {metodo === "paypal" ? "PayPal" : "Yape"}:</p>
                      <div className="grid grid-cols-2 gap-2">
                        {(["mensual", "anual"] as const).map((op) => (
                          <button key={op} type="button"
                            onClick={() => { setPeriodo(op); setPrecioPayPal(siguientePlan[op].priceId); }}
                            className="min-h-11 rounded-lg border border-[#d9d1c1] bg-white px-3 py-2 text-xs font-bold text-[#514d45] transition hover:border-[#b99a50] hover:bg-[#f8f3e8]">
                            {op === "mensual" ? `Mensual · US$ ${siguientePlan.mensual.usd}` : `Anual · US$ ${siguientePlan.anual.usd}`}
                            {op === "anual" && <span className="block text-[10px] font-medium text-[#397448]">25 % de descuento</span>}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
              {comparativa.isLoading && <p className="mt-2 text-xs text-[#77736b]">Cargando comparativa de capacidades…</p>}
              {comparativa.isError && <p className="mt-2 text-xs text-amber-700">Algunas capacidades podrían no estar disponibles para comparar.</p>}
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-[#d6b56d] bg-[#fbf7ee] p-5 text-center">
            <Sparkles className="mx-auto size-7 text-[#946b18]" />
            <h3 className="mt-2 text-lg font-bold">Has alcanzado el nivel Empresarial</h3>
            <p className="mt-1 text-sm text-[#66645e]">Gracias por crecer con AURUM LAB. Ya disfrutas del nivel más alto de nuestros planes.</p>
          </div>
        );
      })()}

      {!gestionable && metodo === "paypal" && precioPayPal && planSeleccionadoPayPal && paypalClientId && (
        <div className="mt-4 max-w-sm rounded-xl border border-[#d6b56d] bg-white p-4">
          <p className="mb-3 text-xs font-semibold text-[#25231f]">
            Plan {planSeleccionadoPayPal.nombre} ({periodo === "mensual" ? `US$ ${planSeleccionadoPayPal.mensual.usd}/mes` : `US$ ${planSeleccionadoPayPal.anual.usd}/año`}) · cobro recurrente con PayPal
          </p>
          <PayPalSubscriptionButton
            clientId={paypalClientId}
            priceId={precioPayPal}
            participanteId={participanteId}
            onActivated={() => {
              setPrecioPayPal(null);
              refrescar();
            }}
          />
        </div>
      )}
      {!gestionable && metodo === "yape" && precioPayPal && planSeleccionadoPayPal && (
        <div className="mt-4 grid gap-4 rounded-xl border border-[#d6b56d] bg-white p-4 sm:grid-cols-[minmax(0,1fr)_220px] sm:items-center">
          <div>
            <p className="text-sm font-bold text-[#25231f]">Pago {periodo === "mensual" ? "mensual" : "anual"} con Yape · Solo Perú</p>
            <p className="mt-1 text-sm text-[#514d45]">Plan {planSeleccionadoPayPal.nombre}: <strong>US$ {planSeleccionadoPayPal[periodo].usd} {periodo === "mensual" ? "al mes" : "al año"}</strong>.</p>
            <p className="mt-2 text-xs leading-relaxed text-[#66645e]">Escanea el QR y realiza el pago. Después, envía el comprobante por WhatsApp. El equipo de AURUM LAB verificará el pago y activará tu plan manualmente. No se realizará ningún cobro automático.</p>
            <a href={`https://wa.me/51945579010?text=${encodeURIComponent(`Hola, realicé el pago ${periodo === "mensual" ? "mensual" : "anual"} de AURUM LAB mediante Yape para el plan ${planSeleccionadoPayPal.nombre} (US$ ${planSeleccionadoPayPal[periodo].usd}). Adjunto mi comprobante para verificación.`)}`} target="_blank" rel="noreferrer"
              className="mt-3 inline-flex min-h-10 items-center justify-center rounded-lg bg-[#168b59] px-4 py-2 text-xs font-bold text-white transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#168b59]">
              Enviar comprobante por WhatsApp
            </a>
            <p className="mt-2 text-[11px] text-[#77736b]">WhatsApp: +51 945 579 010 · Titular Yape: Miguel Ángel Delgado Vergara</p>
          </div>
          <div className="mx-auto w-full max-w-[220px] rounded-xl border border-[#e5dfd2] bg-white p-2">
            <img src="/yape-aurum-lab.svg" alt="Código QR de Yape para pagar la suscripción de AURUM LAB" className="block h-auto w-full" />
            <p className="mt-1 text-center text-[11px] font-semibold text-[#514d45]">Escanea con Yape</p>
          </div>
        </div>
      )}
      {gestionable && <p className="mt-3 text-xs text-[#66645e]">Las mejoras se aplican al instante cobrando la diferencia. Las reducciones se aplican en tu próxima renovación.</p>}
        </div>
      </div>
    </section>
  );
}
