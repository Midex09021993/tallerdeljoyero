import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AppShell, Panel } from "@/components/AppShell";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { FichaDorada } from "@/components/FichaDorada";
import { BadgeDollarSign, CheckCircle2, FileText, Plus, Search, Clock3, Trash2, X, Send, ToggleLeft, ToggleRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { areaCoincide, useSesion } from "@/lib/auth";
import { TODAS_LAS_SEDES, useSedeFiltroDueno } from "@/hooks/use-sede-filtro-dueno";

export const Route = createFileRoute("/_authenticated/cotizaciones/")({
  head: () => ({
    meta: [
      { title: "Cotizaciones — Aurum Lab" },
      { name: "description", content: "Gestión comercial de cotizaciones para talleres y joyerías." },
    ],
  }),
  component: CotizacionesPage,
});

type Cliente = { id: string; nombre: string; telefono: string | null; email: string | null };
type TipoPartida = "modelo" | "metal" | "piedras" | "fundicion" | "ajustes" | "acabado" | "mano_obra" | "render" | "otro";
type ConceptoCotizacion = { id: string; tipo: TipoPartida; descripcion: string; cantidad: number; costo: number; precio: number; };

const tiposPartida: Array<{ value: TipoPartida; label: string }> = [
  { value: "modelo", label: "Joya / Producto" },
  { value: "metal", label: "Metal" },
  { value: "piedras", label: "Piedra / Gema" },
  { value: "fundicion", label: "Fundición" },
  { value: "ajustes", label: "Ajustes" },
  { value: "acabado", label: "Acabado" },
  { value: "mano_obra", label: "Mano de obra" },
  { value: "render", label: "Renderizado 3D" },
  { value: "otro", label: "Otro" },
];

type Cotizacion = {
  id: string; numero: string; version: number; estado: string; fecha_emision: string;
  fecha_vencimiento: string | null; moneda: string; subtotal: number; descuento: number;
  impuestos: number; total: number; cliente_id: string | null; sede_id: string | null; participante_id?: string | null;
  cliente?: { nombre: string } | null;
};

type Sede = { id: string; nombre: string };
type SolicitudCatalogo = {
  id: string;
  participante_id: string;
  producto_id: string;
  nombre_cliente: string;
  telefono: string | null;
  email: string | null;
  cantidad: number;
  mensaje: string | null;
  estado: string;
  cotizacion_id: string | null;
  created_at: string;
  producto?: {
    nombre: string;
    slug: string;
    precio_desde: number | null;
    moneda: string;
    metal_principal: string | null;
    piedras: string | null;
    medidas: string | null;
    talla: string | null;
    descripcion: string | null;
  } | null;
};
type IdentidadComercial = { id: string; sede_id: string | null; participante_id?: string | null; nombre_comercial: string; moneda_codigo: string; moneda_simbolo: string; impuesto_activo: boolean; impuesto_nombre: string; impuesto_tasa: number; impuesto_incluido: boolean };


function money(n: number, moneda = "PEN") {
  const codigo = /^[A-Z]{3}$/.test(moneda) ? moneda : "PEN";
  const locale = ({ ARS: "es-AR", BOB: "es-BO", BRL: "pt-BR", CLP: "es-CL", COP: "es-CO", DOP: "es-DO", GYD: "en-GY", MXN: "es-MX", PEN: "es-PE", PYG: "es-PY", SRD: "nl-SR", USD: "en-US", UYU: "es-UY", VES: "es-VE" } as Record<string, string>)[codigo] ?? "es";
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency: codigo, maximumFractionDigits: 2 }).format(n);
  } catch {
    return `${codigo} ${Number(n || 0).toFixed(2)}`;
  }
}

function etiquetaEstadoCotizacion(estado: string) {
  const etiquetas: Record<string, string> = {
    borrador: "Borrador",
    enviada: "Enviada",
    requiere_revision: "Requiere cambios",
    aprobada: "Aprobada",
    rechazada: "Rechazada",
    vencida: "Vencida",
    cancelada: "Cancelada",
  };
  return etiquetas[estado] ?? estado;
}

function fechaHoyPeru() {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const valor = (tipo: string) => partes.find((parte) => parte.type === tipo)?.value ?? "";
  return valor("year") + "-" + valor("month") + "-" + valor("day");
}

function fechaVencimientoPorDefecto() {
  const [anio, mes, dia] = fechaHoyPeru().split("-").map(Number);
  const fecha = new Date(Date.UTC(anio ?? 2000, (mes ?? 1) - 1, (dia ?? 1) + 7));
  return fecha.toISOString().slice(0, 10);
}

