import { catalogUrl } from "@/lib/catalogo-dominios";
import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Box, Filter, ChevronLeft, ChevronRight, Gem, Heart, HeartHandshake, MessageCircle, Star, Search, Share2, ShoppingBag, ShoppingCart, Sparkles, Minus, Plus, Trash2, X, Menu, Instagram, Youtube, Facebook, Music2, Pin, CalendarDays, Store, Video, Gift, Wrench } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabasePublic as supabase } from "@/integrations/supabase/client";
import { CatalogoNieve } from "@/components/CatalogoNieve";
import { CatalogoMapLibre } from "@/components/catalogo/CatalogoMapLibre";
import { CatalogoStorageImage } from "@/components/catalogo/CatalogoStorageImage";
import { CatalogoColeccionesPublicas } from "@/components/catalogo/CatalogoColeccionesPublicas";
import { CatalogoPoweredBy } from "@/components/catalogo/CatalogoPoweredBy";
import { usePressAndHold } from "@/hooks/usePressAndHold";
import { nombreCategoriaPublica, normalizarSlugCategoria, separarCategoriaProducto } from "@/lib/catalogo-categoria-slug";
import { resolverCatalogoPlantilla } from "@/lib/catalogo-plantillas";

function obtenerCoordenadasMapa(url?: string | null): { latitude: number; longitude: number } | null {
  if (!url) return null;
  const match = url.match(/!2m2!1d(-?\d+(?:\.\d+)?)!2d(-?\d+(?:\.\d+)?)/);
  if (!match) return null;

  const latitude = Number(match[1]);
  const longitude = Number(match[2]);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;

  return { latitude, longitude };
}

export const Route = createFileRoute("/$slug/")({
  validateSearch: (search: Record<string, unknown>) => ({
    ...(search["embed"] === true || search["embed"] === "true" ? { embed: true as const } : {}),
  }),
  loader: async ({ params }) => {
    const slug = params.slug.trim().toLowerCase();
    if (RESERVED_SLUGS.has(slug)) return [];
    const [catalogResult, contactResult, portadaResult, mapaResult] = await Promise.all([
      supabase.rpc("obtener_catalogo_publico", { _slug: slug }),
      supabase.rpc("obtener_contacto_catalogo_publico", { _slug: slug }),
      supabase.rpc("obtener_configuracion_portada_publica", { _slug: slug }),
      supabase.rpc("obtener_mapa_catalogo_publico", { _slug: slug }),
    ]);
    if (catalogResult.error) {
      console.error("[Catálogo público] No se pudo obtener el perfil para SEO:", catalogResult.error);
      return undefined;
    }
    const rows = (catalogResult.data ?? []) as unknown as CatalogoRow[];
    const contactRaw = Array.isArray(contactResult.data) ? contactResult.data[0] : contactResult.data;
    const contact = contactRaw && typeof contactRaw === "object" ? contactRaw as Record<string, unknown> : {};
    const mapaGoogleUrl = !mapaResult.error && typeof mapaResult.data === 'string' ? mapaResult.data : null;
    const portadaRaw = Array.isArray(portadaResult.data) ? portadaResult.data[0] : portadaResult.data;
    const portada = !portadaResult.error && portadaRaw && typeof portadaRaw === "object"
      ? portadaRaw as Record<string, unknown>
      : {};
    return rows.map((row) => ({
      ...row,
      frase_portada: typeof portada["frase_portada"] === "string" ? portada["frase_portada"] : null,
      imagenes_portada: portada["imagenes_portada"] ?? null,
      intervalo_portada_segundos: typeof portada["intervalo_portada_segundos"] === "number"
        ? portada["intervalo_portada_segundos"]
        : null,
      telefono_contacto: typeof contact["telefono_contacto"] === "string" ? contact["telefono_contacto"] as string : null,
      email_contacto: typeof contact["email_contacto"] === "string" ? contact["email_contacto"] as string : null,
      direccion_contacto: typeof contact["direccion_contacto"] === "string" ? contact["direccion_contacto"] as string : null,
      mapa_google_url: mapaGoogleUrl,
    }));
  },
  head: ({ params, loaderData, match }) => {
    const domain = match.context.catalogDomain;
    const profile = (loaderData as CatalogoRow[] | undefined)?.[0];
    const name = profile?.nombre_publico?.trim() || params.slug;
    const description = profile?.descripcion_publica?.trim()
      || `Explora las joyas y colecciones publicadas por ${name} en su catálogo digital de Taller del Joyero.`;
    const url = catalogUrl(`/${encodeURIComponent(params.slug)}`, domain);
    const coordenadas = obtenerCoordenadasMapa(profile?.mapa_google_url);
    const schema = profile ? {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "LocalBusiness",
          "@id": `${url}#business`,
          "name": name,
          "description": description,
          "url": url,
          ...(profile.logo_url ? { "logo": profile.logo_url, "image": profile.logo_url } : {}),
          ...(profile.telefono_contacto ? { "telephone": profile.telefono_contacto } : {}),
          ...(profile.email_contacto ? { "email": profile.email_contacto } : {}),
          ...(profile.direccion_contacto ? { "address": { "@type": "PostalAddress", "streetAddress": profile.direccion_contacto } } : {}),
          ...(coordenadas ? { "geo": { "@type": "GeoCoordinates", "latitude": coordenadas.latitude, "longitude": coordenadas.longitude } } : {}),
        },
        {
          "@type": "BreadcrumbList",
          "itemListElement": domain ? [{ "@type": "ListItem", "position": 1, "name": name, "item": url }] : [
            { "@type": "ListItem", "position": 1, "name": "Inicio", "item": "https://www.tallerdeljoyero.com/" },
            { "@type": "ListItem", "position": 2, "name": "Directorio", "item": "https://www.tallerdeljoyero.com/directorio" },
            { "@type": "ListItem", "position": 3, "name": name, "item": url },
          ],
        },
      ],
    } : null;
    return {
      meta: [
        { title: domain ? `Catálogo de joyería | ${name}` : `Catálogo de joyería | ${name} · Taller del Joyero` },
        { name: "description", content: description },
        { name: "robots", content: profile ? "index, follow, max-image-preview:large" : "noindex, follow" },
        { property: "og:type", content: "website" },
        { property: "og:site_name", content: domain ? name : "Taller del Joyero" },
        { property: "og:title", content: `Catálogo de joyería | ${name}` },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { name: "twitter:title", content: `Catálogo de joyería | ${name}` },
        { name: "twitter:description", content: description },
        ...(profile?.logo_url ? [{ name: "twitter:image", content: profile.logo_url }] : []),
        ...(profile?.logo_url ? [{ property: "og:image", content: profile.logo_url }] : []),
      ],
      links: [{ rel: "canonical", href: url }],
      ...(schema ? { scripts: [{ type: "application/ld+json", children: JSON.stringify(schema) }] } : {}),
    };
  },
  component: CatalogoPublicoPage,
});

type CatalogoRow = {
  slug: string;
  nombre_publico: string;
  descripcion_publica: string | null;
  logo_url: string | null;
  whatsapp: string | null;
  telefono_contacto?: string | null;
  email_contacto?: string | null;
  direccion_contacto?: string | null;
  mapa_google_url?: string | null;
  redes_sociales?: { instagram?: string | null; tiktok?: string | null; youtube?: string | null; facebook?: string | null; pinterest?: string | null } | null;
  enlaces_carrusel?: { imagen_url: string; url_imagen_externa?: string | null; enlace_url?: string | null; texto?: string | null; nueva_pestana?: boolean; tipo_media?: "imagen" | "video" }[] | null;
  frase_portada: string | null;
  texto_superior_portada?: string | null;
  imagenes_portada: unknown;
  intervalo_portada_segundos: number | null;
  producto_id: string | null;
  producto_slug: string | null;
  codigo: string | null;
  nombre: string | null;
  categoria: string | null;
  descripcion_producto: string | null;
  imagen_principal_url: string | null;
  galeria: unknown;
  video_url: string | null;
  aurum_render_url: string | null;
  precio_desde: number | null;
  moneda: string | null;
  destacado: boolean | null;
  metal_principal: string | null;
  peso_gramos: number | null;
  piedras: string | null;
  medidas: string | null;
  talla: string | null;
  tecnica: string | null;
  acabado: string | null;
  disponibilidad: string | null;
  tiempo_fabricacion_dias: number | null;
  ficha_tecnica_url: string | null;
  mostrar_precio: boolean;
  mostrar_ficha_tecnica: boolean;
  coleccion_slug: string | null;
  coleccion_nombre: string | null;
  opciones_compra?: Array<{ id: string; nombre: string; tipo: "seleccion" | "texto" | "medida"; opciones?: string[]; unidad?: string; obligatoria?: boolean }> | null;
  coleccion_imagen_portada_url?: string | null;
};

type Producto = {
  id: string;
  slug: string;
  codigo: string;
  nombre: string;
  categoria: string;
  descripcion: string;
  imagen: string | null;
  videoUrl: string | null;
  aurumRenderUrl: string | null;
  galeria: unknown;
  precioDesde: number | null;
  moneda: string;
  destacado: boolean;
  metalPrincipal: string | null;
  pesoGramos: number | null;
  piedras: string | null;
  medidas: string | null;
  talla: string | null;
  tecnica: string | null;
  acabado: string | null;
  disponibilidad: string | null;
  tiempoFabricacionDias: number | null;
  fichaTecnicaUrl: string | null;
  mostrarPrecio: boolean;
  mostrarFichaTecnica: boolean;
};

type LineaCarrito = {
  id: string;
  cantidad: number;
  slug?: string;
  codigo?: string;
  nombre?: string;
  precio?: number | null;
  moneda?: string;
  imagen?: string | null;
  talla?: string | null;
  opciones?: Record<string, string>;
  opcionesNombres?: Record<string, string>;
  tipoEnvio?: string;
  plazoEntrega?: string;
  fechaEntregaDesde?: string;
  fechaEntregaHasta?: string;
};

function mismaLineaCarrito(a: LineaCarrito, b: LineaCarrito) {
  return a.id === b.id
    && (a.talla ?? "") === (b.talla ?? "")
    && JSON.stringify(Object.keys(a.opciones ?? {}).sort().map((id) => [id, a.opciones?.[id]])) === JSON.stringify(Object.keys(b.opciones ?? {}).sort().map((id) => [id, b.opciones?.[id]]))
    && (a.tipoEnvio ?? "consultar") === (b.tipoEnvio ?? "consultar");
}

const RESERVED_SLUGS = new Set([
  "auth", "c", "api", "catalogo", "catalogo-publico", "inicio", "pedidos", "pedidos-2",
  "cotizaciones", "gestion", "operario", "taller", "herramientas", "perfil",
  "joya", "aurum-render", "aurum-render-public", "transfer", "lovable",
]);

function colorTextoContraste(hex: string): string {
  const limpio = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.slice(1) : "19364D";
  const canales = [0, 2, 4].map((indice) => parseInt(limpio.slice(indice, indice + 2), 16) / 255);
  const luminancia = canales
    .map((canal) => canal <= 0.04045 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4)
    .reduce((total, canal, indice) => total + canal * ([0.2126, 0.7152, 0.0722][indice] ?? 0), 0);
  return luminancia > 0.179 ? "#17232D" : "#FFFFFF";
}

