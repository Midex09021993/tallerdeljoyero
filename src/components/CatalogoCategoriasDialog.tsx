import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { Check, ChevronDown, ChevronRight, Pencil, Plus, Tags, Trash2, X } from "lucide-react";
import { CatalogoImagenEditor } from "@/components/CatalogoImagenEditor";
import { supabase } from "@/integrations/supabase/client";

type Categoria = {
  id: string;
  nombre: string;
  slug: string;
  orden: number;
  activo: boolean;
  parent_id: string | null;
  imagen_portada_url: string | null;
};

type Props = {
  open: boolean;
  participanteId: string;
  onClose: () => void;
  onChanged: () => void;
  canManageCategories: boolean;
};

function slugify(value: string) {
  return value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

export function CatalogoCategoriasDialog({ open, participanteId, onClose, onChanged, canManageCategories }: Props) {
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [nombre, setNombre] = useState("");
  const nombreInputRef = useRef<HTMLInputElement>(null);
  const [parentId, setParentId] = useState("");
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [subiendoCategoriaId, setSubiendoCategoriaId] = useState<string | null>(null);
  const [imagenCategoriaPendiente, setImagenCategoriaPendiente] = useState<{ categoria: Categoria; file: File } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [categoriaPendienteEliminar, setCategoriaPendienteEliminar] = useState<Categoria | null>(null);
  const [categoriaEditandoId, setCategoriaEditandoId] = useState<string | null>(null);
  const [nombreEdicion, setNombreEdicion] = useState("");
  const [categoriasExpandidas, setCategoriasExpandidas] = useState<string[]>([]);

  const cargar = useCallback(async () => {
    if (!participanteId) return;
    setCargando(true);
    setError(null);
    const { data, error: queryError } = await supabase
      .from("catalogo_categorias")
      .select("id, nombre, slug, orden, activo, parent_id, imagen_portada_url")
      .eq("participante_id", participanteId)
      .order("orden", { ascending: true })
      .order("nombre", { ascending: true });
    if (queryError) setError(queryError.message);
    else setCategorias((data ?? []) as Categoria[]);
    setCargando(false);
  }, [participanteId]);

  useEffect(() => {
    if (open) void cargar();
  }, [open, cargar]);

  async function crear() {
    if (!canManageCategories) return;
    const limpio = nombre.trim();
    if (!limpio) return setError("Escribe el nombre de la categoría.");
    setGuardando(true);
    setError(null);
    const parent = parentId ? categorias.find((item) => item.id === parentId) : null;
    if (parentId && (!parent || parent.parent_id)) {
      setError("Las subcategorías deben depender de una categoría principal, sin más niveles.");
      setGuardando(false);
      return;
    }
    const maxOrden = categorias.filter((item) => item.parent_id === (parent?.id ?? null)).reduce((max, item) => Math.max(max, item.orden), 0);
    const slugBase = slugify(limpio);
    const slug = parent ? `${parent.slug}-${slugBase}`.slice(0, 80).replace(/-+$/g, "") : slugBase;
    const { error: insertError } = await supabase.from("catalogo_categorias").insert({
      participante_id: participanteId,
      nombre: limpio,
      slug,
      parent_id: parent?.id ?? null,
      orden: maxOrden + 10,
    });
    if (insertError) setError(insertError.code === "23505" ? "Ya existe una categoría o subcategoría con ese nombre en este nivel. Prueba con otro nombre." : insertError.message);
    else {
      setNombre("");
      setParentId("");
      await cargar();
      onChanged();
    }
    setGuardando(false);
  }

  async function cambiarImagenPortada(event: ChangeEvent<HTMLInputElement>, item: Categoria) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/") || file.type === "image/svg+xml" || file.type === "image/gif" || file.size > 8 * 1024 * 1024) {
      setError("Utiliza una fotografía JPG, PNG, WebP o AVIF de hasta 8 MB.");
      return;
    }
    setError(null);
    setImagenCategoriaPendiente({ categoria: item, file });
  }

  async function confirmarImagenCategoria(file: File) {
    const item = imagenCategoriaPendiente?.categoria;
    if (!item) return;
    setSubiendoCategoriaId(item.id);
    setError(null);
    try {
      const destino = participanteId + "/categorias/" + item.slug + "-" + crypto.randomUUID() + ".webp";
      const { error: uploadError } = await supabase.storage.from("catalogo-joyas").upload(destino, file, { upsert: false, contentType: "image/webp" });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("catalogo-joyas").getPublicUrl(destino);
      if (!data?.publicUrl) throw new Error("No se pudo obtener la URL pública de la fotografía.");
      const { error: updateError } = await supabase.from("catalogo_categorias").update({ imagen_portada_url: data.publicUrl }).eq("id", item.id).eq("participante_id", participanteId);
      if (updateError) throw updateError;
      await cargar();
      onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar la portada de la categoría.");
    } finally {
      setSubiendoCategoriaId(null);
      setImagenCategoriaPendiente(null);
    }
  }

  async function quitarImagenPortada(item: Categoria) {
    setSubiendoCategoriaId(item.id);
    setError(null);
    const { error: updateError } = await supabase.from("catalogo_categorias").update({ imagen_portada_url: null }).eq("id", item.id).eq("participante_id", participanteId);
    if (updateError) setError(updateError.message);
    else {
      await cargar();
      onChanged();
    }
    setSubiendoCategoriaId(null);
  }

  async function guardarNombre(item: Categoria) {
    if (!canManageCategories) return;
    const limpio = nombreEdicion.trim();
    if (!limpio) return setError("Escribe un nombre para la categoría.");
    if (limpio === item.nombre) {
      setCategoriaEditandoId(null);
      setNombreEdicion("");
      return;
    }
    const slugBase = slugify(limpio);
    const padre = item.parent_id ? categorias.find((categoria) => categoria.id === item.parent_id) : null;
    const slug = (padre ? `${padre.slug}-${slugBase}` : slugBase).slice(0, 80).replace(/-+$/g, "");
    setGuardando(true);
    setError(null);
    const { error: updateError } = await supabase
      .from("catalogo_categorias")
      .update({ nombre: limpio, slug })
      .eq("id", item.id)
      .eq("participante_id", participanteId);
    if (updateError) setError(updateError.code === "23505" ? "Ya existe una categoría o subcategoría con ese nombre en este nivel." : updateError.message);
    else {
      setCategoriaEditandoId(null);
      setNombreEdicion("");
      await cargar();
      onChanged();
    }
    setGuardando(false);
  }

  async function cambiarActivo(item: Categoria) {
    if (!canManageCategories) return;
    const { error: updateError } = await supabase
      .from("catalogo_categorias")
      .update({ activo: !item.activo })
      .eq("id", item.id)
      .eq("participante_id", participanteId);
    if (updateError) setError(updateError.message);
    else {
      await cargar();
      onChanged();
    }
  }

  async function eliminar(item: Categoria) {
    if (!canManageCategories) return;
    setError(null);
    setGuardando(true);
    if (!item.parent_id) {
      const hijas = categorias.filter((categoria) => categoria.parent_id === item.id);
      if (hijas.length) {
        const { error: hijasError } = await supabase
          .from("catalogo_categorias")
          .delete()
          .eq("participante_id", participanteId)
          .in("id", hijas.map((hija) => hija.id));
        if (hijasError) {
          setError(hijasError.message);
          setGuardando(false);
          return;
        }
      }
    }
    const { error: deleteError } = await supabase
      .from("catalogo_categorias")
      .delete()
      .eq("id", item.id)
      .eq("participante_id", participanteId);
    if (deleteError) setError(deleteError.message);
    else {
      await cargar();
      onChanged();
    }
    setGuardando(false);
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[55] grid place-items-center bg-background/70 p-3 sm:p-5 backdrop-blur-sm">
      <div className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-gold/20 bg-card shadow-2xl">
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-border px-5 py-4 sm:px-7 sm:py-5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.2em] text-gold">Catálogo maestro</p>
            <h2 className="mt-1 text-xl font-semibold">Categorías</h2>
            <p className="mt-1 text-xs text-muted-foreground">{canManageCategories ? "FADILAB administra el catálogo maestro compartido. Los cambios de estructura se sincronizan con las joyerías." : "Catálogo maestro administrado por FADILAB. Aquí solo puedes personalizar la fotografía de portada de tu joyería."}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-muted-foreground hover:bg-surface-muted" aria-label="Cerrar"><X className="size-5" /></button>
        </div>

        <div className="grid min-h-0 gap-5 overflow-y-auto overflow-x-hidden p-4 sm:p-6">
{canManageCategories ? (
          <div className="grid min-w-0 grid-cols-1 gap-2 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.2fr)_auto] md:items-center">
            <select value={parentId} onChange={(e) => { const selectedId = e.target.value; setParentId(selectedId); if (selectedId) setCategoriasExpandidas((actual) => actual.includes(selectedId) ? actual : [...actual, selectedId]); }} className="h-11 w-full min-w-0 rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-gold/40">
              <option value="">Categoría principal</option>
              {categorias.filter((item) => !item.parent_id).map((item) => <option key={item.id} value={item.id}>Subcategoría de: {item.nombre}</option>)}
            </select>
            <input
              ref={nombreInputRef}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void crear(); } }}
              placeholder={parentId ? "Nueva subcategoría, por ejemplo: Compromiso" : "Nueva categoría, por ejemplo: Brazaletes"}
              className="h-11 w-full min-w-0 rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-gold/40"
            />
            <button type="button" onClick={() => void crear()} disabled={guardando} className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gold px-4 py-2 text-xs font-semibold text-gold-foreground disabled:opacity-50">
              <Plus className="size-4" /> Agregar
            </button>
          </div>
          ) : null}

          {error ? <p className="rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-xs text-destructive">{error}</p> : null}

          {cargando ? (
            <p className="text-sm text-muted-foreground">Cargando categorías…</p>
          ) : categorias.length ? (
            <div className="divide-y divide-border rounded-2xl border border-border">
              {categorias.filter((item) => !item.parent_id && (!parentId || item.id === parentId)).map((item) => {
                return (
                  <div key={item.id}>
                    <div className="flex min-w-0 items-center gap-2 p-3 sm:gap-3">
                      {canManageCategories ? (
                        <button type="button" onClick={() => setCategoriasExpandidas((actual) => actual.includes(item.id) ? actual.filter((id) => id !== item.id) : [...actual, item.id])} className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-surface-muted" aria-label={categoriasExpandidas.includes(item.id) ? "Contraer subcategorías de " + item.nombre : "Expandir subcategorías de " + item.nombre} aria-expanded={categoriasExpandidas.includes(item.id)}>
                          {categoriasExpandidas.includes(item.id) ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                        </button>
                      ) : null}
                      <div className="flex min-w-0 flex-1 items-center gap-2 text-left">
                        <Tags className="size-4 shrink-0 text-gold" />
                        <span className="min-w-0 flex-1">
                          {categoriaEditandoId === item.id ? (
                            <input autoFocus value={nombreEdicion} onChange={(event) => setNombreEdicion(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void guardarNombre(item); if (event.key === "Escape") setCategoriaEditandoId(null); }} className="h-8 w-full rounded-lg border border-gold/40 bg-background px-2 text-sm" aria-label={`Nuevo nombre de ${item.nombre}`} />
                          ) : (
                            <span className="block truncate text-sm font-semibold">{item.nombre}</span>
                          )}
                          <span className="block text-[10px] text-muted-foreground">/{item.slug} · Principal · {categorias.filter((hija) => hija.parent_id === item.id).length} subcategorías{item.imagen_portada_url ? " · Portada personalizada" : ""}</span>
                        </span>
                      </div>
                      <label className="relative shrink-0 cursor-pointer rounded-lg border border-gold/35 px-2 py-1.5 text-[10px] font-semibold text-gold hover:bg-gold/5">
                        {subiendoCategoriaId === item.id ? "Subiendo…" : item.imagen_portada_url ? "Cambiar foto" : "Foto portada"}
                        <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={subiendoCategoriaId !== null} onChange={(event) => void cambiarImagenPortada(event, item)} className="absolute inset-0 size-full cursor-pointer opacity-0" />
                      </label>
                      {item.imagen_portada_url ? <button type="button" onClick={() => void quitarImagenPortada(item)} disabled={subiendoCategoriaId !== null} className="shrink-0 rounded-lg border border-border px-2 py-1.5 text-[10px]">Automática</button> : null}
                      {canManageCategories ? (
                      <>
                        {categoriaEditandoId === item.id ? (
                          <button type="button" onClick={() => void guardarNombre(item)} disabled={guardando} className="shrink-0 rounded-lg border border-gold/40 p-2 text-gold" aria-label="Guardar nombre"><Check className="size-4" /></button>
                        ) : (
                          <button type="button" onClick={() => { setCategoriaEditandoId(item.id); setNombreEdicion(item.nombre); }} className="shrink-0 rounded-lg border border-border p-2 text-muted-foreground" aria-label={`Editar ${item.nombre}`}><Pencil className="size-4" /></button>
                        )}
                        <button type="button" onClick={() => { setParentId(item.id); setNombre(""); setError(null); setCategoriasExpandidas((actual) => actual.includes(item.id) ? actual : [...actual, item.id]); requestAnimationFrame(() => nombreInputRef.current?.focus()); }} className="shrink-0 rounded-lg border border-border px-2 py-1.5 text-[10px] font-semibold">+ Subcategoría</button>
                      <button type="button" onClick={() => void cambiarActivo(item)} className="shrink-0 rounded-lg bg-surface-muted px-2 py-1.5 text-[10px] font-semibold">{item.activo ? "Activa" : "Oculta"}</button>
                      <button type="button" onClick={() => setCategoriaPendienteEliminar(item)} className="shrink-0 rounded-lg p-2 text-muted-foreground hover:bg-destructive/5 hover:text-destructive" aria-label={`Eliminar ${item.nombre}`}><Trash2 className="size-4" /></button>
                      </>
                      ) : null}
                    </div>
                    {canManageCategories && categoriasExpandidas.includes(item.id) && categorias.filter((hija) => hija.parent_id === item.id).length ? (
                      <div className="border-t border-border/70 bg-surface-muted/25 px-3 py-2 sm:pl-10">
                        <p className="mb-2 text-[9px] font-bold uppercase tracking-[.16em] text-muted-foreground">Subcategorías</p>
                        <div className="space-y-1.5">
                          {categorias.filter((hija) => hija.parent_id === item.id).map((hija) => (
                            <div key={hija.id} className="flex min-w-0 flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-card px-3 py-2">
                              <span className="min-w-0 flex-1">
                                {categoriaEditandoId === hija.id ? (
                                  <input autoFocus value={nombreEdicion} onChange={(event) => setNombreEdicion(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void guardarNombre(hija); if (event.key === "Escape") setCategoriaEditandoId(null); }} className="h-8 w-full rounded-lg border border-gold/40 bg-background px-2 text-sm" aria-label={`Nuevo nombre de ${hija.nombre}`} />
                                ) : <span className="block truncate text-xs font-semibold">{hija.nombre}</span>}
                                <span className="block text-[10px] text-muted-foreground">/{hija.slug}</span>
                              </span>
                              {canManageCategories ? (
                                <>
                                  {categoriaEditandoId === hija.id ? (
                                    <button type="button" onClick={() => void guardarNombre(hija)} disabled={guardando} className="rounded-lg border border-gold/40 p-2 text-gold" aria-label="Guardar nombre"><Check className="size-4" /></button>
                                  ) : (
                                    <button type="button" onClick={() => { setCategoriaEditandoId(hija.id); setNombreEdicion(hija.nombre); }} className="rounded-lg border border-border p-2 text-muted-foreground" aria-label={`Editar ${hija.nombre}`}><Pencil className="size-4" /></button>
                                  )}
                                  <button type="button" onClick={() => void cambiarActivo(hija)} className="rounded-lg bg-surface-muted px-2 py-1.5 text-[10px] font-semibold">{hija.activo ? "Activa" : "Oculta"}</button>
                                  <button type="button" onClick={() => setCategoriaPendienteEliminar(hija)} className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/5 hover:text-destructive" aria-label={`Eliminar ${hija.nombre}`}><Trash2 className="size-4" /></button>
                                </>
                              ) : <span className="rounded-full bg-surface-muted px-2 py-1 text-[10px]">{hija.activo ? "Activa" : "Oculta"}</span>}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="rounded-2xl border border-border p-6 text-center text-sm text-muted-foreground">Todavía no hay categorías.</p>
          )}

          {canManageCategories && categoriaPendienteEliminar && (
            <div className="fixed inset-0 z-[80] grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="categoria-eliminar-title">
              <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-2xl">
                <h3 id="categoria-eliminar-title" className="text-base font-semibold">Eliminar categoría</h3>
                <p className="mt-2 text-sm text-muted-foreground">¿Eliminar “{categoriaPendienteEliminar.nombre}”? Las joyas se conservarán y quedarán sin categoría o subcategoría.</p>
                <div className="mt-5 flex justify-end gap-2">
                  <button type="button" onClick={() => setCategoriaPendienteEliminar(null)} className="rounded-xl border border-border px-4 py-2 text-sm font-semibold">Cancelar</button>
                  <button type="button" onClick={() => { const item = categoriaPendienteEliminar; setCategoriaPendienteEliminar(null); void eliminar(item); }} className="rounded-xl bg-destructive px-4 py-2 text-sm font-semibold text-white">Eliminar</button>
                </div>
              </div>
            </div>
          )}
          <p className="text-[11px] text-muted-foreground">
            {canManageCategories ? "Las categorías y subcategorías se sincronizan entre todos los catálogos. Al eliminar una opción, las joyas se conservan y quedan sin esa clasificación." : "Las categorías y subcategorías son comunes a todas las joyerías. La fotografía que selecciones se guarda únicamente en tu catálogo."}
          </p>
        </div>
      </div>
      {imagenCategoriaPendiente ? (
        <CatalogoImagenEditor
          file={imagenCategoriaPendiente.file}
          perfil="categoria"
          onCancel={() => setImagenCategoriaPendiente(null)}
          onConfirm={confirmarImagenCategoria}
        />
      ) : null}
    </div>
  );
}
