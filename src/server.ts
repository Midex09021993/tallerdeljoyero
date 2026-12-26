import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;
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
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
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


type CustomCatalogDomain = { slug: string; canonicalHost: string };

async function resolveCustomCatalogDomain(hostname: string): Promise<CustomCatalogDomain | null> {
  const host = hostname.trim().toLowerCase().replace(/\.$/, "");
  if (!host || host === "localhost" || host === "www.tallerdeljoyero.com" || host === "tallerdeljoyero.com") {
    return null;
  }

  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;
    const { data: domain, error: domainError } = await admin
      .from("catalogo_integraciones_dominios")
      .select("participante_id, dominio, estado, modo_uso, host_canonico")
      .eq("dominio", host)
      .eq("estado", "verificado")
      .maybeSingle();

    if (domainError) throw domainError;
    if (!domain || domain.modo_uso !== "dominio_propio") return null;

    const { data: catalog, error: catalogError } = await admin
      .from("catalogo_configuracion")
      .select("slug, visible")
      .eq("participante_id", domain.participante_id)
      .eq("visible", true)
      .maybeSingle();

    if (catalogError) throw catalogError;
    if (!catalog?.slug || typeof catalog.slug !== "string") return null;

    const canonicalHost = typeof domain.host_canonico === "string" && domain.host_canonico.trim()
      ? domain.host_canonico.trim().toLowerCase()
      : host;

    return { slug: catalog.slug.trim().toLowerCase(), canonicalHost };
  } catch (error) {
    console.warn("[AURUM CATÁLOGO] No se pudo resolver el dominio propio; se conserva el enrutamiento normal.", error);
    return null;
  }
}

function isCatalogAssetOrPlatformPath(pathname: string): boolean {
  return pathname.startsWith("/_") ||
    pathname.startsWith("/assets/") ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/lovable/") ||
    /\.[a-z0-9]{2,8}$/i.test(pathname);
}

function rewriteCustomCatalogPath(pathname: string, slug: string): string | null {
  if (pathname === "/" || pathname === "") return `/${slug}`;
  if (isCatalogAssetOrPlatformPath(pathname)) return null;
  if (pathname === `/${slug}` || pathname.startsWith(`/${slug}/`)) return null;
  return `/${slug}${pathname.startsWith("/") ? pathname : `/${pathname}`}`;
}

function customCatalogRobots(origin: string): Response {
  return new Response(`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`, {
    status: 200,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=300" },
  });
}

function customCatalogSitemap(origin: string): Response {
  const escapedOrigin = origin.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${escapedOrigin}/</loc></url></urlset>\n`, {
    status: 200,
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=300" },
  });
}

async function rewriteCustomCatalogResponse(response: Response, slug: string, canonicalOrigin: string): Promise<Response> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("text/html")) return response;

  let html = await response.text();
  const internalCatalogOrigin = `https://www.tallerdeljoyero.com/${slug}`;
  html = html.replaceAll(internalCatalogOrigin, canonicalOrigin);
  html = html.replaceAll(`https://www.tallerdeljoyero.com/${slug}/`, `${canonicalOrigin}/`);
  html = html.replace(new RegExp(`(["'])/${slug}(?=[/?#"'])`, "g"), "$1/");

  const navigationGuard = `<script>(function(){if(window.__aurumCustomCatalogNavigation)return;window.__aurumCustomCatalogNavigation=true;document.addEventListener("click",function(event){var link=event.target&&event.target.closest?event.target.closest("a[href]"):null;if(!link||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||link.target&&link.target!=="_self")return;var url=new URL(link.href,location.href);if(url.origin!==location.origin)return;if(url.pathname==="/"||!url.pathname.startsWith("/_")&&!url.pathname.startsWith("/api/")){event.preventDefault();event.stopImmediatePropagation();location.assign(url.href);}},true);})();</script>`;
  html = html.replace("</body>", `${navigationGuard}</body>`);

  const headers = new Headers(response.headers);
  headers.delete("content-length");
  headers.set("cache-control", "public, max-age=0, s-maxage=30, stale-while-revalidate=60");
  return new Response(html, { status: response.status, statusText: response.statusText, headers });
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
    const incomingUrl = new URL(request.url);
    const customDomain = await resolveCustomCatalogDomain(incomingUrl.hostname);

    if (customDomain) {
      const canonicalOrigin = `https://${customDomain.canonicalHost}`;
      if (incomingUrl.hostname.toLowerCase() !== customDomain.canonicalHost) {
        incomingUrl.hostname = customDomain.canonicalHost;
        return Response.redirect(incomingUrl.toString(), 308);
      }

      if (incomingUrl.pathname === "/robots.txt") return customCatalogRobots(canonicalOrigin);
      if (incomingUrl.pathname === "/sitemap.xml") return customCatalogSitemap(canonicalOrigin);

      const rewrittenPath = rewriteCustomCatalogPath(incomingUrl.pathname, customDomain.slug);
      if (rewrittenPath) {
        incomingUrl.pathname = rewrittenPath;
        const rewrittenRequest = new Request(incomingUrl.toString(), request as unknown as RequestInit);
        try {
          const handler = await getServerEntry();
          const response = await handler.fetch(rewrittenRequest, env, ctx);
          const normalized = await normalizeCatastrophicSsrResponse(response);
          const protectedResponse = await applyFrameProtection(normalized, new URL(rewrittenRequest.url));
          return rewriteCustomCatalogResponse(protectedResponse, customDomain.slug, canonicalOrigin);
        } catch (error) {
          console.error("[AURUM CATÁLOGO] Error al servir dominio propio:", error);
          return applyFrameProtection(new Response(renderErrorPage(), {
            status: 500,
            headers: { "content-type": "text/html; charset=utf-8" },
          }), new URL(rewrittenRequest.url));
        }
      }
    }

    const homepageKey = homepageCacheKey(request);
    const catalogKey = publicCatalogCacheKey(request);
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
