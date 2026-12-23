import { useQuery } from "@tanstack/react-query";
import { Activity, Building2, Clock3, Eye, MousePointerClick, MessageCircle, Send, Sparkles, Users, Wrench } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Panel } from "@/components/AppShell";

type AnalyticsSummary = {
  dias: number;
  desde: string;
  total_eventos: number;
  sesiones: number;
  eventos: Record<string, number>;
  herramientas: Array<{ tool_id: string; eventos: number }>;
  diario: Array<{ fecha: string; eventos: number; sesiones: number }>;
};

type TallerActividad = {
  participante_id: string;
  nombre: string;
  ciudad: string | null;
  plan: string;
  interacciones: number;
  usuarios_activos: number;
  ultima_actividad: string | null;
  herramientas: Array<{ tool_id: string; eventos: number }>;
};

type AnaliticaTalleres = {
  dias: number;
  talleres_total: number;
  talleres_activos: number;
  talleres_hoy: number;
  talleres_sin_actividad: number;
  visitantes_anonimos: {
    visitas: number;
    sesiones: number;
    interacciones: number;
    consultas: number;
  };
  talleres: TallerActividad[];
};

const EVENT_LABELS: Record<string, string> = {
  page_view: "Visitas",
  tool_opened: "Herramientas abiertas",
  render_opened: "AURUM Render",
  platform_opened: "Conocer plataforma",
  catalog_opened: "Catálogo",
  product_viewed: "Productos vistos",
  whatsapp_clicked: "WhatsApp",
  access_request_started: "Solicitudes iniciadas",
  access_request_submitted: "Solicitudes enviadas",
  login_started: "Login iniciado",
  login_completed: "Login completado",
  login_failed: "Login fallido",
  registration_started: "Registro iniciado",
  registration_completed: "Registros nuevos",
  registration_failed: "Registro fallido",
  contact_started: "Contacto iniciado",
  contact_submitted: "Consultas comerciales recibidas",
  demo_request_started: "Demostraciones iniciadas",
  demo_request_submitted: "Demostraciones solicitadas",
};

const EVENT_ICONS: Record<string, typeof Eye> = {
  page_view: Eye,
  tool_opened: Wrench,
  render_opened: Sparkles,
  platform_opened: MousePointerClick,
  catalog_opened: Eye,
  product_viewed: Eye,
  whatsapp_clicked: MessageCircle,
  access_request_started: Send,
  access_request_submitted: Send,
  login_started: Users,
  login_completed: Users,
  login_failed: Users,
  registration_started: Users,
  registration_completed: Users,
  registration_failed: Users,
  contact_started: MessageCircle,
  contact_submitted: Send,
  demo_request_started: Clock3,
  demo_request_submitted: Send,
};

