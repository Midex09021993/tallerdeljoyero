import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let loadedServerEntry: ServerEntry | undefined;
type EdgeCacheRuntime = { default?: Cache };
type ExecutionContextLike = { waitUntil?: (promise: Promise<unknown>) => void };

const HOMEPAGE_CACHE_TTL_SECONDS = 180;
const PUBLIC_CATALOG_CACHE_TTL_SECONDS = 30;

const RESERVED_PUBLIC_CATALOG_SLUGS = new Set([
  "auth", "c", "api", "catalogo", "catalogo-publico", "inicio", "pedidos", "pedidos-2",
  "cotizaciones", "gestion", "operario", "taller", "herramientas", "perfil",
  "joya", "aurum-render", "aurum-render-public", "transfer", "lovable",
]);

function homepageCacheKey(request: Request): Request | null {
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.pathname !== "/" ||
    url.search ||
    request.headers.has("cookie") ||
    request.headers.has("authorization")
  ) return null;

  return new Request(`${url.origin}/`, { method: "GET" });
}

function publicCatalogCacheKey(request: Request): Request | null {
  const url = new URL(request.url);
  const match = url.pathname.match(/^\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/i);
  const slug = match?.[1]?.toLowerCase();

  // Only anonymous, canonical public catalog pages are cached. In particular,
  // embed requests are excluded because their frame policy is domain-specific.
  if (
    request.method !== "GET" ||
    !slug ||
    url.search ||
    RESERVED_PUBLIC_CATALOG_SLUGS.has(slug) ||
    request.headers.has("cookie") ||
    request.headers.has("authorization")
  ) return null;

  return new Request(url.toString(), { method: "GET" });
}

function addCacheStatus(response: Response, status: "HIT" | "MISS" | "BYPASS"): Response {
  const headers = new Headers(response.headers);
  headers.set("X-Aurum-Edge-Cache", status);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}


async function getServerEntry(): Promise<ServerEntry> {
  if (loadedServerEntry) return loadedServerEntry;
  const module = await import("@tanstack/react-start/server-entry");
  loadedServerEntry = (module.default ?? module) as ServerEntry;
  return loadedServerEntry;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function applyFrameProtection(response: Response, requestUrl: URL): Promise<Response> {
  const headers = new Headers(response.headers);
  const pathname = requestUrl.pathname;

  // The dedicated public AURUM RENDER viewer keeps its existing, narrow policy.
  if (/^\/aurum-render-public\/?$/.test(pathname)) {
    headers.delete("X-Frame-Options");
    headers.set(
      "Content-Security-Policy",
      "frame-ancestors 'self' https://joyerodigital.com https://www.joyerodigital.com",
    );
  } else if (/^\/v\/[^/]+\/?$/.test(pathname)) {
    // Existing public shared jewel links remain embeddable as before.
    headers.delete("X-Frame-Options");
  } else if (requestUrl.searchParams.get("embed") === "true") {
    // Fail closed: without an active, verified domain record, SAMEORIGIN remains.
    const slug = pathname.split("/").filter(Boolean)[0]?.toLowerCase();
    let allowedOrigins: string[] = [];

    if (slug) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: catalogo, error: catalogoError } = await supabaseAdmin
          .from("catalogo_configuracion")
          .select("participante_id")
          .eq("slug", slug)
          .eq("visible", true)
          .maybeSingle();

        if (catalogoError) throw catalogoError;
        if (catalogo?.participante_id) {
          const { data: dominios, error: dominiosError } = await supabaseAdmin
            .from("catalogo_integraciones_dominios")
            .select("dominio")
            .eq("participante_id", catalogo.participante_id)
            .eq("estado", "verificado");

          if (dominiosError) throw dominiosError;
          allowedOrigins = (dominios ?? [])
            .map((item) => typeof item.dominio === "string" ? item.dominio.trim().toLowerCase() : "")
            .filter((domain) => /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])$/.test(domain)
              && !domain.includes("..")
              && !/^[0-9.]+$/.test(domain))
            .map((domain) => `https://${domain}`);
        }
      } catch (error) {
        // Missing migration, missing server credentials or query failure must
        // never open framing. The public catalog continues to work normally.
        console.warn("[AURUM STORES] External embedding authorization unavailable; keeping same-origin protection.", error);
      }
    }

    if (allowedOrigins.length > 0) {
      const existing = headers.get("Content-Security-Policy") ?? "";
      const directives = existing.split(";").map((part) => part.trim())
        .filter((part) => part && !/^frame-ancestors\b/i.test(part));
      directives.push(`frame-ancestors 'self' ${Array.from(new Set(allowedOrigins)).join(" ")}`);
      headers.set("Content-Security-Policy", directives.join("; "));
      headers.delete("X-Frame-Options");
    } else {
      const existing = headers.get("Content-Security-Policy") ?? "";
      const directives = existing.split(";").map((part) => part.trim())
        .filter((part) => part && !/^frame-ancestors\b/i.test(part));
      directives.push("frame-ancestors 'self'");
      headers.set("Content-Security-Policy", directives.join("; "));
      headers.set("X-Frame-Options", "SAMEORIGIN");
    }
  } else {
    headers.set("X-Frame-Options", "SAMEORIGIN");
  }

  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Strict-Transport-Security", "max-age=15552000");

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}


