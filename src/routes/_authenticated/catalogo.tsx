import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDown, ArrowUp, BookOpen, Crop, ExternalLink, Eye, GripVertical, Grid2X2, Heart, Image as ImageIcon, LayoutList, MoreHorizontal, ChevronDown, Pencil, Plus, Search, Share2, Sparkles, Star, Settings, Tags, X, QrCode } from "lucide-react";
import { AppShell, Panel } from "@/components/AppShell";
import { CatalogoCategoriasDialog } from "@/components/CatalogoCategoriasDialog";
import { CatalogoColeccionesDialog } from "@/components/CatalogoColeccionesDialog";
import { CatalogoModeloDialog, type CatalogoProductoEditor, type ProyectoNubeInicial } from "@/components/CatalogoModeloDialog";
import { CatalogoImagenEditor } from "@/components/CatalogoImagenEditor";
import { CatalogoQrCardDialog } from "@/components/CatalogoQrCardDialog";
import { AurumStoresSolicitudIntegracionDialog } from "@/components/AurumStoresSolicitudIntegracionDialog";
import { AurumStoresMisSolicitudes } from "@/components/AurumStoresMisSolicitudes";
import { useSesion } from "@/lib/auth";
import { TODAS_LAS_SEDES, useSedeFiltroDueno } from "@/hooks/use-sede-filtro-dueno";
import { supabase } from "@/integrations/supabase/client";
import { guardarCatalogoOffline } from "@/lib/catalogo-offline";
import { getCatalogDomainsBySlugs } from "@/lib/catalogo-dominios.functions";
import { CATALOGO_PLANTILLAS, CATALOGO_PLANTILLA_PREDETERMINADA, type CatalogoPlantillaId } from "@/lib/catalogo-plantillas";

export const Route = createFileRoute("/_authenticated/catalogo")({
  head: () => ({
    meta: [
      { title: "Gestión de catálogo digital | AURUM LAB" },
      { name: "description", content: "Catálogo interno y publicación digital de modelos de joyería." },
      { name: "robots", content: "noindex, nofollow" },
    ],
    links: [{ rel: "canonical", href: "https://www.tallerdeljoyero.com/catalogo" }],
  }),
  component: CatalogoPage,
});

type Producto = {
  id: string; codigo: string; nombre: string; slug: string; categoria: string; descripcion: string;
  imagen: string | null; coleccion: string; destacado: boolean;
  precioDesde: string | null; estado: "Publicado" | "Borrador";
};
type ProductoRow = {
  id: string; codigo: string; nombre: string; slug: string; categoria: string; descripcion: string | null;
  imagen_principal_url: string | null; galeria: unknown; video_url: string | null; aurum_render_url: string | null; precio_desde: number | null; moneda: string;
  publicado: boolean; destacado: boolean; orden: number;
  metal_principal: string | null; peso_gramos: number | null; piedras: string | null; medidas: string | null; talla: string | null; modalidad_talla: string | null; sistema_tallas: string | null; tallas_disponibles: string | null;
  condicion_envio: string; tecnica: string | null; acabado: string | null; disponibilidad: string; tiempo_fabricacion_dias: number | null; ficha_tecnica_url: string | null;
  mostrar_precio: boolean; mostrar_ficha_tecnica: boolean; notas_internas: string | null; opciones_compra?: Array<{ id: string; nombre: string; tipo: "seleccion" | "texto" | "medida"; opciones: string[]; unidad: string; obligatoria: boolean }> | null;
};
type ColeccionRow = {
  producto_id: string; coleccion_id: string; coleccion: { nombre: string } | null;
};
type EnlaceCarrusel = {
  imagen_url: string;
  url_imagen_externa: string;
  enlace_url: string;
  texto: string;
  nueva_pestana: boolean;
  tipo_media: "imagen" | "video";
};
type CampanaBarra = { id: string; nombre: string; activa: boolean; mensaje: string; inicio: string; fin: string; colorInicio: string; colorFin: string; enlace: string; animacion: boolean; duracionCampana: number; pausaIngresoTexto: number };

type EstadisticasDirectorio = {
  totales?: { vistas?: number; me_gusta?: number; compartidos?: number; valoraciones?: number };
  ultimos_30_dias?: { vistas?: number; me_gusta?: number; compartidos?: number; valoraciones?: number };
  reputacion?: { promedio_estrellas?: number | null; valoraciones_aprobadas?: number; valoraciones_pendientes?: number };
  evolucion_30_dias?: Array<{ fecha: string; vistas: number; me_gusta: number; compartidos: number; valoraciones: number }>;
};
const CAMPANA_BARRA_INICIAL: CampanaBarra = { id: "campana-inicial", nombre: "Campaña 1", activa: false, mensaje: "✨ COMPRA SEGURA · ATENCIÓN PERSONALIZADA", inicio: "", fin: "", colorInicio: "#087d66", colorFin: "#064e49", enlace: "", animacion: true, duracionCampana: 12, pausaIngresoTexto: 2 };

function normalizarCampanaBarra(value: unknown): CampanaBarra[] {
  const items = Array.isArray(value) ? value : value && typeof value === "object" ? [value] : [];
  return items.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item)).slice(0, 20).map((item, index) => ({
    id: typeof item["id"] === "string" ? item["id"] : "campana-" + index,
    nombre: typeof item["nombre"] === "string" ? item["nombre"] : "Campaña " + (index + 1),
    activa: item["activa"] === true,
    mensaje: typeof item["mensaje"] === "string" ? item["mensaje"] : "",
    inicio: typeof item["inicio"] === "string" ? item["inicio"].slice(0, 16) : "",
    fin: typeof item["fin"] === "string" ? item["fin"].slice(0, 16) : "",
    colorInicio: typeof item["colorInicio"] === "string" ? item["colorInicio"] : "#087d66",
    colorFin: typeof item["colorFin"] === "string" ? item["colorFin"] : "#064e49",
    enlace: typeof item["enlace"] === "string" ? item["enlace"] : "",
    animacion: item["animacion"] !== false,
    duracionCampana: typeof item["duracionCampana"] === "number" && Number.isFinite(item["duracionCampana"]) ? Math.min(120, Math.max(4, item["duracionCampana"])) : typeof item["intervaloCambio"] === "number" && Number.isFinite(item["intervaloCambio"]) ? Math.min(120, Math.max(4, item["intervaloCambio"])) : 12,
    pausaIngresoTexto: typeof item["pausaIngresoTexto"] === "number" && Number.isFinite(item["pausaIngresoTexto"]) ? Math.min(30, Math.max(0, item["pausaIngresoTexto"])) : typeof item["duracionAnimacion"] === "number" && Number.isFinite(item["duracionAnimacion"]) ? Math.min(30, Math.max(0, item["duracionAnimacion"])) : 2,
  }));
}

type CatalogoConfiguracionDialogProps = {
  open: boolean;
  participanteId: string;
  initial: { nombre_publico: string | null; slug: string | null; visible: boolean | null } | null | undefined;
  onClose: () => void;
  onSaved: () => void;
};

function normalizarArchivoProyectoNube(value: unknown): ProyectoNubeInicial["archivos"][number] | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const archivo = value as Record<string, unknown>;
  if (
    typeof archivo["nombre"] !== "string" ||
    typeof archivo["ruta"] !== "string" ||
    typeof archivo["categoria"] !== "string" ||
    typeof archivo["bytes"] !== "number" ||
    (archivo["origen"] !== "nas" && archivo["origen"] !== "supabase")
  ) return null;
  return {
    nombre: archivo["nombre"],
    ruta: archivo["ruta"],
    categoria: archivo["categoria"],
    bytes: archivo["bytes"],
    origen: archivo["origen"],
    actualizado: typeof archivo["actualizado"] === "string" ? archivo["actualizado"] : null,
  };
}

function normalizarEnlaceCarrusel(value: unknown): EnlaceCarrusel | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const slide = value as Record<string, unknown>;
  const imagenUrl = slide["imagen_url"];
  if (typeof imagenUrl !== "string") return null;
  return {
    imagen_url: imagenUrl,
    url_imagen_externa: typeof slide["url_imagen_externa"] === "string" ? slide["url_imagen_externa"] : "",
    enlace_url: typeof slide["enlace_url"] === "string" ? slide["enlace_url"] : "",
    texto: typeof slide["texto"] === "string" ? slide["texto"] : "",
    nueva_pestana: slide["nueva_pestana"] !== false,
    tipo_media: slide["tipo_media"] === "video" || /\.(mp4|webm|ogg|mov)(\?|#|$)/i.test(imagenUrl) ? "video" : "imagen",
  };
}
function formatBytesUpload(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function convertirImagenHistoriaWebp(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const escala = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * escala));
    canvas.height = Math.max(1, Math.round(bitmap.height * escala));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No se pudo preparar la imagen del sello.");
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const webp = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.9));
    if (!webp || webp.type !== "image/webp") throw new Error("Este navegador no pudo convertir la imagen a WebP.");
    if (webp.size > 5 * 1024 * 1024) throw new Error("La imagen optimizada supera 5 MB. Prueba con un archivo más pequeño.");
    return webp;
  } finally {
    bitmap.close();
  }
}

function formatPrice(value: number | null, moneda: string | null) {
  if (value === null || value === undefined) return null;
  return new Intl.NumberFormat("es-PE", {
    style: "currency", currency: moneda || "PEN", maximumFractionDigits: 0,
  }).format(value);
}

