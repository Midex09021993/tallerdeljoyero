import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { RefreshCw, Globe2, CreditCard, Store } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { actualizarIntegracionAurumStores, actualizarVigenciaDominioAurumStores, listarIntegracionesAurumStores, registrarDominioIntegracionAurumStores, revocarDominioIntegracionAurumStores, verificarDominioIntegracionAurumStores } from "@/lib/aurum-stores-integraciones.functions";

const ESTADOS = [
  ["recibida", "Recibida"],
  ["en_revision", "En revisión"],
  ["pendiente_pago", "Pendiente de pago"],
  ["en_instalacion", "En instalación"],
  ["en_pruebas", "En pruebas"],
  ["entregada", "Entregada"],
  ["rechazada", "Rechazada"],
  ["cancelada", "Cancelada"],
] as const;
const PAGOS = [
  ["pendiente", "Pendiente"],
  ["confirmado", "Confirmado"],
  ["reembolsado", "Reembolsado"],
  ["no_aplica", "No aplica"],
] as const;

type Solicitud = {
  id: string;
  participante_id: string;
  participante_nombre: string;
  dominio: string;
  url_destino: string | null;
  plataforma: string | null;
  estado: string;
  pago_estado: string;
  notas_internas: string | null;
  created_at: string;
};
type Dominio = {
  id: string;
  participante_id: string;
  solicitud_id: string | null;
  dominio: string;
  estado: string;
  token_verificacion: string;
  verificado_at: string | null;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  created_at: string;
};

