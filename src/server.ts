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
function applyFrameProtection(response: Response, pathname: string): Response {
  const headers = new Headers(response.headers);

  // Public shared viewers may be embedded by partner jewelry websites.
  // Keep the allowlist narrow: only the dedicated public viewer is embeddable
  // on joyerodigital.com; authenticated and application routes stay same-origin.
  if (/^\/aurum-render-public\/?$/.test(pathname)) {
    headers.delete("X-Frame-Options");
    headers.set(
      "Content-Security-Policy",
      "frame-ancestors 'self' https://joyerodigital.com https://www.joyerodigital.com",
    );
  } else if (/^\/v\/[^/]+\/?$/.test(pathname)) {
    // Existing public shared jewel links remain embeddable as before.
    headers.delete("X-Frame-Options");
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
    const pathname = new URL(request.url).pathname;
    const cacheKey = homepageCacheKey(request);
    const edgeCache = (globalThis as typeof globalThis & { caches?: EdgeCacheRuntime }).caches?.default;

    // The public homepage is identical for anonymous visitors and has no SSR data
    // dependencies. Cache only cookie-free GET requests; never cache auth traffic.
    if (cacheKey && edgeCache) {
      try {
        const cached = await edgeCache.match(cacheKey);
        if (cached) return applyFrameProtection(addCacheStatus(cached, "HIT"), pathname);
      } catch (error) {
        console.warn("[AURUM edge cache] Cache read failed; rendering normally.", error);
      }
    }

    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      const normalized = await normalizeCatastrophicSsrResponse(response);
      const protectedResponse = applyFrameProtection(normalized, pathname);

      if (cacheKey && edgeCache && protectedResponse.status === 200 &&
        (protectedResponse.headers.get("content-type") ?? "").includes("text/html") &&
        !protectedResponse.headers.has("set-cookie")) {
        const headers = new Headers(protectedResponse.headers);
        headers.set(
          "Cache-Control",
          `public, max-age=0, s-maxage=${HOMEPAGE_CACHE_TTL_SECONDS}, stale-while-revalidate=900`,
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
      return applyFrameProtection(response, pathname);
    }
  },
};
