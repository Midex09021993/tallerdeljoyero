export type CatalogoPlantillaId = "elegance" | "prestige" | "minimal" | "artisan" | "signature";

export type CatalogoPlantilla = {
  id: CatalogoPlantillaId;
  nombre: string;
  descripcion: string;
  estado: "disponible" | "proximamente";
  fondo: string;
  superficie: string;
  texto: string;
  acento: string;
  concepto: string;
};

export const CATALOGO_PLANTILLAS: readonly CatalogoPlantilla[] = [
  {
    id: "elegance",
    nombre: "Elegance",
    descripcion: "Marfil, dorado suave y fotografía editorial.",
    estado: "disponible",
    fondo: "#F6F4EF",
    superficie: "#FFFFFF",
    texto: "#29251F",
    acento: "#A8874E",
    concepto: "Lujo sereno",
  },
  {
    id: "prestige",
    nombre: "Prestige",
    descripcion: "Contraste profundo y acentos metálicos.",
    estado: "proximamente",
    fondo: "#171716",
    superficie: "#242321",
    texto: "#F7F1E7",
    acento: "#C7A66A",
    concepto: "Alta joyería",
  },
  {
    id: "minimal",
    nombre: "Minimal",
    descripcion: "Blanco luminoso y protagonismo del producto.",
    estado: "proximamente",
    fondo: "#FFFFFF",
    superficie: "#F7F7F5",
    texto: "#242424",
    acento: "#9B9B91",
    concepto: "Minimalismo",
  },
  {
    id: "artisan",
    nombre: "Artisan",
    descripcion: "Tonos tierra y una narrativa artesanal.",
    estado: "proximamente",
    fondo: "#F2EDE4",
    superficie: "#E8DFD0",
    texto: "#382C22",
    acento: "#98714D",
    concepto: "Hecho a mano",
  },
  {
    id: "signature",
    nombre: "AURUM Signature",
    descripcion: "Estética editorial, crema y dorado refinado, inspirada en Missoma.",
    estado: "disponible",
    fondo: "#FAF5EF",
    superficie: "#FFFFFF",
    texto: "#29251F",
    acento: "#A8874E",
    concepto: "Lujo editorial",
  },
] as const;

export const CATALOGO_PLANTILLA_PREDETERMINADA: CatalogoPlantillaId = "elegance";

export function resolverCatalogoPlantilla(value: unknown): CatalogoPlantilla {
  if (typeof value === "string") {
    const encontrada = CATALOGO_PLANTILLAS.find((plantilla) => plantilla.id === value);
    if (encontrada) return encontrada;
  }
  return CATALOGO_PLANTILLAS[0]!;
}