function fecha(value: string) {
  return new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export function AurumStoresIntegracionesOwner() {
  const queryClient = useQueryClient();
  const listar = useServerFn(listarIntegracionesAurumStores);
  const actualizar = useServerFn(actualizarIntegracionAurumStores);
  const actualizarVigencia = useServerFn(actualizarVigenciaDominioAurumStores);
  const registrarDominio = useServerFn(registrarDominioIntegracionAurumStores);
  const verificarDominio = useServerFn(verificarDominioIntegracionAurumStores);
  const [notas, setNotas] = useState<Record<string, string>>({});
  const [vigencias, setVigencias] = useState<Record<string, { inicio: string; fin: string }>>({});
  const [dominioPorRevocar, setDominioPorRevocar] = useState<Dominio | null>(null);
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["aurum-stores-integraciones-owner"],
    queryFn: () => listar(),
    retry: false,
  });
  const domainMutation = useMutation({
    mutationFn: (solicitud_id: string) => registrarDominio({ data: { solicitud_id } }),
    onSuccess: async (result) => {
      toast.success(result.yaVerificado ? "El dominio ya está verificado." : "Dominio registrado. Configura el TXT DNS indicado.");
      await queryClient.invalidateQueries({ queryKey: ["aurum-stores-integraciones-owner"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "No se pudo registrar el dominio."),
  });
  const verifyMutation = useMutation({
    mutationFn: (id: string) => verificarDominio({ data: { id } }),
    onSuccess: async () => { toast.success("Dominio verificado y habilitado para integración."); await queryClient.invalidateQueries({ queryKey: ["aurum-stores-integraciones-owner"] }); },
    onError: (err) => toast.error(err instanceof Error ? err.message : "No se pudo verificar el DNS."),
  });
  const revocarDominio = useServerFn(revocarDominioIntegracionAurumStores);
  const revokeMutation = useMutation({
    mutationFn: (id: string) => revocarDominio({ data: { id } }),
    onSuccess: async () => { toast.success("Dominio revocado. El iframe dejará de estar autorizado."); await queryClient.invalidateQueries({ queryKey: ["aurum-stores-integraciones-owner"] }); },
    onError: (err) => toast.error(err instanceof Error ? err.message : "No se pudo revocar el dominio."),
  });
  const vigenciaMutation = useMutation({
    mutationFn: (input: { id: string; fecha_inicio: string | null; fecha_fin: string | null }) => actualizarVigencia({ data: input }),
    onSuccess: async () => {
      toast.success("Fechas de renovación del dominio actualizadas.");
      await queryClient.invalidateQueries({ queryKey: ["aurum-stores-integraciones-owner"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "No se pudo guardar la vigencia."),
  });
  const mutation = useMutation({
    mutationFn: (input: { id: string; estado?: string; pago_estado?: string; notas_internas?: string }) => actualizar({ data: input }),
    onSuccess: async () => {
      toast.success("Solicitud actualizada.");
      await queryClient.invalidateQueries({ queryKey: ["aurum-stores-integraciones-owner"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "No se pudo actualizar."),
  });
  const solicitudes = (data?.solicitudes ?? []) as Solicitud[];
  const dominios = (data?.dominios ?? []) as Dominio[];
  const resumen = useMemo(() => ({
    total: solicitudes.length,
    pendientes: solicitudes.filter((s) => !["entregada", "rechazada", "cancelada"].includes(s.estado)).length,
    pagos: solicitudes.filter((s) => s.pago_estado === "confirmado").length,
    verificados: dominios.filter((d) => d.estado === "verificado").length,
  }), [solicitudes, dominios]);

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Solicitudes", value: resumen.total, icon: Store },
          { label: "En proceso", value: resumen.pendientes, icon: RefreshCw },
          { label: "Pagos confirmados", value: resumen.pagos, icon: CreditCard },
          { label: "Dominios verificados", value: resumen.verificados, icon: Globe2 },
        ].map((item) => {
          const Icon = item.icon;
          return <div key={item.label} className="rounded-xl border border-border bg-card p-4"><div className="flex items-center justify-between text-xs text-muted-foreground"><span>{item.label}</span><Icon className="size-4" /></div><p className="mt-2 text-2xl font-semibold tabular-nums">{item.value}</p></div>;
        })}
      </div>

      <section className="rounded-2xl border border-border bg-card">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <div><h2 className="font-semibold">Solicitudes de integración</h2><p className="mt-1 text-xs text-muted-foreground">Control de instalación, estado comercial y seguimiento por joyería.</p></div>
          <button type="button" onClick={() => void refetch()} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted"><RefreshCw className="size-3.5" /> Actualizar</button>
        </header>
        {isLoading ? <p className="p-6 text-sm text-muted-foreground">Cargando solicitudes…</p> : null}
        {isError ? <div role="alert" className="m-4 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm"><p className="font-semibold text-destructive">No se pudo cargar el módulo.</p><p className="mt-1 text-muted-foreground">{error instanceof Error ? error.message : "Error de conexión o permisos."}</p><button type="button" onClick={() => void refetch()} className="mt-3 rounded-lg border px-3 py-1.5 text-xs">Reintentar</button></div> : null}
        {!isLoading && !isError && solicitudes.length === 0 ? <div className="p-10 text-center"><Store className="mx-auto size-8 text-muted-foreground" /><p className="mt-3 text-sm font-medium">Todavía no hay solicitudes.</p><p className="mt-1 text-xs text-muted-foreground">Las nuevas solicitudes aparecerán aquí cuando se registren.</p></div> : null}
        <div className="divide-y divide-border">
          {solicitudes.map((s) => (
            <article key={s.id} className="space-y-4 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0"><h3 className="font-semibold">{s.participante_nombre}</h3><p className="mt-1 break-all text-sm text-primary">{s.dominio}</p><p className="mt-1 text-xs text-muted-foreground">{s.plataforma || "Plataforma no indicada"} · {fecha(s.created_at)}</p>{s.url_destino ? <a className="mt-1 inline-block break-all text-xs underline underline-offset-2" href={s.url_destino} target="_blank" rel="noreferrer">{s.url_destino}</a> : null}</div>
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">{s.estado.replaceAll("_", " ")}</span>
                <button type="button" disabled={domainMutation.isPending || s.pago_estado !== "confirmado" || ["rechazada", "cancelada"].includes(s.estado)} onClick={() => domainMutation.mutate(s.id)} className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50">Registrar / preparar DNS</button>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <label className="space-y-1 text-xs font-medium">Estado de instalación<select value={s.estado} onChange={(e) => mutation.mutate({ id: s.id, estado: e.target.value })} disabled={mutation.isPending} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm">{ESTADOS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                <label className="space-y-1 text-xs font-medium">Estado del pago (US$35, pago único)<select value={s.pago_estado} onChange={(e) => mutation.mutate({ id: s.id, pago_estado: e.target.value })} disabled={mutation.isPending} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm">{PAGOS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              </div>
              <div className="space-y-1"><label htmlFor={`nota-${s.id}`} className="text-xs font-medium">Notas internas</label><textarea id={`nota-${s.id}`} value={notas[s.id] ?? s.notas_internas ?? ""} onChange={(e) => setNotas((current) => ({ ...current, [s.id]: e.target.value }))} rows={2} maxLength={4000} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" placeholder="Seguimiento, accesos técnicos, pruebas pendientes…" /><div className="flex justify-end"><button type="button" disabled={mutation.isPending || (notas[s.id] ?? s.notas_internas ?? "") === (s.notas_internas ?? "")} onClick={() => mutation.mutate({ id: s.id, notas_internas: notas[s.id] ?? "" })} className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50">Guardar notas</button></div></div>
            </article>
          ))}
        </div>
      </section>

      <AlertDialog open={dominioPorRevocar !== null} onOpenChange={(open) => { if (!open && !revokeMutation.isPending) setDominioPorRevocar(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Revocar este dominio?</AlertDialogTitle>
            <AlertDialogDescription>
              El dominio {dominioPorRevocar?.dominio ?? ""} dejará de estar autorizado para incrustar el catálogo. Para volver a habilitarlo será necesaria una nueva verificación DNS.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={revokeMutation.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={revokeMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (dominioPorRevocar) {
                  revokeMutation.mutate(dominioPorRevocar.id, {
                    onSuccess: () => setDominioPorRevocar(null),
                  });
                }
              }}
            >
              Sí, revocar dominio
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <section className="rounded-2xl border border-border bg-card">
        <header className="border-b border-border p-4"><h2 className="font-semibold">Dominios y verificación</h2><p className="mt-1 text-xs text-muted-foreground">Los dominios verificados son los únicos que pueden autorizar el iframe mediante la política CSP.</p></header>
        {dominios.length === 0 ? <p className="p-5 text-sm text-muted-foreground">Aún no hay dominios registrados.</p> : <div className="divide-y divide-border">{dominios.map((d) => <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="text-sm font-semibold">{d.dominio}</p><p className="mt-1 text-xs text-muted-foreground">Token DNS TXT: <code className="break-all">{d.token_verificacion}</code></p><p className="mt-1 text-xs text-muted-foreground">Nombre TXT: <code>_aurum-stores.{d.dominio}</code></p><p className="mt-1 text-xs text-muted-foreground">Registrado: {fecha(d.created_at)}</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <label className="space-y-1 text-xs font-medium">Inicio del servicio
                  <input type="date" value={vigencias[d.id]?.inicio ?? d.fecha_inicio ?? ""} onChange={(e) => setVigencias((current) => ({ ...current, [d.id]: { inicio: e.target.value, fin: current[d.id]?.fin ?? d.fecha_fin ?? "" } }))} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                </label>
                <label className="space-y-1 text-xs font-medium">Se renueva
                  <input type="date" min={vigencias[d.id]?.inicio || d.fecha_inicio || undefined} value={vigencias[d.id]?.fin ?? d.fecha_fin ?? ""} onChange={(e) => setVigencias((current) => ({ ...current, [d.id]: { inicio: current[d.id]?.inicio ?? d.fecha_inicio ?? "", fin: e.target.value } }))} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                </label>
              </div>
              <button type="button" disabled={vigenciaMutation.isPending} onClick={() => vigenciaMutation.mutate({ id: d.id, fecha_inicio: (vigencias[d.id]?.inicio ?? d.fecha_inicio) || null, fecha_fin: (vigencias[d.id]?.fin ?? d.fecha_fin) || null })} className="mt-2 rounded-lg border border-primary/40 px-3 py-1.5 text-xs font-semibold hover:bg-muted disabled:opacity-50">Guardar fechas</button>
            </div><div className="flex items-center gap-2"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${d.estado === "verificado" ? "bg-emerald-500/10 text-emerald-700" : d.estado === "revocado" ? "bg-destructive/10 text-destructive" : "bg-amber-500/10 text-amber-700"}`}>{d.estado}</span>{d.estado === "pendiente" ? <button type="button" disabled={verifyMutation.isPending} onClick={() => verifyMutation.mutate(d.id)} className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50">Verificar DNS</button> : null}{d.estado !== "revocado" ? <button type="button" disabled={revokeMutation.isPending} onClick={() => setDominioPorRevocar(d)} className="rounded-lg border border-destructive/40 px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/5 disabled:opacity-50">Revocar</button> : null}</div></div>)}</div>}
        <div className="border-t border-border p-4 text-xs text-muted-foreground">
          <p className="font-semibold text-foreground">Verificación DNS real</p>
          <p className="mt-1">En el proveedor DNS del dominio, crea un registro TXT con el nombre <code>_aurum-stores</code> y pega exactamente el token mostrado. Cuando se propague, pulsa «Verificar DNS».</p>
          <p className="mt-1">La comprobación consulta DNS público. Sólo si encuentra el token exacto se marca como verificado y se autoriza el iframe en la CSP.</p>
        </div>
      </section>
    </div>
  );
}
