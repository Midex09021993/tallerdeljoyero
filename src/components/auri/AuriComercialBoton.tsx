import { useEffect, useState } from "react";
import { MessageCircle, X } from "lucide-react";
import { supabasePublic } from "@/integrations/supabase/client";
import { AuriChat, AuriMascota } from "@/components/auri/AuriChat";

type ConfiguracionAuriComercial = {
  nombre_publico: string;
  mensaje_bienvenida: string;
  whatsapp: string | null;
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
        setConfiguracion({
          nombre_publico: nombrePublico,
          mensaje_bienvenida: bienvenidaGenerica
            ? `¡Hola! Soy AURI, la asesora virtual de ${nombrePublico}. Estoy aquí para ayudarte a descubrir sus joyas, conocer los detalles y consultar los precios publicados. ¿Qué estás buscando hoy?`
            : bienvenidaRecibida,
          whatsapp: typeof fila.whatsapp === "string" ? fila.whatsapp : null,
        });
      });
    return () => { vigente = false; };
  }, [slug]);

  if (!configuracion) return null;

  return (
    <>
      {abierto ? (
        <div className="fixed inset-0 z-[90] flex h-[100dvh] w-screen flex-col overflow-hidden bg-white pt-[env(safe-area-inset-top)] shadow-2xl sm:inset-x-auto sm:bottom-24 sm:right-6 sm:top-auto sm:h-[min(700px,80dvh)] sm:max-h-[80dvh] sm:w-[420px] sm:rounded-2xl sm:border sm:border-[#e8dfcc] sm:pt-0">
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
            onContact={() => setAbierto(false)}
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAbierto(true)}
          aria-label={"Conversar con AURI de " + configuracion.nombre_publico}
          className="fixed bottom-24 right-4 z-[80] flex min-h-14 items-center gap-2.5 rounded-full border border-[#d8c49a] bg-white/95 py-2 pl-2 pr-4 text-left shadow-[0_10px_35px_rgba(38,55,70,.18)] backdrop-blur transition hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b18b4d] sm:bottom-24 sm:right-6"
        >
          <span className="grid size-10 place-items-center rounded-full bg-gradient-to-br from-[#fffaf0] to-[#eee1c5]">
            <AuriMascota compact />
          </span>
          <span className="flex flex-col">
            <span className="text-xs font-bold text-[#263746]">Conversa con AURI</span>
            <span className="text-[10px] font-medium text-[#92713c]">Asesora de {configuracion.nombre_publico}</span>
          </span>
          <MessageCircle className="ml-1 size-4 text-[#92713c]" />
        </button>
      )}
    </>
  );
}
