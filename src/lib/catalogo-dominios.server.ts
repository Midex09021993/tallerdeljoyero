import type { CatalogDomain } from "./catalogo-dominios";

// Configuration is private. This privileged lookup exposes only an already
// verified public storefront, never tokens, participant IDs or private content.
export async function resolveCatalogDomain(hostname: string): Promise<CatalogDomain | null> {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".lovable.app") ||
      host === "tallerdeljoyero.com" || host === "www.tallerdeljoyero.com") return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: domain, error } = await supabaseAdmin.from("catalogo_integraciones_dominios")
    .select("participante_id,host_canonico") .eq("dominio", host)
    .eq("estado", "verificado").eq("modo_uso", "dominio_propio").is("revocado_at", null).maybeSingle();
  if (error) throw error;
  if (!domain) return null;
  const canonicalHost = domain.host_canonico || host;
  const { data: canonical, error: canonicalError } = await supabaseAdmin.from("catalogo_integraciones_dominios")
    .select("id").eq("dominio", canonicalHost).eq("participante_id", domain.participante_id)
    .eq("estado", "verificado").eq("modo_uso", "dominio_propio").is("revocado_at", null).maybeSingle();
  if (canonicalError) throw canonicalError;
  if (!canonical) return null;
  const { data: catalog, error: catalogError } = await supabaseAdmin.from("catalogo_configuracion")
    .select("slug").eq("participante_id", domain.participante_id).eq("visible", true).maybeSingle();
  if (catalogError) throw catalogError;
  return catalog?.slug ? { slug: catalog.slug, canonicalHost } : null;
}