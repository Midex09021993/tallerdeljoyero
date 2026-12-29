import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Building2, CheckCircle2, Clock3, FileCheck2, Search, ShieldCheck, XCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

type EstadoVerificacion = "pendiente" | "verificado" | "rechazado";
type TipoVerificacion = "identidad" | "negocio" | "documentacion" | "manual";
type Registro = {
  participante_id: string;
  nombre: string;
  tipo: string;
  ciudad: string | null;
  pais: string | null;
  estado: EstadoVerificacion;
  tipo_verificacion: TipoVerificacion | null;
  observaciones: string | null;
  verificado_en: string | null;
};

const tipos: { value: TipoVerificacion; label: string }[] = [
  { value: "identidad", label: "Identidad del responsable" },
  { value: "negocio", label: "Existencia del negocio" },
  { value: "documentacion", label: "Documentación comercial" },
  { value: "manual", label: "Validación administrativa" },
];

const estadoTexto: Record<EstadoVerificacion, string> = {
  pendiente: "Pendiente",
  verificado: "Verificado",
  rechazado: "Rechazado",
};

export function VerificacionesRankingOwner() {
  const qc = useQueryClient();
  const [buscar, setBuscar] = useState("");
  const [filtro, setFiltro] = useState<"todos" | EstadoVerificacion>("pendiente");
  const [tiposSeleccionados, setTiposSeleccionados] = useState<Record<string, TipoVerificacion>>({});
  const [notas, setNotas] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState<string | null>(null);

  const { data = [], isLoading, error, refetch } = useQuery({
    queryKey: ["owner-directorio-verificaciones"],
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("owner_listar_verificaciones_directorio");
      if (error) throw error;
      return (data ?? []) as Registro[];
    },
  });

  const registros = useMemo(() => data.filter((item) => {
    const coincideEstado = filtro === "todos" || item.estado === filtro;
    const texto = [item.nombre, item.ciudad, item.pais, item.tipo].filter(Boolean).join(" ").toLocaleLowerCase("es");
    return coincideEstado && (!buscar.trim() || texto.includes(buscar.trim().toLocaleLowerCase("es")));
  }), [data, filtro, buscar]);

  async function cambiarEstado(item: Registro, estado: EstadoVerificacion) {
    const tipo = tiposSeleccionados[item.participante_id] ?? item.tipo_verificacion ?? "manual";
    if (estado === "verificado" && !tipo) {
      toast.error("Selecciona el tipo de verificación.");
      return;
    }
    setGuardando(item.participante_id);
    try {
      const { error } = await (supabase as any).rpc("owner_actualizar_verificacion_directorio", {
        p_participante_id: item.participante_id,
        p_estado: estado,
        p_tipo_verificacion: tipo,
        p_observaciones: (notas[item.participante_id] ?? item.observaciones ?? "").trim() || null,
      });
      if (error) throw error;
      toast.success(estado === "verificado"
        ? "Joyería verificada. Se actualizará su puntuación del Ranking AURUM."
        : estado === "rechazado" ? "Verificación rechazada." : "Verificación devuelta a pendiente.");
      await qc.invalidateQueries({ queryKey: ["owner-directorio-verificaciones"] });
      await qc.invalidateQueries({ queryKey: ["directorio-comunidad-publica"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo actualizar la verificación.");
    } finally {
      setGuardando(null);
    }
  }

  const conteo = {
    pendiente: data.filter((item) => item.estado === "pendiente").length,
    verificado: data.filter((item) => item.estado === "verificado").length,
    rechazado: data.filter((item) => item.estado === "rechazado").length,
  };

  return (
    <section className="space-y-5">
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex items-start gap-3">
          <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><ShieldCheck className="size-5" /></div>
          <div>
            <h2 className="font-semibold">Verificaciones del Ranking AURUM</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Revisa la identidad y legitimidad de las joyerías y talleres. La aprobación concede los 20 puntos de verificación del ranking.</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-border p-3"><p className="text-xs text-muted-foreground">Pendientes</p><p className="mt-1 text-2xl font-semibold tabular-nums">{conteo.pendiente}</p></div>
          <div className="rounded-xl border border-border p-3"><p className="text-xs text-muted-foreground">Verificados</p><p className="mt-1 text-2xl font-semibold tabular-nums">{conteo.verificado}</p></div>
          <div className="rounded-xl border border-border p-3"><p className="text-xs text-muted-foreground">Rechazados</p><p className="mt-1 text-2xl font-semibold tabular-nums">{conteo.rechazado}</p></div>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input value={buscar} onChange={(event) => setBuscar(event.target.value)} placeholder="Buscar joyería o taller…" className="h-11 w-full rounded-xl border border-border bg-card pl-9 pr-3 text-sm outline-none focus:border-primary" />
        </label>
        <select value={filtro} onChange={(event) => setFiltro(event.target.value as typeof filtro)} className="h-11 rounded-xl border border-border bg-card px-3 text-sm">
          <option value="pendiente">Pendientes</option><option value="todos">Todos los estados</option><option value="verificado">Verificados</option><option value="rechazado">Rechazados</option>
        </select>
      </div>

      {isLoading ? <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">Cargando verificaciones…</div>
        : error ? <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm"><p>No se pudo cargar el registro de verificaciones.</p><p className="mt-1 text-xs text-muted-foreground">{error instanceof Error ? error.message : "Error de consulta."}</p><button type="button" onClick={() => void refetch()} className="mt-3 rounded-lg border border-border px-3 py-2 text-xs">Reintentar</button></div>
        : registros.length === 0 ? <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center"><Building2 className="mx-auto size-7 text-muted-foreground" /><p className="mt-3 text-sm font-medium">No hay resultados para este filtro.</p><p className="mt-1 text-xs text-muted-foreground">Las joyerías visibles en el directorio aparecerán aquí.</p></div>
        : <div className="space-y-3">{registros.map((item) => {
          const estado = item.estado ?? "pendiente";
          const tipo = tiposSeleccionados[item.participante_id] ?? item.tipo_verificacion ?? "manual";
          const busy = guardando === item.participante_id;
          return <article key={item.participante_id} className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-muted"><Building2 className="size-5 text-muted-foreground" /></div>
                <div className="min-w-0"><h3 className="font-semibold">{item.nombre}</h3><p className="mt-1 text-xs text-muted-foreground">{[item.tipo, item.ciudad, item.pais].filter(Boolean).join(" · ")}</p></div>
              </div>
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${estado === "verificado" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : estado === "rechazado" ? "border-red-200 bg-red-50 text-red-700" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
                {estado === "verificado" ? <BadgeCheck className="size-3.5" /> : estado === "rechazado" ? <XCircle className="size-3.5" /> : <Clock3 className="size-3.5" />}
                {estadoTexto[estado]}
              </span>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-medium">Tipo de verificación
                <select value={tipo} onChange={(event) => setTiposSeleccionados((prev) => ({ ...prev, [item.participante_id]: event.target.value as TipoVerificacion }))} className="mt-1.5 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm">
                  {tipos.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </label>
              <label className="text-xs font-medium">Observaciones internas
                <input value={notas[item.participante_id] ?? item.observaciones ?? ""} onChange={(event) => setNotas((prev) => ({ ...prev, [item.participante_id]: event.target.value }))} maxLength={1000} placeholder="Notas de revisión…" className="mt-1.5 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm" />
              </label>
            </div>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              {estado !== "verificado" && <button type="button" disabled={busy} onClick={() => void cambiarEstado(item, "verificado")} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3.5 py-2.5 text-xs font-semibold text-white disabled:opacity-50"><CheckCircle2 className="size-4" />{busy ? "Guardando…" : "Aprobar y verificar"}</button>}
              {estado !== "rechazado" && <button type="button" disabled={busy} onClick={() => void cambiarEstado(item, "rechazado")} className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700 disabled:opacity-50"><XCircle className="size-4" />Rechazar</button>}
              {estado !== "pendiente" && <button type="button" disabled={busy} onClick={() => void cambiarEstado(item, "pendiente")} className="rounded-lg border border-border px-3.5 py-2.5 text-xs font-medium disabled:opacity-50">Volver a pendiente</button>}
            </div>
            {estado === "verificado" && item.verificado_en && <p className="mt-3 text-right text-[11px] text-muted-foreground"><FileCheck2 className="mr-1 inline size-3.5" />Verificado el {new Date(item.verificado_en).toLocaleDateString("es-PE")}</p>}
          </article>;
        })}</div>}
    </section>
  );
}
