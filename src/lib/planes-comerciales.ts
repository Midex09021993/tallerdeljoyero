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
    enfoque: "Acceso a toda la plataforma AURUM LAB para comenzar a organizar tu actividad joyera con las capacidades del plan gratuito.",
    capacidadesRelacionadas: ["Clientes", "Cotizaciones", "Pedidos"],
    limitesActivos: false,
  },
  {
    id: "taller",
    nombre: "Taller",
    precioEtiqueta: "US$ 9 al mes",
    estadoComercial: "pago",
    enfoque: "Acceso a toda la plataforma AURUM LAB para gestionar tu joyería y mostrar tus creaciones en un catálogo digital.",
    capacidadesRelacionadas: ["Plataforma AURUM LAB", "Gestión de clientes", "Cotizaciones", "Pedidos", "Contratos", "Ventas", "Catálogo digital"],
    limitesActivos: false,
  },
  {
    id: "profesional",
    nombre: "Profesional",
    precioEtiqueta: "US$ 24 al mes",
    estadoComercial: "pago",
    enfoque: "Acceso a toda la plataforma AURUM LAB, más una web profesional para tu joyería con dominio propio, portada y secciones informativas personalizables.",
    capacidadesRelacionadas: ["Plataforma AURUM LAB", "Gestión de clientes", "Cotizaciones", "Pedidos", "Contratos", "Ventas", "Catálogo digital integrado", "Web profesional", "Dominio propio", "Portada personalizada", "Historia y secciones informativas", "Plantillas personalizables", "Configuración SEO"],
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
