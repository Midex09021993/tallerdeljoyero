import { createFileRoute } from "@tanstack/react-router";
import { resolveCatalogDomain } from "@/lib/catalogo-dominios.server";
import platformRobots from "@/lib/platform-robots.txt?raw";

export const Route = createFileRoute("/robots.txt")({
  server: { handlers: { GET: async ({ request }) => {
    const domain = await resolveCatalogDomain(new URL(request.url).hostname);
    const catalogRobots = domain ? [
      "# AI search crawlers: allow public catalog discovery.",
      "User-agent: OAI-SearchBot",
      "Allow: /",
      "",
      "User-agent: PerplexityBot",
      "Allow: /",
      "",
      "User-agent: Perplexity-User",
      "Allow: /",
      "",
      "User-agent: Claude-SearchBot",
      "Allow: /",
      "",
      "User-agent: Claude-User",
      "Allow: /",
      "",
      "# Search engines.",
      "User-agent: Googlebot",
      "Allow: /",
      "",
      "User-agent: Bingbot",
      "Allow: /",
      "",
      "# Social preview crawlers.",
      "User-agent: Twitterbot",
      "Allow: /",
      "",
      "User-agent: facebookexternalhit",
      "Allow: /",
      "",
      "User-agent: WhatsApp",
      "Allow: /",
      "",
      "# Training crawlers: disallow model-training collection.",
      "User-agent: GPTBot",
      "Disallow: /",
      "",
      "User-agent: ClaudeBot",
      "Disallow: /",
      "",
      "# All other crawlers may access public catalog pages.",
      "User-agent: *",
      "Allow: /",
      "",
      `Sitemap: https://${domain.canonicalHost}/sitemap.xml`,
      "",
    ].join("\n") : platformRobots;
    return new Response(catalogRobots, {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" },
    });
  } } },
});