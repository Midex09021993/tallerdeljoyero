import { createIsomorphicFn, createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { resolveCatalogDomain, resolveCatalogDomainsBySlugs } from "./catalogo-dominios.server";

export const getCatalogDomain = createServerFn({ method: "GET" })
  .inputValidator(z.object({ hostname: z.string().max(253).regex(/^[a-z0-9.-]+$/i) }))
  .handler(({ data }) => resolveCatalogDomain(data.hostname));

export const currentCatalogDomain = createIsomorphicFn()
  .server(() => resolveCatalogDomain(new URL(getRequest().url).hostname))
  .client(() => getCatalogDomain({ data: { hostname: window.location.hostname } }));

export const getCatalogDomainsBySlugs = createServerFn({ method: "GET" })
  .inputValidator(z.object({ slugs: z.array(z.string().min(1).max(120)).max(200) }))
  .handler(({ data }) => resolveCatalogDomainsBySlugs(data.slugs));