function CotizacionesPage() {
  const { data: sesion } = useSesion();
  const { esDueno, sedeFiltro } = useSedeFiltroDueno();
  const navigate = useNavigate();
  const puedeGestionarCotizaciones =
    Boolean(sesion?.esAdmin) ||
    Boolean(sesion?.areas.some((area) => areaCoincide(area, "Área ventas")));
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [buscandoClientes, setBuscandoClientes] = useState(false);
  const [cotizaciones, setCotizaciones] = useState<Cotizacion[]>([]);
  const [solicitudesCatalogo, setSolicitudesCatalogo] = useState<SolicitudCatalogo[]>([]);
  const [solicitudEnConversion, setSolicitudEnConversion] = useState<SolicitudCatalogo | null>(null);
  const [actualizandoSolicitudId, setActualizandoSolicitudId] = useState<string | null>(null);
  const [eliminandoSolicitudId, setEliminandoSolicitudId] = useState<string | null>(null);
  const [solicitudPorEliminar, setSolicitudPorEliminar] = useState<SolicitudCatalogo | null>(null);
  const [errorSolicitud, setErrorSolicitud] = useState("");
  const [errorCargaCotizaciones, setErrorCargaCotizaciones] = useState("");
  const [reintentoCargaCotizaciones, setReintentoCargaCotizaciones] = useState(0);
  const [cargandoSolicitudes, setCargandoSolicitudes] = useState(false);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [identidad, setIdentidad] = useState<IdentidadComercial | null>(null);
  const [busca, setBusca] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [eliminandoId, setEliminandoId] = useState<string | null>(null);
  const [cotizacionPorEliminar, setCotizacionPorEliminar] = useState<Cotizacion | null>(null);
  const [errorEliminacion, setErrorEliminacion] = useState("");
  const [busquedaCliente, setBusquedaCliente] = useState("");
  const [clienteSeleccionado, setClienteSeleccionado] = useState<Cliente | null>(null);
  const [clienteDropdownAbierto, setClienteDropdownAbierto] = useState(false);
  const [clienteActivoIndex, setClienteActivoIndex] = useState(0);
  const [nuevoCliente, setNuevoCliente] = useState({ telefono: "", email: "" });
  const [errorCliente, setErrorCliente] = useState("");
  const [conceptos, setConceptos] = useState<ConceptoCotizacion[]>([{ id: crypto.randomUUID(), tipo: "modelo", descripcion: "", cantidad: 1, costo: 0, precio: 0 }]);
  const [impuestoActivo, setImpuestoActivo] = useState(true);
  const [form, setForm] = useState({ cliente_id: "", descuento: 0, moneda: "PEN", fecha_vencimiento: fechaVencimientoPorDefecto(), notas_cliente: "", notas_internas: "", tasaImpuesto: 18 });

  const cargar = async () => {
    const participantesConAcceso = esDueno
      ? (sesion?.participantes ?? []).filter((participante) =>
          sedeFiltro === TODAS_LAS_SEDES || participante.sede_id === sedeFiltro,
        )
      : sesion?.participante ? [sesion.participante] : [];
    const participanteIdsConAcceso = participantesConAcceso.map((participante) => participante.id);
    setCargandoSolicitudes(participanteIdsConAcceso.length > 0);
    const [{ data: q, error: qError }, { data: s, error: sedesError }, { data: identidadData }, solicitudesResult] = await Promise.all([
      supabase.from("cotizaciones").select("id,numero,version,estado,fecha_emision,fecha_vencimiento,moneda,subtotal,descuento,impuestos,total,cliente_id,sede_id,participante_id,cliente:clientes!cotizaciones_cliente_id_fkey(nombre)").order("created_at", { ascending: false }),
      supabase.from("sedes").select("id,nombre").eq("activa", true).order("nombre"),
      (async () => {
        const campos = "id,sede_id,participante_id,nombre_comercial,moneda_codigo,moneda_simbolo,impuesto_activo,impuesto_nombre,impuesto_tasa,impuesto_incluido";
        if (esDueno) {
          if (!sedeFiltro || sedeFiltro === TODAS_LAS_SEDES) return { data: null };
          return await supabase.from("identidades_comerciales").select(campos)
            .eq("sede_id", sedeFiltro).eq("activa", true)
            .order("updated_at", { ascending: false }).limit(1).maybeSingle();
        }

        const participanteId = sesion?.participante?.id;
        if (participanteId) {
          const porParticipante = await supabase.from("identidades_comerciales").select(campos)
            .eq("participante_id", participanteId).eq("activa", true)
            .order("updated_at", { ascending: false }).limit(1).maybeSingle();
          if (porParticipante.data) return porParticipante;
        }

        const sedeId = sesion?.participante?.sede_id;
        return sedeId
          ? await supabase.from("identidades_comerciales").select(campos)
              .eq("sede_id", sedeId).eq("activa", true)
              .order("updated_at", { ascending: false }).limit(1).maybeSingle()
          : { data: null };
      })(),
      participanteIdsConAcceso.length
        ? supabase.from("catalogo_solicitudes_cotizacion")
            .select("id,participante_id,producto_id,nombre_cliente,telefono,email,cantidad,mensaje,estado,cotizacion_id,created_at,producto:catalogo_productos!catalogo_solicitudes_cotizacion_producto_id_fkey(nombre,slug,precio_desde,moneda,metal_principal,piedras,medidas,talla,descripcion)")
            .in("participante_id", participanteIdsConAcceso)
            .order("created_at", { ascending: false })
            .limit(100)
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (qError || sedesError) {
      setErrorCargaCotizaciones(qError?.message ?? sedesError?.message ?? "No se pudo sincronizar la información comercial.");
    } else {
      setErrorCargaCotizaciones("");
    }
    if (q) setCotizaciones(q);
    if (s) setSedes(s);
    setCargandoSolicitudes(false);
    if (solicitudesResult.error) {
      setErrorSolicitud("No se pudieron cargar las solicitudes del catálogo. Verifica que la migración de solicitudes esté aplicada y que tu usuario tenga acceso al taller.");
      setSolicitudesCatalogo([]);
    } else {
      setErrorSolicitud("");
      setSolicitudesCatalogo((solicitudesResult.data ?? []) as unknown as SolicitudCatalogo[]);
    }
    const identidadActiva = (identidadData ?? null) as IdentidadComercial | null;
    setIdentidad(identidadActiva);
    setImpuestoActivo(identidadActiva ? Boolean(identidadActiva.impuesto_activo) : true);
    setForm((actual) => ({
      ...actual,
      moneda: identidadActiva?.moneda_codigo ?? "PEN",
      tasaImpuesto: identidadActiva ? (Number(identidadActiva.impuesto_tasa) || 0) : 18,
    }));
  };

  useEffect(() => {
    if (puedeGestionarCotizaciones) void cargar();
  }, [puedeGestionarCotizaciones, sesion?.participante?.id, sesion?.participantes, esDueno, sedeFiltro, reintentoCargaCotizaciones]);

  // Cambiar de sede invalida la selección de cliente anterior para no mezclar talleres.
  useEffect(() => {
    if (!esDueno) return;
    setForm((actual) => actual.cliente_id ? { ...actual, cliente_id: "" } : actual);
    setBusquedaCliente("");
    setClienteSeleccionado(null);
    setClienteDropdownAbierto(false);
    setClientes([]);
  }, [esDueno, sedeFiltro]);

  useEffect(() => {
    if (!puedeGestionarCotizaciones) return;
    const termino = busquedaCliente.trim();
    const sedeComercialId = esDueno ? (sedeFiltro === TODAS_LAS_SEDES ? null : sedeFiltro) : sesion?.participante?.sede_id;
    if (!sedeComercialId) {
      setClientes([]);
      setBuscandoClientes(false);
      return;
    }
    if (!esDueno && !sesion?.participante?.id) return;
    if (form.cliente_id && !termino) return;

    const timer = window.setTimeout(async () => {
      setBuscandoClientes(true);
      try {
        let query = supabase
          .from("clientes")
          .select("id,nombre,telefono,email")
          .eq("estado", "activo")
          .order("nombre")
          .limit(20);
        query = esDueno
          ? query.eq("sede_id", sedeComercialId)
          : query.eq("participante_id", sesion?.participante?.id ?? "");

        if (termino) {
          const limpio = termino.replace(/[%_,]/g, "");
          const patron = "%" + limpio + "%";
          query = query.or("nombre.ilike." + patron + ",telefono.ilike." + patron + ",email.ilike." + patron);
        } else {
          query = query.limit(0);
        }

        const { data, error } = await query;
        if (!error) setClientes(data ?? []);
      } finally {
        setBuscandoClientes(false);
      }
    }, termino ? 250 : 0);

    return () => window.clearTimeout(timer);
  }, [busquedaCliente, puedeGestionarCotizaciones, sesion?.participante?.id, sesion?.participante?.sede_id, form.cliente_id, esDueno, sedeFiltro]);

  // Una cotización es una entidad comercial; sus versiones son historial.
  // El listado muestra únicamente la versión vigente (la de mayor número)
  // para evitar duplicar visualmente la misma cotización.
  const cotizacionesVigentes = useMemo(() => {
    const mapa = new Map<string, Cotizacion>();
    for (const q of cotizaciones) {
      const clave = `${q.participante_id ?? "sin-participante"}|${q.numero}`;
      const actual = mapa.get(clave);
      if (!actual || Number(q.version) > Number(actual.version)) {
        mapa.set(clave, q);
      }
    }
    return Array.from(mapa.values()).filter((q) => !esDueno || sedeFiltro === TODAS_LAS_SEDES || q.sede_id === sedeFiltro).sort((a, b) => {
      const fechaA = new Date(a.fecha_emision).getTime();
      const fechaB = new Date(b.fecha_emision).getTime();
      return fechaB - fechaA || a.numero.localeCompare(b.numero);
    });
  }, [cotizaciones, esDueno, sedeFiltro]);

  const filtradas = useMemo(() => {
    const t = busca.trim().toLowerCase();
    if (!t) return cotizacionesVigentes;
    return cotizacionesVigentes.filter((q) => {
      const cliente = q.cliente?.nombre ?? "";
      return [q.numero, q.estado, cliente].join(" ").toLowerCase().includes(t);
    });
  }, [busca, cotizacionesVigentes]);

  const clientePredictivo = useMemo(() => {
    const termino = busquedaCliente.trim().toLowerCase();
    if (!termino || form.cliente_id) return null;
    const coincidencias = clientes.filter((cliente) =>
      [cliente.nombre, cliente.telefono, cliente.email]
        .filter(Boolean)
        .some((valor) => String(valor).toLowerCase().includes(termino)),
    );
    if (coincidencias.length === 1) return coincidencias[0];
    const exacto = coincidencias.find((cliente) =>
      [cliente.nombre, cliente.telefono, cliente.email]
        .filter(Boolean)
        .some((valor) => String(valor).toLowerCase() === termino),
    );
    return exacto ?? null;
  }, [busquedaCliente, clientes, form.cliente_id]);

  const coincidenciasCliente = useMemo(() => {
    const termino = busquedaCliente.trim().toLowerCase();
    if (!termino || form.cliente_id) return 0;
    return clientes.filter((cliente) =>
      [cliente.nombre, cliente.telefono, cliente.email]
        .filter(Boolean)
        .some((valor) => String(valor).toLowerCase().includes(termino)),
    ).length;
  }, [busquedaCliente, clientes, form.cliente_id]);

  const subtotalConceptos = conceptos.reduce((sum, item) => sum + Math.max(0, item.precio * item.cantidad), 0);
  const costoConceptos = conceptos.reduce((sum, item) => sum + Math.max(0, item.costo * item.cantidad), 0);
  const baseImponible = Math.max(0, subtotalConceptos - form.descuento);
  const tasaImpuestoDecimal = (Number(form.tasaImpuesto) || 0) / 100;
  const impuestoCalculado = impuestoActivo
    ? identidad?.impuesto_incluido
      ? baseImponible - baseImponible / (1 + tasaImpuestoDecimal || 1)
      : baseImponible * tasaImpuestoDecimal
    : 0;
  const totalAprobadas = cotizacionesVigentes.filter((q) => q.estado === "aprobada").reduce((s, q) => s + Number(q.total), 0);
  const irALista = () => document.getElementById("lista-cotizaciones")?.scrollIntoView({ behavior: "smooth", block: "start" });

  function prepararCotizacionDesdeSolicitud(solicitud: SolicitudCatalogo) {
    if (solicitud.cotizacion_id) {
      setErrorSolicitud("Esta solicitud ya tiene una cotización vinculada.");
      return;
    }
    setErrorSolicitud("");
    setSolicitudEnConversion(solicitud);
    setBusquedaCliente(solicitud.nombre_cliente);
    setClienteSeleccionado(null);
    setClienteDropdownAbierto(false);
    setNuevoCliente({ telefono: solicitud.telefono ?? "", email: solicitud.email ?? "" });
    setForm(actual => ({
      ...actual,
      cliente_id: "",
      moneda: solicitud.producto?.moneda || identidad?.moneda_codigo || "PEN",
      notas_cliente: solicitud.mensaje ?? "",
      notas_internas: `Solicitud del catálogo recibida el ${new Date(solicitud.created_at).toLocaleDateString("es-PE")} · Referencia ${solicitud.id}`,
    }));
    const producto = solicitud.producto;
    const descripcion = [
      producto?.nombre ?? "Producto solicitado desde el catálogo",
      producto?.metal_principal ? `Metal: ${producto.metal_principal}` : "",
      producto?.piedras ? `Piedras: ${producto.piedras}` : "",
      producto?.medidas ? `Medidas: ${producto.medidas}` : "",
      producto?.talla ? `Talla: ${producto.talla}` : "",
      producto?.descripcion ?? "",
      solicitud.mensaje ? `Personalización solicitada: ${solicitud.mensaje}` : "",
    ].filter(Boolean).join(" · ");
    setConceptos([{ id: crypto.randomUUID(), tipo: "modelo", descripcion, cantidad: Math.max(1, Number(solicitud.cantidad) || 1), costo: 0, precio: Math.max(0, Number(producto?.precio_desde) || 0) }]);
    setAbierto(true);
  }

  async function marcarSolicitudContactada(solicitud: SolicitudCatalogo) {
    const participantesConAcceso = esDueno
      ? (sesion?.participantes ?? []).filter((participante) =>
          sedeFiltro === TODAS_LAS_SEDES || participante.sede_id === sedeFiltro,
        )
      : sesion?.participante ? [sesion.participante] : [];
    if (!participantesConAcceso.some((participante) => participante.id === solicitud.participante_id) || actualizandoSolicitudId) return;
    setActualizandoSolicitudId(solicitud.id);
    setErrorSolicitud("");
    const { error } = await supabase.from("catalogo_solicitudes_cotizacion")
      .update({ estado: "contactada", updated_at: new Date().toISOString() })
      .eq("id", solicitud.id)
      .eq("participante_id", solicitud.participante_id)
      .is("cotizacion_id", null);
    if (error) {
      setErrorSolicitud("No se pudo actualizar el estado de la solicitud. Comprueba los permisos de Supabase.");
    } else {
      setSolicitudesCatalogo(items => items.map(item => item.id === solicitud.id ? { ...item, estado: "contactada" } : item));
    }
    setActualizandoSolicitudId(null);
  }

  async function eliminarSolicitudCatalogo(solicitud: SolicitudCatalogo) {
    if (!sesion?.esDueno || eliminandoSolicitudId) return;
    const participantesConAcceso = (sesion.participantes ?? []).map((participante) => participante.id);
    if (!participantesConAcceso.includes(solicitud.participante_id)) {
      setErrorSolicitud("No tienes acceso para eliminar esta solicitud.");
      return;
    }

    setEliminandoSolicitudId(solicitud.id);
    setErrorSolicitud("");
    try {
      const { error } = await supabase
        .from("catalogo_solicitudes_cotizacion")
        .delete()
        .eq("id", solicitud.id)
        .eq("participante_id", solicitud.participante_id);
      if (error) throw error;
      setSolicitudesCatalogo((actuales) => actuales.filter((item) => item.id !== solicitud.id));
      setSolicitudPorEliminar(null);
    } catch (error) {
      setErrorSolicitud(error instanceof Error ? error.message : "No se pudo eliminar la solicitud del catálogo.");
    } finally {
      setEliminandoSolicitudId(null);
    }
  }

  async function eliminarCotizacion(cotizacion: Cotizacion) {
    if (!sesion?.esDueno || eliminandoId) return;

    setEliminandoId(cotizacion.id);
    setErrorEliminacion("");
    try {
      const { count, error: contratoError } = await supabase
        .from("contratos")
        .select("id", { count: "exact", head: true })
        .eq("cotizacion_id", cotizacion.id);

      if (contratoError) throw contratoError;
      if ((count ?? 0) > 0) {
        throw new Error(
          "No se puede eliminar esta cotización porque ya está vinculada a un contrato. Primero debe gestionarse ese contrato.",
        );
      }

      const { error } = await supabase.from("cotizaciones").delete().eq("id", cotizacion.id);
      if (error) throw error;

      setCotizaciones((actuales) => actuales.filter((item) => item.id !== cotizacion.id));
    } catch (error) {
      setErrorEliminacion(
        error instanceof Error ? error.message : "No se pudo eliminar la cotización.",
      );
    } finally {
      setEliminandoId(null);
      setCotizacionPorEliminar(null);
    }
  }

  if (!puedeGestionarCotizaciones) {
    return (
      <AppShell titulo="Cotizaciones" subtitulo="Acceso restringido al área comercial.">
        <Panel titulo="Acceso restringido">
          <p className="p-6 text-sm text-muted-foreground">
            Esta sección contiene información comercial y financiera.
          </p>
        </Panel>
      </AppShell>
    );
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if ((!form.cliente_id && !busquedaCliente.trim()) || conceptos.some((item) => !item.descripcion.trim() || item.cantidad <= 0 || item.precio <= 0)) return;
    if (esDueno && (sedeFiltro === TODAS_LAS_SEDES || !sedeFiltro)) {
      setErrorCliente("Selecciona una sede específica desde Inicio antes de crear una cotización.");
      return;
    }
    setGuardando(true);
    setErrorCliente("");
    try {
      const primero = conceptos[0];
      if (!primero) return;
      const argumentos = {
        _cliente_id: form.cliente_id || null,
        _cliente_nombre: form.cliente_id ? null : busquedaCliente.trim(),
        _cliente_telefono: form.cliente_id ? null : nuevoCliente.telefono.trim() || null,
        _cliente_email: form.cliente_id ? null : nuevoCliente.email.trim() || null,
        _proyecto_joya_id: null,
        _sede_id: esDueno ? sedeFiltro : sesion?.participante?.sede_id ?? null,
        _moneda: form.moneda,
        _cantidad: primero.cantidad,
        _costo_unitario: primero.costo,
        _precio_unitario: primero.precio,
        _descuento: form.descuento,
        _impuestos: impuestoCalculado,
        _fecha_vencimiento: form.fecha_vencimiento || null,
        _fecha_entrega_solicitada: null,
        _notas_cliente: form.notas_cliente,
        _notas_internas: form.notas_internas,
        _descripcion: primero.descripcion,
      };
      const { data: cotizacionCreadaId, error: creacionError } = await supabase.rpc(
        "crear_cotizacion_comercial",
        argumentos as unknown as Parameters<typeof supabase.rpc<"crear_cotizacion_comercial">>[1],
      );
      if (creacionError || !cotizacionCreadaId) {
        throw creacionError ?? new Error("No se pudo crear la cotización.");
      }

      const { error: detallesError } = await supabase.rpc("guardar_detalles_cotizacion", { _cotizacion_id: cotizacionCreadaId, _detalles: conceptos.map((item, index) => ({ orden: index + 1, tipo: item.tipo, descripcion: item.descripcion.trim(), cantidad: item.cantidad, unidad: "und", costo_unitario: item.costo, precio_unitario: item.precio })) });
      if (detallesError) throw detallesError;

      let errorVinculoSolicitud = "";
      if (solicitudEnConversion) {
        const { data: cotizacionVinculada } = await supabase.from("cotizaciones")
          .select("cliente_id")
          .eq("id", cotizacionCreadaId)
          .maybeSingle();
        const clienteIdReal = (cotizacionVinculada?.cliente_id ?? form.cliente_id) || null;
        const { data: solicitudActualizada, error: vinculoError } = await supabase.from("catalogo_solicitudes_cotizacion")
          .update({
            cliente_id: clienteIdReal,
            cotizacion_id: cotizacionCreadaId,
            estado: "cotizada",
            updated_at: new Date().toISOString(),
          })
          .eq("id", solicitudEnConversion.id)
          .eq("participante_id", solicitudEnConversion.participante_id)
          .is("cotizacion_id", null)
          .select("id")
          .maybeSingle();
        if (vinculoError || !solicitudActualizada) {
          errorVinculoSolicitud = "La cotización se creó, pero no se pudo vincular a la solicitud original. No vuelvas a crearla; revisa la solicitud y los permisos de Supabase.";
          setErrorSolicitud(errorVinculoSolicitud);
        } else {
          setSolicitudesCatalogo(items => items.map(item => item.id === solicitudEnConversion.id ? { ...item, cotizacion_id: String(cotizacionCreadaId), cliente_id: clienteIdReal, estado: "cotizada" } : item));
          setErrorSolicitud("");
        }
      }

      setAbierto(false);
      setBusquedaCliente("");
      setClienteSeleccionado(null);
      setClienteDropdownAbierto(false);
      setNuevoCliente({ telefono: "", email: "" });
      setImpuestoActivo(Boolean(identidad?.impuesto_activo));
      setForm({ cliente_id: "", descuento: 0, moneda: identidad?.moneda_codigo ?? "PEN", fecha_vencimiento: fechaVencimientoPorDefecto(), notas_cliente: "", notas_internas: "", tasaImpuesto: Number(identidad?.impuesto_tasa ?? 18) });
      setConceptos([{ id: crypto.randomUUID(), tipo: "modelo", descripcion: "", cantidad: 1, costo: 0, precio: 0 }]);
      setBusquedaCliente("");
      const huboSolicitud = Boolean(solicitudEnConversion);
      setSolicitudEnConversion(null);
      await cargar();
      if (errorVinculoSolicitud) {
        setErrorSolicitud(errorVinculoSolicitud);
      } else {
        await navigate({ to: "/cotizaciones/$id", params: { id: cotizacionCreadaId } });
      }
    } catch (error) {
      const mensaje =
        error && typeof error === "object" && "message" in error
          ? String((error as { message?: unknown }).message ?? "")
          : error instanceof Error
            ? error.message
            : "";
      setErrorCliente(mensaje || "No se pudo guardar la cotización.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <AppShell
      titulo="Cotizaciones"
      ocultarEncabezado
      acciones={
        <>
          <FichaDorada indicador="Directorio" titulo="Cotizaciones" valor={cotizacionesVigentes.length} descripcion="Cotizaciones vigentes" onClick={() => { setBusca(""); irALista(); }} icono={<FileText className="size-5" strokeWidth={1.7} />} />
          <FichaDorada indicador="Estado" titulo="Enviadas" valor={cotizacionesVigentes.filter(q => q.estado === "enviada").length} descripcion="Cotizaciones enviadas al cliente" onClick={() => { setBusca("enviada"); irALista(); }} icono={<Send className="size-5" strokeWidth={1.7} />} />
          <FichaDorada indicador="Atención" titulo="Requieren revisión" valor={cotizacionesVigentes.filter(q => q.estado === "requiere_revision").length} descripcion="Cambios solicitados por clientes" onClick={() => { setBusca("requiere_revision"); irALista(); }} icono={<Clock3 className="size-5" strokeWidth={1.7} />} />
          <FichaDorada indicador="Estado" titulo="Aprobadas" valor={cotizacionesVigentes.filter(q => q.estado === "aprobada").length} descripcion="Cotizaciones aprobadas" onClick={() => { setBusca("aprobada"); irALista(); }} icono={<CheckCircle2 className="size-5" strokeWidth={1.7} />} />
          <FichaDorada indicador="Comercial" titulo="Total aprobado" valor={money(totalAprobadas)} descripcion="Valor de cotizaciones aprobadas" onClick={() => { setBusca("aprobada"); irALista(); }} icono={<BadgeDollarSign className="size-5" strokeWidth={1.7} />} />
          <button type="button" onClick={() => { setSolicitudEnConversion(null); setErrorSolicitud(""); setAbierto(true); }} className="group relative min-h-[150px] min-w-[170px] overflow-hidden rounded-2xl border border-gold/25 bg-card px-5 py-5 text-left text-foreground shadow-[0_18px_45px_-28px_hsl(var(--gold)/0.28)] transition-all duration-300 hover:-translate-y-1 hover:border-gold/40 hover:shadow-[0_24px_50px_-24px_hsl(var(--gold)/0.38)]">
            <span className="pointer-events-none absolute -right-10 -top-10 size-28 rounded-full bg-gold/10 blur-2xl transition-all group-hover:bg-gold/15" />
            <span className="relative flex h-full flex-col justify-between">
              <span className="grid size-10 place-items-center rounded-xl border border-gold/25 bg-gold/10 text-gold transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-110"><Plus className="size-5" /></span>
              <span><span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-gold/80">Acción</span><span className="mt-1 block text-lg font-semibold">Nueva cotización</span></span>
            </span>
          </button>
        </>
      }
    >
      <div className="space-y-6">
        <section id="solicitudes-catalogo" className="overflow-hidden rounded-2xl border border-gold/20 bg-card shadow-[0_18px_50px_-35px_rgba(0,0,0,.22)]">
          <div className="flex flex-col gap-3 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold/80">Entrada comercial</p>
              <h2 className="mt-1 text-lg font-semibold">Solicitudes del catálogo</h2>
              <p className="mt-1 text-xs text-muted-foreground">Consultas recibidas desde las fichas públicas de tus joyas.</p>
            </div>
            <div className="rounded-xl border border-gold/15 bg-gold/[0.04] px-3 py-2 text-xs text-muted-foreground">
              {solicitudesCatalogo.filter(item => !item.cotizacion_id && ["pendiente", "contactada"].includes(item.estado)).length} pendientes de cotización
            </div>
          </div>
          {errorSolicitud ? <p role="alert" className="mx-5 mt-4 rounded-xl border border-danger/20 bg-danger-soft px-3 py-2 text-xs text-danger">{errorSolicitud}</p> : null}
          {cargandoSolicitudes ? <p className="p-5 text-sm text-muted-foreground">Cargando solicitudes…</p> : solicitudesCatalogo.length ? (
            <div className="divide-y divide-border">
              {solicitudesCatalogo.map(solicitud => (
                <article key={solicitud.id} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{solicitud.producto?.nombre ?? "Joya del catálogo"}</h3>
                      <span className={"rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide " + (solicitud.cotizacion_id ? "border-gold/30 bg-gold/10 text-gold" : "border-border text-muted-foreground")}>
                        {solicitud.cotizacion_id ? "Cotizada" : solicitud.estado === "contactada" ? "Contactada" : solicitud.estado === "descartada" ? "Descartada" : solicitud.estado === "cerrada" ? "Cerrada" : "Pendiente"}
                      </span>
                    </div>
                    <p className="mt-1 text-sm">{solicitud.nombre_cliente} <span className="text-muted-foreground">· Cantidad: {solicitud.cantidad}</span></p>
                    <p className="mt-1 text-xs text-muted-foreground">{[solicitud.telefono, solicitud.email].filter(Boolean).join(" · ") || "Sin teléfono ni correo"} · {new Date(solicitud.created_at).toLocaleString("es-PE")}</p>
                    {solicitud.mensaje ? <p className="mt-2 whitespace-pre-wrap rounded-lg bg-surface-muted/50 px-3 py-2 text-xs text-muted-foreground">{solicitud.mensaje}</p> : null}
                    {solicitud.producto ? <p className="mt-2 text-xs text-muted-foreground">{[solicitud.producto.metal_principal, solicitud.producto.piedras, solicitud.producto.medidas, solicitud.producto.talla].filter(Boolean).join(" · ")}</p> : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    {!solicitud.cotizacion_id && !["cerrada", "descartada"].includes(solicitud.estado) ? <>
                      {solicitud.estado === "pendiente" ? <button type="button" disabled={actualizandoSolicitudId !== null} onClick={() => void marcarSolicitudContactada(solicitud)} className="rounded-xl border border-border px-3 py-2 text-xs font-medium transition hover:border-gold/30 disabled:opacity-50">{actualizandoSolicitudId === solicitud.id ? "Actualizando…" : "Marcar contactada"}</button> : null}
                      <button type="button" onClick={() => prepararCotizacionDesdeSolicitud(solicitud)} className="rounded-xl border border-gold/30 bg-gold/10 px-3 py-2 text-xs font-semibold text-foreground transition hover:bg-gold/15">Crear cotización</button>
                    </> : null}
                    {solicitud.cotizacion_id ? <Link to="/cotizaciones/$id" params={{ id: solicitud.cotizacion_id }} className="rounded-xl border border-gold/30 bg-gold/10 px-3 py-2 text-xs font-semibold">Ver cotización</Link> : null}
                    {sesion?.esDueno ? (
                      <button
                        type="button"
                        title={eliminandoSolicitudId === solicitud.id ? "Eliminando…" : "Eliminar solicitud"}
                        aria-label={eliminandoSolicitudId === solicitud.id ? "Eliminando solicitud" : `Eliminar solicitud de ${solicitud.nombre_cliente}`}
                        disabled={eliminandoSolicitudId !== null}
                        onClick={() => { setErrorSolicitud(""); setSolicitudPorEliminar(solicitud); }}
                        className="inline-flex size-9 items-center justify-center rounded-lg border border-danger/20 text-danger transition hover:bg-danger-soft disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="px-5 py-10 text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-2xl border border-gold/15 bg-gold/[0.04] text-gold"><FileText className="size-5" /></span>
              <p className="mt-3 text-sm font-medium">Todavía no hay solicitudes del catálogo</p>
              <p className="mt-1 text-xs text-muted-foreground">Cuando un cliente solicite una cotización desde una ficha pública, aparecerá aquí.</p>
            </div>
          )}
        </section>
        <AlertDialog open={solicitudPorEliminar !== null} onOpenChange={(open) => {
          if (!open && !eliminandoSolicitudId) setSolicitudPorEliminar(null);
        }}>
          <AlertDialogContent className="mx-4 max-w-sm rounded-2xl">
            <AlertDialogHeader>
              <AlertDialogTitle>Eliminar solicitud del catálogo</AlertDialogTitle>
              <AlertDialogDescription>
                ¿Deseas eliminar definitivamente la solicitud de "{solicitudPorEliminar?.nombre_cliente}"?
                <span className="mt-2 block font-medium text-destructive">Esta acción no se puede deshacer.</span>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={eliminandoSolicitudId !== null}>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                disabled={!solicitudPorEliminar || eliminandoSolicitudId !== null}
                onClick={() => { if (solicitudPorEliminar) void eliminarSolicitudCatalogo(solicitudPorEliminar); }}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {eliminandoSolicitudId ? "Eliminando..." : "Eliminar solicitud"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <section id="lista-cotizaciones" className="scroll-mt-6 overflow-hidden rounded-2xl border border-gold/15 bg-card shadow-[0_18px_50px_-35px_rgba(0,0,0,.28)]">
          <div className="flex flex-col gap-4 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold/80">Gestión comercial</p>
              <h2 className="mt-1 text-lg font-semibold">Cotizaciones del taller</h2>
              <p className="mt-1 text-xs text-muted-foreground">Presupuestos vinculados a clientes y conceptos comerciales.</p>
              {errorEliminacion ? <p className="mt-2 text-xs text-danger">{errorEliminacion}</p> : null}
            </div>
            <div className="hidden items-center gap-2 rounded-xl border border-gold/15 bg-gold/[0.025] px-3 py-2 text-[10px] text-muted-foreground sm:flex"><Clock3 className="size-3.5 text-gold/65" /> Seguimiento comercial</div>
          </div>
          <div className="border-b border-border p-4 sm:p-5">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar por número, cliente o estado..." className="h-11 w-full rounded-xl border border-border bg-background pl-9 pr-4 text-sm outline-none transition focus:border-gold/40 focus:ring-1 focus:ring-gold/15" />
            </label>
          </div>
          {errorCargaCotizaciones ? <div role="alert" className="mx-4 my-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/20 bg-danger-soft px-3 py-3 text-xs text-danger"><span>No se pudo sincronizar la lista de cotizaciones: {errorCargaCotizaciones}</span><button type="button" onClick={() => setReintentoCargaCotizaciones((actual) => actual + 1)} className="rounded-lg border border-danger/25 px-3 py-2 font-semibold hover:bg-danger/10">Reintentar carga</button></div> : null}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-y border-border bg-surface-muted/45 text-[10px] uppercase tracking-wider text-muted-foreground">
                {["Cotización","Cliente","Taller","Estado","Emisión","Total",...(sesion?.esDueno ? ["Acciones"] : [])].map(h => <th key={h} className="px-4 py-3">{h}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-border">
                {!errorCargaCotizaciones && filtradas.map(q => {
                  const cliente = q.cliente;
                  return <tr key={q.id} className="group transition-colors hover:bg-gold/[0.06]">
                    <td className="p-0 font-medium">
                      <Link to="/cotizaciones/$id" params={{ id: q.id }} className="block px-5 py-4 focus:bg-gold/[0.08] focus:outline-none">{q.numero} <span className="text-xs text-muted-foreground">v{q.version}</span></Link>
                    </td>
                    <td className="p-0"><Link to="/cotizaciones/$id" params={{ id: q.id }} className="block px-5 py-4 focus:bg-gold/[0.08] focus:outline-none"><span className="font-medium">{cliente?.nombre ?? "—"}</span></Link></td>
                    <td className="p-0"><Link to="/cotizaciones/$id" params={{ id: q.id }} className="block px-5 py-4 text-muted-foreground focus:bg-gold/[0.08] focus:outline-none">{sedes.find(s => s.id === q.sede_id)?.nombre ?? "Taller no asignado"}</Link></td>
                    <td className="p-0"><Link to="/cotizaciones/$id" params={{ id: q.id }} className="block px-5 py-4 focus:bg-gold/[0.08] focus:outline-none"><span className={"rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider " + (q.estado === "requiere_revision" ? "border-gold/30 bg-gold/10 text-gold" : "border-gold/15 bg-gold/[0.035] text-muted-foreground")}>{etiquetaEstadoCotizacion(q.estado)}</span></Link></td>
                    <td className="p-0 text-xs text-muted-foreground"><Link to="/cotizaciones/$id" params={{ id: q.id }} className="block px-5 py-4 focus:bg-gold/[0.08] focus:outline-none">{q.fecha_emision}</Link></td>
                    <td className="p-0 text-right font-semibold tabular-nums"><Link to="/cotizaciones/$id" params={{ id: q.id }} className="block px-5 py-4 focus:bg-gold/[0.08] focus:outline-none">{money(Number(q.total), q.moneda)}</Link></td>
                    {sesion?.esDueno ? (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          title={eliminandoId === q.id ? "Eliminando…" : "Eliminar cotización"}
                          aria-label={eliminandoId === q.id ? `Eliminando ${q.numero}` : `Eliminar ${q.numero}`}
                          disabled={eliminandoId !== null}
                          onClick={() => { setErrorEliminacion(""); setCotizacionPorEliminar(q); }}
                          className="inline-flex size-9 items-center justify-center rounded-lg border border-danger/20 text-danger transition hover:bg-danger-soft disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </td>
                    ) : null}
                  </tr>;
                })}
                {!errorCargaCotizaciones && filtradas.length === 0 && <tr><td colSpan={sesion?.esDueno ? 7 : 6} className="px-5 py-14 text-center"><span className="mx-auto grid size-14 place-items-center rounded-2xl border border-gold/15 bg-gold/[0.025] text-gold/70"><FileText className="size-6" /></span><p className="mt-3 text-sm font-medium">Todavía no hay cotizaciones</p><p className="mt-1 text-xs text-muted-foreground">Crea la primera para iniciar el seguimiento comercial.</p></td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <AlertDialog open={cotizacionPorEliminar !== null} onOpenChange={(open) => {
          if (!open && !eliminandoId) setCotizacionPorEliminar(null);
        }}>
          <AlertDialogContent className="mx-4 max-w-sm rounded-2xl">
            <AlertDialogHeader>
              <AlertDialogTitle>Eliminar cotización</AlertDialogTitle>
              <AlertDialogDescription>
                ¿Deseas eliminar la cotización "{cotizacionPorEliminar?.numero}"?
                <span className="mt-2 block font-medium text-destructive">Esta acción no se puede deshacer.</span>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={eliminandoId !== null}>Cancelar</AlertDialogCancel>
              <AlertDialogAction disabled={!cotizacionPorEliminar || eliminandoId !== null}
                onClick={() => { if (cotizacionPorEliminar) void eliminarCotizacion(cotizacionPorEliminar); }}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                {eliminandoId ? "Eliminando..." : "Eliminar cotización"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {abierto && <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/10 p-4 backdrop-blur-sm">
          <form onSubmit={guardar} className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-gold/15 bg-card p-5 shadow-[0_30px_80px_-35px_hsl(var(--gold)/0.35)]">
            <div className="mb-5 flex items-start justify-between"><div><h2 className="font-display text-2xl">Nueva cotización</h2><p className="text-sm text-muted-foreground">Costo interno separado del precio al cliente.</p></div><button type="button" onClick={() => { setAbierto(false); setSolicitudEnConversion(null); }} className="rounded-full border border-border px-3 py-1">×</button></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="relative min-w-0">
                <label htmlFor="cliente-cotizacion" className="text-xs text-muted-foreground">Cliente</label>
                <div className="relative mt-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    id="cliente-cotizacion"
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={!form.cliente_id && clienteDropdownAbierto && Boolean(busquedaCliente.trim())}
                    aria-controls="resultados-clientes-cotizacion"
                    aria-activedescendant={!form.cliente_id && clienteDropdownAbierto && clientes[clienteActivoIndex] ? `cliente-opcion-${clientes[clienteActivoIndex].id}` : undefined}
                    autoComplete="off"
                    value={busquedaCliente}
                    onFocus={() => { if (!form.cliente_id && busquedaCliente.trim()) setClienteDropdownAbierto(true); }}
                    onChange={e => {
                      setBusquedaCliente(e.target.value);
                      setClienteSeleccionado(null);
                      setClienteActivoIndex(0);
                      setClienteDropdownAbierto(true);
                      if (form.cliente_id) setForm(actual => ({...actual, cliente_id:""}));
                    }}
                    onKeyDown={e => {
                      if (e.key === "ArrowDown" && clientes.length) {
                        e.preventDefault();
                        setClienteDropdownAbierto(true);
                        setClienteActivoIndex(index => (index + 1) % clientes.length);
                      } else if (e.key === "ArrowUp" && clientes.length) {
                        e.preventDefault();
                        setClienteDropdownAbierto(true);
                        setClienteActivoIndex(index => (index - 1 + clientes.length) % clientes.length);
                      } else if (e.key === "Enter" && clienteDropdownAbierto && clientes[clienteActivoIndex] && !form.cliente_id) {
                        e.preventDefault();
                        const cliente = clientes[clienteActivoIndex];
                        setForm(actual => ({...actual, cliente_id:cliente.id}));
                        setClienteSeleccionado(cliente);
                        setBusquedaCliente(cliente.nombre);
                        setClienteDropdownAbierto(false);
                      } else if (e.key === "Escape") {
                        setClienteDropdownAbierto(false);
                      }
                    }}
                    placeholder="Buscar por nombre, teléfono o correo…"
                    className={`h-11 w-full rounded-lg border bg-background pl-9 pr-10 text-sm outline-none transition focus:border-gold/45 focus:ring-2 focus:ring-gold/10 ${form.cliente_id ? "border-gold/35" : "border-border"}`}
                  />
                  {form.cliente_id ? (
                    <button type="button" aria-label="Cambiar cliente seleccionado" onClick={() => {
                      setForm(actual => ({...actual, cliente_id:""}));
                      setClienteSeleccionado(null);
                      setBusquedaCliente("");
                      setClientes([]);
                      setClienteDropdownAbierto(false);
                    }} className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition hover:bg-gold/10 hover:text-foreground">
                      <X className="size-4" />
                    </button>
                  ) : null}
                </div>
                {!form.cliente_id && clienteDropdownAbierto && busquedaCliente.trim() ? (
                  <div id="resultados-clientes-cotizacion" role="listbox" aria-label="Clientes coincidentes" className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-gold/20 bg-card p-1.5 shadow-[0_18px_45px_-20px_hsl(var(--foreground)/0.35)]">
                    {buscandoClientes ? (
                      <div className="flex items-center gap-2 px-3 py-3 text-xs text-muted-foreground"><span className="size-3 animate-spin rounded-full border-2 border-gold/25 border-t-gold" />Buscando clientes…</div>
                    ) : clientes.length ? clientes.map((cliente, index) => (
                      <button
                        id={`cliente-opcion-${cliente.id}`}
                        key={cliente.id}
                        type="button"
                        role="option"
                        aria-selected={index === clienteActivoIndex}
                        onMouseEnter={() => setClienteActivoIndex(index)}
                        onClick={() => {
                          setForm(actual => ({...actual, cliente_id:cliente.id}));
                          setClienteSeleccionado(cliente);
                          setBusquedaCliente(cliente.nombre);
                          setClienteDropdownAbierto(false);
                        }}
                        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition ${index === clienteActivoIndex ? "bg-gold/10" : "hover:bg-gold/[0.06]"}`}
                      >
                        <span className="grid size-9 shrink-0 place-items-center rounded-full border border-gold/20 bg-gold/[0.07] text-xs font-semibold text-gold">{cliente.nombre.trim().split(/\s+/).slice(0, 2).map(parte => parte[0] ?? "").join("").toUpperCase()}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-foreground">{cliente.nombre}</span>
                          <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{[cliente.telefono, cliente.email].filter(Boolean).join(" · ") || "Sin teléfono ni correo registrados"}</span>
                        </span>
                        {index === clienteActivoIndex ? <span className="text-[10px] font-medium text-gold">Seleccionar ↵</span> : null}
                      </button>
                    )) : (
                      <div className="px-3 py-3">
                        <p className="text-xs font-medium text-foreground">No encontramos clientes con esa búsqueda.</p>
                        <p className="mt-1 text-[11px] text-muted-foreground">Puedes continuar y registrar un cliente nuevo con ese nombre.</p>
                      </div>
                    )}
                  </div>
                ) : null}
                {form.cliente_id ? (
                  <div className="mt-2 flex items-center gap-2 rounded-lg border border-gold/20 bg-gold/[0.055] px-3 py-2">
                    <CheckCircle2 className="size-4 shrink-0 text-gold" />
                    <span className="min-w-0 flex-1"><span className="block text-[10px] uppercase tracking-wider text-muted-foreground">Cliente seleccionado</span><span className="block truncate text-xs font-medium text-foreground">{clienteSeleccionado?.nombre ?? busquedaCliente}</span></span>
                    <button type="button" onClick={() => { setForm(actual => ({...actual, cliente_id:""})); setClienteSeleccionado(null); setBusquedaCliente(""); setClientes([]); }} className="text-[11px] font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">Cambiar</button>
                  </div>
                ) : busquedaCliente.trim() ? (
                  <p className="mt-1 text-[11px] text-muted-foreground">Selecciona un resultado o continúa para registrar un cliente nuevo.</p>
                ) : <p className="mt-1 text-[11px] text-muted-foreground">Busca un cliente existente por nombre, teléfono o correo.</p>}
              </div>
              {!form.cliente_id && busquedaCliente.trim() ? (
                <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
                  <label className="text-xs text-muted-foreground">Teléfono del nuevo cliente
                    <input value={nuevoCliente.telefono} onChange={e => setNuevoCliente({...nuevoCliente, telefono:e.target.value})} placeholder="Ej. +51 999 999 999" className="mt-1 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm" />
                  </label>
                  <label className="text-xs text-muted-foreground">Correo del nuevo cliente
                    <input type="email" value={nuevoCliente.email} onChange={e => setNuevoCliente({...nuevoCliente, email:e.target.value})} placeholder="cliente@correo.com" className="mt-1 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm" />
                  </label>
                </div>
              ) : null}
              <section className="sm:col-span-2 overflow-hidden rounded-2xl border border-gold/15 bg-gradient-to-b from-gold/[0.035] to-transparent">
  <div className="flex items-center justify-between gap-4 border-b border-gold/10 px-4 py-4 sm:px-5">
    <div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-xl border border-gold/20 bg-card text-gold"><FileText className="size-4" /></span><div><p className="text-sm font-semibold tracking-tight">Conceptos de la cotización</p><p className="mt-0.5 text-[11px] text-muted-foreground">Añade productos, servicios o trabajos y define su precio.</p></div></div>
    <button type="button" onClick={() => setConceptos(items => [...items, { id: crypto.randomUUID(), tipo: "modelo", descripcion: "", cantidad: 1, costo: 0, precio: 0 }])} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-gold/25 bg-card px-3 text-xs font-semibold text-foreground shadow-sm transition hover:border-gold/45 hover:bg-gold/5"><Plus className="size-3.5 text-gold" /> Agregar</button>
  </div>
  <div className="hidden grid-cols-[minmax(0,1.15fr)_76px_128px_128px_34px] gap-2 px-5 pb-2 pt-4 sm:grid"><span className="text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Concepto y descripción</span><span className="text-center text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Cant.</span><span className="text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Costo interno</span><span className="text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Precio cliente</span><span /></div>
  <div className="space-y-2 px-4 pb-4 pt-2 sm:px-5 sm:pt-0">
    {conceptos.map((item, index) => (
      <div key={item.id} className="group rounded-xl border border-border/80 bg-card p-3 transition hover:border-gold/20 hover:shadow-sm sm:grid sm:grid-cols-[minmax(0,1fr)_76px_128px_128px_34px] sm:items-end sm:gap-2">
        <div><div className="mb-1.5 flex items-center gap-2 sm:hidden"><span className="grid size-5 place-items-center rounded-md bg-gold/10 text-[9px] font-bold text-gold">{index + 1}</span><span className="text-[9px] font-bold uppercase tracking-[0.15em] text-muted-foreground">Concepto</span></div><label className="text-[10px] font-medium text-muted-foreground">Tipo<select value={item.tipo} onChange={e => setConceptos(items => items.map(x => x.id === item.id ? { ...x, tipo: e.target.value as TipoPartida } : x))} className="mt-1 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm">{tiposPartida.map(tipo => <option key={tipo.value} value={tipo.value}>{tipo.label}</option>)}</select></label><label className="mt-2 block text-[10px] font-medium text-muted-foreground">Descripción<input required value={item.descripcion} onChange={e => setConceptos(items => items.map(x => x.id === item.id ? { ...x, descripcion: e.target.value } : x))} placeholder="Ej. Anillo de oro 18K" className="mt-1 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none transition placeholder:text-muted-foreground/55 focus:border-gold/45 focus:ring-2 focus:ring-gold/10" /></label></div>
        <label className="text-[10px] font-medium text-muted-foreground">Cantidad<input required type="number" min="1" step="1" value={item.cantidad} onChange={e => setConceptos(items => items.map(x => x.id === item.id ? { ...x, cantidad: Number(e.target.value) || 1 } : x))} className="mt-1 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-center outline-none focus:border-gold/45 focus:ring-2 focus:ring-gold/10" /></label>
        <label className="text-[10px] font-medium text-muted-foreground">Costo interno<input type="number" min="0" step="0.01" value={item.costo || ""} onChange={e => setConceptos(items => items.map(x => x.id === item.id ? { ...x, costo: Number(e.target.value) || 0 } : x))} className="mt-1 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-gold/45 focus:ring-2 focus:ring-gold/10" placeholder="0.00" /></label>
        <label className="text-[10px] font-medium text-muted-foreground">Precio cliente<input required type="number" min="0.01" step="0.01" value={item.precio || ""} onChange={e => setConceptos(items => items.map(x => x.id === item.id ? { ...x, precio: Number(e.target.value) || 0 } : x))} className="mt-1 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm font-medium outline-none focus:border-gold/45 focus:ring-2 focus:ring-gold/10" placeholder="0.00" /></label>
        <div className="flex items-center justify-between pt-2 sm:block sm:pb-1"><span className="text-[10px] text-muted-foreground sm:hidden">Total de partida</span>{conceptos.length > 1 ? <button type="button" onClick={() => setConceptos(items => items.filter(x => x.id !== item.id))} title="Quitar concepto" aria-label={`Quitar concepto ${index + 1}`} className="ml-auto grid size-8 place-items-center rounded-lg text-muted-foreground transition hover:bg-danger-soft hover:text-danger"><Trash2 className="size-3.5" /></button> : <span className="block size-8" />}</div>
        <div className="col-span-full flex items-center justify-end border-t border-border/60 pt-2 text-xs sm:col-start-3 sm:col-span-2 sm:mt-1 sm:border-0"><span className="text-muted-foreground">Total&nbsp;</span><strong className="tabular-nums text-foreground">{money(item.precio * item.cantidad, form.moneda)}</strong></div>
      </div>
    ))}
  </div>
</section>
<label className="text-xs text-muted-foreground">Moneda<select value={form.moneda} onChange={e => setForm({...form,moneda:e.target.value})} className="mt-1 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm"><option value={identidad?.moneda_codigo ?? "PEN"}>{identidad?.moneda_simbolo ? `${identidad.moneda_simbolo} ` : ""}{identidad?.moneda_codigo ?? "PEN"} · moneda del taller</option>{(identidad?.moneda_codigo ?? "PEN") !== "USD" ? <option value="USD">US$ USD · alternativa</option> : null}</select></label>
              <div className="hidden sm:block" />
              <div className="text-xs text-muted-foreground"><div className="mb-2 rounded-lg border border-border bg-surface-muted/40 px-3 py-2"><b className="text-foreground">{identidad?.nombre_comercial ?? "Taller"}</b><span className="ml-2">{identidad?.impuesto_nombre ?? "Impuesto"} configurado: {Number(identidad?.impuesto_tasa ?? 0)}%</span></div><div className="flex items-center justify-between gap-3"><span>Impuesto (%)</span><button type="button" onClick={() => setImpuestoActivo(v => !v)} aria-pressed={impuestoActivo} title={impuestoActivo ? "Desactivar impuesto" : "Activar impuesto"} className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[10px] font-semibold transition ${impuestoActivo ? "border-gold/25 bg-gold/10 text-gold" : "border-border bg-background text-muted-foreground"}`}>{impuestoActivo ? <ToggleRight className="size-4" /> : <ToggleLeft className="size-4" />}{impuestoActivo ? "Activo" : "Desactivado"}</button></div><input type="number" min="0" max="100" step="0.01" value={form.tasaImpuesto} disabled={!impuestoActivo} onChange={e => setForm({...form,tasaImpuesto:Number(e.target.value) || 0})} className="mt-1 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm disabled:cursor-not-allowed disabled:opacity-50" /><span className="mt-1 block text-[10px] text-muted-foreground">{impuestoActivo ? "Se aplicará sobre el subtotal después del descuento." : "El impuesto no se aplicará a esta cotización."}</span></div>
              <label className="text-xs text-muted-foreground">Válida hasta<input type="date" min={fechaHoyPeru()} value={form.fecha_vencimiento} onChange={e => setForm({...form,fecha_vencimiento:e.target.value})} className="mt-1 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm" /><span className="mt-1 block text-[10px] text-muted-foreground">7 días por defecto. Puedes ajustarla según el acuerdo comercial.</span></label>
              <label className="text-xs text-muted-foreground">Descuento
                <input type="number" min="0" step="0.01" value={form.descuento} onChange={e => setForm({...form,descuento:Number(e.target.value) || 0})} className="mt-1 h-11 w-full rounded-lg border border-border bg-background px-3 text-sm" />
                <span className="mt-1 block text-[10px] text-muted-foreground">Se descuenta del subtotal antes del impuesto.</span>
              </label>
              <div className="hidden sm:block" />
              <label className="text-xs text-muted-foreground sm:col-span-2">Nota para cliente<textarea value={form.notas_cliente} onChange={e => setForm({...form,notas_cliente:e.target.value})} rows={2} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" /></label>
              <label className="text-xs text-muted-foreground sm:col-span-2">Nota interna<textarea value={form.notas_internas} onChange={e => setForm({...form,notas_internas:e.target.value})} rows={2} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" /></label>
            </div>
            {errorCliente ? <div className="mb-3 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-xs text-danger">{errorCliente}</div> : null}
            <div className="mt-5 rounded-xl border border-gold/15 bg-gold/[0.025] p-4"><div className="flex items-center justify-between text-xs text-muted-foreground"><span>Subtotal</span><strong className="text-foreground">{money(subtotalConceptos, form.moneda)}</strong></div><div className="mt-2 flex items-center justify-between text-xs text-muted-foreground"><span>Costo interno</span><strong className="text-foreground">{money(costoConceptos, form.moneda)}</strong></div><div className="mt-2 flex items-center justify-between text-xs text-muted-foreground"><span>Descuento</span><strong className="text-foreground">{money(form.descuento, form.moneda)}</strong></div><div className="mt-2 flex items-center justify-between text-xs text-muted-foreground"><span>Impuesto</span><strong className="text-foreground">{money(impuestoCalculado, form.moneda)}</strong></div><div className="mt-3 flex items-center justify-between border-t border-gold/10 pt-3"><span className="text-sm font-semibold">Total al cliente</span><strong className="text-xl">{money(Math.max(0, subtotalConceptos-form.descuento+impuestoCalculado), form.moneda)}</strong></div></div>
            <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => { setAbierto(false); setSolicitudEnConversion(null); }} className="rounded-xl border border-border px-4 py-2 text-sm transition hover:border-gold/30 hover:bg-gold/5">Cancelar</button><button type="submit" disabled={guardando} className="rounded-xl border border-gold/25 bg-card px-4 py-2 text-sm font-semibold text-foreground transition hover:bg-gold/5 disabled:opacity-50">{guardando ? "Guardando…" : "Crear cotización"}</button></div>
          </form>
        </div>}
      </div>
    </AppShell>
  );
}
