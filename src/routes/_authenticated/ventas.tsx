import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertCircle, ArrowRight, Banknote, Box, CheckCircle2, ClipboardList, CreditCard, PackageCheck, Search, Truck, Plus, Minus, ShoppingCart, UserRound, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useSedeFiltroDueno } from "@/hooks/use-sede-filtro-dueno";
import { areaCoincide, useSesion } from "@/lib/auth";
import { estadoClases, esEstadoFinalPedido, resumenFinancieroContrato, useContratos, usePagosContratos, usePedidos, type Pedido } from "@/lib/taller-db";
import { fmtFecha } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/ventas")({
  head: () => ({ meta: [{ title: "Ventas — Taller del Joyero" }, { name: "description", content: "Centro comercial de cobros, cartera, despacho y entrega del taller." }] }),
  component: Ventas2Page,
});

type Vista = "cartera" | "cobros" | "despacho" | "entregados";
type ModoVentas = "caja" | "gestion";

function Ventas2Page() {
  const navigate = useNavigate();
  const { data: sesion } = useSesion();
  const puedeGestionar = Boolean(sesion?.esAdmin || sesion?.areas.some((a) => areaCoincide(a, "Área ventas")));
  const { data: pedidos = [], isLoading: loadingPedidos, isError: errorPedidos, refetch: recargarPedidos } = usePedidos();
  const { data: contratos = [], isLoading: loadingContratos, isError: errorContratos, refetch: recargarContratos } = useContratos(puedeGestionar);
  const { filtrarPedidos, etiquetaSede } = useSedeFiltroDueno();
  const contratosSede = filtrarPedidos(contratos);
  const { data: pagos = [], isError: errorPagos, refetch: recargarPagos } = usePagosContratos(contratosSede, puedeGestionar);
  const [modo, setModo] = useState<ModoVentas>("caja");
  const [vista, setVista] = useState<Vista>("cartera");
  const [busqueda, setBusqueda] = useState("");

  const pedidosSede = useMemo(() => filtrarPedidos(pedidos), [filtrarPedidos, pedidos]);
  const pedidosVenta = pedidosSede.filter((p) => p.area_actual === "Área ventas" || ["Listo para Entrega", "En Camino", "Entregado"].includes(p.estado));
  const activos = pedidosVenta.filter((p) => !esEstadoFinalPedido(p.estado));
  const porEntregar = pedidosVenta.filter((p) => p.estado === "Listo para Entrega" || p.ventas_estado === "Listo para Entrega");
  const enCamino = pedidosVenta.filter((p) => p.estado === "En Camino" || p.ventas_estado === "En Camino");
  const entregados = pedidosVenta.filter((p) => p.estado === "Entregado" || p.ventas_estado === "Entregado");

  const finanzas = useMemo(() => contratosSede.map((c) => ({ contratoId: c.id, moneda: c.moneda || "PEN", ...resumenFinancieroContrato(c, pagos.filter((p) => p.contrato_id === c.id)) })), [contratosSede, pagos]);
  const finanzasPorContrato = useMemo(() => new Map(finanzas.map((f) => [f.contratoId, f])), [finanzas]);
  const totalesPorMoneda = useMemo(() => {
    const totales = new Map<string, { total: number; abonado: number; saldo: number }>();
    for (const financiero of finanzas) {
      const actual = totales.get(financiero.moneda) ?? { total: 0, abonado: 0, saldo: 0 };
      actual.total += financiero.total;
      actual.abonado += financiero.abonado;
      actual.saldo += financiero.saldo;
      totales.set(financiero.moneda, actual);
    }
    return [...totales.entries()];
  }, [finanzas]);
  const moneyTotal = (campo: "total" | "abonado" | "saldo") => {
    const valores = totalesPorMoneda.filter(([, montos]) => montos[campo] !== 0);
    return valores.length
      ? valores.map(([moneda, montos]) => money(montos[campo], moneda)).join(" · ")
      : money(0, contratosSede[0]?.moneda ?? "PEN");
  };
  const moneyForPedido = (pedido: Pedido, valor: number) =>
    money(valor, (pedido.contrato_id ? finanzasPorContrato.get(pedido.contrato_id)?.moneda : undefined) ?? "PEN");
  const saldoPedido = (p: Pedido) => {
    const financiero = p.contrato_id ? finanzasPorContrato.get(p.contrato_id) : undefined;
    return financiero ? financiero.saldo : p.saldo;
  };
  const cobrosPendientes = finanzas.filter((f) => f.saldo > 0).length;

  const base = vista === "cobros" ? pedidosVenta.filter((p) => saldoPedido(p) > 0 || !p.contrato_id) : vista === "despacho" ? [...porEntregar, ...enCamino] : vista === "entregados" ? entregados : activos;
  const lista = base.filter((p) => {
    const q = busqueda.trim().toLowerCase();
    return !q || [p.referencia, p.cliente, p.trabajo, p.pieza, p.contrato, p.guia_envio, p.medio_envio].some((v) => (v ?? "").toLowerCase().includes(q));
  });

  return (
    <AppShell
      titulo="Ventas"
      subtitulo={loadingPedidos || loadingContratos ? "Sincronizando cartera…" : `Control comercial y cierre de pedidos · ${etiquetaSede}`}
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-2 shadow-card">
        <div className="flex gap-1">
          <button type="button" onClick={() => setModo("caja")} className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${modo === "caja" ? "bg-gold text-black shadow-sm" : "text-muted-foreground hover:bg-surface-muted"}`}>Nueva venta · Caja</button>
          <button type="button" onClick={() => setModo("gestion")} className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${modo === "gestion" ? "bg-gold text-black shadow-sm" : "text-muted-foreground hover:bg-surface-muted"}`}>Gestión comercial</button>
        </div>
        <span className="px-3 text-xs text-muted-foreground">{etiquetaSede}</span>
      </div>
      {modo === "caja" ? <CajaPOS participanteId={sesion?.participante?.id ?? null} /> : <>
      {(errorPedidos || errorContratos || errorPagos) ? <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/60 bg-amber-50 px-4 py-3 text-sm text-amber-900"><div className="flex items-start gap-2"><AlertCircle className="mt-0.5 size-4 shrink-0"/><span>Hay consultas que no respondieron. Los indicadores y listas pueden estar incompletos; no se consideran datos vacíos como resultados confirmados.</span></div><button type="button" onClick={() => { void recargarPedidos(); void recargarContratos(); void recargarPagos(); }} className="rounded-lg border border-amber-400/50 px-3 py-1.5 text-xs font-semibold">Reintentar consultas</button></div> : null}
      <section className="overflow-hidden rounded-[28px] border border-gold/20 bg-card shadow-raised">
        <div className="relative p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-24 -top-32 size-80 rounded-full bg-gold/10 blur-3xl" />
          <div className="relative grid gap-7 xl:grid-cols-[1fr_420px] xl:items-end">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.22em] text-gold">Centro comercial</p>
              <h2 className="mt-2 font-display text-3xl tracking-tight sm:text-4xl">Dinero, entrega y cierre</h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">Una vista operativa para saber qué está pendiente de cobro, qué puede entregarse y qué pedidos ya cerraron.</p>
            </div>
            <div className="rounded-2xl border border-border bg-surface-muted/70 p-5">
              <p className="text-[10px] font-bold uppercase tracking-[.18em] text-muted-foreground">Saldo de cartera</p>
              <p className="mt-2 text-3xl font-semibold tabular-nums">{moneyTotal("saldo")}</p>
              <div className="mt-3 flex items-center justify-between text-xs"><span className="text-muted-foreground">{cobrosPendientes} contratos pendientes</span><span className="font-semibold">{moneyTotal("abonado")} cobrado</span></div>
            </div>
          </div>
        </div>
      </section>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Metric icon={ClipboardList} label="Cartera activa" value={activos.length} />
        <Metric icon={CreditCard} label="Pendiente de cobro" value={moneyTotal("saldo")} tone="warning" />
        <Metric icon={Banknote} label="Cobrado" value={moneyTotal("abonado")} tone="positive" />
        <Metric icon={Truck} label="Listos para entregar" value={porEntregar.length} />
        <Metric icon={PackageCheck} label="En camino" value={enCamino.length} />
      </div>

      <section className="mt-5 overflow-hidden rounded-[24px] border border-border bg-card shadow-card">
        <div className="border-b border-border p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div><h2 className="text-lg font-semibold">Flujo comercial</h2><p className="mt-1 text-xs text-muted-foreground">Selecciona el momento del ciclo que quieres gestionar.</p></div>
            <div className="relative w-full lg:w-80"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar pedido, cliente, contrato o guía…" className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-sm outline-none focus:border-gold/50" /></div>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {([["cartera","Cartera",activos.length],["cobros","Cobros",cobrosPendientes],["despacho","Despacho",porEntregar.length+enCamino.length],["entregados","Cerrados",entregados.length]] as const).map(([id,label,count]) => (
              <button key={id} type="button" onClick={() => setVista(id)} className={`rounded-xl border px-3 py-3 text-left transition ${vista===id ? "border-gold/30 bg-gold/[.07] shadow-card" : "border-border bg-surface-muted hover:border-gold/20"}`}>
                <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</span>
                <span className="mt-1 block text-xl font-semibold tabular-nums">{count}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full text-left">
            <thead className="border-b border-border bg-surface-muted/60"><tr>{["Pedido","Cliente","Taller","Venta","Estado","Compromiso","Saldo",""] .map((h)=><th key={h} className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-border">{lista.map((p)=><VentaRow key={p.id} pedido={{...p, saldo: saldoPedido(p)}} moneda={(p.contrato_id ? finanzasPorContrato.get(p.contrato_id)?.moneda : undefined) ?? "PEN"} onOpen={()=>navigate({to:"/ventas/$id",params:{id:p.id}})}/>)}</tbody>
          </table>
        </div>
        <div className="divide-y divide-border lg:hidden">{lista.map((p)=>(
          <button key={p.id} type="button" onClick={()=>navigate({to:"/ventas/$id",params:{id:p.id}})} className="w-full p-4 text-left transition hover:bg-surface-muted/50">
            <div className="flex items-start justify-between gap-3"><div><b className="text-sm">{p.referencia}</b><p className="mt-1 text-xs text-muted-foreground">{p.cliente || "Cliente pendiente"}</p></div><Status estado={p.estado}/></div>
            <p className="mt-4 text-sm font-medium">{p.trabajo || p.pieza || "Pedido"}</p>
            <div className="mt-2 flex flex-wrap gap-2 text-[10px] font-semibold"><span className="rounded-lg bg-gold/10 px-2 py-1 text-gold-deep">{p.sede_nombre || "Taller no asignado"}</span><span className="rounded-lg bg-surface-muted px-2 py-1">{moneyForPedido(p, saldoPedido(p))} pendiente</span></div>
            <div className="mt-3 flex justify-between text-xs text-muted-foreground"><span>{p.medio_envio || "Entrega en taller"}</span><span>{fmtFecha(p.fecha_entrega) || "Sin fecha"}</span></div>
          </button>
        ))}</div>
        {!lista.length ? <div className="p-12 text-center text-sm text-muted-foreground">No hay registros en esta vista.</div> : null}
      </section>

      <section className="mt-5 grid gap-4 lg:grid-cols-3">
        <AreaCard icon={CreditCard} title="Cobranza" text={`${cobrosPendientes} contratos tienen saldo pendiente por ${moneyTotal("saldo")}.`} />
        <AreaCard icon={Truck} title="Despacho" text={`${porEntregar.length} pedidos esperan preparación o entrega y ${enCamino.length} están en camino.`} />
        <AreaCard icon={CheckCircle2} title="Cierre" text={`${entregados.length} pedidos aparecen como entregados en la vista actual.`} />
      </section>
      </>}
    </AppShell>
  );
}

function CajaPOS({ participanteId }: { participanteId: string | null }) {
  type ProductoPOS = { id: string; codigo: string; nombre: string; categoria: string; imagen: string | null; precio: number | null; moneda: string };
  type Linea = ProductoPOS & { cantidad: number };
  const [buscar, setBuscar] = useState("");
  const [cliente, setCliente] = useState("");
  const [carrito, setCarrito] = useState<Linea[]>([]);
  const { data: productos = [], isLoading, isError } = useQuery({
    queryKey: ["ventas-pos-productos", participanteId],
    enabled: Boolean(participanteId),
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("catalogo_productos")
        .select("id,codigo,nombre,categoria,imagen_principal_url,precio_desde,moneda")
        .eq("participante_id", participanteId!).eq("publicado", true).order("nombre");
      if (error) throw error;
      return (data ?? []).map((p) => ({ id: p.id, codigo: p.codigo ?? "", nombre: p.nombre, categoria: p.categoria ?? "Joyería", imagen: p.imagen_principal_url, precio: p.precio_desde, moneda: p.moneda ?? "PEN" })) as ProductoPOS[];
    },
  });
  const filtrados = productos.filter((p) => !buscar.trim() || [p.nombre,p.codigo,p.categoria].some((v) => v.toLowerCase().includes(buscar.trim().toLowerCase())));
  const agregar = (producto: ProductoPOS) => setCarrito((prev) => {
    const actual = prev.find((linea) => linea.id === producto.id);
    return actual ? prev.map((linea) => linea.id === producto.id ? { ...linea, cantidad: linea.cantidad + 1 } : linea : [...prev, { ...producto, cantidad: 1 }];
  });
  const cambiarCantidad = (id: string, delta: number) => setCarrito((prev) => prev.map((l) => l.id === id ? { ...l, cantidad: Math.max(1, l.cantidad + delta) } : l);
  const quitar = (id: string) => setCarrito((prev) => prev.filter((l) => l.id !== id));
  const subtotal = carrito.reduce((sum, l) => sum + (l.precio ?? 0) * l.cantidad, 0);
  const moneda = carrito[0]?.moneda ?? "PEN";
  const monedasMixtas = carrito.some((l) => l.moneda !== moneda);
  const cantidad = carrito.reduce((sum, l) => sum + l.cantidad, 0);
  return <div className="overflow-hidden rounded-[26px] border border-border bg-card shadow-raised">
    <div className="grid min-h-[680px] xl:grid-cols-[minmax(0,1fr)_370px]">
      <section className="min-w-0 border-b border-border p-4 sm:p-6 xl:border-b-0 xl:border-r">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-gold">Punto de venta</p><h2 className="mt-1 text-xl font-semibold">Seleccionar productos</h2></div>
          <span className="rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground">{productos.length} productos</span>
        </div>
        <div className="mt-5 flex gap-2">
          <div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar nombre, SKU o categoría…" className="h-11 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-sm outline-none focus:border-gold/50"/></div>
          <button type="button" onClick={() => setBuscar("")} aria-label="Limpiar búsqueda" className="grid size-11 shrink-0 place-items-center rounded-xl border border-border hover:bg-surface-muted"><X className="size-4"/></button>
        </div>
        {isLoading ? <div className="mt-8 rounded-2xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">Cargando catálogo…</div> : isError ? <div role="alert" className="mt-8 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">No se pudo cargar el catálogo. Vuelve a intentarlo.</div> : !filtrados.length ? <div className="mt-8 rounded-2xl border border-dashed border-border p-12 text-center"><Box className="mx-auto size-8 text-muted-foreground"/><p className="mt-3 text-sm font-medium">No encontramos productos</p><p className="mt-1 text-xs text-muted-foreground">{productos.length ? "Prueba con otra búsqueda." : "Publica productos en tu catálogo para que aparezcan aquí."}</p></div> :
        <div className="mt-5 grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">{filtrados.map((p) => <button key={p.id} type="button" onClick={() => agregar(p)} className="group overflow-hidden rounded-2xl border border-border bg-background text-left transition hover:border-gold/40 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
          <div className="relative aspect-[5/3] overflow-hidden bg-surface-muted">{p.imagen ? <img src={p.imagen} alt={p.nombre} className="size-full object-cover transition duration-300 group-hover:scale-[1.03]"/> : <div className="grid size-full place-items-center bg-gradient-to-br from-surface-muted to-background"><GemPOS/></div>}<span className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-background/90 text-foreground shadow-sm"><Plus className="size-4"/></span></div>
          <div className="p-3"><p className="text-[10px] uppercase tracking-wider text-muted-foreground">{p.codigo || p.categoria}</p><p className="mt-1 line-clamp-1 text-sm font-semibold">{p.nombre}</p><p className="mt-2 text-sm font-semibold text-gold">{p.precio !== null ? money(p.precio,p.moneda) : "Consultar precio"}{p.precio !== null ? <span className="ml-1 text-[10px] font-normal text-muted-foreground">desde</span> : null}</p></div>
        </button>)}</div>}
      </section>
      <aside className="flex min-w-0 flex-col bg-surface-muted/30 p-4 sm:p-5">
        <div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Venta actual</h2><span className="inline-flex items-center gap-1 rounded-full bg-gold/10 px-2.5 py-1 text-xs font-semibold text-gold"><ShoppingCart className="size-3.5"/>{cantidad} items</span></div>
        <div className="mt-4 rounded-xl border border-border bg-card p-3"><label className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground"><UserRound className="size-3.5"/> Cliente</label><input value={cliente} onChange={(e) => setCliente(e.target.value)} placeholder="Nombre del cliente (opcional)" className="mt-2 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-gold/50"/></div>
        <div className="mt-4 flex-1 space-y-2 overflow-y-auto xl:max-h-[430px]">{!carrito.length ? <div className="grid min-h-52 place-items-center rounded-xl border border-dashed border-border p-6 text-center"><div><ShoppingCart className="mx-auto size-8 text-muted-foreground"/><p className="mt-3 text-sm font-medium">Carrito vacío</p><p className="mt-1 text-xs text-muted-foreground">Selecciona una joya del catálogo.</p></div></div> : carrito.map((l) => <div key={l.id} className="flex gap-3 rounded-xl border border-border bg-card p-3">{l.imagen ? <img src={l.imagen} alt="" className="size-16 rounded-lg object-cover"/> : <div className="grid size-16 place-items-center rounded-lg bg-surface-muted"><GemPOS/></div>}<div className="min-w-0 flex-1"><p className="line-clamp-1 text-sm font-semibold">{l.nombre}</p><p className="mt-1 text-xs text-muted-foreground">{l.precio !== null ? money(l.precio,l.moneda) : "Precio por confirmar"}</p><div className="mt-2 flex items-center gap-1"><button type="button" onClick={() => cambiarCantidad(l.id,-1)} className="grid size-7 place-items-center rounded-md border border-border hover:bg-surface-muted" aria-label="Reducir cantidad"><Minus className="size-3.5"/></button><span className="min-w-7 text-center text-xs font-semibold">{l.cantidad}</span><button type="button" onClick={() => cambiarCantidad(l.id,1)} className="grid size-7 place-items-center rounded-md border border-border hover:bg-surface-muted" aria-label="Aumentar cantidad"><Plus className="size-3.5"/></button></div></div><button type="button" onClick={() => quitar(l.id)} aria-label={`Eliminar ${l.nombre}`} className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><X className="size-3.5"/></button></div>)}</div>
        <div className="mt-4 rounded-xl border border-border bg-card p-4"><div className="space-y-2 text-sm"><div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>{monedasMixtas ? "Varias monedas" : money(subtotal,moneda)}</span></div><div className="flex justify-between text-muted-foreground"><span>Descuento</span><span>—</span></div><div className="flex justify-between text-muted-foreground"><span>Impuestos</span><span>—</span></div><div className="border-t border-border pt-3 flex items-center justify-between"><span className="font-semibold">Total estimado</span><span className="text-xl font-bold tabular-nums">{monedasMixtas ? "Varias monedas" : money(subtotal,moneda)}</span></div></div><button type="button" disabled={!carrito.length} onClick={() => toast.info("La interfaz de caja está preparada. El registro de ventas y cobro requiere conectar el flujo transaccional y su esquema de base de datos.")} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gold font-semibold text-black transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"><CreditCard className="size-4"/> Continuar al cobro</button><p className="mt-2 text-center text-[10px] text-muted-foreground">Vista POS · El cobro aún no registra transacciones</p></div>
      </aside>
    </div>
  </div>;
}
function GemPOS(){return <span className="text-xl" aria-hidden="true">💎</span>}

function VentaRow({ pedido:p, moneda, onOpen }: { pedido:Pedido; moneda:string; onOpen:()=>void }) {
  const dias = p.fecha_entrega ? Math.ceil((new Date(p.fecha_entrega).getTime()-new Date().setHours(0,0,0,0))/86400000) : null;
  const estado = p.estado === "Entregado" || p.ventas_estado === "Entregado" ? "Entregado" : p.estado === "En Camino" || p.ventas_estado === "En Camino" ? "En Camino" : p.estado === "Listo para Entrega" || p.ventas_estado === "Listo para Entrega" ? "Listo para Entrega" : p.ventas_estado || p.estado;
  return <tr onClick={onOpen} className="cursor-pointer hover:bg-surface-muted/60"><td className="px-5 py-4"><b className="text-sm">{p.referencia}</b>{p.contrato?<span className="block text-[10px] text-muted-foreground">{p.contrato}</span>:null}</td><td className="px-5 py-4 text-sm">{p.cliente||"Cliente pendiente"}</td><td className="px-5 py-4"><span className="inline-flex rounded-lg border border-border bg-surface-muted px-2.5 py-1 text-xs font-semibold">{p.sede_nombre||"Taller no asignado"}</span></td><td className="px-5 py-4 text-sm">{money(p.importe, moneda)}</td><td className="px-5 py-4"><Status estado={estado}/></td><td className="px-5 py-4 text-xs">{fmtFecha(p.fecha_entrega)||"—"}{dias!==null&&dias<0&&!esEstadoFinalPedido(p.estado)?<span className="ml-2 font-semibold text-danger">Vencido</span>:null}</td><td className="px-5 py-4 text-sm font-semibold">{money(p.saldo, moneda)}</td><td className="px-5 py-4 text-right"><ArrowRight className="ml-auto size-4 text-muted-foreground"/></td></tr>;
}
function Status({estado}:{estado:string}){return <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${estadoClases[estado]??"bg-surface-muted text-muted-foreground"}`}>{estado}</span>}
function Metric({icon:Icon,label,value,tone="neutral"}:{icon:typeof ClipboardList;label:string;value:number|string;tone?:"neutral"|"warning"|"positive"}){return <div className="rounded-2xl border border-border bg-card p-4 shadow-card"><div className="flex items-center justify-between"><span className="grid size-9 place-items-center rounded-xl bg-surface-muted text-gold"><Icon className="size-4"/></span><span className={`text-xl font-semibold tabular-nums ${tone==="warning"?"text-warning":tone==="positive"?"text-success":"text-foreground"}`}>{value}</span></div><p className="mt-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</p></div>}
function AreaCard({icon:Icon,title,text}:{icon:typeof CreditCard;title:string;text:string}){return <div className="rounded-2xl border border-border bg-card p-5"><Icon className="size-5 text-gold"/><h3 className="mt-3 text-sm font-semibold">{title}</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">{text}</p></div>}
function money(v:number|null|undefined, moneda = "PEN"){const codigo=/^[A-Z]{3}$/.test(moneda)?moneda:"PEN";const locale=({PEN:"es-PE",COP:"es-CO",MXN:"es-MX",DOP:"es-DO",USD:"en-US"} as Record<string,string>)[codigo]??"es";try{return new Intl.NumberFormat(locale,{style:"currency",currency:codigo}).format(Number(v)||0)}catch{return `${codigo} ${(Number(v)||0).toFixed(2)}`}}