export function AnaliticaAurumLab() {
  const { data, isLoading, error, refetch, isFetching } = useQuery<AnalyticsSummary>({
    queryKey: ["analitica-aurum-lab", 30],
    queryFn: async () => {
      const analyticsClient = supabase as unknown as {
        rpc: (name: string, args: { _dias: number }) => Promise<{ data: unknown; error: { message: string } | null }>;
      };
      const { data, error } = await analyticsClient.rpc("obtener_analitica_aurum_lab", { _dias: 30 });
      if (error) throw new Error(error.message);
      return data as AnalyticsSummary;
    },
    staleTime: 60_000,
  });

  const {
    data: actividadTalleres,
    isLoading: cargandoTalleres,
    error: errorTalleres,
    refetch: recargarTalleres,
    isFetching: actualizandoTalleres,
  } = useQuery<AnaliticaTalleres>({
    queryKey: ["analitica-interaccion-talleres", 30],
    queryFn: async () => {
      const analyticsClient = supabase as unknown as {
        rpc: (name: string, args: { _dias: number }) =>
          Promise<{ data: unknown; error: { message: string } | null }>;
      };
      const { data, error } = await analyticsClient.rpc("aurum_analitica_interaccion_talleres", { _dias: 30 });
      if (error) throw new Error(error.message);
      return data as AnaliticaTalleres;
    },
    staleTime: 60_000,
  });

  const eventos = data?.eventos ?? {};
  const visitas = eventos["page_view"] ?? 0;
  const solicitudes = eventos["access_request_submitted"] ?? 0;
  const logins = eventos["login_completed"] ?? 0;
  const registros = eventos["registration_completed"] ?? 0;
  const contactos = eventos["contact_submitted"] ?? 0;
  const demosIniciadas = eventos["demo_request_started"] ?? 0;
  const demosSolicitadas = eventos["demo_request_submitted"] ?? 0;
  const whatsapp = eventos["whatsapp_clicked"] ?? 0;
  const herramientas = eventos["tool_opened"] ?? 0;
  const conversionSolicitud = visitas ? ((solicitudes / visitas) * 100).toFixed(1) : "0.0";
  const conversionLogin = visitas ? ((logins / visitas) * 100).toFixed(1) : "0.0";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Aurum Lab · Datos reales</p>
          <h2 className="mt-1 text-xl font-semibold">Analítica del embudo público</h2>
          <p className="mt-1 text-sm text-muted-foreground">Últimos 30 días · sin IP ni datos personales.</p>
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-surface-muted disabled:opacity-50"
        >
          {isFetching ? "Actualizando…" : "Actualizar"}
        </button>
      </div>

      {isLoading ? <Panel titulo="Analítica"><div className="p-6 text-sm text-muted-foreground">Cargando datos…</div></Panel> : null}

      {error ? (
        <Panel titulo="Analítica">
          <div className="p-6">
            <p className="text-sm text-destructive">No se pudo cargar la analítica.</p>
            <p className="mt-1 text-xs text-muted-foreground">{error instanceof Error ? error.message : "Error desconocido"}</p>
          </div>
        </Panel>
      ) : null}

      {data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi icon={Eye} label="Visitas" value={visitas} />
            <Kpi icon={Users} label="Sesiones" value={data.sesiones} />
            <Kpi icon={Wrench} label="Herramientas usadas" value={herramientas} />
            <Kpi icon={MessageCircle} label="WhatsApp" value={whatsapp} />
            <Kpi icon={Users} label="Registros nuevos" value={registros} />
            <Kpi icon={Send} label="Consultas recibidas" value={contactos} />
            <Kpi icon={Clock3} label="Demostraciones iniciadas" value={demosIniciadas} />
            <Kpi icon={Send} label="Demostraciones solicitadas" value={demosSolicitadas} />
          </div>

          <Panel titulo="Talleres con interacción">
            <div className="space-y-4 p-4 sm:p-5">
              {cargandoTalleres ? (
                <p className="text-sm text-muted-foreground">Cargando actividad de talleres…</p>
              ) : null}
              {errorTalleres ? (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
                  <p className="text-sm font-semibold">La medición por taller necesita su SQL de activación.</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Aplica supabase/sql/aurum_analytics_interaccion_talleres.sql en Supabase SQL Editor.
                    La analítica pública existente seguirá funcionando mientras tanto.
                  </p>
                  <button type="button" onClick={() => void recargarTalleres()} disabled={actualizandoTalleres}
                    className="mt-3 rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-surface-muted disabled:opacity-50">
                    {actualizandoTalleres ? "Comprobando…" : "Volver a comprobar"}
                  </button>
                </div>
              ) : null}
              {actividadTalleres ? (
                <>
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <Kpi icon={Building2} label="Talleres integrados" value={actividadTalleres.talleres_total} />
                    <Kpi icon={Activity} label="Con actividad · 30 días" value={actividadTalleres.talleres_activos} />
                    <Kpi icon={Clock3} label="Con actividad hoy" value={actividadTalleres.talleres_hoy} />
                    <Kpi icon={Users} label="Sin actividad · 30 días" value={actividadTalleres.talleres_sin_actividad} />
                  </div>

                  <div className="rounded-xl border border-border">
                    <div className="border-b border-border px-4 py-3">
                      <p className="text-sm font-semibold">Actividad de organizaciones registradas</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Accesos y acciones de cuentas vinculadas al taller. Ordenado por interacciones en los últimos 30 días.
                      </p>
                    </div>
                    {actividadTalleres.talleres.length === 0 ? (
                      <p className="p-4 text-sm text-muted-foreground">No hay organizaciones integradas para mostrar.</p>
                    ) : (
                      <div className="divide-y divide-border">
                        {actividadTalleres.talleres.map((taller) => (
                          <div key={taller.participante_id} className="grid gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1.5fr)_auto_auto_minmax(130px,1fr)] sm:items-center">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold">{taller.nombre}</p>
                              <p className="text-xs text-muted-foreground">{taller.ciudad || "Ciudad no registrada"} · {etiquetaPlan(taller.plan)}</p>
                            </div>
                            <div className="sm:text-right">
                              <p className="text-sm font-semibold tabular-nums">{taller.interacciones.toLocaleString("es-PE")}</p>
                              <p className="text-[10px] text-muted-foreground">interacciones</p>
                            </div>
                            <div className="sm:text-right">
                              <p className="text-sm font-semibold tabular-nums">{taller.usuarios_activos}</p>
                              <p className="text-[10px] text-muted-foreground">usuarios activos</p>
                            </div>
                            <div className="sm:text-right">
                              <p className="text-xs">{taller.ultima_actividad ? new Date(taller.ultima_actividad).toLocaleString("es-PE", { dateStyle: "medium", timeStyle: "short" }) : "Sin actividad registrada"}</p>
                              <p className="text-[10px] text-muted-foreground">última actividad</p>
                            </div>
                            {taller.herramientas.length > 0 ? (
                              <div className="flex flex-wrap gap-1 sm:col-span-4">
                                {taller.herramientas.map((herramienta) => (
                                  <span key={herramienta.tool_id} className="rounded-full bg-surface-muted px-2 py-1 text-[10px] text-muted-foreground">
                                    {etiquetaHerramienta(herramienta.tool_id)} · {herramienta.eventos}
                                  </span>
                                ))}
                              </div>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-border bg-surface-muted/30 p-4">
                    <div className="mb-3">
                      <p className="text-sm font-semibold">Visitantes públicos sin cuenta</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Datos anónimos agregados; no se identifican personas ni se atribuyen visitas a talleres.
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <MiniKpi label="Visitas" value={actividadTalleres.visitantes_anonimos.visitas} />
                      <MiniKpi label="Sesiones" value={actividadTalleres.visitantes_anonimos.sesiones} />
                      <MiniKpi label="Interacciones" value={actividadTalleres.visitantes_anonimos.interacciones} />
                      <MiniKpi label="Consultas / solicitudes" value={actividadTalleres.visitantes_anonimos.consultas} />
                    </div>
                    <p className="mt-3 text-[10px] text-muted-foreground">
                      La segmentación anónima comienza con esta actualización. Los registros históricos no se pueden clasificar retroactivamente.
                    </p>
                  </div>
                </>
              ) : null}
            </div>
          </Panel>

          <div className="grid gap-5 lg:grid-cols-2">
            <Panel titulo="Conversión">
              <div className="grid gap-3 p-5 sm:grid-cols-2">
                <Conversion label="Visita → solicitud" value={conversionSolicitud + "%"} detail={`${solicitudes} solicitudes enviadas`} />
                <Conversion label="Visita → acceso" value={conversionLogin + "%"} detail={`${logins} accesos completados`} />
                <Conversion label="Visita → registro" value={(visitas ? ((registros / visitas) * 100).toFixed(1) : "0.0") + "%"} detail={`${registros} cuentas nuevas creadas`} />
                <Conversion label="Inicio → demostración solicitada" value={(demosIniciadas ? ((demosSolicitadas / demosIniciadas) * 100).toFixed(1) : "0.0") + "%"} detail={`${demosSolicitadas} solicitudes de demostración`} />
              </div>
            </Panel>

            <Panel titulo="Herramientas más abiertas">
              <div className="divide-y divide-border">
                {(data.herramientas ?? []).length === 0 ? (
                  <p className="p-5 text-sm text-muted-foreground">Aún no hay aperturas de herramientas del catálogo registradas.</p>
                ) : (
                  data.herramientas.map((item) => {
                    const nombres: Record<string, string> = {
                      yeso: "Yeso / Agua",
                      oro: "Aleación de oro",
                      tallas: "Conversor de tallas",
                      peso: "Visualizador y peso 3D",
                      gemas: "Peso de gemas",
                      stl: "Generador STL con IA",
                    };
                    return (
                      <div key={item.tool_id} className="flex items-center justify-between gap-3 px-5 py-3">
                        <span className="text-xs">{nombres[item.tool_id] ?? item.tool_id}</span>
                        <span className="text-xs font-semibold tabular-nums">{item.eventos}</span>
                      </div>
                    );
                  })
                )}
              </div>
            </Panel>

            <Panel titulo="Recorrido">
              <div className="divide-y divide-border">
                {Object.entries(EVENT_LABELS)
                  .filter(([key]) => key !== "page_view")
                  .map(([key, label]) => {
                    const Icon = EVENT_ICONS[key] ?? MousePointerClick;
                    const value = eventos[key] ?? 0;
                    return (
                      <div key={key} className="flex items-center justify-between gap-3 px-5 py-2.5">
                        <span className="flex items-center gap-2 text-xs">
                          <Icon className="size-3.5 text-primary" />
                          {label}
                        </span>
                        <span className="text-xs font-semibold tabular-nums">{value}</span>
                      </div>
                    );
                  })}
              </div>
            </Panel>
          </div>

          <Panel titulo="Actividad diaria">
            <div className="overflow-x-auto p-5">
              {data.diario.length === 0 ? (
                <p className="text-sm text-muted-foreground">Todavía no hay eventos registrados.</p>
              ) : (
                <div className="space-y-2">
                  {data.diario.slice(-14).map((dia) => {
                    const max = Math.max(...data.diario.slice(-14).map((d) => d.eventos), 1);
                    const width = Math.max(2, (dia.eventos / max) * 100);
                    return (
                      <div key={dia.fecha} className="grid grid-cols-[82px_1fr_55px] items-center gap-3 text-xs">
                        <span className="text-muted-foreground">{dia.fecha.slice(5)}</span>
                        <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${width}%` }} />
                        </div>
                        <span className="text-right tabular-nums">{dia.eventos}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </Panel>
        </>
      ) : null}
    </div>
  );
}

function etiquetaPlan(plan: string) {
  const nombres: Record<string, string> = {
    emprendedor: "Emprendedor",
    taller: "Taller",
    profesional: "Profesional",
    empresarial: "Empresarial",
  };
  return nombres[plan] ?? plan;
}

function etiquetaHerramienta(toolId: string) {
  const nombres: Record<string, string> = {
    yeso: "Yeso / Agua",
    oro: "Aleación de oro",
    tallas: "Conversor de tallas",
    peso: "Visualizador y peso 3D",
    gemas: "Peso de gemas",
    stl: "Generador STL",
  };
  return nombres[toolId] ?? toolId;
}

function MiniKpi({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-xl font-semibold tabular-nums">{value.toLocaleString("es-PE")}</p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}

function Kpi({ icon: Icon, label, value }: { icon: typeof Eye; label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <Icon className="size-4 text-primary" />
      <p className="mt-3 text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value.toLocaleString("es-PE")}</p>
    </div>
  );
}

function Conversion({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface-muted/40 p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-primary">{value}</p>
      <p className="mt-1 text-[10px] text-muted-foreground">{detail}</p>
    </div>
  );
}
