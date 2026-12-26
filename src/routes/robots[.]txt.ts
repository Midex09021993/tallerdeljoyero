import { createFileRoute } from "@tanstack/react-router";
import { resolveCatalogDomain } from "@/lib/catalogo-dominios.server";
import platformRobots from "@/lib/platform-robots.txt?raw";

export const Route = createFileRoute("/robots.txt")({
  server: { handlers: { GET: async ({ request }) => {
    const domain = await resolveCatalogDomain(new URL(request.url).hostname);
    return new Response(domain ? `User-agent: *\nAllow: /\nSitemap: https://${domain.canonicalHost}/sitemap.xml\n` : platformRobots, {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" },
    });
  } } },
});