import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, BookOpen, Search, ArrowRight, Award, Medal, Trophy, Sparkles, Crown, Eye, Heart, Share2, Star, X, Copy, MessageCircle } from "lucide-react";
import { supabasePublic } from "@/integrations/supabase/client";
import { getCatalogDomainsBySlugs } from "@/lib/catalogo-dominios.functions";

export const Route = createFileRoute("/catalogo-publico")({
  head: () => ({
    links: [{ rel: "canonical", href: "https://www.tallerdeljoyero.com/catalogo-publico" }],
    meta: [
      { title: "Talleres y joyerías en Perú e Hispanoamérica | AURUM LAB" },
      { name: "description", content: "Encuentra joyerías, talleres de joyería y profesionales del sector en Perú e Hispanoamérica. Explora sus marcas, especialidades y catálogos en AURUM LAB." },
      { name: "robots", content: "index, follow" },
      { property: "og:title", content: "Talleres y joyerías en Perú e Hispanoamérica | AURUM LAB" },
      { property: "og:description", content: "Conecta con joyerías y talleres de joyería. Descubre marcas, especialidades y catálogos de profesionales del sector en AURUM LAB." },
      { property: "og:url", content: "https://www.tallerdeljoyero.com/catalogo-publico" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: ComunidadPublicaPage,
});

export type EntradaPublica = {
  tipo: "taller" | "curso";
  participante_id: string;
  nombre: string;
  descripcion: string | null;
  imagen_url: string | null;
  slug: string | null;
  catalogo_visible: boolean;
  catalogo_dominio?: string | null;
  formacion_titulo: string | null;
  formacion_descripcion: string | null;
  productos_publicados: number;
  productos_destacados?: Array<{ nombre: string; imagen_url: string | null; slug: string | null }> | null;
  identidad_nombre: string | null;
  identidad_logo: string | null;
  identidad_ciudad: string | null;
  identidad_pais: string | null;
  identidad_sitio_web: string | null;
  ranking_score?: number | null;
  ranking_level?: "none" | "bronze" | "silver" | "gold" | "diamond" | null;
  ranking_diamond_position?: number | null;
};

type MetricaDirectorio = { participante_id: string; vistas: number; me_gusta: number; compartidos: number; valoraciones: number };
type DesgloseRanking = { perfil: number; productos: number; actividad: number; verificacion: number; total: number };
type InsigniaProgresoPublica = { participante_id: string; nivel: number; nombre: string };

export function ComunidadPublicaPage({ initialData }: { initialData?: EntradaPublica[] }) {
  const queryClient = useQueryClient();
  const [meGustaEnviando, setMeGustaEnviando] = useState<Set<string>>(() => new Set());
  const [compartirItem, setCompartirItem] = useState<EntradaPublica | null>(null);
  const [rankingDetalleItem, setRankingDetalleItem] = useState<EntradaPublica | null>(null);
  const [rankingDetalle, setRankingDetalle] = useState<DesgloseRanking | null>(null);
  const [rankingDetalleCargando, setRankingDetalleCargando] = useState(false);
  const [rankingDetalleError, setRankingDetalleError] = useState(false);
  const [enlaceCopiado, setEnlaceCopiado] = useState(false);
  const [meGustaMarcados, setMeGustaMarcados] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    try { setMeGustaMarcados(new Set(JSON.parse(window.localStorage.getItem("aurum-directorio-me-gusta") || "[]") as string[])); } catch { setMeGustaMarcados(new Set()); }
  }, []);
  const abrirDetalleRanking = async (item: EntradaPublica) => {
    setRankingDetalleItem(item);
    setRankingDetalle(null);
    setRankingDetalleError(false);
    setRankingDetalleCargando(true);
    try {
      const { data, error } = await (supabasePublic as any).rpc("obtener_directorio_ranking_desglose", { _participante_id: item.participante_id });
      if (error) throw error;
      const fila = Array.isArray(data) ? data[0] : data;
      if (!fila) throw new Error("No hay desglose disponible.");
      setRankingDetalle({
        perfil: Number(fila.perfil ?? 0),
        productos: Number(fila.productos ?? 0),
        actividad: Number(fila.actividad ?? 0),
        verificacion: Number(fila.verificacion ?? 0),
        total: Number(fila.total ?? 0),
      });
    } catch (error) {
      console.error("[Directorio] No se pudo cargar el desglose del ranking:", error);
      setRankingDetalleError(true);
    } finally {
      setRankingDetalleCargando(false);
    }
  };
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<"talleres" | "cursos">("talleres");
  const { data = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["directorio-comunidad-publica"],
    queryFn: async () => {
      const { data, error } = await (supabasePublic as any).rpc("obtener_directorio_comunidad_publica_ranking");
      if (error) throw error;
      return (data ?? []) as EntradaPublica[];
    },
    initialData,
    staleTime: initialData ? Infinity : 60_000,
    retry: 1,
  });
  const slugsCatalogoPublico = useMemo(
    () => data.filter((item) => item.tipo === "taller" && item.catalogo_visible && item.slug).map((item) => item.slug as string),
    [data],
  );
  const { data: dominiosPropiosVerificados = {} } = useQuery({
    queryKey: ["directorio-dominios-propios-verificados", slugsCatalogoPublico],
    queryFn: () => getCatalogDomainsBySlugs({ data: { slugs: slugsCatalogoPublico } }),
    enabled: slugsCatalogoPublico.length > 0,
    staleTime: 60_000,
    retry: 1,
  });
  const { data: metricas = [] } = useQuery({
    queryKey: ["aurum-directorio-metricas"],
    queryFn: async () => {
      const { data, error } = await (supabasePublic as any).rpc("aurum_directorio_metricas_publicas");
      if (error) throw error;
      return (data ?? []) as MetricaDirectorio[];
    },
    staleTime: 30_000,
    retry: 1,
  });
  const metricasPorParticipante = useMemo(() => new Map(metricas.map((item) => [item.participante_id, item])), [metricas]);
  const { data: insigniasProgreso = [] } = useQuery({
    queryKey: ["aurum-progreso-insignias-publicas"],
    queryFn: async () => {
      const { data, error } = await (supabasePublic as any).rpc("aurum_progreso_insignias_publicas");
      if (error) throw error;
      return (data ?? []) as InsigniaProgresoPublica[];
    },
    staleTime: 60_000,
    retry: 1,
  });
  const insigniasPorParticipante = useMemo(
    () => new Map(insigniasProgreso.map((item) => [item.participante_id, item])),
    [insigniasProgreso],
  );
  const registrarMeGusta = async (participanteId: string, slug: string) => {
    if (meGustaMarcados.has(participanteId) || meGustaEnviando.has(participanteId)) return;
    setMeGustaEnviando((actual) => new Set(actual).add(participanteId));
    try {
      let visitanteKey = window.localStorage.getItem("aurum-visitante-key");
      if (!visitanteKey) { visitanteKey = crypto.randomUUID(); window.localStorage.setItem("aurum-visitante-key", visitanteKey); }
      const { data, error } = await (supabasePublic as any).rpc("aurum_directorio_registrar_evento", { _slug: slug, _visitante_key: visitanteKey, _tipo: "me_gusta" });
      if (error) throw error;
      if (data === true) {
        const siguiente = new Set(meGustaMarcados).add(participanteId);
        setMeGustaMarcados(siguiente);
        window.localStorage.setItem("aurum-directorio-me-gusta", JSON.stringify([...siguiente]));
      }
      await queryClient.invalidateQueries({ queryKey: ["aurum-directorio-metricas"] });
    } catch (error) {
      console.error("[Directorio] No se pudo registrar el me gusta:", error);
    } finally {
      setMeGustaEnviando((actual) => { const siguiente = new Set(actual); siguiente.delete(participanteId); return siguiente; });
    }
  };
  const urlCompartir = (item: EntradaPublica) => {
    if (!item.slug) return "";
    const ruta = item.tipo === "curso" ? "/formacion/" : "/";
    const dominioVerificado = item.slug ? dominiosPropiosVerificados[item.slug] : undefined;
    if (item.tipo === "taller" && dominioVerificado) return `https://${dominioVerificado}/`;
    return window.location.origin + ruta + encodeURIComponent(item.slug);
  };
  const mensajeCompartir = (item: EntradaPublica) => {
    const nombre = item.tipo === "curso"
      ? item.formacion_titulo?.trim() || item.nombre
      : item.identidad_nombre?.trim() || item.nombre;
    const descripcion = (item.tipo === "curso" ? item.formacion_descripcion : item.descripcion)?.trim();
    const url = urlCompartir(item);
    return [
      item.tipo === "curso" ? "📚 ¡Descubre esta formación!" : "💎 ¡Descubre el showroom digital de " + nombre + "!",
      nombre,
      descripcion || (item.tipo === "curso" ? "Conoce esta propuesta de formación para la comunidad joyera." : "Explora nuestras joyas y colecciones y encuentra esa pieza especial."),
      "Conoce más aquí:",
      url,
      "¡Gracias por compartir! ✨",
    ].join("\n");
  };
  const registrarCompartido = async (item: EntradaPublica) => {
    if (!item.slug) return;
    try {
      let visitanteKey = window.localStorage.getItem("aurum-visitante-key");
      if (!visitanteKey) { visitanteKey = crypto.randomUUID(); window.localStorage.setItem("aurum-visitante-key", visitanteKey); }
      const { error } = await (supabasePublic as any).rpc("aurum_directorio_registrar_evento", { _slug: item.slug, _visitante_key: visitanteKey, _tipo: "compartir" });
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ["aurum-directorio-metricas"] });
    } catch (error) {
      console.error("[Directorio] No se pudo registrar el compartido:", error);
    }
  };
  const copiarEnlaceCompartido = async () => {
    if (!compartirItem) return;
    try {
      await navigator.clipboard.writeText(urlCompartir(compartirItem));
      setEnlaceCopiado(true);
      await registrarCompartido(compartirItem);
      window.setTimeout(() => setEnlaceCopiado(false), 2200);
    } catch (error) {
      console.error("[Directorio] No se pudo copiar el enlace:", error);
      window.prompt("Copia el enlace del catálogo:", urlCompartir(compartirItem));
    }
  };
  const [soloDominioPropio, setSoloDominioPropio] = useState(false);
  const cantidadDominiosPropios = useMemo(() => data.filter((item) => item.tipo === "taller" && Boolean(item.slug && dominiosPropiosVerificados[item.slug])).length, [data, dominiosPropiosVerificados]);
  const entradas = useMemo(() => {
    const q = busqueda.trim().toLocaleLowerCase("es");
    return data.filter((item) => {
      if (filtro === "talleres" && item.tipo !== "taller") return false;
      if (filtro === "cursos" && item.tipo !== "curso") return false;
      if (soloDominioPropio && (item.tipo !== "taller" || !item.slug || !dominiosPropiosVerificados[item.slug])) return false;
      return !q || [item.nombre, item.descripcion, item.formacion_titulo, item.formacion_descripcion, item.identidad_nombre, item.identidad_ciudad, item.identidad_pais, item.identidad_sitio_web].filter(Boolean).join(" ").toLocaleLowerCase("es").includes(q);
    });
  }, [data, busqueda, filtro, soloDominioPropio, dominiosPropiosVerificados]);
  const paises = useMemo(() => [...new Set(data.filter(x => x.tipo === "taller").map(x => x.identidad_pais?.trim()).filter((x): x is string => Boolean(x)))].sort((a,b)=>a.localeCompare(b,"es")), [data]);
  const [paisFiltro, setPaisFiltro] = useState("todos");
  const [orden, setOrden] = useState<"alfabetico"|"productos"|"ranking">("ranking");
  const entradasOrdenadas = useMemo(() => {
    const lista = entradas.filter(item => filtro !== "talleres" || paisFiltro === "todos" || item.identidad_pais?.trim() === paisFiltro);
    return [...lista].sort((a,b) => {
      if (orden === "ranking") return Number(b.ranking_score ?? 0) - Number(a.ranking_score ?? 0);
      if (orden === "productos" && a.tipo === "taller" && b.tipo === "taller") return b.productos_publicados - a.productos_publicados;
      const nameA = a.tipo === "curso" ? (a.formacion_titulo || a.nombre) : (a.identidad_nombre || a.nombre);
      const nameB = b.tipo === "curso" ? (b.formacion_titulo || b.nombre) : (b.identidad_nombre || b.nombre);
      return nameA.localeCompare(nameB,"es");
    });
  }, [entradas, filtro, paisFiltro, orden]);
  const dominiosDestacados = useMemo(() => entradasOrdenadas.filter((item) => item.tipo === "taller" && Boolean(item.slug && dominiosPropiosVerificados[item.slug])), [entradasOrdenadas, dominiosPropiosVerificados]);
  const entradasRegulares = entradasOrdenadas;

  return <main className="min-h-screen bg-[#f8f9fb] text-[#17232d]">
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <Link to="/" className="flex items-center gap-2.5 text-sm font-semibold text-[#17232d]"><img src="/brand/aurum-symbol.svg" alt="AURUM LAB" width="36" height="36" className="size-9 shrink-0 object-contain" /><span className="leading-tight">AURUM LAB</span></Link>
        <div className="flex items-center gap-2"><Link to="/" className="inline-flex min-h-10 items-center justify-center rounded-full border border-[#d4aa19] bg-white px-4 py-2 text-xs font-semibold text-[#17232d] transition hover:bg-[#fff8d8]">Volver a AURUM LAB</Link><Link to="/auth" className="rounded-full bg-[#17232d] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#293b49]">Ingresar</Link></div>
      </div>
    </header>
    <section className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div><h1 className="mt-2 font-display text-3xl tracking-tight sm:text-4xl">Encuentra joyerías y talleres de joyería</h1><p className="mt-2 text-sm text-slate-600">Explora marcas, conoce su trabajo y descubre catálogos de profesionales del sector.</p></div>
        <label className="flex min-h-12 w-full items-center gap-3 rounded-full border border-slate-200 bg-white px-4 lg:max-w-md"><Search className="size-4 shrink-0 text-[#987400]" /><input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar talleres, joyerías o cursos…" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#9a9187]" /></label>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {filtro === "talleres" ? <label className="flex items-center gap-2 text-xs text-slate-600">País<select value={paisFiltro} onChange={e=>setPaisFiltro(e.target.value)} className="min-h-10 rounded-full border border-slate-200 bg-white px-3 text-xs text-[#17232d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#c9a227]"><option value="todos">Todos los países</option>{paises.map(p=><option key={p} value={p}>{p}</option>)}</select></label> : null}
        {filtro === "talleres" && <button type="button" onClick={() => setSoloDominioPropio((actual) => !actual)} disabled={cantidadDominiosPropios === 0} aria-pressed={soloDominioPropio} className={"inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9a227] disabled:cursor-not-allowed disabled:opacity-50 " + (soloDominioPropio ? "border-[#9a7625] bg-[#f3e6bd] text-[#60480f] shadow-[0_3px_12px_rgba(154,118,37,.16)]" : "border-[#d7c18a] bg-gradient-to-r from-[#fffdf6] to-[#f7efd9] text-[#80621e] hover:border-[#a98532] hover:shadow-sm")}><Crown className="size-3.5" />Dominio propio <span className="rounded-full border border-current/20 bg-white/80 px-1.5 py-0.5 text-[10px] tabular-nums">{cantidadDominiosPropios}</span></button>}
        <label className="flex items-center gap-2 text-xs text-slate-600">Ordenar<select value={orden} onChange={e=>setOrden(e.target.value as typeof orden)} className="min-h-10 rounded-full border border-slate-200 bg-white px-3 text-xs text-[#17232d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#c9a227]"><option value="ranking">Mejor ranking</option><option value="alfabetico">Nombre A–Z</option><option value="productos">Más productos</option></select></label>
        <span className="ml-auto text-xs font-medium text-slate-500" aria-live="polite">{entradasOrdenadas.length} {entradasOrdenadas.length===1?"resultado":"resultados"}</span>
      </div>
      <div className="mt-7 flex flex-wrap gap-2 border-b border-slate-200 pb-5" role="group" aria-label="Filtrar comunidad">
        {([{id:"talleres",label:"Talleres y joyerías"},{id:"cursos",label:"Cursos y formación"}] as const).map((item)=><button key={item.id} type="button" onClick={()=>setFiltro(item.id)} aria-pressed={filtro===item.id} className={"rounded-full border px-5 py-3 text-xs font-semibold transition duration-200 " + (filtro===item.id ? "border-[#17232d] bg-[#17232d] text-white shadow-[0_4px_14px_rgba(23,35,45,.12)]" : "border-slate-200 bg-white/70 text-slate-600 hover:border-[#d4aa19] hover:bg-white")}>{item.label}</button>)}
      </div>
      {isLoading ? <div className="grid gap-5 py-8 sm:grid-cols-2 lg:grid-cols-3">{[0,1,2].map(n=><div key={n} className="h-64 animate-pulse rounded-2xl border border-[#211d1910] bg-white/70" />)}</div>
      : isError ? <div className="mt-8 rounded-2xl border border-[#b453091f] bg-white p-6"><h3 className="font-semibold">No pudimos cargar la comunidad</h3><p className="mt-2 text-sm text-slate-600">La interfaz está preparada; falta habilitar la consulta pública segura en la base de datos. No se muestran datos inventados.</p><button type="button" onClick={() => void refetch()} className="mt-3 rounded-lg border border-[#b453091f] px-3 py-2 text-xs font-semibold">Reintentar</button></div>
      : entradasRegulares.length===0 && (soloDominioPropio || dominiosDestacados.length===0) ? <div className="mt-8 rounded-2xl border border-slate-200 bg-white/75 px-6 py-12 text-center"><BookOpen className="mx-auto size-8 text-[#987400]" /><h3 className="mt-4 text-lg font-semibold">Aún no hay resultados para mostrar</h3><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">{busqueda?"Prueba con otro término de búsqueda.":"Los talleres y profesores aparecerán aquí cuando haya información pública disponible."}</p></div>
      : <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{entradasRegulares.map(item=>{
        const dominioPropioVerificado = item.tipo === "taller" && item.slug ? dominiosPropiosVerificados[item.slug] : undefined;
        const esCurso = item.tipo === "curso";
        const titulo = esCurso ? (item.formacion_titulo || "Cursos y formación") : (item.identidad_nombre?.trim() || item.nombre);
        const descripcion = esCurso ? (item.formacion_descripcion || item.descripcion) : item.descripcion;
        const href = esCurso && item.slug ? `/formacion/${encodeURIComponent(item.slug)}` : item.catalogo_visible && item.slug ? (dominioPropioVerificado ? `https://${dominioPropioVerificado}/` : `/${encodeURIComponent(item.slug)}`) : null;
        const hrefExterno = !esCurso && Boolean(dominioPropioVerificado);
        const logo = esCurso ? item.imagen_url : (item.identidad_logo || item.imagen_url);
        const country = item.identidad_pais?.trim() || "";
        const city = item.identidad_ciudad?.trim() || "";
        const website = item.identidad_sitio_web?.trim() || "";
        const initials = titulo.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toLocaleUpperCase("es") || "").join("") || "AL";
        const category = esCurso ? "Curso y formación" : "Taller / joyería";
        const count = esCurso ? null : item.productos_publicados;
        return <article key={`${item.tipo}-${item.participante_id}`} className={`group flex h-full flex-col overflow-hidden rounded-[1.35rem] border bg-white shadow-[0_8px_28px_rgba(40,30,20,.045)] transition duration-300 motion-reduce:transition-none hover:-translate-y-1 hover:border-[#d4aa19] hover:shadow-[0_20px_45px_rgba(40,30,20,.10)] ${dominioPropioVerificado ? "border-[#b99a52] shadow-[0_8px_28px_rgba(185,154,82,.12)]" : item.ranking_diamond_position === 1 ? "border-[#d4aa19] shadow-[0_8px_30px_rgba(212,170,25,.13)]" : "border-slate-200"}`}>
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-[#fbfaf7] px-5 py-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2"><span className="inline-flex items-center rounded-full border border-[#d4aa19]/35 bg-[#fff8e7] px-2.5 py-1 text-[9px] font-bold uppercase tracking-[.12em] text-[#8c6800]">{esCurso ? "Formación" : "Comunidad"}</span></div>
            <span className="shrink-0 text-[10px] font-medium text-slate-500">{category}</span>
          </div>
          <div className="flex flex-1 flex-col p-5 sm:p-6">
            <div className="flex items-center gap-3">
              {logo ? <img src={logo} alt={`Logo de ${titulo}`} width={56} height={56} loading="lazy" decoding="async" className="size-14 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-2"/> : <div aria-label={`Iniciales de ${titulo}`} className="grid size-14 shrink-0 place-items-center rounded-xl border border-[#d4aa19]/35 bg-[#fff4d2] text-lg font-semibold text-[#987400]">{initials}</div>}
              <div className="min-w-0 flex-1"><h2 className="line-clamp-2 font-display text-xl leading-tight tracking-[-.02em] text-[#17232d]">{titulo}</h2><p className="mt-1 truncate text-xs text-slate-500">{[city,country].filter(Boolean).join(" · ") || "Comunidad joyera"}</p></div>
            </div>
            <p className="mt-4 line-clamp-2 min-h-[3rem] text-sm leading-6 text-slate-600">{descripcion?.trim() || "Descripción pendiente de completar."}</p>
            {(() => {
              const level = item.ranking_level ?? "none";
              const position = item.ranking_diamond_position ?? null;
              const isDiamond = Boolean(position);
              const isFirst = position === 1;
              const isSecond = position === 2;
              const isThird = position === 3;
              const MedalIcon = isFirst ? Crown : isDiamond ? Medal : level === "gold" ? Award : level === "silver" ? Medal : level === "bronze" ? Medal : Sparkles;
              const medalLabel = isFirst ? "LÍDER DEL RANKING · TOP 1" : isDiamond ? `DIAMANTE · TOP ${position}` : level === "gold" ? "ORO" : level === "silver" ? "PLATA" : level === "bronze" ? "BRONCE" : "EN EVALUACIÓN";
              const medalTone = isFirst ? "border-[#c69200] bg-gradient-to-r from-[#fff0b8] via-[#ffe28a] to-[#fff5d1] text-[#765300] shadow-[0_4px_18px_rgba(212,170,25,0.18)]" : isSecond ? "border-slate-300 bg-gradient-to-r from-slate-100 to-white text-slate-600" : isThird ? "border-[#c68a56]/60 bg-gradient-to-r from-[#f8e5d3] to-[#fffaf5] text-[#8a552b]" : isDiamond ? "border-[#d4aa19]/60 bg-[#fff8e7] text-[#8c6800]" : level === "gold" ? "border-[#d4aa19]/50 bg-[#fff8e7] text-[#8c6800]" : level === "silver" ? "border-slate-300 bg-slate-50 text-slate-600" : level === "bronze" ? "border-[#c68a56]/40 bg-[#fbf0e5] text-[#8a552b]" : "border-slate-200 bg-white text-slate-500";
              return <div className={`mt-4 flex items-center gap-3 rounded-xl border p-3 ${isFirst ? "p-3.5" : "p-3"} ${medalTone}`}>
                <span className={`grid shrink-0 place-items-center rounded-lg border border-current/20 bg-white/85 shadow-sm ${isFirst ? "size-11" : "size-10"}`}><MedalIcon className={isFirst ? "size-6" : "size-5"} /></span>
                <div className="min-w-0 flex-1">
                  <p className={`text-[10px] font-bold uppercase tracking-[.14em] ${isFirst ? "text-[#6d4b00]" : ""}`}>{esCurso ? "Formación AURUM" : isFirst ? "Ranking AURUM · CAMPEÓN" : "Ranking AURUM"}</p>
                  <p className={`mt-0.5 text-xs font-bold ${isFirst ? "text-[#765300]" : ""}`}>{esCurso ? "Comunidad formativa" : medalLabel}</p>
                </div>
                {!esCurso && <div className="flex shrink-0 flex-col items-end gap-1"><span className={`rounded-full border border-current/25 bg-white/85 px-2.5 py-1 text-[10px] font-bold tabular-nums ${isFirst ? "px-3 py-1.5 text-[11px]" : ""}`}>{Number(item.ranking_score ?? 0).toFixed(0)}/100</span><button type="button" onClick={() => void abrirDetalleRanking(item)} className="text-[10px] font-semibold text-current/75 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current" aria-label={`Ver desglose del ranking de ${titulo}`}>Ver detalle</button></div>}
              </div>;
            })()}
            {!esCurso && (() => {
              const insignia = insigniasPorParticipante.get(item.participante_id);
              if (!insignia) return null;
              const estilos: Record<number, { marco: string; medalla: string; texto: string; brillo: string }> = {
                1: {
                  marco: "border-[#c5a45d]/55 bg-gradient-to-r from-[#fff9e9] via-[#f8edcf] to-[#fffdf6]",
                  medalla: "border-[#d6b96f] bg-gradient-to-br from-[#fffdf4] to-[#e9d49a] text-[#8b6825]",
                  texto: "text-[#76551d]",
                  brillo: "shadow-[0_3px_12px_rgba(176,139,54,.14)]",
                },
                2: {
                  marco: "border-[#b98b65]/45 bg-gradient-to-r from-[#fff8f1] to-[#f1dfd0]",
                  medalla: "border-[#c69a75] bg-gradient-to-br from-white to-[#e8c7ad] text-[#875333]",
                  texto: "text-[#784a2c]",
                  brillo: "shadow-[0_3px_12px_rgba(151,99,61,.12)]",
                },
                3: {
                  marco: "border-[#9ba9b7]/55 bg-gradient-to-r from-[#f8fbff] to-[#e5edf4]",
                  medalla: "border-[#aebdca] bg-gradient-to-br from-white to-[#d7e1eb] text-[#526779]",
                  texto: "text-[#40576b]",
                  brillo: "shadow-[0_3px_12px_rgba(82,103,121,.12)]",
                },
                4: {
                  marco: "border-[#9b8bc7]/50 bg-gradient-to-r from-[#fbf9ff] to-[#ece7f8]",
                  medalla: "border-[#b2a4d5] bg-gradient-to-br from-white to-[#ded5f1] text-[#68558f]",
                  texto: "text-[#5e4b85]",
                  brillo: "shadow-[0_3px_12px_rgba(104,85,143,.12)]",
                },
                5: {
                  marco: "border-[#c5a34e]/65 bg-gradient-to-r from-[#fffbea] via-[#f5e7a9] to-[#fff8df]",
                  medalla: "border-[#d9bd63] bg-gradient-to-br from-[#fffef5] to-[#e8c85e] text-[#8b681b]",
                  texto: "text-[#725314]",
                  brillo: "shadow-[0_3px_14px_rgba(185,145,36,.2)]",
                },
              };
              const estilo = estilos[insignia.nivel as keyof typeof estilos] ?? estilos[1]!;
              return <div className="mt-2 flex items-center gap-2">
                <span
                  title={insignia.nivel === 1 ? "Insignia de Fundador" : `Insignia ${insignia.nombre} · AURUM PROGRESO`}
                  aria-label={insignia.nivel === 1 ? "Insignia de Fundador" : `Nivel ${insignia.nivel}: ${insignia.nombre}, AURUM PROGRESO`}
                  className={insignia.nivel === 1 ? "group/badge inline-flex items-center justify-center" : `group/badge inline-flex items-center gap-2 rounded-full border px-2 py-1 pr-3 ${estilo.marco} ${estilo.brillo}`}
                >
                  {insignia.nivel === 1 ? (
                    <img
                      src="/brand/insignia-fundador.webp"
                      alt=""
                      aria-hidden="true"
                      width={56}
                      height={56}
                      className="size-14 shrink-0 object-contain drop-shadow-[0_2px_5px_rgba(120,78,20,.28)]"
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <span className={`flex size-7 shrink-0 items-center justify-center rounded-full border shadow-inner ${estilo.medalla}`}>
                      {insignia.nivel === 5 ? <Crown className="size-3.5" aria-hidden="true" /> : <Medal className="size-3.5" aria-hidden="true" />}
                    </span>
                  )}
                  {insignia.nivel !== 1 && (
                    <span className="flex flex-col items-start leading-none">
                      <span className={`text-[8px] font-bold uppercase tracking-[.18em] opacity-70 ${estilo.texto}`}>AURUM PROGRESO</span>
                      <span className={`mt-1 text-[10px] font-extrabold uppercase tracking-[.12em] ${estilo.texto}`}>{insignia.nombre}</span>
                    </span>
                  )}
                  {insignia.nivel !== 1 && <Sparkles className={`ml-0.5 size-3 ${estilo.texto} opacity-70`} aria-hidden="true" />}
                </span>
                {!esCurso && dominioPropioVerificado && (
                  <img
                    src="/brand/insignia-identidad-web.webp?v=20261229-4"
                    alt="Insignia Identidad Web"
                    title={`Identidad Web: dominio propio verificado · ${dominioPropioVerificado}`}
                    width={56}
                    height={56}
                    loading="lazy"
                    decoding="async"
                    className="size-14 shrink-0 object-contain drop-shadow-[0_2px_5px_rgba(120,78,20,.22)]"
                  />
                )}
              </div>;
            })()}
            {!esCurso && dominioPropioVerificado && (
              <div
                className="mt-2 inline-flex w-fit items-center gap-2 rounded-full border border-[#b99a52]/70 bg-gradient-to-r from-[#fffdf7] via-[#fbf5e6] to-white px-3 py-1.5 shadow-[0_3px_12px_rgba(120,78,20,.10)]"
                title={`Identidad web verificada: ${dominioPropioVerificado}`}
                aria-label={`Identidad web verificada. Dominio propio: ${dominioPropioVerificado}`}
              >
                <img
                  src="/brand/insignia-identidad-web.webp?v=20261229-3"
                  alt="Medallón dorado de Identidad Web"
                  width={44}
                  height={44}
                  loading="eager"
                  decoding="async"
                  className="!block !visible !opacity-100 size-11 min-w-11 shrink-0 object-contain drop-shadow-[0_2px_4px_rgba(120,78,20,.22)]"
                />
                <span className="flex flex-col items-start leading-tight">
                  <span className="text-[9px] font-extrabold uppercase tracking-[.14em] text-[#80621e]">Identidad web</span>
                  <span className="text-[10px] font-medium text-[#75664a]">Dominio propio verificado</span>
                </span>
              </div>
            )}
            <div className="mt-4 flex min-h-7 items-center justify-between gap-3 text-xs text-slate-500">
              {count !== null ? <span>{count} {count === 1 ? "producto" : "productos"}</span> : <span>Propuesta formativa</span>}
              {website && /^https?:\/\//i.test(website) ? <a href={website} target="_blank" rel="noopener noreferrer" className="truncate text-[#987400] hover:underline">Sitio web</a> : <span>{esCurso ? "Curso" : "Perfil público"}</span>}
            </div>
            {!esCurso && (() => {
              const stats = metricasPorParticipante.get(item.participante_id);
              const vistas = Number(stats?.vistas ?? 0);
              const meGusta = Number(stats?.me_gusta ?? 0);
              const compartidos = Number(stats?.compartidos ?? 0);
              const valoraciones = Number(stats?.valoraciones ?? 0);
              return <div className="mt-4 grid grid-cols-4 gap-1.5 rounded-xl border border-slate-200 bg-[#fbfaf7] p-2.5" aria-label="Estadísticas públicas del catálogo">
                <div className="flex min-w-0 flex-col items-center gap-1 text-center"><Eye className="size-4 text-slate-500"/><span className="text-xs font-semibold tabular-nums text-[#17232d]">{vistas.toLocaleString("es-PE")}</span><span className="block min-h-[12px] whitespace-nowrap text-[9px] font-medium leading-3 text-slate-500">Vistas</span></div>
                <button type="button" disabled={!item.slug || meGustaMarcados.has(item.participante_id) || meGustaEnviando.has(item.participante_id)} onClick={() => item.slug && void registrarMeGusta(item.participante_id, item.slug)} aria-label={meGustaMarcados.has(item.participante_id) ? "Ya diste me gusta" : "Dar me gusta"} className="flex min-w-0 flex-col items-center gap-1 rounded-lg text-center transition hover:bg-white disabled:cursor-default"><Heart className={meGustaMarcados.has(item.participante_id) ? "size-4 fill-[#d65a72] text-[#d65a72]" : "size-4 text-[#d65a72]"}/><span className="text-xs font-semibold tabular-nums text-[#17232d]">{meGusta.toLocaleString("es-PE")}</span><span className="block min-h-[12px] whitespace-nowrap text-[9px] font-medium leading-3 text-slate-500">Me gusta</span></button>
                <button type="button" disabled={!item.slug} onClick={() => { setEnlaceCopiado(false); setCompartirItem(item); }} aria-label="Compartir catálogo" className="flex min-w-0 flex-col items-center gap-1 rounded-lg text-center transition hover:bg-white disabled:cursor-default"><Share2 className="size-4 text-[#987400]"/><span className="text-xs font-semibold tabular-nums text-[#17232d]">{compartidos.toLocaleString("es-PE")}</span><span className="block min-h-[12px] whitespace-nowrap text-[9px] font-medium leading-3 text-slate-500">Compartidos</span></button>
                <div className="flex min-w-0 flex-col items-center gap-1 text-center"><Star className="size-4 text-[#b99a50]"/><span className="text-xs font-semibold tabular-nums text-[#17232d]">{valoraciones.toLocaleString("es-PE")}</span><span className="block min-h-[12px] whitespace-nowrap text-[9px] font-medium leading-3 text-slate-500">Valoraciones</span></div>
              </div>;
            })()}
            <div className="mt-auto border-t border-slate-200 pt-5">
              {href ? (hrefExterno ? <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#b99a52] bg-gradient-to-r from-[#fffdf7] to-[#f8f1df] px-4 text-xs font-semibold text-[#70551d] transition hover:border-[#98742c] hover:shadow-sm">{esCurso ? "Ver formación" : "Ver catálogo"} {!esCurso && dominioPropioVerificado && <span className="inline-flex items-center gap-1.5 rounded-full border border-[#b99a52]/50 bg-white/80 px-2 py-1 text-[9px] font-bold uppercase tracking-[.1em] text-[#80621e]"><span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-500 shadow-[0_0_0_2px_rgba(16,185,129,.12)]" />Dominio propio</span>} <ArrowRight className="size-4 transition group-hover:translate-x-1"/></a> : <Link to={href as never} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#d4aa19]/70 bg-white px-4 text-xs font-semibold text-[#7c5c00] transition hover:bg-[#fff8e7]">{esCurso ? "Ver formación" : "Ver catálogo"} <ArrowRight className="size-4 transition group-hover:translate-x-1"/></Link>) : <span className="inline-flex items-center gap-2 text-xs text-slate-500"><Building2 className="size-3.5 shrink-0"/> Perfil público · catálogo no publicado</span>}
            </div>
          </div>
        </article>;      })}</div>}
    </section>
    {compartirItem && compartirItem.slug ? (() => {
      const nombre = compartirItem.tipo === "curso"
        ? compartirItem.formacion_titulo?.trim() || compartirItem.nombre
        : compartirItem.identidad_nombre?.trim() || compartirItem.nombre;
      const url = urlCompartir(compartirItem);
      const whatsappHref = "https://wa.me/?text=" + encodeURIComponent(mensajeCompartir(compartirItem));
      return <div className="fixed inset-0 z-[180] flex items-center justify-center bg-[#17251f]/45 px-4 py-6 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCompartirItem(null); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="compartir-directorio-titulo" className="w-full max-w-md rounded-[26px] border border-[#b89a62]/30 bg-[#fffefa] p-5 text-[#292724] shadow-[0_24px_80px_rgba(0,0,0,.22)] sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[.22em] text-[#9b8150]">{compartirItem.tipo === "curso" ? "Comparte esta formación" : "Comparte nuestro showroom"}</p>
              <h2 id="compartir-directorio-titulo" className="mt-1 font-display text-2xl text-[#203447]">{compartirItem.tipo === "curso" ? "Invita a conocer " : "Invita a descubrir "}{nombre}</h2>
              <p className="mt-2 text-sm leading-6 text-[#77736d]">{compartirItem.tipo === "curso" ? "Envía esta propuesta formativa a tus colegas." : "Envía el catálogo a tus amigos y familiares."}</p>
            </div>
            <button type="button" onClick={() => setCompartirItem(null)} aria-label="Cerrar compartir" className="grid size-9 shrink-0 place-items-center rounded-full border border-[#b89a62]/25 hover:bg-[#f6f4ef]"><X className="size-4" /></button>
          </div>
          <div className="mt-5 rounded-2xl border border-[#e7dfd1] bg-[#f8f6f1] p-3.5">
            <p className="text-[9px] font-bold uppercase tracking-[.18em] text-[#9b8150]">{compartirItem.tipo === "curso" ? "Enlace de la formación" : "Enlace del catálogo"}</p>
            <p className="mt-1 break-all text-sm font-medium text-[#263746]">{url}</p>
          </div>
          <button type="button" onClick={() => void copiarEnlaceCompartido()} className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#b89a62]/40 bg-white px-4 py-3 text-sm font-semibold text-[#263746] transition hover:bg-[#f8f6f1]">
            <Copy className="size-4" /> {enlaceCopiado ? "¡Enlace copiado!" : "Copiar enlace"}
          </button>
          <a href={whatsappHref} target="_blank" rel="noopener noreferrer" onClick={() => { void registrarCompartido(compartirItem); setCompartirItem(null); }} className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#168653] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#116d43]">
            <MessageCircle className="size-4" /> Compartir por WhatsApp
          </a>
          <p className="mt-3 text-center text-[10px] leading-5 text-[#8a8174]">El mensaje incluye el nombre y el enlace directo {compartirItem.tipo === "curso" ? "a la formación." : "al showroom."}</p>
        </section>
      </div>;
    })() : null}
    {rankingDetalleItem && <div className="fixed inset-0 z-[190] flex items-center justify-center bg-[#17251f]/45 px-4 py-6 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setRankingDetalleItem(null); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="ranking-detalle-titulo" className="w-full max-w-md rounded-[24px] border border-[#b89a62]/30 bg-[#fffefa] p-5 text-[#292724] shadow-[0_24px_80px_rgba(0,0,0,.22)] sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div><p className="text-[9px] font-bold uppercase tracking-[.2em] text-[#9b8150]">Desglose de puntuación</p><h2 id="ranking-detalle-titulo" className="mt-1 font-display text-2xl text-[#203447]">{rankingDetalleItem.identidad_nombre?.trim() || rankingDetalleItem.nombre}</h2><p className="mt-1 text-xs text-slate-500">Ranking AURUM · {Number(rankingDetalleItem.ranking_score ?? 0).toFixed(0)}/100 puntos</p></div>
          <button type="button" onClick={() => setRankingDetalleItem(null)} aria-label="Cerrar detalle del ranking" className="grid size-9 shrink-0 place-items-center rounded-full border border-[#b89a62]/25 hover:bg-[#f6f4ef]"><X className="size-4"/></button>
        </div>
        {rankingDetalleCargando ? <p className="py-8 text-center text-sm text-slate-500">Consultando puntuación…</p> : rankingDetalleError || !rankingDetalle ? <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900">No se pudo consultar el desglose. Vuelve a intentarlo más tarde.</p> : <div className="mt-5 space-y-4">
          {([{label:"Perfil de la joyería",value:rankingDetalle.perfil,max:30},{label:"Productos publicados",value:rankingDetalle.productos,max:25},{label:"Actividad últimos 30 días",value:rankingDetalle.actividad,max:25},{label:"Verificación",value:rankingDetalle.verificacion,max:20}] as const).map((row) => <div key={row.label}><div className="flex items-center justify-between gap-3 text-sm"><span className="font-medium text-[#344454]">{row.label}</span><span className="font-semibold tabular-nums text-[#263746]">{row.value.toFixed(1)} <span className="font-normal text-slate-400">/ {row.max}</span></span></div><div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#b9954b]" style={{width:`${Math.min(100,Math.max(0,row.value/row.max*100))}%`}}/></div></div>)}
          <div className="flex items-center justify-between border-t border-[#e7dfd1] pt-4"><span className="text-sm font-bold text-[#263746]">Puntuación total</span><span className="font-display text-2xl font-semibold tabular-nums text-[#80621e]">{rankingDetalle.total.toFixed(0)}<span className="text-sm text-slate-400">/100</span></span></div>
        </div>}
      </section>
    </div>}
    <section className="border-y border-slate-200 bg-[#17232d] text-white"><div className="mx-auto flex max-w-7xl flex-col gap-7 px-5 py-10 sm:px-8 sm:py-14 lg:flex-row lg:items-center lg:justify-between"><div className="max-w-3xl"><p className="text-[10px] font-bold uppercase tracking-[.28em] text-[#f8c928]">Tu marca, tu dirección digital</p><h2 className="mt-3 font-display text-3xl leading-tight tracking-tight sm:text-4xl">Haz que tu joyería tenga su propio dominio.</h2><p className="mt-3 max-w-2xl text-sm leading-7 text-slate-300">Algunas joyerías de nuestra comunidad ya muestran sus catálogos con un dominio propio. Si tu negocio tiene una cuenta en Taller del Joyero, también puedes dar ese paso: desde el plan Profesional puedes conectar el dominio de tu marca. Revisa las modalidades y solicita la activación.</p></div><div className="flex shrink-0 flex-col gap-3 sm:flex-row lg:flex-col"><a href="https://tallerdeljoyero.com/aurum-catalogo" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#f8c928] px-6 py-3 text-xs font-bold text-[#17232d] transition hover:bg-[#ffe36b]">Conocer planes y pasos <ArrowRight className="size-4"/></a><Link to="/auth" className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/30 px-6 py-3 text-xs font-semibold text-white transition hover:bg-white/10">Ya tengo cuenta · Ingresar</Link></div></div></section>
    <footer className="border-t border-slate-200 bg-white"><div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-7 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8"><span className="font-semibold uppercase tracking-[.18em]">AURUM LAB <span className="mx-2 text-[#b99a62]">·</span> Comunidad joyera</span><Link to="/auth" className="inline-flex items-center gap-2 font-semibold text-slate-600 hover:text-[#987400]">Acceso al ecosistema <ArrowRight className="size-3.5" /></Link></div></footer>
  </main>;
}
