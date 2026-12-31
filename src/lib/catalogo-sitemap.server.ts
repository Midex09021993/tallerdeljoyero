import type { CatalogDomain } from "./catalogo-dominios";

const escapeXml = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");

export async function catalogSitemap(domain: CatalogDomain): Promise<Response> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: config, error } = await supabaseAdmin.from("catalogo_configuracion")
    .select("participante_id").eq("slug", domain.slug).eq("visible", true).maybeSingle();
  if (error) throw error;
  if (!config) return new Response("Catálogo no disponible", { status: 404 });
  const participantId = config.participante_id;
  const origin = `https://${domain.canonicalHost}`;
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (text: string) => controller.enqueue(encoder.encode(text));
      const url = (path: string) => emit(`<url><loc>${escapeXml(origin + path)}</loc></url>\n`);
      try {
        emit('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\\n');
        url("/");
        // Bounded pages, scoped to the visible storefront; no internal notes.
        for (const table of ["catalogo_productos", "catalogo_categorias", "catalogo_colecciones"] as const) {
          let offset = 0;
          for (;;) {
            const query = table === "catalogo_categorias"
              ? supabaseAdmin.from("catalogo_categorias").select("id,slug,updated_at").eq("participante_id", participantId).eq("activo", true)
              : table === "catalogo_productos"
                ? supabaseAdmin.from("catalogo_productos").select("id,slug,updated_at,imagen_principal_url,nombre").eq("participante_id", participantId).eq("publicado", true)
                : supabaseAdmin.from("catalogo_colecciones").select("id,slug,updated_at").eq("participante_id", participantId).eq("publicado", true);
            const { data, error: pageError } = await query.order("id").range(offset, offset + 249);
            if (pageError) throw pageError;
            if (!data?.length) break;
            for (const row of data) {
              if (!row.slug) continue;
              const path = `${table === "catalogo_categorias" ? "/categoria" : table === "catalogo_colecciones" ? "/coleccion" : ""}/${encodeURIComponent(row.slug)}`;
              emit("<url>");
              emit(`<loc>${escapeXml(origin + path)}</loc>`);
              if (row.updated_at) {
                const modified = new Date(row.updated_at);
                if (!Number.isNaN(modified.getTime())) emit(`<lastmod>${modified.toISOString()}</lastmod>`);
              }
              if (table === "catalogo_productos" && "imagen_principal_url" in row && row.imagen_principal_url) {
                emit(`<image:image><image:loc>${escapeXml(row.imagen_principal_url)}</image:loc>${"nombre" in row && row.nombre ? `<image:title>${escapeXml(row.nombre)}</image:title>` : ""}</image:image>`);
              }
              emit("</url>\\n");
            }
            offset += data.length;
          }
        }
        emit("</urlset>");
        controller.close();
      } catch (streamError) { controller.error(streamError); }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=60" } });
}