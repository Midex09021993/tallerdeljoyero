import { supabase } from "@/integrations/supabase/client";
import { metaCompleteRegistration, metaPageView } from "@/lib/meta-pixel";

export type AurumAnalyticsEvent =
  | "page_view"
  | "tool_opened"
  | "tool_started"
  | "tool_completed"
  | "render_opened"
  | "platform_opened"
  | "catalog_opened"
  | "product_viewed"
  | "whatsapp_clicked"
  | "access_request_started"
  | "access_request_submitted"
  | "login_started"
  | "login_completed"
  | "login_failed"
  | "registration_started"
  | "registration_completed"
  | "registration_failed"
  | "contact_started"
  | "contact_submitted"
  | "demo_request_started"
  | "demo_request_submitted";

const SESSION_KEY = "aurum_analytics_session";
const LOGIN_STARTED_KEY = "aurum_login_started";

function sessionId(): string {
  if (typeof window === "undefined") return "";
  const existing = window.localStorage.getItem(SESSION_KEY);
  if (existing) return existing;
  const value =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  window.localStorage.setItem(SESSION_KEY, value);
  return value;
}

export function registrarEvento(
  event: AurumAnalyticsEvent,
  metadata: Record<string, unknown> = {},
): void {
  if (typeof window === "undefined") return;

  try {
    if (event === "page_view") metaPageView();
    if (event === "registration_completed" || (event === "login_completed" && metadata["mode"] === "initial_owner")) metaCompleteRegistration();
  } catch {
    // El píxel nunca debe romper la app.
  }

  // Separa el embudo público anónimo de la actividad de cuentas registradas.
  // La RPC del taller resuelve y valida la organización en servidor; el cliente
  // nunca envía un participante_id que pueda atribuirse arbitrariamente.
  void (async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    const autenticado = Boolean(sessionData.session?.user);
    const metadataPublica = {
      ...metadata,
      audience: autenticado ? "authenticated" : "anonymous",
      language: navigator.language || null,
      viewport: `${window.innerWidth}x${window.innerHeight}`,
    };

    const payload = {
      event_name: event,
      session_id: sessionId(),
      path: window.location.pathname,
      referrer: document.referrer || null,
      metadata: metadataPublica,
    };

    const insercion = supabase
      .from("aurum_analytics_events" as never)
      .insert(payload as never)
      .then(({ error }) => {
        if (error && import.meta.env.DEV) {
          console.debug("[Aurum Analytics]", error.message);
        }
      });

    const eventosTaller = new Set([
      "page_view", "tool_opened", "render_opened", "catalog_opened",
      "product_viewed", "whatsapp_clicked", "access_request_submitted",
      "contact_submitted", "registration_completed", "login_completed",
    ]);
    const registrarTaller = autenticado && eventosTaller.has(event)
      ? (supabase as unknown as {
          rpc: (name: string, args: { _evento: string; _ruta: string; _tool_id: string | null }) =>
            Promise<{ error: { message: string } | null }>;
        }).rpc("aurum_registrar_actividad_taller", {
          _evento: event,
          _ruta: window.location.pathname,
          _tool_id: typeof metadata["tool_id"] === "string"
            ? metadata["tool_id"].slice(0, 120)
            : typeof metadata["tool"] === "string"
              ? metadata["tool"].slice(0, 120)
              : typeof metadata["tool_name"] === "string"
                ? metadata["tool_name"].slice(0, 120)
                : null,
        }).then(({ error }) => {
          if (error && import.meta.env.DEV) {
            console.debug("[Aurum Taller Analytics]", error.message);
          }
        })
      : Promise.resolve();

    await Promise.all([insercion, registrarTaller]);
  })().catch((error) => {
    if (import.meta.env.DEV) console.debug("[Aurum Analytics]", error);
  });
}

export function marcarInicioLogin(): void {
  if (typeof window !== "undefined") {
    window.sessionStorage.setItem(LOGIN_STARTED_KEY, "1");
  }
}

export function consumirInicioLogin(): boolean {
  if (typeof window === "undefined") return false;
  const started = window.sessionStorage.getItem(LOGIN_STARTED_KEY) === "1";
  if (started) window.sessionStorage.removeItem(LOGIN_STARTED_KEY);
  return started;
}
