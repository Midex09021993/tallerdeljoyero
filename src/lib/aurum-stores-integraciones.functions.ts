import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { parseDnsTxtRecords } from "@/lib/dns-txt";


export const listarMisSolicitudesIntegracionAurumStores = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Solicitud no válida.");
    const value = input as Record<string, unknown>;
    if (Object.keys(value).some((key) => key !== "participante_id") ||
      typeof value["participante_id"] !== "string" || !/^[0-9a-f-]{36}$/i.test(value["participante_id"])) {
      throw new Error("Identificador de taller no válido.");
    }
    return { participanteId: value["participante_id"] };
  })
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: participante, error: participanteError } = await supabaseAdmin
      .from("ecosistema_participantes")
      .select("id")
      .eq("id", data.participanteId)
      .eq("estado", "activo")
      .maybeSingle();
    if (participanteError || !participante) throw new Error("No se encontró el taller activo.");

    const [{ data: cuenta, error: cuentaError }, { data: perfil, error: perfilError }] = await Promise.all([
      supabaseAdmin.from("participante_cuentas").select("participante_id")
        .eq("user_id", context.userId).eq("participante_id", data.participanteId).eq("estado", "activo").maybeSingle(),
      supabaseAdmin.from("profiles").select("participante_id")
        .eq("id", context.userId).maybeSingle(),
    ]);
    if (cuentaError || perfilError) throw new Error("No se pudo validar la pertenencia al taller.");
    if (!cuenta && perfil?.participante_id !== data.participanteId) {
      throw new Error("No tienes acceso a las solicitudes de este taller.");
    }

    const { data: solicitudes, error } = await supabaseAdmin
      .from("catalogo_solicitudes_integracion")
      .select("id, dominio, url_destino, plataforma, estado, pago_estado, created_at, updated_at")
      .eq("participante_id", data.participanteId)
      .eq("solicitado_por", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) {
      if (error.code === "42P01" || error.code === "PGRST205") {
        throw new Error("El seguimiento estará disponible cuando se aplique la migración SQL de integraciones.");
      }
      throw new Error("No se pudieron cargar tus solicitudes de integración.");
    }
    return { solicitudes: solicitudes ?? [] };
  });

const OWNER_UID = "5d80fd40-b059-42e9-ad57-28ac5cf9899e";
const ESTADOS = ["recibida", "en_revision", "pendiente_pago", "en_instalacion", "en_pruebas", "entregada", "rechazada", "cancelada"] as const;
const PAGOS = ["pendiente", "confirmado", "reembolsado", "no_aplica"] as const;

function requireOwner(userId: string) {
  if (userId !== OWNER_UID) throw new Error("No autorizado para administrar integraciones de AURUM STORES.");
}

export const listarIntegracionesAurumStores = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    requireOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: solicitudes, error: solicitudesError }, { data: dominios, error: dominiosError }] = await Promise.all([
      supabaseAdmin.from("catalogo_solicitudes_integracion").select("*").order("created_at", { ascending: false }).limit(200),
      supabaseAdmin.from("catalogo_integraciones_dominios").select("*").order("created_at", { ascending: false }).limit(200),
    ]);
    if (solicitudesError || dominiosError) {
      const error = solicitudesError ?? dominiosError;
      if (error?.code === "42P01" || error?.code === "PGRST205") {
        throw new Error("Falta aplicar la migración SQL de integraciones externas en Supabase.");
      }
      throw new Error("No se pudieron cargar las integraciones de AURUM STORES.");
    }
    const participanteIds = [...new Set((solicitudes ?? []).map((item) => item.participante_id))];
    const { data: participantes, error: participantesError } = participanteIds.length
      ? await supabaseAdmin.from("ecosistema_participantes").select("id,nombre").in("id", participanteIds)
      : { data: [], error: null };
    if (participantesError) throw new Error("No se pudieron resolver los talleres de las solicitudes.");
    const nombres = new Map((participantes ?? []).map((item) => [item.id, item.nombre]));
    return {
      solicitudes: (solicitudes ?? []).map((item) => ({ ...item, participante_nombre: nombres.get(item.participante_id) ?? "Taller sin nombre" })),
      dominios: dominios ?? [],
    };
  });

