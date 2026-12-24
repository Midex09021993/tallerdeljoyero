import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, ArrowRight, Bell, Gift, Megaphone, Pencil, Plus, Trash2, X } from "lucide-react";
import { usePedidosSelector, pedidoPendienteAutorizacionProduccion } from "@/lib/taller-db";
import { useSesion } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as any;

type Comunicado = {
  id: string;
  tipo: "comunicado" | "premio" | "novedad" | "mantenimiento";
  titulo: string;
  mensaje: string;
  imagen_url: string | null;
  audiencia: "todas" | "admins" | "operarios";
  etiqueta_boton: string | null;
  url_boton: string | null;
  activo: boolean;
  inicia_en: string | null;
  termina_en: string | null;
  created_at: string;
};

function enlaceSeguro(valor: string | null) {
  if (!valor) return null;
  if (valor.startsWith("/") && !valor.startsWith("//")) return valor;
  try { const url = new URL(valor); return url.protocol === "https:" ? url.toString() : null; } catch { return null; }
}

function audienciaPermitida(comunicado: Comunicado, roles: string[]) {
  if (comunicado.audiencia === "todas") return true;
  if (comunicado.audiencia === "admins") return roles.some((rol) => ["dueno", "gerente"].includes(rol));
  return roles.includes("operario");
}

function claveComunicadoVisto(usuarioId: string, comunicadoId: string) {
  return `aurum-comunicado-v3:${usuarioId}:${comunicadoId}`;
}

function comunicadoFueVisto(usuarioId: string, comunicadoId: string) {
  try {
    return window.localStorage.getItem(claveComunicadoVisto(usuarioId, comunicadoId)) === "mostrada";
  } catch {
    return false;
  }
}

function marcarComunicadoVisto(usuarioId: string, comunicadoId: string) {
  try {
    window.localStorage.setItem(claveComunicadoVisto(usuarioId, comunicadoId), "mostrada");
  } catch {
    // Si el navegador bloquea el almacenamiento, el comunicado podrá volver a mostrarse.
  }
}

