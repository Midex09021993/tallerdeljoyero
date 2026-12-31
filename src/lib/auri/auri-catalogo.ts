export type FilaCatalogoPublicoAuri = {
  slug?: string | null;
  nombre_publico?: string | null;
  whatsapp?: string | null;
  producto_id?: string | null;
  producto_slug?: string | null;
  codigo?: string | null;
  nombre?: string | null;
  categoria?: string | null;
  descripcion_producto?: string | null;
  precio_desde?: number | string | null;
  moneda?: string | null;
  mostrar_precio?: boolean | null;
  metal_principal?: string | null;
  peso_gramos?: number | string | null;
  piedras?: string | null;
  medidas?: string | null;
  talla?: string | null;
  tecnica?: string | null;
  acabado?: string | null;
  disponibilidad?: string | null;
  tiempo_fabricacion_dias?: number | null;
  condicion_envio?: string | null;
};

function normalizarTextoCatalogo(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es").replace(/[^a-z0-9]+/g, " ").trim();
}

export function extraerSlugCatalogoAuri(pathname: string): string | null {
  const firstSegment = pathname.split("/").filter(Boolean)[0] ?? "";
  if (!firstSegment || firstSegment.startsWith("@") || [
    "auth", "inicio", "catalogo", "catalogo-publico", "aurum-catalogo", "aurum-render",
    "aurum-render-public", "herramientas-publicas", "comunidad", "directorio", "cursos-diseno-3d",
    "formacion", "guias", "transfer", "tienda",
  ].includes(firstSegment.toLowerCase())) return null;
  try {
    return decodeURIComponent(firstSegment).trim().toLowerCase().slice(0, 120) || null;
  } catch {
    return null;
  }
}

function precioCatalogo(product: FilaCatalogoPublicoAuri): string | null {
  if (product.mostrar_precio !== true || product.precio_desde == null) return null;
  const amount = Number(product.precio_desde);
  if (!Number.isFinite(amount)) return null;
  const currency = (product.moneda || "PEN").toUpperCase();
  try {
    return new Intl.NumberFormat("es-PE", { style: "currency", currency }).format(amount);
  } catch {
    return amount.toFixed(2) + " " + currency;
  }
}

export function debeConsultarCatalogoAuri(question: string): boolean {
  const q = normalizarTextoCatalogo(question);
  return /joya|joyas|producto|productos|catalogo|precio|cuanto cuesta|cuanto vale|costo|disponible|disponibilidad|stock|talla|medida|peso|metal|oro|plata|platino|piedra|acabado|whatsapp|contactar|asesor|coleccion/.test(q);
}

export function responderConsultaCatalogoAuri(rows: readonly FilaCatalogoPublicoAuri[], question: string): string | null {
  if (!rows.length) return "Este catálogo todavía no tiene productos públicos disponibles. Si deseas, puedo ayudarte a contactar directamente con la joyería.";
  const q = normalizarTextoCatalogo(question);
  const uniqueProducts = [...new Map(
    rows
      .filter((row) => row.nombre?.trim())
      .map((row) => {
        const nombre = row.nombre!.trim();
        const codigo = row.codigo?.trim();
        const nombreSinCodigo = codigo
          ? nombre.replace(new RegExp("^" + codigo.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\  const uniqueProducts = [...new Map(rows.filter((row) => row.producto_id && row.nombre).map((row) => [row.producto_id, row])).values()];") + "\\s*[-–—:]\\s*", "i"), "").trim()
          : nombre;
        const clave = row.producto_id?.trim() || normalizarTextoCatalogo(nombreSinCodigo + " " + (row.categoria || ""));
        return [clave, { ...row, nombre: nombreSinCodigo || nombre }] as const;
      })
      .filter(([clave]) => Boolean(clave)),
  ).values()];
  const asksContact = /whatsapp|contact(ar|o)|hablar con|comunicarme|asesor|vendedor/.test(q);
  const whatsapp = rows.find((row) => row.whatsapp?.trim())?.whatsapp?.trim();
  if (asksContact) {
    if (!whatsapp) return "La joyería no ha publicado un número de WhatsApp en este catálogo. Puedes utilizar los datos de contacto que aparecen en su página.";
    const digits = whatsapp.replace(/\D/g, "");
    return digits ? "Puedes contactar directamente con " + (rows[0]?.nombre_publico || "la joyería") + " por WhatsApp: https://wa.me/" + digits : "El catálogo tiene un dato de contacto, pero no puedo generar un enlace válido. Utiliza el botón de contacto de la página.";
  }

  const product = uniqueProducts.find((row) => {
    const name = normalizarTextoCatalogo(row.nombre || "");
    const code = normalizarTextoCatalogo(row.codigo || "");
    const slug = normalizarTextoCatalogo(row.producto_slug || "");
    return name.length > 1 && (q.includes(name) || (code.length > 1 && q.includes(code)) || (slug.length > 1 && q.includes(slug)));
  });
  const asksList = /que joyas|que productos|catalogo|catalogo|productos disponibles|que tienen|ver productos|mostrar productos|que venden/.test(q);
  if (!product && asksList) {
    const names = uniqueProducts.slice(0, 8).map((item) => "• " + item.nombre + (item.categoria ? " — " + item.categoria : ""));
    return names.length ? "Estas son algunas piezas publicadas en el catálogo:\n" + names.join("\n") + (uniqueProducts.length > 8 ? "\nY hay " + (uniqueProducts.length - 8) + " piezas más. Puedes explorar el catálogo para verlas todas." : "") : "No encuentro productos publicados en este catálogo por el momento.";
  }
  if (!product) return "No encuentro una pieza que coincida con esa consulta en la información pública de este catálogo. Si me indicas el nombre de la joya o su código, puedo buscarla. Para confirmar modelos, precios o disponibilidad que no estén publicados, contacta directamente con la joyería.";

  const details = ["**" + product.nombre + "**"];
  if (product.categoria) details.push("Categoría: " + product.categoria + ".");
  if (product.descripcion_producto?.trim()) details.push(product.descripcion_producto.trim());
  const price = precioCatalogo(product);
  if (price) details.push("Precio publicado: " + price + ".");
  else if (/precio|cuanto cuesta|cuanto vale|costo/.test(q)) details.push("La joyería no ha publicado un precio para esta pieza. Puedes solicitar una cotización directamente.");
  if (product.metal_principal) details.push("Metal: " + product.metal_principal + ".");
  if (product.peso_gramos != null && Number.isFinite(Number(product.peso_gramos))) details.push("Peso registrado: " + Number(product.peso_gramos) + " g.");
  if (product.piedras) details.push("Piedras: " + product.piedras + ".");
  if (product.medidas) details.push("Medidas: " + product.medidas + ".");
  if (product.talla) details.push("Talla: " + product.talla + ".");
  if (product.acabado) details.push("Acabado: " + product.acabado + ".");
  if (product.disponibilidad) details.push("Disponibilidad indicada: " + product.disponibilidad + ".");
  if (product.tiempo_fabricacion_dias != null && Number.isFinite(Number(product.tiempo_fabricacion_dias))) details.push("Tiempo de fabricación registrado: " + product.tiempo_fabricacion_dias + " días.");
  details.push("La información corresponde a los datos publicados por la joyería. Para confirmar disponibilidad y condiciones actuales, contacta con ella.");
  return details.join("\n");
}