export const actualizarIntegracionAurumStores = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Solicitud no válida.");
    const value = input as Record<string, unknown>;
    if (Object.keys(value).some((key) => !["id", "estado", "pago_estado", "notas_internas"].includes(key)) ||
      typeof value["id"] !== "string" || !/^[0-9a-f-]{36}$/i.test(value["id"])) throw new Error("Datos de integración no válidos.");
    if (value["estado"] !== undefined && !ESTADOS.includes(value["estado"] as typeof ESTADOS[number])) throw new Error("Estado no permitido.");
    if (value["pago_estado"] !== undefined && !PAGOS.includes(value["pago_estado"] as typeof PAGOS[number])) throw new Error("Estado de pago no permitido.");
    if (value["notas_internas"] !== undefined && (typeof value["notas_internas"] !== "string" || value["notas_internas"].length > 4000)) throw new Error("Las notas no pueden superar 4000 caracteres.");
    const patch: Record<string, string> = {};
    if (value["estado"] !== undefined) patch["estado"] = value["estado"] as string;
    if (value["pago_estado"] !== undefined) patch["pago_estado"] = value["pago_estado"] as string;
    if (value["notas_internas"] !== undefined) patch["notas_internas"] = value["notas_internas"] as string;
    if (!Object.keys(patch).length) throw new Error("No hay cambios para guardar.");
    return { id: value["id"], patch };
  })
  .handler(async ({ context, data }) => {
    requireOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: actual, error: lecturaError } = await supabaseAdmin
      .from("catalogo_solicitudes_integracion")
      .select("pago_estado, estado")
      .eq("id", data.id)
      .maybeSingle();
    if (lecturaError || !actual) throw new Error("No se encontró la solicitud de integración.");
    const pagoFinal = data.patch["pago_estado"] ?? actual.pago_estado;
    const estadoFinal = data.patch["estado"] ?? actual.estado;
    if (["en_instalacion", "en_pruebas", "entregada"].includes(estadoFinal ?? "") && pagoFinal !== "confirmado") {
      throw new Error("Confirma el pago único de US$35 antes de iniciar o entregar la instalación.");
    }
    const { error } = await supabaseAdmin.from("catalogo_solicitudes_integracion")
      .update({ ...data.patch, revisado_por: context.userId })
      .eq("id", data.id);
    if (error) throw new Error("No se pudo guardar la solicitud de integración.");
    return { actualizado: true as const };
  });


export const registrarDominioIntegracionAurumStores = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Solicitud no válida.");
    const value = input as Record<string, unknown>;
    if (Object.keys(value).some((key) => key !== "solicitud_id") ||
      typeof value["solicitud_id"] !== "string" || !/^[0-9a-f-]{36}$/i.test(value["solicitud_id"])) {
      throw new Error("Identificador de solicitud no válido.");
    }
    return { solicitudId: value["solicitud_id"] };
  })
  .handler(async ({ context, data }) => {
    requireOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: solicitud, error } = await supabaseAdmin
      .from("catalogo_solicitudes_integracion")
      .select("id, participante_id, dominio, pago_estado, estado")
      .eq("id", data.solicitudId)
      .maybeSingle();
    if (error || !solicitud) throw new Error("No se encontró la solicitud.");
    if (solicitud.pago_estado !== "confirmado") throw new Error("Confirma el pago único de US$35 antes de registrar el dominio.");
    if (["rechazada", "cancelada"].includes(solicitud.estado)) throw new Error("La solicitud está cerrada y no admite dominios.");
    const dominio = solicitud.dominio.trim().toLowerCase();
    if (dominio.length > 253 || !/^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(dominio)) {
      throw new Error("El dominio de la solicitud no tiene un formato válido.");
    }
    const { data: existing, error: existingError } = await supabaseAdmin
      .from("catalogo_integraciones_dominios")
      .select("*")
      .eq("participante_id", solicitud.participante_id)
      .eq("dominio", dominio)
      .maybeSingle();
    if (existingError) throw new Error("No se pudo consultar el dominio registrado.");
    if (existing?.estado === "verificado") return { dominio: existing, dns_name: "_aurum-stores." + dominio, yaVerificado: true as const };
    if (existing?.estado === "pendiente") return { dominio: existing, dns_name: "_aurum-stores." + dominio, yaVerificado: false as const };
    const tokenBytes = crypto.getRandomValues(new Uint8Array(24));
    const nuevoToken = Array.from(tokenBytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    if (existing?.estado === "revocado") {
      const { data: reactivado, error: reactivateError } = await supabaseAdmin
        .from("catalogo_integraciones_dominios")
        .update({
          solicitud_id: solicitud.id,
          estado: "pendiente",
          token_verificacion: nuevoToken,
          verificado_at: null,
          revocado_at: null,
          creado_por: context.userId,
        })
        .eq("id", existing.id)
        .select("*")
        .single();
      if (reactivateError || !reactivado) throw new Error("No se pudo reactivar el dominio para una nueva verificación.");
      return { dominio: reactivado, dns_name: "_aurum-stores." + dominio, yaVerificado: false as const };
    }
    const { data: created, error: insertError } = await supabaseAdmin
      .from("catalogo_integraciones_dominios")
      .insert({
        participante_id: solicitud.participante_id,
        solicitud_id: solicitud.id,
        dominio,
        estado: "pendiente",
        metodo_verificacion: "dns_txt_manual",
        token_verificacion: nuevoToken,
        creado_por: context.userId,
      })
      .select("*")
      .single();
    if (insertError || !created) throw new Error("No se pudo registrar el dominio para verificación DNS.");
    return { dominio: created, dns_name: "_aurum-stores." + dominio, yaVerificado: false as const };
  });

