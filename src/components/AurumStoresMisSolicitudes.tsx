import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Clock3, CreditCard, ChevronDown, Globe2, RefreshCw } from "lucide-react";
import { listarMisSolicitudesIntegracionAurumStores } from "@/lib/aurum-stores-integraciones.functions";

type Props = { participanteId: string };

const ESTADOS: Record<string, string> = {
  recibida: "Solicitud recibida",
  en_revision: "En revisión",
  pendiente_pago: "Pendiente de pago",
  en_instalacion: "En instalación",
  en_pruebas: "En pruebas",
  entregada: "Integración entregada",
  rechazada: "Solicitud no aprobada",
  cancelada: "Solicitud cancelada",
};

const PAGOS: Record<string, string> = {
  pendiente: "Pendiente de confirmación",
  confirmado: "Confirmado",
  reembolsado: "Reembolsado",
  no_aplica: "No aplica",
};

function fecha(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Fecha no disponible";
  return new Intl.DateTimeFormat("es-PE", { dateStyle: "medium" }).format(date);
}

function estadoVisual(estado: string) {
  if (estado === "entregada") return "border-emerald-500/25 bg-emerald-500/10 text-emerald-700";
  if (estado === "rechazada" || estado === "cancelada") return "border-destructive/20 bg-destructive/5 text-destructive";
  if (estado === "en_instalacion" || estado === "en_pruebas") return "border-sky-500/20 bg-sky-500/5 text-sky-700";
  return "border-gold/25 bg-gold/5 text-foreground";
}

export function AurumStoresMisSolicitudes({ participanteId }: Props) {
  const listar = useServerFn(listarMisSolicitudesIntegracionAurumStores);
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["aurum-stores-mis-solicitudes", participanteId],
    queryFn: () => listar({ data: { participante_id: participanteId } }),
    enabled: Boolean(participanteId),
    retry: false,
    staleTime: 30_000,
  });

  if (!participanteId) return null;
  return (
    <details className="mt-2 overflow-hidden rounded-2xl border border-border bg-card group">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-center gap-3">
          <Globe2 className="size-4 shrink-0 text-gold" />
          <span className="min-w-0">
            <span className="block text-sm font-semibold">Integración de mi catálogo</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">Consulta el estado de instalación de tu catálogo en tu web.</span>
          </span>
          {data?.solicitudes.length ? <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-[10px] font-semibold">{data.solicitudes.length} {data.solicitudes.length === 1 ? "solicitud" : "solicitudes"}</span> : null}
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-border">
        <div className="flex justify-end p-3 sm:px-5">
          <button type="button" onClick={() => void refetch()} disabled={isFetching} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted disabled:opacity-50">
            <RefreshCw className={`size-3.5 ${isFetching ? "animate-spin" : ""}`} /> Actualizar
          </button>
        </div>
        {isLoading ? <p className="px-4 pb-4 text-sm text-muted-foreground">Consultando tus solicitudes de integración…</p> : null}
      {isError ? (
        <div role="alert" className="m-4 rounded-xl border border-destructive/20 bg-destructive/5 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-destructive"><AlertCircle className="size-4" /> No se pudo cargar el seguimiento</p>
          <p className="mt-1 text-xs text-muted-foreground">{error instanceof Error ? error.message : "Inténtalo nuevamente."}</p>
          <button type="button" onClick={() => void refetch()} className="mt-3 rounded-lg border border-border px-3 py-1.5 text-xs font-medium">Reintentar</button>
        </div>
      ) : null}
      {!isError && (data?.solicitudes.length ?? 0) === 0 ? (
        <div className="p-6 text-center">
          <Clock3 className="mx-auto size-7 text-muted-foreground" />
          <p className="mt-2 text-sm font-medium">Aún no tienes solicitudes de integración.</p>
          <p className="mt-1 text-xs text-muted-foreground">Cuando envíes una solicitud desde «Integrar en mi web», podrás seguir su avance aquí.</p>
        </div>
      ) : null}
      <div className="divide-y divide-border">
        {data?.solicitudes.map((solicitud) => (
          <article key={solicitud.id} className="space-y-3 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="break-all text-sm font-semibold">{solicitud.dominio}</p>
                <p className="mt-1 text-xs text-muted-foreground">{solicitud.plataforma || "Plataforma no indicada"} · Solicitud del {fecha(solicitud.created_at)}</p>
                {solicitud.url_destino ? <a href={solicitud.url_destino} target="_blank" rel="noreferrer" className="mt-1 inline-block break-all text-xs text-primary underline underline-offset-2">{solicitud.url_destino}</a> : null}
              </div>
              <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${estadoVisual(solicitud.estado)}`}>{ESTADOS[solicitud.estado] ?? "En seguimiento"}</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-muted/40 px-3 py-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 text-muted-foreground"><CreditCard className="size-3.5" /> Pago único US$35:</span>
              <span className="font-medium">{PAGOS[solicitud.pago_estado] ?? "En revisión"}</span>
              {solicitud.estado === "entregada" ? <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700"><CheckCircle2 className="size-3.5" /> Proceso completado</span> : null}
            </div>
          </article>
        ))}
      </div>
      </div>
    </details>
  );
}