async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    const requestUrl = new URL(request.url);
    const hostname = requestUrl.hostname;

    // Keep the platform's public SEO URLs on the www host. Restrict this
    // canonical redirect to safe page requests and the exact apex hostname;
    // verified customer catalog domains are intentionally unaffected.
    if (
      hostname === "tallerdeljoyero.com" &&
      (request.method === "GET" || request.method === "HEAD")
    ) {
      requestUrl.hostname = "www.tallerdeljoyero.com";
      return new Response(null, {
        status: 301,
        headers: { Location: requestUrl.toString() },
      });
    }
    const platformHost = hostname === "localhost" || hostname === "tallerdeljoyero.com" || hostname === "www.tallerdeljoyero.com" || hostname.endsWith(".lovable.app");
    const homepageKey = platformHost ? homepageCacheKey(request) : null;
    const catalogKey = platformHost ? publicCatalogCacheKey(request) : null;
    const cacheKey = homepageKey ?? catalogKey;
    const cacheTtlSeconds = homepageKey ? HOMEPAGE_CACHE_TTL_SECONDS : PUBLIC_CATALOG_CACHE_TTL_SECONDS;
    const edgeCache = (globalThis as typeof globalThis & { caches?: EdgeCacheRuntime }).caches?.default;

    if (cacheKey && edgeCache) {
      try {
        const cached = await edgeCache.match(cacheKey);
        if (cached) return applyFrameProtection(addCacheStatus(cached, "HIT"), new URL(request.url));
      } catch (error) {
        console.warn("[AURUM edge cache] Cache read failed; rendering normally.", error);
      }
    }

    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      const normalized = await normalizeCatastrophicSsrResponse(response);
      const protectedResponse = await applyFrameProtection(normalized, new URL(request.url));

      if (cacheKey && edgeCache && protectedResponse.status === 200 &&
        (protectedResponse.headers.get("content-type") ?? "").includes("text/html") &&
        !protectedResponse.headers.has("set-cookie")) {
        const headers = new Headers(protectedResponse.headers);
        headers.set(
          "Cache-Control",
          `public, max-age=0, s-maxage=${cacheTtlSeconds}, stale-while-revalidate=60`,
        );
        const cacheable = addCacheStatus(new Response(protectedResponse.body, {
          status: protectedResponse.status,
          statusText: protectedResponse.statusText,
          headers,
        }), "MISS");
        try {
          const write = edgeCache.put(cacheKey, cacheable.clone());
          const executionContext = ctx as ExecutionContextLike;
          if (typeof executionContext?.waitUntil === "function") executionContext.waitUntil(write);
          else await write;
        } catch (error) {
          console.warn("[AURUM edge cache] Cache write failed; response remains available.", error);
        }
        return cacheable;
      }

      return cacheKey ? addCacheStatus(protectedResponse, "BYPASS") : protectedResponse;
    } catch (error) {
      console.error(error);
      const response = new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
      return applyFrameProtection(response, new URL(request.url));
    }
  },
};
