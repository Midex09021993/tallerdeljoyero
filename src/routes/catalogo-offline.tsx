import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { leerCatalogosOfflineUsuario, obtenerImagenCatalogoOffline, type CatalogoOfflineSnapshot } from "@/lib/catalogo-offline";

export const Route = createFileRoute("/catalogo-offline")({
  head: () => ({
    meta: [
      { title: "Catálogo sin conexión · AURUM LAB" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: CatalogoOfflinePage,
});

function CatalogoOfflinePage() {
  const [snapshot, setSnapshot] = useState<CatalogoOfflineSnapshot | null>(null);
  const [catalogos, setCatalogos] = useState<CatalogoOfflineSnapshot[]>([]);
  const [estado, setEstado] = useState<"cargando" | "disponible" | "elegir" | "sin-datos" | "sesion" | "error">("cargando");
  const [busqueda, setBusqueda] = useState("");
  const [imagenesLocales, setImagenesLocales] = useState<Record<string, string>>({});

  useEffect(() => {
    let vigente = true;
    void (async () => {
      try {
        // getSession recupera la sesión persistida localmente; no valida
        // revocaciones del servidor mientras el dispositivo está desconectado.
        const { data, error } = await supabase.auth.getSession();
        if (error || !data.session?.user.id) {
          if (vigente) setEstado("sesion");
          return;
        }
        const copias = await leerCatalogosOfflineUsuario(data.session.user.id);
        if (!vigente) return;
        if (copias.length === 0) { setEstado("sin-datos"); return; }
        setCatalogos(copias);
        if (copias.length === 1) { setSnapshot(copias[0] ?? null); setEstado("disponible"); }
        else { setEstado("elegir"); }
      } catch {
        if (vigente) setEstado("error");
      }
    })();
    return () => { vigente = false; };
  }, []);

  useEffect(() => {
    if (!snapshot) return;
    let vigente = true;
    const objectUrls: string[] = [];
    void (async () => {
      const urls = [...new Set(snapshot.products.flatMap((producto) => [producto.imagen_principal_url, ...producto.galeria]).filter((url): url is string => Boolean(url)))];
      const entries = await Promise.all(urls.map(async (url) => {
        try {
          const blob = await obtenerImagenCatalogoOffline(snapshot.userId, snapshot.participanteId, url);
          if (!blob) return [url, ""] as const;
          const objectUrl = URL.createObjectURL(blob);
          objectUrls.push(objectUrl);
          return [url, objectUrl] as const;
        } catch { return [url, ""] as const; }
      }));
      if (vigente) setImagenesLocales(Object.fromEntries(entries.filter(([, objectUrl]) => Boolean(objectUrl))));
    })();
    return () => { vigente = false; objectUrls.forEach((objectUrl) => URL.revokeObjectURL(objectUrl)); };
  }, [snapshot]);

  const productos = useMemo(() => {
    const q = busqueda.trim().toLocaleLowerCase("es");
    return (snapshot?.products ?? []).filter((producto) =>
      !q || [producto.nombre, producto.codigo, producto.categoria, producto.descripcion]
        .join(" ").toLocaleLowerCase("es").includes(q),
    );
  }, [snapshot, busqueda]);

  return (
    <main className="min-h-screen bg-background px-4 py-6 text-foreground sm:px-6 lg:px-10">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-amber-700">AURUM LAB</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Catálogo sin conexión</h1>
            <p className="mt-1 text-sm text-muted-foreground">Consulta local · solo lectura</p>
          </div>
          <Link to="/auth" className="rounded-xl border border-border px-4 py-2 text-sm font-medium hover:bg-muted">
            Volver al acceso
          </Link>
        </header>

        {estado === "cargando" && <p className="py-12 text-sm text-muted-foreground">Comprobando sesión y copia local…</p>}
        {estado === "sesion" && <Aviso titulo="Sesión no disponible" texto="Inicia sesión con conexión para volver a validar tu acceso y actualizar el catálogo." />}
        {estado === "sin-datos" && <Aviso titulo="No hay una copia vigente" texto="Conéctate a Internet y abre AURUM CATÁLOGO para guardar una copia local válida durante 24 horas." />}
        {estado === "error" && <Aviso titulo="No se pudo abrir la copia local" texto="El almacenamiento de este navegador no está disponible. Comprueba los permisos del navegador e inténtalo nuevamente." />}

        {estado === "elegir" && (
          <section className="mt-8">
            <h2 className="text-lg font-semibold">Selecciona tu joyería</h2>
            <p className="mt-1 text-sm text-muted-foreground">Esta cuenta tiene varias copias offline vigentes. Elige el catálogo que deseas consultar.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {catalogos.map((copia) => (
                <button key={copia.participanteId} type="button" onClick={() => { setSnapshot(copia); setEstado("disponible"); }} className="rounded-2xl border border-border bg-card p-4 text-left transition hover:border-amber-600">
                  <span className="block font-semibold">{copia.participanteNombre || ("Joyería · " + copia.participanteId.slice(0, 8))}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">{copia.products.length} modelos · validado {new Date(copia.validatedAt).toLocaleString("es-PE")}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {estado === "disponible" && snapshot && (
          <>
            <section className="mt-6 rounded-2xl border border-amber-700/20 bg-amber-500/5 p-4">
              <p className="text-sm font-semibold">Modo de consulta offline</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Copia guardada el {new Date(snapshot.validatedAt).toLocaleString("es-PE")}. La vigencia termina el {new Date(snapshot.validatedAt + 24 * 60 * 60 * 1000).toLocaleString("es-PE")}.
              </p>
              <p className="mt-2 text-xs text-muted-foreground">La sesión local no permite comprobar revocaciones del servidor mientras no haya conexión. Al vencer las 24 horas, vuelve a conectarte para validar el acceso.</p>
            </section>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-lg font-semibold">{snapshot.products.length} modelos publicados</h2>
              <input
                value={busqueda}
                onChange={(event) => setBusqueda(event.target.value)}
                placeholder="Buscar en el catálogo…"
                aria-label="Buscar productos"
                className="w-full rounded-xl border border-border bg-card px-4 py-3 text-sm outline-none focus:border-amber-600 sm:max-w-sm"
              />
            </div>

            {productos.length ? (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {productos.map((producto) => (
                  <article key={producto.id} className="overflow-hidden rounded-2xl border border-border bg-card">
                    {producto.imagen_principal_url && imagenesLocales[producto.imagen_principal_url] ? (
                      <img src={imagenesLocales[producto.imagen_principal_url]} alt={producto.nombre} loading="lazy" className="aspect-square w-full bg-muted object-cover" />
                    ) : (
                      <div className="grid aspect-square place-items-center bg-muted text-sm text-muted-foreground">Fotografía no disponible offline</div>
                    )}
                    {producto.galeria.filter((url) => imagenesLocales[url]).length > 0 && (
                      <div className="flex gap-2 overflow-x-auto border-t border-border p-2">
                        {producto.galeria.filter((url) => imagenesLocales[url]).map((url, index) => (
                          <img key={url} src={imagenesLocales[url]} alt={producto.nombre + " · fotografía " + (index + 1)} className="h-16 w-16 shrink-0 rounded-lg object-cover" loading="lazy" />
                        ))}
                      </div>
                    )}
                    <div className="p-4">
                      <p className="text-xs text-muted-foreground">{producto.categoria || "Joyería"}</p>
                      <h3 className="mt-1 font-semibold">{producto.nombre}</h3>
                      {producto.codigo && <p className="mt-1 text-xs text-muted-foreground">Código: {producto.codigo}</p>}
                      {producto.descripcion && <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">{producto.descripcion}</p>}
                      {producto.mostrar_precio && producto.precio_desde !== null && (
                        <p className="mt-3 font-semibold">{new Intl.NumberFormat("es-PE", { style: "currency", currency: producto.moneda || "PEN" }).format(producto.precio_desde)}</p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="mt-8 rounded-2xl border border-border p-8 text-center text-sm text-muted-foreground">No hay productos que coincidan con la búsqueda.</p>
            )}
          </>
        )}
      </div>
    </main>
  );
}

function Aviso({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <section className="mt-10 rounded-2xl border border-border bg-card p-6">
      <h2 className="font-semibold">{titulo}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{texto}</p>
    </section>
  );
}
