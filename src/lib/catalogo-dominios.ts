export type CatalogDomain = { slug: string; canonicalHost: string };

export function catalogPath(pathname: string, slug: string, direction: "input" | "output"): string {
  const prefix = `/${slug}`;
  if (direction === "output") {
    return pathname === prefix || pathname === `${prefix}/` ? "/"
      : pathname.startsWith(`${prefix}/`) ? pathname.slice(prefix.length) : pathname;
  }
  // Server routes and assets must remain addressable before route matching.
  if (pathname === "/robots.txt" || pathname === "/sitemap.xml" ||
      pathname.startsWith("/_") || pathname.startsWith("/api/") ||
      pathname.startsWith("/assets/") || pathname.startsWith("/lovable/")) return pathname;
  if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return pathname;
  return pathname === "/" ? `${prefix}/` : `${prefix}${pathname}`;
}

export function catalogUrl(pathname: string, domain?: CatalogDomain | null): string {
  return domain ? `https://${domain.canonicalHost}${catalogPath(pathname, domain.slug, "output")}`
    : `https://www.tallerdeljoyero.com${pathname}`;
}