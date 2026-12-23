import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { CalendarDays, Clock3, Video, Plus, CheckCircle2, XCircle, CalendarCheck, UserRound, Building2, RefreshCw, ChevronLeft, ChevronRight, Trash2, Pencil, Save, X, Search } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { useSesion } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/agenda")({
  head: () => ({ meta: [{ title: "Agenda — Aurum Lab" }] }),
  component: AgendaPage,
});

type Horario = { id: string; inicio_at: string; fin_at: string; zona_horaria: string; invitacion_titulo: string | null; invitacion_descripcion: string | null; invitacion_url: string | null; };
type DiaDisponibilidad = { fecha: string; disponible: boolean };
type Evento = { id: string; titulo: string; tipo: "reunion" | "capacitacion" | "evento" | "bloqueo" | "vacaciones" | "otro"; descripcion: string | null; inicio_at: string; fin_at: string; todo_el_dia: boolean; };
type SolicitudDemo = { id: string; empresa: string; nombre: string; telefono: string; email: string; interes: string; horario_preferido: string | null; estado: "pendiente" | "contactado" | "demo_agendada" | "cerrado"; created_at: string; fecha_reunion_at: string | null; };
type Reserva = {
  id: string; horario_id: string; tema: string; descripcion: string | null; estado: "pendiente" | "confirmada" | "cancelada" | "realizada";
  enlace_reunion: string | null; nota_administrador: string | null; created_at: string; inicio_at: string; fin_at: string;
  solicitante_nombre: string; taller_nombre: string; solicitante_id: string;
};
const db = supabase as any;
const temas = ["Configuración inicial de la plataforma", "Gestión de clientes, cotizaciones y pedidos", "Catálogo digital y visor 3D", "AURUM RENDER y herramientas de diseño", "Mi Nube y archivos", "Capacitación general", "Otra consulta"];
const tipoEventoLabel: Record<Evento["tipo"], string> = { reunion: "Reunión", capacitacion: "Capacitación", evento: "Evento", bloqueo: "Bloqueo", vacaciones: "Vacaciones", otro: "Otro" };
const estadoLabel: Record<Reserva["estado"], string> = { pendiente: "Pendiente", confirmada: "Confirmada", cancelada: "Cancelada", realizada: "Realizada" };
const estadoClass: Record<Reserva["estado"], string> = {
  pendiente: "border-amber-300 bg-amber-50 text-amber-800",
  confirmada: "border-emerald-300 bg-emerald-50 text-emerald-800",
  cancelada: "border-border bg-muted text-muted-foreground",
  realizada: "border-sky-300 bg-sky-50 text-sky-800",
};
const ZONA_ADMINISTRATIVA = "America/Lima";
function fechaClaveCalendario(value: Date) { return `${value.getFullYear()}-${String(value.getMonth()+1).padStart(2,"0")}-${String(value.getDate()).padStart(2,"0")}`; }
function fechaClaveZona(value: Date, zona = ZONA_ADMINISTRATIVA) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(value);
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
function fechaHoraZona(value: string, zona = ZONA_ADMINISTRATIVA) {
  return new Intl.DateTimeFormat("es-PE", { timeZone: zona, dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}
function horaLocalLimaAISO(fecha: string, hora: string) {
  return new Date(`${fecha}T${hora}:00-05:00`);
}
function fechaHoraInputLima(value: string) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA_ADMINISTRATIVA, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(value));
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? "";
  return { fecha: `${get("year")}-${get("month")}-${get("day")}`, hora: `${get("hour")}:${get("minute")}` };
}
function zonaClienteLabel() {
  const zona = Intl.DateTimeFormat().resolvedOptions().timeZone || "hora local";
  const ciudad = zona.split("/").pop()?.replace(/_/g, " ") ?? zona;
  const offset = new Intl.DateTimeFormat("es", { timeZone: zona, timeZoneName: "short" }).format(new Date()).split(" ").pop();
  return `${ciudad} · ${offset}`;
}
function fechaHora(value: string) {
  return new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}
function fechaLocal(date: Date) {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 16);
}

