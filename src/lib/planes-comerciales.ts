/**
 * Catálogo inicial de planes comerciales.
 *
 * Importante: es una matriz de definición y presentación, NO un sistema de permisos.
 * Las capacidades de sede, roles y cuentas siguen siendo la fuente operativa actual.
 * No aplicar límites ni bloquear módulos hasta validar cada regla y su enforcement.
 */

export type PlanComercialId = "emprendedor" | "taller" | "profesional" | "empresarial";

export type PlanComercial = {
  id: PlanComercialId;
  nombre: string;
  precioEtiqueta: string;
  estadoComercial: "gratis" | "pago" | "pendiente";
  enfoque: string;
  capacidadesRelacionadas: readonly string[];
  limitesActivos: false;
};

export const PLANES_COMERCIALES: readonly PlanComercial[] = [
  {
    id: "emprendedor",
    nombre: "Emprendedor",
    precioEtiqueta: "Gratis",
    estadoComercial: "gratis",
    enfoque: "Inicio de actividad con herramientas públicas y gestión comercial básica.",
    capacidadesRelacionadas: ["Clientes", "Cotizaciones", "Pedidos"],
    limitesActivos: false,
  },
  {
    id: "taller",
    nombre: "Taller",
    precioEtiqueta: "US$ 9 al mes",
    estadoComercial: "pago",
    enfoque: "Acceso a las herramientas de la plataforma AURUM LAB para gestionar el negocio joyero, más catálogo digital para mostrar productos, precios y colecciones.",
    capacidadesRelacionadas: ["Plataforma AURUM LAB", "Clientes", "Cotizaciones", "Pedidos", "Contratos", "Ventas", "Catálogo digital"],
    limitesActivos: false,
  },
  {
    id: "profesional",
    nombre: "Profesional",
    precioEtiqueta: "US$ 24 al mes",
    estadoComercial: "pago",
    enfoque: "Acceso a las herramientas de la plataforma AURUM LAB, más una web profesional para la joyería con dominio propio, plantillas personalizables y desarrollo web según alcance acordado.",
    capacidadesRelacionadas: ["Plataforma AURUM LAB", "Clientes", "Cotizaciones", "Pedidos", "Contratos", "Ventas", "Catálogo", "Web profesional", "Dominio propio", "Plantillas personalizables", "Desarrollo web según alcance"],
    limitesActivos: false,
  },
  {
    id: "empresarial",
    nombre: "Empresarial",
    precioEtiqueta: "US$ 49 al mes",
    estadoComercial: "pago",
    enfoque: "Capacidades ilimitadas para organizaciones, equipos y varias sedes. Los primeros 10 clientes reciben dominio gratis mientras mantengan activa su suscripción Empresarial.",
    capacidadesRelacionadas: [
      "Clientes", "Cotizaciones", "Pedidos", "Contratos", "Ventas", "Catálogo",
      "Diseño 3D", "Impresión 3D", "Casting", "Corte Láser", "Taller", "Inventario", "Compras",
      "Gestión de equipo", "Multi-sede", "Analítica",
    ],
    limitesActivos: false,
  },
] as const;

export function obtenerPlanComercial(id: unknown): PlanComercial | null {
  if (typeof id !== "string") return null;
  return PLANES_COMERCIALES.find((plan) => plan.id === id) ?? null;
}