function CatalogoPublicoPage() {
  const { slug } = Route.useParams();
  const { embed } = Route.useSearch();
  const loaderData = Route.useLoaderData();
  const slugNormalizado = slug.trim().toLowerCase();
  const slugReservado = RESERVED_SLUGS.has(slugNormalizado);
  const [meGustaActivo, setMeGustaActivo] = useState(false);
  const [meGustaEnviando, setMeGustaEnviando] = useState(false);
  const [puntuacion, setPuntuacion] = useState(0);
  const [opinion, setOpinion] = useState("");
  const [valoracionEnviando, setValoracionEnviando] = useState(false);
  const [valoracionEnviada, setValoracionEnviada] = useState(false);
  useEffect(() => {
    if (slugReservado || !Array.isArray(loaderData) || loaderData.length === 0) return;
    try {
      let visitanteKey = window.localStorage.getItem("aurum-visitante-key");
      if (!visitanteKey) {
        visitanteKey = crypto.randomUUID();
        window.localStorage.setItem("aurum-visitante-key", visitanteKey);
      }
      void supabase.rpc("aurum_directorio_registrar_evento" as never, {
        _slug: slugNormalizado,
        _visitante_key: visitanteKey,
        _tipo: "visita",
      } as never).then(({ error }) => {
        if (error) console.error("[Catálogo público] No se pudo registrar la visita:", error);
      });
      setMeGustaActivo(window.localStorage.getItem("aurum-directorio-me-gusta:" + slugNormalizado) === "1");
    } catch (error) {
      console.error("[Catálogo público] No se pudo preparar el registro de visita:", error);
    }
  }, [slugNormalizado, slugReservado, loaderData]);

  const registrarInteraccionCatalogo = async (tipo: "me_gusta" | "compartir") => {
    let visitanteKey = window.localStorage.getItem("aurum-visitante-key");
    if (!visitanteKey) {
      visitanteKey = crypto.randomUUID();
      window.localStorage.setItem("aurum-visitante-key", visitanteKey);
    }
    const { data, error } = await supabase.rpc("aurum_directorio_registrar_evento" as never, {
      _slug: slugNormalizado,
      _visitante_key: visitanteKey,
      _tipo: tipo,
    } as never);
    if (error) throw error;
    return data === true;
  };

  const darMeGustaCatalogo = async () => {
    if (meGustaEnviando || !config) return;
    const estadoAnterior = meGustaActivo;
    const estadoOptimista = !estadoAnterior;
    setMeGustaEnviando(true);
    setMeGustaActivo(estadoOptimista);

    try {
      let visitanteKey = window.localStorage.getItem("aurum-visitante-key");
      if (!visitanteKey) {
        visitanteKey = crypto.randomUUID();
        window.localStorage.setItem("aurum-visitante-key", visitanteKey);
      }
      const { data, error } = await (supabase as any).rpc("aurum_directorio_toggle_me_gusta", {
        _slug: slugNormalizado,
        _visitante_key: visitanteKey,
      });
      if (error) throw error;
      const estadoGuardado = data === true;
      setMeGustaActivo(estadoGuardado);
      if (estadoGuardado) {
        window.localStorage.setItem("aurum-directorio-me-gusta:" + slugNormalizado, "1");
      } else {
        window.localStorage.removeItem("aurum-directorio-me-gusta:" + slugNormalizado);
      }
    } catch (error) {
      console.error("[Catálogo público] No se pudo actualizar el me gusta:", error);
      setMeGustaActivo(estadoAnterior);
      if (estadoAnterior) {
        window.localStorage.setItem("aurum-directorio-me-gusta:" + slugNormalizado, "1");
      } else {
        window.localStorage.removeItem("aurum-directorio-me-gusta:" + slugNormalizado);
      }
    } finally {
      setMeGustaEnviando(false);
    }
  };
  const enviarValoracionCatalogo = async () => {
    if (!puntuacion || valoracionEnviando || valoracionEnviada) return;
    setValoracionEnviando(true);
    try {
      let visitanteKey = window.localStorage.getItem("aurum-visitante-key");
      if (!visitanteKey) {
        visitanteKey = crypto.randomUUID();
        window.localStorage.setItem("aurum-visitante-key", visitanteKey);
      }
      const { data, error } = await (supabase as any).rpc("aurum_directorio_enviar_valoracion", {
        _slug: slugNormalizado,
        _visitante_key: visitanteKey,
        _puntuacion: puntuacion,
        _opinion: opinion.trim(),
      });
      if (error) throw error;
      if (data === true) {
        setValoracionEnviada(true);
        setOpinion("");
      } else {
        window.alert("Ya registraste una valoración para esta joyería. ¡Gracias por participar!");
        setValoracionEnviada(true);
      }
    } catch (error) {
      console.error("[Catálogo público] No se pudo enviar la valoración:", error);
      window.alert("No pudimos guardar tu valoración. Inténtalo nuevamente.");
    } finally {
      setValoracionEnviando(false);
    }
  };

  const [categoria, setCategoria] = useState("Todos");
  const [filtrosCatalogoAbiertos, setFiltrosCatalogoAbiertos] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [carrito, setCarrito] = useState<LineaCarrito[]>([]);
  const [carritoAbierto, setCarritoAbierto] = useState(false);
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);
  const [reservaCitaAbierta, setReservaCitaAbierta] = useState(false);
  const [pasoCita, setPasoCita] = useState(1);
  const [tipoCita, setTipoCita] = useState<"presencial" | "virtual">("presencial");
  const [motivoCita, setMotivoCita] = useState("Conocer anillos y alianzas");
  const [fechaCita, setFechaCita] = useState("");
  const [horaCita, setHoraCita] = useState("10:00");
  const [nombreCita, setNombreCita] = useState("");
  const [telefonoCita, setTelefonoCita] = useState("");
  const [compartirAbierto, setCompartirAbierto] = useState(false);
  const [enlaceCopiado, setEnlaceCopiado] = useState(false);
  const [carritoCargadoPara, setCarritoCargadoPara] = useState("");
  const [indicePortada, setIndicePortada] = useState(0);
  const [indiceCarrusel, setIndiceCarrusel] = useState(0);
  const carruselCategoriasRef = useRef<HTMLDivElement>(null);
  const carruselEnlacesRef = useRef<HTMLDivElement>(null);
  const [indiceCategoriaActiva, setIndiceCategoriaActiva] = useState(0);
  const [portadaVisible, setPortadaVisible] = useState(true);
  const [imagenesPortadaFallidas, setImagenesPortadaFallidas] = useState<string[]>([]);
  const [logoError, setLogoError] = useState(false);
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("carrito-joyas-" + slugNormalizado);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setCarrito(parsed.filter((x) => x && typeof x.id === "string" && Number.isInteger(x.cantidad) && x.cantidad > 0));
        } else {
          setCarrito([]);
        }
      } else {
        setCarrito([]);
      }
    } catch {
      setCarrito([]);
      try { window.localStorage.removeItem("carrito-joyas-" + slugNormalizado); } catch { /* Almacenamiento no disponible. */ }
    } finally {
      setCarritoCargadoPara(slugNormalizado);
    }
  }, [slugNormalizado]);
  useEffect(() => {
    if (carritoCargadoPara !== slugNormalizado) return;
    try { window.localStorage.setItem("carrito-joyas-" + slugNormalizado, JSON.stringify(carrito)); } catch { /* Carrito temporal durante esta visita. */ }
  }, [carrito, carritoCargadoPara, slugNormalizado]);
  const agregarAlCarrito = (p: Producto) => {
    const disponibilidad = (p.disponibilidad ?? "").normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").trim().toLowerCase();
    const tipoEnvio = disponibilidad === "disponible" ? "rapido" : disponibilidad === "por_encargo" || disponibilidad === "por encargo" ? "fabricacion" : "consultar";
    const nuevaLinea: LineaCarrito = {
      id: p.id, slug: p.slug, codigo: p.codigo, nombre: p.nombre,
      precio: p.mostrarPrecio ? p.precioDesde : null, moneda: p.moneda,
      imagen: p.imagen, cantidad: 1, talla: null, opciones: {}, tipoEnvio,
      plazoEntrega: tipoEnvio === "fabricacion"
        ? (p.tiempoFabricacionDias && p.tiempoFabricacionDias > 0 ? "Fabricación: " + p.tiempoFabricacionDias + " días hábiles; entrega por coordinar" : "Fabricación y entrega por confirmar")
        : tipoEnvio === "rapido" ? "Entrega por coordinar con el taller" : "Por confirmar",
    };
    setCarrito((actual) => {
      const existente = actual.find((linea) => mismaLineaCarrito(linea, nuevaLinea));
      return existente
        ? actual.map((linea) => mismaLineaCarrito(linea, nuevaLinea) ? { ...linea, cantidad: linea.cantidad + 1 } : linea)
        : [...actual, nuevaLinea];
    });
    setCarritoAbierto(true);
  };
  const cantidadCarrito = carrito.reduce((n, x) => n + x.cantidad, 0);
  const totalCarrito = carrito.reduce((n, x) => n + (x.precio ?? 0) * x.cantidad, 0);
  const carritoConPrecio = carrito.length > 0 && carrito.every((x) => x.precio != null);

  const queryClient = useQueryClient();
  const { data: rows = [], isLoading, error } = useQuery({
    queryKey: ["portal-publico", slugNormalizado],
    enabled: !slugReservado,
    initialData: loaderData,
    queryFn: async () => {
      const [catalogoResult, textoSuperiorResult, contactoResult, mapaResult] = await Promise.all([
        supabase.rpc("obtener_catalogo_publico", { _slug: slugNormalizado }),
        supabase.rpc("obtener_texto_superior_portada_publica", { _slug: slugNormalizado }),
        supabase.rpc("obtener_contacto_catalogo_publico", { _slug: slugNormalizado }),
        supabase.rpc("obtener_mapa_catalogo_publico", { _slug: slugNormalizado }),
      ]);
      if (catalogoResult.error) throw catalogoResult.error;
      const productosCatalogo = (catalogoResult.data ?? []) as unknown as CatalogoRow[];
      const textoSuperiorCandidate = textoSuperiorResult.error ? null : textoSuperiorResult.data;
      const textoSuperiorRow = Array.isArray(textoSuperiorCandidate) ? textoSuperiorCandidate[0] : textoSuperiorCandidate;
      const textoSuperiorPortada = textoSuperiorRow && typeof textoSuperiorRow === "object" && typeof (textoSuperiorRow as Record<string, unknown>)['texto_superior_portada'] === "string"
        ? ((textoSuperiorRow as Record<string, unknown>)['texto_superior_portada'] as string)
        : null;
      const mapaGoogleUrl = !mapaResult.error && typeof mapaResult.data === 'string' ? mapaResult.data : null;
      const rawContacto = contactoResult.error ? null : contactoResult.data;
      const contactoCandidate = Array.isArray(rawContacto) ? rawContacto[0] : rawContacto;
      const contacto = contactoCandidate && typeof contactoCandidate === "object" ? contactoCandidate as Record<string, unknown> : {};
      return productosCatalogo.map((row) => ({
        ...row,
        texto_superior_portada: textoSuperiorPortada,
        telefono_contacto: typeof contacto['telefono_contacto'] === "string" ? contacto['telefono_contacto'] : null,
        email_contacto: typeof contacto['email_contacto'] === "string" ? contacto['email_contacto'] : null,
        direccion_contacto: typeof contacto['direccion_contacto'] === "string" ? contacto['direccion_contacto'] : null,
        mapa_google_url: mapaGoogleUrl,
      })) as CatalogoRow[];
    },
    // El catálogo público cambia poco; reduce refetches al volver a la pestaña.
    staleTime: 60_000,
    retry: 1,
  });

  const { data: modalidadesAtencion = { presencial: true, virtual: true } } = useQuery({
    queryKey: ["catalogo-modalidades-atencion-publicas", slugNormalizado], enabled: !slugReservado,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("obtener_modalidades_atencion_catalogo_publico", { _slug: slugNormalizado });
      if (error) return { presencial: true, virtual: true };
      const raw = Array.isArray(data) ? data[0] : data;
      const value = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
      return { presencial: value["presencial"] !== false, virtual: value["virtual"] !== false };
    }, staleTime: 60_000,
  });

  const { data: enlacesCarruselData } = useQuery({
    queryKey: ["catalogo-enlaces-carrusel-publicos", slugNormalizado],
    enabled: !slugReservado,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("obtener_carrusel_enlaces_catalogo_publico", { _slug: slugNormalizado });
      if (error) {
        console.error("[Catálogo público] No se pudo cargar el carrusel:", error);
        throw error;
      }
      const raw = data?.[0]?.enlaces_carrusel;
      if (!Array.isArray(raw)) return [];
      return raw.flatMap((value): {
        imagen_url: string;
        url_imagen_externa: string;
        enlace_url: string;
        texto: string;
        nueva_pestana: boolean;
        tipo_media: "imagen" | "video";
      }[] => {
        if (!value || typeof value !== "object" || Array.isArray(value)) return [];
        const item = value as Record<string, unknown>;
        const imagenUrl = typeof item["imagen_url"] === "string" ? item["imagen_url"].trim() : "";
        const urlExterna = typeof item["url_imagen_externa"] === "string" ? item["url_imagen_externa"].trim() : "";
        if (!/^https?:\/\//i.test(imagenUrl) && !/^https?:\/\//i.test(urlExterna)) return [];
        const urlMedia = imagenUrl || urlExterna;
        const tipoMedia = item["tipo_media"] === "video" || /\.(mp4|webm|ogg|mov)(\?|#|$)/i.test(urlMedia)
          ? "video" as const
          : "imagen" as const;
        return [{
          imagen_url: imagenUrl || urlExterna,
          url_imagen_externa: urlExterna,
          enlace_url: typeof item["enlace_url"] === "string" ? item["enlace_url"] : "",
          texto: typeof item["texto"] === "string" ? item["texto"] : "",
          nueva_pestana: item["nueva_pestana"] !== false,
          tipo_media: tipoMedia,
        }];
      }).slice(0, 10);
    },
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    retry: 1,
  });
  // El RPC dedicado puede tardar o fallar en el primer render. El loader del catálogo
  // ya trae enlaces_carrusel; usarlo como respaldo evita que desaparezca la sección.
  const enlacesCarruselPublicos = useMemo(() => {
    const normalizar = (items: unknown) => {
      if (!Array.isArray(items)) return [];
      return items.flatMap((value): {
        imagen_url: string;
        url_imagen_externa: string;
        enlace_url: string;
        texto: string;
        nueva_pestana: boolean;
        tipo_media: "imagen" | "video";
      }[] => {
        if (!value || typeof value !== "object" || Array.isArray(value)) return [];
        const item = value as Record<string, unknown>;
        const imagenUrl = typeof item["imagen_url"] === "string" ? item["imagen_url"].trim() : "";
        const urlExterna = typeof item["url_imagen_externa"] === "string" ? item["url_imagen_externa"].trim() : "";
        if (!/^https?:\/\//i.test(imagenUrl) && !/^https?:\/\//i.test(urlExterna)) return [];
        const urlMedia = imagenUrl || urlExterna;
        const tipoMedia = item["tipo_media"] === "video" || /\.(mp4|webm|ogg|mov)(\?|#|$)/i.test(urlMedia)
          ? "video" as const
          : "imagen" as const;
        return [{
          imagen_url: imagenUrl || urlExterna,
          url_imagen_externa: urlExterna,
          enlace_url: typeof item["enlace_url"] === "string" ? item["enlace_url"] : "",
          texto: typeof item["texto"] === "string" ? item["texto"] : "",
          nueva_pestana: item["nueva_pestana"] !== false,
          tipo_media: tipoMedia,
        }];
      }).slice(0, 10);
    };
    const enlacesDelLoader = normalizar(rows[0]?.enlaces_carrusel);
    return enlacesCarruselData?.length ? enlacesCarruselData : enlacesDelLoader;
  }, [enlacesCarruselData, rows]);

  const moverEnlaceCarrusel = (direccion: -1 | 1) => {
    const track = carruselEnlacesRef.current;
    if (!track) return;
    const cards = Array.from(track.querySelectorAll<HTMLElement>("[data-carousel-card]"));
    if (cards.length < 2) return;
    const center = track.getBoundingClientRect().left + track.clientWidth / 2;
    const current = cards.reduce((best, card, index) => {
      const rect = card.getBoundingClientRect();
      const distance = Math.abs(rect.left + rect.width / 2 - center);
      return distance < best.distance ? { index, distance } : best;
    }, { index: 0, distance: Number.POSITIVE_INFINITY }).index;
    const nextCard = cards[current + direccion];
    if (!nextCard) return;
    const target = track.scrollLeft + nextCard.getBoundingClientRect().left + nextCard.getBoundingClientRect().width / 2 - center;
    setIndiceCarrusel(Number(nextCard.dataset["carouselIndex"] ?? 0));
    track.scrollTo({ left: Math.max(0, target), behavior: "smooth" });
  };
  const enlaceAnteriorHandlers = usePressAndHold(() => moverEnlaceCarrusel(-1));
  const enlaceSiguienteHandlers = usePressAndHold(() => moverEnlaceCarrusel(1));

  const { data: redesSocialesPublicas = { instagram: null, tiktok: null, youtube: null, facebook: null, pinterest: null } } = useQuery({
    queryKey: ["catalogo-redes-sociales-publicas", slugNormalizado],
    enabled: !slugReservado,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("obtener_redes_sociales_catalogo_publico", { _slug: slugNormalizado });
      if (error) throw error;
      const resultado = Array.isArray(data) ? data[0] : data;
      const payload = resultado && typeof resultado === "object" && !Array.isArray(resultado)
        ? resultado as Record<string, unknown>
        : {};
      return {
        instagram: typeof payload["instagram"] === "string" ? payload["instagram"] : null,
        tiktok: typeof payload["tiktok"] === "string" ? payload["tiktok"] : null,
        youtube: typeof payload["youtube"] === "string" ? payload["youtube"] : null,
        facebook: typeof payload["facebook"] === "string" ? payload["facebook"] : null,
        pinterest: typeof payload["pinterest"] === "string" ? payload["pinterest"] : null,
      };
    },
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    retry: 1,
  });

  useEffect(() => {
    if (isLoading || error) return;
    queryClient.setQueryData(["portal-publico-productos", slugNormalizado], rows);
  }, [queryClient, rows, slugNormalizado, isLoading, error]);

  const { data: colorTitulosRows = [] } = useQuery({
    queryKey: ["catalogo-color-titulos-publico", slugNormalizado],
    enabled: !slugReservado,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("obtener_identidad_visual_catalogo_publico", { _slug: slugNormalizado });
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
  });
  const colorTitulosRow = colorTitulosRows[0];
  const colorFondo = /^#[0-9a-fA-F]{6}$/.test(colorTitulosRow?.color_fondo ?? "") ? colorTitulosRow?.color_fondo ?? "#F3F5F7" : "#F3F5F7";
  const colorFondoProductos = /^#[0-9a-fA-F]{6}$/.test(colorTitulosRow?.color_fondo_productos ?? "") ? colorTitulosRow?.color_fondo_productos ?? "#FFFFFF" : "#FFFFFF";
  const colorTitulos = /^#[0-9a-fA-F]{6}$/.test(colorTitulosRow?.color_titulos ?? "") ? colorTitulosRow?.color_titulos ?? "#19364D" : "#19364D";
  const colorCategorias = /^#[0-9a-fA-F]{6}$/.test(colorTitulosRow?.color_categorias ?? colorTitulosRow?.color_acento ?? "") ? colorTitulosRow?.color_categorias ?? colorTitulosRow?.color_acento ?? "#668A9C" : "#668A9C";
  const colorColecciones = /^#[0-9a-fA-F]{6}$/.test(colorTitulosRow?.color_colecciones ?? "") ? colorTitulosRow?.color_colecciones ?? "#98713D" : colorCategorias;
  const colorTextoPortada = colorTextoContraste(colorTitulos);
  const plantillaActiva = resolverCatalogoPlantilla((colorTitulosRow as unknown as Record<string, unknown> | undefined)?.["plantilla_id"]);
  const config = rows[0] ?? null;
  const coordenadasMapa = config?.mapa_google_url?.match(/!2m2!1d(-?\d+(?:\.\d+)?)!2d(-?\d+(?:\.\d+)?)/);
  const destinoGoogleMaps = coordenadasMapa
    ? `${coordenadasMapa[1]},${coordenadasMapa[2]}`
    : config?.direccion_contacto || config?.nombre_publico || slugNormalizado;
  // La portada se consulta de forma independiente para que no dependa de que
  // existan productos publicados ni de que el RPC del catálogo devuelva filas.
  const { data: portadaPublica } = useQuery({
    queryKey: ["catalogo-portada-publica", slugNormalizado],
    enabled: !slugReservado,
    // El loader ya entrega la configuración de portada en el HTML inicial.
    // Se usa como semilla para evitar mostrar el diseño alternativo mientras llega el RPC.
    initialData: config ? {
      frase_portada: config.frase_portada,
      imagenes_portada: config.imagenes_portada,
      intervalo_portada_segundos: config.intervalo_portada_segundos,
    } : undefined,
    // El loader ya obtuvo esta configuración en la misma navegación; considérala fresca
    // durante staleTime para evitar repetir inmediatamente el RPC al hidratar el catálogo.
    initialDataUpdatedAt: Date.now(),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("obtener_configuracion_portada_publica", { _slug: slugNormalizado });
      if (error) {
        console.error("[Catálogo público] No se pudo cargar la configuración de portada:", error);
        return null;
      }
      const resultado = Array.isArray(data) ? data[0] : data;
      return resultado && typeof resultado === "object" ? resultado as {
        frase_portada?: string | null;
        imagenes_portada?: unknown;
        intervalo_portada_segundos?: number | null;
      } : null;
    },
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
  const { data: campanaBarra } = useQuery({
    queryKey: ["catalogo-campana-barra", slugNormalizado],
    enabled: !slugReservado,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("obtener_campana_barra_publica", { _slug: slugNormalizado });
      if (error) {
        console.error("[Catálogo público] No se pudo cargar la configuración de campañas y nieve:", error);
        return { campanas: [], nieveNavidad: false };
      }
      const resultado = Array.isArray(data) ? data[0] : data;
      const payload = resultado && typeof resultado === "object" ? resultado as Record<string, unknown> : {};
      const raw = Array.isArray(payload["campanas"]) ? payload["campanas"] : [];
      return {
        campanas: raw.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item)),
        nieveNavidad: payload["nieveNavidad"] === true || payload["nieve_navidad"] === true,
      };
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
  const campanasVigentes = useMemo(() => (campanaBarra?.campanas ?? []).filter((campana) => {
    const inicio = typeof campana["inicio"] === "string" && campana["inicio"].trim() ? new Date(campana["inicio"]).getTime() : Number.NEGATIVE_INFINITY;
    const fin = typeof campana["fin"] === "string" && campana["fin"].trim() ? new Date(campana["fin"]).getTime() : Number.POSITIVE_INFINITY;
    const fechasValidas = (inicio === Number.NEGATIVE_INFINITY || Number.isFinite(inicio))
      && (fin === Number.POSITIVE_INFINITY || Number.isFinite(fin)) && inicio <= fin;
    return campana["activa"] === true && fechasValidas && Date.now() >= inicio && Date.now() <= fin;
  }), [campanaBarra?.campanas]);
  const [indiceCampanaVisible, setIndiceCampanaVisible] = useState(0);
  useEffect(() => {
    setIndiceCampanaVisible(0);
  }, [slugNormalizado, campanasVigentes.length]);
  useEffect(() => {
    if (campanasVigentes.length < 2) return;
    const campanaActual = campanasVigentes[indiceCampanaVisible % campanasVigentes.length];
    const duracion = Math.min(120, Math.max(4, Number(campanaActual?.["duracionCampana"] ?? campanaActual?.["intervaloCambio"] ?? 12))) * 1000;
    const timeout = window.setTimeout(() => {
      setIndiceCampanaVisible((indice) => (indice + 1) % campanasVigentes.length);
    }, duracion);
    return () => window.clearTimeout(timeout);
  }, [campanasVigentes, indiceCampanaVisible]);
  const campanaBarraActiva = campanasVigentes.length
    ? campanasVigentes[indiceCampanaVisible % campanasVigentes.length]
    : null;
  const campanaActiva = Boolean(campanaBarraActiva);
  const [mostrarTextoCampana, setMostrarTextoCampana] = useState(false);
  useEffect(() => {
    setMostrarTextoCampana(false);
    if (!campanaBarraActiva) return;
    const duracion = Math.min(120, Math.max(4, Number(campanaBarraActiva["duracionCampana"] ?? campanaBarraActiva["intervaloCambio"] ?? 12)));
    const pausa = Math.min(duracion - 1, Math.max(0, Number(campanaBarraActiva["pausaIngresoTexto"] ?? campanaBarraActiva["duracionAnimacion"] ?? 2)));
    const timeout = window.setTimeout(() => setMostrarTextoCampana(true), pausa * 1000);
    return () => window.clearTimeout(timeout);
  }, [campanaBarraActiva, indiceCampanaVisible]);
  useEffect(() => { setLogoError(false); }, [slugNormalizado, config?.logo_url]);
  const mensajePedido = "Hola, quisiera solicitar este pedido a " + (config?.nombre_publico ?? "") + ":\n\n" + carrito.map((x) => x.cantidad + " x " + x.nombre + " (" + x.codigo + ")" + (x.talla ? " — Talla americana US " + x.talla : "") + (Object.values(x.opciones ?? {}).some(Boolean) ? " — Opciones: " + Object.entries(x.opciones ?? {}).filter(([,valor]) => Boolean(valor)).map(([id,valor]) => (x.opcionesNombres?.[id] ?? id) + ": " + valor).join(", ") : "") + (x.tipoEnvio ? " — " + (x.tipoEnvio === "rapido" ? "Envío rápido" : x.tipoEnvio === "fabricacion" ? "Hecho a pedido" : "Entrega por confirmar") + (x.fechaEntregaDesde && x.fechaEntregaHasta ? " (" + x.plazoEntrega + ", llegada estimada " + x.fechaEntregaDesde + " a " + x.fechaEntregaHasta + ")" : " (" + (x.plazoEntrega ?? "Por confirmar") + ")") : "") + (x.precio != null ? " — " + formatPrice(x.precio * x.cantidad, x.moneda ?? "PEN") : " — precio por confirmar")).join("\n") + "\n\n" + (carritoConPrecio ? "Total referencial: " + formatPrice(totalCarrito, carrito[0]?.moneda ?? "PEN") : "Por favor, confirmen los precios finales.");
  const productos = useMemo<Producto[]>(() => rows
    .filter((row) => row.producto_id && row.codigo && row.nombre && row.categoria)
    .map((row) => ({
      id: row.producto_id!,
      slug: row.producto_slug ?? row.producto_id!,
      codigo: row.codigo!,
      nombre: row.nombre!,
      categoria: row.categoria!,
      descripcion: row.descripcion_producto ?? "",
      imagen: row.imagen_principal_url,
      videoUrl: row.video_url,
      aurumRenderUrl: row.aurum_render_url,
      galeria: Array.isArray(row.galeria) ? row.galeria.filter((item): item is string => typeof item === "string") : [],
      precioDesde: row.precio_desde,
      moneda: row.moneda ?? "PEN",
      destacado: Boolean(row.destacado),
      metalPrincipal: row.metal_principal,
      pesoGramos: row.peso_gramos,
      piedras: row.piedras,
      medidas: row.medidas,
      talla: row.talla,
      tecnica: row.tecnica,
      acabado: row.acabado,
      disponibilidad: row.disponibilidad,
      tiempoFabricacionDias: row.tiempo_fabricacion_dias,
      fichaTecnicaUrl: row.ficha_tecnica_url,
      mostrarPrecio: row.mostrar_precio,
      mostrarFichaTecnica: row.mostrar_ficha_tecnica,
    })), [rows]);

  useEffect(() => {
    if (isLoading || error || !config) return;
    const productosPublicados = new Map<string, Producto>();
    for (const producto of productos) productosPublicados.set(producto.id, producto);
    setCarrito((actual) => actual.flatMap((linea) => {
      const producto = productosPublicados.get(linea.id);
      if (!producto) return [];
      return [{
        ...linea,
        slug: producto.slug,
        codigo: producto.codigo,
        nombre: producto.nombre,
        precio: producto.mostrarPrecio ? producto.precioDesde : null,
        moneda: producto.moneda,
        imagen: producto.imagen,
      }];
    }));
  }, [isLoading, error, config, productos]);

  const categorias = useMemo(
    () => ["Todos", ...new Set(productos.map((producto) => producto.categoria))],
    [productos],
  );
  const productosPorCategoria = useMemo(() => {
    const porCategoria = new Map<string, Producto>();
    for (const producto of productos) {
      const categoriaPrincipal = separarCategoriaProducto(producto.categoria).principal;
      if (!categoriaPrincipal) continue;
      const clave = normalizarSlugCategoria(categoriaPrincipal);
      if (!porCategoria.has(clave)) {
        porCategoria.set(clave, { ...producto, categoria: nombreCategoriaPublica(categoriaPrincipal) });
      }
    }
    return Array.from(porCategoria.values());
  }, [productos]);
  const copiasCarruselCategorias = productosPorCategoria.length > 3 ? 5 : 1;
  const moverCategoria = (direccion: -1 | 1) => {
    const track = carruselCategoriasRef.current;
    const total = productosPorCategoria.length;
    if (!track || total < 2) return;
    const indiceActual = indiceCategoriaActiva % total;
    const targetLogico = indiceActual + direccion;
    const targetIndex = copiasCarruselCategorias > 1
      ? indiceCategoriaActiva + direccion
      : Math.max(0, Math.min(total - 1, targetLogico));
    const card = track.querySelector<HTMLElement>("[data-category-index=\"" + targetIndex + "\"]");
    if (!card) return;
    const trackRect = track.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    track.scrollTo({
      left: track.scrollLeft + cardRect.left + cardRect.width / 2 - (trackRect.left + track.clientWidth / 2),
      behavior: "smooth",
    });
    setIndiceCategoriaActiva(targetIndex);
  };
  const categoriaAnteriorHandlers = usePressAndHold(() => moverCategoria(-1));
  const categoriaSiguienteHandlers = usePressAndHold(() => moverCategoria(1));
  const { data: portadasCategorias = [] } = useQuery({
    queryKey: ["catalogo-categorias-portadas-publicas", slugNormalizado],
    enabled: Boolean(slugNormalizado),
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("obtener_portadas_categorias_publicas", { _slug: slugNormalizado });
      if (error) throw error;
      return (Array.isArray(data) ? data : []).filter((item): item is { categoria_slug: string; imagen_portada_url: string } =>
        item && typeof item.categoria_slug === "string" && typeof item.imagen_portada_url === "string" && Boolean(item.imagen_portada_url.trim())
      );
    },
    staleTime: 60_000,
  });
  const portadasCategoriasPorSlug = useMemo(
    () => new Map(portadasCategorias.map((item) => [item.categoria_slug, item.imagen_portada_url])),
    [portadasCategorias],
  );
  useEffect(() => {
    const track = carruselCategoriasRef.current;
    if (!track || productosPorCategoria.length < 2) return;
    const centerActiveCard = () => {
      const cards = Array.from(track.querySelectorAll<HTMLElement>("[data-category-card]"));
      const trackRect = track.getBoundingClientRect();
      const center = trackRect.left + track.clientWidth / 2;
      let nearestIndex = 0;
      let nearestDistance = Number.POSITIVE_INFINITY;
      cards.forEach((card, index) => {
        const rect = card.getBoundingClientRect();
        const distance = Math.abs(rect.left + rect.width / 2 - center);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearestIndex = index;
        }
      });
      const activeCard = cards[nearestIndex];
      if (!activeCard) return;
      let renderIndex = Number(activeCard.dataset["categoryIndex"] ?? nearestIndex);
      const total = productosPorCategoria.length;
      if (renderIndex < total * 2 || renderIndex >= total * 3) {
        const equivalentIndex = renderIndex < total * 2 ? renderIndex + total : renderIndex - total;
        const equivalentCard = cards.find((card) => Number(card.dataset["categoryIndex"]) === equivalentIndex);
        if (equivalentCard) {
          const equivalentRect = equivalentCard.getBoundingClientRect();
          const delta = equivalentRect.left + equivalentRect.width / 2 - center;
          track.scrollTo({ left: track.scrollLeft + delta, behavior: "instant" });
          renderIndex = equivalentIndex;
        }
      }
      setIndiceCategoriaActiva(renderIndex);
    };
    track.addEventListener("scrollend", centerActiveCard);
    const frame = window.requestAnimationFrame(() => {
      const cards = Array.from(track.querySelectorAll<HTMLElement>("[data-category-card]"));
      const total = productosPorCategoria.length;
      const initialIndex = copiasCarruselCategorias > 1
        ? total * 2 + Math.min(2, total - 1)
        : Math.floor(total / 2);
      const initialCard = cards[initialIndex];
      if (!initialCard) return;
      const trackRect = track.getBoundingClientRect();
      const cardRect = initialCard.getBoundingClientRect();
      track.scrollLeft += cardRect.left + cardRect.width / 2 - (trackRect.left + track.clientWidth / 2);
      setIndiceCategoriaActiva(initialIndex);
    });
    return () => {
      window.cancelAnimationFrame(frame);
      track.removeEventListener("scrollend", centerActiveCard);
    };
  }, [productosPorCategoria, slugNormalizado, copiasCarruselCategorias]);
  const { data: portadasColeccionesPublicas = [], isLoading: cargandoColeccionesPublicas } = useQuery({
    queryKey: ["catalogo-colecciones-publicas", slugNormalizado],
    enabled: !slugReservado,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("obtener_portadas_colecciones_publicas", { _slug: slugNormalizado });
      if (error) {
        console.error("[Catálogo público] No se pudieron cargar las colecciones:", error);
        return [] as { coleccion_slug: string; coleccion_nombre: string; imagen_portada_url: string | null }[];
      }
      const raw = Array.isArray(data) ? data : [];
      return raw.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
        .filter((item) => typeof item["coleccion_slug"] === "string" && typeof item["coleccion_nombre"] === "string")
        .map((item) => ({
          coleccion_slug: item["coleccion_slug"] as string,
          coleccion_nombre: item["coleccion_nombre"] as string,
          imagen_portada_url: typeof item["imagen_portada_url"] === "string" ? item["imagen_portada_url"] as string : null,
        }));
    },
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
  const colecciones = useMemo(() => {
    const map = new Map<string, { nombre: string; imagen: string | null }>();
    for (const item of portadasColeccionesPublicas) {
      map.set(item.coleccion_slug, { nombre: item.coleccion_nombre, imagen: item.imagen_portada_url });
    }
    for (const row of rows) {
      if (!row.coleccion_slug || !row.coleccion_nombre) continue;
      const existente = map.get(row.coleccion_slug);
      const imagenFallback = row.coleccion_imagen_portada_url ?? null;
      if (!existente) {
        map.set(row.coleccion_slug, { nombre: row.coleccion_nombre, imagen: imagenFallback });
      } else if (!existente.imagen && imagenFallback) {
        map.set(row.coleccion_slug, { ...existente, imagen: imagenFallback });
      }
    }
    return Array.from(map.entries()).map(([slug, item]) => {
      const slugNormalizadoColeccion = normalizarSlugCategoria(slug);
      const nombreVisible = slugNormalizadoColeccion.startsWith("co-raices-colombian")
        ? "Raíces Colombianas"
        : item.nombre;
      return [slug, nombreVisible, item.imagen] as const;
    });
  }, [portadasColeccionesPublicas, rows]);

  const productosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const unique = new Map<string, Producto>();
    for (const producto of productos) if (!unique.has(producto.id)) unique.set(producto.id, producto);
    return Array.from(unique.values()).filter((producto) =>
      (!q || [producto.nombre, producto.codigo, producto.categoria, producto.descripcion, producto.metalPrincipal ?? "", producto.piedras ?? ""].join(" ").toLowerCase().includes(q))
      && (categoria === "Todos" || producto.categoria === categoria),
    );
  }, [busqueda, categoria, productos]);

  const sugerenciasBusqueda = useMemo(() => {
    const q = busqueda.trim().toLocaleLowerCase("es-PE");
    if (q.length < 2) return [];
    return productos.filter((producto) =>
      [producto.nombre, producto.codigo, producto.categoria, producto.descripcion, producto.metalPrincipal ?? "", producto.piedras ?? ""]
        .join(" ")
        .toLocaleLowerCase("es-PE")
        .includes(q),
    ).slice(0, 5);
  }, [busqueda, productos]);

  const ejecutarBusqueda = (event: { preventDefault: () => void }) => {
    event.preventDefault();
    document.getElementById("productos-catalogo")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const destacado = productos.find((producto) => producto.destacado) ?? productos[0] ?? null;
  const imagenesPortada = useMemo(() => {
    const imagenesIniciales = portadaPublica?.imagenes_portada ?? config?.imagenes_portada;
    return Array.isArray(imagenesIniciales)
      ? imagenesIniciales.filter((url): url is string => typeof url === "string" && /^https?:\/\//i.test(url)).slice(0, 10)
      : [];
  }, [portadaPublica?.imagenes_portada, config?.imagenes_portada]);
  const imagenesPortadaDisponibles = useMemo(
    () => imagenesPortada.filter((url) => !imagenesPortadaFallidas.includes(url)),
    [imagenesPortada, imagenesPortadaFallidas],
  );
  const imagenPortadaActiva = imagenesPortadaDisponibles.length
    ? imagenesPortadaDisponibles[indicePortada % imagenesPortadaDisponibles.length]
    : null;
  const registrarErrorImagenPortada = (url: string) => {
    setImagenesPortadaFallidas((actuales) => actuales.includes(url) ? actuales : [...actuales, url]);
    setIndicePortada(0);
    setPortadaVisible(true);
  };
  useEffect(() => {
    setImagenesPortadaFallidas([]);
    setIndicePortada(0);
    setPortadaVisible(true);
  }, [imagenesPortada]);
  useEffect(() => {
    const track = carruselEnlacesRef.current;
    if (!track || enlacesCarruselPublicos.length < 2) return;

    // Las tres copias permiten recorrer el carrusel sin alcanzar un extremo visible.
    let recenterFrame = 0;
    const cardsIniciales = Array.from(track.querySelectorAll<HTMLElement>("[data-carousel-card]"));
    const totalOriginal = enlacesCarruselPublicos.length;
    const tarjetaInicial = cardsIniciales[totalOriginal];
    if (tarjetaInicial) {
      track.scrollLeft = tarjetaInicial.offsetLeft - (track.clientWidth - tarjetaInicial.clientWidth) / 2;
    }
    const recentrarBucle = () => {
      const cardsActuales = Array.from(track.querySelectorAll<HTMLElement>("[data-carousel-card]"));
      const center = track.getBoundingClientRect().left + track.clientWidth / 2;
      const current = cardsActuales.reduce((best, card, index) => {
        const rect = card.getBoundingClientRect();
        const distance = Math.abs(rect.left + rect.width / 2 - center);
        return distance < best.distance ? { index, distance } : best;
      }, { index: 0, distance: Number.POSITIVE_INFINITY }).index;
      const mitad = Math.floor(current / totalOriginal);
      if (mitad !== 1) {
        const originalIndex = Number(cardsActuales[current]?.dataset["carouselIndex"] ?? 0);
        const equivalent = cardsActuales[totalOriginal + originalIndex];
        if (equivalent) {
          track.scrollLeft += equivalent.getBoundingClientRect().left + equivalent.clientWidth / 2 - center;
        }
      }
      const centered = Array.from(track.querySelectorAll<HTMLElement>("[data-carousel-card]")).reduce((best, card, index) => {
        const rect = card.getBoundingClientRect();
        const distance = Math.abs(rect.left + rect.width / 2 - center);
        return distance < best.distance ? { index, distance } : best;
      }, { index: 0, distance: Number.POSITIVE_INFINITY }).index;
      setIndiceCarrusel(Number(cardsActuales[centered]?.dataset["carouselIndex"] ?? 0));
    };
    const handleScrollEnd = () => {
      if (recenterFrame) window.cancelAnimationFrame(recenterFrame);
      recenterFrame = window.requestAnimationFrame(recentrarBucle);
    };
    track.addEventListener("scrollend", handleScrollEnd);

    let timer = 0;
    let frame = 0;
    let inicioAnimacion = 0;
    let inicioScroll = track.scrollLeft;
    let destinoScroll = track.scrollLeft;
    let pausado = false;

    const cards = () => Array.from(track.querySelectorAll<HTMLElement>("[data-carousel-card]"));
    const pasoTarjeta = () => {
      const items = cards();
      const primera = items[0];
      const segunda = items[1];
      if (primera && segunda) {
        const paso = segunda.getBoundingClientRect().left - primera.getBoundingClientRect().left;
        if (paso > 0) return paso;
      }
      return primera?.getBoundingClientRect().width ?? 0;
    };
    const animar = (timestamp: number) => {
      if (!inicioAnimacion) inicioAnimacion = timestamp;
      const progreso = Math.min((timestamp - inicioAnimacion) / 1200, 1);
      const suavizado = 0.5 - Math.cos(Math.PI * progreso) / 2;
      track.scrollLeft = inicioScroll + (destinoScroll - inicioScroll) * suavizado;
      if (progreso < 1) frame = window.requestAnimationFrame(animar);
      else frame = 0;
    };
    const actualizarIndice = (posicion: number) => {
      const items = cards();
      if (!items.length) return;
      const index = items.reduce((best, card, current) => {
        const cardPosition = card.offsetLeft;
        const distance = Math.abs(cardPosition - posicion);
        return distance < best.distance ? { index: current, distance } : best;
      }, { index: 0, distance: Number.POSITIVE_INFINITY }).index;
      setIndiceCarrusel(index);
    };
    const avanzar = () => {
      if (pausado || document.hidden) return;
      const paso = pasoTarjeta();
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      if (paso <= 0 || maxScroll <= 1) return;

      // Carrusel circular: al llegar al final, vuelve al inicio y continúa avanzando.
      if (track.scrollLeft >= maxScroll - 2) {
        track.scrollLeft = 0;
        inicioScroll = 0;
      } else {
        inicioScroll = track.scrollLeft;
      }
      destinoScroll = Math.min(maxScroll, inicioScroll + paso);
      inicioAnimacion = 0;
      if (frame) window.cancelAnimationFrame(frame);
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        track.scrollLeft = destinoScroll;
        frame = 0;
      } else {
        frame = window.requestAnimationFrame(animar);
      }
      actualizarIndice(destinoScroll);
    };
    const pausar = () => {
      pausado = true;
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      inicioAnimacion = 0;
    };
    const reanudar = () => { pausado = false; };
    const alCambiarVisibilidad = () => {
      if (document.hidden) {
        pausar();
        videos.forEach((video) => video.pause());
      } else {
        reanudar();
        syncActiveVideo();
      }
    };

    // Solo el vídeo de la tarjeta más cercana al centro puede reproducirse.
    const cardsWithVideos = cards().filter((card) => card.querySelector("video"));
    const videos = cardsWithVideos.map((card) => card.querySelector("video")!);
    const pauseOthers = (active: HTMLVideoElement | null) => {
      videos.forEach((video) => {
        if (video !== active) {
          video.pause();
          const card = video.closest<HTMLElement>("[data-carousel-card]");
          const trackRect = track.getBoundingClientRect();
          const cardRect = card?.getBoundingClientRect();
          const distance = cardRect
            ? Math.abs(cardRect.left + cardRect.width / 2 - (trackRect.left + trackRect.width / 2))
            : Number.POSITIVE_INFINITY;
          // Mantener metadatos de las tarjetas cercanas listos sin descargar todos los vídeos.
          video.preload = distance <= track.clientWidth * 1.25 ? "metadata" : "none";
        }
      });
      if (active && !document.hidden) {
        // Solo el vídeo visible/activo puede iniciar la descarga de sus datos.
        active.preload = "auto";
        active.muted = true;
        active.defaultMuted = true;
        active.playsInline = true;
        void active.play().catch(() => undefined);
      }
    };
    const syncActiveVideo = () => {
      const center = track.getBoundingClientRect().left + track.clientWidth / 2;
      const nearest = cardsWithVideos
        .map((card) => ({ card, distance: Math.abs(card.getBoundingClientRect().left + card.getBoundingClientRect().width / 2 - center) }))
        .sort((a, b) => a.distance - b.distance)[0];
      const active = nearest && nearest.distance < track.clientWidth * 0.48
        ? nearest.card.querySelector("video")
        : null;
      pauseOthers(active);
    };
    const handleVideoEnded = (event: Event) => {
      const current = event.currentTarget as HTMLVideoElement;
      const currentIndex = videos.indexOf(current);
      if (currentIndex < 0 || videos.length < 2) {
        current.currentTime = 0;
        void current.play().catch(() => undefined);
        return;
      }
      const nextIndex = (currentIndex + 1) % videos.length;
      const nextVideo = videos[nextIndex] ?? null;
      const nextCard = cardsWithVideos[nextIndex];
      if (!nextCard) return;
      const isWrapping = nextIndex === 0;
      const target = nextCard.offsetLeft - (track.clientWidth - nextCard.clientWidth) / 2;
      if (isWrapping) {
        // Reinicia el recorrido circular sin animar el retroceso por todas las tarjetas.
        track.scrollLeft = 0;
        pauseOthers(nextVideo);
      } else {
        track.scrollTo({ left: Math.max(0, target), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        pauseOthers(nextVideo);
      }
    };
    videos.forEach((video) => {
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      video.loop = false;
      video.addEventListener("ended", handleVideoEnded);
    });
    let videoSyncFrame = 0;
    const handleVideoScroll = () => {
      if (videoSyncFrame) return;
      videoSyncFrame = window.requestAnimationFrame(() => {
        videoSyncFrame = 0;
        syncActiveVideo();
      });
    };
    track.addEventListener("scroll", handleVideoScroll, { passive: true });
    const videoVisibilityObserver = typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver(() => syncActiveVideo(), { root: track, threshold: [0, 0.5, 0.75] })
      : null;
    cardsWithVideos.forEach((card) => videoVisibilityObserver?.observe(card));
    syncActiveVideo();

    track.addEventListener("pointerdown", pausar);
    track.addEventListener("pointerup", reanudar);
    track.addEventListener("pointercancel", reanudar);
    track.addEventListener("focusin", pausar);
    track.addEventListener("focusout", reanudar);
    track.addEventListener("touchstart", pausar, { passive: true });
    track.addEventListener("touchend", reanudar, { passive: true });
    document.addEventListener("visibilitychange", alCambiarVisibilidad);
    timer = window.setInterval(() => { if (!videos.length) avanzar(); }, 6500);

    return () => {
      window.clearInterval(timer);
      if (frame) window.cancelAnimationFrame(frame);
      if (recenterFrame) window.cancelAnimationFrame(recenterFrame);
      track.removeEventListener("scrollend", handleScrollEnd);
      videoVisibilityObserver?.disconnect();
      if (videoSyncFrame) window.cancelAnimationFrame(videoSyncFrame);
      track.removeEventListener("scroll", handleVideoScroll);
      videos.forEach((video) => {
        video.pause();
        video.removeEventListener("ended", handleVideoEnded);
      });
      track.removeEventListener("pointerdown", pausar);
      track.removeEventListener("pointerup", reanudar);
      track.removeEventListener("pointercancel", reanudar);
      track.removeEventListener("focusin", pausar);
      track.removeEventListener("focusout", reanudar);
      track.removeEventListener("touchstart", pausar);
      track.removeEventListener("touchend", reanudar);
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
    };
  }, [enlacesCarruselPublicos]);
  useEffect(() => {
    if (imagenesPortadaDisponibles.length < 2) return;
    const intervalo = Math.min(30, Math.max(2, Number(portadaPublica?.intervalo_portada_segundos ?? config?.intervalo_portada_segundos ?? 5)));
    let timer = 0;
    const avanzarPortada = () => {
      setPortadaVisible(false);
      timer = window.setTimeout(() => {
        setIndicePortada((actual) => (actual + 1) % imagenesPortadaDisponibles.length);
        setPortadaVisible(true);
        timer = window.setTimeout(avanzarPortada, intervalo * 1000);
      }, 280);
    };
    timer = window.setTimeout(avanzarPortada, intervalo * 1000);
    return () => window.clearTimeout(timer);
  }, [imagenesPortadaDisponibles, portadaPublica?.intervalo_portada_segundos, config?.intervalo_portada_segundos]);

  const whatsappHref = config?.whatsapp
    ? `https://wa.me/${config.whatsapp.replace(/\D/g, "")}`
    : null;

  const { catalogDomain } = Route.useRouteContext();
  const urlCatalogo = catalogUrl("/" + encodeURIComponent(slugNormalizado), catalogDomain);
  const nombreCatalogo = config?.nombre_publico?.trim() || "esta joyería";
  const mensajeCompartirCatalogo = [
    `💎 ¡Descubre el showroom digital de ${nombreCatalogo}!`,
    config?.descripcion_publica?.trim() || "Explora nuestras joyas y colecciones y encuentra esa pieza especial.",
    "Conoce nuestro catálogo aquí:",
    urlCatalogo,
    "¡Gracias por compartirlo! ✨",
  ].join("\n");
  const whatsappCompartirHref = "https://wa.me/?text=" + encodeURIComponent(mensajeCompartirCatalogo);

  const registrarCompartirCatalogo = async () => {
    try {
      await registrarInteraccionCatalogo("compartir");
    } catch (error) {
      console.error("[Catálogo público] No se pudo registrar la métrica de compartir:", error);
    }
  };

  const copiarEnlaceCatalogo = async () => {
    try {
      await navigator.clipboard.writeText(urlCatalogo);
      setEnlaceCopiado(true);
      window.setTimeout(() => setEnlaceCopiado(false), 2200);
      await registrarCompartirCatalogo();
    } catch (error) {
      console.error("[Catálogo público] No se pudo copiar el enlace:", error);
      window.prompt("Copia el enlace del catálogo:", urlCatalogo);
    }
  };

  if (isLoading) {
    return <EstadoCatalogo titulo="Cargando catálogo…" texto="Estamos preparando la publicación de esta joyería." />;
  }

  if (slugReservado || error || !config) {
    return (
      <EstadoCatalogo
        titulo="Catálogo no disponible"
        texto="El enlace no corresponde a un catálogo público activo o la publicación todavía no está configurada."
      />
    );
  }

  if (plantillaActiva.id === "signature") {
    return (
      <CatalogoSignature
        config={config}
        productos={productosFiltrados}
        productosDestacados={productos.filter((producto) => producto.destacado).slice(0, 4)}
        colecciones={colecciones}
        imagenPortada={imagenPortadaActiva ?? null}
        busqueda={busqueda}
        onBusquedaChange={setBusqueda}
        cantidadCarrito={cantidadCarrito}
        carrito={carrito}
        mensajePedido={mensajePedido}
        whatsappHref={whatsappHref}
        urlCatalogo={urlCatalogo}
        colorFondo={colorFondo}
        colorTitulos={colorTitulos}
        colorCategorias={colorCategorias}
        colorColecciones={colorColecciones}
      />
    );
  }

  return (
    <main data-catalogo-plantilla={plantillaActiva.id} className="catalogo-tipografia-premium min-h-screen text-[#1f1b18]" style={{ backgroundColor: colorFondo }}>
      {/* AURUM SIGNATURE · EDITORIAL */}
      {!embed && campanaBarra?.nieveNavidad ? <CatalogoNieve /> : null}
      {!embed && (campanaActiva || Object.values(redesSocialesPublicas).some((url) => typeof url === "string" && /^https?:\/\//i.test(url.trim()))) ? (
        <div
          className={"relative z-[70] min-h-9 overflow-hidden text-white " + (campanaActiva ? "bg-transparent" : "bg-[#087d66]")}
          aria-label={campanaActiva ? "Campaña promocional y redes sociales" : "Redes sociales"}
        >
          {campanaActiva && campanaBarraActiva ? (
            <>
              <style>{'@keyframes catalogo-campana-fondo{0%{opacity:0}5%{opacity:1}95%{opacity:1}100%{opacity:0}}.catalogo-campana-fondo{animation:catalogo-campana-fondo ease-in-out 0s 1 forwards}@media(prefers-reduced-motion:reduce){.catalogo-campana-fondo{animation:none!important;opacity:1!important}}'}</style>
              <div aria-hidden="true" className="catalogo-campana-fondo pointer-events-none absolute inset-0" style={{ backgroundImage: 'linear-gradient(90deg, ' + (typeof campanaBarraActiva["colorInicio"] === "string" && /^#[0-9a-f]{6}$/i.test(campanaBarraActiva["colorInicio"]) ? campanaBarraActiva["colorInicio"] : "#087d66") + " 0%, " + (typeof campanaBarraActiva["colorFin"] === "string" && /^#[0-9a-f]{6}$/i.test(campanaBarraActiva["colorFin"]) ? campanaBarraActiva["colorFin"] : "#064e49") + " 100%)", animationDuration: Math.min(120, Math.max(4, Number(campanaBarraActiva["duracionCampana"] ?? campanaBarraActiva["intervaloCambio"] ?? 12))) + "s" }} />
            </>
          ) : null}
          <div className="relative z-10 mx-auto flex min-h-9 max-w-7xl items-center justify-between gap-3 px-4 sm:px-8">
            <nav className="relative z-10 flex shrink-0 items-center gap-2" aria-label="Redes sociales">
              {([
                ["facebook", "Facebook", Facebook],
                ["instagram", "Instagram", Instagram],
                ["tiktok", "TikTok", Music2],
                ["youtube", "YouTube", Youtube],
                ["pinterest", "Pinterest", Pin],
              ] as const).map(([key, label, Icon]) => {
                const href = redesSocialesPublicas[key]?.trim();
                if (!href || !/^https?:\/\//i.test(href)) return null;
                return (
                  <a
                    key={key}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    title={label}
                    className="grid size-7 place-items-center rounded-full text-white transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                  >
                    {key === "facebook" ? (
                      <svg viewBox="0 0 550 550" aria-hidden="true" className="size-[17px]">
                        <path
                          fill="white"
                          d="M238 2 L178 17 L136 37 L93 68 L58 105 L33 143 L9 203 L0 259 L2 311 L9 346 L24 388 L45 426 L68 456 L100 487 L131 509 L168 528 L207 540 L207 361 L151 358 L151 275 L207 272 L207 223 L213 184 L228 149 L253 123 L279 109 L316 101 L367 101 L402 107 L403 184 L361 184 L336 189 L318 203 L311 219 L309 273 L398 275 L382 359 L309 360 L311 547 L371 532 L413 512 L455 482 L491 444 L515 408 L539 350 L549 291 L547 237 L539 199 L515 141 L482 94 L444 58 L408 34 L350 10 L290 0 Z"
                        />
                      </svg>
                    ) : key === "tiktok" ? (
                      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[17px]" fill="currentColor">
                        <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.02 1.75 4.08 1.12 1.09 2.7 1.6 4.24 1.78v4.03c-1.44-.05-2.88-.35-4.2-.96-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.36 3.93-1.32 1.92-3.62 3.18-5.96 3.22-1.44.08-2.88-.31-4.09-1.09-2.01-1.29-3.39-3.56-3.55-5.95-.02-.5-.03-1.01.01-1.51.14-1.47.73-2.91 1.66-4.05 1.06-1.35 2.6-2.31 4.28-2.58.98-.18 1.98-.1 2.96.08.01 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.36-.63.41-1.11 1.05-1.34 1.77-.19.47-.13.99-.12 1.49.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.67 2.77-1.63.19-.33.4-.67.41-1.06.1-1.78.06-3.56.07-5.34.01-4.01-.01-8.02.02-12.03z" />
                      </svg>
                    ) : (
                      <Icon className="size-[17px] stroke-[2]" />
                    )}
                  </a>
                );
              })}
            </nav>
            {campanaActiva ? (() => {
              const mensaje = typeof campanaBarraActiva?.["mensaje"] === "string" ? campanaBarraActiva["mensaje"] : "";
              const enlace = typeof campanaBarraActiva?.["enlace"] === "string" && /^https:\/\//i.test(campanaBarraActiva["enlace"]) ? campanaBarraActiva["enlace"] : "";
              const duracionCampana = Math.min(120, Math.max(4, Number(campanaBarraActiva?.["duracionCampana"] ?? campanaBarraActiva?.["intervaloCambio"] ?? 12)));
              const pausaIngresoTexto = Math.min(duracionCampana - 1, Math.max(0, Number(campanaBarraActiva?.["pausaIngresoTexto"] ?? campanaBarraActiva?.["duracionAnimacion"] ?? 2)));
              const duracionAnimacionTexto = Math.max(1, duracionCampana - pausaIngresoTexto);
              const contenido = (
                <span className="relative z-10 flex min-h-9 items-center justify-center overflow-hidden px-3 text-center text-[9px] font-bold uppercase tracking-[.1em] text-white sm:text-xs sm:tracking-[.12em]">
                  {campanaBarraActiva?.["animacion"] !== false
                    ? (mostrarTextoCampana ? <span key={String(campanaBarraActiva?.["id"] ?? mensaje) + "-" + indiceCampanaVisible} className="catalogo-campana-texto block will-change-transform">{mensaje}</span> : null)
                    : mensaje}
                </span>
              );
              return (
                <div className="flex min-w-0 flex-1 items-center justify-center sm:absolute sm:inset-y-0 sm:left-1/2 sm:w-[min(62%,620px)] sm:-translate-x-1/2">
                  {campanaBarraActiva?.["animacion"] !== false ? (
                    <style>{'@keyframes catalogo-campana-secuencia{0%{transform:translate3d(0,120%,0);opacity:0}12%{transform:translate3d(0,0,0);opacity:1}84%{transform:translate3d(0,0,0);opacity:1}100%{transform:translate3d(0,-120%,0);opacity:0}}.catalogo-campana-texto{animation:catalogo-campana-secuencia ' + duracionAnimacionTexto + 's cubic-bezier(.22,1,.36,1) 0s 1 both}@media(prefers-reduced-motion:reduce){.catalogo-campana-texto{animation:none!important;opacity:1!important;transform:none!important}}'}</style>
                  ) : null}
                  {enlace ? <a className="w-full" href={enlace} target="_blank" rel="noopener noreferrer">{contenido}</a> : contenido}
                </div>
              );
            })() : null}
            <span className="w-7 shrink-0" aria-hidden="true" />
          </div>
        </div>
      ) : null}
      {!embed ? (
      <header className="relative z-[100] border-b border-white/30 bg-white/82 px-[clamp(10px,2vw,32px)] py-[clamp(7px,.7vw,12px)] shadow-[0_5px_24px_rgba(24,32,28,.06)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-[clamp(8px,1.2vw,20px)]">
          <div className="flex min-w-0 items-center gap-[clamp(7px,1vw,16px)]">
            <button type="button" onClick={() => setMenuMovilAbierto((open) => !open)} aria-label={menuMovilAbierto ? "Cerrar menú" : "Abrir menú"} aria-expanded={menuMovilAbierto} className="grid size-10 shrink-0 place-items-center rounded-full text-[#5c201f] hover:bg-[#8a6b36]/10 sm:hidden">{menuMovilAbierto ? <X className="size-6" /> : <Menu className="size-6" />}</button>
            <div className="relative flex min-w-0 flex-1 items-center justify-center gap-1 sm:flex-none sm:justify-start sm:gap-[clamp(7px,1vw,16px)]">
              {config.logo_url && !logoError ? (
                <CatalogoStorageImage draggable={false} onContextMenu={(event) => event.preventDefault()} onDragStart={(event) => event.preventDefault()} src={config.logo_url} alt={"Logotipo de " + config.nombre_publico} width={112} height={104} fit="contain" sizes="56px" className="h-[clamp(32px,3.1vw,52px)] w-[clamp(36px,3.4vw,56px)] shrink-0 object-contain object-center" onError={() => setLogoError(true)} />
              ) : null}
              <p className="min-w-0 max-w-full truncate text-[clamp(15px,1.35vw,25px)] font-normal leading-[1.1] tracking-[.018em] text-[#29251f]" style={{ fontFamily: '"Cormorant Garamond", Georgia, serif', fontWeight: 400, letterSpacing: "0", textTransform: "none" }} aria-label={config.nombre_publico}>
                {config.nombre_publico.toLocaleLowerCase("es-PE").replace(/(^|[\s&-])(\p{L})/gu, (_match, boundary, letter) => boundary + letter.toLocaleUpperCase("es-PE"))}
              </p>
            </div>
            <p className="pointer-events-none absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-baseline gap-[.32em] whitespace-nowrap text-[clamp(12px,.86vw,16px)] font-extrabold uppercase tracking-[.22em] sm:flex"><span className="font-black text-[#263746]">Showroom</span><span className="font-extrabold text-[#a88a50]">Digital</span></p>
          </div>
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
            <button type="button" onClick={() => void darMeGustaCatalogo()} disabled={meGustaEnviando} className="group inline-flex size-9 shrink-0 items-center justify-center gap-2 rounded-full border border-transparent bg-transparent p-0 text-[11px] font-medium tracking-[.015em] text-[#292724] transition-all duration-300 hover:border-[#d65a72]/25 hover:bg-[#d65a72]/[0.05] disabled:cursor-default sm:h-11 sm:w-auto sm:px-3" aria-label={meGustaActivo ? "Ya te gusta este catálogo" : "Me gusta este catálogo"} title={meGustaActivo ? "Gracias por tu apoyo" : "Me gusta"}><Heart className={meGustaActivo ? "size-[18px] scale-110 fill-[#e11d48] stroke-[#e11d48] drop-shadow-[0_1px_3px_rgba(225,29,72,.28)] transition-all duration-300 ease-out" : "size-[18px] fill-transparent stroke-[1.5] text-[#c84b61] transition-all duration-300 ease-out group-hover:scale-110"} /><span className="hidden sm:inline">{meGustaActivo ? "Te gusta" : "Me gusta"}</span></button>
            <button type="button" onClick={() => setCompartirAbierto(true)} className="group inline-flex size-9 shrink-0 items-center justify-center gap-2 rounded-full border border-transparent bg-transparent p-0 text-[11px] font-medium tracking-[.015em] text-[#292724] transition-all duration-300 hover:border-[#b89a62]/35 hover:bg-[#b89a62]/[0.05] sm:h-11 sm:w-auto sm:px-3.5" aria-label="Compartir catálogo"><Share2 className="size-[18px] stroke-[1.35] text-[#292724] transition-colors group-hover:text-[#927849]" /><span className="hidden sm:inline">Compartir</span></button>
            <button type="button" onClick={() => setCarritoAbierto(true)} className="group relative inline-flex size-9 shrink-0 items-center justify-center gap-2 rounded-full border border-transparent bg-transparent p-0 text-[11px] font-medium tracking-[.015em] text-[#292724] transition-all duration-300 hover:border-[#b89a62]/35 hover:bg-[#b89a62]/[0.05] sm:h-11 sm:w-auto sm:px-3.5" aria-label={"Carrito de compras, " + cantidadCarrito + " artículos"}><ShoppingBag className="size-[19px] stroke-[1.3] text-[#292724] transition-colors group-hover:text-[#927849]" /><span className="hidden sm:inline">Carrito</span>{cantidadCarrito > 0 ? <span className="absolute -right-0.5 -top-0.5 grid min-w-[17px] place-items-center rounded-full border border-[#fbfaf7] bg-[#263746] px-1 py-0.5 text-[9px] font-semibold leading-none text-white">{cantidadCarrito}</span> : null}</button>
          </div>
          {menuMovilAbierto ? <nav className="absolute inset-x-0 top-full z-[110] border-b border-[#1f1b1815] bg-white px-4 pb-3 shadow-[0_14px_28px_rgba(0,0,0,.14)] sm:hidden" aria-label="Menú principal">
            <a onClick={() => setMenuMovilAbierto(false)} href="#coleccion" className="block border-b border-[#1f1b1810] px-2 py-3 text-sm text-[#30271e]">Colección</a>
            <a onClick={() => setMenuMovilAbierto(false)} href="#signature-historia" className="block border-b border-[#1f1b1810] px-2 py-3 text-sm text-[#30271e]">Nuestra historia</a>
            {enlacesCarruselPublicos.length ? <a onClick={() => setMenuMovilAbierto(false)} href="#enlaces-carrusel" className="block border-b border-[#1f1b1810] px-2 py-3 text-sm text-[#30271e]">Inspiración</a> : null}
            <a onClick={() => setMenuMovilAbierto(false)} href="#preguntas-frecuentes" className="block border-b border-[#1f1b1810] px-2 py-3 text-sm text-[#30271e]">Preguntas frecuentes</a>
            {(modalidadesAtencion.presencial || modalidadesAtencion.virtual) ? <a onClick={() => { setMenuMovilAbierto(false); setPasoCita(1); setReservaCitaAbierta(true); }} href="#reservar-cita" className="flex items-center gap-2 border-b border-[#1f1b1810] px-2 py-3 text-sm font-semibold text-[#92713d]"><CalendarDays className="size-4" /> Reserva tu cita</a> : null}
            <a onClick={() => setMenuMovilAbierto(false)} href="#contacto" className="block border-b border-[#1f1b1810] px-2 py-3 text-sm text-[#30271e]">Contacto</a>
            <a href="/auth" className="mt-2 block rounded-xl border border-[#8a6b36]/30 px-3 py-3 text-sm font-semibold text-[#5c201f] transition-colors hover:bg-[#8a6b36]/10">Salir</a>
          </nav> : null}
        </div>
      </header>
      ) : null}


      {reservaCitaAbierta && !embed ? (() => {
        const hoy = new Date();
        const fechaMinima = [hoy.getFullYear(), String(hoy.getMonth() + 1).padStart(2, "0"), String(hoy.getDate()).padStart(2, "0")].join("-");
        const mensajeCita = [
          "💎 SOLICITUD DE CITA · " + nombreCatalogo,
          "",
          "Tipo de atención: " + (tipoCita === "presencial" ? "Visita en tienda" : "Asesoría virtual"),
          "Motivo: " + motivoCita,
          "Fecha solicitada: " + fechaCita,
          "Hora preferida: " + horaCita,
          "Nombre: " + nombreCita.trim(),
          "Teléfono: " + telefonoCita.trim(),
          "",
          "Esta es una solicitud de cita. Por favor, confirmen disponibilidad.",
          "Catálogo: " + urlCatalogo,
        ].join("\n");
        const telefonoWhatsApp = (config.whatsapp ?? "").replace(/\D/g, "");
        const enlaceSolicitud = telefonoWhatsApp
          ? "https://wa.me/" + telefonoWhatsApp + "?text=" + encodeURIComponent(mensajeCita)
          : null;
        const puedeContinuar = pasoCita === 1
          ? Boolean(tipoCita && motivoCita)
          : pasoCita === 2
            ? Boolean(fechaCita && fechaCita >= fechaMinima && horaCita)
            : pasoCita === 3
              ? Boolean(nombreCita.trim() && telefonoCita.trim())
              : Boolean(enlaceSolicitud);
        return (
          <div className="fixed inset-0 z-[220] flex items-center justify-center overflow-y-auto bg-[#171b18]/65 px-3 py-5 backdrop-blur-sm sm:px-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setReservaCitaAbierta(false); }}>
            <section id="reservar-cita" role="dialog" aria-modal="true" aria-labelledby="reserva-cita-titulo" className="my-auto w-full max-w-2xl overflow-hidden rounded-[28px] border border-[#c6a66b]/40 bg-[#fbfaf6] text-[#28251f] shadow-[0_28px_100px_rgba(0,0,0,.32)]">
              <div className="relative overflow-hidden border-b border-[#e8dfcf] bg-[#f5f0e6] px-5 py-5 text-[#29251f] sm:px-9 sm:py-7">
                <div className="pointer-events-none absolute -right-12 -top-20 size-64 rounded-full border border-[#b89a62]/20" />
                <div className="pointer-events-none absolute -right-4 -top-12 size-44 rounded-full border border-[#b89a62]/20" />
                <div className="relative flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-[.28em] text-[#9b8150]">Atención personalizada · {nombreCatalogo}</p>
                    <h2 id="reserva-cita-titulo" className="mt-2 font-display text-3xl leading-tight text-[#29251f] sm:text-4xl">Una cita. Un momento especial.</h2>
                  </div>
                  <button type="button" onClick={() => setReservaCitaAbierta(false)} aria-label="Cerrar reserva de cita" className="grid size-9 shrink-0 place-items-center rounded-full border border-[#cfc5b4] text-[#766b59] transition hover:bg-white/70"><X className="size-4" /></button>
                </div>
              </div>
              <div className="px-5 pb-6 pt-5 sm:px-9 sm:pb-8 sm:pt-7">
                <div className="mb-7 flex items-center gap-2" aria-label={"Paso " + pasoCita + " de 4"}>
                  <span className="shrink-0 text-xs font-semibold tabular-nums text-[#5f513b]">0{pasoCita} / 04</span>
                  <div className="grid flex-1 grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((paso) => <span key={paso} className={"h-1.5 rounded-full " + (paso <= pasoCita ? "bg-[#a8874e]" : "bg-[#e5e0d7]")} />)}
                  </div>
                </div>
                {pasoCita === 1 ? (
                  <div>
                    <h3 className="font-display text-2xl sm:text-3xl">Elige el tipo de cita</h3>
                    <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3">
                      {([{ value: "presencial", title: "Visita en tienda", detail: "Vive la experiencia en nuestra joyería.", icon: Store, enabled: modalidadesAtencion.presencial }, { value: "virtual", title: "Asesoría virtual", detail: "Conéctate con un especialista desde donde estés.", icon: Video, enabled: modalidadesAtencion.virtual }] as const).filter((opcion) => opcion.enabled).map((opcion) => {
                        const Icono = opcion.icon;
                        const activo = tipoCita === opcion.value;
                        return <button key={opcion.value} type="button" onClick={() => setTipoCita(opcion.value)} aria-pressed={activo} className={"relative flex min-h-[126px] flex-col items-start rounded-2xl border p-3 text-left transition-all duration-200 sm:min-h-[142px] sm:p-4 " + (activo ? "border-[#ad9058] bg-[#f7f0e2] shadow-[0_5px_18px_rgba(133,105,57,.10)]" : "border-[#e6e0d6] bg-white/75 hover:border-[#c9b58f] hover:bg-white")}>
                          <span className="flex w-full items-center justify-between">
                            <Icono className="size-6 text-[#9a7840] sm:size-7" strokeWidth={1.5} />
                            <span className={"grid size-[18px] place-items-center rounded-full border " + (activo ? "border-[#a8874e] bg-[#a8874e] text-white" : "border-[#cfc8bc] bg-transparent")}>{activo ? <span className="text-[11px] leading-none">✓</span> : null}</span>
                          </span>
                          <span className="mt-2 font-display text-[17px] leading-tight text-[#302b24] sm:text-xl">{opcion.title}</span>
                          <span className="mt-1 text-[11px] leading-[1.35] text-[#777168] sm:text-xs">{opcion.detail}</span>
                        </button>;
                      })}
                    </div>
                    <div className="mt-5">
                      <h4 className="font-display text-xl sm:text-2xl">¿Qué te gustaría descubrir?</h4>
                      <div className="mt-3 grid grid-cols-2 gap-2.5">
                        {([{ value: "Conocer anillos y alianzas", title: "Anillos y alianzas", icon: Gem }, { value: "Explorar joyas personalizadas", title: "Joyas personalizadas", icon: Sparkles }, { value: "Elegir un regalo", title: "Regalos", icon: Gift }, { value: "Consultar cuidado o reparación", title: "Cuidado y reparación", icon: Wrench }] as const).map((opcion) => {
                          const Icono = opcion.icon;
                          const activo = motivoCita === opcion.value;
                          return <button key={opcion.value} type="button" onClick={() => setMotivoCita(opcion.value)} aria-pressed={activo} className={"flex min-h-[48px] items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-all sm:min-h-[54px] sm:gap-3 sm:px-3 " + (activo ? "border-[#ad9058] bg-[#f7f0e2] shadow-[0_3px_12px_rgba(133,105,57,.08)]" : "border-[#e6e0d6] bg-white/75 hover:border-[#c9b58f] hover:bg-white")}>
                            <Icono className="size-5 shrink-0 text-[#9a7840]" strokeWidth={1.5} />
                            <span className="min-w-0 flex-1 font-display text-[13px] leading-tight text-[#302b24] sm:text-[15px]">{opcion.title}</span>
                            <span className={"grid size-4 shrink-0 place-items-center rounded-full border " + (activo ? "border-[#a8874e] bg-[#a8874e] text-white" : "border-[#cfc8bc]")}>{activo ? <span className="text-[9px] leading-none">✓</span> : null}</span>
                          </button>;
                        })}
                      </div>
                    </div>
                  </div>
                ) : null}
                {pasoCita === 2 ? (
                  <div>
                    <h3 className="font-display text-2xl sm:text-3xl">¿Cuándo te viene bien?</h3>
                    <p className="mt-1 text-sm text-[#777168]">Indica tu fecha y hora preferidas. La joyería confirmará la disponibilidad.</p>
                    <div className="mt-6 grid gap-4 sm:grid-cols-2">
                      <label className="block text-xs font-semibold text-[#514a40]">Fecha preferida<input type="date" min={fechaMinima} value={fechaCita} onChange={(event) => setFechaCita(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[#e0d9ce] bg-white px-3 text-sm outline-none focus:border-[#a8874e] focus:ring-2 focus:ring-[#a8874e]/15" /></label>
                      <label className="block text-xs font-semibold text-[#514a40]">Hora preferida<select value={horaCita} onChange={(event) => setHoraCita(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[#e0d9ce] bg-white px-3 text-sm outline-none focus:border-[#a8874e] focus:ring-2 focus:ring-[#a8874e]/15">{["09:00","10:00","11:00","12:00","13:00","14:00","15:00","16:00","17:00","18:00"].map((hora) => <option key={hora} value={hora}>{hora}</option>)}</select></label>
                    </div>
                    <div className="mt-5 rounded-xl border border-[#e8e0d2] bg-white p-4 text-xs leading-5 text-[#766e62]"><CalendarDays className="mr-2 inline size-4 text-[#a8874e]" /> Tu horario es una preferencia, no una reserva confirmada. El equipo te responderá para coordinar.</div>
                  </div>
                ) : null}
                {pasoCita === 3 ? (
                  <div>
                    <h3 className="font-display text-2xl sm:text-3xl">¿Cómo te contactamos?</h3>
                    <p className="mt-1 text-sm text-[#777168]">Déjanos tus datos para preparar tu atención.</p>
                    <div className="mt-6 grid gap-4">
                      <label className="block text-xs font-semibold text-[#514a40]">Nombre completo<input autoComplete="name" value={nombreCita} onChange={(event) => setNombreCita(event.target.value)} placeholder="Tu nombre" className="mt-2 min-h-12 w-full rounded-xl border border-[#e0d9ce] bg-white px-3 text-sm outline-none focus:border-[#a8874e] focus:ring-2 focus:ring-[#a8874e]/15" /></label>
                      <label className="block text-xs font-semibold text-[#514a40]">Tu teléfono / WhatsApp<input autoComplete="tel" type="tel" value={telefonoCita} onChange={(event) => setTelefonoCita(event.target.value)} placeholder="Ej. +51 999 999 999" className="mt-2 min-h-12 w-full rounded-xl border border-[#e0d9ce] bg-white px-3 text-sm outline-none focus:border-[#a8874e] focus:ring-2 focus:ring-[#a8874e]/15" /></label>
                    </div>
                  </div>
                ) : null}
                {pasoCita === 4 ? (
                  <div>
                    <h3 className="font-display text-2xl sm:text-3xl">Revisa tu solicitud</h3>
                    <p className="mt-1 text-sm text-[#777168]">Comprueba los detalles antes de enviarlos a la joyería.</p>
                    <dl className="mt-5 divide-y divide-[#e9e2d7] rounded-2xl border border-[#e5dfd5] bg-white px-4">
                      {[["Atención", tipoCita === "presencial" ? "Visita en tienda" : "Asesoría virtual"], ["Motivo", motivoCita], ["Fecha", fechaCita], ["Hora preferida", horaCita], ["Nombre", nombreCita.trim()], ["Teléfono", telefonoCita.trim()]].map(([etiqueta, valor]) => <div key={etiqueta} className="flex items-start justify-between gap-4 py-3 text-sm"><dt className="text-[#81796d]">{etiqueta}</dt><dd className="text-right font-medium text-[#302b24]">{valor}</dd></div>)}
                    </dl>
                    {!enlaceSolicitud ? <p className="mt-4 rounded-xl bg-[#f8eee8] p-3 text-xs leading-5 text-[#8a4b35]">Esta joyería todavía no tiene un WhatsApp configurado en su catálogo. Puedes volver al catálogo y utilizar sus datos de contacto.</p> : null}
                  </div>
                ) : null}
                <div className={"mt-6 flex gap-3 border-t border-[#e8e1d6] pt-4 " + (pasoCita === 1 ? "flex-col" : "items-center justify-between")}>
                  {pasoCita > 1 ? <button type="button" onClick={() => setPasoCita((paso) => Math.max(1, paso - 1))} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-[#6b6255] hover:bg-[#f1eee8]"><ChevronLeft className="size-4" /> Atrás</button> : null}
                  {pasoCita < 4 ? <button type="button" disabled={!puedeContinuar} onClick={() => setPasoCita((paso) => Math.min(4, paso + 1))} className={"inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#b99a5d] via-[#a8874e] to-[#98783f] px-6 text-xs font-bold tracking-[.14em] text-white shadow-[0_7px_18px_rgba(168,135,78,.22)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40 " + (pasoCita === 1 ? "w-full" : "min-w-[160px]")}>CONTINUAR <ArrowRight className="size-4" /></button> : enlaceSolicitud ? <a href={enlaceSolicitud} target="_blank" rel="noopener noreferrer" onClick={() => setReservaCitaAbierta(false)} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#b99a5d] via-[#a8874e] to-[#98783f] px-5 text-xs font-bold tracking-[.08em] text-white shadow-[0_7px_18px_rgba(168,135,78,.22)] transition hover:brightness-105"><MessageCircle className="size-4" /> ENVIAR SOLICITUD</a> : <button type="button" onClick={() => setReservaCitaAbierta(false)} className="min-h-12 rounded-full bg-[#a8874e] px-6 text-xs font-bold text-white">CERRAR</button>}
                </div>
              </div>
            </section>
          </div>
        );
      })() : null}

      {compartirAbierto && !embed ? (
        <div className="fixed inset-0 z-[180] flex items-center justify-center bg-[#17251f]/45 px-4 py-6 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCompartirAbierto(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="compartir-catalogo-titulo" className="w-full max-w-md rounded-[26px] border border-[#b89a62]/30 bg-[#fffefa] p-5 text-[#292724] shadow-[0_24px_80px_rgba(0,0,0,.22)] sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[.22em] text-[#9b8150]">Comparte nuestro showroom</p>
                <h2 id="compartir-catalogo-titulo" className="mt-1 font-display text-2xl text-[#203447]">Invita a descubrir {nombreCatalogo}</h2>
                <p className="mt-2 text-sm leading-6 text-[#77736d]">Envía el catálogo a tus amigos y familiares.</p>
              </div>
              <button type="button" onClick={() => setCompartirAbierto(false)} aria-label="Cerrar compartir" className="grid size-9 shrink-0 place-items-center rounded-full border border-[#b89a62]/25 hover:bg-[#f6f4ef]"><X className="size-4" /></button>
            </div>
            <div className="mt-5 rounded-2xl border border-[#e7dfd1] bg-[#f8f6f1] p-3.5">
              <p className="text-[9px] font-bold uppercase tracking-[.18em] text-[#9b8150]">Enlace del catálogo</p>
              <p className="mt-1 break-all text-sm font-medium text-[#263746]">{urlCatalogo}</p>
            </div>
            <button type="button" onClick={() => void copiarEnlaceCatalogo()} className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#b89a62]/40 bg-white px-4 py-3 text-sm font-semibold text-[#263746] transition hover:bg-[#f8f6f1]">
              <Share2 className="size-4" /> {enlaceCopiado ? "¡Enlace copiado!" : "Copiar enlace"}
            </button>
            <a href={whatsappCompartirHref} target="_blank" rel="noopener noreferrer" onClick={() => { void registrarCompartirCatalogo(); setCompartirAbierto(false); }} className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#168653] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#116d43]">
              <MessageCircle className="size-4" /> Compartir por WhatsApp
            </a>
            <p className="mt-3 text-center text-[10px] leading-5 text-[#8a8174]">El mensaje incluye el nombre de la joyería y el enlace directo a su showroom.</p>
          </section>
        </div>
      ) : null}

      {!embed ? (
      <div className="relative z-[70] min-h-[clamp(78px,6.2vw,112px)] border-b border-white/40 bg-[#faf9f6]/78 shadow-[0_8px_24px_rgba(24,32,28,.05)] backdrop-blur-xl">
        {cargandoColeccionesPublicas ? (
          <div aria-hidden="true" className="mx-auto flex max-w-[1440px] justify-center gap-5 overflow-hidden px-4 py-3.5 sm:gap-7 sm:px-8">
            {Array.from({ length: 8 }, (_, index) => <span key={index} className="flex w-[76px] shrink-0 flex-col items-center gap-2 sm:w-[82px]"><span className="size-[76px] rounded-full border-[3px] border-[#e7e0d5] bg-[#f5f1e9] sm:size-[82px]" /><span className="h-3 w-14 rounded bg-[#eee9e1]" /></span>)}
          </div>
        ) : colecciones.length ? (
        <nav aria-label="Explorar colecciones">
          <div className="mx-auto flex max-w-[1440px] items-start justify-center gap-[clamp(12px,1.45vw,28px)] overflow-x-auto px-[clamp(12px,2vw,32px)] py-[clamp(7px,.75vw,14px)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {colecciones.map(([collectionSlug, collectionName, collectionImage]) => {
              const esNavidena = /navidad|navideñ|nochebuena|christmas/i.test(collectionName);
              const colorAro = esNavidena ? "border-[#c62828] group-hover:border-[#a71919]" : "border-[#0b8063] group-hover:border-[#075d49]";
              return (
                <Link
                  key={collectionSlug}
                  to="/$slug/coleccion/$coleccion"
                  params={{ slug: slugNormalizado, coleccion: collectionSlug }}
                  search={embed ? { embed: true } : {}}
                  aria-label={"Explorar colección " + collectionName}
                  className="group flex w-[clamp(54px,4.3vw,82px)] shrink-0 flex-col items-center gap-1.5 text-center"
                >
                  <span className={"grid size-[clamp(54px,4.3vw,82px)] place-items-center rounded-full border-[clamp(2px,.16vw,3px)] bg-white p-[3px] shadow-[0_2px_10px_rgba(31,27,24,.08)] transition duration-300 group-hover:scale-[1.045] " + colorAro}>
                    <span className="grid size-full overflow-hidden rounded-full bg-[#f5f1e9]">
                      {collectionImage ? (
                        <CatalogoStorageImage
                          src={collectionImage}
                          alt={"Colección " + collectionName + " de " + config.nombre_publico}
                          width={152}
                          height={152}
                          sizes="82px"
                          quality={72}
                          loading="lazy"
                          decoding="async"
                          className="size-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                          onError={(event) => { event.currentTarget.style.display = "none"; }}
                        />
                      ) : (
                        <span className="grid size-full place-items-center"><Gem className="size-7 text-[#a48750]" /></span>
                      )}
                    </span>
                  </span>
                  <span className="line-clamp-2 w-full text-[clamp(8px,.58vw,11px)] font-semibold uppercase leading-[1.25] tracking-[.055em] text-[#292724] transition-colors group-hover:text-[#087d66]">
                    {collectionName}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
        ) : null}
      </div>

      ) : null}

      <section id="inicio" className="relative z-30 h-[clamp(360px,calc(100svh-230px),620px)] w-full overflow-visible border-b border-[#1f1b1815]" style={{ backgroundColor: imagenPortadaActiva ? colorTitulos : colorFondo, color: colorTitulos }}>
        {imagenPortadaActiva ? (
          <div className="group relative h-full min-h-0 w-full overflow-hidden" style={{ backgroundColor: colorTitulos }}>
            <CatalogoStorageImage
              src={imagenPortadaActiva}
              alt=""
              aria-hidden="true"
              width={1920}
              height={1080}
              responsive
              sizes="100vw"
              draggable={false}
              decoding="async"
              className="pointer-events-none absolute inset-0 size-full scale-110 object-cover object-center opacity-45 blur-2xl"
            />
            <CatalogoStorageImage
              draggable={false}
              onContextMenu={(event) => event.preventDefault()}
              onDragStart={(event) => event.preventDefault()}
              key={imagenPortadaActiva}
              src={imagenPortadaActiva}
              alt={"Portada panorámica de " + config.nombre_publico}
              width={1920}
              height={1080}
              responsive
              sizes="100vw"
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className={"absolute inset-0 size-full object-cover object-center will-change-transform transition-[opacity,transform] duration-1000 ease-in-out " + (portadaVisible ? "opacity-100" : "opacity-0")}
              onError={() => registrarErrorImagenPortada(imagenPortadaActiva)}
            />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ backgroundImage: "linear-gradient(90deg, " + colorTitulos + "D9 0%, " + colorTitulos + "70 52%, " + colorTitulos + "1A 100%)" }} />
            <div className="relative z-10 flex h-full w-full items-center px-[clamp(14px,4.5vw,86px)] pb-[clamp(72px,10vh,116px)] pt-[clamp(12px,2vw,32px)]">
              <div className="w-[clamp(300px,42vw,680px)] max-w-[min(88vw,680px)] rounded-[clamp(16px,1.4vw,26px)] border px-[clamp(15px,1.8vw,30px)] py-[clamp(13px,1.5vw,26px)] shadow-[0_18px_55px_rgba(0,0,0,.14)] backdrop-blur-[7px] drop-shadow-[0_2px_16px_rgba(0,0,0,.28)]" style={{ backgroundColor: colorTitulos, borderColor: colorColecciones, color: colorTextoPortada }}>
                {config.texto_superior_portada?.trim() ? <p className="text-[10px] font-bold uppercase tracking-[.25em] opacity-85 sm:text-xs sm:tracking-[.32em]">{config.texto_superior_portada}</p> : null}
                <h1 className="mx-auto mt-[clamp(8px,1vw,16px)] max-w-2xl break-words text-center font-display text-[clamp(1.65rem,3.35vw,4rem)] leading-[1.04] tracking-tight">{config.frase_portada?.trim() || portadaPublica?.frase_portada?.trim() || "Joyas hechas para quedarse."}</h1>
                {config.descripcion_publica?.trim() ? (
                  <p className="mt-[clamp(10px,1.25vw,20px)] max-w-xl font-sans text-[clamp(.72rem,.82vw,1rem)] italic leading-[1.65] opacity-90">{config.descripcion_publica}</p>
                ) : (
                  <p className="mt-5 max-w-xl font-sans text-sm leading-7 opacity-90 sm:text-base">
                    Explora los modelos publicados por {config.nombre_publico} y solicita una propuesta personalizada directamente con el taller.
                  </p>
                )}
              </div>
            </div>
            {imagenesPortada.length > 1 ? (
              <>
                <button type="button" onClick={() => { setPortadaVisible(false); window.setTimeout(() => { setIndicePortada(actual => (actual - 1 + imagenesPortada.length) % imagenesPortada.length); setPortadaVisible(true); }, 220); }} aria-label="Fotografía anterior" className="absolute left-4 top-1/2 z-20 hidden size-10 -translate-y-1/2 place-items-center rounded-full border border-white/50 bg-black/20 text-white shadow-sm backdrop-blur-md transition hover:bg-black/40 sm:grid sm:opacity-0 sm:group-hover:opacity-100">
                  <ChevronLeft className="size-7 stroke-[2.2]" />
                </button>
                <button type="button" onClick={() => { setPortadaVisible(false); window.setTimeout(() => { setIndicePortada(actual => (actual + 1) % imagenesPortada.length); setPortadaVisible(true); }, 220); }} aria-label="Fotografía siguiente" className="absolute right-4 top-1/2 z-20 hidden size-10 -translate-y-1/2 place-items-center rounded-full border border-white/50 bg-black/20 text-white shadow-sm backdrop-blur-md transition hover:bg-black/40 sm:grid sm:opacity-0 sm:group-hover:opacity-100">
                  <ChevronRight className="size-7 stroke-[2.2]" />
                </button>
              </>
            ) : null}
          </div>
        ) : (
          <div className="relative mx-auto grid h-full max-w-7xl content-center gap-7 overflow-y-auto px-5 py-6 sm:px-8 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:gap-8" style={{ color: colorTitulos }}>
            <div>
              {config.texto_superior_portada?.trim() ? <p className="text-[9px] font-bold uppercase tracking-[.22em] sm:text-[10px] sm:tracking-[.3em]" style={{ color: colorCategorias }}>{config.texto_superior_portada}</p> : null}
              <h1 className="mt-3 max-w-xl break-words font-display text-4xl leading-[1.08] tracking-tight sm:mt-4 sm:text-5xl">{config.frase_portada?.trim() || portadaPublica?.frase_portada?.trim() || "Joyas hechas para quedarse."}</h1>
              <p className="mt-5 max-w-xl font-sans text-sm leading-7 opacity-80 sm:text-base">{config.descripcion_publica?.trim() || "Explora los modelos publicados por " + config.nombre_publico + " y solicita una propuesta personalizada directamente con el taller."}</p>
            </div>
            <div className="group relative aspect-[4/3] w-full min-w-0 overflow-hidden rounded-[26px] border shadow-[0_24px_70px_-30px_rgba(39,30,19,0.35)] sm:rounded-[32px]" style={{ borderColor: colorCategorias + "55", backgroundColor: colorFondoProductos }}>
              {destacado?.imagen ? <CatalogoStorageImage draggable={false} onContextMenu={(event) => event.preventDefault()} onDragStart={(event) => event.preventDefault()} src={destacado.imagen} alt={destacado.nombre} width={1200} height={900} quality={76} responsive sizes="(max-width: 768px) 100vw, 50vw" loading="eager" fetchPriority="high" decoding="async" className="size-full object-cover transition-transform duration-1000 ease-out group-hover:scale-[1.02]" onError={(event) => { event.currentTarget.style.display = "none"; }} /> : <div className="grid size-full place-items-center bg-[radial-gradient(circle_at_50%_35%,rgba(180,145,75,.28),transparent_55%)]"><Sparkles className="size-12 text-[#8a6b36]" /></div>}
            </div>
          </div>
        )}
      <div className="absolute inset-x-0 bottom-[clamp(18px,5vh,58px)] z-[60] mx-auto w-[min(52vw,760px)] max-w-[calc(100%-32px)]">
        <form id="buscador-catalogo-portada" onSubmit={ejecutarBusqueda} role="search" aria-label={"Buscar en el catálogo de " + config.nombre_publico} className="group relative flex min-h-[58px] items-center gap-3 rounded-full border border-white/50 bg-white/[.24] p-1.5 pl-5 shadow-[0_18px_48px_rgba(7,24,21,.22),inset_0_1px_0_rgba(255,255,255,.72),inset_0_-1px_0_rgba(255,255,255,.16)] backdrop-blur-[26px] transition-all duration-500 hover:border-white/65 hover:bg-white/[.29] focus-within:border-[#e4cf9d]/90 focus-within:bg-white/[.34] focus-within:shadow-[0_20px_54px_rgba(7,24,21,.26),0_0_0_3px_rgba(220,194,135,.14),inset_0_1px_0_rgba(255,255,255,.8)]">
          <Search aria-hidden="true" className="size-[19px] shrink-0 text-[#31524a] drop-shadow-[0_1px_1px_rgba(255,255,255,.45)] sm:size-5" />
          <input
            type="search"
            value={busqueda}
            onChange={(event) => setBusqueda(event.target.value)}
            placeholder="Busca una joya, categoría o referencia…"
            aria-label="Buscar productos del catálogo"
            aria-controls="productos-catalogo"
            autoComplete="off"
            className="h-[clamp(34px,2.3vw,44px)] min-w-0 flex-1 bg-transparent text-[clamp(11px,.8vw,15px)] font-medium text-white outline-none placeholder:text-white placeholder:font-normal placeholder:opacity-100"
          />
          <button type="submit" aria-label="Ver resultados de búsqueda" className="grid size-11 shrink-0 place-items-center rounded-full border border-white/35 bg-[linear-gradient(145deg,rgba(29,91,77,.94),rgba(15,53,43,.96))] text-white shadow-[0_5px_16px_rgba(7,45,37,.3),inset_0_1px_0_rgba(255,255,255,.32)] transition-all duration-300 hover:scale-[1.045] hover:border-[#e5d09a]/70 hover:shadow-[0_7px_20px_rgba(7,45,37,.36),0_0_18px_rgba(225,202,147,.2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d6bd80] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent">
            <ArrowRight className="size-5" />
          </button>
        </form>
        {busqueda.trim().length >= 2 ? (
          <div className="absolute inset-x-2 top-[calc(100%+10px)] z-[70] max-h-[min(340px,48vh)] overflow-y-auto rounded-[20px] border border-white/55 bg-[#f8fbf8]/[.78] p-2 shadow-[0_22px_58px_rgba(12,32,27,.26),inset_0_1px_0_rgba(255,255,255,.8)] backdrop-blur-[28px] sm:inset-x-4">
            {sugerenciasBusqueda.length ? (
              <>
                <p className="px-3 pb-1 pt-2 text-[9px] font-bold uppercase tracking-[.16em] text-[#8a6b36]">Coincidencias</p>
                {sugerenciasBusqueda.map((producto) => (
                  <Link
                    key={producto.id}
                    to="/$slug/$producto"
                    params={{ slug: slugNormalizado, producto: producto.slug }}
                    search={embed ? { embed: true } : {}}
                    onClick={() => setBusqueda(producto.nombre)}
                    className="flex items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[#f7f4ef] focus-visible:bg-[#f7f4ef] focus-visible:outline-none"
                  >
                    <span className="size-11 shrink-0 overflow-hidden rounded-lg bg-[#f7f4ef]">
                      {producto.imagen ? <CatalogoStorageImage src={producto.imagen} alt={producto.nombre} width={64} height={64} sizes="64px" loading="lazy" decoding="async" fetchPriority="low" className="size-full object-contain p-1" quality={68} /> : <Gem className="m-3 size-5 text-[#a48750]" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-semibold text-[#29251f]">{producto.nombre}</span>
                      <span className="mt-0.5 block truncate text-[10px] text-[#81796f]">{producto.categoria} · Ref. {producto.codigo}</span>
                    </span>
                    <ArrowRight className="size-4 shrink-0 text-[#8a6b36]" />
                  </Link>
                ))}
              </>
            ) : (
              <p className="px-3 py-4 text-center text-xs text-[#81796f]">No encontramos coincidencias. Prueba con otro término.</p>
            )}
          </div>
        ) : null}
      </div>

      </section>

      <section id="coleccion" className="mx-auto max-w-[1600px] px-5 py-10 sm:px-8">
        <CatalogoColeccionesPublicas colecciones={colecciones} slug={slugNormalizado} colorColecciones={colorColecciones} />
        <section aria-labelledby="categorias-publicas-titulo" className="mb-12">
          <div className="mb-7 text-center">
            <h2 id="categorias-publicas-titulo" className="mt-2 font-display text-4xl" style={{ color: colorTitulos }}>Nuestras categorías</h2>
          </div>
          <div
            className="group/categorias relative isolate mx-auto w-full max-w-[1320px] [perspective:1800px] md:relative md:left-1/2 md:w-[min(100vw,1320px)] md:-translate-x-1/2"
          >
            <div
              ref={carruselCategoriasRef}
              className="snap-x snap-mandatory items-center gap-3 scroll-smooth pb-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-5 lg:gap-6"
              style={{ display: "flex", flexWrap: "nowrap", overflowX: "auto", overflowY: "hidden", paddingInline: "max(5%, calc((100% - 460px) / 2))", paddingBlock: "30px 28px", scrollPaddingInline: "max(5%, calc((100% - 460px) / 2))", WebkitOverflowScrolling: "touch" }}
              onScroll={(event) => { const track = event.currentTarget; const trackRect = track.getBoundingClientRect(); const center = trackRect.left + track.clientWidth / 2; const cards = Array.from(track.querySelectorAll<HTMLElement>("[data-category-card]")); let nearestIndex = 0; let nearestDistance = Number.POSITIVE_INFINITY; cards.forEach((card, index) => { const rect = card.getBoundingClientRect(); const distance = Math.abs(rect.left + rect.width / 2 - center); if (distance < nearestDistance) { nearestDistance = distance; nearestIndex = index; } }); setIndiceCategoriaActiva(Number(cards[nearestIndex]?.dataset["categoryIndex"] ?? nearestIndex)); }}
            >
              {Array.from({ length: copiasCarruselCategorias }, (_, copia) => productosPorCategoria.map((producto, index) => {
                const renderIndex = copia * productosPorCategoria.length + index;
                const totalCategorias = productosPorCategoria.length;
                const indiceActivoLogico = indiceCategoriaActiva % totalCategorias;
                const distanciaDirecta = Math.abs(index - indiceActivoLogico);
                const distanciaLogica = Math.min(distanciaDirecta, totalCategorias - distanciaDirecta);
                const esActivaLogica = distanciaLogica === 0;
                const ladoLogico = renderIndex < indiceCategoriaActiva ? -1 : 1;
                return (
                <Link
                  data-category-card
                  data-category-index={renderIndex}
                  key={copia + "-" + producto.categoria}
                  to="/$slug/categoria/$categoria"
                  params={{ slug: slugNormalizado, categoria: normalizarSlugCategoria(producto.categoria) }}
                  className={`group relative block aspect-square min-w-0 snap-center overflow-hidden rounded-[24px] border border-[#c6ad72]/35 bg-[#f7f4ef] transition-[transform,box-shadow,border-color] duration-700 ease-[cubic-bezier(.2,.75,.25,1)] w-[90%] max-w-[460px] flex-[0_0_90%] md:w-[460px] md:max-w-none md:flex-[0_0_460px] ${renderIndex === 0 ? "ml-0" : "-ml-[66%] md:-ml-[42%]"}`}
                  style={{ zIndex: esActivaLogica ? 100 : 50 - distanciaLogica, transform: esActivaLogica ? "translateZ(42px) scale(1.045)" : `translateZ(-${Math.min(90, distanciaLogica * 22)}px) rotateY(${ladoLogico * 7}deg) scale(${Math.max(0.64, 0.86 - Math.max(0, distanciaLogica - 1) * 0.09)})`, boxShadow: "none", borderColor: esActivaLogica ? "rgba(198,173,114,.72)" : "rgba(198,173,114,.28)" }}
                >
                  <div className="absolute inset-0 overflow-hidden" style={{ backgroundColor: colorFondoProductos }}>
                    {(portadasCategoriasPorSlug.get(normalizarSlugCategoria(producto.categoria)) || producto.imagen) ? (
                      <CatalogoStorageImage
                        src={portadasCategoriasPorSlug.get(normalizarSlugCategoria(producto.categoria)) || producto.imagen || ""}
                        alt={producto.categoria}
                        width={920}
                        height={920}
                        quality={78}
                        responsive
                        fit="contain"
                        sizes="(max-width: 768px) 90vw, 460px"
                        loading={Math.abs(renderIndex - indiceCategoriaActiva) <= 2 ? "eager" : "lazy"}
                        fetchPriority={renderIndex === indiceCategoriaActiva ? "high" : "auto"}
                        decoding="async"
                        className="size-full object-contain object-center p-4 transition-transform duration-700 group-hover:scale-[1.025]"
                        style={{ objectPosition: "50% 50%" }}
                      />
                    ) : <div className="grid size-full place-items-center"><Gem className="size-14 text-[#b89a5b]" /></div>}
                  </div>
                  <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#101b1b]/70 via-[#182322]/24 to-transparent" />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center px-4 pb-5 sm:pb-6">
                    <span className="relative inline-flex max-w-[90%] items-center justify-center overflow-hidden rounded-full border border-[#d8c18b]/55 bg-[#172b2a]/78 px-6 py-2.5 text-center shadow-[0_5px_18px_rgba(12,25,24,.16)] backdrop-blur-lg">
                      <span aria-hidden="true" className="absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent via-[#f3dfaa]/90 to-transparent" />
                      <span className="relative font-display text-lg font-semibold uppercase tracking-[0.14em] text-white sm:text-xl sm:tracking-[0.16em]" style={{ fontFamily: "var(--font-display-family)", textShadow: "0 1px 2px rgba(0,0,0,.35)" }}>{producto.categoria}</span>
                    </span>
                  </div>
                </Link>
                );
              })).flat()}
            </div>
            {productosPorCategoria.length > 1 ? (
              <>
                <button
                  type="button"
                  aria-label="Categoría anterior"
                  {...categoriaAnteriorHandlers}
                  className="pointer-events-auto absolute left-2 top-1/2 z-[120] grid size-14 -translate-y-1/2 place-items-center rounded-full border border-[#f4e5bd]/90 bg-gradient-to-br from-[#cdb477] via-[#ad8e4e] to-[#806333] text-white shadow-[0_8px_24px_rgba(35,29,20,.30),inset_0_1px_0_rgba(255,255,255,.45)] transition-all duration-200 hover:scale-110 hover:border-[#fff0c9] hover:from-[#e0ca91] hover:via-[#b99a5a] hover:to-[#927340] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#c9ad70]/35 sm:left-3 md:left-[calc(50%-250px)] sm:size-14"
                >
                  <ChevronLeft className="size-7 stroke-[2.2]" />
                </button>
                <button
                  type="button"
                  aria-label="Siguiente categoría"
                  {...categoriaSiguienteHandlers}
                  className="pointer-events-auto absolute right-2 top-1/2 z-[120] grid size-14 -translate-y-1/2 place-items-center rounded-full border border-[#f4e5bd]/90 bg-gradient-to-br from-[#cdb477] via-[#ad8e4e] to-[#806333] text-white shadow-[0_8px_24px_rgba(35,29,20,.30),inset_0_1px_0_rgba(255,255,255,.45)] transition-all duration-200 hover:scale-110 hover:border-[#fff0c9] hover:from-[#e0ca91] hover:via-[#b99a5a] hover:to-[#927340] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#c9ad70]/35 sm:right-3 md:right-[calc(50%-250px)] sm:size-14"
                >
                  <ChevronRight className="size-7 stroke-[2.2]" />
                </button>
              </>
            ) : null}
          </div>
        </section>

      </section>

      {enlacesCarruselPublicos.length ? (
        <section id="enlaces-carrusel" aria-label="Descubre más" className="border-y border-[#1f1b1810] bg-white/45">
          <div className="mx-auto max-w-[1600px] px-5 py-8 sm:px-8 sm:py-10">
            <div className="mb-4 flex items-end justify-between gap-3">
              <div><p className="text-[9px] font-bold uppercase tracking-[.24em] text-[#8a6b36]">Descubre más</p><h2 className="mt-1 font-display text-2xl text-[#30271e]">Un mundo por explorar</h2></div>
              {enlacesCarruselPublicos.length > 1 ? <div className="flex gap-2"><button type="button" {...enlaceAnteriorHandlers} aria-label="Imagen anterior" className="grid size-12 place-items-center rounded-full border border-[#f4e5bd]/90 bg-gradient-to-br from-[#cdb477] via-[#ad8e4e] to-[#806333] text-white shadow-[0_8px_20px_rgba(35,29,20,.22),inset_0_1px_0_rgba(255,255,255,.45)] transition-all duration-200 hover:scale-105 hover:border-[#fff0c9] hover:from-[#e0ca91] hover:via-[#b99a5a] hover:to-[#927340] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#c9ad70]/35"><ChevronLeft className="size-6 stroke-[2.2]" /></button><button type="button" {...enlaceSiguienteHandlers} aria-label="Imagen siguiente" className="grid size-12 place-items-center rounded-full border border-[#f4e5bd]/90 bg-gradient-to-br from-[#cdb477] via-[#ad8e4e] to-[#806333] text-white shadow-[0_8px_20px_rgba(35,29,20,.22),inset_0_1px_0_rgba(255,255,255,.45)] transition-all duration-200 hover:scale-105 hover:border-[#fff0c9] hover:from-[#e0ca91] hover:via-[#b99a5a] hover:to-[#927340] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#c9ad70]/35"><ChevronRight className="size-6 stroke-[2.2]" /></button></div> : null}
            </div>
            <div ref={carruselEnlacesRef} className="mx-auto flex w-full items-stretch gap-4 overflow-x-auto overscroll-x-contain pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {[...enlacesCarruselPublicos, ...enlacesCarruselPublicos, ...enlacesCarruselPublicos].map((slide, renderIndex) => {
                const index = renderIndex % enlacesCarruselPublicos.length;
                const imageUrl = slide.url_imagen_externa?.trim() || slide.imagen_url;
                const videoUrl = slide.imagen_url;
                const instagramMatch = imageUrl.match(/^https?:\/\/(?:www\.)?instagram\.com\/(p|reel|tv)\/([A-Za-z0-9_-]+)/i);
                const instagramEmbedUrl = instagramMatch ? 'https://www.instagram.com/' + instagramMatch[1] + '/' + instagramMatch[2] + '/embed/?autoplay=1&muted=1' : null;
                const esVideo = slide.tipo_media === "video" || /\.(mp4|webm|ogg|mov)(\?|#|$)/i.test(videoUrl);
                const content = instagramEmbedUrl ? <iframe src={instagramEmbedUrl} title={slide.texto?.trim() || "Publicación de Instagram"} loading="lazy" className="h-full w-full border-0 bg-white" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" allowFullScreen /> : esVideo ? <><video src={videoUrl} {...(slide.url_imagen_externa?.trim() ? { poster: slide.url_imagen_externa.trim() } : {})} title={slide.texto?.trim() || "Video del catálogo"} muted playsInline controls preload="metadata" className="h-full w-full object-cover" /><span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent opacity-70" />{slide.texto?.trim() ? <span className="pointer-events-none absolute inset-x-4 bottom-4 text-sm font-semibold text-white drop-shadow">{slide.texto}</span> : null}</> : <><img src={imageUrl} alt={slide.texto?.trim() || "Descubre más de esta joyería"} width={720} height={1280} loading="lazy" decoding="async" fetchPriority="low" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" /><span className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent opacity-80" />{slide.texto?.trim() ? <span className="absolute inset-x-4 bottom-4 text-sm font-semibold text-white drop-shadow">{slide.texto}</span> : null}</>;
                const className = "group relative block aspect-[9/16] w-[72%] max-w-[260px] shrink-0 snap-start overflow-hidden rounded-2xl bg-[#eee7dc] ring-1 ring-[#1f1b18]/[.06] sm:max-w-none sm:w-[calc(33.333%-0.75rem)] lg:w-[calc(25%-0.75rem)]";
                return slide.enlace_url?.trim() && !esVideo && !instagramEmbedUrl ? <a data-carousel-card data-carousel-index={index} key={renderIndex + "-" + imageUrl} href={slide.enlace_url} target={slide.nueva_pestana === false ? undefined : "_blank"} rel={slide.nueva_pestana === false ? undefined : "noopener noreferrer"} className={className}>{content}</a> : <div data-carousel-card data-carousel-index={index} key={renderIndex + "-" + imageUrl} className={className}>{content}</div>;
              })}
            </div>
            {enlacesCarruselPublicos.length > 1 ? <div className="mt-4 flex justify-center gap-1.5">{enlacesCarruselPublicos.map((slide, index) => <button key={slide.imagen_url} type="button" onClick={() => { setIndiceCarrusel(index); const track = carruselEnlacesRef.current; const cards = track ? Array.from(track.querySelectorAll<HTMLElement>("[data-carousel-card]")) : []; const card = cards[enlacesCarruselPublicos.length + index]; if (track && card) track.scrollTo({ left: card.offsetLeft - (track.clientWidth - card.clientWidth) / 2, behavior: "smooth" }); }} aria-label={"Ir a la imagen " + (index + 1)} className={"h-1.5 rounded-full transition-all " + (index === indiceCarrusel ? "w-6 bg-[#8a6b36]" : "w-1.5 bg-[#b99b6b]/45")} />)}</div> : null}
          </div>
        </section>
      ) : null}

      <section id="preguntas-frecuentes" className="border-y border-[#1f1b1815] bg-[#f8f4ef]">
        <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8 sm:py-16">
          <p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#8a6b36]">Estamos para ayudarte</p>
          <h2 className="mt-2 font-display text-3xl leading-tight text-[#4a1f22] sm:text-4xl">Lo que quizá te preguntas.</h2>
          <div className="mt-8 divide-y divide-[#1f1b1818]">
            <details className="group py-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-xl text-[#4a1f22] sm:text-2xl">¿Puedo personalizar una joya?<Plus className="size-5 shrink-0 transition-transform group-open:rotate-45" /></summary><p className="mt-4 max-w-3xl text-sm leading-7 text-[#746b62]">Algunas piezas pueden admitir grabados o detalles personalizados. Escríbenos por WhatsApp para consultar las opciones disponibles para la joya que te interesa.</p></details>
            <details className="group py-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-xl text-[#4a1f22] sm:text-2xl">¿Cuánto demora la entrega?<Plus className="size-5 shrink-0 transition-transform group-open:rotate-45" /></summary><p className="mt-4 max-w-3xl text-sm leading-7 text-[#746b62]">El plazo depende de la pieza, su disponibilidad y si requiere elaboración o personalización. Consulta el tiempo estimado antes de confirmar tu pedido.</p></details>
            <details className="group py-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-xl text-[#4a1f22] sm:text-2xl">¿Cómo puedo pagar mi pedido?<Plus className="size-5 shrink-0 transition-transform group-open:rotate-45" /></summary><p className="mt-4 max-w-3xl text-sm leading-7 text-[#746b62]">Los medios de pago se confirman directamente con la joyería al coordinar tu pedido por WhatsApp.</p></details>
            <details className="group py-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-xl text-[#4a1f22] sm:text-2xl">¿De qué materiales son las joyas?<Plus className="size-5 shrink-0 transition-transform group-open:rotate-45" /></summary><p className="mt-4 max-w-3xl text-sm leading-7 text-[#746b62]">Cada pieza puede tener materiales y acabados distintos. Revisa la descripción del producto o consúltanos para confirmar sus características antes de comprar.</p></details>
          </div>
          {whatsappHref ? <a href={whatsappHref} target="_blank" rel="noreferrer" className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-5 py-3 text-sm font-semibold text-white"><MessageCircle className="size-4" /> ¿Tienes otra pregunta? Escríbenos</a> : null}
        </div>
      </section>

      <section aria-label="Detalles de nuestra experiencia" className="relative overflow-hidden border-y border-[#e5dfd1] bg-[#fffefa]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#b89a62]/45 to-transparent" />
        <div className="mx-auto grid max-w-7xl grid-cols-1 px-5 py-9 sm:grid-cols-3 sm:px-8 sm:py-11">
          <article className="group flex items-center gap-5 border-b border-[#b89a62]/20 py-6 first:pt-0 sm:border-b-0 sm:border-r sm:px-7 sm:py-3 sm:first:pl-0 sm:last:border-r-0 sm:last:pr-0">
            <div className="grid size-14 shrink-0 place-items-center rounded-full border border-[#b89a62]/35 text-[#9b8150] transition-colors duration-300 group-hover:border-[#9b8150]/70 group-hover:bg-[#b89a62]/[0.06]">
              <Gem className="size-7 stroke-[1.15]" />
            </div>
            <div className="min-w-0">
              <p className="mb-1 text-[9px] font-medium uppercase tracking-[.22em] text-[#9b8150]">Diseño y esencia</p>
              <h2 className="font-display text-[clamp(1.2rem,1.6vw,1.55rem)] leading-tight tracking-[.01em] text-[#203447]">Diseño con identidad</h2>
              <p className="mt-1.5 max-w-xs text-[12px] leading-[1.7] text-[#77736d]">Piezas que reflejan tu estilo, creadas para acompañar momentos únicos.</p>
            </div>
          </article>
          <article className="group flex items-center gap-5 border-b border-[#b89a62]/20 py-6 sm:border-b-0 sm:border-r sm:px-7 sm:py-3 sm:last:border-r-0">
            <div className="grid size-14 shrink-0 place-items-center rounded-full border border-[#b89a62]/35 text-[#9b8150] transition-colors duration-300 group-hover:border-[#9b8150]/70 group-hover:bg-[#b89a62]/[0.06]">
              <Sparkles className="size-7 stroke-[1.15]" />
            </div>
            <div className="min-w-0">
              <p className="mb-1 text-[9px] font-medium uppercase tracking-[.22em] text-[#9b8150]">Excelencia artesanal</p>
              <h2 className="font-display text-[clamp(1.2rem,1.6vw,1.55rem)] leading-tight tracking-[.01em] text-[#203447]">La belleza está en los detalles</h2>
              <p className="mt-1.5 max-w-xs text-[12px] leading-[1.7] text-[#77736d]">Cada acabado, cada piedra y cada forma cuentan una historia.</p>
            </div>
          </article>
          <article className="group flex items-center gap-5 py-6 last:pb-0 sm:px-7 sm:py-3 sm:last:pr-0">
            <div className="grid size-14 shrink-0 place-items-center rounded-full border border-[#b89a62]/35 text-[#9b8150] transition-colors duration-300 group-hover:border-[#9b8150]/70 group-hover:bg-[#b89a62]/[0.06]">
              <HeartHandshake className="size-7 stroke-[1.15]" />
            </div>
            <div className="min-w-0">
              <p className="mb-1 text-[9px] font-medium uppercase tracking-[.22em] text-[#9b8150]">Atención cercana</p>
              <h2 className="font-display text-[clamp(1.2rem,1.6vw,1.55rem)] leading-tight tracking-[.01em] text-[#203447]">Una experiencia personal</h2>
              <p className="mt-1.5 max-w-xs text-[12px] leading-[1.7] text-[#77736d]">Conversa directamente con el taller y encuentra la joya ideal para ti.</p>
            </div>
          </article>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#b89a62]/35 to-transparent" />
      </section>

      {carritoAbierto ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#1f1b18]/45 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Carrito de compras">
          <section className="flex h-full w-full max-w-md flex-col bg-[#f7f4ef] text-[#1f1b18] shadow-2xl">
            <header className="flex items-center justify-between border-b border-[#1f1b1815] px-5 py-5"><div><p className="text-[9px] font-bold uppercase tracking-[.2em] text-[#8a6b36]">Tu selección</p><h2 className="mt-1 font-display text-2xl">Carrito de compras ({cantidadCarrito})</h2></div><button type="button" onClick={() => setCarritoAbierto(false)} aria-label="Cerrar carrito" className="rounded-full border border-[#1f1b1820] p-2"><X className="size-4" /></button></header>
            {carrito.length === 0 ? (
              <div className="grid flex-1 place-items-center p-8 text-center"><div><ShoppingBag className="mx-auto size-9 text-[#8a6b36]" /><p className="mt-3 font-semibold">Tu carrito está vacío</p><p className="mt-1 text-sm text-[#746b62]">Añade piezas desde el catálogo.</p><button type="button" onClick={() => setCarritoAbierto(false)} className="mt-5 rounded-full bg-[#1f1b18] px-5 py-3 text-xs font-semibold text-white">Seguir explorando</button></div></div>
            ) : (
              <>
                <div className="flex-1 space-y-3 overflow-y-auto p-5">{carrito.map((x) => <article key={x.id + "-" + (x.talla ?? "sin-talla") + "-" + (x.tipoEnvio ?? "consultar")} className="flex gap-3 rounded-2xl border border-[#1f1b1815] bg-white/70 p-3">{x.imagen ? <img draggable={false} onContextMenu={(event) => event.preventDefault()} onDragStart={(event) => event.preventDefault()} src={x.imagen} alt={x.nombre} width={80} height={80} className="size-20 rounded-xl object-cover" onError={(event) => { event.currentTarget.style.display = "none"; }} /> : <div className="grid size-20 place-items-center rounded-xl bg-[#e9e3da]"><ShoppingBag className="size-5 text-[#8a6b36]" /></div>}<div className="min-w-0 flex-1"><p className="text-[9px] font-bold uppercase tracking-wider text-[#8a6b36]">{x.codigo}</p><p className="mt-1 font-semibold">{x.nombre}</p>{x.talla ? <p className="mt-1 text-xs text-[#746b62]">Talla americana (US): {x.talla}</p> : null}{x.tipoEnvio ? <p className="mt-1 text-xs text-[#746b62]">{x.tipoEnvio === "rapido" ? "Envío rápido" : x.tipoEnvio === "fabricacion" ? "Hecho a pedido" : "Entrega por confirmar"} · {x.plazoEntrega}</p> : null}{x.fechaEntregaDesde && x.fechaEntregaHasta ? <p className="mt-1 text-xs text-[#746b62]">Llegada estimada: {x.fechaEntregaDesde} – {x.fechaEntregaHasta}</p> : null}{!x.tipoEnvio ? <div className="mt-2 rounded-lg bg-[#f5ead4] p-2"><p className="text-[11px] font-medium text-[#755a2b]">Falta completar talla y entrega.</p><Link to="/$slug/$producto" params={{ slug: slugNormalizado, producto: x.slug || x.id }} search={embed ? { embed: true } : {}} className="mt-1 inline-block text-[11px] font-semibold text-[#755a2b] underline underline-offset-2">Completar opciones de esta joya</Link></div> : null}<p className="mt-1 text-xs text-[#746b62]">{x.precio != null ? formatPrice(x.precio * x.cantidad, x.moneda ?? "PEN") : "Precio por confirmar"}</p><div className="mt-2 flex items-center gap-2"><button type="button" onClick={() => setCarrito((a) => a.map((v) => mismaLineaCarrito(v, x) ? { ...v, cantidad: Math.max(1, v.cantidad - 1) } : v))} aria-label="Reducir cantidad" className="rounded-full border border-[#1f1b1820] p-1.5"><Minus className="size-3" /></button><span className="min-w-5 text-center text-xs">{x.cantidad}</span><button type="button" onClick={() => setCarrito((a) => a.map((v) => mismaLineaCarrito(v, x) ? { ...v, cantidad: v.cantidad + 1 } : v))} aria-label="Aumentar cantidad" className="rounded-full border border-[#1f1b1820] p-1.5"><Plus className="size-3" /></button><button type="button" onClick={() => setCarrito((a) => a.filter((v) => !mismaLineaCarrito(v, x)))} aria-label="Eliminar producto" className="ml-auto rounded-full p-1.5 text-[#8a5145]"><Trash2 className="size-3.5" /></button></div></div></article>)}</div>
                <div className="border-t border-[#1f1b1815] bg-white/60 p-5"><div className="flex items-center justify-between gap-3"><span className="text-sm text-[#746b62]">{carritoConPrecio ? "Total referencial" : "Total"}</span><strong className="text-lg">{carritoConPrecio ? formatPrice(totalCarrito, carrito[0]?.moneda ?? "PEN") : "A confirmar"}</strong></div><p className="mt-2 text-[11px] leading-5 text-[#746b62]">El pedido se enviará al taller por WhatsApp para confirmar disponibilidad, precio final y entrega. Este carrito no procesa pagos en línea.</p>{whatsappHref ? <a href={whatsappHref + "?text=" + encodeURIComponent(mensajePedido)} target="_blank" rel="noreferrer" className="mt-4 block rounded-full bg-[#1f1b18] px-5 py-3.5 text-center text-xs font-semibold text-white">Enviar pedido por WhatsApp</a> : <p className="mt-3 rounded-xl bg-[#e9e3da] p-3 text-xs">Este taller todavía no configuró WhatsApp para recibir pedidos.</p>}<button type="button" onClick={() => setCarrito([])} className="mt-3 w-full rounded-full border border-[#1f1b1820] px-4 py-2.5 text-xs font-semibold">Vaciar carrito</button></div>
              </>
            )}
          </section>
        </div>
      ) : null}

      {whatsappHref ? (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noreferrer"
          aria-label="Escríbenos por WhatsApp"
          title="Escríbenos por WhatsApp"
          className="fixed bottom-5 right-5 z-40 isolate grid size-14 place-items-center rounded-full bg-[#25D366] text-white shadow-[0_8px_24px_rgba(37,211,102,0.4)] transition-transform hover:scale-105 hover:bg-[#1DA851] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#25D366]/30 sm:bottom-6 sm:right-6"
        >
          <svg viewBox="0 0 32 32" className="relative z-10 size-8 fill-current" aria-hidden="true"><path d="M16.04 3C9.01 3 3.3 8.62 3.3 15.55c0 2.2.59 4.35 1.7 6.25L3.2 28.8l7.2-1.88a13 13 0 0 0 5.63 1.27h.01c7.02 0 12.74-5.62 12.74-12.54 0-3.35-1.33-6.5-3.75-8.87A12.7 12.7 0 0 0 16.04 3zm0 22.99h-.01c-1.72 0-3.4-.45-4.87-1.3l-.35-.2-4.27 1.12 1.14-4.12-.23-.37a10.2 10.2 0 0 1-1.57-5.47c0-5.58 4.56-10.12 10.17-10.12 2.72 0 5.27 1.05 7.19 2.96a10.03 10.03 0 0 1 2.98 7.16c0 5.58-4.56 10.12-10.18 10.12zm5.58-7.58c-.3-.15-1.78-.87-2.06-.97-.28-.1-.48-.15-.68.15-.2.3-.78.97-.95 1.17-.17.2-.35.22-.65.07-.3-.15-1.25-.46-2.39-1.48-.88-.78-1.48-1.74-1.65-2.04-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.38-.03-.53-.08-.15-.68-1.62-.93-2.22-.24-.58-.49-.5-.68-.51h-.58c-.2 0-.53.08-.8.38-.28.3-1.05 1.02-1.05 2.48s1.08 2.87 1.23 3.07c.15.2 2.12 3.23 5.13 4.53.72.31 1.28.5 1.72.64.72.23 1.38.2 1.9.12.58-.09 1.78-.73 2.03-1.43.25-.7.25-1.3.17-1.43-.08-.13-.28-.2-.58-.35z"/></svg>
          <span aria-hidden="true" className="pointer-events-none absolute -inset-1 z-0 rounded-full border-2 border-[#25D366]/80 animate-ping motion-reduce:animate-none" /><span aria-hidden="true" className="pointer-events-none absolute -inset-1 z-0 rounded-full border-2 border-[#25D366]/60 animate-ping motion-reduce:animate-none" style={{ animationDelay: "900ms" }} />
        </a>
      ) : null}

      {config.mapa_google_url && config.mapa_google_url.startsWith("https://www.google.com/maps/embed?") ? (
        <section aria-labelledby="catalogo-ubicacion-titulo" className="border-y border-[#b89a62]/15 bg-[#fbfaf7] px-5 py-12 sm:px-8 sm:py-16">
          <div className="mx-auto max-w-5xl">
            <div className="mb-6 flex flex-col items-center text-center">
              <span className="text-[9px] font-semibold uppercase tracking-[.28em] text-[#a58a55]">Será un placer recibirte</span>
              <h2 id="catalogo-ubicacion-titulo" className="mt-2 font-display text-3xl text-[#203447] sm:text-4xl">Encuéntranos</h2>
              {config.direccion_contacto ? <p className="mt-2 max-w-xl text-xs leading-6 text-[#77736d] sm:text-sm">{config.direccion_contacto}</p> : null}
              <span className="mt-4 h-px w-12 bg-[#b89a62]/70" />
            </div>
            <div className="overflow-hidden rounded-[22px] border border-[#d8c9a8]/70 bg-white p-1.5 shadow-[0_18px_50px_-28px_rgba(45,38,25,0.28)] sm:p-2">
              <div className="overflow-hidden rounded-[16px]">
                {coordenadasMapa ? (
                  <CatalogoMapLibre
                    latitud={Number(coordenadasMapa[1])}
                    longitud={Number(coordenadasMapa[2])}
                    nombre={config.nombre_publico}
                    direccion={config.direccion_contacto}
                    className="overflow-hidden"
                  />
                ) : (
                  <iframe title={"Ubicación de " + config.nombre_publico} src={config.mapa_google_url} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen className="h-[250px] w-full border-0 sm:h-[330px]" />
                )}
              </div>
            </div>
            <div className="mt-4 flex justify-center">
              <a href={"https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(destinoGoogleMaps)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full border border-[#cbb98f]/70 bg-white px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[.13em] text-[#76613a] shadow-sm transition hover:border-[#9b8150] hover:bg-[#f8f4e9]">Cómo llegar <span aria-hidden="true">↗</span></a>
            </div>
          </div>
        </section>
      ) : null}
      {!embed ? (
      <section aria-labelledby="catalogo-valoracion-titulo" className="border-y border-[#b89a62]/20 bg-[#fffefa] px-5 py-12 sm:py-16">
        <div className="mx-auto max-w-3xl text-center">
          <span className="text-[10px] font-semibold uppercase tracking-[.24em] text-[#9b8150]">Tu experiencia importa</span>
          <h2 id="catalogo-valoracion-titulo" className="mt-2 font-display text-3xl text-[#203447] sm:text-4xl">¿Qué te pareció nuestro catálogo?</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[#77736d]">Tu valoración ayuda a esta joyería a seguir creciendo y permite que más personas conozcan su trabajo.</p>
          {valoracionEnviada ? (
            <div className="mx-auto mt-7 max-w-md rounded-2xl border border-[#b89a62]/35 bg-[#f8f4e9] px-5 py-5 text-sm text-[#64512a]" role="status">
              <Star className="mx-auto mb-2 size-6 fill-[#b99a50] text-[#b99a50]" />
              ¡Muchas gracias! Tu valoración fue registrada.
            </div>
          ) : (
            <div className="mx-auto mt-7 max-w-lg rounded-2xl border border-[#e7dfd1] bg-[#fbfaf7] p-5 text-left sm:p-7">
              <p className="text-center text-xs font-semibold uppercase tracking-[.16em] text-[#766a56]">Selecciona tu puntuación</p>
              <div className="mt-3 flex justify-center gap-2" role="group" aria-label="Puntuación de una a cinco estrellas">
                {Array.from({ length: 5 }, (_, index) => {
                  const valor = index + 1;
                  return <button key={valor} type="button" onClick={() => setPuntuacion(valor)} aria-label={valor + (valor === 1 ? " estrella" : " estrellas")} aria-pressed={puntuacion === valor} className="rounded-lg p-1.5 transition hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#9b8150]"><Star className={valor <= puntuacion ? "size-8 fill-[#c19b42] text-[#c19b42] sm:size-9" : "size-8 text-[#c9c2b6] sm:size-9"} /></button>;
                })}
              </div>
              <label htmlFor="catalogo-opinion" className="mt-5 block text-xs font-semibold text-[#514b42]">Cuéntanos tu experiencia (opcional)</label>
              <textarea id="catalogo-opinion" value={opinion} onChange={(event) => setOpinion(event.target.value.slice(0, 500))} rows={3} placeholder="¿Qué te gustó de la colección o la atención?" className="mt-2 w-full resize-y rounded-xl border border-[#e2dbcf] bg-white px-3 py-3 text-sm text-[#292724] outline-none transition focus:border-[#b89a62]" />
              <p className="mt-1 text-right text-[10px] text-[#8a8174]">{opinion.length}/500</p>
              <button type="button" disabled={!puntuacion || valoracionEnviando} onClick={() => void enviarValoracionCatalogo()} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#263746] px-5 py-3 text-xs font-semibold tracking-wide text-white transition hover:bg-[#344b5e] disabled:cursor-not-allowed disabled:opacity-50">{valoracionEnviando ? "Enviando…" : "Enviar valoración"} <Star className="size-4" /></button>
              <p className="mt-3 text-center text-[10px] leading-5 text-[#8a8174]">Una valoración por visitante y catálogo. La opinión queda guardada para revisión antes de hacerse pública.</p>
            </div>
          )}
        </div>
      </section>
      ) : null}
      {!embed ? (
      <footer className="border-t border-[#b89a62]/30 bg-[#f6f4ef] text-[#203447]">
        <div className="mx-auto max-w-7xl px-5 pb-7 pt-10 sm:px-8 sm:pb-8 sm:pt-14">
          <div className="grid gap-9 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr] lg:gap-12">
            <div className="flex flex-col items-center text-center">
              {config.logo_url && !logoError ? <CatalogoStorageImage src={config.logo_url} alt={config.nombre_publico} width={640} height={320} fit="contain" loading="lazy" decoding="async" className="mx-auto mb-4 h-auto max-h-40 w-auto max-w-[min(100%,320px)] object-contain object-center" onError={() => setLogoError(true)} /> : <p className="font-display text-3xl tracking-wide text-[#203447]">{config.nombre_publico}</p>}
              <p className="mt-3 max-w-xs text-xs leading-6 text-[#77736d]">Joyas para celebrar tu historia. Descubre piezas creadas para acompañarte siempre.</p>
              <p className="mt-5 text-[9px] font-semibold uppercase tracking-[.22em] text-[#9b8150]">El arte de elegir algo único</p>
            </div>
            <nav aria-label="Explorar categorías">
              <h2 className="mb-4 text-[10px] font-semibold uppercase tracking-[.2em] text-[#9b8150]">Explorar</h2>
              <ul className="space-y-2.5">
                {productosPorCategoria.slice(0, 6).map((producto) => <li key={normalizarSlugCategoria(producto.categoria)}><Link to="/$slug/categoria/$categoria" params={{ slug: slugNormalizado, categoria: normalizarSlugCategoria(producto.categoria) }} search={embed ? { embed: true } : {}} className="text-xs text-[#686761] transition-colors hover:text-[#9b8150]">{nombreCategoriaPublica(producto.categoria)}</Link></li>)}
                <li><Link to="/$slug/categoria/$categoria" params={{ slug: slugNormalizado, categoria: "todas-las-joyas" }} search={embed ? { embed: true } : {}} className="text-xs font-medium text-[#203447] transition-colors hover:text-[#9b8150]">Todas las joyas</Link></li>
              </ul>
            </nav>
            <nav aria-label="Atención al cliente">
              <h2 className="mb-4 text-[10px] font-semibold uppercase tracking-[.2em] text-[#9b8150]">Atención</h2>
              <ul className="space-y-2.5">
                {(modalidadesAtencion.presencial || modalidadesAtencion.virtual) ? <li><button type="button" onClick={() => { setPasoCita(1); setReservaCitaAbierta(true); }} className="text-left text-xs font-semibold text-[#92713d] transition-colors hover:text-[#6e542c]">Reservar una cita</button></li> : null}
                <li><a href="#preguntas-frecuentes" className="text-xs text-[#686761] transition-colors hover:text-[#9b8150]">Preguntas frecuentes</a></li>
                {config.telefono_contacto ? <li><a href={"tel:" + config.telefono_contacto.replace(/[^+\d]/g, "")} className="text-xs text-[#686761] transition-colors hover:text-[#9b8150]">Contacto telefónico</a></li> : null}
                {config.email_contacto ? <li><a href={"mailto:" + config.email_contacto} className="text-xs text-[#686761] transition-colors hover:text-[#9b8150]">Correo electrónico</a></li> : null}
              </ul>
            </nav>
          </div>
          <div className="mt-10 flex flex-col gap-5 border-t border-[#b89a62]/25 pt-5 text-[10px] text-[#77736d] sm:flex-row sm:items-center sm:justify-between">
            <span>© {new Date().getFullYear()} {config.nombre_publico}. Todos los derechos reservados.</span>
            <div className="flex flex-col items-start gap-3 sm:items-end">
              <nav className="flex items-center gap-2" aria-label="Redes sociales">
                {([
                  ["facebook", "Facebook", Facebook],
                  ["instagram", "Instagram", Instagram],
                  ["tiktok", "TikTok", Music2],
                  ["youtube", "YouTube", Youtube],
                  ["pinterest", "Pinterest", Pin],
                ] as const).map(([key, label, Icon]) => {
                  const href = redesSocialesPublicas[key]?.trim();
                  if (!href || !/^https?:\/\//i.test(href)) return null;
                  return <a key={key} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} className="grid size-9 place-items-center rounded-full border border-[#b89a62]/30 bg-[#fffefa]/70 text-[#263746] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#9b8050]/70 hover:bg-white hover:text-[#9b8050]">{key === "tiktok" ? <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[17px]" fill="currentColor"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.02 1.75 4.08 1.12 1.09 2.7 1.6 4.24 1.78v4.03c-1.44-.05-2.88-.35-4.2-.96-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.36 3.93-1.32 1.92-3.62 3.18-5.96 3.22-1.44.08-2.88-.31-4.09-1.09-2.01-1.29-3.39-3.56-3.55-5.95-.02-.5-.03-1.01.01-1.51.14-1.47.73-2.91 1.66-4.05 1.06-1.35 2.6-2.31 4.28-2.58.98-.18 1.98-.1 2.96.08.01 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.36-.63.41-1.11 1.05-1.34 1.77-.19.47-.13.99-.12 1.49.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.67 2.77-1.63.19-.33.4-.67.41-1.06.1-1.78.06-3.56.07-5.34.01-4.01-.01-8.02.02-12.03z" /></svg> : <Icon className="size-[17px] stroke-[1.5]" />}</a>;
                })}
              </nav>
              <span className="uppercase tracking-[.16em] text-[#9b8150]">Catálogo digital · Showroom</span>
            </div>
          </div>
          <CatalogoPoweredBy />
        </div>
      </footer>
      ) : null}
    </main>
  );
}

function formatPrice(value: number | null, moneda: string) {
  if (value == null) return "Consultar";
  return new Intl.NumberFormat("es-PE", { style: "currency", currency: moneda || "PEN", maximumFractionDigits: 2 }).format(value);
}

function EstadoCatalogo({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f4ef] px-6 text-center text-[#1f1b18]">
      <section className="max-w-md">
        <Sparkles className="mx-auto size-9 text-[#8a6b36]" />
        <h1 className="mt-5 font-display text-4xl">{titulo}</h1>
        <p className="mt-3 text-sm leading-6 text-[#746b62]">{texto}</p>
        <Link to="/auth" className="mt-7 inline-flex rounded-full bg-[#1f1b18] px-5 py-3 text-xs font-semibold text-white">Acceso al ERP</Link>
      </section>
    </main>
  );
}

function Feature({ icon: Icon, title, text }: { icon: typeof Box; title: string; text: string }) {
  return <div><Icon className="size-5 text-[#8a6b36]" /><h3 className="mt-3 font-semibold">{title}</h3><p className="mt-1 text-sm leading-6 text-[#746b62]">{text}</p></div>;
}


function CatalogoSignature({
  config,
  productos,
  productosDestacados,
  colecciones,
  imagenPortada,
  busqueda,
  onBusquedaChange,
  cantidadCarrito,
  carrito,
  mensajePedido,
  whatsappHref,
  urlCatalogo,
  colorFondo,
  colorTitulos,
  colorCategorias,
  colorColecciones,
}: {
  config: CatalogoRow;
  productos: Producto[];
  productosDestacados: Producto[];
  colecciones: readonly (readonly [string, string, string | null])[];
  imagenPortada: string | null;
  busqueda: string;
  onBusquedaChange: (value: string) => void;
  cantidadCarrito: number;
  carrito: LineaCarrito[];
  mensajePedido: string;
  whatsappHref: string | null;
  urlCatalogo: string;
  colorFondo: string;
  colorTitulos: string;
  colorCategorias: string;
  colorColecciones: string;
}) {
  const coleccionPrincipal = colecciones.slice(0, 5);
  const [carritoAbierto, setCarritoAbierto] = useState(false);
  const [mensajeEstado, setMensajeEstado] = useState("");
  const destacados = productosDestacados.length ? productosDestacados : productos.slice(0, 4);
  return (
    <main data-catalogo-plantilla="signature" className="aurum-signature catalogo-tipografia-premium min-h-screen overflow-hidden" style={{ backgroundColor: colorFondo, color: colorTitulos, ["--signature-bg" as string]: colorFondo, ["--signature-title" as string]: colorTitulos, ["--signature-category" as string]: colorCategorias, ["--signature-collection" as string]: colorColecciones }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Allura&family=Cormorant+Garamond:wght@400;500;600;700&family=DM+Sans:wght@400;500;600;700&display=swap');
        .aurum-signature .aurum-story-script{font-family:'Allura','Brush Script MT',cursive;font-weight:400}
        .aurum-signature .aurum-story-copy{font-family:'DM Sans',Arial,sans-serif;letter-spacing:.19em;text-transform:uppercase}
        .aurum-signature{font-family:'DM Sans',Arial,sans-serif}
        .aurum-signature .signature-display{font-family:'Cormorant Garamond',Georgia,serif}
        .aurum-signature .signature-kicker{letter-spacing:.24em}
        .aurum-signature .signature-link{position:relative}
        .aurum-signature .signature-link:after{content:'';position:absolute;left:0;right:100%;bottom:-5px;height:1px;background:var(--signature-collection);transition:right .25s ease}
        .aurum-signature .signature-link:hover:after{right:0}
        .aurum-signature .signature-product img{transition:transform .7s cubic-bezier(.2,.7,.2,1)}
        .aurum-signature .signature-product:hover img{transform:scale(1.045)}
        .aurum-signature a:focus-visible,.aurum-signature button:focus-visible,.aurum-signature input:focus-visible{outline:2px solid var(--signature-collection);outline-offset:4px}
        @media(prefers-reduced-motion:reduce){.aurum-signature *{scroll-behavior:auto!important;transition:none!important}}
      `}</style>
      <div className="border-b border-[#e8dfd3] bg-[#29251f] px-4 py-2 text-center text-[9px] font-semibold uppercase tracking-[.16em] text-[#f5ead8] sm:text-[10px]">
        Atención personalizada · Piezas para momentos extraordinarios
      </div>
      <section id="signature-inicio" className="relative grid min-h-[560px] grid-cols-1 items-stretch pt-[76px] lg:min-h-[min(720px,68vw)] lg:grid-cols-2 lg:pt-0" style={{ backgroundColor: colorTitulos }}>
              <header className="absolute inset-x-0 top-0 z-40 border-b border-white/15 bg-[#17130f]/25 text-white backdrop-blur-[2px]">
        <div className="mx-auto flex min-h-[76px] max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-7 lg:min-h-[88px] lg:px-10">
          <a href="#signature-inicio" className="flex min-w-0 shrink-0 items-center gap-2.5" aria-label={"Inicio " + config.nombre_publico}>
            {config.logo_url ? <CatalogoStorageImage src={config.logo_url} alt={config.nombre_publico} width={150} height={110} fit="contain" className="h-10 w-11 shrink-0 object-contain sm:h-12 sm:w-14" /> : null}
            <span className="signature-display max-w-[170px] truncate text-xl tracking-[.06em] text-white sm:max-w-[240px] sm:text-2xl">{config.nombre_publico}</span>
          </a>
          <nav className="hidden items-center gap-5 text-[10px] font-semibold uppercase tracking-[.13em] text-white/95 xl:flex" aria-label="Navegación principal">
            <a className="signature-link" href="#signature-inicio">Inicio</a>
            <a className="signature-link" href="#signature-colecciones">Colecciones</a>
            <a className="signature-link" href="#signature-destacados">Joyas</a>
            <a className="signature-link" href="#signature-historia">Nuestra esencia</a>
          </nav>
          <div className="flex min-w-0 items-center justify-end gap-2 sm:gap-3">
            <form role="search" aria-label="Buscar joyas" onSubmit={(event) => { event.preventDefault(); document.getElementById("signature-destacados")?.scrollIntoView({ behavior: "smooth" }); }} className="hidden h-10 w-[190px] items-center gap-2 rounded-full border border-white/45 bg-white/10 px-3 md:flex lg:w-[230px]">
              <Search className="size-4 shrink-0 text-[#f0d9a9]" />
              <input type="search" value={busqueda} onChange={(event) => onBusquedaChange(event.target.value)} placeholder="Buscar una joya..." className="min-w-0 w-full bg-transparent text-xs text-white outline-none placeholder:text-white/65" />
            </form>
            <button type="button" onClick={() => { void navigator.clipboard.writeText(urlCatalogo).then(() => setMensajeEstado("Enlace copiado")).catch(() => setMensajeEstado(urlCatalogo)); }} aria-label="Copiar enlace del catálogo" className="grid size-10 place-items-center rounded-full border border-[#ded4c5] text-white transition hover:bg-white/15"><Share2 className="size-4" /></button>
            <button type="button" onClick={() => setCarritoAbierto(true)} aria-label={"Abrir carrito, " + cantidadCarrito + " artículos"} className="relative grid size-10 place-items-center rounded-full border border-white/35 text-white transition hover:bg-white"><ShoppingBag className="size-4" />{cantidadCarrito > 0 ? <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-[#a8874e] px-1 text-[10px] font-semibold text-white">{cantidadCarrito}</span> : null}</button>
          </div>
        </div>
        <nav className="flex gap-6 overflow-x-auto border-t border-white/10 px-4 py-3 text-[9px] font-semibold uppercase tracking-[.14em] text-white/90 xl:hidden" aria-label="Navegación móvil">
          <a className="shrink-0" href="#signature-inicio">Inicio</a>
          <a className="shrink-0" href="#signature-colecciones">Colecciones</a>
          <a className="shrink-0" href="#signature-destacados">Joyas</a>
          <a className="shrink-0" href="#signature-historia">Nuestra esencia</a>
        </nav>
      </header>\n        <div className="relative min-h-[520px] overflow-hidden bg-[#e6ded2] sm:min-h-[600px] lg:col-start-1 lg:row-start-1 lg:min-h-[min(720px,68vw)]">
          {imagenPortada || destacados[0]?.imagen || coleccionPrincipal.find(([, , image]) => image)?.[2] ? <CatalogoStorageImage src={(imagenPortada || destacados[0]?.imagen || coleccionPrincipal.find(([, , image]) => image)?.[2]) as string} alt={"Colección de " + config.nombre_publico} width={2200} height={1600} responsive sizes="(max-width: 1023px) 100vw, 50vw" loading="eager" fetchPriority="high" className="absolute inset-0 size-full object-cover object-center" /> : <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(ellipse_at_72%_42%,#fffdf8_0%,#e9e0d3_58%,#d9cbb8_100%)]"><Gem className="size-16 text-[#a8874e]" /><span className="absolute bottom-8 left-8 text-[10px] uppercase tracking-[.2em] text-[#806438]">Descubre nuestra colección</span></div>}
          <div className="absolute inset-0 bg-gradient-to-t from-[#17130f]/25 via-transparent to-transparent" />
          <span className="absolute bottom-5 left-5 text-[9px] font-semibold uppercase tracking-[.2em] text-white drop-shadow sm:bottom-8 sm:left-8">Una pieza, una historia · {config.nombre_publico}</span>
        </div>
        <div className="flex min-h-[520px] items-center px-6 py-14 pt-16 sm:px-10 sm:py-16 lg:col-start-2 lg:row-start-1 lg:min-h-[min(720px,68vw)] lg:py-20 lg:px-[clamp(2.5rem,6vw,6.5rem)]" style={{ backgroundColor: colorTitulos, color: colorFondo }}>
          <div className="relative top-0 mx-auto w-full max-w-[610px] lg:translate-y-8">
            <p className="signature-kicker text-[9px] font-semibold uppercase sm:text-[11px]" style={{ color: colorColecciones }}>{config.texto_superior_portada?.trim() || "AURUM SIGNATURE · FINE JEWELRY"}</p>
            <h1 className="signature-display mt-5 text-5xl font-medium leading-[.98] sm:text-6xl xl:text-[clamp(4rem,5.4vw,6.3rem)]">{config.frase_portada?.trim() || "El brillo de lo extraordinario."}</h1>
            <p className="mt-5 max-w-lg text-sm leading-7 opacity-85 sm:text-base">{config.descripcion_publica?.trim() || "Piezas que celebran tu esencia. Descubre una selección creada para acompañar los momentos que merecen permanecer."}</p>
            <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {coleccionPrincipal.slice(0, 4).map(([collectionSlug, collectionName]) => <Link key={collectionSlug} to="/$slug/coleccion/$coleccion" params={{ slug: config.slug, coleccion: collectionSlug }} className="flex min-h-12 items-center justify-between gap-3 rounded-md bg-[#f8f3ea] px-4 py-3 text-[9px] font-bold uppercase tracking-[.13em] text-[#74151d] transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e8cda4]"><span className="truncate">{collectionName}</span><ArrowRight className="size-4 shrink-0" /></Link>)}
              <a href="#signature-destacados" className="flex min-h-12 items-center justify-between gap-3 rounded-md border border-[#e8cda4]/70 px-4 py-3 text-[9px] font-bold uppercase tracking-[.13em] text-white transition hover:bg-white/10"><span>Ver todas las piezas</span><ArrowRight className="size-4 shrink-0" /></a>
              {whatsappHref ? <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center justify-between gap-3 rounded-md border border-[#e8cda4]/70 px-4 py-3 text-[9px] font-bold uppercase tracking-[.13em] text-white transition hover:bg-white/10"><span>Atención personalizada</span><ArrowRight className="size-4 shrink-0" /></a> : null}
            </div>
            <div className="mt-8 flex items-center gap-3 border-t border-white/20 pt-5 text-[9px] uppercase tracking-[.16em] text-white/65"><span className="h-px w-8 bg-[#e8cda4]" />Diseño · Detalle · Distinción</div>
          </div>
        </div>
      </section>

      <section className="border-b border-[#e8dfd3] bg-[#f4efe7] px-5 py-4 sm:px-9 md:hidden">
        <form role="search" aria-label="Buscar joyas" onSubmit={(event) => { event.preventDefault(); document.getElementById("signature-destacados")?.scrollIntoView({ behavior: "smooth" }); }} className="mx-auto flex max-w-2xl items-center gap-3 rounded-full border border-[#d8cbb8] bg-white/75 px-4 py-3">
          <Search className="size-4 shrink-0 text-[#927849]" />
          <input type="search" value={busqueda} onChange={(event) => onBusquedaChange(event.target.value)} placeholder="Buscar una pieza, material o referencia" className="min-w-0 flex-1 bg-transparent text-sm text-[#29251f] outline-none placeholder:text-[#91877a]" />
        </form>
      </section>

      {coleccionPrincipal.length ? <section id="signature-colecciones" className="mx-auto max-w-[1500px] px-5 py-16 sm:px-9 sm:py-24">
        <div className="mb-9 flex flex-col items-start justify-between gap-4 sm:mb-12 sm:flex-row sm:items-end">
          <div><p className="signature-kicker text-[9px] font-semibold uppercase text-[#9a7840]">Explora por inspiración</p><h2 className="signature-display mt-2 text-4xl text-[#29251f] sm:text-5xl">Colecciones seleccionadas</h2></div>
          <p className="max-w-sm text-xs leading-6 text-[#756c60]">Encuentra la pieza que acompaña tu estilo y convierte cada ocasión en un recuerdo.</p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-5">
          {coleccionPrincipal.map(([collectionSlug, collectionName, collectionImage], index) => <Link key={collectionSlug} to="/$slug/coleccion/$coleccion" params={{ slug: config.slug, coleccion: collectionSlug }} className="group">
            <div className="relative aspect-[4/5] overflow-hidden bg-[#e8e0d5]">
              {collectionImage ? <CatalogoStorageImage src={collectionImage} alt={collectionName} width={620} height={780} responsive sizes="(max-width: 640px) 48vw, 20vw" className="size-full object-cover transition-transform duration-700 group-hover:scale-105" /> : <div className="grid size-full place-items-center"><Gem className="size-8 text-[#a8874e]" /></div>}
              <span className="absolute left-3 top-3 text-[9px] tracking-[.16em] text-white drop-shadow">{String(index + 1).padStart(2, "0")}</span>
            </div>
            <p className="signature-display mt-3 text-xl text-[#332c23] sm:text-2xl">{collectionName}</p>
            <span className="mt-1 inline-flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[.14em] text-[#9a7840]">Explorar <ArrowRight className="size-3" /></span>
          </Link>)}
        </div>
      </section> : null}

      <section id="signature-destacados" className="bg-[#f0ebe3] px-5 py-16 sm:px-9 sm:py-24">
        <div className="mx-auto max-w-[1500px]">
          <div className="mb-9 flex flex-col justify-between gap-4 sm:mb-12 sm:flex-row sm:items-end">
            <div><p className="signature-kicker text-[9px] font-semibold uppercase text-[#9a7840]">Una selección para ti</p><h2 className="signature-display mt-2 text-4xl text-[#29251f] sm:text-5xl">Piezas destacadas</h2></div>
            <p className="max-w-sm text-xs leading-6 text-[#756c60]">{productos.length} {productos.length === 1 ? "pieza disponible" : "piezas disponibles"} en el catálogo.</p>
          </div>
          {productos.length ? <div className="grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-5 sm:gap-y-12 lg:grid-cols-4">
            {productos.slice(0, 16).map((producto, index) => <Link key={producto.id} to="/$slug/$producto" params={{ slug: config.slug, producto: producto.slug }} className="signature-product group min-w-0">
              <div className="relative aspect-[4/5] overflow-hidden bg-[#e6dfd5]">
                {producto.imagen ? <CatalogoStorageImage src={producto.imagen} alt={producto.nombre} width={780} height={980} responsive sizes="(max-width: 640px) 48vw, (max-width: 1024px) 30vw, 23vw" loading={index < 4 ? "eager" : "lazy"} className="size-full object-cover" /> : <div className="grid size-full place-items-center"><Gem className="size-9 text-[#a8874e]" /></div>}
                {producto.destacado ? <span className="absolute left-2 top-2 bg-[#faf7f2] px-2.5 py-1 text-[8px] font-semibold uppercase tracking-[.12em] text-[#806438]">Destacado</span> : null}
              </div>
              <p className="mt-4 text-[9px] uppercase tracking-[.17em] text-[#9a7840]">{producto.categoria}</p>
              <h3 className="signature-display mt-1 text-xl leading-tight text-[#29251f] sm:text-2xl">{producto.nombre}</h3>
              <p className="mt-2 text-[11px] text-[#776e62]">{producto.mostrarPrecio && producto.precioDesde != null ? formatPrice(producto.precioDesde, producto.moneda) : "Consultar disponibilidad"}</p>
            </Link>)}
          </div> : <p className="py-16 text-center text-sm text-[#776e62]">Estamos preparando nuevas piezas para esta colección.</p>}
        </div>
      </section>

      <section aria-label="Ventajas de la experiencia de compra" className="px-5 py-9 sm:px-9 sm:py-11" style={{ backgroundColor: colorTitulos, color: colorFondo }}>
        <div className="mx-auto grid max-w-[1500px] grid-cols-1 gap-9 sm:grid-cols-3 sm:gap-5">
          <div className="flex flex-col items-center text-center">
            <Sparkles className="size-9 stroke-[1.25] text-[#f0d9a9]" aria-hidden="true" />
            <h2 className="mt-5 text-sm font-semibold uppercase tracking-[.08em]">Detalles que enamoran</h2>
            <p className="mt-2 max-w-xs text-xs leading-5 opacity-75">Diseños seleccionados para acompañar tus momentos especiales.</p>
          </div>
          <div className="flex flex-col items-center text-center">
            <HeartHandshake className="size-9 stroke-[1.25] text-[#f0d9a9]" aria-hidden="true" />
            <h2 className="mt-5 text-sm font-semibold uppercase tracking-[.08em]">Atención personalizada</h2>
            <p className="mt-2 max-w-xs text-xs leading-5 text-white/75">Estamos para ayudarte a encontrar esa pieza que buscas.</p>
            {whatsappHref ? <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="mt-3 text-[9px] font-semibold uppercase tracking-[.14em] underline underline-offset-4" style={{ color: colorColecciones }}>Conversemos</a> : null}
          </div>
          <div className="flex flex-col items-center text-center">
            <Gift className="size-9 stroke-[1.25] text-[#f0d9a9]" aria-hidden="true" />
            <h2 className="mt-5 text-sm font-semibold uppercase tracking-[.08em]">Un regalo inolvidable</h2>
            <p className="mt-2 max-w-xs text-xs leading-5 text-white/75">Encuentra joyas para celebrar y crear recuerdos.</p>
          </div>
        </div>
      </section>

      {coleccionPrincipal.length > 0 ? <section aria-label="Descubre nuestras colecciones" className="mt-4 grid w-full grid-cols-1 gap-1 sm:grid-cols-3" style={{ backgroundColor: colorFondo }}>
        {coleccionPrincipal.slice(0, 3).map(([collectionSlug, collectionName, collectionImage], index) => <Link key={collectionSlug} to="/$slug/coleccion/$coleccion" params={{ slug: config.slug, coleccion: collectionSlug }} className="group relative block aspect-[5/4] min-h-[280px] overflow-hidden bg-[#d8cabb] sm:aspect-[4/5] sm:min-h-[360px] lg:aspect-[5/4] lg:min-h-[460px]">
          {collectionImage ? <CatalogoStorageImage src={collectionImage} alt={collectionName} width={1100} height={900} responsive sizes="(max-width: 639px) 100vw, 33vw" className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" /> : destacados[index]?.imagen ? <CatalogoStorageImage src={destacados[index].imagen} alt={destacados[index].nombre} width={1100} height={900} responsive sizes="(max-width: 639px) 100vw, 33vw" className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" /> : <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#f5eee4,#b8a58b)]" />}
          <div className="absolute inset-0 bg-gradient-to-t from-[#17130f]/65 via-[#17130f]/5 to-transparent transition-opacity group-hover:from-[#17130f]/75" />
          <div className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-6 lg:p-8">
            <span className="text-[9px] font-semibold uppercase tracking-[.18em] text-white/75">Colección {String(index + 1).padStart(2, "0")}</span>
            <h2 className="signature-display mt-2 text-3xl leading-tight sm:text-2xl lg:text-4xl">{collectionName}</h2>
            <span className="mt-3 inline-flex items-center gap-2 border-b border-white/70 pb-1 text-[9px] font-semibold uppercase tracking-[.15em]">Explorar colección <ArrowRight className="size-3" /></span>
          </div>
        </Link>)}
      </section> : null}

      {slugNormalizado === "e-g-viale-jewelry" ? (
      <section id="signature-historia" className="relative isolate overflow-hidden bg-[#f4f1e9] px-6 py-16 sm:px-10 sm:py-24">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-35" style={{ backgroundImage: "radial-gradient(circle at 8% 12%, rgba(168,135,78,.18) 0 1px, transparent 2px), radial-gradient(circle at 92% 88%, rgba(168,135,78,.16) 0 1px, transparent 2px)", backgroundSize: "34px 34px" }} />
        <div className="relative mx-auto max-w-[850px] border-y border-[#a8874e]/25 px-2 py-10 text-center sm:px-12 sm:py-14">
          <p className="aurum-story-script mb-7 text-6xl leading-none text-[#211d19] sm:mb-9 sm:text-7xl md:text-8xl">Nuestra historia</p>
          <div className="aurum-story-copy mx-auto max-w-[680px] space-y-6 text-[10px] leading-[2.05] text-[#393630] sm:text-[11px] sm:leading-[2.15] md:text-xs">
            <p>Todo gran viaje comienza con un pequeño paso, y el nuestro nació en Piura, entre piedras naturales, hilos, detalles y muchas ganas de crear.</p>
            <p>Cada pieza está hecha con cariño y representa una parte de un sueño familiar: el de dos hermanas que decidieron emprender juntas y que hoy quieren compartir este pequeño gran proyecto contigo.</p>
            <p>Gracias por acompañarnos en este viaje y ayudarnos a crecer, una joyita a la vez.</p>
          </div>
        </div>
      </section>
    ) : (
      <section id="signature-historia" className="mx-auto grid max-w-[1500px] gap-8 px-5 py-16 sm:px-9 sm:py-24 lg:grid-cols-2 lg:items-center lg:gap-20">
        <div className="relative aspect-[5/4] overflow-hidden bg-[#e8e0d5]">
          {destacados[0]?.imagen ? <CatalogoStorageImage src={destacados[0].imagen} alt={destacados[0].nombre} width={1200} height={960} responsive sizes="(max-width: 1024px) 100vw, 50vw" className="size-full object-cover" /> : <div className="grid size-full place-items-center"><Gem className="size-12 text-[#a8874e]" /></div>}
        </div>
        <div className="max-w-xl">
          <p className="signature-kicker text-[9px] font-semibold uppercase text-[#9a7840]">La esencia de {config.nombre_publico}</p>
          <h2 className="signature-display mt-4 text-5xl leading-[1.02] text-[#29251f] sm:text-6xl">Joyas con una historia propia.</h2>
          <p className="mt-6 text-sm leading-7 text-[#756c60]">{config.descripcion_publica?.trim() || "Creemos en la belleza que permanece: en los detalles cuidados, en los materiales elegidos y en las piezas que se convierten en parte de tu historia."}</p>
          {whatsappHref ? <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="mt-8 inline-flex items-center gap-3 border-b border-[#a8874e] pb-2 text-[10px] font-semibold uppercase tracking-[.16em] text-[#806438]">Conversa con nuestro equipo <ArrowRight className="size-4" /></a> : null}
        </div>
      </section>
    )}

      <footer className="px-5 py-12 sm:px-9 sm:py-16" style={{ backgroundColor: colorTitulos, color: colorFondo }}>
        <div className="mx-auto grid max-w-[1500px] gap-8 sm:grid-cols-2 sm:items-end">
          <div><p className="signature-display text-3xl tracking-[.08em]">{config.nombre_publico}</p><p className="mt-3 max-w-md text-xs leading-6 text-white/60">El arte de elegir algo único. Descubre nuestras piezas y contáctanos para recibir atención personalizada.</p></div>
          <div className="sm:text-right"><p className="signature-kicker text-[9px] uppercase text-[#d2b77d]">Visita nuestro showroom digital</p><a href={urlCatalogo} className="mt-3 inline-block text-xs text-white/75 underline underline-offset-4">Compartir catálogo</a>{config.email_contacto ? <p className="mt-2 text-xs text-white/60">{config.email_contacto}</p> : null}</div>
        </div>
        <div className="mx-auto mt-10 max-w-[1500px] border-t border-white/15 pt-5 text-[9px] uppercase tracking-[.14em] text-white/45">© {new Date().getFullYear()} {config.nombre_publico}. Todos los derechos reservados.</div>
      </footer>
      {mensajeEstado ? <div role="status" className="fixed bottom-5 left-1/2 z-[70] -translate-x-1/2 rounded-full bg-[#29251f] px-5 py-3 text-xs text-white shadow-xl">{mensajeEstado}<button type="button" onClick={() => setMensajeEstado("")} className="ml-3 underline">Cerrar</button></div> : null}
      {carritoAbierto ? <div className="fixed inset-0 z-[80] flex justify-end bg-[#29251f]/45 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCarritoAbierto(false); }}>
        <section role="dialog" aria-modal="true" aria-label="Carrito de compras" className="flex h-full w-full max-w-md flex-col bg-[#faf7f2] p-5 text-[#29251f] shadow-2xl">
          <div className="flex items-center justify-between border-b border-[#e4dacb] pb-4"><div><p className="text-[9px] uppercase tracking-[.2em] text-[#9a7840]">Tu selección</p><h2 className="signature-display text-3xl">Carrito ({cantidadCarrito})</h2></div><button type="button" onClick={() => setCarritoAbierto(false)} aria-label="Cerrar carrito" className="grid size-10 place-items-center rounded-full border border-[#ded4c5]"><X className="size-4" /></button></div>
                    <div className="flex-1 space-y-3 overflow-y-auto py-5">
            {carrito.length ? carrito.map((item) => <article key={item.id + "-" + (item.talla ?? "")} className="flex gap-3 border-b border-[#e4dacb] pb-3">
              {item.imagen ? <CatalogoStorageImage src={item.imagen} alt={item.nombre || "Joya seleccionada"} width={88} height={108} className="h-24 w-20 shrink-0 object-cover" /> : <div className="grid h-24 w-20 shrink-0 place-items-center bg-[#eee7dc]"><Gem className="size-6 text-[#a8874e]" /></div>}
              <div className="min-w-0 flex-1"><p className="signature-display text-xl">{item.nombre || "Pieza seleccionada"}</p><p className="mt-1 text-[10px] text-[#776e62]">Cantidad: {item.cantidad}</p><p className="mt-1 text-xs text-[#806438]">{item.precio != null ? formatPrice(item.precio * item.cantidad, item.moneda || "PEN") : "Precio por confirmar"}</p></div>
            </article>) : <div className="grid flex-1 place-items-center text-center"><div><ShoppingBag className="mx-auto size-9 text-[#a8874e]" /><p className="mt-3 text-sm">Tu carrito está vacío.</p></div></div>}
          </div>
          {whatsappHref && carrito.length ? <a href={whatsappHref + "?text=" + encodeURIComponent(mensajePedido)} target="_blank" rel="noopener noreferrer" className="block rounded-full bg-[#29251f] px-5 py-4 text-center text-[10px] font-semibold uppercase tracking-[.16em] text-white">Enviar consulta por WhatsApp</a> : null}
        </section>
      </div> : null}
      {whatsappHref ? <a href={whatsappHref} target="_blank" rel="noopener noreferrer" aria-label="Contactar por WhatsApp" className="fixed bottom-5 right-5 z-50 grid size-14 place-items-center rounded-full bg-[#a8874e] text-white shadow-[0_8px_28px_rgba(53,40,20,.28)] transition hover:scale-105 hover:bg-[#8f713f]"><MessageCircle className="size-6" /></a> : null}
    </main>
  );
}