export function CentroComunicacionesGlobales() {
  const { data: sesion } = useSesion();
  const { data: pedidos = [] } = usePedidosSelector();
  const [alertaProduccionActiva, setAlertaProduccionActiva] = useState(false);
  const [comunicados, setComunicados] = useState<Comunicado[]>([]);
  const [comunicadoVisible, setComunicadoVisible] = useState<Comunicado | null>(null);
  const [mostrarAlertaProduccion, setMostrarAlertaProduccion] = useState(false);
  const [cierreVersion, setCierreVersion] = useState(0);
  const [regaloNavidadReclamado, setRegaloNavidadReclamado] = useState(false);

  useEffect(() => {
    if (!sesion?.user?.id || !comunicados.some((item) =>
      item.titulo.trim() === "Una Navidad para celebrar y brillar" ||
      item.url_boton?.includes("reclamar-regalo=navidad-2026")
    )) {
      setRegaloNavidadReclamado(false);
      return;
    }
    let cancelado = false;
    void (async () => {
      const { data, error } = await (supabase.rpc as unknown as (fn: string) => Promise<{ data: boolean | null; error: Error | null }>)("estado_regalo_navidad_aurum");
      if (!cancelado && !error) setRegaloNavidadReclamado(Boolean(data));
    })();
    return () => { cancelado = true; };
  }, [sesion?.user?.id, comunicados]);

  const pendientes = useMemo(() => pedidos.filter(pedidoPendienteAutorizacionProduccion), [pedidos]);

  useEffect(() => {
    let cancelado = false;
    const cargar = async () => {
      const [configRes, comunicadosRes] = await Promise.all([
        db.from("aurum_comunicacion_global").select("alerta_autorizacion_produccion_activa").eq("id", 1).maybeSingle(),
        db.from("aurum_comunicados").select("*").eq("activo", true).order("created_at", { ascending: false }),
      ]);
      if (cancelado) return;
      if (!configRes.error) setAlertaProduccionActiva(Boolean(configRes.data?.alerta_autorizacion_produccion_activa));
      if (!comunicadosRes.error) setComunicados((comunicadosRes.data ?? []) as Comunicado[]);
    };
    if (sesion?.user?.id) void cargar();
    return () => { cancelado = true; };
  }, [sesion?.user?.id]);

  useEffect(() => {
    if (!sesion?.user?.id) return;
    const claveAlerta = `aurum-alerta-autorizacion-produccion-v2:${sesion.user.id}`;
    const alertaPendiente = sesion.esAdmin && alertaProduccionActiva && pendientes.length > 0 &&
      sessionStorage.getItem(claveAlerta) !== "mostrada";
    if (alertaPendiente) {
      setMostrarAlertaProduccion(true);
      setComunicadoVisible(null);
      return;
    }
    setMostrarAlertaProduccion(false);
    const ahora = Date.now();
    const siguiente = comunicados.find((item) => {
      if (!audienciaPermitida(item, sesion.roles)) return false;
      if (item.inicia_en && new Date(item.inicia_en).getTime() > ahora) return false;
      if (item.termina_en && new Date(item.termina_en).getTime() < ahora) return false;
      return !comunicadoFueVisto(sesion.user.id, item.id);
    });
    setComunicadoVisible(siguiente ?? null);
  }, [sesion, alertaProduccionActiva, pendientes.length, comunicados, mostrarAlertaProduccion, cierreVersion]);

  if (!sesion?.user?.id) return null;

  const cerrarAlerta = () => {
    sessionStorage.setItem(`aurum-alerta-autorizacion-produccion-v2:${sesion.user.id}`, "mostrada");
    setMostrarAlertaProduccion(false);
  };
  const cerrarComunicado = () => {
    if (comunicadoVisible) marcarComunicadoVisto(sesion.user.id, comunicadoVisible.id);
    setComunicadoVisible(null);
    setCierreVersion((version) => version + 1);
  };

  if (mostrarAlertaProduccion && sesion.esAdmin && pendientes.length > 0) {
    return (
      <div className="fixed inset-0 z-[100] grid place-items-center bg-black/45 px-4 py-6 backdrop-blur-[2px]">
        <div role="dialog" aria-modal="true" aria-labelledby="alerta-autorizacion-titulo" className="w-full max-w-lg overflow-hidden rounded-2xl border border-warning/30 bg-card text-foreground shadow-2xl">
          <div className="flex items-start gap-4 border-b border-border bg-warning-soft/60 p-5 sm:p-6">
            <div className="grid size-11 shrink-0 place-items-center rounded-full bg-warning/15 text-warning"><AlertTriangle className="size-6" aria-hidden="true"/></div>
            <div className="min-w-0 flex-1"><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-warning">Producción pendiente de autorización</p><h2 id="alerta-autorizacion-titulo" className="mt-1 text-xl font-semibold">Tienes {pendientes.length} pedido{pendientes.length === 1 ? "" : "s"} esperando autorización.</h2></div>
            <button type="button" onClick={cerrarAlerta} className="shrink-0 rounded-full p-2 text-muted-foreground hover:bg-background/60" aria-label="Cerrar aviso"><X className="size-5"/></button>
          </div>
          <div className="space-y-4 p-5 sm:p-6">
            <p className="text-sm leading-6 text-muted-foreground">Estos pedidos aún no aparecen en Producción porque no han sido autorizados.</p>
            <div className="rounded-xl border border-border bg-surface-muted/50 p-4"><p className="text-xs font-semibold text-foreground">Mientras permanezcan en este estado:</p><ul className="mt-2 space-y-2 text-sm text-muted-foreground"><li>• No ingresarán al flujo productivo.</li><li>• No podrán moverse entre áreas.</li><li>• No serán visibles para los operarios.</li></ul></div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" onClick={cerrarAlerta} className="rounded-xl border border-border px-4 py-3 text-sm font-medium text-muted-foreground hover:bg-surface-muted">Recordármelo después</button><button type="button" onClick={() => window.location.assign("/pedidos?autorizacion=pendientes")} className="inline-flex items-center justify-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-ink-foreground">Revisar pedidos <ArrowRight className="size-4"/></button></div>
          </div>
        </div>
      </div>
    );
  }

  if (!comunicadoVisible) return null;
  const esRegaloNavidad = comunicadoVisible.titulo.trim() === "Una Navidad para celebrar y brillar" ||
    comunicadoVisible.url_boton?.includes("reclamar-regalo=navidad-2026") === true;
  const urlBotonConfigurado = esRegaloNavidad
    ? (comunicadoVisible.url_boton || "/mi-nube?reclamar-regalo=navidad-2026")
    : comunicadoVisible.url_boton;
  const etiquetaBotonConfigurada = esRegaloNavidad
    ? (comunicadoVisible.etiqueta_boton || "Reclamar mi regalo 3D")
    : comunicadoVisible.etiqueta_boton;
  const urlBotonSeguro = enlaceSeguro(urlBotonConfigurado);
  const Icono = comunicadoVisible.tipo === "premio" ? Gift : comunicadoVisible.tipo === "mantenimiento" ? Bell : Megaphone;
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/50 px-3 py-4 backdrop-blur-[3px] sm:px-6">
      <div role="dialog" aria-modal="true" aria-labelledby="aurum-comunicado-titulo" className="flex max-h-[min(84dvh,720px)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#d8c39b]/50 bg-card text-foreground shadow-[0_24px_80px_rgba(0,0,0,0.28)] lg:grid lg:max-h-[min(78dvh,680px)] lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:grid-rows-[auto_minmax(0,1fr)_auto]">
        <div className="relative z-10 col-span-full flex shrink-0 items-center gap-3 border-b border-[#e8dfcf] bg-gradient-to-r from-[#fbf7ed] to-[#f2e8d5] px-4 py-3.5 text-[#29323a] sm:px-5">
          <div className="grid size-9 shrink-0 place-items-center rounded-full bg-[#d8c39b]/35 text-[#87652f]"><Icono className="size-4" aria-hidden="true"/></div>
          <div className="min-w-0 flex-1">
            <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#98743c]">{comunicadoVisible.tipo === "premio" ? "Reconocimiento especial" : comunicadoVisible.tipo === "mantenimiento" ? "Aviso de servicio" : comunicadoVisible.tipo === "novedad" ? "Novedades AURUM LAB" : "Comunicado oficial"}</p>
            <h2 id="aurum-comunicado-titulo" className="mt-0.5 text-base font-semibold leading-snug sm:text-lg">{comunicadoVisible.titulo}</h2>
          </div>
          <button type="button" onClick={cerrarComunicado} className="grid size-8 shrink-0 place-items-center rounded-full text-[#6b665d] transition hover:bg-white/70 hover:text-[#29323a]" aria-label="Cerrar comunicado"><X className="size-4"/></button>
        </div>
        <div className="min-h-0 overflow-y-auto lg:col-start-2 lg:row-start-2">
          <div className="px-4 py-4 sm:px-6 sm:py-5 lg:px-7 lg:py-7">
            <p className="whitespace-pre-wrap text-[13px] leading-[1.75] text-muted-foreground sm:text-sm">{comunicadoVisible.mensaje}</p>
          </div>
        </div>
        {comunicadoVisible.imagen_url && <div className="order-first min-h-0 overflow-hidden bg-[#f4efe5] lg:order-none lg:col-start-1 lg:row-start-2">
          <img src={comunicadoVisible.imagen_url} alt="" loading="lazy" decoding="async" className="h-40 w-full object-cover sm:h-52 lg:h-full lg:min-h-0"/>
        </div>}
        <div className="col-span-full flex shrink-0 items-center justify-end gap-2 border-t border-border bg-card px-4 py-3 sm:px-5 lg:row-start-3">
          <button type="button" onClick={cerrarComunicado} className="rounded-lg px-3.5 py-2 text-xs font-medium text-muted-foreground transition hover:bg-surface-muted">Entendido</button>
          {etiquetaBotonConfigurada && urlBotonSeguro && <button type="button" onClick={() => window.location.assign(regaloNavidadReclamado && esRegaloNavidad ? "/mi-nube?regalo=navidad-2026" : urlBotonSeguro)} className="group inline-flex items-center justify-center gap-3 rounded-xl border border-[#b78b43] bg-gradient-to-br from-[#f8edcf] via-[#e7cd91] to-[#c69b52] px-5 py-3 text-[11px] font-bold tracking-[0.045em] text-[#382b17] shadow-[0_8px_22px_rgba(143,105,43,0.24),inset_0_1px_0_rgba(255,255,255,0.72)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#a77b35] hover:from-[#fff3d8] hover:via-[#efd9a5] hover:to-[#d2aa63] hover:shadow-[0_12px_28px_rgba(143,105,43,0.3),0_0_18px_rgba(201,165,98,0.2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b78b43] focus-visible:ring-offset-2 active:translate-y-0"><span>{regaloNavidadReclamado && esRegaloNavidad ? "Ver mi regalo 3D" : etiquetaBotonConfigurada}</span><span className="grid size-7 place-items-center rounded-full border border-[#8f6a32]/35 bg-white/35 transition-all duration-300 group-hover:translate-x-0.5 group-hover:border-[#8f6a32]/55 group-hover:bg-white/55"><ArrowRight className="size-3.5 text-[#6b4b1e]"/></span></button>}
        </div>
      </div>
    </div>
  );
}

