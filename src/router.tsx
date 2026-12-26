import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { currentCatalogDomain } from "./lib/catalogo-dominios.functions";
import { catalogPath } from "./lib/catalogo-dominios";

export const getRouter = async () => {
  const catalogDomain = await currentCatalogDomain();
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        refetchOnWindowFocus: false,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient, catalogDomain },
    ...(catalogDomain ? { rewrite: {
      input: ({ url }: { url: URL }) => {
        url.pathname = catalogPath(url.pathname, catalogDomain.slug, "input");
        return url;
      },
      output: ({ url }: { url: URL }) => {
        url.pathname = catalogPath(url.pathname, catalogDomain.slug, "output");
        return url;
      },
    } } : {}),
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
