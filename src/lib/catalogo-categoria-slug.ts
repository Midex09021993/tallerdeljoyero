function normalizarBase(value: string) {
  return value.trim().toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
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
  return value;
}
