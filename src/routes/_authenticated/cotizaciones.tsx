import { Outlet, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/cotizaciones")({
  head: () => ({ meta: [{ title: "Gestión de cotizaciones para joyerías | AURUM LAB" }, { name: "robots", content: "noindex, nofollow" }], links: [{ rel: "canonical", href: "https://www.tallerdeljoyero.com/cotizaciones" }] }),
  component: () => <Outlet />,
});
