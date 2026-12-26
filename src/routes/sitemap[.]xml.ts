import { createFileRoute } from "@tanstack/react-router";
import { resolveCatalogDomain } from "@/lib/catalogo-dominios.server";
import { catalogSitemap } from "@/lib/catalogo-sitemap.server";
import platformSitemap from "@/lib/platform-sitemap.xml?raw";

export const Route = createFileRoute("/sitemap.xml")({
  server: { handlers: { GET: async ({ request }) => {
    const domain = await resolveCatalogDomain(new URL(request.url).hostname);
    return domain ? catalogSitemap(domain) : new Response(platformSitemap, {
      headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300" },
    });
  } } },
});