import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Award, Gem, History, LockKeyhole, Sparkles, Trophy } from "lucide-react";
import { AppShell, Panel } from "@/components/AppShell";
import { useSesion } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/progreso")({
  head: () => ({
    meta: [
      { title: "AURUM PROGRESO — AURUM LAB" },
      { name: "description", content: "Prestigio, experiencia y reconocimientos de tu joyería." },
    ],
  }),
  component: AurumProgresoPage,
});

const niveles = [
  { nivel: 1, nombre: "Aprendiz", minimo: 0, maximo: 499, siguiente: 500, color: "from-stone-400 to-stone-500" },
  { nivel: 2, nombre: "Artesano", minimo: 500, maximo: 1499, siguiente: 1500, color: "from-amber-500 to-yellow-600" },
  { nivel: 3, nombre: "Maestro Joyero", minimo: 1500, maximo: 3499, siguiente: 3500, color: "from-slate-400 to-slate-600" },
  { nivel: 4, nombre: "Diamante", minimo: 3500, maximo: 6999, siguiente: 7000, color: "from-cyan-400 to-blue-500" },
  { nivel: 5, nombre: "Leyenda AURUM", minimo: 7000, maximo: null, siguiente: null, color: "from-yellow-300 to-amber-500" },
] as const;

const nombresEventos: Record<string, string> = {
  catalogo_primer_producto: "Primer producto publicado",
  catalogo_configurado: "Catálogo configurado",
  pedido_primero_completado: "Primer pedido entregado",
  pedidos_10_completados: "10 pedidos entregados",
  pedidos_50_completados: "50 pedidos entregados",
  pedidos_100_completados: "100 pedidos entregados",
  actividad_mensual: "Actividad mensual verificada",
  perfil_comercial: "Perfil comercial validado",
  aporte_comunidad: "Aporte a la comunidad validado",
  actividad_presencial: "Participación presencial validada",
};

