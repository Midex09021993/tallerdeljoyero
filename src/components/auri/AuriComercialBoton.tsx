import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { supabasePublic } from "@/integrations/supabase/client";
import { AuriChat, AuriMascota } from "@/components/auri/AuriChat";

type ConfiguracionAuriComercial = {
  nombre_publico: string;
  mensaje_bienvenida: string;
  whatsapp: string | null;
  respuestas_faq: Array<{ pregunta: string; respuesta: string }>;
};

export function AuriComercialBoton({ slug }: { slug: string }) {
  const [configuracion, setConfiguracion] = useState<ConfiguracionAuriComercial | null>(null);
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    let vigente = true;
    void supabasePublic
      .rpc("obtener_configuracion_auri_comercial_publica", { _slug: slug })
      .then(({ data, error }) => {
        if (error) {
          console.error("[AURI comercial] No se pudo cargar la configuración pública:", error);
          return;
        }
        if (!vigente) return;
        const fila = Array.isArray(data) ? data[0] : null;
        if (!fila || typeof fila.nombre_publico !== "string" || typeof fila.mensaje_bienvenida !== "string") return;
        const nombrePublico = fila.nombre_publico.trim();
        const bienvenidaRecibida = fila.mensaje_bienvenida.trim();
        const bienvenidaGenerica = /^¡Hola! Soy AURI, la asistente virtual de esta joyería\./i.test(bienvenidaRecibida);
        const respuestasFaq = "respuestas_faq" in fila ? fila.respuestas_faq : undefined;
        setConfiguracion({
          nombre_publico: nombrePublico,
          mensaje_bienvenida: bienvenidaGenerica
            ? `¡Hola! Soy AURI, la asesora virtual de ${nombrePublico}. Estoy aquí para ayudarte a descubrir sus joyas, conocer los detalles y consultar los precios publicados. ¿Qué estás buscando hoy?`
            : bienvenidaRecibida,
          whatsapp: typeof fila.whatsapp === "string" ? fila.whatsapp : null,
          respuestas_faq: Array.isArray(respuestasFaq) ? respuestasFaq.filter((item: unknown): item is { pregunta: string; respuesta: string } => Boolean(item) && typeof item === "object" && typeof (item as { pregunta?: unknown }).pregunta === "string" && typeof (item as { respuesta?: unknown }).respuesta === "string").slice(0, 20) : [],
        });
      });
    return () => { vigente = false; };
  }, [slug]);

  if (!configuracion) return null;

  return (
    <>
      {abierto ? (
        <div className="fixed inset-0 z-[130] flex h-[100dvh] w-screen flex-col overflow-hidden bg-white pt-[env(safe-area-inset-top)] shadow-2xl sm:inset-x-auto sm:bottom-24 sm:right-6 sm:top-auto sm:h-[min(700px,80dvh)] sm:max-h-[80dvh] sm:w-[420px] sm:rounded-2xl sm:border sm:border-[#e8dfcc] sm:pt-0">
          <button
            type="button"
            onClick={() => setAbierto(false)}
            aria-label="Cerrar AURI comercial"
            className="absolute right-3 top-[calc(env(safe-area-inset-top)+10px)] z-30 grid size-9 place-items-center rounded-full border border-[#e8dfcc] bg-white/95 text-[#69737b] shadow-sm sm:right-3 sm:top-3"
          >
            <X className="size-4" />
          </button>
          <AuriChat
            modo="comercial"
            rutaActual={"/" + encodeURIComponent(slug)}
            bienvenidaPersonalizada={configuracion.mensaje_bienvenida}
            nombreJoyería={configuracion.nombre_publico}
            respuestasFrecuentes={configuracion.respuestas_faq}
            onContact={() => setAbierto(false)}
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAbierto(true)}
          aria-label={"Abrir asesora virtual AURI de " + configuracion.nombre_publico}
          title={"Conversa con AURI · " + configuracion.nombre_publico}
          className="fixed bottom-24 right-4 z-[80] grid size-[60px] place-items-center rounded-full border border-[#d8c49a] bg-gradient-to-br from-[#fffdf7] to-[#eee1c5] shadow-[0_10px_30px_rgba(38,55,70,.22)] transition hover:-translate-y-1 hover:shadow-[0_14px_34px_rgba(38,55,70,.26)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b18b4d] focus-visible:ring-offset-2 sm:bottom-24 sm:right-6"
        >
          <AuriMascota compact />
          <span className="absolute bottom-1 right-1 size-3 rounded-full border-2 border-white bg-[#4b9b79]" aria-hidden="true" />
        </button>
      )}
    </>
  );
}
