import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Box, CreditCard, FileImage, FileText, Gem, LoaderCircle, RefreshCw, ShieldCheck, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { supabase, supabasePublic } from "@/integrations/supabase/client";

type ArchivoDigital = {
  archivo_id: string;
  titulo: string;
  descripcion: string | null;
  categoria: string;
  formatos: string[];
  precio: number;
  moneda: "PEN" | "USD";
  imagen_portada_url: string | null;
  nombre_vendedor: string;
  creado_en: string;
  precio_oferta: number | null;
  oferta_activa: boolean;
};

const obtenerArchivosPublicos = async (): Promise<ArchivoDigital[]> => {
  const clientePublico = supabasePublic as unknown as {
    rpc: (nombre: string) => Promise<{
      data: unknown;
      error: { message: string } | null;
    }>;
  };
  const { data, error } = await clientePublico.rpc("obtener_marketplace_archivos_publico");
  if (error) {
    console.error("[Marketplace de archivos] No se pudo consultar el marketplace:", error.message);
    throw error;
  }
  return Array.isArray(data) ? data as ArchivoDigital[] : [];
};

export const Route = createFileRoute("/galeria-joyas")({
  head: () => ({
    meta: [
      { title: "Tienda 3D · Archivos digitales para joyería | AURUM LAB" },
      {
        name: "description",
        content: "Compra modelos 3D, archivos CAD, imágenes y planos técnicos para joyería. Descarga digital lista para fabricar, de creadores de la comunidad AURUM LAB.",
      },
      { name: "robots", content: "index, follow" },
      { property: "og:url", content: "https://www.tallerdeljoyero.com/galeria-joyas" },
      { property: "og:title", content: "Tienda 3D · Archivos digitales para joyería | AURUM LAB" },
      {
        property: "og:description",
        content: "Archivos digitales para profesionales de la joyería: modelos 3D, archivos CAD y planos técnicos.",
      },
    ],
    links: [{ rel: "canonical", href: "https://www.tallerdeljoyero.com/galeria-joyas" }],
  }),
  component: MarketplaceArchivosPage,
});

function formatoPrecio(precio: number, moneda: string) {
  try {
    return new Intl.NumberFormat("es-PE", {
      style: "currency",
      currency: moneda,
      maximumFractionDigits: 2,
    }).format(precio);
  } catch {
    return `${moneda} ${precio.toFixed(2)}`;
  }
}

function iconoCategoria(categoria: string) {
  if (/plano|técnic/i.test(categoria)) return FileText;
  if (/imagen/i.test(categoria)) return FileImage;
  return Box;
}

