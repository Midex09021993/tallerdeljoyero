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

export async function resolveCatalogDomainsBySlugs(slugs: string[]): Promise<Record<string, string>> {
  const uniqueSlugs = [...new Set(slugs.map((slug) => slug.trim()).filter(Boolean))];
  if (uniqueSlugs.length === 0) return {};

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: catalogs, error: catalogError } = await supabaseAdmin.from("catalogo_configuracion")
    .select("participante_id,slug").in("slug", uniqueSlugs).eq("visible", true);
  if (catalogError) throw catalogError;
  if (!catalogs?.length) return {};

  const participantIds = [...new Set(catalogs.map((catalog) => catalog.participante_id))];
  const { data: domains, error: domainError } = await supabaseAdmin.from("catalogo_integraciones_dominios")
    .select("participante_id,dominio,host_canonico").in("participante_id", participantIds)
    .eq("estado", "verificado").eq("modo_uso", "dominio_propio").is("revocado_at", null);
  if (domainError) throw domainError;
  if (!domains?.length) return {};

  const canonicalHosts = [...new Set(domains.map((domain) => domain.host_canonico || domain.dominio))];
  const { data: canonicalDomains, error: canonicalError } = await supabaseAdmin.from("catalogo_integraciones_dominios")
    .select("participante_id,dominio").in("participante_id", participantIds).in("dominio", canonicalHosts)
    .eq("estado", "verificado").eq("modo_uso", "dominio_propio").is("revocado_at", null);
  if (canonicalError) throw canonicalError;

  const result: Record<string, string> = {};
  for (const catalog of catalogs) {
    const domain = domains.find((entry) => entry.participante_id === catalog.participante_id);
    if (!domain) continue;
    const canonicalHost = domain.host_canonico || domain.dominio;
    const canonicalIsVerified = canonicalDomains?.some((entry) =>
      entry.participante_id === catalog.participante_id && entry.dominio === canonicalHost
    );
    if (canonicalIsVerified) result[catalog.slug] = canonicalHost;
  }
  return result;
}