export const verificarDominioIntegracionAurumStores = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Solicitud no válida.");
    const value = input as Record<string, unknown>;
    if (Object.keys(value).some((key) => key !== "id") ||
      typeof value["id"] !== "string" || !/^[0-9a-f-]{36}$/i.test(value["id"])) {
      throw new Error("Identificador de dominio no válido.");
    }
    return { id: value["id"] };
  })
  .handler(async ({ context, data }) => {
    requireOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: record, error } = await supabaseAdmin
      .from("catalogo_integraciones_dominios")
      .select("id, dominio, token_verificacion, estado")
      .eq("id", data.id)
      .maybeSingle();
    if (error || !record) throw new Error("No se encontró el dominio.");
    if (record.estado === "verificado") return { verificado: true as const, dominio: record.dominio };
    if (record.estado !== "pendiente") throw new Error("Sólo se pueden verificar dominios pendientes.");
    const dnsName = "_aurum-stores." + record.dominio;
    const endpoint = new URL("https://cloudflare-dns.com/dns-query");
    endpoint.searchParams.set("name", dnsName);
    endpoint.searchParams.set("type", "TXT");
    const response = await fetch(endpoint, {
      headers: { accept: "application/dns-json", "cache-control": "no-cache" },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("El servicio DNS no está disponible. Inténtalo nuevamente.");
    const answer: unknown = await response.json();
    const records = parseDnsTxtRecords(answer);
    if (!records.includes(record.token_verificacion)) {
      throw new Error(`No encontramos el TXT esperado en ${dnsName}. Revisa el nombre y el valor, espera la propagación DNS y vuelve a intentar.`);
    }
    const { data: updated, error: updateError } = await supabaseAdmin
      .from("catalogo_integraciones_dominios")
      .update({ estado: "verificado", verificado_at: new Date().toISOString(), revocado_at: null })
      .eq("id", record.id)
      .eq("estado", "pendiente")
      .select("id")
      .maybeSingle();
    if (updateError || !updated) {
      throw new Error("El TXT existe, pero el dominio cambió de estado durante la verificación. Actualiza el panel e inténtalo nuevamente si corresponde.");
    }
    return { verificado: true as const, dominio: record.dominio };
  });


export const actualizarVigenciaDominioAurumStores = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Solicitud no válida.");
    const value = input as Record<string, unknown>;
    if (Object.keys(value).some((key) => !["id", "fecha_inicio", "fecha_fin"].includes(key)) ||
      typeof value["id"] !== "string" || !/^[0-9a-f-]{36}$/i.test(value["id"])) {
      throw new Error("Datos de vigencia de dominio no válidos.");
    }
    const validaFecha = (v: unknown) => v === null || (typeof v === "string" && /^\\d{4}-\\d{2}-\\d{2}$/.test(v) && !Number.isNaN(Date.parse(v + "T00:00:00Z")));
    if (!validaFecha(value["fecha_inicio"]) || !validaFecha(value["fecha_fin"])) throw new Error("Usa fechas válidas.");
    if (value["fecha_inicio"] && value["fecha_fin"] && String(value["fecha_fin"]) < String(value["fecha_inicio"])) {
      throw new Error("La fecha de finalización no puede ser anterior a la fecha de inicio.");
    }
    return { id: value["id"], fechaInicio: value["fecha_inicio"], fechaFin: value["fecha_fin"] };
  })
  .handler(async ({ context, data }) => {
    requireOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: actual, error: readError } = await supabaseAdmin
      .from("catalogo_integraciones_dominios").select("id").eq("id", data.id).maybeSingle();
    if (readError || !actual) throw new Error("No se encontró el dominio.");
    const { error } = await supabaseAdmin.from("catalogo_integraciones_dominios")
      .update({ fecha_inicio: data.fechaInicio, fecha_fin: data.fechaFin, updated_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Error("No se pudo guardar la vigencia del dominio. Comprueba que se haya aplicado el SQL de fechas.");
    return { actualizado: true as const };
  });

export const revocarDominioIntegracionAurumStores = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Solicitud no válida.");
    const value = input as Record<string, unknown>;
    if (Object.keys(value).some((key) => key !== "id") ||
      typeof value["id"] !== "string" || !/^[0-9a-f-]{36}$/i.test(value["id"])) {
      throw new Error("Identificador de dominio no válido.");
    }
    return { id: value["id"] };
  })
  .handler(async ({ context, data }) => {
    requireOwner(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: record, error } = await supabaseAdmin
      .from("catalogo_integraciones_dominios")
      .select("id, dominio, estado")
      .eq("id", data.id)
      .maybeSingle();
    if (error || !record) throw new Error("No se encontró el dominio.");
    if (record.estado === "revocado") return { revocado: true as const, dominio: record.dominio };
    const { data: updated, error: updateError } = await supabaseAdmin
      .from("catalogo_integraciones_dominios")
      .update({ estado: "revocado", revocado_at: new Date().toISOString() })
      .eq("id", record.id)
      .neq("estado", "revocado")
      .select("id")
      .maybeSingle();
    if (updateError || !updated) throw new Error("No se pudo revocar el dominio.");
    return { revocado: true as const, dominio: record.dominio };
  });