function MarketplaceArchivosPage() {
  const [comprandoId, setComprandoId] = useState<string | null>(null);
  const { data: archivos = [], isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["marketplace-archivos-digitales"],
    queryFn: obtenerArchivosPublicos,
    staleTime: 60_000,
    retry: 1,
  });

  const iniciarCompra = async (archivo: ArchivoDigital) => {
    if (archivo.moneda !== "PEN") {
      toast.info("Los pagos en USD estarán disponibles cuando definamos la conversión de moneda.");
      return;
    }
    setComprandoId(archivo.archivo_id);
    try {
      const { data: sesionData, error: sesionError } = await supabase.auth.getSession();
      if (sesionError) throw sesionError;
      if (!sesionData.session) {
        toast.info("Inicia sesión para continuar con tu compra.");
        window.location.assign("/auth");
        return;
      }
      const { data, error } = await supabase.functions.invoke("marketplace-iniciar-pago", {
        body: { archivo_id: archivo.archivo_id },
      });
      if (error) throw error;
      if (typeof data?.init_point !== "string" || !data.init_point.startsWith("https://")) {
        throw new Error(data?.error || "No se recibió un enlace seguro de pago.");
      }
      window.location.assign(data.init_point);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo iniciar el pago.");
    } finally {
      setComprandoId(null);
    }
  };

  return (
    <main className="min-h-screen bg-[#f7f5f0] text-[#211d19]">
      <header className="sticky top-0 z-30 border-b border-[#e8e0d2] bg-[#fbfaf7]/95 text-[#211d19] backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <Link to="/auth" className="flex items-center gap-3" aria-label="AURUM LAB — Tienda 3D de Taller del Joyero">
            <img src="/brand/aurum-symbol.svg" alt="Logotipo de AURUM LAB" width="42" height="34" className="h-9 w-11 shrink-0 object-contain" />
            <span className="min-w-0"><strong className="block text-sm font-extrabold tracking-[.16em] sm:text-base">AURUM <span className="text-[#a78343]">LAB</span></strong><span className="mt-0.5 block text-[9px] tracking-[.12em] text-[#82786b] sm:text-[10px]">TIENDA 3D · TALLER DEL JOYERO</span></span>
          </Link>
          <nav className="flex items-center gap-2 sm:gap-4" aria-label="Navegación principal">
            <Link to="/guias" className="rounded-full px-3 py-2 text-xs text-[#62594e] transition hover:bg-[#eee8dc] hover:text-[#211d19]">Guías técnicas</Link><Link to="/directorio" className="rounded-full px-3 py-2 text-xs text-[#62594e] transition hover:bg-[#eee8dc] hover:text-[#211d19]">Directorio</Link>
            <Link to="/auth" className="rounded-full bg-[#d7bd86] px-4 py-2.5 text-xs font-semibold text-[#211d19] transition hover:bg-[#c8aa6d]">Acceder</Link>
          </nav>
        </div>
      </header>

      <section className="relative isolate overflow-hidden border-b border-[#b89b5e]/20">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_80%_20%,rgba(190,159,96,.2),transparent_38%),radial-gradient(ellipse_at_5%_90%,rgba(190,159,96,.1),transparent_35%)]" />
        <div className="mx-auto max-w-7xl px-5 py-6 sm:px-8 sm:py-8 lg:py-9">
          <p className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.24em] text-[#96733d] sm:text-xs"><ShoppingBag className="size-4" /> Tienda 3D</p>
          <h1 className="mt-2 max-w-3xl font-display text-3xl font-medium leading-tight tracking-[-.04em] sm:text-4xl lg:text-5xl">Diseños <span className="text-[#9a7944]">para crear.</span></h1>
          <p className="mt-2 max-w-xl text-xs leading-5 text-[#746b62] sm:text-sm">Modelos 3D y archivos CAD para dar forma a tu próximo diseño.</p>
          <div className="mt-3 flex flex-wrap gap-2 text-[10px] text-[#746b62]">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#b89b5e]/25 bg-white/65 px-3 py-1.5"><Box className="size-3.5 text-[#96733d]" /> STL · 3DM · GLB · OBJ · STEP</span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-[10px] font-bold uppercase tracking-[.22em] text-[#96733d]">Catálogo</p><h2 className="mt-1 font-display text-xl sm:text-2xl">Explora los diseños</h2></div>
          {!isLoading && !isError ? <span className="text-xs text-[#81766a]">{archivos.length} {archivos.length === 1 ? "archivo publicado" : "archivos publicados"}</span> : null}
        </div>

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[0, 1, 2].map((item) => <div key={item} className="overflow-hidden rounded-2xl border border-[#b89b5e]/20 bg-white/70"><div className="aspect-square animate-pulse bg-[#e9e3da]" /><div className="space-y-3 p-5"><div className="h-3 w-1/3 animate-pulse rounded bg-[#e9e3da]" /><div className="h-5 w-2/3 animate-pulse rounded bg-[#e9e3da]" /></div></div>)}
          </div>
        ) : isError ? (
          <div className="rounded-2xl border border-[#b89b5e]/25 bg-white/80 px-6 py-12 text-center">
            <ShoppingBag className="mx-auto size-9 text-[#96733d]" />
            <h3 className="mt-4 text-lg font-semibold">El marketplace se está preparando</h3>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#746b62]">No se pudo consultar la lista de archivos digitales. Comprueba que la migración del marketplace se haya aplicado en Supabase.</p>
            <button type="button" onClick={() => void refetch()} disabled={isFetching} className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#211d19] px-5 py-3 text-xs font-semibold text-white disabled:opacity-60"><RefreshCw className={`size-4 ${isFetching ? "animate-spin" : ""}`} /> Volver a intentar</button>
          </div>
        ) : archivos.length === 0 ? (
          <div className="rounded-2xl border border-[#b89b5e]/25 bg-white/80 px-6 py-14 text-center">
            <Box className="mx-auto size-9 text-[#96733d]" />
            <h3 className="mt-4 text-lg font-semibold">Todavía no hay archivos publicados</h3>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#746b62]">Los archivos aparecerán aquí cuando un taller publique sus recursos digitales para la venta.</p>
            <Link to="/auth" className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#211d19] px-5 py-3 text-xs font-semibold text-white">Acceder a mi taller <ArrowRight className="size-4" /></Link>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {archivos.map((archivo) => {
              const Icono = iconoCategoria(archivo.categoria);
              const comprando = comprandoId === archivo.archivo_id;
              const tieneOferta = archivo.oferta_activa && archivo.precio_oferta !== null && archivo.precio_oferta > 0 && archivo.precio_oferta < archivo.precio;
              const descuento = tieneOferta ? Math.round((1 - Number(archivo.precio_oferta) / archivo.precio) * 100) : 0;
              return (
                <article key={archivo.archivo_id} className="group flex h-full flex-col overflow-hidden rounded-[1.35rem] border border-[#e8e1d5] bg-white shadow-[0_3px_14px_rgba(54,43,27,0.045)] transition duration-300 hover:-translate-y-1 hover:border-[#cbb98f] hover:shadow-[0_16px_38px_rgba(54,43,27,0.11)]">
                  <div className="relative aspect-[5/4] overflow-hidden bg-[radial-gradient(ellipse_at_50%_48%,#fff_0%,#fff_58%,#f6f2e9_100%)]">
                    {archivo.imagen_portada_url ? <img src={archivo.imagen_portada_url} alt={`Vista previa de ${archivo.titulo}`} width={600} height={450} loading="lazy" decoding="async" className="h-full w-full scale-[1.42] object-contain p-0 transition-transform duration-500 ease-out group-hover:scale-[1.52]" /> : <div className="grid h-full place-items-center text-[#a88952]"><Icono className="size-16" strokeWidth={1} /><span className="mt-2 text-xs text-[#81766a]">Recurso digital</span></div>}
                    <span className="absolute left-3 top-3 rounded-full border border-[#e8e1d5]/80 bg-white/95 px-3 py-1.5 text-[10px] font-semibold tracking-wide text-[#5b4930] shadow-sm backdrop-blur-sm">{archivo.categoria}</span>
                    {tieneOferta ? <span className="absolute right-3 top-3 rounded-full bg-[#a8792f] px-3 py-1.5 text-[10px] font-bold tracking-wide text-white shadow-md">OFERTA · {descuento}% DTO.</span> : null}
                  </div>
                  <div className="flex flex-1 flex-col p-4 sm:p-[1.15rem]">
                    <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#96733d]">{archivo.nombre_vendedor}</p>
                    <h3 className="mt-1.5 line-clamp-2 min-h-[3rem] text-base font-semibold">{archivo.titulo}</h3>
                    <p className="mt-1.5 line-clamp-2 min-h-[2.5rem] text-xs leading-5 text-[#746b62]">{archivo.descripcion || "Archivo digital para profesionales de la joyería."}</p>
                    <div className="mt-2.5 flex flex-wrap gap-1">{archivo.formatos.map((formato) => <span key={formato} className="rounded-md border border-[#b89b5e]/30 bg-[#f7f2e8] px-2 py-1 text-[10px] font-semibold text-[#5b4930]">{formato}</span>)}</div>
                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#b89b5e]/20 pt-3">
                      <div className="flex flex-col items-start">{tieneOferta ? <><span className="text-xs font-medium text-[#8b8174] line-through">{formatoPrecio(archivo.precio, archivo.moneda)}</span><span className="text-xl font-extrabold text-[#a8792f]">{formatoPrecio(archivo.precio_oferta!, archivo.moneda)}</span></> : <span className="text-lg font-bold text-[#8c6c38]">{formatoPrecio(archivo.precio, archivo.moneda)}</span>}</div>
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#746b62]"><ShieldCheck className="size-3" /> Entrega privada</span>
                    </div>
                    <button type="button" aria-label={`${tieneOferta ? "Comprar oferta" : "Comprar"}: ${archivo.titulo}`} onClick={() => void iniciarCompra(archivo)} disabled={comprandoId !== null || archivo.moneda !== "PEN"} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#211d19] px-4 py-2.5 text-xs font-semibold text-[#f7f2e8] transition hover:bg-[#3b3329] disabled:cursor-not-allowed disabled:opacity-55">
                      {comprando ? <LoaderCircle className="size-4 animate-spin" /> : <CreditCard className="size-4" />}
                      {comprando ? "Preparando pago..." : archivo.moneda !== "PEN" ? "Pago en USD próximamente" : tieneOferta ? "Comprar oferta" : "Comprar ahora"}
                    </button>
                    {archivo.moneda === "USD" ? <p className="mt-2 text-[11px] text-[#81766a]">Los cobros están habilitados únicamente en soles (PEN).</p> : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="border-y border-[#b89b5e]/20 bg-[#f1ede5]">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-10 sm:px-8 sm:py-14 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl tracking-tight sm:text-3xl">¿Tienes diseños para vender?</h2>
            <p className="mt-2 text-sm text-[#746b62]">Publícalos desde tu espacio de trabajo.</p>
          </div>
          <Link to="/auth" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[#211d19] px-5 py-3 text-xs font-semibold text-white transition hover:bg-[#3b3329]">Acceder a mi taller <ArrowRight className="size-4" /></Link>
        </div>
      </section>

      <footer className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-5 text-[10px] text-[#81766a] sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <span>© {new Date().getFullYear()} Taller del Joyero · Marketplace Digital</span>
        <div className="flex flex-wrap gap-4"><Link to="/comunidad" className="hover:text-[#96733d]">Biblioteca</Link><Link to="/directorio" className="hover:text-[#96733d]">Directorio</Link><Link to="/auth" className="hover:text-[#96733d]">Acceso al ERP</Link></div>
      </footer>
    </main>
  );
}