const INTERESES_DEMO = [
  "AURUM RENDER",
  "Curso: Diseño CAD 3D para Joyería y Manufactura Aditiva con Inteligencia Artificial",
  "Calculadoras y herramientas técnicas",
  "Gestión de clientes, cotizaciones y pedidos",
  "Mi Nube y catálogo digital",
  "Quiero conocer toda la plataforma"
];
function MensajeSolicitudDemo({ solicitud }: { solicitud: SolicitudDemo }) {
  const [interes, setInteres] = useState(solicitud.interes);
  const enlaceAgenda = "https://tallerdeljoyero.com/agenda-demo";
  const yaAgendada = solicitud.estado === "demo_agendada" && Boolean(solicitud.fecha_reunion_at);
  const fechaDemo = solicitud.fecha_reunion_at
    ? new Date(solicitud.fecha_reunion_at).toLocaleString("es-PE", { dateStyle: "long", timeStyle: "short" })
    : "";
  const contenidoPorInteres: Record<string, string> = {
    "AURUM RENDER": "Te compartiremos información de AURUM RENDER, nuestro render 3D especializado en joyería, y podemos mostrarte materiales, gemas, iluminación y fotografía de producto.",
    "Curso: Diseño CAD 3D para Joyería y Manufactura Aditiva con Inteligencia Artificial": "Te enviaremos la información del curso de Diseño CAD 3D para Joyería: contenidos, modalidad, sesiones, laboratorios y opciones de matrícula.",
    "Calculadoras y herramientas técnicas": "Te orientaremos sobre las calculadoras de aleaciones, cálculos de metal y demás herramientas técnicas disponibles para tu trabajo.",
    "Gestión de clientes, cotizaciones y pedidos": "Te mostraremos cómo organizar clientes, cotizaciones, pedidos y el seguimiento de tu taller desde AURUM LAB.",
    "Mi Nube y catálogo digital": "Te explicaremos cómo organizar archivos en Mi Nube y compartir diseños mediante tu catálogo digital.",
    "Quiero conocer toda la plataforma": "Prepararemos un recorrido por las herramientas de AURUM LAB, enfocándonos en las funciones más útiles para tu taller.",
  };
  const detalle = yaAgendada
    ? "¡Tu demostración personalizada ya está coordinada! Te esperamos en la fecha y hora reservadas. Si necesitas hacer algún cambio, responde a este mensaje y te ayudaremos."
    : (contenidoPorInteres[interes] || "Te brindaremos información y orientación sobre lo que necesitas conocer de AURUM LAB.") + "\n\nSi deseas una demostración personalizada, elige el día y horario disponible en nuestro calendario:";
  const mensaje = [
    "Hola " + solicitud.nombre + ", 👋",
    "",
    "Gracias por tu interés en AURUM LAB" + (solicitud.empresa ? " y en " + solicitud.empresa : "") + ".",
    "",
    "Interés: " + interes + ".",
    "",
    detalle,
    yaAgendada ? "" : enlaceAgenda,
    "",
    yaAgendada ? "Tu demostración está reservada para: " + fechaDemo + "." : (solicitud.horario_preferido ? "Horario preferido que nos indicaste: " + solicitud.horario_preferido + "." : ""),
    "",
    "¡Quedamos atentos!",
    "Equipo AURUM LAB",
  ].filter(Boolean).join("\n");
  return <div className="w-full space-y-2 rounded-xl border border-gold/25 bg-gold/5 p-3">
    <p className="text-xs font-semibold text-gold-deep">Personaliza el mensaje antes de contactar</p>
    <label className="block space-y-1"><span className="text-xs font-medium">Interés (opciones del formulario web)</span><select value={interes} onChange={e => setInteres(e.target.value)} className="w-full rounded-lg border bg-background px-2.5 py-2 text-xs">{INTERESES_DEMO.map(op => <option key={op} value={op}>{op}</option>)}</select></label>
    <p className="text-[11px] text-muted-foreground">El texto se adapta al interés seleccionado y al estado de la solicitud. Si ya tiene una demostración agendada, incluye la fecha reservada y no invita a reservar otra. Nombre, empresa y horario preferido se completan automáticamente.</p>
    <textarea readOnly value={mensaje} rows={8} className="w-full resize-y rounded-lg border bg-background p-2.5 text-xs leading-5 text-foreground" aria-label="Vista previa del mensaje" />
    <div className="flex flex-wrap gap-2"><button type="button" onClick={() => { void navigator.clipboard.writeText(mensaje).then(() => toast.success("Mensaje copiado", { description: "Ya puedes pegarlo en WhatsApp." })).catch(() => toast.error("No se pudo copiar", { description: "Selecciona y copia el mensaje manualmente." })); }} className="rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-accent">Copiar mensaje</button><a href={"https://wa.me/" + solicitud.telefono.replace(/\\D/g, "") + "?text=" + encodeURIComponent(mensaje)} target="_blank" rel="noreferrer" className="rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-accent">WhatsApp</a></div>
  </div>;
}
function AgendaPage() {
  const { data: sesion } = useSesion();
  const qc = useQueryClient();
  const esAdministrador = Boolean(sesion?.esDueno && (sesion.participante?.nombre.trim().toLocaleLowerCase("es") === "fadilab" || sesion.participantes.some((p) => p.nombre.trim().toLocaleLowerCase("es") === "fadilab")));
  const [horarioSeleccionado, setHorarioSeleccionado] = useState("");
  const [tema, setTema] = useState(temas[0]);
  const [descripcion, setDescripcion] = useState("");
  const [fecha, setFecha] = useState(() => fechaLocal(new Date(Date.now() + 24 * 60 * 60 * 1000)).slice(0, 10));
  const [horaInicio, setHoraInicio] = useState("10:00");
  const [horaFin, setHoraFin] = useState("10:30");
  const [filtro, setFiltro] = useState<"todas" | "pendiente" | "confirmada" | "realizada">("todas");
  const [mesVisible, setMesVisible] = useState(() => { const p = fechaHoraInputLima(new Date().toISOString()); return new Date(Number(p.fecha.slice(0,4)), Number(p.fecha.slice(5,7))-1, 1); });
  const [fechaSeleccionada, setFechaSeleccionada] = useState(() => fechaClaveZona(new Date()));
  const [eventoTitulo, setEventoTitulo] = useState("");
  const [eventoTipo, setEventoTipo] = useState<Evento["tipo"]>("reunion");
  const [eventoDescripcion, setEventoDescripcion] = useState("");
  const [eventoInicio, setEventoInicio] = useState("09:00");
  const [eventoFin, setEventoFin] = useState("10:00");
  const [mostrarFormularioEvento, setMostrarFormularioEvento] = useState(false);
  const [mostrarPublicacionHorarios, setMostrarPublicacionHorarios] = useState(false);
  const [horariosSeleccionados, setHorariosSeleccionados] = useState<string[]>([]);
  const [horarioEditando, setHorarioEditando] = useState<string | null>(null);
  const [horaInicioEdicion, setHoraInicioEdicion] = useState("09:00");
  const [horaFinEdicion, setHoraFinEdicion] = useState("09:30");
  const [invitacionEditando, setInvitacionEditando] = useState<string | null>(null);
  const [invitacionTitulo, setInvitacionTitulo] = useState("");
  const [invitacionDescripcion, setInvitacionDescripcion] = useState("");
  const [invitacionUrl, setInvitacionUrl] = useState("");
  const [busquedaSolicitudes, setBusquedaSolicitudes] = useState("");
  const [estadoSolicitudes, setEstadoSolicitudes] = useState<"todas" | "pendiente" | "contactado" | "demo_agendada" | "cerrado">("todas");
  const [paginaSolicitudes, setPaginaSolicitudes] = useState(1);
  const solicitudesPorPagina = 10;

  const horarios = useQuery<Horario[]>({
    queryKey: ["agenda-horarios"],
    enabled: Boolean(sesion?.user.id),
    queryFn: async () => {
      const { data, error } = await db.rpc("agenda_listar_horarios");
      if (error) throw error;
      return (data ?? []) as Horario[];
    },
  });
  const inicioMes = new Date(mesVisible.getFullYear(), mesVisible.getMonth(), 1);
  const finMes = new Date(mesVisible.getFullYear(), mesVisible.getMonth() + 1, 1);
  const diasDisponibilidad = useQuery<DiaDisponibilidad[]>({
    queryKey: ["agenda-dias-disponibilidad", mesVisible.getFullYear(), mesVisible.getMonth()],
    enabled: Boolean(sesion?.user.id && esAdministrador),
    queryFn: async () => {
      const desde = [inicioMes.getFullYear(), String(inicioMes.getMonth() + 1).padStart(2, "0"), "01"].join("-");
      const hasta = [finMes.getFullYear(), String(finMes.getMonth() + 1).padStart(2, "0"), "01"].join("-");
      const { data, error } = await db.rpc("agenda_listar_dias_disponibilidad", { _desde: desde, _hasta: hasta });
      if (error) throw error;
      return (data ?? []) as DiaDisponibilidad[];
    },
  });
  const eventos = useQuery<Evento[]>({
    queryKey: ["agenda-eventos", mesVisible.getFullYear(), mesVisible.getMonth()],
    enabled: Boolean(sesion?.user.id && esAdministrador),
    queryFn: async () => {
      const { data, error } = await db.rpc("agenda_listar_eventos", { _desde: inicioMes.toISOString(), _hasta: finMes.toISOString() });
      if (error) throw error;
      return (data ?? []) as Evento[];
    },
  });
  const solicitudesDemo = useQuery<SolicitudDemo[]>({
    queryKey: ["agenda-solicitudes-demo"],
    enabled: Boolean(sesion?.user.id && esAdministrador),
    queryFn: async () => {
      const { data, error } = await db.rpc("agenda_listar_solicitudes_demo");
      if (error) throw error;
      return (data ?? []) as SolicitudDemo[];
    },
    refetchInterval: 30_000,
  });
  const reservas = useQuery<Reserva[]>({
    queryKey: ["agenda-reservas", sesion?.user.id, esAdministrador],
    enabled: Boolean(sesion?.user.id),
    queryFn: async () => {
      const { data, error } = await db.rpc("agenda_listar_reservas");
      if (error) throw error;
      return (data ?? []) as Reserva[];
    },
  });
  const invalidar = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["agenda-horarios"] }),
      qc.invalidateQueries({ queryKey: ["agenda-dias-disponibilidad"] }),
      qc.invalidateQueries({ queryKey: ["agenda-reservas"] }),
      qc.invalidateQueries({ queryKey: ["agenda-eventos"] }),
      qc.invalidateQueries({ queryKey: ["agenda-solicitudes-demo"] }),
    ]);
  };
  const reservar = useMutation({
    mutationFn: async () => {
      const { error } = await db.rpc("agenda_reservar", { _horario_id: horarioSeleccionado, _tema: tema, _descripcion: descripcion.trim() || null });
      if (error) throw error;
    },
    onSuccess: async () => { toast.success("Solicitud enviada", { description: "El administrador revisará tu solicitud y confirmará la asesoría." }); setHorarioSeleccionado(""); setDescripcion(""); await invalidar(); },
    onError: (error: Error) => toast.error("No se pudo reservar", { description: error.message }),
  });
  const cambiarDisponibilidadDia = useMutation({
    mutationFn: async (disponible: boolean) => {
      const { error } = await db.rpc("agenda_establecer_disponibilidad_dia", {
        _fecha: fechaSeleccionada,
        _disponible: disponible,
      });
      if (error) throw error;
    },
    onSuccess: async (_data, disponible) => {
      toast.success(disponible ? "Día habilitado" : "Día bloqueado", {
        description: disponible
          ? "Ahora puedes publicar horarios para este día."
          : "No se ofrecerán nuevos horarios de este día. Las reservas existentes se conservan.",
      });
      await invalidar();
    },
    onError: (error: Error) => toast.error("No se pudo actualizar el día", { description: error.message }),
  });
  const crearHorario = useMutation({
    mutationFn: async () => {
      const fechaBloque = esAdministrador ? fechaSeleccionada : fecha;
      const inicio = esAdministrador ? horaLocalLimaAISO(fechaBloque, horaInicio) : new Date(`${fechaBloque}T${horaInicio}:00`);
      const fin = esAdministrador ? horaLocalLimaAISO(fechaBloque, horaFin) : new Date(`${fechaBloque}T${horaFin}:00`);
      if (!Number.isFinite(inicio.getTime()) || !Number.isFinite(fin.getTime()) || fin <= inicio || inicio <= new Date()) throw new Error("Selecciona una fecha futura y una hora final posterior a la inicial.");
      const { error } = await db.rpc("agenda_crear_horario", { _inicio_at: inicio.toISOString(), _fin_at: fin.toISOString(), _zona_horaria: ZONA_ADMINISTRATIVA });
      if (error) throw error;
    },
    onSuccess: async () => { toast.success("Horario publicado"); await invalidar(); },
    onError: (error: Error) => toast.error("No se pudo crear el horario", { description: error.message }),
  });
  const actualizarHorario = useMutation({
    mutationFn: async ({ id, inicio, fin }: { id: string; inicio: string; fin: string }) => {
      const inicioAt = horaLocalLimaAISO(fechaSeleccionada, inicio);
      const finAt = horaLocalLimaAISO(fechaSeleccionada, fin);
      if (!Number.isFinite(inicioAt.getTime()) || !Number.isFinite(finAt.getTime()) || finAt <= inicioAt || inicioAt <= new Date()) {
        throw new Error("Selecciona una hora futura y una hora final posterior a la inicial.");
      }
      const { error } = await db.rpc("agenda_actualizar_horario", {
        _horario_id: id,
        _inicio_at: inicioAt.toISOString(),
        _fin_at: finAt.toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      setHorarioEditando(null);
      toast.success("Horario actualizado");
      await invalidar();
    },
    onError: (error: Error) => toast.error("No se pudo editar el horario", { description: error.message }),
  });
  const guardarInvitacion = useMutation({
    mutationFn: async ({ id }: { id: string }) => {
      const titulo = invitacionTitulo.trim();
      const descripcion = invitacionDescripcion.trim();
      const url = invitacionUrl.trim();
      if (titulo && titulo.length < 3) throw new Error("El título debe tener al menos 3 caracteres.");
      if (titulo && !descripcion) throw new Error("Escribe una descripción para la invitación.");
      if (url && !/^https:\/\//i.test(url)) throw new Error("El enlace debe comenzar con https://");
      const { error } = await db.rpc("agenda_guardar_invitacion_horario", {
        _horario_id: id, _titulo: titulo || null,
        _descripcion: descripcion || null, _url: url || null,
      });
      if (error) throw error;
    },
    onSuccess: async () => { setInvitacionEditando(null); toast.success("Invitación guardada"); await invalidar(); },
    onError: (error: Error) => toast.error("No se pudo guardar la invitación", { description: error.message }),
  });
  const eliminarHorarios = useMutation({
    mutationFn: async (ids: string[]) => {
      const { data, error } = await db.rpc("agenda_eliminar_horarios", { _horario_ids: ids });
      if (error) throw error;
      return data?.[0] ?? { eliminados: 0, protegidos: ids.length };
    },
    onSuccess: async (resultado: { eliminados: number; protegidos: number }) => {
      setHorariosSeleccionados([]);
      if (resultado.eliminados > 0 && resultado.protegidos > 0) {
        toast.success(`${resultado.eliminados} horario(s) eliminado(s)`, { description: `${resultado.protegidos} horario(s) se conservaron porque tienen reservas o demostraciones asociadas.` });
      } else if (resultado.eliminados > 0) {
        toast.success(`${resultado.eliminados} horario(s) eliminado(s)`);
      } else {
        toast.error("No se eliminaron horarios", { description: "Los bloques seleccionados tienen reservas o demostraciones asociadas." });
      }
      await invalidar();
    },
    onError: (error: Error) => toast.error("No se pudieron eliminar los horarios", { description: error.message }),
  });
  const crearEvento = useMutation({
    mutationFn: async () => {
      const inicio = horaLocalLimaAISO(fechaSeleccionada, eventoInicio);
      const fin = horaLocalLimaAISO(fechaSeleccionada, eventoFin);
      if (eventoTitulo.trim().length < 3) throw new Error("Escribe un título de al menos 3 caracteres.");
      if (!Number.isFinite(inicio.getTime()) || !Number.isFinite(fin.getTime()) || fin <= inicio || inicio <= new Date()) throw new Error("Selecciona un horario futuro y una hora final posterior.");
      const { error } = await db.rpc("agenda_crear_evento", { _titulo: eventoTitulo.trim(), _tipo: eventoTipo, _descripcion: eventoDescripcion.trim() || null, _inicio_at: inicio.toISOString(), _fin_at: fin.toISOString(), _todo_el_dia: false });
      if (error) throw error;
    },
    onSuccess: async () => { toast.success("Evento agregado al calendario", { description: "Ese bloque ya no estará disponible para asesorías." }); setEventoTitulo(""); setEventoDescripcion(""); setMostrarFormularioEvento(false); await invalidar(); },
    onError: (error: Error) => toast.error("No se pudo agregar el evento", { description: error.message }),
  });
  const eliminarEvento = useMutation({
    mutationFn: async (id: string) => { const { error } = await db.rpc("agenda_eliminar_evento", { _evento_id: id }); if (error) throw error; },
    onSuccess: async () => { toast.success("Evento eliminado"); await invalidar(); },
    onError: (error: Error) => toast.error("No se pudo eliminar el evento", { description: error.message }),
  });
  const actualizarReserva = useMutation({
    mutationFn: async ({ id, estado }: { id: string; estado: Reserva["estado"] }) => {
      const { error } = await db.rpc("agenda_actualizar_reserva", { _reserva_id: id, _estado: estado, _enlace_reunion: null, _nota_administrador: null });
      if (error) throw error;
    },
    onSuccess: async () => { toast.success("Reserva actualizada"); await invalidar(); },
    onError: (error: Error) => toast.error("No se pudo actualizar", { description: error.message }),
  });
  const actualizarSolicitudDemo = useMutation({
    mutationFn: async ({ id, estado }: { id: string; estado: SolicitudDemo["estado"] }) => {
      const { error } = await db.rpc("agenda_actualizar_solicitud_demo", { _solicitud_id: id, _estado: estado });
      if (error) throw error;
    },
    onSuccess: async () => { toast.success("Solicitud actualizada"); await qc.invalidateQueries({ queryKey: ["agenda-solicitudes-demo"] }); },
    onError: (error: Error) => toast.error("No se pudo actualizar la solicitud", { description: error.message }),
  });
  const cancelar = useMutation({
    mutationFn: async (id: string) => { const { error } = await db.rpc("agenda_cancelar_reserva", { _reserva_id: id }); if (error) throw error; },
    onSuccess: async () => { toast.success("Solicitud cancelada"); await invalidar(); },
    onError: (error: Error) => toast.error("No se pudo cancelar", { description: error.message }),
  });

  const misReservas = useMemo(() => (reservas.data ?? []).filter((r) => esAdministrador || r.solicitante_id === sesion?.user.id), [reservas.data, esAdministrador, sesion?.user.id]);
  const reservasFiltradas = misReservas.filter((r) => filtro === "todas" || r.estado === filtro);
  const horariosFuturos = (horarios.data ?? []).filter((h) => new Date(h.inicio_at) > new Date());
  const slotsDia = horariosFuturos.filter((h) => new Date(h.inicio_at).toLocaleDateString("en-CA") === fecha);
  const horariosDiaSeleccionado = horariosFuturos.filter((h) => new Date(h.inicio_at).toLocaleDateString("en-CA") === fechaSeleccionada);
  const diaDisponibilidad = (diasDisponibilidad.data ?? []).find((d) => d.fecha === fechaSeleccionada);
  const diaDisponible = diaDisponibilidad?.disponible === true;
  const solicitudesFiltradas = useMemo(() => {
    const termino = busquedaSolicitudes.trim().toLocaleLowerCase("es");
    return (solicitudesDemo.data ?? []).filter((d) => {
      const coincideEstado = estadoSolicitudes === "todas" || d.estado === estadoSolicitudes;
      const coincideTexto = !termino || [d.empresa, d.nombre, d.email, d.telefono, d.interes]
        .some((valor) => valor.toLocaleLowerCase("es").includes(termino));
      return coincideEstado && coincideTexto;
    });
  }, [solicitudesDemo.data, busquedaSolicitudes, estadoSolicitudes]);
  const totalPaginasSolicitudes = Math.max(1, Math.ceil(solicitudesFiltradas.length / solicitudesPorPagina));
  const solicitudesPagina = solicitudesFiltradas.slice((paginaSolicitudes - 1) * solicitudesPorPagina, paginaSolicitudes * solicitudesPorPagina);
  const conteoSolicitudes = {
    pendientes: (solicitudesDemo.data ?? []).filter((d) => d.estado === "pendiente").length,
    contactados: (solicitudesDemo.data ?? []).filter((d) => d.estado === "contactado").length,
    coordinados: (solicitudesDemo.data ?? []).filter((d) => d.estado === "demo_agendada").length,
    cerrados: (solicitudesDemo.data ?? []).filter((d) => d.estado === "cerrado").length,
  };
  const diasDisponiblesMap = new Map((diasDisponibilidad.data ?? []).map((d) => [d.fecha, d.disponible]));
  const slotsPorFecha = new Map<string, Horario[]>();
  horariosFuturos.forEach((h) => {
    const dia = new Date(h.inicio_at).toLocaleDateString("en-CA");
    slotsPorFecha.set(dia, [...(slotsPorFecha.get(dia) ?? []), h]);
  });
  const calendarioCliente = Array.from({ length: 42 }, (_, i) => {
    const offset = (new Date(mesVisible.getFullYear(), mesVisible.getMonth(), 1).getDay() + 6) % 7;
    const dia = new Date(mesVisible.getFullYear(), mesVisible.getMonth(), i - offset + 1);
    return { date: dia, iso: dia.toLocaleDateString("en-CA"), inMonth: dia.getMonth() === mesVisible.getMonth(), slots: slotsPorFecha.get(dia.toLocaleDateString("en-CA")) ?? [] };
  });

  return (
    <AppShell titulo="Agenda" atrasMovil={{ to: "/inicio" }}>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-3 pb-3 pt-1 sm:px-4 sm:pt-2 md:gap-4 md:px-5 md:pb-5 md:pt-2">
        <header className="rounded-2xl border border-gold/20 bg-gradient-to-br from-card via-card to-gold/5 p-5 md:p-7">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-deep">AURUM LAB · ACOMPAÑAMIENTO</p>
          <h1 className="mt-2 font-display text-3xl">Agenda de asesorías</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Reserva una sesión personalizada para resolver dudas y aprovechar mejor las herramientas de la plataforma.</p>
        </header>

        {esAdministrador ? (
          <>
          <div className="rounded-2xl border border-gold/25 bg-card p-5 shadow-card md:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h2 className="flex items-center gap-2 text-xl font-semibold"><UserRound className="size-5 text-gold-deep" /> Solicitudes de demostración</h2><p className="mt-1 text-sm text-muted-foreground">Bandeja comercial de interesados. Las solicitudes cerradas se conservan en el historial.</p></div>
              <button type="button" onClick={() => solicitudesDemo.refetch()} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-accent"><RefreshCw className="size-3.5"/> Actualizar</button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <button type="button" onClick={() => {setEstadoSolicitudes("pendiente");setPaginaSolicitudes(1);}} className={"rounded-xl border p-3 text-left transition "+(estadoSolicitudes==="pendiente"?"border-amber-400 bg-amber-50":"bg-background hover:bg-accent")}><p className="text-2xl font-semibold tabular-nums text-amber-700">{conteoSolicitudes.pendientes}</p><p className="text-xs text-muted-foreground">Pendientes</p></button>
              <button type="button" onClick={() => {setEstadoSolicitudes("contactado");setPaginaSolicitudes(1);}} className={"rounded-xl border p-3 text-left transition "+(estadoSolicitudes==="contactado"?"border-sky-400 bg-sky-50":"bg-background hover:bg-accent")}><p className="text-2xl font-semibold tabular-nums text-sky-700">{conteoSolicitudes.contactados}</p><p className="text-xs text-muted-foreground">Contactados</p></button>
              <button type="button" onClick={() => {setEstadoSolicitudes("demo_agendada");setPaginaSolicitudes(1);}} className={"rounded-xl border p-3 text-left transition "+(estadoSolicitudes==="demo_agendada"?"border-emerald-400 bg-emerald-50":"bg-background hover:bg-accent")}><p className="text-2xl font-semibold tabular-nums text-emerald-700">{conteoSolicitudes.coordinados}</p><p className="text-xs text-muted-foreground">Demo coordinada</p></button>
              <button type="button" onClick={() => {setEstadoSolicitudes("cerrado");setPaginaSolicitudes(1);}} className={"rounded-xl border p-3 text-left transition "+(estadoSolicitudes==="cerrado"?"border-slate-400 bg-slate-100":"bg-background hover:bg-accent")}><p className="text-2xl font-semibold tabular-nums text-slate-700">{conteoSolicitudes.cerrados}</p><p className="text-xs text-muted-foreground">Cerrados</p></button>
            </div>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><input value={busquedaSolicitudes} onChange={(e)=>{setBusquedaSolicitudes(e.target.value);setPaginaSolicitudes(1);}} placeholder="Buscar empresa, persona, correo, teléfono o interés…" className="w-full rounded-lg border bg-background py-2.5 pl-9 pr-3 text-sm outline-none focus:border-gold"/></div>
              <select value={estadoSolicitudes} onChange={(e)=>{setEstadoSolicitudes(e.target.value as typeof estadoSolicitudes);setPaginaSolicitudes(1);}} className="rounded-lg border bg-background px-3 py-2.5 text-sm"><option value="todas">Todos los estados</option><option value="pendiente">Pendientes</option><option value="contactado">Contactados</option><option value="demo_agendada">Demo coordinada</option><option value="cerrado">Cerrados</option></select>
            </div>
            {solicitudesDemo.isLoading ? <p className="py-6 text-center text-sm text-muted-foreground">Cargando solicitudes…</p> : null}
            {solicitudesDemo.isError ? <p className="mt-4 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">No se pudieron cargar las solicitudes. Verifica la función SQL agenda_listar_solicitudes_demo.</p> : null}
            <div className="mt-4 grid gap-3 md:grid-cols-2">
                            {solicitudesPagina.map((d) => <article key={d.id} className="rounded-xl border bg-background p-4">
                <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold">{d.empresa}</p><p className="mt-1 text-xs text-muted-foreground">{d.nombre} · {fechaHoraZona(d.created_at)}</p></div><span className={"rounded-full border px-2.5 py-1 text-[11px] font-semibold " + (d.estado === "pendiente" ? "border-amber-300 bg-amber-50 text-amber-800" : d.estado === "contactado" ? "border-sky-300 bg-sky-50 text-sky-800" : "border-emerald-300 bg-emerald-50 text-emerald-800")}>{d.estado === "pendiente" ? "Pendiente" : d.estado === "contactado" ? "Contactado" : d.estado === "demo_agendada" ? "Demo coordinada" : "Cerrado"}</span></div>
                <div className="mt-3 space-y-1 text-sm text-muted-foreground"><p>{d.email}</p><p>{d.telefono}</p><p className="pt-1 text-xs">Interés: {d.interes}</p>{d.horario_preferido ? <p className="text-xs">Horario preferido: {d.horario_preferido}</p> : null}{d.fecha_reunion_at ? <div className="mt-2 rounded-lg border border-indigo-200 bg-indigo-50 p-2 text-xs text-indigo-900"><p className="font-semibold">Demostración reservada</p><p>{fechaHoraZona(d.fecha_reunion_at)} · Discord</p><a href="https://discord.gg/TEjqZUcbg" target="_blank" rel="noreferrer" className="mt-1 inline-flex font-semibold underline">Abrir servidor de Discord</a></div> : null}</div>
                <div className="mt-3 flex flex-wrap gap-2">
                <MensajeSolicitudDemo solicitud={d}/><a href={"https://wa.me/" + d.telefono.replace(/\\D/g, "") + "?text=" + encodeURIComponent("Hola " + d.nombre + ", 👋\\n\\nGracias por tu interés en AURUM LAB. Vimos que deseas conocer " + d.interes + ".\\n\\nPuedes elegir directamente el día y horario que mejor te acomode en nuestro calendario de demostraciones: https://tallerdeljoyero.com/agenda-demo\\n\\nLas sesiones son online y duran aproximadamente 20–30 minutos.\\n\\n¡Te esperamos!\\nEquipo AURUM LAB")} target="_blank" rel="noreferrer" className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100">WhatsApp · Enviar agenda</a><a href={"mailto:" + d.email + "?subject=" + encodeURIComponent("Confirmación de tu demostración de AURUM LAB") + "&body=" + encodeURIComponent("Hola " + d.nombre + ",\n\nTu demostración de AURUM LAB está reservada para " + (d.fecha_reunion_at ? fechaHoraZona(d.fecha_reunion_at) : "la fecha coordinada") + ".\n\nNos reuniremos por Discord: https://discord.gg/TEjqZUcbg\n\nSaludos,\nEquipo AURUM LAB\nfabricaciondigital@hotmail.com")} className="rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-accent">Correo</a>{d.estado === "pendiente" ? <button type="button" onClick={() => actualizarSolicitudDemo.mutate({id:d.id,estado:"contactado"})} className="rounded-lg bg-ink px-3 py-2 text-xs font-semibold text-ink-foreground">Marcar contactado</button> : null}{d.estado !== "demo_agendada" ? <button type="button" onClick={() => actualizarSolicitudDemo.mutate({id:d.id,estado:"demo_agendada"})} className="rounded-lg border border-emerald-300 px-3 py-2 text-xs font-semibold text-emerald-800">Marcar demo coordinada</button> : null}{d.estado === "cerrado" ? <button type="button" onClick={() => actualizarSolicitudDemo.mutate({id:d.id,estado:"pendiente"})} className="rounded-lg border border-amber-300 px-3 py-2 text-xs font-semibold text-amber-800">Reabrir</button> : <button type="button" onClick={() => actualizarSolicitudDemo.mutate({id:d.id,estado:"cerrado"})} className="rounded-lg border px-3 py-2 text-xs font-semibold text-muted-foreground">Cerrar</button>}</div>
              </article>)}
            </div>
            {!solicitudesDemo.isLoading && !solicitudesDemo.isError && solicitudesFiltradas.length===0 ? <p className="mt-4 rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{(solicitudesDemo.data ?? []).length===0 ? "Todavía no hay solicitudes de demostración." : "No hay solicitudes que coincidan con esos filtros."}</p> : null}
            {!solicitudesDemo.isLoading && !solicitudesDemo.isError && solicitudesFiltradas.length>0 ? <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
              <p className="text-xs text-muted-foreground">Mostrando {(paginaSolicitudes-1)*solicitudesPorPagina+1}–{Math.min(paginaSolicitudes*solicitudesPorPagina,solicitudesFiltradas.length)} de {solicitudesFiltradas.length} solicitudes</p>
              <div className="flex items-center gap-2"><button type="button" disabled={paginaSolicitudes===1} onClick={()=>setPaginaSolicitudes(p=>Math.max(1,p-1))} className="rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-40">Anterior</button><span className="text-xs tabular-nums text-muted-foreground">Página {paginaSolicitudes} de {totalPaginasSolicitudes}</span><button type="button" disabled={paginaSolicitudes>=totalPaginasSolicitudes} onClick={()=>setPaginaSolicitudes(p=>Math.min(totalPaginasSolicitudes,p+1))} className="rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-40">Siguiente</button></div>
            </div> : null}
          </div>
          <section className="space-y-5">
            <div className="rounded-2xl border bg-card p-4 shadow-card md:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h2 className="flex items-center gap-2 text-xl font-semibold"><CalendarDays className="size-5 text-gold-deep" /> Calendario de FADILAB</h2><p className="mt-1 text-sm text-muted-foreground">Organiza tus compromisos. Cada evento bloquea ese horario para las asesorías de los gerentes.</p><p className="mt-1 text-xs text-muted-foreground">Zona horaria administrativa: Lima, Perú · GMT−5.</p></div>
                <div className="flex items-center gap-2"><button type="button" onClick={() => setMesVisible(new Date())} className="rounded-lg border px-3 py-2 text-xs font-semibold">Hoy</button><button type="button" onClick={() => setMesVisible(new Date(mesVisible.getFullYear(),mesVisible.getMonth()-1,1))} className="grid size-9 place-items-center rounded-lg border"><ChevronLeft className="size-4" /></button><button type="button" onClick={() => setMesVisible(new Date(mesVisible.getFullYear(),mesVisible.getMonth()+1,1))} className="grid size-9 place-items-center rounded-lg border"><ChevronRight className="size-4" /></button></div>
              </div>
              <h3 className="mt-4 font-display text-xl capitalize">{new Intl.DateTimeFormat("es-PE",{month:"long",year:"numeric"}).format(mesVisible)}</h3>
              <div className="mt-2 grid grid-cols-7 gap-1 sm:gap-1.5">
                {["Lun","Mar","Mié","Jue","Vie","Sáb","Dom"].map(d=><div key={d} className="py-1.5 text-center text-[10px] font-semibold uppercase text-muted-foreground">{d}</div>)}
                {Array.from({length:42},(_,i)=>{
                  const offset=(inicioMes.getDay()+6)%7;
                  const dia=new Date(inicioMes.getFullYear(),inicioMes.getMonth(),i-offset+1);
                  const key=fechaClaveCalendario(dia);
                  const inMonth=dia.getMonth()===mesVisible.getMonth();
                  const selected=key===fechaSeleccionada;
                  const ev=(eventos.data||[]).filter(e=>fechaClaveZona(new Date(e.inicio_at))===key);
                  const rs=(reservas.data||[]).filter(r=>fechaClaveZona(new Date(r.inicio_at))===key&&(r.estado==="pendiente"||r.estado==="confirmada"));
                  const demos=(solicitudesDemo.data||[]).filter(d=>d.fecha_reunion_at&&fechaClaveZona(new Date(d.fecha_reunion_at))===key);
                  const habilitado=diasDisponiblesMap.get(key)===true;
                  return <button key={key} type="button" onClick={()=>{setFechaSeleccionada(key);setHorariosSeleccionados([]);setMostrarFormularioEvento(false);}} className={"min-h-[52px] rounded-lg border p-1.5 text-left transition sm:min-h-[60px] sm:rounded-xl sm:p-2 lg:min-h-[68px] "+(selected?"border-gold bg-gold/10 ring-1 ring-gold/40":inMonth?"border-border bg-background hover:border-gold/50":"border-transparent bg-muted/30 text-muted-foreground/50")}>
                    <div className="flex items-center justify-between"><span className="text-xs font-semibold sm:text-sm">{dia.getDate()}</span>{ev.length+rs.length+demos.length>0?<span className="text-[10px] text-muted-foreground">{ev.length+rs.length+demos.length}</span>:null}</div>
                    {inMonth && !diasDisponibilidad.isError && !diasDisponibilidad.isLoading ? <span className={"mt-1 inline-flex rounded px-1 py-0.5 text-[8px] font-bold sm:text-[9px] "+(habilitado?"bg-emerald-100 text-emerald-800":"bg-slate-100 text-slate-500")}>{habilitado?"Disponible":"No disponible"}</span> : inMonth && diasDisponibilidad.isError ? <span className="mt-1 inline-flex rounded bg-rose-100 px-1 py-0.5 text-[8px] font-bold text-rose-800 sm:text-[9px]">Error</span> : null}
                    <div className="mt-1 space-y-0.5">{ev.slice(0,2).map(e=><span key={e.id} className="block truncate rounded bg-amber-100 px-1 py-0.5 text-[9px] font-semibold text-amber-900">{e.titulo}</span>)}{rs.slice(0,1).map(r=><span key={r.id} className="block truncate rounded bg-emerald-100 px-1 py-0.5 text-[9px] font-semibold text-emerald-900">Asesoría · {r.solicitante_nombre}</span>)}{demos.slice(0,1).map(d=><span key={d.id} className="block truncate rounded bg-indigo-100 px-1 py-0.5 text-[9px] font-semibold text-indigo-900">Demo · {d.empresa}</span>)}</div>
                  </button>;
                })}
              </div>
              <div className="mb-3">{eventos.isError || reservas.isError || solicitudesDemo.isError ? <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive"><div className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold">El calendario no pudo cargar toda la información. No tomes este día como libre hasta recuperar los datos.</span><button type="button" disabled={eventos.isFetching || reservas.isFetching || solicitudesDemo.isFetching} onClick={() => void Promise.all([eventos.refetch(), reservas.refetch(), solicitudesDemo.refetch()])} className="inline-flex items-center gap-1.5 rounded-md border border-destructive/30 bg-background px-2.5 py-1.5 font-semibold underline-offset-2 hover:underline disabled:opacity-50"><RefreshCw className={"size-3.5 "+(eventos.isFetching || reservas.isFetching || solicitudesDemo.isFetching?"animate-spin":"")} /> Reintentar consultas</button></div><div className="mt-2 space-y-1">{eventos.isError?<p><strong>Eventos:</strong> {(eventos.error as Error)?.message || "Error desconocido"}</p>:null}{reservas.isError?<p><strong>Reservas:</strong> {(reservas.error as Error)?.message || "Error desconocido"}</p>:null}{solicitudesDemo.isError?<p><strong>Demostraciones:</strong> {(solicitudesDemo.error as Error)?.message || "Error desconocido"}</p>:null}</div></div>:null}</div><div className="mt-5 rounded-xl border bg-muted/30 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div><p className="text-xs font-semibold uppercase text-muted-foreground">Día seleccionado</p><p className="mt-1 font-semibold capitalize">{new Intl.DateTimeFormat("es-PE",{dateStyle:"full"}).format(new Date(fechaSeleccionada+"T12:00:00"))}</p><p className="mt-1 text-xs text-muted-foreground">{diasDisponibilidad.isLoading ? "Consultando disponibilidad…" : diasDisponibilidad.isError ? <span className="text-destructive">No se pudo consultar la disponibilidad. <button type="button" onClick={() => void diasDisponibilidad.refetch()} className="underline">Reintentar</button></span> : diaDisponible ? "Este día permite publicar horarios para reservas." : "Este día está cerrado para nuevas reservas."}</p></div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={cambiarDisponibilidadDia.isPending || diasDisponibilidad.isLoading || diasDisponibilidad.isError || fechaSeleccionada < new Date().toLocaleDateString("en-CA")} onClick={()=>cambiarDisponibilidadDia.mutate(true)} className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-sm font-semibold text-emerald-800 disabled:opacity-50"><CheckCircle2 className="size-4" /> Marcar disponible</button>
                    <button type="button" disabled={cambiarDisponibilidadDia.isPending || diasDisponibilidad.isLoading || diasDisponibilidad.isError || !diaDisponible} onClick={()=>cambiarDisponibilidadDia.mutate(false)} className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm font-semibold text-rose-800 disabled:opacity-50"><XCircle className="size-4" /> No disponible</button>
                    <button type="button" onClick={()=>setMostrarFormularioEvento(v=>!v)} className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-ink-foreground"><Plus className="size-4" /> Agregar evento</button>
                  </div>
                </div>
              </div>
              {mostrarFormularioEvento?<div className="mt-4 rounded-xl border border-gold/30 bg-gold/5 p-4">
                <h3 className="font-semibold">Nuevo compromiso de FADILAB</h3><p className="mt-1 text-xs text-muted-foreground">El horario quedará bloqueado para nuevas asesorías mientras dure el evento.</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-muted-foreground sm:col-span-2">Nombre del evento<input value={eventoTitulo} onChange={e=>setEventoTitulo(e.target.value)} maxLength={120} placeholder="Ej. Reunión de coordinación" className="mt-1.5 w-full rounded-xl border bg-background px-3 py-2.5 text-sm text-foreground" /></label>
                  <label className="text-xs font-semibold text-muted-foreground">Tipo<select value={eventoTipo} onChange={e=>setEventoTipo(e.target.value as Evento["tipo"])} className="mt-1.5 w-full rounded-xl border bg-background px-3 py-2.5 text-sm text-foreground"><option value="reunion">Reunión</option><option value="capacitacion">Capacitación</option><option value="evento">Evento</option><option value="bloqueo">Bloqueo personal</option><option value="vacaciones">Vacaciones</option><option value="otro">Otro</option></select></label>
                  <label className="text-xs font-semibold text-muted-foreground">Fecha<input type="date" min={fechaClaveZona(new Date())} value={fechaSeleccionada} onChange={e=>setFechaSeleccionada(e.target.value)} className="mt-1.5 w-full rounded-xl border bg-background px-3 py-2.5 text-sm text-foreground" /></label>
                  <label className="text-xs font-semibold text-muted-foreground">Hora de inicio<input type="time" value={eventoInicio} onChange={e=>setEventoInicio(e.target.value)} className="mt-1.5 w-full rounded-xl border bg-background px-3 py-2.5 text-sm text-foreground" /></label>
                  <label className="text-xs font-semibold text-muted-foreground">Hora de fin<input type="time" value={eventoFin} onChange={e=>setEventoFin(e.target.value)} className="mt-1.5 w-full rounded-xl border bg-background px-3 py-2.5 text-sm text-foreground" /></label>
                  <label className="text-xs font-semibold text-muted-foreground sm:col-span-2">Notas (opcional)<textarea value={eventoDescripcion} onChange={e=>setEventoDescripcion(e.target.value)} maxLength={1000} rows={2} className="mt-1.5 w-full rounded-xl border bg-background px-3 py-2.5 text-sm text-foreground" /></label>
                </div>
                <div className="mt-4 flex justify-end gap-2"><button type="button" onClick={()=>setMostrarFormularioEvento(false)} className="rounded-xl border px-4 py-2.5 text-sm font-semibold">Cancelar</button><button type="button" disabled={crearEvento.isPending} onClick={()=>crearEvento.mutate()} className="rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-ink-foreground disabled:opacity-50">{crearEvento.isPending?"Guardando…":"Guardar evento"}</button></div>
              </div>:null}
              <section className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-2 font-semibold text-emerald-950"><Clock3 className="size-4" /> Horarios disponibles</h3>
                    <p className="mt-1 text-xs text-emerald-800">Bloques publicados para la fecha seleccionada.</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">{horariosDiaSeleccionado.length} {horariosDiaSeleccionado.length === 1 ? "horario" : "horarios"}</span>
                    {horariosDiaSeleccionado.length > 0 ? <button type="button" onClick={() => setHorariosSeleccionados(horariosSeleccionados.length === horariosDiaSeleccionado.length ? [] : horariosDiaSeleccionado.map((h) => h.id))} className="rounded-lg border border-emerald-300 bg-background px-2.5 py-1.5 text-xs font-semibold text-emerald-900">{horariosSeleccionados.length === horariosDiaSeleccionado.length ? "Deseleccionar todos" : "Seleccionar todos"}</button> : null}
                  </div>
                </div>
                {horarios.isLoading ? <p className="mt-3 text-sm text-muted-foreground">Cargando horarios…</p> : horarios.isError ? <p className="mt-3 text-sm text-destructive">No se pudieron consultar los horarios disponibles.</p> : horariosDiaSeleccionado.length > 0 ? (
                  <>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {horariosDiaSeleccionado.map((h) => (
                      <div key={h.id} className={"rounded-lg border p-2.5 transition "+(horariosSeleccionados.includes(h.id) ? "border-emerald-500 bg-emerald-100/70 ring-1 ring-emerald-400" : "border-emerald-200 bg-background")}>
                        {horarioEditando === h.id ? (
                          <div className="space-y-2">
                            <div className="grid grid-cols-2 gap-2">
                              <label className="text-[11px] font-medium text-muted-foreground">Desde<input type="time" value={horaInicioEdicion} onChange={(event)=>setHoraInicioEdicion(event.target.value)} className="mt-1 w-full rounded-md border bg-background px-2 py-1.5 text-sm text-foreground"/></label>
                              <label className="text-[11px] font-medium text-muted-foreground">Hasta<input type="time" value={horaFinEdicion} onChange={(event)=>setHoraFinEdicion(event.target.value)} className="mt-1 w-full rounded-md border bg-background px-2 py-1.5 text-sm text-foreground"/></label>
                            </div>
                            <div className="flex justify-end gap-2">
                              <button type="button" onClick={()=>setHorarioEditando(null)} className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-semibold"><X className="size-3.5"/> Cancelar</button>
                              <button type="button" disabled={actualizarHorario.isPending} onClick={()=>actualizarHorario.mutate({id:h.id,inicio:horaInicioEdicion,fin:horaFinEdicion})} className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50"><Save className="size-3.5"/> {actualizarHorario.isPending?"Guardando…":"Guardar"}</button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="flex min-w-0 cursor-pointer items-center gap-2">
                              <input type="checkbox" checked={horariosSeleccionados.includes(h.id)} onChange={(event) => setHorariosSeleccionados((actuales) => event.target.checked ? [...actuales, h.id] : actuales.filter((id) => id !== h.id))} className="size-4 accent-emerald-600" />
                              <span className="font-semibold tabular-nums text-sm">{new Date(h.inicio_at).toLocaleTimeString("es-PE",{hour:"2-digit",minute:"2-digit"})} – {new Date(h.fin_at).toLocaleTimeString("es-PE",{hour:"2-digit",minute:"2-digit"})}</span>
                            </label>
                            <div className="flex items-center gap-2">
                              <span className="rounded bg-emerald-100 px-2 py-1 text-[10px] font-semibold text-emerald-800">Libre</span>
                              <button type="button" title="Editar horario" aria-label="Editar horario" onClick={()=>{setHorarioEditando(h.id);setHoraInicioEdicion(fechaHoraInputLima(h.inicio_at).hora);setHoraFinEdicion(fechaHoraInputLima(h.fin_at).hora);setHorariosSeleccionados((actuales)=>actuales.filter((id)=>id!==h.id));}} className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-background px-2 py-1.5 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-50"><Pencil className="size-3.5"/> Editar</button>
                            </div>

                            <button type="button" onClick={()=>{setInvitacionEditando(invitacionEditando===h.id?null:h.id);setInvitacionTitulo(h.invitacion_titulo??"");setInvitacionDescripcion(h.invitacion_descripcion??"");setInvitacionUrl(h.invitacion_url??"https://discord.gg/TEjqZUcbg");}} className="mt-2 inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"><Pencil className="size-3.5"/> {h.invitacion_titulo?"Editar invitación":"Crear invitación"}</button>
                            {invitacionEditando===h.id ? <div className="mt-2 space-y-2 rounded-lg border border-amber-200 bg-amber-50/60 p-2.5">
                              <label className="block text-[11px] font-semibold text-amber-950">Título del evento<input value={invitacionTitulo} onChange={e=>setInvitacionTitulo(e.target.value)} maxLength={120} placeholder="Ej. Presentación del curso CAD 3D" className="mt-1 w-full rounded-md border bg-background px-2.5 py-2 text-xs text-foreground"/></label>
                              <label className="block text-[11px] font-semibold text-amber-950">Texto de invitación<textarea value={invitacionDescripcion} onChange={e=>setInvitacionDescripcion(e.target.value)} maxLength={1200} rows={3} placeholder="Describe qué podrán conocer y por qué participar…" className="mt-1 w-full resize-y rounded-md border bg-background px-2.5 py-2 text-xs text-foreground"/></label>
                              <label className="block text-[11px] font-semibold text-amber-950">Enlace de participación<input value={invitacionUrl} onChange={e=>setInvitacionUrl(e.target.value)} maxLength={500} type="url" placeholder="https://discord.gg/…" className="mt-1 w-full rounded-md border bg-background px-2.5 py-2 text-xs text-foreground"/></label>
                              <div className="flex flex-wrap justify-end gap-2">
                                <button type="button" onClick={()=>setInvitacionEditando(null)} className="rounded-md border bg-background px-2.5 py-1.5 text-xs font-semibold">Cancelar</button>
                                <button type="button" disabled={guardarInvitacion.isPending} onClick={()=>guardarInvitacion.mutate({id:h.id})} className="rounded-md bg-amber-700 px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50">{guardarInvitacion.isPending?"Guardando…":"Guardar invitación"}</button>
                              </div>
                            </div> : null}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  {horariosSeleccionados.length > 0 ? <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3">
                    <span className="text-sm font-medium text-rose-900">{horariosSeleccionados.length} horario(s) seleccionado(s)</span>
                    <button type="button" disabled={eliminarHorarios.isPending} onClick={() => { if (window.confirm(`¿Eliminar ${horariosSeleccionados.length} horario(s) seleccionado(s)? Esta acción no se puede deshacer.`)) eliminarHorarios.mutate(horariosSeleccionados); }} className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"><Trash2 className="size-3.5" /> {eliminarHorarios.isPending ? "Eliminando…" : "Eliminar seleccionados"}</button>
                  </div> : null}
                  </>
                ) : (
                  <p className="mt-3 rounded-lg border border-dashed border-emerald-200 bg-background/70 p-3 text-center text-sm text-muted-foreground">
                    {diaDisponible ? "Todavía no has publicado horarios para este día. Usa «Administrar horarios» para añadir bloques." : "Este día no está habilitado. Márcalo como disponible para publicar horarios."}
                  </p>
                )}
              </section>
              <div className="mt-5"><h3 className="font-semibold">Actividades del día</h3><div className="mt-3 space-y-2">{(eventos.data||[]).filter(e=>fechaClaveZona(new Date(e.inicio_at))===fechaSeleccionada).map(e=><div key={e.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"><div><p className="font-semibold">{e.titulo} <span className="text-xs font-normal text-muted-foreground">· {tipoEventoLabel[e.tipo]}</span></p><p className="mt-1 text-xs text-muted-foreground">{new Date(e.inicio_at).toLocaleTimeString("es-PE",{hour:"2-digit",minute:"2-digit"})} – {new Date(e.fin_at).toLocaleTimeString("es-PE",{hour:"2-digit",minute:"2-digit"})}</p>{e.descripcion?<p className="mt-1 text-xs text-muted-foreground">{e.descripcion}</p>:null}</div><button type="button" onClick={()=>eliminarEvento.mutate(e.id)} disabled={eliminarEvento.isPending} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-destructive"><Trash2 className="size-3.5" /> Eliminar</button></div>)}{(reservas.data||[]).filter(r=>fechaClaveZona(new Date(r.inicio_at))===fechaSeleccionada&&(r.estado==="pendiente"||r.estado==="confirmada")).map(r=><div key={r.id} className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900"><p className="font-semibold">Asesoría · {r.solicitante_nombre} · {estadoLabel[r.estado]}</p><p className="mt-1 text-xs">{fechaHoraZona(r.inicio_at)} · {r.tema}</p></div>)}{eventos.isError || reservas.isError || solicitudesDemo.isError ? <p className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">No se puede confirmar que este día esté libre: faltan datos por cargar.</p> : !(eventos.data||[]).some(e=>new Date(e.inicio_at).toLocaleDateString("en-CA")===fechaSeleccionada)&&!(reservas.data||[]).some(r=>new Date(r.inicio_at).toLocaleDateString("en-CA")===fechaSeleccionada&&(r.estado==="pendiente"||r.estado==="confirmada"))?<p className="rounded-xl border border-dashed p-5 text-center text-sm text-muted-foreground">No hay compromisos registrados para este día.</p>:null}</div></div>
            </div>
            <div className="rounded-2xl border bg-card p-4 shadow-card">
              <button type="button" onClick={()=>setMostrarPublicacionHorarios(v=>!v)} className="flex w-full items-center justify-between gap-3 text-left"><span><span className="block font-semibold">Disponibilidad para asesorías</span><span className="mt-1 block text-xs text-muted-foreground">Publica los bloques que los gerentes podrán reservar. Los eventos prevalecen y bloquean los cruces.</span></span><span className="rounded-lg border px-3 py-2 text-xs font-semibold">{mostrarPublicacionHorarios?"Ocultar":"Administrar horarios"}</span></button>
              {mostrarPublicacionHorarios?<div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="text-xs font-semibold text-muted-foreground">Fecha<input type="date" min={new Date().toLocaleDateString("en-CA")} value={fechaSeleccionada} onChange={e=>setFechaSeleccionada(e.target.value)} className="mt-1.5 w-full rounded-xl border bg-background px-3 py-2.5 text-sm text-foreground" /></label>
                <label className="text-xs font-semibold text-muted-foreground">Hora de inicio<input type="time" value={horaInicio} onChange={e=>setHoraInicio(e.target.value)} className="mt-1.5 w-full rounded-xl border bg-background px-3 py-2.5 text-sm text-foreground" /></label>
                <label className="text-xs font-semibold text-muted-foreground">Hora de fin<input type="time" value={horaFin} onChange={e=>setHoraFin(e.target.value)} className="mt-1.5 w-full rounded-xl border bg-background px-3 py-2.5 text-sm text-foreground" /></label>
                <div className="flex items-end"><button type="button" disabled={!diaDisponible || diasDisponibilidad.isError || diasDisponibilidad.isLoading || crearHorario.isPending} onClick={()=>{setFecha(fechaSeleccionada);crearHorario.mutate();}} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-ink-foreground disabled:opacity-50"><Plus className="size-4" /> Publicar bloque</button></div>{!diaDisponible?<p className="text-xs text-amber-700 sm:col-span-2 lg:col-span-4">Primero marca el día seleccionado como disponible para publicar horarios.</p>:null}
              </div>:null}
            </div>
          </section>
          </>
        ) : (
          <section className="grid gap-5 lg:grid-cols-[1.05fr_.95fr]">
            <div className="rounded-2xl border bg-card p-5 shadow-card lg:order-2">
              <div className="flex items-center gap-2"><CalendarDays className="size-5 text-gold-deep" /><h2 className="text-lg font-semibold">Reservar asesoría</h2></div>
              <p className="mt-1 text-sm text-muted-foreground">Elige uno de los horarios publicados por administración.</p>
              <label className="mt-4 block text-xs font-semibold text-muted-foreground">Tema de la asesoría<select value={tema} onChange={(e) => setTema(e.target.value)} className="mt-1.5 w-full rounded-xl border bg-background px-3 py-2.5 text-sm text-foreground">{temas.map((t) => <option key={t}>{t}</option>)}</select></label>
              <div className="mt-3 rounded-xl border bg-muted/30 p-3"><p className="text-xs font-semibold text-muted-foreground">Horario seleccionado</p>{horarioSeleccionado ? <p className="mt-1 text-sm font-semibold">{fechaHora(horariosFuturos.find((h) => h.id === horarioSeleccionado)?.inicio_at ?? fecha)}</p> : <p className="mt-1 text-sm text-muted-foreground">Selecciona un día y horario libre en el calendario.</p>}</div>
              <label className="mt-3 block text-xs font-semibold text-muted-foreground">Cuéntanos qué necesitas (opcional)<textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} maxLength={1000} rows={3} placeholder="Describe brevemente tu consulta…" className="mt-1.5 w-full resize-y rounded-xl border bg-background px-3 py-2.5 text-sm text-foreground" /></label>
              <button type="button" disabled={!horarioSeleccionado || reservar.isPending} onClick={() => reservar.mutate()} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-ink-foreground disabled:opacity-40"><CalendarCheck className="size-4" /> Solicitar asesoría</button>
              {horarios.isLoading ? <p className="mt-3 text-xs text-muted-foreground">Cargando disponibilidad…</p> : horarios.isError ? <div className="mt-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">No se pudo consultar la disponibilidad. <button type="button" onClick={() => void horarios.refetch()} className="ml-2 underline">Reintentar</button></div> : null}
              {horariosFuturos.length === 0 && !horarios.isLoading && !horarios.isError ? <p className="mt-3 rounded-xl bg-muted p-3 text-xs text-muted-foreground">Todavía no hay horarios disponibles. Vuelve a consultar más adelante.</p> : null}
            </div>
            <div className="rounded-2xl border bg-card p-5 shadow-card lg:order-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><h2 className="flex items-center gap-2 text-lg font-semibold"><Clock3 className="size-5 text-gold-deep" /> Calendario compartido</h2><p className="mt-1 text-sm text-muted-foreground">Solo aparecen los días que tienen horarios disponibles para reservar.</p><p className="mt-1 text-xs text-muted-foreground">Horarios en tu hora local · {zonaClienteLabel()}</p></div>
                <div className="flex items-center gap-1"><button type="button" onClick={() => setMesVisible(new Date())} className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold">Hoy</button><button type="button" onClick={() => setMesVisible(new Date(mesVisible.getFullYear(), mesVisible.getMonth()-1, 1))} aria-label="Mes anterior" className="grid size-8 place-items-center rounded-lg border"><ChevronLeft className="size-4"/></button><button type="button" onClick={() => setMesVisible(new Date(mesVisible.getFullYear(), mesVisible.getMonth()+1, 1))} aria-label="Mes siguiente" className="grid size-8 place-items-center rounded-lg border"><ChevronRight className="size-4"/></button></div>
              </div>
              <h3 className="mt-4 font-display text-lg capitalize">{new Intl.DateTimeFormat("es-PE", { month: "long", year: "numeric" }).format(mesVisible)}</h3>
              <div className="mt-2 grid grid-cols-7 gap-1">
                {["L","Ma","Mi","J","V","S","D"].map((d,i)=><div key={i} className="py-1 text-center text-[10px] font-semibold text-muted-foreground">{d}</div>)}
                {calendarioCliente.map(({date,iso,inMonth,slots})=>{
                  const selected=fecha===iso;
                  const future=date>=new Date(new Date().setHours(0,0,0,0));
                  const hasSlots=slots.length>0;
                  const cls=!inMonth?"border-transparent text-transparent":selected?"border-gold bg-gold/10 font-bold text-gold-deep":hasSlots&&future?"border-emerald-200 bg-emerald-50 font-semibold text-emerald-800 hover:border-emerald-400":"border-border bg-muted/30 text-muted-foreground opacity-50";
                  return <button key={iso} type="button" disabled={!inMonth||!future||!hasSlots} onClick={()=>{setFecha(iso);setHorarioSeleccionado("");}} aria-label={iso+(hasSlots?", "+slots.length+" horarios disponibles":", sin horarios")} className={"min-h-10 rounded-lg border text-xs "+cls}>{inMonth?date.getDate():""}{hasSlots&&inMonth?<span className="block text-[8px]">{slots.length} libre{slots.length===1?"":"s"}</span>:null}</button>;
                })}
              </div>
              <div className="mt-4 border-t pt-3">
                <p className="text-sm font-semibold">{new Date(fecha+"T12:00:00").toLocaleDateString("es-PE",{dateStyle:"full"})}</p>
                <h3 className="mt-3 text-sm font-semibold text-foreground">Seleccionar horario</h3>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {slotsDia.map(h=><button key={h.id} type="button" onClick={()=>setHorarioSeleccionado(h.id)} className={"rounded-xl border p-2.5 text-sm font-semibold "+(horarioSeleccionado===h.id?"border-gold bg-gold/10 text-gold-deep":"border-emerald-200 bg-emerald-50 text-emerald-800 hover:border-emerald-400")}>{new Date(h.inicio_at).toLocaleTimeString("es-PE",{hour:"2-digit",minute:"2-digit"})}<span className="block text-[10px] font-normal">hasta {new Date(h.fin_at).toLocaleTimeString("es-PE",{hour:"2-digit",minute:"2-digit"})}</span></button>)}
                  {!slotsDia.length&&!horarios.isLoading&&!horarios.isError?<p className="col-span-full rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">No hay horarios libres para este día. Elige otro día marcado en verde.</p>:null}
                </div>
              </div>
              {horarios.isLoading?<p className="mt-3 text-xs text-muted-foreground">Consultando agenda central…</p>:horarios.isError?<p className="mt-3 text-xs text-destructive">No se pudo consultar la agenda central.</p>:null}
            </div>
          </section>
        )}

        <section className="rounded-2xl border bg-card p-5 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">{esAdministrador ? "Solicitudes de asesoría" : "Mis asesorías"}</h2><p className="text-sm text-muted-foreground">{esAdministrador ? "Revisa y gestiona las solicitudes de los talleres." : "Consulta el estado de tus solicitudes y próximas sesiones."}</p></div><button type="button" onClick={() => void invalidar()} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-accent"><RefreshCw className="size-3.5" /> Actualizar</button></div>
          <div className="mt-4 flex flex-wrap gap-2">{(["todas","pendiente","confirmada","realizada"] as const).map((v) => <button key={v} type="button" onClick={() => setFiltro(v)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold capitalize ${filtro===v?"border-gold bg-gold/10 text-gold-deep":"text-muted-foreground hover:bg-accent"}`}>{v === "todas" ? "Todas" : estadoLabel[v]}</button>)}</div>
          <div className="mt-4 grid gap-3 md:grid-cols-2">{reservasFiltradas.map((r) => <article key={r.id} className="rounded-xl border p-4">
            <div className="flex items-start justify-between gap-3"><div><p className="font-semibold">{r.tema}</p><p className="mt-1 text-xs text-muted-foreground">{fechaHora(r.inicio_at)} · {new Date(r.fin_at).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })}</p></div><span className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${estadoClass[r.estado]}`}>{estadoLabel[r.estado]}</span></div>
            {esAdministrador ? <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground"><Building2 className="size-3.5" />{r.taller_nombre}<span>·</span><UserRound className="size-3.5" />{r.solicitante_nombre}</div> : null}
            {r.descripcion ? <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">{r.descripcion}</p> : null}
            {r.enlace_reunion ? <a href={r.enlace_reunion} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-gold-deep hover:underline"><Video className="size-4" /> Abrir enlace de reunión</a> : null}
            {esAdministrador && r.estado === "pendiente" ? <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => actualizarReserva.mutate({id:r.id,estado:"confirmada"})} className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-3 py-2 text-xs font-semibold text-ink-foreground"><CheckCircle2 className="size-3.5" /> Confirmar</button><button type="button" onClick={() => actualizarReserva.mutate({id:r.id,estado:"cancelada"})} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold"><XCircle className="size-3.5" /> Rechazar</button></div> : null}
            {esAdministrador && r.estado === "confirmada" ? <button type="button" onClick={() => actualizarReserva.mutate({id:r.id,estado:"realizada"})} className="mt-4 inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold"><CheckCircle2 className="size-3.5" /> Marcar realizada</button> : null}
            {!esAdministrador && (r.estado === "pendiente" || r.estado === "confirmada") ? <button type="button" onClick={() => cancelar.mutate(r.id)} className="mt-4 inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold text-muted-foreground"><XCircle className="size-3.5" /> Cancelar solicitud</button> : null}
          </article>)}</div>
          {reservas.isLoading ? <p className="py-8 text-center text-sm text-muted-foreground">Cargando asesorías…</p> : null}
          {reservas.isError ? <div className="mt-4 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">No se pudo cargar la agenda. Verifica que hayas aplicado la migración SQL de Agenda.</div> : null}
          {!reservas.isLoading && !reservas.isError && reservasFiltradas.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">Todavía no hay solicitudes en esta sección.</p> : null}
        </section>
      </div>
    </AppShell>
  );
}