function AurumProgresoPage() {
  const { data: sesion, isLoading: cargandoSesion } = useSesion();
  const participanteId = sesion?.participante?.id ?? null;
  const queryClient = useQueryClient();
  const [guardandoInsignia, setGuardandoInsignia] = useState(false);
  const [errorInsignia, setErrorInsignia] = useState("");
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["aurum-progreso", participanteId],
    enabled: Boolean(participanteId),
    staleTime: 30_000,
    queryFn: async () => {
      const db = supabase as any;
      const [perfilRes, eventosRes, logrosRes] = await Promise.all([
        db.from("aurum_progreso_perfiles").select("xp_total,actualizado_en,mostrar_insignia_publica").eq("participante_id", participanteId).maybeSingle(),
        db.from("aurum_progreso_eventos").select("id,codigo,xp,referencia,actor_user_id,creado_en,metadata").eq("participante_id", participanteId).order("creado_en", { ascending: false }).limit(30),
        db.from("aurum_progreso_logros").select("codigo,nombre,descripcion,xp_referencia,activo").eq("activo", true).order("xp_referencia"),
      ]);
      if (perfilRes.error) throw perfilRes.error;
      if (eventosRes.error) throw eventosRes.error;
      if (logrosRes.error) throw logrosRes.error;
      return {
        xp: Number(perfilRes.data?.xp_total ?? 0),
        actualizadoEn: perfilRes.data?.actualizado_en ?? null,
        mostrarInsigniaPublica: Boolean(perfilRes.data?.mostrar_insignia_publica),
        eventos: eventosRes.data ?? [],
        logros: logrosRes.data ?? [],
      };
    },
  });

  const xp = data?.xp ?? 0;
  const nivelActual = [...niveles].reverse().find((nivel) => xp >= nivel.minimo) ?? niveles[0];
  const siguiente = niveles.find((nivel) => nivel.nivel === nivelActual.nivel + 1);
  const progresoNivel = siguiente
    ? Math.min(100, Math.max(0, ((xp - nivelActual.minimo) / (siguiente.minimo - nivelActual.minimo)) * 100))
    : 100;
  const faltan = siguiente ? Math.max(0, siguiente.minimo - xp) : 0;

  return (
    <AppShell titulo="AURUM PROGRESO" subtitulo="Prestigio y experiencia de tu joyería">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.22em] text-gold">Prestigio de tu joyería</p>
            <h1 className="mt-1 font-display text-3xl tracking-tight sm:text-4xl">AURUM PROGRESO</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Cada logro real fortalece el prestigio de tu joyería. El XP es compartido por todo el equipo y permanece con el negocio.</p>
          </div>
          <button type="button" onClick={() => void refetch()} className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold hover:border-gold/50">
            <History className="size-4" /> Actualizar
          </button>
        </div>

        {cargandoSesion || isLoading ? (
          <Panel titulo="Cargando"><div className="py-12 text-center text-sm text-muted-foreground">Cargando el progreso de tu joyería…</div></Panel>
        ) : !participanteId ? (
          <Panel titulo="Vinculación requerida"><div className="py-12 text-center"><LockKeyhole className="mx-auto size-8 text-muted-foreground" /><p className="mt-3 font-semibold">No hay una joyería vinculada</p><p className="mt-1 text-sm text-muted-foreground">Vincula esta cuenta a una joyería para consultar su progreso.</p></div></Panel>
        ) : isError ? (
          <Panel titulo="Error de carga"><div className="py-10 text-center"><p className="font-semibold">No se pudo cargar AURUM PROGRESO</p><p className="mt-1 text-sm text-muted-foreground">Comprueba que las tablas SQL estén instaladas y que tu cuenta tenga acceso.</p><button type="button" onClick={() => void refetch()} className="mt-4 rounded-xl bg-gold px-4 py-2 text-sm font-bold text-black">Reintentar</button></div></Panel>
        ) : (
          <>
            {(sesion?.roles.includes("dueno") || sesion?.roles.includes("gerente")) ? <Panel titulo="Insignia pública">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-gold/10 p-3 text-gold"><Sparkles className="size-5" /></div>
                  <div>
                    <p className="text-sm font-semibold">Mostrar mi insignia en el Directorio</p>
                    <p className="mt-1 max-w-xl text-xs leading-5 text-muted-foreground">Si lo activas, el perfil público de tu joyería mostrará únicamente el nivel alcanzado: {nivelActual.nombre}. No se publicarán tus XP ni el historial de actividad.</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">{data?.mostrarInsigniaPublica ? "Tu insignia está visible públicamente." : "Tu insignia está oculta."}</p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={guardandoInsignia}
                  aria-pressed={Boolean(data?.mostrarInsigniaPublica)}
                  onClick={async () => {
                    if (!participanteId) return;
                    setGuardandoInsignia(true);
                    setErrorInsignia("");
                    try {
                      const { error } = await (supabase as any).rpc("aurum_progreso_configurar_insignia_publica", {
                        _mostrar: !data?.mostrarInsigniaPublica,
                      });
                      if (error) throw error;
                      await queryClient.invalidateQueries({ queryKey: ["aurum-progreso", participanteId] });
                    } catch (error) {
                      setErrorInsignia(error instanceof Error ? error.message : "No se pudo actualizar la visibilidad.");
                    } finally {
                      setGuardandoInsignia(false);
                    }
                  }}
                  className={`inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl px-4 py-2 text-xs font-bold transition disabled:cursor-wait disabled:opacity-60 ${data?.mostrarInsigniaPublica ? "border border-border bg-card text-foreground hover:bg-muted" : "bg-gold text-black hover:brightness-105"}`}
                >
                  {guardandoInsignia ? "Guardando…" : data?.mostrarInsigniaPublica ? "Ocultar insignia" : "Mostrar insignia"}
                </button>
              </div>
              {errorInsignia ? <p role="alert" className="mt-3 rounded-lg bg-destructive/10 p-2 text-xs text-destructive">{errorInsignia}</p> : null}
            </Panel> : null}

            <section className="relative overflow-hidden rounded-3xl border border-gold/25 bg-gradient-to-br from-[#172838] via-[#20394b] to-[#111b27] p-6 text-white shadow-raised sm:p-8">
              <div className="pointer-events-none absolute -right-12 -top-16 size-64 rounded-full border border-white/10" />
              <div className="pointer-events-none absolute -right-2 -top-6 size-44 rounded-full border border-white/10" />
              <div className="relative grid gap-6 md:grid-cols-[1fr_auto] md:items-center">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.18em] text-[#e9c65f]"><Gem className="size-4" /> Nivel {nivelActual.nivel}</div>
                  <h2 className="mt-2 font-display text-3xl sm:text-4xl">{nivelActual.nombre}</h2>
                  <p className="mt-2 text-sm text-white/70">{siguiente ? `Te faltan ${faltan.toLocaleString("es-PE")} XP para alcanzar ${siguiente.nombre}.` : "Has alcanzado el máximo nivel de prestigio."}</p>
                  <div className="mt-6 max-w-xl">
                    <div className="mb-2 flex justify-between text-xs text-white/75"><span>Progreso al siguiente nivel</span><span>{Math.round(progresoNivel)}%</span></div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-gradient-to-r from-[#e9c65f] to-[#fff0a8] transition-all" style={{ width: `${progresoNivel}%` }} /></div>
                    {siguiente ? <p className="mt-2 text-[11px] text-white/55">{xp.toLocaleString("es-PE")} / {siguiente.minimo.toLocaleString("es-PE")} XP</p> : null}
                  </div>
                </div>
                <div className="flex size-32 flex-col items-center justify-center rounded-full border border-[#e9c65f]/35 bg-white/[.06] text-center shadow-[0_0_50px_rgba(233,198,95,.12)]">
                  <Sparkles className="mb-1 size-5 text-[#e9c65f]" />
                  <strong className="font-display text-3xl tabular-nums">{xp.toLocaleString("es-PE")}</strong>
                  <span className="text-[10px] font-bold uppercase tracking-[.2em] text-white/65">XP total</span>
                </div>
              </div>
            </section>

            <div className="grid gap-4 sm:grid-cols-2">
              <Panel titulo="Reconocimientos registrados"><div className="flex items-center gap-3"><div className="rounded-xl bg-gold/10 p-3 text-gold"><Trophy className="size-5" /></div><div><p className="text-xs text-muted-foreground">Reconocimientos registrados</p><p className="text-2xl font-bold tabular-nums">{data?.eventos.length ?? 0}</p></div></div></Panel>
              <Panel titulo="Siguiente meta"><div className="flex items-center gap-3"><div className="rounded-xl bg-gold/10 p-3 text-gold"><Award className="size-5" /></div><div><p className="text-xs text-muted-foreground">Siguiente meta</p><p className="text-lg font-bold">{siguiente?.nombre ?? "Leyenda AURUM"}</p><p className="text-xs text-muted-foreground">{siguiente ? `${faltan.toLocaleString("es-PE")} XP restantes` : "Nivel máximo alcanzado"}</p></div></div></Panel>
            </div>

            <section className="space-y-3">
              <div><h2 className="text-lg font-bold">Camino de prestigio</h2><p className="text-xs text-muted-foreground">Cinco niveles compartidos por el equipo de la joyería.</p></div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                {niveles.map((nivel) => {
                  const alcanzado = xp >= nivel.minimo;
                  const actual = nivel.nivel === nivelActual.nivel;
                  return <div key={nivel.nivel} className={`rounded-2xl border p-4 ${actual ? "border-gold/60 bg-gold/10 shadow-card" : alcanzado ? "border-border bg-card" : "border-border/70 bg-muted/30 opacity-70"}`}>
                    <div className="flex items-center justify-between"><span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Nivel {nivel.nivel}</span>{alcanzado ? <Award className="size-4 text-gold" /> : <LockKeyhole className="size-4 text-muted-foreground" />}</div>
                    <p className="mt-3 font-display text-lg font-semibold">{nivel.nombre}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">{nivel.minimo.toLocaleString("es-PE")} XP{nivel.maximo ? ` – ${nivel.maximo.toLocaleString("es-PE")} XP` : " en adelante"}</p>
                    {actual ? <span className="mt-3 inline-flex rounded-full bg-gold/15 px-2.5 py-1 text-[10px] font-bold text-gold-deep">Nivel actual</span> : alcanzado ? <span className="mt-3 inline-flex rounded-full bg-muted px-2.5 py-1 text-[10px] font-semibold">Alcanzado</span> : null}
                  </div>;
                })}
              </div>
            </section>

            <section className="grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
              <Panel titulo="Historial de experiencia">
                <div className="flex items-center justify-between gap-3"><div><h2 className="font-bold">Historial de experiencia</h2><p className="text-xs text-muted-foreground">Acciones verificadas que sumaron XP a la joyería.</p></div><History className="size-5 text-gold" /></div>
                <div className="mt-4 divide-y divide-border">
                  {(data?.eventos ?? []).length ? data!.eventos.map((evento: any) => <div key={evento.id} className="flex items-start justify-between gap-3 py-3"><div className="min-w-0"><p className="text-sm font-semibold">{nombresEventos[evento.codigo] ?? evento.codigo}</p><p className="mt-1 text-[11px] text-muted-foreground">{new Date(evento.creado_en).toLocaleString("es-PE", { dateStyle: "medium", timeStyle: "short" })}</p></div><span className="shrink-0 rounded-full bg-gold/10 px-2.5 py-1 text-xs font-bold text-gold-deep">+{evento.xp} XP</span></div>) : <div className="py-10 text-center"><Sparkles className="mx-auto size-7 text-muted-foreground" /><p className="mt-2 text-sm font-semibold">Tu recorrido empieza aquí</p><p className="mt-1 text-xs text-muted-foreground">Los primeros XP aparecerán al completar acciones válidas después de activar el sistema.</p></div>}
                </div>
              </Panel>
              <Panel titulo="Reconocimientos">
                <div className="flex items-center justify-between"><div><h2 className="font-bold">Reconocimientos</h2><p className="text-xs text-muted-foreground">Metas de prestigio disponibles.</p></div><Award className="size-5 text-gold" /></div>
                <div className="mt-4 space-y-3">
                  {(data?.logros ?? []).map((logro: any) => {
                    const obtenido = xp >= Number(logro.xp_referencia);
                    return <div key={logro.codigo} className="flex items-start gap-3 rounded-xl border border-border p-3"><div className={`rounded-lg p-2 ${obtenido ? "bg-gold/10 text-gold" : "bg-muted text-muted-foreground"}`}>{obtenido ? <Award className="size-4" /> : <LockKeyhole className="size-4" />}</div><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{logro.nombre}</p><p className="mt-0.5 text-[11px] text-muted-foreground">{logro.descripcion}</p></div><span className="shrink-0 text-[10px] font-bold text-muted-foreground">{Number(logro.xp_referencia).toLocaleString("es-PE")} XP</span></div>;
                  })}
                </div>
              </Panel>
            </section>
            <p className="flex items-start gap-2 text-[11px] text-muted-foreground"><ArrowUpRight className="mt-0.5 size-3.5 shrink-0" /> El XP pertenece a la joyería, no a una cuenta individual. El historial identifica al integrante que realizó cada acción.</p>
          </>
        )}
      </div>
    </AppShell>
  );
}
