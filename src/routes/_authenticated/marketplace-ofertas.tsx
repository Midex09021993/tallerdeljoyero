import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BadgePercent, CalendarClock, ExternalLink, LoaderCircle, Save, Tag } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { useSesion } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/marketplace-ofertas")({
  head: () => ({ meta: [{ title: "Ofertas del marketplace — AURUM LAB" }] }),
  component: MarketplaceOfertasPage,
});

type ProductoOferta = {
  id: string; titulo: string; precio: number; moneda: string;
  precio_oferta: number | null; oferta_activa: boolean;
  oferta_desde: string | null; oferta_hasta: string | null; estado: string;
};
type OfertaPayload = {
  precio_oferta: number | null; oferta_activa: boolean;
  oferta_desde: string | null; oferta_hasta: string | null;
};

function fechaLocal(valor: string | null) {
  if (!valor) return "";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return "";
  return new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
function fechaIso(valor: string) {
  if (!valor.trim()) return null;
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) throw new Error("Revisa la fecha de la promoción.");
  return fecha.toISOString();
}

function OfertaEditor({ producto, onSave, saving }: {
  producto: ProductoOferta; onSave: (id: string, payload: OfertaPayload) => Promise<void>; saving: boolean;
}) {
  const [activa, setActiva] = useState(producto.oferta_activa);
  const [precioOferta, setPrecioOferta] = useState(producto.precio_oferta == null ? "" : String(producto.precio_oferta));
  const [desde, setDesde] = useState(fechaLocal(producto.oferta_desde));
  const [hasta, setHasta] = useState(fechaLocal(producto.oferta_hasta));
  useEffect(() => {
    setActiva(producto.oferta_activa);
    setPrecioOferta(producto.precio_oferta == null ? "" : String(producto.precio_oferta));
    setDesde(fechaLocal(producto.oferta_desde));
    setHasta(fechaLocal(producto.oferta_hasta));
  }, [producto]);

  async function guardar() {
    const precio = precioOferta.trim() ? Number(precioOferta) : null;
    if (activa && (precio === null || !Number.isFinite(precio) || precio <= 0 || precio >= producto.precio)) {
      toast.error("El precio de oferta debe ser mayor que cero y menor que el precio normal.");
      return;
    }
    try {
      const ofertaDesde = fechaIso(desde);
      const ofertaHasta = fechaIso(hasta);
      if (ofertaDesde && ofertaHasta && new Date(ofertaHasta) <= new Date(ofertaDesde)) {
        toast.error("La fecha de fin debe ser posterior al inicio.");
        return;
      }
      await onSave(producto.id, { precio_oferta: precio, oferta_activa: activa, oferta_desde: ofertaDesde, oferta_hasta: ofertaHasta });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo guardar la oferta.");
    }
  }

  const tienePrecio = producto.precio_oferta !== null && producto.precio_oferta > 0 && producto.precio_oferta < producto.precio;
  const descuento = tienePrecio ? Math.round((1 - Number(producto.precio_oferta) / producto.precio) * 100) : 0;
  return (
    <article className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-[.16em] text-muted-foreground">Marketplace · {producto.estado}</p><h3 className="mt-1 font-semibold">{producto.titulo}</h3><p className="mt-1 text-sm text-muted-foreground">Precio normal: <strong className="text-foreground">{producto.moneda} {producto.precio.toFixed(2)}</strong></p></div>
        {activa && tienePrecio ? <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900"><BadgePercent className="size-4" /> {descuento}% de descuento</span> : <span className="rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground">Sin oferta activa</span>}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1.5 text-xs font-medium">Precio promocional<input type="number" min="0.01" max={producto.precio - 0.01} step="0.01" value={precioOferta} onChange={(event) => setPrecioOferta(event.target.value)} placeholder="Ej. 19.90" className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm" /></label>
        <label className="space-y-1.5 text-xs font-medium">Inicio (opcional)<input type="datetime-local" value={desde} onChange={(event) => setDesde(event.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm" /></label>
        <label className="space-y-1.5 text-xs font-medium">Fin (opcional)<input type="datetime-local" value={hasta} onChange={(event) => setHasta(event.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm" /></label>
        <div className="flex flex-col justify-end gap-2"><label className="flex items-center gap-2 rounded-xl border border-border px-3 py-2.5 text-sm"><input type="checkbox" checked={activa} onChange={(event) => setActiva(event.target.checked)} /> Oferta activa</label><button type="button" onClick={() => void guardar()} disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gold px-4 py-2.5 text-sm font-semibold text-ink disabled:opacity-50">{saving ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />} Guardar oferta</button></div>
      </div>
      <p className="mt-3 text-[11px] text-muted-foreground">Sin fechas, la promoción permanece activa hasta que la pauses. Solo aparece en diseños publicados.</p>
    </article>
  );
}

function MarketplaceOfertasPage() {
  const { data: sesion, isLoading: cargandoSesion } = useSesion();
  const queryClient = useQueryClient();
  const autorizado = Boolean(sesion?.esDueno);
  const [savingId, setSavingId] = useState<string | null>(null);
  const { data: productos = [], isLoading, error } = useQuery({
    queryKey: ["marketplace-ofertas-admin"], enabled: autorizado, staleTime: 15_000,
    queryFn: async () => {
      const { data, error: queryError } = await supabase.from("archivos_digitales_marketplace")
        .select("id, titulo, precio, moneda, precio_oferta, oferta_activa, oferta_desde, oferta_hasta, estado")
        .order("created_at", { ascending: false });
      if (queryError) throw queryError;
      return (data ?? []) as ProductoOferta[];
    },
  });
  async function guardarOferta(id: string, payload: OfertaPayload) {
    setSavingId(id);
    try {
      const { error: updateError } = await supabase.from("archivos_digitales_marketplace").update(payload).eq("id", id);
      if (updateError) throw updateError;
      await queryClient.invalidateQueries({ queryKey: ["marketplace-ofertas-admin"] });
      await queryClient.invalidateQueries({ queryKey: ["marketplace-archivos-digitales"] });
      toast.success("Oferta guardada. El catálogo público reflejará el cambio.");
    } finally { setSavingId(null); }
  }

  if (cargandoSesion) return <AppShell titulo="Ofertas marketplace" subtitulo="Verificando permisos…"><p className="rounded-xl border border-border p-5 text-sm">Cargando sesión…</p></AppShell>;
  if (!autorizado) return <AppShell titulo="Ofertas marketplace" subtitulo="Acceso restringido"><section className="rounded-2xl border border-border bg-card p-6"><h2 className="font-semibold">Acceso reservado al dueño general</h2><p className="mt-2 text-sm text-muted-foreground">Solo el propietario de AURUM LAB puede administrar las promociones de la tienda digital.</p><Link to="/inicio" className="mt-4 inline-flex items-center gap-2 text-sm text-gold"><ArrowLeft className="size-4" /> Volver al inicio</Link></section></AppShell>;

  return <AppShell titulo="Ofertas marketplace" subtitulo="Promociones de los diseños publicados">
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/20 bg-card p-5">
        <div className="flex items-start gap-3"><div className="grid size-11 place-items-center rounded-xl bg-gold/10 text-gold"><Tag className="size-5" /></div><div><h2 className="font-semibold">Centro de promociones</h2><p className="mt-1 text-sm text-muted-foreground">Selecciona cualquier diseño publicado y define su precio promocional y vigencia.</p></div></div>
        <Link to="/galeria-joyas" target="_blank" className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm hover:border-gold/50"><ExternalLink className="size-4" /> Ver tienda pública</Link>
      </header>
      {error ? <p role="alert" className="rounded-xl border border-destructive/30 bg-card p-4 text-sm text-destructive">No se pudieron cargar los diseños: {error.message}</p> : null}
      {isLoading ? <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground"><LoaderCircle className="mr-2 inline size-4 animate-spin" /> Cargando diseños…</div> : null}
      {!isLoading && !error && productos.length === 0 ? <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center"><CalendarClock className="mx-auto size-8 text-muted-foreground" /><h3 className="mt-3 font-semibold">Todavía no hay diseños</h3><p className="mt-1 text-sm text-muted-foreground">Cuando se publiquen archivos en la tienda, podrás crear ofertas desde aquí.</p></div> : null}
      <div className="space-y-3">{productos.map((producto) => <OfertaEditor key={producto.id} producto={producto} onSave={guardarOferta} saving={savingId === producto.id} />)}</div>
    </div>
  </AppShell>;
}
