function normalizarBase(value: string) {
  return value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const ALIAS_CATEGORIAS: Record<string, string> = {
  plseras: "pulseras",
};

export function normalizarSlugCategoria(value: string) {
  const slug = normalizarBase(value);
  return ALIAS_CATEGORIAS[slug] ?? slug;
}

export function nombreCategoriaPublica(value: string) {
  const slug = normalizarBase(value);
  if (slug === "plseras") return "Pulseras";
  // Normaliza las variantes históricas de esta categoría sin alterar sus slugs ni rutas.
  if (slug.startsWith("co-raices-colombian")) return "Raíces Colombianas";
  return value;
}

/** Separa la categoría principal y la subcategoría guardadas en el campo legado. */
export function separarCategoriaProducto(value: string | null | undefined) {
  const partes = String(value ?? "").split("/").map((parte) => parte.trim()).filter(Boolean);
  return {
    principal: partes[0] ?? "",
    subcategoria: partes.slice(1).join(" / "),
  };
}
