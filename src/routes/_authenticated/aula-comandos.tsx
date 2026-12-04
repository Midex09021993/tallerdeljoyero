import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Search, BookOpen, Command, ArrowLeft, ChevronDown, Lightbulb, Copy, RotateCcw } from "lucide-react";
import { AppShell, Panel } from "@/components/AppShell";
import { useSesion } from "@/lib/auth";
import { COMANDOS, CAPITULOS, CATEGORIAS } from "@/lib/aula/biblioteca-comandos";

export const Route = createFileRoute("/_authenticated/aula-comandos")({
  head: () => ({ meta: [{ title: "Biblioteca de comandos — FADILAB" }, { name: "description", content: "Biblioteca didáctica de comandos de Rhinoceros para formación en joyería." }] }),
  component: BibliotecaComandosPage,
});


function BibliotecaComandosPage() {
  const { data: sesion, isLoading } = useSesion();
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState("Todas");
  const [capitulo, setCapitulo] = useState<number | null>(null);
  const [abierto, setAbierto] = useState("");
  const [copiado, setCopiado] = useState("");
  const copiarComando = async (nombre: string) => {
    try {
      await navigator.clipboard.writeText(nombre);
      setCopiado(nombre);
    } catch {
      setCopiado("");
    }
  };
  const filtrados = useMemo(() => {
    const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es");
    const q = normalizar(busqueda.trim());
    return COMANDOS.filter((item) => (categoria === "Todas" || item.categoria === categoria) && (capitulo === null || CAPITULOS.find((cap) => cap.numero === capitulo)?.comandos.includes(item.nombre)) && (!q || normalizar([item.nombre,item.categoria,item.resumen,item.uso,item.pasos.join(" "),item.ejemplo,item.cuidado,item.joyeria].join(" ")).includes(q)));
  }, [busqueda, categoria, capitulo]);

  if (isLoading) return <AppShell titulo="Biblioteca de comandos" subtitulo="Recursos didácticos de Rhinoceros"><div className="p-8 text-sm text-muted-foreground">Cargando aula…</div></AppShell>;
  if (!sesion?.user) return <AppShell titulo="Biblioteca de comandos" subtitulo="Recursos didácticos de Rhinoceros"><div className="mx-auto max-w-3xl p-8"><Panel titulo="Acceso requerido"><p className="text-sm">Inicia sesión para acceder a la biblioteca didáctica.</p></Panel></div></AppShell>;

  return <AppShell titulo="Biblioteca de comandos" subtitulo="Aprende y consulta herramientas de Rhino aplicadas a joyería.">
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <a href="/aula-formacion" className="inline-flex items-center gap-2 text-xs text-muted-foreground transition hover:text-foreground"><ArrowLeft className="size-4"/> Volver al aula</a>
      <section className="rounded-xl border border-[#d8c39b]/60 bg-gradient-to-r from-[#fbf8f0] to-white px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[.13em] text-[#87652f]"><BookOpen className="size-3.5"/> FADILAB · Recurso permanente</span>
            <h1 className="mt-1 text-xl font-semibold tracking-tight text-[#25231f]">Biblioteca de comandos Rhino</h1>
            <p className="mt-1 text-xs text-[#69645a]">Consulta rápida para modelar joyería en Rhino 7.</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-1.5 text-[10px] text-[#776b58]"><span className="rounded-full border border-[#e5dccb] bg-white/80 px-2.5 py-1">{COMANDOS.length} fichas</span><span className="rounded-full border border-[#e5dccb] bg-white/80 px-2.5 py-1">{CAPITULOS.length} capítulos</span></div>
        </div>
      </section>
      <section className="rounded-xl border border-border bg-card p-3 sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div><h2 className="text-sm font-semibold text-foreground">Encuentra una herramienta</h2><p className="text-[11px] text-muted-foreground">Busca por nombre, función o aplicación en joyería.</p></div>
          <button type="button" onClick={() => { setBusqueda(""); setCapitulo(null); setCategoria("Todas"); setAbierto(""); setCopiado(""); }} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground"><RotateCcw className="size-3"/> Limpiar filtros</button>
        </div>
        <div className="grid gap-2 md:grid-cols-[minmax(220px,1.5fr)_minmax(160px,1fr)_minmax(160px,1fr)]">
          <label className="relative block"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><input value={busqueda} onChange={(e)=>setBusqueda(e.target.value)} placeholder="Buscar: ExtrudeCrv, curvas, engaste…" className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-xs outline-none transition focus:border-[#c4a46a] focus:ring-2 focus:ring-[#c4a46a]/15"/></label>
          <label className="block"><span className="sr-only">Filtrar por capítulo</span><select value={capitulo ?? ""} onChange={(e)=>{setCapitulo(e.target.value ? Number(e.target.value) : null);setAbierto("");}} className="h-10 w-full rounded-lg border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-[#c4a46a]"><option value="">Todos los capítulos</option>{CAPITULOS.map(cap=><option key={cap.numero} value={cap.numero}>Cap. {String(cap.numero).padStart(2,"0")} · {cap.titulo}</option>)}</select></label>
          <label className="block"><span className="sr-only">Filtrar por categoría</span><select value={categoria} onChange={(e)=>{setCategoria(e.target.value);setAbierto("");}} className="h-10 w-full rounded-lg border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-[#c4a46a]"><option value="Todas">Todas las categorías</option>{CATEGORIAS.filter(item=>item!=="Todas").map(item=><option key={item} value={item}>{item}</option>)}</select></label>
        </div>
        {capitulo!==null&&<div className="mt-3 rounded-lg border border-[#e5dccb] bg-[#fcfaf5] px-3 py-2"><p className="text-[10px] font-semibold uppercase tracking-wide text-[#98743c]">Capítulo {String(capitulo).padStart(2,"0")}</p><p className="mt-0.5 text-xs font-semibold text-[#25231f]">{CAPITULOS.find(cap=>cap.numero===capitulo)?.titulo}</p><p className="mt-0.5 text-[11px] text-[#69645a]">{CAPITULOS.find(cap=>cap.numero===capitulo)?.objetivo}</p></div>}
        <p className="mt-2 text-[10px] text-muted-foreground" aria-live="polite">{filtrados.length} de {COMANDOS.length} comandos</p>
      </section>
      {filtrados.length===0 ? <Panel titulo="Sin resultados"><div className="py-7 text-center"><Search className="mx-auto size-6 text-muted-foreground"/><p className="mt-2 text-sm font-medium">No encontramos ese comando</p><p className="mt-1 text-xs text-muted-foreground">Prueba otro término o limpia los filtros.</p></div></Panel> : <section aria-label="Comandos disponibles" className="space-y-2">{filtrados.map((item)=>{const seleccionado=abierto===item.nombre;return <article key={item.nombre} className={`overflow-hidden rounded-xl border bg-card transition ${seleccionado ? "border-[#c4a46a]/70 shadow-sm" : "border-border"}`}>
        <button type="button" onClick={()=>setAbierto(seleccionado ? "" : item.nombre)} aria-expanded={seleccionado} className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#faf6ed] text-[#98743c]"><Command className="size-4"/></span>
          <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-1.5"><span className="text-sm font-semibold text-foreground">{item.nombre}</span><span className="rounded-full bg-muted px-2 py-0.5 text-[9px] text-muted-foreground">{item.categoria}</span></span><span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{item.resumen}</span></span>
          <ChevronDown className={`size-4 shrink-0 text-muted-foreground transition ${seleccionado ? "rotate-180" : ""}`}/>
        </button>
        {seleccionado&&<div className="space-y-3 border-t border-border px-3 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[10px] text-muted-foreground">Comando de Rhino 7</p><button type="button" onClick={()=>copiarComando(item.nombre)} className="inline-flex items-center gap-1.5 rounded-md border border-[#d8c39b] bg-[#fcfaf5] px-2.5 py-1.5 text-[10px] font-semibold text-[#87652f] hover:bg-[#f7f0e2]"><Copy className="size-3"/>{copiado===item.nombre?"Copiado":"Copiar comando"}</button></div>
          <div><p className="text-[10px] font-semibold uppercase tracking-wide text-[#98743c]">¿Cuándo utilizarlo?</p><p className="mt-1 text-xs leading-5 text-foreground">{item.uso}</p></div>
          <div><p className="text-[10px] font-semibold uppercase tracking-wide text-[#98743c]">Procedimiento básico</p><ol className="mt-1.5 list-decimal space-y-1 pl-5 text-xs leading-5 text-foreground">{item.pasos.map((paso,i)=><li key={i}>{paso}</li>)}</ol></div>
          <div className="grid gap-2 sm:grid-cols-2"><div className="rounded-lg border border-[#e8dfce] bg-[#fcfaf5] p-2.5"><p className="flex items-center gap-1.5 text-[10px] font-semibold text-[#87652f]"><Lightbulb className="size-3"/> Ejemplo didáctico</p><p className="mt-1 text-xs leading-5 text-[#5f5a51]">{item.ejemplo}</p></div><div className="rounded-lg border border-border bg-muted/30 p-2.5"><p className="text-[10px] font-semibold text-foreground">Aplicación en joyería</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{item.joyeria}</p></div></div>
          <div className="rounded-lg border border-amber-200/70 bg-amber-50/60 p-2.5"><p className="text-[10px] font-semibold text-amber-900">Atención</p><p className="mt-1 text-xs leading-5 text-amber-900/80">{item.cuidado}</p></div>
        </div>}
      </article>})}</section>}
      {copiado&&<p className="text-[11px] text-emerald-700" role="status" aria-live="polite">Comando «{copiado}» copiado. Pégalo en la línea de comandos de Rhino.</p>}
      <p className="rounded-lg bg-muted/30 px-3 py-2 text-[10px] leading-4 text-muted-foreground">Biblioteca didáctica de consulta: los comandos se copian para ejecutarlos en Rhino. Las fichas describen procedimientos generales; revisa las opciones que muestra tu versión antes de aplicarlos a una pieza real.</p>
    </main>
  </AppShell>;
}