export function GestionComunicadosGlobales() {
  const { data: sesion } = useSesion();
  const [alertaActiva, setAlertaActiva] = useState(false);
  const [items, setItems] = useState<Comunicado[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [titulo, setTitulo] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [imagen, setImagen] = useState<File | null>(null);
  const [imagenPreview, setImagenPreview] = useState<string | null>(null);
  const [imagenActualUrl, setImagenActualUrl] = useState<string | null>(null);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [tipo, setTipo] = useState<Comunicado["tipo"]>("comunicado");
  const [audiencia, setAudiencia] = useState<Comunicado["audiencia"]>("todas");
  const [etiquetaBoton, setEtiquetaBoton] = useState("");
  const [urlBoton, setUrlBoton] = useState("");
  const [iniciaEn, setIniciaEn] = useState("");
  const [terminaEn, setTerminaEn] = useState("");

  const cargar = async () => {
    setCargando(true);
    setError("");
    const [configRes, itemsRes] = await Promise.all([
      db.from("aurum_comunicacion_global").select("alerta_autorizacion_produccion_activa").eq("id", 1).maybeSingle(),
      db.from("aurum_comunicados").select("*").order("created_at", { ascending: false }),
    ]);
    if (configRes.error || itemsRes.error) {
      setError("No se pudo cargar el Centro de Comunicaciones. Aplica primero la migración SQL entregada en el repositorio.");
    } else {
      setAlertaActiva(Boolean(configRes.data?.alerta_autorizacion_produccion_activa));
      setItems((itemsRes.data ?? []) as Comunicado[]);
    }
    setCargando(false);
  };

  useEffect(() => { if (sesion?.esDueno) void cargar(); }, [sesion?.esDueno]);

  if (!sesion?.esDueno) return <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">Este centro está reservado para el dueño general de AURUM LAB.</div>;

  const cambiarAlerta = async (activo: boolean) => {
    setGuardando(true); setError("");
    const { error: updateError } = await db.from("aurum_comunicacion_global").update({ alerta_autorizacion_produccion_activa: activo, updated_at: new Date().toISOString() }).eq("id", 1);
    if (updateError) setError("No se pudo guardar el ajuste. Comprueba que la migración SQL esté aplicada y vuelve a intentarlo.");
    else setAlertaActiva(activo);
    setGuardando(false);
  };

  useEffect(() => {
    if (!imagen) { setImagenPreview(null); return; }
    const url = URL.createObjectURL(imagen);
    setImagenPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imagen]);

  async function optimizarImagenComunicado(origen: File): Promise<File> {
    const bitmap = await createImageBitmap(origen, { imageOrientation: "from-image" });
    try {
      const escala = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * escala));
      canvas.height = Math.max(1, Math.round(bitmap.height * escala));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("No se pudo preparar la imagen.");
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const codificar = (tipo: string, calidad: number) => new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("No se pudo optimizar la imagen.")), tipo, calidad));
      let blob: Blob;
      let extension: string;
      try {
        blob = await codificar("image/webp", 0.84);
        if (blob.type !== "image/webp") throw new Error("WebP no disponible");
        extension = "webp";
      } catch {
        blob = await codificar("image/jpeg", 0.84);
        extension = "jpg";
      }
      return new File([blob], "comunicado-" + crypto.randomUUID() + "." + extension, { type: blob.type, lastModified: Date.now() });
    } finally { bitmap.close(); }
  }

  const crearComunicado = async (event: FormEvent) => {
    event.preventDefault();
    if (!titulo.trim() || !mensaje.trim()) { setError("Escribe un título y un mensaje antes de publicar."); return; }
    if (Boolean(etiquetaBoton.trim()) !== Boolean(urlBoton.trim())) { setError("Completa tanto el texto como el enlace del botón, o deja ambos vacíos."); return; }
    if (urlBoton.trim() && !enlaceSeguro(urlBoton.trim())) { setError("El enlace debe ser una ruta interna (/) o una dirección HTTPS segura."); return; }
    setGuardando(true); setError("");
    let imagenUrl: string | null = null;
    try {
      if (imagen) {
        const optimizada = await optimizarImagenComunicado(imagen);
        const extension = optimizada.type === "image/webp" ? "webp" : "jpg";
        const ruta = "global/comunicados/" + crypto.randomUUID() + "." + extension;
        const { error: subidaError } = await supabase.storage.from("catalogo-joyas").upload(ruta, optimizada, { contentType: optimizada.type, upsert: false, cacheControl: "31536000" });
        if (subidaError) throw subidaError;
        const { data } = supabase.storage.from("catalogo-joyas").getPublicUrl(ruta);
        if (!data?.publicUrl) throw new Error("No se pudo obtener la URL de la imagen.");
        imagenUrl = data.publicUrl;
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo subir la imagen.");
      setGuardando(false);
      return;
    }
    const payload = {
      titulo: titulo.trim(), mensaje: mensaje.trim(), imagen_url: imagen ? imagenUrl : imagenActualUrl, tipo, audiencia,
      etiqueta_boton: etiquetaBoton.trim() || null, url_boton: urlBoton.trim() || null,
      inicia_en: iniciaEn ? new Date(iniciaEn).toISOString() : null,
      termina_en: terminaEn ? new Date(terminaEn).toISOString() : null,
    };
    const resultado = editandoId
      ? await db.from("aurum_comunicados").update(payload).eq("id", editandoId)
      : await db.from("aurum_comunicados").insert({ ...payload, activo: true, created_by: sesion.user.id });
    if (resultado.error) setError(editandoId ? "No se pudo guardar la edición del comunicado." : "No se pudo publicar. Revisa que el SQL esté aplicado y que los campos sean válidos.");
    else {
      setTitulo(""); setMensaje(""); setImagen(null); setImagenActualUrl(null); setEditandoId(null); setTipo("comunicado"); setAudiencia("todas"); setEtiquetaBoton(""); setUrlBoton(""); setIniciaEn(""); setTerminaEn("");
      await cargar();
    }
    setGuardando(false);
  };

  const editarComunicado = (item: Comunicado) => {
    setEditandoId(item.id);
    setTitulo(item.titulo);
    setMensaje(item.mensaje);
    setTipo(item.tipo);
    setAudiencia(item.audiencia);
    setEtiquetaBoton(item.etiqueta_boton ?? "");
    setUrlBoton(item.url_boton ?? "");
    const fechaLocal = (valor: string | null) => {
      if (!valor) return "";
      const fecha = new Date(valor);
      const ajustada = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60000);
      return ajustada.toISOString().slice(0, 16);
    };
    setIniciaEn(fechaLocal(item.inicia_en));
    setTerminaEn(fechaLocal(item.termina_en));
    setImagen(null);
    setImagenActualUrl(item.imagen_url);
    setError("");
    document.getElementById("form-comunicado-global")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const cancelarEdicion = () => {
    setEditandoId(null); setTitulo(""); setMensaje(""); setImagen(null); setImagenActualUrl(null);
    setTipo("comunicado"); setAudiencia("todas"); setEtiquetaBoton(""); setUrlBoton(""); setIniciaEn(""); setTerminaEn(""); setError("");
  };

  const cambiarEstado = async (id: string, activo: boolean) => {
    const { error: updateError } = await db.from("aurum_comunicados").update({ activo }).eq("id", id);
    if (updateError) setError("No se pudo cambiar el estado del comunicado.");
    else await cargar();
  };
  const eliminar = async (id: string) => {
    if (!window.confirm("¿Eliminar definitivamente este comunicado?")) return;
    const { error: deleteError } = await db.from("aurum_comunicados").delete().eq("id", id);
    if (deleteError) setError("No se pudo eliminar el comunicado.");
    else await cargar();
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-primary">Administración global</p><h2 className="mt-1 text-lg font-semibold">Alertas y ventanas emergentes</h2><p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">Controla los avisos operativos y publica comunicados visibles para las cuentas seleccionadas.</p></div><span className="rounded-full border border-border px-2.5 py-1 text-[10px] text-muted-foreground">Solo dueño general</span></div>
        {error && <p role="alert" className="mt-3 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-xs text-destructive">{error}</p>}
        {cargando ? <p className="mt-4 text-sm text-muted-foreground">Cargando configuración…</p> : <>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3">
            <div className="min-w-0"><p className="text-sm font-semibold">Alerta de pedidos pendientes de autorización</p><p className="mt-1 text-xs text-muted-foreground">Cuando está apagada, no interrumpe a ninguna cuenta. No modifica los permisos ni el flujo productivo.</p></div>
            <button type="button" disabled={guardando} onClick={() => void cambiarAlerta(!alertaActiva)} aria-pressed={alertaActiva} className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${alertaActiva ? "bg-emerald-600 text-white" : "border border-border bg-muted text-muted-foreground"}`}>{alertaActiva ? "Activa · apagar" : "Desactivada · activar"}</button>
          </div>
          <form id="form-comunicado-global" onSubmit={crearComunicado} className="mt-5 space-y-3 border-t border-border pt-5">
            <div><h3 className="text-sm font-semibold">{editandoId ? "Editar comunicado" : "Crear un comunicado o promoción"}</h3><p className="mt-1 text-xs text-muted-foreground">{editandoId ? "Modifica el contenido y guarda los cambios." : "Se mostrará una vez por cuenta y dispositivo mientras esté vigente."}</p></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs font-medium">Tipo<select value={tipo} onChange={(e)=>setTipo(e.target.value as Comunicado["tipo"])} className="w-full rounded-lg border border-border bg-background px-3 py-2.5"><option value="comunicado">Comunicado</option><option value="premio">Premio o reconocimiento</option><option value="novedad">Novedad</option><option value="mantenimiento">Mantenimiento</option></select></label>
              <label className="space-y-1 text-xs font-medium">Destinatarios<select value={audiencia} onChange={(e)=>setAudiencia(e.target.value as Comunicado["audiencia"])} className="w-full rounded-lg border border-border bg-background px-3 py-2.5"><option value="todas">Todas las cuentas</option><option value="admins">Dueños y gerentes</option><option value="operarios">Operarios</option></select></label>
            </div>
            <label className="block space-y-1 text-xs font-medium">Título<input value={titulo} onChange={(e)=>setTitulo(e.target.value)} maxLength={120} required placeholder="Ej. ¡Tenemos ganadores este mes!" className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm"/></label>
            <label className="block space-y-1 text-xs font-medium">Mensaje<textarea value={mensaje} onChange={(e)=>setMensaje(e.target.value)} maxLength={2000} required rows={4} placeholder="Escribe el comunicado, premio, novedad o información importante…" className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2.5 text-sm"/></label>
            <div className="space-y-2 rounded-xl border border-border p-3"><label className="block text-xs font-semibold">Imagen del comunicado (opcional)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e)=>setImagen(e.target.files?.[0] ?? null)} className="mt-2 block w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-2 file:text-xs file:font-semibold"/></label><p className="text-[11px] text-muted-foreground">Se optimiza automáticamente a WebP, hasta 1920 px de lado mayor. Si el navegador no permite WebP, se usa JPEG optimizado.</p>{(imagenPreview || imagenActualUrl) && <div className="flex items-start gap-3"><img src={imagenPreview || imagenActualUrl || ""} alt="Vista previa del comunicado" className="max-h-36 max-w-[55%] rounded-lg object-contain"/><button type="button" onClick={()=>{setImagen(null);setImagenActualUrl(null);}} className="rounded-lg border border-border px-3 py-2 text-xs">Quitar imagen</button></div>}</div>
            <div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1 text-xs font-medium">Texto del botón (opcional)<input value={etiquetaBoton} onChange={(e)=>setEtiquetaBoton(e.target.value)} maxLength={50} placeholder="Ver detalles" className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm"/></label><label className="space-y-1 text-xs font-medium">Enlace del botón (opcional)<input value={urlBoton} onChange={(e)=>setUrlBoton(e.target.value)} placeholder="/beneficios o https://…" className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm"/></label></div>
            <div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1 text-xs font-medium">Mostrar desde (opcional)<input type="datetime-local" value={iniciaEn} onChange={(e)=>setIniciaEn(e.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm"/></label><label className="space-y-1 text-xs font-medium">Dejar de mostrar (opcional)<input type="datetime-local" value={terminaEn} onChange={(e)=>setTerminaEn(e.target.value)} min={iniciaEn || undefined} className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm"/></label></div>
            <div className="flex flex-wrap items-center gap-2"><button type="submit" disabled={guardando} className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-ink-foreground disabled:opacity-50">{editandoId ? <Pencil className="size-4"/> : <Plus className="size-4"/>} {guardando ? "Guardando…" : editandoId ? "Guardar cambios" : "Publicar comunicado"}</button>{editandoId && <button type="button" disabled={guardando} onClick={cancelarEdicion} className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium">Cancelar edición</button>}</div>
          </form>
        </>}
      </section>
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5"><div className="flex items-center justify-between gap-3"><div><h3 className="text-sm font-semibold">Comunicados publicados</h3><p className="mt-1 text-xs text-muted-foreground">Puedes pausarlos o eliminarlos cuando quieras.</p></div><span className="text-xs text-muted-foreground">{items.length} registros</span></div>
        <div className="mt-3 divide-y divide-border">{items.map((item)=><div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-semibold">{item.titulo}</p><span className={`rounded-full px-2 py-0.5 text-[10px] ${item.activo ? "bg-emerald-500/10 text-emerald-700" : "bg-muted text-muted-foreground"}`}>{item.activo ? "Activo" : "Pausado"}</span></div><p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.mensaje}</p><p className="mt-1 text-[10px] text-muted-foreground">{item.audiencia} · {item.tipo}</p></div><div className="flex shrink-0 gap-2"><button type="button" onClick={()=>editarComunicado(item)} aria-label={`Editar ${item.titulo}`} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-2 text-[11px] font-medium hover:bg-muted"><Pencil className="size-3.5"/> Editar</button><button type="button" onClick={()=>void cambiarEstado(item.id,!item.activo)} className="rounded-lg border border-border px-2.5 py-2 text-[11px] font-medium">{item.activo ? "Pausar" : "Activar"}</button><button type="button" onClick={()=>void eliminar(item.id)} aria-label={`Eliminar ${item.titulo}`} className="rounded-lg border border-destructive/20 p-2 text-destructive hover:bg-destructive/5"><Trash2 className="size-4"/></button></div></div>)}</div>
        {!cargando && items.length===0 && <p className="py-6 text-center text-xs text-muted-foreground">Todavía no has publicado comunicados.</p>}
      </section>
    </div>
  );
}
