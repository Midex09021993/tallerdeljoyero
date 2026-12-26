import { createIsomorphicFn, createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { resolveCatalogDomain } from "./catalogo-dominios.server";

export const getCatalogDomain = createServerFn({ method: "GET" })
  .inputValidator(z.object({ hostname: z.string().max(253).regex(/^[a-z0-9.-]+$/i) }))
  .handler(({ data }) => resolveCatalogDomain(data.hostname));

export const currentCatalogDomain = createIsomorphicFn()
  .server(() => resolveCatalogDomain(new URL(getRequest().url).hostname))
  .client(() => getCatalogDomain({ data: { hostname: window.location.hostname } }));