function normalizarSlugCatalogo(value: string) {
  let limpio = value.trim();
  if (!limpio) return "";

  // Acepta slug o URL completa y conserva solo la ruta pública.
  limpio = limpio
    .replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]+\/?/i, "")
    .replace(/^www\.[^/]+\/?/i, "")
    .replace(/[?#].*$/, "")
    .replace(/^\/+|\/+$/g, "");

  return limpio
    .split("/")
    .filter(Boolean)
    .join("-")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function CatalogoPage() {
  const { data: sesion, isLoading: sesionLoading, isError: sesionError, error: errorSesion, refetch: reintentarSesion } = useSesion();
  const queryClient = useQueryClient();
  const { esDueno, sedeFiltro, sedeSeleccionada } = useSedeFiltroDueno();
  const participanteCatalogo = esDueno
    ? (sedeFiltro === TODAS_LAS_SEDES
        ? null
        : sesion?.participantes.find((item) => item.sede_id === sedeFiltro) ?? null)
    : (sesion?.participante ?? null);
  const participanteCatalogoId = participanteCatalogo?.id ?? null;
  const [editorAbierto, setEditorAbierto] = useState(false);
  const [configAbierta, setConfigAbierta] = useState(false);
  const [solicitudIntegracionAbierta, setSolicitudIntegracionAbierta] = useState(false);
  const [mostrarSeguimientoIntegracion, setMostrarSeguimientoIntegracion] = useState(false);
  const [categoriasAbierta, setCategoriasAbierta] = useState(false);
  const [coleccionesAbierta, setColeccionesAbierta] = useState(false);
  const [qrCardAbierta, setQrCardAbierta] = useState(false);
  const [modeloEditando, setModeloEditando] = useState<CatalogoProductoEditor | null>(null);
  const [imagenDesdeMiNube, setImagenDesdeMiNube] = useState<{ nombre: string; imagen_principal_url: string } | null>(null);
  const [proyectoDesdeMiNube, setProyectoDesdeMiNube] = useState<ProyectoNubeInicial | null>(null);
  const [pdfDesdeMiNube, setPdfDesdeMiNube] = useState<{ nombre: string; ruta: string } | null>(null);
  const [guardandoAccion, setGuardandoAccion] = useState<string | null>(null);
  const [productoPendienteEliminar, setProductoPendienteEliminar] = useState<Producto | null>(null);
  const [menuProductoAbierto, setMenuProductoAbierto] = useState<string | null>(null);
  const [imagenAEncuadrar, setImagenAEncuadrar] = useState<{ file: File; productoId: string } | null>(null);
  const [encuadreGuardando, setEncuadreGuardando] = useState(false);
  const puedeGestionar = Boolean(sesion?.esAdmin);
  // El catálogo maestro siempre pertenece al participante FADILAB.
  // Los dueños vinculados a varios participantes no deben depender del
  // participante que useSesion haya seleccionado por orden alfabético.
  const participanteFadilab = sesion?.participantes.find(
    (item) => item.nombre.trim().toLocaleLowerCase("es") === "fadilab",
  ) ?? null;
  const puedeGestionarCategoriasMaestras = Boolean(puedeGestionar && participanteFadilab?.id);

  useEffect(() => {
    try {
      const pendiente = sessionStorage.getItem("mi-nube-catalogo-pendiente");
      if (!pendiente) return;
      const parsed = JSON.parse(pendiente);
      if (typeof parsed?.imagen_principal_url === "string" && typeof parsed?.nombre === "string") {
        setImagenDesdeMiNube(parsed);
        const pdf = parsed?.pdf_nube;
        if (pdf && typeof pdf.nombre === "string" && typeof pdf.ruta === "string" && pdf.ruta.toLowerCase().endsWith(".pdf")) setPdfDesdeMiNube({ nombre: pdf.nombre, ruta: pdf.ruta });
        else setPdfDesdeMiNube(null);
        const proyecto = parsed?.proyecto_nube;
        if (proyecto && typeof proyecto.carpeta === "string" && Array.isArray(proyecto.archivos)) {
          const archivos = (proyecto.archivos as unknown[]).map(normalizarArchivoProyectoNube).filter((archivo): archivo is ProyectoNubeInicial["archivos"][number] => archivo !== null);
          setProyectoDesdeMiNube({ carpeta: proyecto.carpeta, archivos });
        } else setProyectoDesdeMiNube(null);
        setModeloEditando(null);
        setEditorAbierto(true);
      }
    } catch { sessionStorage.removeItem("mi-nube-catalogo-pendiente"); }
  }, []);

  const abrirNuevo = () => { setModeloEditando(null); setEditorAbierto(true); };
  const abrirEdicion = (producto: Producto) => {
    const row = productoRows.find((item) => item["id"] === producto.id);
    if (!row) return;
    setModeloEditando(row); setEditorAbierto(true);
  };
  const abrirEncuadreExistente = async (producto: Producto) => {
    if (!producto.imagen || !puedeGestionar || encuadreGuardando) return;
    try {
      const response = await fetch(producto.imagen);
      if (!response.ok) throw new Error("No se pudo descargar la fotografía actual.");
      const blob = await response.blob();
      if (!blob.type.startsWith("image/")) throw new Error("La fotografía no tiene un formato compatible.");
      const file = new File([blob], producto.codigo + "-actual." + (blob.type.split("/")[1] || "jpg"), { type: blob.type });
      setImagenAEncuadrar({ file, productoId: producto.id });
    } catch (error) { window.alert(error instanceof Error ? error.message : "No se pudo abrir el editor de encuadre."); }
  };

  const guardarEncuadreExistente = async (file: File) => {
    if (!imagenAEncuadrar || !participanteCatalogoId || encuadreGuardando) return;
    setEncuadreGuardando(true);
    try {
      const destino = participanteCatalogoId! + "/catalogo/encuadre-" + crypto.randomUUID() + ".webp";
      const { error: uploadError } = await supabase.storage.from("catalogo-joyas").upload(destino, file, { upsert: false, contentType: "image/webp" });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("catalogo-joyas").getPublicUrl(destino);
      if (!data?.publicUrl) throw new Error("No se pudo obtener la nueva URL de la fotografía.");
      const { error: updateError } = await supabase.from("catalogo_productos").update({ imagen_principal_url: data.publicUrl }).eq("id", imagenAEncuadrar.productoId).eq("participante_id", participanteCatalogoId!);
      if (updateError) throw updateError;
      setImagenAEncuadrar(null);
      await queryClient.invalidateQueries({ queryKey: ["catalogo-productos", participanteCatalogoId!] });
    } catch (error) { window.alert(error instanceof Error ? error.message : "No se pudo guardar el nuevo encuadre."); }
    finally { setEncuadreGuardando(false); }
  };
  const cambiarFlag = async (id: string, campo: "publicado" | "destacado", valor: boolean) => {
    if (!puedeGestionar || guardandoAccion) return;
    setGuardandoAccion(campo + ":" + id);
    try {
      const { error } = await supabase.from("catalogo_productos").update(campo === "publicado" ? { publicado: valor } : { destacado: valor }).eq("id", id).eq("participante_id", participanteCatalogoId!);
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ["catalogo-productos", participanteCatalogoId] });
    } catch (error) { window.alert(error instanceof Error ? error.message : "No se pudo actualizar el modelo."); }
    finally { setGuardandoAccion(null); }
  };
  const eliminarProducto = async (producto: Producto) => {
    if (!puedeGestionar || guardandoAccion) return;
    setGuardandoAccion("eliminar:" + producto.id);
    try {
      const { error } = await supabase
        .from("catalogo_productos")
        .delete()
        .eq("id", producto.id)
        .eq("participante_id", participanteCatalogoId!);
      if (error) throw error;

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["catalogo-productos", participanteCatalogoId] }),
        queryClient.invalidateQueries({ queryKey: ["catalogo-producto-colecciones", participanteCatalogoId] }),
      ]);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "No se pudo eliminar el modelo.");
    } finally {
      setGuardandoAccion(null);
    }
  };

  const compartir = async (producto: Producto) => {
    if (!catalogoConfig?.slug) return;
    const row = productoRows.find((item) => item["id"] === producto.id);
    const url = window.location.origin + "/" + catalogoConfig.slug + "/" + (row?.slug ?? producto.id);
    try {
      if (navigator.share) await navigator.share({ title: producto.nombre, text: producto.nombre + " · " + (catalogoConfig.nombre_publico ?? "Catálogo"), url });
      else await navigator.clipboard.writeText(url);
    } catch {
      // Sharing may be dismissed or unavailable; do not interrupt catalog browsing.
    }
  };
  const { data: catalogoConfig } = useQuery({
    queryKey: ["catalogo-config-publico", participanteCatalogoId],
    enabled: Boolean(participanteCatalogoId),
    queryFn: async () => {
      const [configResult, identidadResult] = await Promise.all([
        supabase
          .from("catalogo_configuracion")
          .select("slug, visible, nombre_publico, logo_url")
          .eq("participante_id", participanteCatalogoId!)
          .maybeSingle(),
        supabase
          .from("identidades_comerciales")
          .select("logo_url")
          .eq("participante_id", participanteCatalogoId!)
          .not("logo_url", "is", null)
          .order("activa", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      if (configResult.error) throw configResult.error;
      const slug = configResult.data?.slug ?? null;
      const dominios = slug ? await getCatalogDomainsBySlugs({ data: { slugs: [slug] } }) : {};
      return {
        nombre_publico: configResult.data?.nombre_publico ?? null,
        slug,
        visible: configResult.data?.visible ?? null,
        logo_url: configResult.data?.logo_url ?? identidadResult.data?.logo_url ?? null,
        dominio_propio: slug ? dominios[slug] ?? null : null,
      };
    },
  });
  const [vista, setVista] = useState<"grid" | "lista">("grid");
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState("Todos");

  const { data: categoriasRows = [] } = useQuery({
    queryKey: ["catalogo-categorias", participanteCatalogoId],
    enabled: Boolean(participanteCatalogoId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("catalogo_categorias")
        .select("id, nombre, slug, orden, activo, parent_id")
        .eq("participante_id", participanteCatalogoId!)
        .eq("activo", true)
        .order("orden", { ascending: true })
        .order("nombre", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });
  const categoriasDisponibles = useMemo(() => {
    const principales = categoriasRows.filter((item) => item.activo && item.parent_id === null);
    return principales.map((item) => item["nombre"]);
  }, [categoriasRows]);

  useEffect(() => {
    if (!editorAbierto || !participanteCatalogoId) return;
    void queryClient.invalidateQueries({
      queryKey: ["catalogo-categorias", participanteCatalogoId!],
    });
  }, [editorAbierto, participanteCatalogoId, queryClient]);

  const { data: productoRows = [], isLoading: productosLoading, error: productosError } = useQuery({
    queryKey: ["catalogo-productos", participanteCatalogoId],
    enabled: Boolean(participanteCatalogoId),
    queryFn: async () => {
      const { data, error } = await supabase.from("catalogo_productos")
        .select("id, codigo, nombre, slug, categoria, descripcion, imagen_principal_url, galeria, video_url, aurum_render_url, precio_desde, moneda, publicado, destacado, orden, metal_principal, peso_gramos, piedras, medidas, talla, modalidad_talla, sistema_tallas, tallas_disponibles, tecnica, acabado, disponibilidad, condicion_envio, tiempo_fabricacion_dias, ficha_tecnica_url, mostrar_precio, mostrar_ficha_tecnica, notas_internas, opciones_compra")
        .eq("participante_id", participanteCatalogoId!).order("orden", { ascending: true }).order("nombre", { ascending: true });
      if (error) throw error;
      const rows = (data ?? []) as unknown as ProductoRow[];
      // El snapshot se guarda sólo después de una respuesta online satisfactoria
      // para la sesión y el participante que ya resolvió el guard autenticado.
      if (sesion?.user.id && sesion.participante?.id) {
        try {
          await guardarCatalogoOffline({
            userId: sesion.user.id,
            participanteId: participanteCatalogoId!,
            participanteNombre: participanteCatalogo?.nombre,
            products: rows,
            validatedAt: Date.now(),
          });
        } catch (offlineError) {
          console.warn("[catalogo-offline] No se pudo actualizar la copia local:", offlineError);
        }
      }
      return rows;
    },
    staleTime: 30_000,
  });

  const { data: estadisticasDirectorio, isLoading: estadisticasLoading, error: estadisticasError } = useQuery({
    queryKey: ["aurum-directorio-estadisticas-privadas", participanteCatalogoId],
    enabled: Boolean(participanteCatalogoId),
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("aurum_directorio_estadisticas_privadas");
      if (error) throw error;
      const filas = Array.isArray(data) ? data as Array<{ participante_id: string; estadisticas: EstadisticasDirectorio }> : [];
      return filas.find((fila) => fila.participante_id === participanteCatalogoId!)?.estadisticas ?? null;
    },
    staleTime: 60_000,
    retry: 1,
  });

  const productoIds = useMemo(() => productoRows.map((p) => p.id), [productoRows]);
  const { data: coleccionRows = [] } = useQuery({
    queryKey: ["catalogo-producto-colecciones", participanteCatalogoId, productoIds],
    enabled: productoIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("catalogo_productos_colecciones")
        .select("producto_id, coleccion_id, coleccion:catalogo_colecciones(nombre)")
        .in("producto_id", productoIds);
      if (error) throw error;
      return (data ?? []) as ColeccionRow[];
    },
    staleTime: 30_000,
  });

  const coleccionesPorProducto = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of coleccionRows) if (row.coleccion?.nombre) map.set(row.producto_id, row.coleccion.nombre);
    return map;
  }, [coleccionRows]);

  const todosLosProductos = useMemo<Producto[]>(
    () => productoRows.map((p) => ({
      id: p.id, codigo: p.codigo, nombre: p.nombre, slug: p.slug, categoria: p.categoria,
      descripcion: p.descripcion ?? "", imagen: p.imagen_principal_url,
      coleccion: coleccionesPorProducto.get(p.id) ?? "Sin colección",
      destacado: p.destacado, precioDesde: formatPrice(p.precio_desde, p.moneda),
      estado: p.publicado ? "Publicado" : "Borrador",
    })),
    [productoRows, coleccionesPorProducto],
  );
  const categorias = useMemo(
    () => ["Todos", ...new Set(todosLosProductos.map((p) => p.categoria))],
    [todosLosProductos],
  );
  const productos = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return todosLosProductos.filter((p) =>
      (!q || [p.nombre, p.codigo, p.categoria, p.coleccion].join(" ").toLowerCase().includes(q))
      && (categoria === "Todos" || p.categoria === categoria),
    );
  }, [todosLosProductos, busqueda, categoria]);

  if (sesionLoading) return (
    <AppShell titulo="Catálogo" subtitulo="Verificando acceso al taller…">
      <div className="rounded-2xl border border-border bg-card p-8 text-sm text-muted-foreground">Estamos validando tu sesión y el taller asociado antes de consultar los modelos.</div>
    </AppShell>
  );
  if (sesionError) return (
    <AppShell titulo="Catálogo" subtitulo="No se pudo verificar tu acceso">
      <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-8">
        <p className="font-semibold text-destructive">Error al validar la sesión</p>
        <p className="mt-2 text-sm text-muted-foreground">{errorSesion instanceof Error ? errorSesion.message : "No se pudo recuperar la información de tu cuenta."}</p>
        <button type="button" onClick={() => void reintentarSesion()} className="mt-4 rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold">Reintentar</button>
      </div>
    </AppShell>
  );
  if (!participanteCatalogoId) return (
    <AppShell titulo="Catálogo" subtitulo="Selecciona la joyería que deseas administrar">
      <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-8">
        <p className="font-semibold">{esDueno ? "Selecciona una sede desde Inicio para abrir su catálogo." : "Tu cuenta todavía no tiene un taller activo asociado."}</p>
        <p className="mt-2 text-sm text-muted-foreground">{esDueno ? "Entra a Inicio, elige una joyería en «Trabajar por sede» y vuelve a Catálogo." : "No mostraremos un catálogo vacío mientras no podamos identificar el participante correspondiente."}</p>
        <button type="button" onClick={() => void reintentarSesion()} className="mt-4 rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold">Volver a comprobar</button>
      </div>
    </AppShell>
  );
  if (productosLoading) return (
    <AppShell titulo="Catálogo" subtitulo="Cargando modelos publicados y borradores…">
      <div className="rounded-2xl border border-border bg-card p-8 text-sm text-muted-foreground">Consultando el catálogo maestro de esta sede.</div>
    </AppShell>
  );
  if (productosError) return (
    <AppShell titulo="Catálogo" subtitulo="No se pudo cargar el catálogo maestro">
      <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-8">
        <p className="font-semibold text-destructive">Error al consultar los modelos</p>
        <p className="mt-2 text-sm text-muted-foreground">{productosError.message}</p>
      </div>
    </AppShell>
  );

  return (
    <AppShell
      titulo="Catálogo"
      subtitulo="Portafolio de modelos · gestión interna y publicación externa"
      acciones={
        <div className="flex items-center gap-2">
          {puedeGestionar ? (
            <>
              <button type="button" onClick={abrirNuevo} className="inline-flex h-10 items-center gap-2 rounded-xl bg-gold px-4 text-xs font-semibold text-gold-foreground shadow-sm transition hover:brightness-105">
                <Plus className="size-4" /> Nuevo modelo
              </button>
              {catalogoConfig?.slug ? <a href={catalogoConfig.dominio_propio ? `https://${catalogoConfig.dominio_propio}/` : `/${catalogoConfig.slug}`} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-3.5 text-xs font-semibold transition hover:border-gold/40 hover:bg-muted"><ExternalLink className="size-4" /> Ver catálogo público</a> : null}
              <details className="group relative">
                <summary className="flex h-10 cursor-pointer list-none items-center gap-2 rounded-xl border border-border bg-card px-3.5 text-xs font-semibold transition hover:border-gold/40 [&::-webkit-details-marker]:hidden">
                  <Settings className="size-4" /> Herramientas <ChevronDown className="size-3.5 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <div className="absolute right-0 top-full z-30 mt-2 grid min-w-56 gap-1 rounded-xl border border-border bg-card p-2 shadow-xl">
                  <button type="button" onClick={() => setConfigAbierta(true)} className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-medium hover:bg-muted"><Settings className="size-4" /> Configurar catálogo público</button>
                  <button type="button" onClick={() => setSolicitudIntegracionAbierta(true)} className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-medium hover:bg-muted"><ExternalLink className="size-4" /> Integrar en mi web</button>
                  <button type="button" onClick={() => setMostrarSeguimientoIntegracion((actual) => !actual)} className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-medium hover:bg-muted"><Grid2X2 className="size-4" /> Mis integraciones web</button>
                  <div className="my-1 border-t border-border" />
                  <button type="button" onClick={() => setCategoriasAbierta(true)} className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-medium hover:bg-muted"><Tags className="size-4" /> Categorías</button>
                  <button type="button" onClick={() => setColeccionesAbierta(true)} className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-medium hover:bg-muted"><Sparkles className="size-4" /> Colecciones</button>
                  {catalogoConfig?.slug ? <button type="button" onClick={() => setQrCardAbierta(true)} className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-medium hover:bg-muted"><QrCode className="size-4" /> Tarjeta QR</button> : null}
                  <div className="my-1 border-t border-border" />
                  <Link to="/progreso" className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-semibold text-gold-foreground hover:bg-gold/10">
                    <Sparkles className="size-4 text-gold" /> AURUM PROGRESO
                  </Link>
                </div>
              </details>
            </>
          ) : null}
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <Kpi label="Modelos" value={todosLosProductos.length.toString()} icon={BookOpen} />
        <Kpi label="Publicados" value={todosLosProductos.filter((p) => p.estado === "Publicado").length.toString()} icon={ExternalLink} />
        <Kpi label="Colecciones" value={new Set(todosLosProductos.map((p) => p.coleccion)).size.toString()} icon={Sparkles} />
        <Kpi label="Destacados" value={todosLosProductos.filter((p) => p.destacado).length.toString()} icon={Sparkles} />
      </div>

      <section aria-labelledby="directorio-estadisticas-titulo" className="mt-2 overflow-hidden rounded-2xl border border-gold/20 bg-card shadow-card">
        <details className="group">
          <summary className="flex cursor-pointer list-none flex-col gap-2 px-4 py-3 outline-none transition-colors hover:bg-muted/20 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold sm:flex-row sm:items-center sm:justify-between sm:px-5 [&::-webkit-details-marker]:hidden">
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-[.18em] text-gold">Rendimiento público · últimos 30 días</p>
              <h2 id="directorio-estadisticas-titulo" className="mt-0.5 text-sm font-semibold tracking-tight">Actividad de tu catálogo</h2>
              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
                <span><b className="font-semibold text-foreground tabular-nums">{estadisticasDirectorio?.ultimos_30_dias?.vistas ?? "—"}</b> visitas</span>
                <span><b className="font-semibold text-foreground tabular-nums">{estadisticasDirectorio?.ultimos_30_dias?.me_gusta ?? "—"}</b> me gusta</span>
                <span><b className="font-semibold text-foreground tabular-nums">{estadisticasDirectorio?.ultimos_30_dias?.compartidos ?? "—"}</b> compartidos</span>
                <span><b className="font-semibold text-foreground tabular-nums">{estadisticasDirectorio?.ultimos_30_dias?.valoraciones ?? "—"}</b> valoraciones</span>
              </div>
            </div>
            <span className="flex shrink-0 items-center gap-2 text-xs font-medium text-muted-foreground">
              Ver análisis
              <ChevronDown className="size-4 transition-transform duration-200 group-open:rotate-180" />
            </span>
          </summary>
        {estadisticasLoading ? (
          <div className="p-6 text-sm text-muted-foreground">Cargando estadísticas privadas…</div>
        ) : estadisticasError ? (
          <div className="p-6 text-sm text-destructive">No se pudieron cargar las estadísticas. Verifica que la función SQL esté instalada y vuelve a intentarlo.</div>
        ) : !estadisticasDirectorio ? (
          <div className="p-6 text-sm text-muted-foreground">Todavía no hay actividad registrada para este catálogo. Cuando recibas visitas, me gusta o compartidos, aparecerán aquí.</div>
        ) : (
          <div className="p-5 sm:p-6">
            {estadisticasDirectorio.evolucion_30_dias?.length ? (
              <div className="mt-5 rounded-2xl border border-border bg-background/60 p-4 sm:p-5">
                <div className="mb-4">
                  <h3 className="text-sm font-semibold">Evolución de actividad</h3>
                  <p className="mt-1 text-xs text-muted-foreground">Actividad diaria de los últimos 30 días.</p>
                </div>
                <div className="h-[260px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={estadisticasDirectorio.evolucion_30_dias} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                      <defs>
                        <linearGradient id="directorioVistas" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#b89a5b" stopOpacity={0.28} /><stop offset="95%" stopColor="#b89a5b" stopOpacity={0.02} /></linearGradient>
                        <linearGradient id="directorioInteraccion" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#187b65" stopOpacity={0.2} /><stop offset="95%" stopColor="#187b65" stopOpacity={0.02} /></linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                      <XAxis dataKey="fecha" tickFormatter={(value: string) => { const date = new Date(value + "T12:00:00"); return date.toLocaleDateString("es-PE", { day: "2-digit", month: "short" }); }} tick={{ fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={24} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                      <Tooltip labelFormatter={(value) => new Date(String(value) + "T12:00:00").toLocaleDateString("es-PE", { day: "numeric", month: "long" })} contentStyle={{ borderRadius: 12, border: "1px solid hsl(var(--border))", fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 11, paddingTop: 10 }} />
                      <Area type="monotone" dataKey="vistas" name="Visitas" stroke="#b89a5b" strokeWidth={2} fill="url(#directorioVistas)" />
                      <Area type="monotone" dataKey="me_gusta" name="Me gusta" stroke="#187b65" strokeWidth={2} fill="url(#directorioInteraccion)" />
                      <Area type="monotone" dataKey="compartidos" name="Compartidos" stroke="#526b91" strokeWidth={2} fill="transparent" />
                      <Area type="monotone" dataKey="valoraciones" name="Valoraciones" stroke="#a56b83" strokeWidth={2} fill="transparent" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : null}
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border border-gold/15 bg-gold/5 px-4 py-3 text-xs">
              <span className="font-semibold text-foreground">Reputación</span>
              <span className="inline-flex items-center gap-1.5 text-muted-foreground"><Star className="size-4 fill-gold text-gold" /> {estadisticasDirectorio.reputacion?.promedio_estrellas == null ? "Sin promedio aún" : estadisticasDirectorio.reputacion.promedio_estrellas.toFixed(2) + " / 5"}</span>
              <span className="text-muted-foreground">{estadisticasDirectorio.reputacion?.valoraciones_aprobadas ?? 0} aprobadas</span>
              <span className="text-muted-foreground">{estadisticasDirectorio.reputacion?.valoraciones_pendientes ?? 0} pendientes de revisión</span>
            </div>
          </div>
        )}
        </details>
      </section>

      {mostrarSeguimientoIntegracion ? <AurumStoresMisSolicitudes participanteId={participanteCatalogoId ?? ""} /> : null}

      <section className="mt-2 overflow-hidden rounded-2xl border border-gold/15 bg-card shadow-card">
        <div className="border-b border-border p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-[.18em] text-gold">Portafolio</p>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">Modelos de joyería</h2>
                <span className="text-xs text-muted-foreground">{productos.length} {productos.length === 1 ? "modelo" : "modelos"}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">Busca, abre y edita tus diseños.</p>
            </div>
            <div className="flex items-center gap-1 self-end rounded-xl border border-border bg-background p-1 sm:self-auto">
              <button type="button" onClick={() => setVista("grid")} className={vista === "grid" ? "rounded-lg bg-gold/10 p-2 text-gold" : "rounded-lg p-2 text-muted-foreground hover:bg-muted"} aria-label="Vista de tarjetas"><Grid2X2 className="size-4" /></button>
              <button type="button" onClick={() => setVista("lista")} className={vista === "lista" ? "rounded-lg bg-gold/10 p-2 text-gold" : "rounded-lg p-2 text-muted-foreground hover:bg-muted"} aria-label="Vista de lista"><LayoutList className="size-4" /></button>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por nombre, código o colección…" aria-label="Buscar modelos" className="h-11 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-sm outline-none transition focus:border-gold/50 focus:ring-2 focus:ring-gold/10" />
            </div>
            <details className="group relative shrink-0">
              <summary className="flex h-11 cursor-pointer list-none items-center gap-2 rounded-xl border border-border bg-background px-3 text-xs font-semibold hover:border-gold/40 [&::-webkit-details-marker]:hidden">
                <Settings className="size-4 text-muted-foreground" /><span className="hidden sm:inline">Filtrar</span><ChevronDown className="size-3.5 text-muted-foreground transition-transform group-open:rotate-180" />
              </summary>
              <div className="absolute right-0 top-full z-30 mt-2 min-w-52 rounded-xl border border-border bg-card p-3 shadow-xl">
                <label className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Categoría</label>
                <select value={categoria} onChange={(e) => setCategoria(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm">
                  {categorias.map((c) => <option key={c}>{c}</option>)}
                </select>
                {categoria !== "Todos" ? <button type="button" onClick={() => setCategoria("Todos")} className="mt-2 text-xs font-semibold text-gold">Limpiar filtro</button> : null}
              </div>
            </details>
          </div>
        </div>

        {productos.length ? (
          <div className={vista === "grid" ? "grid items-stretch gap-px bg-border sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" : "divide-y divide-border"}>
          {productos.map((p) => (
            <article key={p.id} className={vista === "grid" ? "group flex h-full min-w-0 flex-col bg-card" : "flex min-w-0 gap-4 bg-card p-4"}>
              <div className={vista === "grid" ? "relative aspect-square shrink-0 overflow-hidden bg-surface-muted" : "relative size-28 shrink-0 overflow-hidden rounded-xl bg-surface-muted"}>
                {p.imagen ? (
                  <img
                    src={p.imagen}
                    alt={p.nombre}
                    loading="lazy"
                    decoding="async"
                    className={vista === "grid" ? "size-full object-contain p-3 transition-transform duration-500 group-hover:scale-[1.03]" : "size-full object-contain p-1"}
                  />
                ) : (
                  <div className="grid size-full place-items-center"><ImageIcon className="size-10 text-muted-foreground" /></div>
                )}
                <span className={`absolute left-3 top-3 rounded-full border px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider shadow-sm ${p.estado === "Publicado" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>{p.estado}</span>
                {vista === "grid" ? <div className="absolute right-3 top-3"><button type="button" onClick={() => setMenuProductoAbierto(menuProductoAbierto === p.id ? null : p.id)} aria-label="Más acciones" aria-expanded={menuProductoAbierto === p.id} title="Más acciones" className="grid size-9 place-items-center rounded-full border border-border/60 bg-background/90 shadow-sm backdrop-blur transition hover:bg-background"><MoreHorizontal className="size-4" /></button></div> : null}
              </div>
              <div className={vista === "grid" ? "flex min-w-0 flex-1 flex-col p-5" : "flex min-w-0 flex-1 flex-col justify-center gap-3 sm:flex-row sm:items-center sm:justify-between"}>
                <div className={vista === "grid" ? "min-w-0" : "min-w-0 flex-1"}>
                  <p className="truncate text-[9px] font-bold uppercase tracking-[.16em] text-gold" title={`${p.codigo} · ${p.coleccion}`}>{p.codigo} · {p.coleccion}</p>
                  {vista === "grid" ? (
                    <button type="button" onClick={() => abrirEdicion(p)} className="mt-2 block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50">
                      <h3 className="line-clamp-2 min-h-[3.5rem] text-base font-semibold leading-6 transition-colors group-hover:text-gold">{p.nombre}</h3>
                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground transition-colors group-hover:text-gold">Editar modelo <span aria-hidden="true">→</span></span>
                    </button>
                  ) : <h3 className="mt-1 line-clamp-2 text-lg font-semibold">{p.nombre}</h3>}
                  <p className={vista === "grid" ? "mt-2 text-xs font-medium text-muted-foreground" : "mt-3 text-sm font-semibold"}>{p.precioDesde ?? "Precio a consultar"}</p>
                  {vista === "grid" && menuProductoAbierto === p.id ? <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-3">
                    {p.estado === "Publicado" && catalogoConfig?.slug ? <a href={`/${catalogoConfig.slug}/${p.slug}`} target="_blank" rel="noreferrer" onClick={() => setMenuProductoAbierto(null)} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border px-3 py-2.5 text-xs font-semibold hover:bg-surface-muted"><ExternalLink className="size-3.5" /> Público</a> : null}
                    {puedeGestionar ? <button type="button" onClick={() => { setMenuProductoAbierto(null); void cambiarFlag(p.id, "publicado", p.estado !== "Publicado"); }} disabled={Boolean(guardandoAccion)} className="rounded-lg bg-surface-muted px-3 py-2.5 text-xs font-semibold disabled:opacity-50">{p.estado === "Publicado" ? "Retirar" : "Publicar"}</button> : null}
                    
                    
                    {puedeGestionar ? <button type="button" onClick={() => { setMenuProductoAbierto(null); void eliminarProducto(p); }} disabled={Boolean(guardandoAccion)} className="col-span-2 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2.5 text-xs font-semibold text-destructive disabled:opacity-50">{guardandoAccion === "eliminar:" + p.id ? "Eliminando…" : "Eliminar"}</button> : null}
                  </div> : null}
                </div>
                <div className={vista === "grid" ? "hidden" : "grid grid-cols-2 gap-2 sm:w-[min(100%,22rem)] sm:shrink-0"}>
                  {p.estado === "Publicado" && catalogoConfig?.slug ? <a href={`/${catalogoConfig.slug}/${p.slug}`} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-lg border border-border px-2.5 py-2.5 text-center text-xs font-semibold transition-colors hover:border-gold/40 hover:bg-gold/5"><ExternalLink className="size-3.5 shrink-0" /> Público</a> : null}
                  {puedeGestionar ? <><button type="button" onClick={() => void cambiarFlag(p.id, "publicado", p.estado !== "Publicado")} disabled={guardandoAccion === "publicado:" + p.id || Boolean(guardandoAccion)} className="inline-flex min-w-0 items-center justify-center rounded-lg bg-surface-muted px-2.5 py-2.5 text-xs font-semibold transition-colors hover:bg-gold/10 disabled:opacity-50">{p.estado === "Publicado" ? "Retirar" : "Publicar"}</button></> : null}
                  <button type="button" onClick={() => abrirEdicion(p)} className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-lg bg-surface-muted px-2.5 py-2.5 text-xs font-semibold transition-colors hover:bg-gold/10"><Pencil className="size-3.5 shrink-0" /> Editar</button>
                  
                  {puedeGestionar ? <button type="button" onClick={() => setProductoPendienteEliminar(p)} disabled={guardandoAccion === "eliminar:" + p.id || Boolean(guardandoAccion)} className="col-span-2 inline-flex min-w-0 items-center justify-center gap-1.5 rounded-lg border border-destructive/20 bg-destructive/5 px-2.5 py-2.5 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50">{guardandoAccion === "eliminar:" + p.id ? "Eliminando…" : "Eliminar"}</button> : null}
                </div>
              </div>
            </article>
          ))}
          </div>
        ) : (
          <div className="rounded-2xl bg-card p-10 text-center">
            <p className="font-semibold">No hay modelos para mostrar.</p>
            <p className="mt-1 text-sm text-muted-foreground">Crea el primer modelo desde este catálogo para que pueda publicarse.</p>
          </div>
        )}
      </section>

      {imagenAEncuadrar ? <CatalogoImagenEditor file={imagenAEncuadrar.file} onCancel={() => { if (!encuadreGuardando) setImagenAEncuadrar(null); }} onConfirm={(file) => void guardarEncuadreExistente(file)} /> : null}
      <CatalogoModeloDialog open={editorAbierto} producto={modeloEditando} participanteId={participanteCatalogoId ?? ""} categorias={categoriasDisponibles} initialImageUrl={imagenDesdeMiNube?.imagen_principal_url ?? null} initialName={imagenDesdeMiNube?.nombre ?? null} initialProject={proyectoDesdeMiNube ?? null} initialPdf={pdfDesdeMiNube ?? null} onClose={() => { sessionStorage.removeItem("mi-nube-catalogo-pendiente"); setEditorAbierto(false); setImagenDesdeMiNube(null); setProyectoDesdeMiNube(null); setPdfDesdeMiNube(null); }} onSaved={() => { sessionStorage.removeItem("mi-nube-catalogo-pendiente"); setImagenDesdeMiNube(null); setProyectoDesdeMiNube(null); setPdfDesdeMiNube(null); if (participanteCatalogoId) void queryClient.invalidateQueries({ queryKey: ["catalogo-productos", participanteCatalogoId!] }); }} />
      <AurumStoresSolicitudIntegracionDialog open={solicitudIntegracionAbierta} participanteId={participanteCatalogoId ?? ""} onClose={() => setSolicitudIntegracionAbierta(false)} />
      <CatalogoConfiguracionDialog open={configAbierta} participanteId={participanteCatalogoId ?? ""} initial={catalogoConfig} onClose={() => setConfigAbierta(false)} onSaved={() => { if (participanteCatalogoId) void queryClient.invalidateQueries({ queryKey: ["catalogo-config-publico", participanteCatalogoId!] }); }} />
      <CatalogoCategoriasDialog open={categoriasAbierta && puedeGestionar} participanteId={participanteFadilab?.id ?? participanteCatalogoId ?? ""} canManageCategories={puedeGestionarCategoriasMaestras} onClose={() => setCategoriasAbierta(false)} onChanged={() => { if (participanteFadilab?.id) void queryClient.invalidateQueries({ queryKey: ["catalogo-categorias", participanteFadilab.id] }); }} />
      <CatalogoColeccionesDialog open={coleccionesAbierta} participanteId={participanteCatalogoId ?? ""} productos={productoRows.map((p) => ({ id: p.id, nombre: p.nombre, codigo: p.codigo }))} onClose={() => setColeccionesAbierta(false)} onChanged={() => { if (participanteCatalogoId) { void queryClient.invalidateQueries({ queryKey: ["catalogo-producto-colecciones", participanteCatalogoId!] }); void queryClient.invalidateQueries({ queryKey: ["catalogo-productos", participanteCatalogoId!] }); } }} />
      <CatalogoQrCardDialog open={qrCardAbierta} onOpenChange={setQrCardAbierta} publicUrl={catalogoConfig?.dominio_propio ? `https://${catalogoConfig.dominio_propio}` : catalogoConfig?.slug ? `${window.location.origin}/${catalogoConfig.slug}` : ""} businessName={catalogoConfig?.nombre_publico || sesion?.participante?.nombre || "Nuestra joyería"} logoUrl={catalogoConfig?.logo_url ?? null} />

      <Panel titulo="Arquitectura del catálogo" className="mt-6">
        <div className="grid gap-3 md:grid-cols-3">
          <Arch label="Contenido maestro" text="Modelo, código, categoría, colección, galería, video y enlace a AURUM Render." />
          <Arch label="Interno" text="Ficha técnica, materiales, procesos, costos y notas de producción permanecen en el ERP." />
          <Arch label="Externo" text="Solo información comercial publicada, con CTA a cotización, WhatsApp y enlace compartible." />
        </div>
      </Panel>
      {productoPendienteEliminar && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="catalogo-eliminar-title">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-2xl">
            <h3 id="catalogo-eliminar-title" className="text-base font-semibold">Eliminar modelo</h3>
            <p className="mt-2 text-sm text-muted-foreground">¿Eliminar “{productoPendienteEliminar.nombre}”? Se eliminará el registro del catálogo y no se puede deshacer.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setProductoPendienteEliminar(null)} className="rounded-xl border border-border px-4 py-2 text-sm font-semibold">Cancelar</button>
              <button type="button" onClick={() => { const p = productoPendienteEliminar; setProductoPendienteEliminar(null); void eliminarProducto(p); }} className="rounded-xl bg-destructive px-4 py-2 text-sm font-semibold text-white">Eliminar</button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function luminanciaRelativaHex(hex: string): number {
  const limpio = hex.replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(limpio)) return 0;
  const canales = [0, 2, 4].map((indice) => {
    const valor = parseInt(limpio.slice(indice, indice + 2), 16) / 255;
    return valor <= 0.04045 ? valor / 12.92 : ((valor + 0.055) / 1.055) ** 2.4;
  });
  return (canales[0] ?? 0) * 0.2126 + (canales[1] ?? 0) * 0.7152 + (canales[2] ?? 0) * 0.0722;
}

function contrasteHex(fondo: string, texto: string): number {
  const a = luminanciaRelativaHex(fondo);
  const b = luminanciaRelativaHex(texto);
  const mayor = Math.max(a, b);
  const menor = Math.min(a, b);
  return (mayor + 0.05) / (menor + 0.05);
}

function formatoContraste(ratio: number): string {
  return ratio.toFixed(2) + ":1";
}

function CatalogoConfiguracionDialog({ open, participanteId, initial, onClose, onSaved }: CatalogoConfiguracionDialogProps) {
  const [nombre, setNombre] = useState("");
  const [slug, setSlug] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [telefonoContacto, setTelefonoContacto] = useState("");
  const [emailContacto, setEmailContacto] = useState("");
  const [direccionContacto, setDireccionContacto] = useState("");
  const [mapaGoogleUrl, setMapaGoogleUrl] = useState("");
  const [redesSociales, setRedesSociales] = useState({ instagram: "", tiktok: "", youtube: "", facebook: "", pinterest: "" });
  const [descripcion, setDescripcion] = useState("");
  const [historiaTitulo, setHistoriaTitulo] = useState("");
  const [historiaContenido, setHistoriaContenido] = useState("");
  const [historiaImagenUrl, setHistoriaImagenUrl] = useState("");
  const [subiendoHistoriaImagen, setSubiendoHistoriaImagen] = useState(false);
  const [frasePortada, setFrasePortada] = useState("");
  const [textoSuperiorPortada, setTextoSuperiorPortada] = useState("");
  const [campanasBarra, setCampanasBarra] = useState<CampanaBarra[]>([]);
  const [duracionCampanaGlobal, setDuracionCampanaGlobal] = useState(12);
  const [pausaIngresoTextoGlobal, setPausaIngresoTextoGlobal] = useState(2);
  const [nieveNavidad, setNieveNavidad] = useState(false);
  const [plantillaId, setPlantillaId] = useState<CatalogoPlantillaId>(CATALOGO_PLANTILLA_PREDETERMINADA);
  const [colorFondo, setColorFondo] = useState("#F3F5F7");
  const [colorFondoProductos, setColorFondoProductos] = useState("#FFFFFF");
  const [colorTitulos, setColorTitulos] = useState("#19364D");
  const [colorCategorias, setColorCategorias] = useState("#668A9C");
  const [colorColecciones, setColorColecciones] = useState("#668A9C");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [subiendoLogo, setSubiendoLogo] = useState(false);
  const [imagenesPortada, setImagenesPortada] = useState<string[]>([]);
  const [archivosPortadaPendientes, setArchivosPortadaPendientes] = useState<File[]>([]);
  const [indicePortadaArrastrada, setIndicePortadaArrastrada] = useState<number | null>(null);
  const [indicePortadaDestino, setIndicePortadaDestino] = useState<number | null>(null);
  const [intervaloPortada, setIntervaloPortada] = useState(5);
  const [enlacesCarrusel, setEnlacesCarrusel] = useState<EnlaceCarrusel[]>([]);
  const [subiendoCarrusel, setSubiendoCarrusel] = useState(false);
  const [progresoCarrusel, setProgresoCarrusel] = useState("");
  const [progresoCarruselPorcentaje, setProgresoCarruselPorcentaje] = useState(0);
  const [urlNuevaImagenCarrusel, setUrlNuevaImagenCarrusel] = useState("");
  const [subiendoImagenes, setSubiendoImagenes] = useState(false);
  const [visible, setVisible] = useState(false);
  const [permiteCitaPresencial, setPermiteCitaPresencial] = useState(true);
  const [permiteCitaVirtual, setPermiteCitaVirtual] = useState(true);
  const [auriComercialActivo, setAuriComercialActivo] = useState(false);
  const [auriBienvenida, setAuriBienvenida] = useState("");
  const [auriRespuestasFaq, setAuriRespuestasFaq] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const formularioRef = useRef<HTMLFormElement | null>(null);
  const scrollFormularioAntesDeArchivoRef = useRef<number | null>(null);

  function capturarScrollFormulario() {
    scrollFormularioAntesDeArchivoRef.current = formularioRef.current?.scrollTop ?? 0;
  }

  // Restaurar el punto exacto del formulario después de seleccionar/subir archivos.
  useEffect(() => {
    if (subiendoImagenes || subiendoCarrusel || subiendoLogo || subiendoHistoriaImagen) return;
    const scrollGuardado = scrollFormularioAntesDeArchivoRef.current;
    if (scrollGuardado === null) return;
    const frame = window.requestAnimationFrame(() => {
      if (formularioRef.current) formularioRef.current.scrollTop = scrollGuardado;
      scrollFormularioAntesDeArchivoRef.current = null;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [subiendoImagenes, subiendoCarrusel, subiendoLogo, subiendoHistoriaImagen, imagenesPortada, enlacesCarrusel, logoUrl, historiaImagenUrl, error]);

  // Algunos navegadores desplazan el formulario al abrir el selector nativo.
  // Recuperar la posición al volver al navegador, incluso si el usuario cancela.
  useEffect(() => {
    if (!open) return;
    const restaurarScroll = () => {
      const scrollGuardado = scrollFormularioAntesDeArchivoRef.current;
      if (scrollGuardado === null) return;
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          if (formularioRef.current) formularioRef.current.scrollTop = scrollGuardado;
          scrollFormularioAntesDeArchivoRef.current = null;
        });
      });
    };
    window.addEventListener("focus", restaurarScroll);
    document.addEventListener("visibilitychange", restaurarScroll);
    return () => {
      window.removeEventListener("focus", restaurarScroll);
      document.removeEventListener("visibilitychange", restaurarScroll);
    };
  }, [open]);

  // Mantener la página de fondo inmóvil durante toda la sesión del diálogo.
  useEffect(() => {
    if (!open) return;
    const overflowAnterior = document.body.style.overflow;
    const htmlOverflowAnterior = document.documentElement.style.overflow;
    const anchoBarra = window.innerWidth - document.documentElement.clientWidth;
    const paddingDerechoAnterior = document.body.style.paddingRight;
    const scrollXAnterior = window.scrollX;
    const scrollYAnterior = window.scrollY;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    if (anchoBarra > 0) document.body.style.paddingRight = `${anchoBarra}px`;
    return () => {
      document.body.style.overflow = overflowAnterior;
      document.documentElement.style.overflow = htmlOverflowAnterior;
      document.body.style.paddingRight = paddingDerechoAnterior;
      window.scrollTo({ left: scrollXAnterior, top: scrollYAnterior, behavior: "auto" });
    };
  }, [open]);

  // Escape cierra el diálogo solo cuando no hay una operación en curso.
  useEffect(() => {
    if (!open) return;
    const manejarTeclado = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !guardando && !subiendoImagenes && !subiendoCarrusel && !subiendoLogo && !subiendoHistoriaImagen) onClose();
    };
    window.addEventListener("keydown", manejarTeclado);
    return () => window.removeEventListener("keydown", manejarTeclado);
  }, [open, guardando, subiendoImagenes, subiendoCarrusel, subiendoLogo, subiendoHistoriaImagen, onClose]);

  useEffect(() => {
    if (!open) return;
    setNombre(initial?.nombre_publico ?? "");
    setSlug(initial?.slug ?? "");
    setVisible(Boolean(initial?.visible));
    setError(null);
    void Promise.all([
      (supabase as any).from("catalogo_configuracion").select("whatsapp, telefono_contacto, email_contacto, direccion_contacto, mapa_google_url, descripcion, historia_titulo, historia_contenido, historia_imagen_url, logo_url, frase_portada, texto_superior_portada, campana_barra, nieve_navidad, imagenes_portada, intervalo_portada_segundos, redes_sociales, enlaces_carrusel, plantilla_id, color_fondo, color_fondo_productos, color_titulos, color_categorias, color_colecciones, permite_cita_presencial, permite_cita_virtual, auri_comercial_activo, auri_bienvenida, auri_respuestas_faq").eq("participante_id", participanteId).maybeSingle(),
      supabase.from("identidades_comerciales").select("logo_url, activa").eq("participante_id", participanteId).not("logo_url", "is", null).order("activa", { ascending: false }).limit(1).maybeSingle(),
    ]).then(([configResult, identidadResult]) => {
      if (configResult.error) {
        setError("No se pudo cargar la configuración del catálogo: " + configResult.error.message);
        return;
      }
      setWhatsapp(configResult.data?.whatsapp ?? "");
      setTelefonoContacto(configResult.data?.telefono_contacto ?? "");
      setEmailContacto(configResult.data?.email_contacto ?? "");
      setDireccionContacto(configResult.data?.direccion_contacto ?? "");
      setMapaGoogleUrl(configResult.data?.mapa_google_url ?? "");
      setPermiteCitaPresencial(configResult.data?.permite_cita_presencial !== false);
      setPermiteCitaVirtual(configResult.data?.permite_cita_virtual !== false);
      setAuriComercialActivo(configResult.data?.auri_comercial_activo === true);
      setAuriBienvenida(configResult.data?.auri_bienvenida ?? "¡Hola! Soy AURI, la asistente virtual de esta joyería. Puedo ayudarte a conocer nuestras joyas, precios y disponibilidad.");
      setAuriRespuestasFaq(Array.isArray(configResult.data?.auri_respuestas_faq) ? configResult.data.auri_respuestas_faq.map((item: { pregunta?: string; respuesta?: string }) => `${item.pregunta ?? ""} | ${item.respuesta ?? ""}`).join("\n") : "");
      const redesValue = configResult.data?.redes_sociales;
      const redes = redesValue && typeof redesValue === "object" && !Array.isArray(redesValue) ? redesValue as Record<string, string | null | undefined> : {};
      setRedesSociales({ instagram: redes["instagram"] ?? "", tiktok: redes["tiktok"] ?? "", youtube: redes["youtube"] ?? "", facebook: redes["facebook"] ?? "", pinterest: redes["pinterest"] ?? "" });
      setDescripcion(configResult.data?.descripcion ?? "");
      setHistoriaTitulo(configResult.data?.historia_titulo ?? "");
      setHistoriaContenido(configResult.data?.historia_contenido ?? "");
      setHistoriaImagenUrl(configResult.data?.historia_imagen_url ?? "");
      setFrasePortada(configResult.data?.frase_portada ?? "");
      setTextoSuperiorPortada(configResult.data?.texto_superior_portada ?? "");
      setNieveNavidad(configResult.data?.nieve_navidad === true);
      setPlantillaId((configResult.data as { plantilla_id?: CatalogoPlantillaId | null } | null)?.plantilla_id ?? CATALOGO_PLANTILLA_PREDETERMINADA);
      setColorFondo(/^#[0-9a-fA-F]{6}$/.test(configResult.data?.color_fondo ?? "") ? configResult.data!.color_fondo! : "#F3F5F7");
      setColorFondoProductos(/^#[0-9a-fA-F]{6}$/.test(configResult.data?.color_fondo_productos ?? "") ? configResult.data!.color_fondo_productos! : "#FFFFFF");
      setColorTitulos(/^#[0-9a-fA-F]{6}$/.test(configResult.data?.color_titulos ?? "") ? configResult.data!.color_titulos! : "#19364D");
      const acentoGuardado = /^#[0-9a-fA-F]{6}$/.test(configResult.data?.color_categorias ?? "") ? configResult.data!.color_categorias! : "#668A9C";
      setColorCategorias(acentoGuardado);
      setColorColecciones(/^#[0-9a-fA-F]{6}$/.test(configResult.data?.color_colecciones ?? "") ? configResult.data!.color_colecciones! : acentoGuardado);
      const campanasGuardadas = normalizarCampanaBarra(configResult.data?.campana_barra);
      const duracionCompartida = campanasGuardadas[0]?.duracionCampana ?? 12;
      const pausaCompartida = Math.min(duracionCompartida - 1, campanasGuardadas[0]?.pausaIngresoTexto ?? 2);
      setDuracionCampanaGlobal(duracionCompartida);
      setPausaIngresoTextoGlobal(pausaCompartida);
      setCampanasBarra((campanasGuardadas.length ? campanasGuardadas : [{ ...CAMPANA_BARRA_INICIAL }]).map(item => ({ ...item, duracionCampana: duracionCompartida, pausaIngresoTexto: pausaCompartida })));
      // The showroom may use its own logo, independent from the workshop identity.
      setLogoUrl(configResult.data?.logo_url ?? identidadResult.data?.logo_url ?? null);
      setImagenesPortada(Array.isArray(configResult.data?.imagenes_portada) ? configResult.data.imagenes_portada.filter((url: unknown) => typeof url === "string").slice(0, 10) : []);
      setIntervaloPortada(Math.min(30, Math.max(2, Number(configResult.data?.intervalo_portada_segundos ?? 5))));
      setEnlacesCarrusel(Array.isArray(configResult.data?.enlaces_carrusel) ? configResult.data.enlaces_carrusel.map((slide: unknown) => normalizarEnlaceCarrusel(slide)).filter((slide: EnlaceCarrusel | null): slide is EnlaceCarrusel => slide !== null).slice(0, 10) : []);
    });
  }, [open, initial, participanteId]);

  if (!open) return null;

  function subirImagenesPortada(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []) as File[];
    input.value = "";
    input.blur();
    if (!files.length) return;
    if (imagenesPortada.length + files.length > 10) {
      setError("Puedes tener como máximo 10 imágenes de portada. Quita alguna antes de subir más.");
      return;
    }
    const archivoInvalido = files.find(file => !file.type.startsWith("image/") || file.type === "image/svg+xml" || file.type === "image/gif" || file.size > 8 * 1024 * 1024);
    if (archivoInvalido) {
      setError("Utiliza fotografías JPG, PNG, WebP o AVIF de hasta 8 MB cada una.");
      return;
    }
    setError(null);
    setArchivosPortadaPendientes(files);
  }

  async function confirmarImagenPortada(file: File) {
    setSubiendoImagenes(true);
    setError(null);
    try {
      const destino = participanteId + "/portadas/" + crypto.randomUUID() + ".webp";
      const { error: uploadError } = await supabase.storage.from("catalogo-joyas").upload(destino, file, { upsert: false, contentType: "image/webp" });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("catalogo-joyas").getPublicUrl(destino);
      if (!data?.publicUrl) throw new Error("No se pudo obtener la URL pública de la imagen.");
      setImagenesPortada(actual => [...actual, data.publicUrl].slice(0, 10));
      setArchivosPortadaPendientes(actual => actual.slice(1));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo subir la imagen de portada.");
      setArchivosPortadaPendientes([]);
    } finally {
      setSubiendoImagenes(false);
    }
  }

  async function subirImagenHistoria(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0] ?? null;
    input.value = "";
    input.blur();
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 12 * 1024 * 1024) {
      setError("Selecciona una imagen PNG, JPG, WebP, AVIF o SVG de hasta 12 MB.");
      return;
    }
    setSubiendoHistoriaImagen(true);
    setError(null);
    try {
      const webp = await convertirImagenHistoriaWebp(file);
      const destino = participanteId + "/historias/" + crypto.randomUUID() + ".webp";
      const { error: uploadError } = await supabase.storage.from("catalogo-joyas").upload(destino, webp, {
        upsert: false,
        contentType: "image/webp",
        cacheControl: "31536000",
      });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("catalogo-joyas").getPublicUrl(destino);
      if (!data?.publicUrl) throw new Error("No se pudo obtener la URL pública del sello.");
      setHistoriaImagenUrl(data.publicUrl);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "No se pudo convertir y subir el sello de la historia.");
    } finally {
      setSubiendoHistoriaImagen(false);
    }
  }

  function moverImagenPortada(origen: number, destino: number) {
    if (origen === destino || origen < 0 || destino < 0 || origen >= imagenesPortada.length || destino >= imagenesPortada.length) return;
    setImagenesPortada(actual => {
      const siguiente = [...actual];
      const [imagen] = siguiente.splice(origen, 1);
      if (!imagen) return actual;
      siguiente.splice(destino, 0, imagen);
      return siguiente;
    });
  }

  function agregarImagenPorUrl() {
    const url = urlNuevaImagenCarrusel.trim();
    if (!/^https?:\/\//i.test(url)) { setError("Introduce una URL HTTP o HTTPS válida para la imagen o el video."); return; }
    if (enlacesCarrusel.length >= 10) { setError("El carrusel admite como máximo 10 imágenes."); return; }
    setEnlacesCarrusel(actual => [...actual, { imagen_url: url, url_imagen_externa: "", enlace_url: "", texto: "", nueva_pestana: true, tipo_media: /\.(mp4|webm|ogg|mov)(\?|#|$)/i.test(url) ? "video" : "imagen" }]);
    setUrlNuevaImagenCarrusel("");
    setError(null);
  }

  async function subirImagenesCarrusel(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []) as File[];
    input.value = "";
    input.blur();
    if (!files.length) return;
    if (enlacesCarrusel.length + files.length > 10) { setError("El carrusel admite como máximo 10 elementos entre imágenes y videos."); return; }
    const archivoExcedido = files.find(file => {
      const esVideo = file.type.startsWith("video/");
      const esImagen = file.type.startsWith("image/");
      const limiteBytes = (esVideo ? 80 : 15) * 1024 * 1024;
      return (!esVideo && !esImagen) || file.size > limiteBytes;
    });
    if (archivoExcedido) {
      const esVideo = archivoExcedido.type.startsWith("video/");
      if (!esVideo && !archivoExcedido.type.startsWith("image/")) {
        setError(`“${archivoExcedido.name}” no es un formato compatible. Selecciona una imagen o un video admitido.`);
      } else {
        const limite = esVideo ? 50 : 15;
        setError(`“${archivoExcedido.name}” pesa ${formatBytesUpload(archivoExcedido.size)} y supera el máximo de ${limite} MB para ${esVideo ? "videos" : "imágenes"}. No se inició ninguna subida.`);
      }
      return;
    }
    const totalBytes = files.reduce((total, file) => total + file.size, 0);
    let bytesCompletados = 0;
    setSubiendoCarrusel(true);
    setProgresoCarruselPorcentaje(0);
    setProgresoCarrusel(`Preparando ${files.length} archivo${files.length === 1 ? "" : "s"}…`);
    setError(null);
    try {
      const nuevas: { imagen_url: string; url_imagen_externa: string; enlace_url: string; texto: string; nueva_pestana: boolean; tipo_media: "imagen" | "video" }[] = [];
      for (const [indice, file] of files.entries()) {
        setProgresoCarrusel(`Subiendo ${indice + 1} de ${files.length}: ${file.name} · 0%`);
        const esVideo = file.type.startsWith("video/");
        if (!file.type.startsWith("image/") && !esVideo) throw new Error("Selecciona imágenes o videos compatibles.");
        const limiteBytes = (esVideo ? 80 : 15) * 1024 * 1024;
        if (file.size > limiteBytes) throw new Error(esVideo ? "Cada video debe pesar como máximo 80 MB." : "Cada imagen debe pesar como máximo 15 MB.");
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        const accessToken = sessionData.session?.access_token;
        if (!accessToken) throw new Error("Tu sesión ha caducado. Inicia sesión de nuevo para subir archivos.");
        const supabaseUrl = (import.meta.env as { VITE_SUPABASE_URL?: string }).VITE_SUPABASE_URL;
        const publishableKey = (import.meta.env as { VITE_SUPABASE_PUBLISHABLE_KEY?: string }).VITE_SUPABASE_PUBLISHABLE_KEY;
        if (!supabaseUrl || !publishableKey) throw new Error("Falta la configuración de Supabase para subir el archivo.");
        const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || (esVideo ? "mp4" : "jpg");
        const destino = participanteId + "/carrusel-enlaces/" + crypto.randomUUID() + "." + extension;
        const endpoint = `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/catalogo-joyas/${destino.split("/").map(encodeURIComponent).join("/")}`;
        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open("POST", endpoint);
          xhr.setRequestHeader("Authorization", `Bearer ${accessToken}`);
          xhr.setRequestHeader("apikey", publishableKey);
          xhr.setRequestHeader("Content-Type", file.type || (esVideo ? "video/mp4" : "application/octet-stream"));
          xhr.setRequestHeader("x-upsert", "false");
          xhr.upload.onprogress = (progressEvent) => {
            if (!progressEvent.lengthComputable) return;
            const loaded = Math.min(progressEvent.loaded, file.size);
            const percentFile = file.size ? Math.round((loaded / file.size) * 100) : 100;
            const percentTotal = totalBytes ? Math.min(99, Math.round(((bytesCompletados + loaded) / totalBytes) * 100)) : 0;
            setProgresoCarruselPorcentaje(percentTotal);
            setProgresoCarrusel(`Subiendo ${indice + 1} de ${files.length}: ${file.name} · ${percentFile}% (${formatBytesUpload(loaded)} de ${formatBytesUpload(file.size)})`);
          };
          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) resolve();
            else {
              let message = `Supabase Storage respondió con el estado ${xhr.status}.`;
              try { const body = JSON.parse(xhr.responseText); if (typeof body?.message === "string") message = body.message; else if (typeof body?.error === "string") message = body.error; } catch { /* Mantener el mensaje HTTP si la respuesta no es JSON. */ }
              reject(new Error(message));
            }
          };
          xhr.onerror = () => reject(new Error("No se pudo conectar con Supabase Storage durante la subida."));
          xhr.onabort = () => reject(new Error("La subida se interrumpió antes de terminar."));
          xhr.send(file);
        });
        bytesCompletados += file.size;
        setProgresoCarruselPorcentaje(totalBytes ? Math.round((bytesCompletados / totalBytes) * 100) : 100);
        const { data } = supabase.storage.from("catalogo-joyas").getPublicUrl(destino);
        if (!data?.publicUrl) throw new Error("No se pudo obtener la URL pública del archivo.");
        nuevas.push({ imagen_url: data.publicUrl, url_imagen_externa: "", enlace_url: "", texto: "", nueva_pestana: true, tipo_media: esVideo ? "video" : "imagen" });
      }
      setEnlacesCarrusel(actual => [...actual, ...nuevas].slice(0, 10));
      setProgresoCarruselPorcentaje(100);
      setProgresoCarrusel(`${nuevas.length} archivo${nuevas.length === 1 ? "" : "s"} cargado${nuevas.length === 1 ? "" : "s"} correctamente.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudieron subir los archivos del carrusel.");
      setProgresoCarrusel("");
      setProgresoCarruselPorcentaje(0);
    } finally { setSubiendoCarrusel(false); }
  }
  async function subirLogoShowroom(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = (input.files?.[0] ?? null) as File | null;
    input.value = "";
    input.blur();
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Selecciona un archivo de imagen para el logo.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError("El logo debe pesar como máximo 8 MB.");
      return;
    }
    setSubiendoLogo(true);
    setError(null);
    try {
      const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
      const destino = participanteId + "/showroom-logo/" + crypto.randomUUID() + "." + extension;
      const { error: uploadError } = await supabase.storage.from("catalogo-joyas").upload(destino, file, { upsert: false, contentType: file.type });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("catalogo-joyas").getPublicUrl(destino);
      if (!data?.publicUrl) throw new Error("No se pudo obtener la URL pública del logo.");
      setLogoUrl(data.publicUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo subir el logo personalizado.");
    } finally {
      setSubiendoLogo(false);
    }
  }

  async function eliminarLogoShowroom() {
    if (!logoUrl) return;
    setGuardando(true);
    setError(null);
    try {
      const { error: catalogoError } = await supabase
        .from("catalogo_configuracion")
        .update({ logo_url: null })
        .eq("participante_id", participanteId);
      if (catalogoError) throw catalogoError;
      setLogoUrl(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo eliminar el logo.");
    } finally {
      setGuardando(false);
    }
  }

  async function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!participanteId || !nombre.trim()) return setError("El nombre público es obligatorio.");
    setGuardando(true); setError(null);
    try {
      const slugNormalizado = normalizarSlugCatalogo(slug || nombre);
      if (!slugNormalizado) throw new Error("El slug público no puede quedar vacío.");
      const { error } = await (supabase.from("catalogo_configuracion") as any).upsert({
        participante_id: participanteId,
        nombre_publico: nombre.trim(),
        slug: slugNormalizado,
        descripcion: descripcion.trim() || null,
        historia_titulo: historiaTitulo.trim() || null,
        historia_contenido: historiaContenido.trim() || null,
        historia_imagen_url: historiaImagenUrl.trim() || null,
        frase_portada: frasePortada.trim() || null,
        texto_superior_portada: "SHOWROOM " + nombre.trim(),
        campana_barra: campanasBarra.map(item => ({ ...item, duracionCampana: duracionCampanaGlobal, pausaIngresoTexto: pausaIngresoTextoGlobal })),
         nieve_navidad: nieveNavidad,
        plantilla_id: plantillaId,
        color_fondo: colorFondo,
        color_fondo_productos: colorFondoProductos,
        color_titulos: colorTitulos,
        color_categorias: colorCategorias,
        color_colecciones: colorColecciones,
        whatsapp: whatsapp.trim() || null,
        telefono_contacto: telefonoContacto.trim() || null,
        email_contacto: emailContacto.trim() || null,
        direccion_contacto: direccionContacto.trim() || null,
        mapa_google_url: mapaGoogleUrl.trim() || null,
        redes_sociales: Object.fromEntries(Object.entries(redesSociales).map(([key, value]) => [key, value.trim() || null])),
        logo_url: logoUrl,
        imagenes_portada: imagenesPortada,
        intervalo_portada_segundos: intervaloPortada,
        enlaces_carrusel: enlacesCarrusel.map(slide => ({ ...slide, enlace_url: slide.enlace_url.trim(), url_imagen_externa: slide.url_imagen_externa.trim(), texto: slide.texto.trim() })),
        visible,
        permite_cita_presencial: permiteCitaPresencial,
        permite_cita_virtual: permiteCitaVirtual,
        auri_comercial_activo: auriComercialActivo,
        auri_bienvenida: auriBienvenida.trim() || null,
        auri_respuestas_faq: auriRespuestasFaq.split("\n").map((line) => { const separator = line.indexOf("|"); return separator < 0 ? null : { pregunta: line.slice(0, separator).trim().slice(0, 160), respuesta: line.slice(separator + 1).trim().slice(0, 800) }; }).filter((item): item is { pregunta: string; respuesta: string } => Boolean(item?.pregunta && item.respuesta)).slice(0, 20)
      }, { onConflict: "participante_id" });
      if (error) throw error;
      onSaved();
      onClose();
    } catch (e) {
      const detalle = e && typeof e === "object" ? e as { message?: unknown; code?: unknown; details?: unknown; hint?: unknown } : null;
      const mensaje = typeof detalle?.message === "string" ? detalle.message : e instanceof Error ? e.message : "No se pudo guardar la configuración.";
      const codigo = typeof detalle?.code === "string" ? " Código: " + detalle.code + "." : "";
      const contexto = typeof detalle?.details === "string" && detalle.details ? " " + detalle.details : "";
      const sugerencia = typeof detalle?.hint === "string" && detalle.hint ? " " + detalle.hint : "";
      setError(mensaje + codigo + contexto + sugerencia);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="catalogo-configuracion-title" onMouseDown={event => { if (event.target === event.currentTarget && !guardando && !subiendoImagenes && !subiendoCarrusel && !subiendoLogo && !subiendoHistoriaImagen) onClose(); }} className="aurum-erp-theme text-foreground fixed inset-0 z-50 flex items-center justify-center overflow-hidden overscroll-none bg-ink/45 px-3 py-3 backdrop-blur-md sm:px-4 sm:py-5">
      <div className="mx-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-5xl flex-col overflow-hidden rounded-[28px] border border-gold/35 bg-background shadow-raised ring-1 ring-border/70 sm:max-h-[calc(100dvh-2.5rem)]">
        <div className="relative flex shrink-0 items-center justify-between overflow-hidden border-b border-border bg-gradient-to-r from-background via-card to-surface-muted px-5 py-5 sm:px-7 sm:py-6">
          <div className="pointer-events-none absolute -right-8 -top-14 size-36 rounded-full border border-gold/15" /><div className="pointer-events-none absolute -right-1 -top-8 size-24 rounded-full border border-gold/20" />
          <div className="relative"><p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.24em] text-gold-deep"><span className="h-px w-5 bg-gold" /> Catálogo público · Personalización</p><h2 id="catalogo-configuracion-title" className="mt-1.5 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">Configurar catálogo</h2><p className="mt-1 text-xs text-muted-foreground">Construye una experiencia de marca cuidada y lista para tus clientes.</p></div>
          <button type="button" onClick={onClose} aria-label="Cerrar configuración" className="relative rounded-full border border-border bg-card/80 p-2 text-muted-foreground transition hover:border-gold hover:bg-card"><X className="size-5" /></button>
        </div>
        <form ref={formularioRef} onSubmit={guardar} onPointerDownCapture={event => {
          const target = event.target as HTMLElement;
          if (target.closest('input[type="file"]') || target.closest("label")?.querySelector('input[type="file"]')) capturarScrollFormulario();
        }} className="min-h-0 flex-1 overflow-y-auto overscroll-none [scrollbar-gutter:stable] grid content-start gap-5 bg-background p-4 sm:grid-cols-2 sm:gap-6 sm:p-7">
          <details className="group rounded-2xl border border-border bg-gradient-to-br from-card to-surface-muted p-0 sm:col-span-2">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
              <span><span className="block text-sm font-semibold">Imágenes de portada</span><span className="mt-1 block text-xs font-normal text-muted-foreground">Sube hasta 10 fotografías. Se alternarán automáticamente en la portada pública.</span></span>
              <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-surface-muted text-gold-deep transition-all group-open:rotate-180 group-open:border-gold group-open:bg-accent" aria-hidden="true">⌄</span>
            </summary>
            <div className="grid gap-4 border-t border-border bg-gradient-to-br from-card to-surface-muted p-4 sm:p-5">
<div><p className="text-sm font-semibold">Imágenes de portada</p><p className="mt-1 text-xs font-normal text-muted-foreground">Sube hasta 10 fotografías. Se alternarán automáticamente en la portada pública.</p></div>
            <label onPointerDownCapture={capturarScrollFormulario} className="relative inline-flex w-fit cursor-pointer items-center gap-2 overflow-hidden rounded-xl border border-border px-3 py-2.5 text-xs font-semibold transition duration-200 hover:border-gold/60 hover:bg-card active:scale-[.98]">
              <ImageIcon className="size-4" /> {subiendoImagenes ? "Subiendo imágenes…" : "Añadir imágenes"}
              <input type="file" accept="image/*" multiple disabled={subiendoImagenes || archivosPortadaPendientes.length > 0 || imagenesPortada.length >= 10} onFocus={capturarScrollFormulario} onClick={capturarScrollFormulario} onChange={subirImagenesPortada} className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed" />
            </label>
            {imagenesPortada.length ? <>
              <p className="text-[11px] text-muted-foreground">Arrastra las fotografías para cambiar el orden. También puedes usar las flechas.</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {imagenesPortada.map((url: string, index: number) => <div
                  key={url}
                  draggable
                  onDragStart={event => { event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", String(index)); setIndicePortadaArrastrada(index); }}
                  onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = "move"; setIndicePortadaDestino(index); }}
                  onDragLeave={() => setIndicePortadaDestino(actual => actual === index ? null : actual)}
                  onDrop={event => { event.preventDefault(); const origen = Number(event.dataTransfer.getData("text/plain")); if (Number.isInteger(origen)) moverImagenPortada(origen, index); setIndicePortadaArrastrada(null); setIndicePortadaDestino(null); }}
                  onDragEnd={() => { setIndicePortadaArrastrada(null); setIndicePortadaDestino(null); }}
                  className={"group relative overflow-hidden rounded-xl border bg-card transition-all " + (indicePortadaDestino === index && indicePortadaArrastrada !== index ? "border-gold ring-2 ring-gold/30" : "border-border") + (indicePortadaArrastrada === index ? " scale-[.97] opacity-45" : "")}
                >
                  <img src={url} alt={"Imagen de portada " + (index + 1)} className="aspect-square w-full object-cover" />
                  <span className="absolute left-1 top-1 grid size-7 cursor-grab place-items-center rounded-full border border-white/70 bg-background/90 text-foreground shadow-sm active:cursor-grabbing" title="Arrastrar para cambiar de posición"><GripVertical className="size-4" /></span>
                  <button type="button" onClick={() => setImagenesPortada(actual => actual.filter((_, i) => i !== index))} className="absolute right-1 top-1 rounded-full border border-white/70 bg-background/90 p-1.5 text-foreground shadow-sm" aria-label={"Quitar imagen " + (index + 1)}><X className="size-3.5" /></button>
                  <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                    <span className="text-[10px] font-medium text-muted-foreground">Imagen {index + 1}</span>
                    <span className="flex items-center gap-1">
                      <button type="button" disabled={index === 0} onClick={() => moverImagenPortada(index, index - 1)} aria-label={"Mover imagen " + (index + 1) + " hacia arriba"} className="rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-30"><ArrowUp className="size-3.5" /></button>
                      <button type="button" disabled={index === imagenesPortada.length - 1} onClick={() => moverImagenPortada(index, index + 1)} aria-label={"Mover imagen " + (index + 1) + " hacia abajo"} className="rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-30"><ArrowDown className="size-3.5" /></button>
                    </span>
                  </div>
                </div>)}
              </div>
            </> : <p className="text-xs font-normal text-muted-foreground">Todavía no has añadido imágenes; se mostrará la joya destacada como hasta ahora.</p>}
            <label className="grid max-w-xs gap-1.5 text-xs font-semibold">Tiempo visible por imagen
              <select value={intervaloPortada} onChange={e => setIntervaloPortada(Number(e.target.value))} className="h-10 rounded-xl border border-input bg-card px-3.5 text-sm font-normal text-foreground outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15">
                {[2,3,4,5,6,8,10,12,15,20,30].map(seconds => <option key={seconds} value={seconds}>{seconds} segundos</option>)}
              </select>
            </label>
            </div>
          </details>
          <label className="grid gap-1.5 text-xs font-semibold sm:col-span-2">Nombre público<input required value={nombre} onChange={e => { const nuevoNombre = e.target.value; setNombre(nuevoNombre); if (!slug.trim() || slug === normalizarSlugCatalogo(nombre)) setSlug(normalizarSlugCatalogo(nuevoNombre)); }} className="h-11 rounded-xl border border-input bg-card px-3.5 text-sm font-normal text-foreground shadow-sm outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15" /></label>
          <label className="grid gap-1.5 text-xs font-semibold">URL pública<input value={slug} onChange={e => setSlug(normalizarSlugCatalogo(e.target.value))} placeholder="siberiana" className="h-11 rounded-xl border border-input bg-card px-3.5 text-sm font-normal text-foreground shadow-sm outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15" /></label>
          <label className="grid gap-1.5 text-xs font-semibold">WhatsApp<input value={whatsapp} onChange={e => setWhatsapp(e.target.value)} placeholder="51987654321" className="h-11 rounded-xl border border-input bg-card px-3.5 text-sm font-normal text-foreground shadow-sm outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15" /></label>
          <details className="grid gap-3 rounded-2xl border border-border bg-gradient-to-br from-card to-surface-muted p-0 sm:col-span-2">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
                <span><span className="block text-sm font-semibold">Nuestra historia</span><span className="mt-1 block text-xs font-normal text-muted-foreground">Este contenido pertenece únicamente a tu joyería y se muestra en la página pública “Nuestra historia”. Puedes dejarlo vacío mientras lo preparas.</span></span>
                <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-surface-muted text-gold-deep transition-all group-open:rotate-180 group-open:border-gold group-open:bg-accent" aria-hidden="true">⌄</span>
              </summary>
              <div className="grid gap-3 border-t border-border bg-gradient-to-br from-card to-surface-muted p-4 sm:p-5">
            <label className="grid gap-1.5 text-xs font-semibold">Título de la historia<input value={historiaTitulo} onChange={e => setHistoriaTitulo(e.target.value)} maxLength={100} placeholder="Nuestra historia" className="h-11 rounded-xl border border-input bg-card px-3.5 text-sm font-normal text-foreground shadow-sm outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15" /></label>
            <label className="grid gap-1.5 text-xs font-semibold">Historia de tu joyería<textarea value={historiaContenido} onChange={e => setHistoriaContenido(e.target.value)} rows={7} maxLength={10000} placeholder="Cuéntales a tus clientes cómo nació tu joyería, qué te inspira y qué hace especiales tus creaciones. Separa los párrafos con una línea en blanco." className="min-h-36 rounded-xl border border-input bg-card px-3.5 py-3 text-sm font-normal leading-6 text-foreground shadow-sm outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15" /></label>
            <div className="grid gap-2">
              <span className="text-xs font-semibold">Imagen o sello de la historia</span>
              <label onPointerDownCapture={capturarScrollFormulario} className={`relative inline-flex w-fit items-center gap-2 overflow-hidden rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${subiendoHistoriaImagen ? "cursor-wait border-gold bg-accent text-accent-foreground" : "cursor-pointer border-border bg-card hover:border-gold hover:bg-accent/40"}`}>
                <ImageIcon className="size-4" /> {subiendoHistoriaImagen ? "Convirtiendo y subiendo…" : historiaImagenUrl ? "Cambiar imagen o sello" : "Subir imagen o sello"}
                <input type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/svg+xml" disabled={subiendoHistoriaImagen} onFocus={capturarScrollFormulario} onClick={capturarScrollFormulario} onChange={subirImagenHistoria} className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-wait" aria-label="Subir imagen o sello para la historia" />
              </label>
              <p className="text-[11px] font-normal text-muted-foreground">Sube PNG, JPG, WebP, AVIF o SVG de hasta 12 MB. Se optimiza automáticamente a WebP, conservando la transparencia cuando existe.</p>
              {historiaImagenUrl ? <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-background p-3">
                <img src={historiaImagenUrl} alt="Vista previa del sello de la historia" className="h-24 w-24 rounded-lg border border-border bg-white object-contain" />
                <div className="min-w-0 flex-1"><p className="text-xs font-semibold">Imagen lista para guardar</p><p className="mt-1 break-all text-[10px] text-muted-foreground">Se publicará junto con la historia de esta joyería.</p></div>
                <button type="button" onClick={() => setHistoriaImagenUrl("")} disabled={subiendoHistoriaImagen} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-muted-foreground transition hover:border-destructive/40 hover:text-destructive">Quitar</button>
              </div> : <p className="text-[11px] font-normal text-muted-foreground">Todavía no has subido una imagen o sello.</p>}
            </div>
                        </div>
            </details>
          <details className="grid gap-3 rounded-2xl border border-border bg-gradient-to-br from-card to-surface-muted p-0 sm:col-span-2">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
                <span><span className="block text-sm font-semibold">Modalidades de atención</span><span className="mt-1 block text-xs font-normal text-muted-foreground">Elige qué tipos de cita podrá solicitar el cliente desde tu catálogo.</span></span>
                <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-surface-muted text-gold-deep transition-all group-open:rotate-180 group-open:border-gold group-open:bg-accent" aria-hidden="true">⌄</span>
              </summary>
              <div className="grid gap-3 border-t border-border bg-gradient-to-br from-card to-surface-muted p-4 sm:p-5">
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-3 text-sm"><span><span className="block font-semibold">Atención presencial</span><span className="text-xs text-muted-foreground">Visitas en tu joyería o taller.</span></span><input type="checkbox" checked={permiteCitaPresencial} onChange={e => setPermiteCitaPresencial(e.target.checked)} className="size-5 accent-gold" /></label>
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-3 text-sm"><span><span className="block font-semibold">Asesoría virtual</span><span className="text-xs text-muted-foreground">Atención por videollamada.</span></span><input type="checkbox" checked={permiteCitaVirtual} onChange={e => setPermiteCitaVirtual(e.target.checked)} className="size-5 accent-gold" /></label>
            {!permiteCitaPresencial && !permiteCitaVirtual ? <p className="text-xs text-muted-foreground">Las reservas de citas quedarán desactivadas en el catálogo público.</p> : null}
                        </div>
            </details>
          <details className="grid gap-3 rounded-2xl border border-[#00a99d]/25 bg-gradient-to-br from-card to-surface-muted p-0 sm:col-span-2">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
                <span><span className="block text-sm font-semibold">AURI · Asistente comercial</span><span className="mt-1 block text-xs font-normal text-muted-foreground">Configura el asistente comercial de esta joyería. AURI consultará únicamente los productos publicados y respetará la visibilidad de sus precios.</span></span>
                <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-surface-muted text-gold-deep transition-all group-open:rotate-180 group-open:border-gold group-open:bg-accent" aria-hidden="true">⌄</span>
              </summary>
              <div className="grid gap-3 border-t border-border bg-gradient-to-br from-card to-surface-muted p-4 sm:p-5">
            <label className="flex items-center justify-between gap-4 rounded-xl border border-border bg-background p-3"><span><span className="block text-xs font-semibold">Activar AURI comercial</span><span className="mt-1 block text-[11px] font-normal text-muted-foreground">La activación es independiente para cada joyería y está deshabilitada por defecto.</span></span><input type="checkbox" checked={auriComercialActivo} onChange={e => setAuriComercialActivo(e.target.checked)} className="size-5 accent-[#00a99d]" /></label>
            <label className="grid gap-1.5 text-xs font-semibold">Mensaje de bienvenida<textarea value={auriBienvenida} onChange={e => setAuriBienvenida(e.target.value)} rows={3} maxLength={500} placeholder="¡Hola! Soy AURI, la asistente virtual de esta joyería." disabled={!auriComercialActivo} className="rounded-xl border border-input bg-card px-3.5 py-3 text-sm font-normal text-foreground outline-none transition focus:border-[#00a99d] focus:ring-4 focus:ring-[#00a99d]/15 disabled:cursor-not-allowed disabled:opacity-60" /><span className="text-[10px] font-normal text-muted-foreground">Máximo 500 caracteres. Si lo dejas vacío, se utilizará el saludo predeterminado.</span></label>
            <label className="grid gap-1.5 text-xs font-semibold">Preguntas frecuentes de tu joyería<textarea value={auriRespuestasFaq} onChange={e => setAuriRespuestasFaq(e.target.value)} rows={6} maxLength={20000} placeholder={"¿Qué métodos de pago aceptan? | Aceptamos...\n¿Cuánto demora un envío? | El plazo habitual es...\n¿Ofrecen garantía? | Nuestra garantía cubre..."} disabled={!auriComercialActivo} className="rounded-xl border border-input bg-card px-3.5 py-3 text-sm font-normal text-foreground outline-none transition focus:border-[#00a99d] focus:ring-4 focus:ring-[#00a99d]/15 disabled:cursor-not-allowed disabled:opacity-60" /><span className="text-[10px] font-normal text-muted-foreground">Una pregunta por línea, separada de su respuesta con |. Máximo 20 preguntas; cada respuesta hasta 800 caracteres. Incluye horarios, pagos, envíos, garantías o personalización. AURI solo responderá con lo que escribas aquí.</span></label>
            <p className="text-[10px] text-muted-foreground">AURI también consulta los precios publicados, materiales y disponibilidad del catálogo. El contacto se realizará mediante el WhatsApp configurado arriba. Esta opción no modifica el asistente interno privado de AURUM LAB.</p>
                        </div>
            </details>
          <details className="grid gap-4 rounded-2xl border border-border bg-gradient-to-br from-card to-surface-muted p-0 sm:col-span-2">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
                <span><span className="block text-sm font-semibold">Plantilla del catálogo</span><span className="mt-1 block text-xs font-normal text-muted-foreground">Elige la estructura visual del showroom. Tus productos, colecciones y datos se conservan al cambiar de plantilla.</span></span>
                <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-surface-muted text-gold-deep transition-all group-open:rotate-180 group-open:border-gold group-open:bg-accent" aria-hidden="true">⌄</span>
              </summary>
              <div className="grid gap-3 border-t border-border bg-gradient-to-br from-card to-surface-muted p-4 sm:p-5">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {CATALOGO_PLANTILLAS.map((plantilla) => {
                const activa = plantillaId === plantilla.id;
                const disponible = plantilla.estado === "disponible";
                return (
                  <button key={plantilla.id} type="button" disabled={!disponible} onClick={() => setPlantillaId(plantilla.id)} aria-pressed={activa} className={"overflow-hidden rounded-xl border text-left transition " + (activa ? "border-gold ring-2 ring-gold/20 shadow-sm" : "border-border") + (disponible ? " bg-card hover:border-gold" : " cursor-not-allowed bg-muted/40 opacity-70")}>
                    <span className="grid h-20 grid-cols-3 gap-1 p-2" style={{ backgroundColor: plantilla.fondo }}>
                      <span className="col-span-2 rounded-lg border border-black/5 p-2" style={{ backgroundColor: plantilla.superficie }}>
                        <span className="block h-2 w-3/4 rounded-full" style={{ backgroundColor: plantilla.texto }} />
                        <span className="mt-2 block h-1.5 w-1/2 rounded-full" style={{ backgroundColor: plantilla.acento }} />
                        <span className="mt-2 block h-6 rounded-md border border-black/5" style={{ backgroundColor: plantilla.fondo }} />
                      </span>
                      <span className="rounded-lg" style={{ backgroundColor: plantilla.acento }} />
                    </span>
                    <span className="block p-3">
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">{plantilla.nombre}</span>
                        <span className={"rounded-full px-2 py-0.5 text-[9px] font-semibold " + (activa ? "bg-gold/15 text-gold" : disponible ? "bg-emerald-50 text-emerald-700" : "bg-muted text-muted-foreground")}>{activa ? "Seleccionada" : disponible ? "Disponible" : "Próximamente"}</span>
                      </span>
                      <span className="mt-1 block text-[10px] text-muted-foreground">{plantilla.descripcion}</span>
                    </span>
                  </button>
                );
              })}
            </div>
                        </div>
            </details>
          <details className="grid gap-4 rounded-2xl border border-border bg-gradient-to-br from-card to-surface-muted p-0 sm:col-span-2">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
                <span><span className="block text-sm font-semibold">AURUM Color Studio</span><span className="mt-1 block text-xs font-normal text-muted-foreground">Define una identidad cromática para toda tu plantilla. Los tonos se complementan y cada uno cumple una función.</span></span>
                <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-surface-muted text-gold-deep transition-all group-open:rotate-180 group-open:border-gold group-open:bg-accent" aria-hidden="true">⌄</span>
              </summary>
              <div className="grid gap-3 border-t border-border bg-gradient-to-br from-card to-surface-muted p-4 sm:p-5">
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              <button type="button" onClick={() => { setColorFondo("#F3F5F7"); setColorFondoProductos("#FFFFFF"); setColorTitulos("#19364D"); setColorCategorias("#668A9C"); setColorColecciones("#98713D"); }} className="rounded-xl border border-border bg-card p-3 text-left transition duration-200 hover:-translate-y-0.5 hover:border-gold hover:shadow-sm">
                <span className="block text-xs font-semibold">Nórdico contemporáneo</span>
                <span className="mt-0.5 block text-[10px] text-muted-foreground">Azul gris, acero y champagne</span>
                <span className="mt-2 flex gap-1"><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#F3F5F7" }} /><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#19364D" }} /><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#668A9C" }} /><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#98713D" }} /></span>
              </button>
              <button type="button" onClick={() => { setColorFondo("#E9EEF2"); setColorFondoProductos("#FFFFFF"); setColorTitulos("#182838"); setColorCategorias("#98713D"); setColorColecciones("#668A9C"); }} className="rounded-xl border border-border bg-card p-3 text-left transition duration-200 hover:-translate-y-0.5 hover:border-gold hover:shadow-sm">
                <span className="block text-xs font-semibold">Galería nocturna</span>
                <span className="mt-0.5 block text-[10px] text-muted-foreground">Contraste profundo con acentos metálicos</span>
                <span className="mt-2 flex gap-1"><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#E9EEF2" }} /><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#182838" }} /><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#98713D" }} /><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#668A9C" }} /></span>
              </button>
              <button type="button" onClick={() => { setColorFondo("#F6F4EF"); setColorFondoProductos("#FFFFFF"); setColorTitulos("#29251F"); setColorCategorias("#8A6B36"); setColorColecciones("#A66F4E"); }} className="rounded-xl border border-border bg-card p-3 text-left transition duration-200 hover:-translate-y-0.5 hover:border-gold hover:shadow-sm">
                <span className="block text-xs font-semibold">Porcelana cálida</span>
                <span className="mt-0.5 block text-[10px] text-muted-foreground">Marfil, café y tonos tierra</span>
                <span className="mt-2 flex gap-1"><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#F6F4EF" }} /><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#29251F" }} /><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#8A6B36" }} /><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#A66F4E" }} /></span>
              </button>
              <button type="button" onClick={() => { setColorFondo("#F5F0EE"); setColorFondoProductos("#FFFFFF"); setColorTitulos("#542B35"); setColorCategorias("#A96E62"); setColorColecciones("#B88B75"); }} className="rounded-xl border border-border bg-card p-3 text-left transition duration-200 hover:-translate-y-0.5 hover:border-gold hover:shadow-sm">
                <span className="block text-xs font-semibold">Champagne rosado</span>
                <span className="mt-0.5 block text-[10px] text-muted-foreground">Borgoña, rosa antiguo y arena</span>
                <span className="mt-2 flex gap-1"><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#F5F0EE" }} /><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#542B35" }} /><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#A96E62" }} /><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#B88B75" }} /></span>
              </button>
              <button type="button" onClick={() => { setColorFondo("#F0F3F0"); setColorFondoProductos("#FFFFFF"); setColorTitulos("#183B35"); setColorCategorias("#356B5C"); setColorColecciones("#668A9C"); }} className="rounded-xl border border-border bg-card p-3 text-left transition duration-200 hover:-translate-y-0.5 hover:border-gold hover:shadow-sm">
                <span className="block text-xs font-semibold">Bosque y platino</span>
                <span className="mt-0.5 block text-[10px] text-muted-foreground">Verde joyero con matices de acero</span>
                <span className="mt-2 flex gap-1"><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#F0F3F0" }} /><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#183B35" }} /><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#356B5C" }} /><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#668A9C" }} /></span>
              </button>
              <button type="button" onClick={() => { setColorFondo("#F3EBDD"); setColorFondoProductos("#FFFDF8"); setColorTitulos("#4B382A"); setColorCategorias("#76563C"); setColorColecciones("#98734F"); }} className="rounded-xl border border-border bg-card p-3 text-left transition duration-200 hover:-translate-y-0.5 hover:border-gold hover:shadow-sm">
                <span className="block text-xs font-semibold">Tierra natural</span>
                <span className="mt-0.5 block text-[10px] text-muted-foreground">Terracota, arena, café y oliva</span>
                <span className="mt-2 flex gap-1"><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#F3EBDD" }} /><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#4B382A" }} /><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#76563C" }} /><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#98734F" }} /><span className="h-6 flex-1 rounded-md border border-black/5" style={{ backgroundColor: "#727653" }} /></span>
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="grid min-w-0 gap-2 rounded-xl border border-border bg-card p-3">
                <span className="text-xs font-semibold">Fondo general</span>
                <span className="flex min-w-0 items-center gap-2">
                  <input type="color" aria-label="Color Fondo del showroom" value={colorFondo} onChange={event => setColorFondo(event.target.value.toUpperCase())} className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-border bg-background p-1" />
                  <input aria-label="Hexadecimal Fondo del showroom" value={colorFondo} onChange={event => { const value = event.target.value.trim(); if (/^#[0-9a-fA-F]{0,6}$/.test(value)) setColorFondo(value.toUpperCase()); }} onBlur={() => { if (!/^#[0-9A-F]{6}$/.test(colorFondo)) setColorFondo("#F3F5F7"); }} maxLength={7} className="h-10 min-w-0 w-full rounded-lg border border-input bg-background px-2 font-mono text-xs uppercase outline-none focus:border-gold focus:ring-4 focus:ring-gold/15" />
                </span>
              </label>
              <label className="grid min-w-0 gap-2 rounded-xl border border-border bg-card p-3">
                <span className="text-xs font-semibold">Fondo de fotografías</span>
                <span className="flex min-w-0 items-center gap-2">
                  <input type="color" aria-label="Color de fondo de fotografías de productos" value={colorFondoProductos} onChange={event => setColorFondoProductos(event.target.value.toUpperCase())} className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-border bg-background p-1" />
                  <input aria-label="Hexadecimal del fondo de fotografías" value={colorFondoProductos} onChange={event => { const value = event.target.value.trim(); if (/^#[0-9a-fA-F]{0,6}$/.test(value)) setColorFondoProductos(value.toUpperCase()); }} onBlur={() => { if (!/^#[0-9A-F]{6}$/.test(colorFondoProductos)) setColorFondoProductos("#FFFFFF"); }} maxLength={7} className="h-10 min-w-0 w-full rounded-lg border border-input bg-background px-2 font-mono text-xs uppercase outline-none focus:border-gold focus:ring-4 focus:ring-gold/15" />
                </span>
                <span className="h-12 rounded-lg border border-border" style={{ backgroundColor: colorFondoProductos }} />
                <span className="text-[11px] text-muted-foreground">Se aplica a fotos principales y galerías.</span>
              </label>
              <label className="grid min-w-0 gap-2 rounded-xl border border-border bg-card p-3">
                <span className="text-xs font-semibold">Títulos</span>
                <span className="flex min-w-0 items-center gap-2">
                  <input type="color" aria-label="Color Títulos principales" value={colorTitulos} onChange={event => setColorTitulos(event.target.value.toUpperCase())} className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-border bg-background p-1" />
                  <input aria-label="Hexadecimal Títulos principales" value={colorTitulos} onChange={event => { const value = event.target.value.trim(); if (/^#[0-9a-fA-F]{0,6}$/.test(value)) setColorTitulos(value.toUpperCase()); }} onBlur={() => { if (!/^#[0-9A-F]{6}$/.test(colorTitulos)) setColorTitulos("#19364D"); }} maxLength={7} className="h-10 min-w-0 w-full rounded-lg border border-input bg-background px-2 font-mono text-xs uppercase outline-none focus:border-gold focus:ring-4 focus:ring-gold/15" />
                </span>
              </label>
              <label className="grid min-w-0 gap-2 rounded-xl border border-border bg-card p-3">
                <span className="text-xs font-semibold">Acento de categorías</span>
                <span className="flex min-w-0 items-center gap-2">
                  <input type="color" aria-label="Color Acento · categorías y colecciones" value={colorCategorias} onChange={event => setColorCategorias(event.target.value.toUpperCase())} className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-border bg-background p-1" />
                  <input aria-label="Hexadecimal Acento de categorías" value={colorCategorias} onChange={event => { const value = event.target.value.trim(); if (/^#[0-9a-fA-F]{0,6}$/.test(value)) setColorCategorias(value.toUpperCase()); }} onBlur={() => { if (!/^#[0-9A-F]{6}$/.test(colorCategorias)) setColorCategorias("#668A9C"); }} maxLength={7} className="h-10 min-w-0 w-full rounded-lg border border-input bg-background px-2 font-mono text-xs uppercase outline-none focus:border-gold focus:ring-4 focus:ring-gold/15" />
                </span>
              </label>
              <label className="grid min-w-0 gap-2 rounded-xl border border-border bg-card p-3">
                <span className="text-xs font-semibold">Acento de colecciones</span>
                <span className="flex min-w-0 items-center gap-2">
                  <input type="color" aria-label="Color de colecciones" value={colorColecciones} onChange={event => setColorColecciones(event.target.value.toUpperCase())} className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-border bg-background p-1" />
                  <input aria-label="Hexadecimal de colecciones" value={colorColecciones} onChange={event => { const value = event.target.value.trim(); if (/^#[0-9a-fA-F]{0,6}$/.test(value)) setColorColecciones(value.toUpperCase()); }} onBlur={() => { if (!/^#[0-9A-F]{6}$/.test(colorColecciones)) setColorColecciones("#98713D"); }} maxLength={7} className="h-10 min-w-0 w-full rounded-lg border border-input bg-background px-2 font-mono text-xs uppercase outline-none focus:border-gold focus:ring-4 focus:ring-gold/15" />
                </span>
              </label>
            </div>
            <div className="overflow-hidden rounded-xl border border-border shadow-sm" style={{ backgroundColor: colorFondo, color: colorTitulos }}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-5" style={{ borderColor: colorTitulos + "24", backgroundColor: colorFondo }}>
                <span className="font-display text-lg font-semibold">TU JOYERÍA</span>
                <div className="flex flex-wrap gap-3 text-[10px] font-semibold uppercase tracking-wider" style={{ color: colorCategorias }}><span>Inicio</span><span>Colecciones</span><span>Joyas</span><span>Contacto</span></div>
              </div>
              <div className="grid gap-4 p-4 sm:grid-cols-[1.1fr_.9fr] sm:items-center sm:p-5">
                <div className="min-w-0">
                  <p className="text-[9px] font-bold uppercase tracking-[.2em]" style={{ color: colorCategorias }}>DISEÑO · DETALLE · DISTINCIÓN</p>
                  <p className="mt-2 font-display text-3xl leading-tight sm:text-4xl" style={{ color: colorTitulos }}>Piezas que cuentan tu historia.</p>
                  <p className="mt-2 max-w-md text-xs leading-5" style={{ color: colorTitulos }}>Una selección creada para acompañar tus momentos especiales.</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className="rounded-full px-4 py-2 text-[10px] font-bold uppercase tracking-wider" style={{ backgroundColor: colorTitulos, color: colorFondo }}>Explorar joyas</span>
                    <span className="rounded-full border px-4 py-2 text-[10px] font-bold uppercase tracking-wider" style={{ borderColor: colorCategorias, color: colorCategorias }}>Ver colecciones</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl border p-2" style={{ borderColor: colorTitulos + "20", backgroundColor: colorFondoProductos }}>
                    <div className="aspect-square rounded-lg" style={{ background: "linear-gradient(135deg, #e9e4da, #ffffff 55%, #d8c7a3)" }} />
                    <p className="mt-2 text-[10px] font-semibold" style={{ color: colorTitulos }}>Anillo Aurora</p>
                    <p className="mt-1 text-[9px]" style={{ color: colorCategorias }}>Colección esencial</p>
                  </div>
                  <div className="rounded-xl border p-2" style={{ borderColor: colorTitulos + "20", backgroundColor: colorFondoProductos }}>
                    <div className="aspect-square rounded-lg" style={{ background: "linear-gradient(135deg, #ddd8cf, #fff 55%, #c5b8a2)" }} />
                    <p className="mt-2 text-[10px] font-semibold" style={{ color: colorTitulos }}>Collar Lumière</p>
                    <p className="mt-1 text-[9px]" style={{ color: colorColecciones }}>Edición especial</p>
                  </div>
                </div>
              </div>
              <div className="border-t px-4 py-3 sm:px-5" style={{ borderColor: colorTitulos + "20" }}>
                <p className="font-display text-xl" style={{ color: colorTitulos }}>Explora por inspiración</p>
                <div className="mt-2 flex flex-wrap gap-2 text-[10px] font-semibold">
                  <span className="rounded-md px-3 py-2" style={{ backgroundColor: colorFondoProductos, color: colorCategorias }}>ANILLOS</span>
                  <span className="rounded-md px-3 py-2" style={{ backgroundColor: colorFondoProductos, color: colorCategorias }}>COLLARES</span>
                  <span className="rounded-md px-3 py-2" style={{ backgroundColor: colorFondoProductos, color: colorCategorias }}>PULSERAS</span>
                  <span className="rounded-md px-3 py-2" style={{ backgroundColor: colorFondoProductos, color: colorColecciones }}>COLECCIONES</span>
                </div>
              </div>
            </div>
            <div className="grid gap-2 rounded-xl border border-border bg-card p-3 sm:grid-cols-2">
              <div className="flex items-center justify-between gap-3 text-xs"><span>Texto / fondo showroom</span><strong className={contrasteHex(colorFondo, colorTitulos) >= 4.5 ? "text-emerald-700" : "text-amber-700"}>{formatoContraste(contrasteHex(colorFondo, colorTitulos))} · {contrasteHex(colorFondo, colorTitulos) >= 4.5 ? "AA" : "Revisar"}</strong></div>
              <div className="flex items-center justify-between gap-3 text-xs"><span>Categorías / fondo tarjetas</span><strong className={contrasteHex(colorFondoProductos, colorCategorias) >= 4.5 ? "text-emerald-700" : "text-amber-700"}>{formatoContraste(contrasteHex(colorFondoProductos, colorCategorias))} · {contrasteHex(colorFondoProductos, colorCategorias) >= 4.5 ? "AA" : "Revisar"}</strong></div>
              <div className="flex items-center justify-between gap-3 text-xs"><span>Colecciones / fondo tarjetas</span><strong className={contrasteHex(colorFondoProductos, colorColecciones) >= 4.5 ? "text-emerald-700" : "text-amber-700"}>{formatoContraste(contrasteHex(colorFondoProductos, colorColecciones))} · {contrasteHex(colorFondoProductos, colorColecciones) >= 4.5 ? "AA" : "Revisar"}</strong></div>
              <p className="text-[10px] text-muted-foreground sm:col-span-2">Referencia WCAG 2.1 AA: 4.5:1 para texto normal. Los indicadores son orientativos y se calculan sobre las superficies seleccionadas.</p>
            </div>
            <p className="text-[10px] text-muted-foreground">La vista previa muestra cómo se relacionan navegación, portada, botones, fotografías, categorías y colecciones. Los colores de cada rol se guardan de forma independiente.</p>
                        </div>
            </details>
          <details className="group rounded-2xl border border-border bg-card shadow-card transition-colors hover:border-gold/50 sm:col-span-2">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
              <span><span className="block text-sm font-semibold">Datos de contacto</span><span className="mt-1 block text-xs font-normal text-muted-foreground">Teléfono, correo y dirección que aparecerán en el catálogo público.</span></span>
              <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-surface-muted text-gold-deep transition-all group-open:rotate-180 group-open:border-gold group-open:bg-accent" aria-hidden="true">⌄</span>
            </summary>
            <div className="grid gap-4 border-t border-border bg-surface-muted/50 p-4 sm:p-5">
              <label className="grid gap-1.5 text-xs font-semibold">Teléfono de contacto<input type="tel" value={telefonoContacto} onChange={e => setTelefonoContacto(e.target.value)} placeholder="+51 999 999 999" className="h-10 rounded-xl border border-input bg-card px-3.5 text-sm font-normal text-foreground outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15" /></label>
              <label className="grid gap-1.5 text-xs font-semibold">Correo electrónico<input type="email" value={emailContacto} onChange={e => setEmailContacto(e.target.value)} placeholder="ventas@tujoyeria.com" className="h-10 rounded-xl border border-input bg-card px-3.5 text-sm font-normal text-foreground outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15" /></label>
              <label className="grid gap-1.5 text-xs font-semibold">Dirección física<textarea rows={2} value={direccionContacto} onChange={e => setDireccionContacto(e.target.value)} placeholder="Dirección, distrito, ciudad" className="rounded-xl border border-input bg-card px-3.5 py-3 text-sm font-normal text-foreground outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15" /></label>
              <label className="grid gap-1.5 text-xs font-semibold">Mapa de Google Maps (opcional)<textarea rows={3} value={mapaGoogleUrl} onChange={e => { const value = e.target.value.trim(); const iframeSrc = value.match(/<iframe\b[^>]*\bsrc=["']([^"']+)["']/i)?.[1]; setMapaGoogleUrl(iframeSrc ?? value); }} placeholder="Pega aquí el HTML de Google Maps o su enlace src" className="rounded-xl border border-input bg-card px-3.5 py-3 text-sm font-normal text-foreground outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15" /><span className="text-[11px] font-normal text-muted-foreground">En Google Maps: Compartir → Insertar un mapa → Copiar HTML. Puedes pegar el código completo; AURUM extraerá y validará únicamente la dirección del mapa.</span></label>
            </div>
          </details>
          <details className="group rounded-2xl border border-border bg-card shadow-card transition-colors hover:border-gold/50 sm:col-span-2">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
              <span><span className="block text-sm font-semibold">Carrusel de imágenes y videos con enlaces</span><span className="mt-1 block text-xs font-normal text-muted-foreground">Aparece debajo de Explora los modelos. Cada imagen o video puede dirigir a una colección, joya, WhatsApp, Maps o web externa.</span></span>
              <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-surface-muted text-gold-deep transition-all group-open:rotate-180 group-open:border-gold group-open:bg-accent" aria-hidden="true">⌄</span>
            </summary>
            <div className="grid gap-4 border-t border-border bg-surface-muted/50 p-4 sm:p-5">
              <label onPointerDownCapture={capturarScrollFormulario} className={`relative inline-flex w-fit items-center gap-2 overflow-hidden rounded-xl border px-3 py-2.5 text-xs font-semibold transition duration-200 active:scale-[.98] ${subiendoCarrusel ? "cursor-wait border-gold bg-accent text-accent-foreground" : "cursor-pointer border-border hover:border-gold hover:bg-accent/50"}`}>
                {subiendoCarrusel ? <span className="size-4 animate-spin rounded-full border-2 border-gold/30 border-t-gold-deep" aria-hidden="true" /> : <ImageIcon className="size-4" />} {subiendoCarrusel ? "Subiendo archivos…" : "Añadir imágenes o videos"}
                <input type="file" accept="image/*,video/mp4,video/webm,video/ogg,video/quicktime" multiple disabled={subiendoCarrusel || enlacesCarrusel.length >= 10} onFocus={capturarScrollFormulario} onClick={capturarScrollFormulario} onChange={subirImagenesCarrusel} className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-wait" aria-label="Seleccionar imágenes o videos para el carrusel" />
              </label>
              <p className="text-[11px] text-muted-foreground">Límites por archivo: imágenes hasta 15 MB · videos hasta 80 MB. Si eliges un archivo que supere el límite, verás una advertencia antes de iniciar la subida.</p>
              {progresoCarrusel ? <div role="status" aria-live="polite" className={`space-y-2 rounded-xl border px-3 py-3 text-xs ${subiendoCarrusel ? "border-gold/40 bg-accent text-accent-foreground" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
                <div className="flex items-start gap-3">
                  {subiendoCarrusel ? <span className="mt-0.5 size-2 shrink-0 animate-pulse rounded-full bg-gold" /> : <span className="grid size-5 shrink-0 place-items-center rounded-full bg-emerald-100 font-bold">✓</span>}
                  <span className="min-w-0 flex-1 break-words">{progresoCarrusel}</span>
                  {subiendoCarrusel ? <span className="shrink-0 font-semibold tabular-nums">{progresoCarruselPorcentaje}%</span> : null}
                </div>
                {subiendoCarrusel ? <div
                  className="h-2.5 w-full overflow-hidden rounded-full bg-secondary"
                  role="progressbar"
                  aria-label="Progreso de subida de imágenes y videos"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progresoCarruselPorcentaje}
                ><div className="h-full rounded-full bg-gold transition-[width] duration-150 ease-out" style={{ width: `${progresoCarruselPorcentaje}%` }} /></div> : null}
              </div> : null}
              {enlacesCarrusel.length > 0 ? <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">Vista previa de {enlacesCarrusel.length} elemento{enlacesCarrusel.length === 1 ? "" : "s"}. Recuerda pulsar «Guardar configuración» para publicarlo en el catálogo.</p> : null}
              {enlacesCarrusel.map((slide, index) => <div key={slide.imagen_url} className="grid gap-3 rounded-xl border border-border p-3 sm:grid-cols-[112px_1fr]">
                <div className="relative">{(slide.tipo_media === "video" || /\.(mp4|webm|ogg|mov)(\?|#|$)/i.test(slide.imagen_url)) ? <video src={slide.imagen_url} muted playsInline controls className="aspect-[4/3] w-full rounded-lg bg-black object-contain" /> : <img src={slide.url_imagen_externa.trim() || slide.imagen_url} alt={slide.texto || "Imagen del carrusel"} className="aspect-[4/3] w-full rounded-lg object-cover" onError={event => { event.currentTarget.style.opacity = "0.35"; }} /> }<button type="button" onClick={() => setEnlacesCarrusel(actual => actual.filter((_, i) => i !== index))} className="absolute right-1 top-1 rounded-full bg-background/90 p-1.5" aria-label={"Quitar elemento " + (index + 1)}><X className="size-3.5" /></button></div>
                <div className="grid gap-2">
                  <label className="grid gap-1 text-xs font-semibold">Texto opcional<input value={slide.texto} onChange={e => setEnlacesCarrusel(actual => actual.map((item, i) => i === index ? { ...item, texto: e.target.value } : item))} placeholder="Descubre nuestra colección" className="h-9 rounded-lg border border-border bg-background px-3 text-sm font-normal" /></label>
                  <label className="grid gap-1 text-xs font-semibold">URL directa de la imagen (opcional)<input type="url" value={slide.url_imagen_externa} onChange={e => setEnlacesCarrusel(actual => actual.map((item, i) => i === index ? { ...item, url_imagen_externa: e.target.value } : item))} placeholder="https://sitio.com/imagen.jpg" className="h-9 rounded-lg border border-border bg-background px-3 text-sm font-normal" /><span className="text-[10px] font-normal text-muted-foreground">Usa un enlace directo al archivo de imagen, no a la página de Instagram.</span></label>
                  <label className="grid gap-1 text-xs font-semibold">Enlace de destino<input type="url" value={slide.enlace_url} onChange={e => setEnlacesCarrusel(actual => actual.map((item, i) => i === index ? { ...item, enlace_url: e.target.value } : item))} placeholder="https://…" className="h-9 rounded-lg border border-border bg-background px-3 text-sm font-normal" /></label>
                  <label className="flex items-center gap-2 text-xs font-normal"><input type="checkbox" checked={slide.nueva_pestana} onChange={e => setEnlacesCarrusel(actual => actual.map((item, i) => i === index ? { ...item, nueva_pestana: e.target.checked } : item))} /> Abrir enlace en una pestaña nueva</label>
                </div>
              </div>)}

              <p className="text-xs text-muted-foreground">Hasta 10 elementos en total. Imágenes: máximo 15 MB; videos: máximo 80 MB. Los videos se reproducen sin sonido; si un elemento no tiene enlace, no será clicable.</p>
              <div className="grid gap-2 rounded-xl bg-background p-3">
                <p className="text-xs font-semibold">O pega una URL directa de imagen o video</p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input type="url" value={urlNuevaImagenCarrusel} onChange={e => setUrlNuevaImagenCarrusel(e.target.value)} placeholder="https://sitio.com/foto.jpg o video.mp4" className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-card px-3 text-sm font-normal" />
                  <button type="button" onClick={agregarImagenPorUrl} disabled={enlacesCarrusel.length >= 10} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold">Añadir por enlace</button>
                </div>
                <p className="text-[10px] text-muted-foreground">Usa una URL directa al archivo de imagen o video. Los enlaces a publicaciones de redes sociales no siempre sirven como archivo multimedia directo.</p>
              </div>
              {!enlacesCarrusel.length ? <p className="text-xs text-muted-foreground">Todavía no hay imágenes. Añade fotografías para crear el carrusel.</p> : null}
            </div>
          </details>
          <details className="group rounded-2xl border border-border bg-card shadow-card transition-colors hover:border-gold/50 sm:col-span-2">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
              <span><span className="block text-sm font-semibold">Redes sociales</span><span className="mt-1 block text-xs font-normal text-muted-foreground">Configura los perfiles que aparecerán en tu catálogo público.</span></span>
              <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-surface-muted text-gold-deep transition-all group-open:rotate-180 group-open:border-gold group-open:bg-accent" aria-hidden="true">⌄</span>
            </summary>
            <div className="grid gap-4 border-t border-border bg-surface-muted/50 p-4 sm:p-5">
              <p className="text-xs text-muted-foreground">Pega el enlace completo de cada perfil. Los campos vacíos no aparecerán en tu catálogo.</p>
              {([["instagram", "Instagram", "https://instagram.com/tuusuario"], ["tiktok", "TikTok", "https://tiktok.com/@tuusuario"], ["youtube", "YouTube", "https://youtube.com/@tuusuario"], ["facebook", "Facebook", "https://facebook.com/tuusuario"], ["pinterest", "Pinterest", "https://pinterest.com/tuusuario"]] as const).map(([key, label, placeholder]) => <label key={key} className="grid gap-1.5 text-xs font-semibold">{label}<input type="url" value={redesSociales[key]} onChange={e => setRedesSociales(actual => ({ ...actual, [key]: e.target.value }))} placeholder={placeholder} className="h-10 rounded-xl border border-input bg-card px-3.5 text-sm font-normal text-foreground outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15" /></label>)}
            </div>
          </details>
          <details className="grid gap-3 rounded-2xl border border-border bg-card p-0 sm:col-span-2">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
              <span><span className="block text-sm font-semibold">Franja promocional dinámica</span><span className="mt-1 block text-xs font-normal text-muted-foreground">Crea varias campañas. Cada una se despliega para editarla y se activa según sus fechas.</span></span>
              <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-surface-muted text-gold-deep transition-all group-open:rotate-180 group-open:border-gold group-open:bg-accent" aria-hidden="true">⌄</span>
            </summary>
            <div className="grid gap-3 border-t border-border bg-card p-4 sm:p-5">
              <button type="button" onClick={() => setCampanasBarra(actual => [...actual, { ...CAMPANA_BARRA_INICIAL, id: "campana-" + Date.now(), nombre: "Campaña " + (actual.length + 1), activa: true, mensaje: "" }])} disabled={campanasBarra.length >= 20} className="inline-flex items-center gap-2 rounded-xl bg-primary px-3.5 py-2.5 text-xs font-semibold text-primary-foreground shadow-sm disabled:opacity-50"><Plus className="size-4" /> Añadir campaña</button>
              <div className="grid gap-3 rounded-xl border border-primary/20 bg-background p-3 sm:grid-cols-2">
              <label className="grid gap-1.5 text-xs font-semibold">Duración de cada campaña (segundos)<span className="text-[10px] font-normal text-muted-foreground">El mismo tiempo total se aplica a todas las campañas, sin importar cuántas tengas.</span><input type="number" min={4} max={120} step={1} value={duracionCampanaGlobal} onChange={e => { const value = Math.min(120, Math.max(4, Number(e.target.value) || 4)); setDuracionCampanaGlobal(value); setPausaIngresoTextoGlobal(actual => Math.min(actual, value - 1)); }} className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal" /></label>
              <label className="grid gap-1.5 text-xs font-semibold">Pausa para ingreso del texto (segundos)<span className="text-[10px] font-normal text-muted-foreground">El mismo retraso inicial se aplica a todas las campañas.</span><input type="number" min={0} max={Math.min(30, duracionCampanaGlobal - 1)} step={0.5} value={pausaIngresoTextoGlobal} onChange={e => setPausaIngresoTextoGlobal(Math.min(duracionCampanaGlobal - 1, Math.max(0, Number(e.target.value) || 0)))} className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal" /></label>
              <p className="text-[10px] text-muted-foreground sm:col-span-2">Estos dos tiempos son compartidos por todas las campañas. Cada campaña conserva sus propios colores, mensaje, enlace y fechas.</p>
            </div>
            <label className="flex items-center justify-between gap-4 rounded-xl border border-border bg-background p-3">
              <span><span className="block text-xs font-semibold">❄️ Nieve navideña</span><span className="mt-1 block text-[10px] text-muted-foreground">Copos suaves animados sobre todo el catálogo público.</span></span>
              <input type="checkbox" checked={nieveNavidad} onChange={event => setNieveNavidad(event.target.checked)} className="size-4 accent-gold" aria-label="Activar nieve navideña" />
            </label>
            {!campanasBarra.length ? <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">Todavía no hay campañas. Pulsa «Añadir campaña» para crear la primera.</p> : null}
            {campanasBarra.map((campana, index) => <details key={campana.id} className="group overflow-hidden rounded-xl border border-border bg-background" open={index === 0}>
              <summary className="flex cursor-pointer list-none items-center gap-3 p-3 [&::-webkit-details-marker]:hidden">
                <span className="size-3 shrink-0 rounded-full ring-2 ring-background" style={{ background: campana.colorInicio }} />
                <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold">{campana.nombre || "Campaña sin nombre"}</span><span className="mt-0.5 block text-[10px] font-normal text-muted-foreground">{campana.activa ? "Activada" : "Desactivada"} · {campana.mensaje || "Sin mensaje"}</span></span>
                <span className="rounded-full border border-border px-2 py-1 text-[10px] text-muted-foreground">{index + 1}</span>
                <span className="text-muted-foreground transition-transform group-open:rotate-180">⌄</span>
              </summary>
              <div className="grid gap-3 border-t border-border bg-surface-muted/40 p-3 sm:p-4">
                <div className="flex items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={campana.activa} onChange={e => setCampanasBarra(actual => actual.map((item, i) => i === index ? { ...item, activa: e.target.checked } : item))} className="size-4 accent-gold" /> Campaña habilitada</label>
                  <button type="button" onClick={() => setCampanasBarra(actual => actual.filter((_, i) => i !== index))} className="rounded-lg px-2 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10">Eliminar</button>
                </div>
                <label className="grid gap-1.5 text-xs font-semibold">Nombre interno<input maxLength={60} value={campana.nombre} onChange={e => setCampanasBarra(actual => actual.map((item, i) => i === index ? { ...item, nombre: e.target.value } : item))} placeholder="Ej. Navidad 2026" className="h-10 rounded-xl border border-input bg-background px-3 text-sm font-normal" /></label>
                <label className="grid gap-1.5 text-xs font-semibold">Mensaje de la franja<input maxLength={100} value={campana.mensaje} onChange={e => setCampanasBarra(actual => actual.map((item, i) => i === index ? { ...item, mensaje: e.target.value } : item))} placeholder="🎁 Regalo especial por tu compra" className="h-10 rounded-xl border border-input bg-background px-3 text-sm font-normal" /></label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1.5 text-xs font-semibold">Color inicial<input type="color" value={campana.colorInicio} onChange={e => setCampanasBarra(actual => actual.map((item, i) => i === index ? { ...item, colorInicio: e.target.value } : item))} className="h-11 w-full cursor-pointer rounded-lg border border-input bg-background p-1" /></label>
                  <label className="grid gap-1.5 text-xs font-semibold">Color final<input type="color" value={campana.colorFin} onChange={e => setCampanasBarra(actual => actual.map((item, i) => i === index ? { ...item, colorFin: e.target.value } : item))} className="h-11 w-full cursor-pointer rounded-lg border border-input bg-background p-1" /></label>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1.5 text-xs font-semibold">Inicio de campaña<input type="datetime-local" value={campana.inicio} onChange={e => setCampanasBarra(actual => actual.map((item, i) => i === index ? { ...item, inicio: e.target.value } : item))} className="h-10 rounded-xl border border-input bg-background px-3 text-sm font-normal" /></label>
                  <label className="grid gap-1.5 text-xs font-semibold">Fin de campaña<input type="datetime-local" value={campana.fin} onChange={e => setCampanasBarra(actual => actual.map((item, i) => i === index ? { ...item, fin: e.target.value } : item))} className="h-10 rounded-xl border border-input bg-background px-3 text-sm font-normal" /></label>
                </div>
                <label className="grid gap-1.5 text-xs font-semibold">Enlace promocional (opcional)<input type="url" value={campana.enlace} onChange={e => setCampanasBarra(actual => actual.map((item, i) => i === index ? { ...item, enlace: e.target.value } : item))} placeholder="https://..." className="h-10 rounded-xl border border-input bg-background px-3 text-sm font-normal" /></label>
                <label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={campana.animacion} onChange={e => setCampanasBarra(actual => actual.map((item, i) => i === index ? { ...item, animacion: e.target.checked } : item))} className="size-4 accent-gold" /> Animar degradado y destellos</label>
                
                <div className="overflow-hidden rounded-xl text-center text-xs font-bold text-white shadow-sm" style={{ background: 'linear-gradient(100deg, ' + campana.colorInicio + ', ' + campana.colorFin + ')' }}><div className="px-3 py-3">{campana.mensaje || "Vista previa de la campaña"}</div></div>
              </div>
            </details>)}
            <p className="text-[10px] text-muted-foreground">Puedes guardar hasta 20 campañas. Si coinciden varias vigencias, se mostrará la que tenga la fecha de inicio más reciente.</p>
                      </div>
          </details>
          <label className="grid gap-1.5 text-xs font-semibold sm:col-span-2">Texto superior de portada
            <input value={"SHOWROOM " + (nombre.trim() || "AURUM JOYERÍA")} readOnly disabled aria-readonly="true" className="h-11 cursor-not-allowed rounded-xl border border-input bg-muted/70 px-3.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground opacity-100" />
            <span className="text-[11px] font-normal text-muted-foreground">Identificador fijo del showroom. Se genera automáticamente con el nombre público de la joyería y no se puede editar.</span>
          </label>
          <label className="grid gap-1.5 text-xs font-semibold sm:col-span-2">Frase principal de portada
            <input maxLength={120} value={frasePortada} onChange={e => setFrasePortada(e.target.value)} placeholder="Joyas hechas para quedarse." className="h-11 rounded-xl border border-input bg-card px-3.5 text-sm font-normal text-foreground shadow-sm outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15" />
            <span className="text-[11px] font-normal text-muted-foreground">Se muestra en la portada pública. Si lo dejas vacío, se usa la frase predeterminada.</span>
          </label>
          <label className="grid gap-1.5 text-xs font-semibold sm:col-span-2">Descripción pública<textarea rows={3} value={descripcion} onChange={e => setDescripcion(e.target.value)} className="rounded-xl border border-input bg-card px-3.5 py-3 text-sm font-normal text-foreground outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15" /></label>

          <div className="grid gap-2 text-xs font-semibold sm:col-span-2">
            <span>Logo personalizado del showroom</span>
            <div className="grid gap-3 rounded-xl border border-border bg-background p-3 sm:grid-cols-[1fr_auto] sm:items-center">
              <div className="flex min-h-16 items-center gap-4">
                {logoUrl ? <img src={logoUrl} alt="Logo que se mostrará en el showroom" className="max-h-16 max-w-[240px] object-contain object-left" /> : <span className="text-xs font-normal text-muted-foreground">Puedes subir un logo exclusivo para el catálogo, sin cambiar el logo del taller.</span>}
                {logoUrl ? <span className="text-[11px] font-normal text-muted-foreground">Logo del catálogo público.</span> : null}
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                <label onPointerDownCapture={capturarScrollFormulario} className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-border px-4 py-2.5 text-xs font-semibold transition duration-200 hover:border-gold/50 hover:bg-card active:scale-[.98]">
                  {subiendoLogo ? "Subiendo…" : logoUrl ? "Cambiar logo" : "Subir logo personalizado"}
                  <input type="file" accept="image/*" disabled={subiendoLogo || guardando} onFocus={capturarScrollFormulario} onClick={capturarScrollFormulario} onChange={subirLogoShowroom} className="sr-only" />
                </label>
                {logoUrl ? <button type="button" onClick={eliminarLogoShowroom} disabled={guardando || subiendoLogo} className="rounded-xl border border-destructive/30 px-3 py-2.5 text-xs font-semibold text-destructive hover:bg-destructive/5 disabled:opacity-50">{guardando ? "Eliminando…" : "Eliminar logo"}</button> : null}
              </div>
            </div>
            <span className="text-[11px] font-normal text-muted-foreground">Guarda la configuración para publicar el logo. Se mantiene independiente de Identidad comercial.</span>
          </div>
          <label className="flex items-center gap-3 rounded-xl border border-border p-4 sm:col-span-2"><input type="checkbox" checked={visible} onChange={e => setVisible(e.target.checked)} /><span><b className="block text-xs">Publicar catálogo</b><span className="text-[11px] text-muted-foreground">Hace visible el enlace público.</span></span></label>
          {error ? <p className="sm:col-span-2 text-xs text-destructive">{error}</p> : null}
          <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2 border-t border-border bg-background/95 py-3 backdrop-blur sm:col-span-2">
            {error ? <p role="alert" aria-live="polite" className="mr-auto min-w-0 flex-1 basis-full rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs leading-relaxed text-destructive">{error}</p> : null}
            <button type="button" onClick={onClose} className="rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-semibold text-foreground transition hover:bg-surface-muted">Cancelar</button>
            <button type="submit" disabled={guardando} className="rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-white shadow-raised transition hover:brightness-105 disabled:opacity-60">{guardando ? "Guardando…" : "Guardar configuración"}</button>
          </div>
        </form>
      </div>
      {archivosPortadaPendientes[0] ? (
        <CatalogoImagenEditor
          file={archivosPortadaPendientes[0]}
          perfil="portada"
          onCancel={() => setArchivosPortadaPendientes([])}
          onConfirm={(file) => confirmarImagenPortada(file)}
        />
      ) : null}
    </div>
  );
}

function Kpi({ label, value, icon: Icon }: { label: string; value: string; icon: typeof BookOpen }) {
  return <div className="flex min-h-[68px] items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2 shadow-card sm:min-h-[72px] sm:px-4"><div className="min-w-0"><p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{label}</p><p className="mt-0.5 text-xl font-semibold tabular-nums">{value}</p></div><Icon className="size-4 shrink-0 text-gold" /></div>;
}
function Arch({ label, text }: { label: string; text: string }) {
  return <div className="rounded-xl border border-border bg-surface-muted/40 p-4"><p className="text-xs font-semibold text-gold">{label}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{text}</p></div>;
}
