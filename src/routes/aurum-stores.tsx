import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/aurum-stores")({
  beforeLoad: () => {
    throw redirect({ to: "/aurum-catalogo", replace: true });
  },
});
