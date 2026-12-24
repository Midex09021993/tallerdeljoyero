const DB_NAME = "aurum-catalogo-offline";
const DB_VERSION = 1;
const STORE_NAME = "catalogos";
const VIGENCIA_MS = 24 * 60 * 60 * 1000;

export type ProductoCatalogoOffline = {
  id: string;
  codigo: string;
  nombre: string;
  slug: string;
  categoria: string;
  descripcion: string;
  imagen_principal_url: string | null;
  galeria: string[];
  video_url: string | null;
  aurum_render_url: string | null;
  precio_desde: number | null;
  moneda: string;
  publicado: boolean;
  destacado: boolean;
  orden: number;
  mostrar_precio: boolean;
};

export type CatalogoOfflineSnapshot = {
  userId: string;
  participanteId: string;
  validatedAt: number;
  products: ProductoCatalogoOffline[];
};

type StoredCatalog = CatalogoOfflineSnapshot & { key: string };

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB no está disponible en este navegador."));
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("No se pudo abrir el catálogo offline."));
  });
}

function catalogKey(userId: string, participanteId: string) {
  return `${userId}::${participanteId}`;
}

function safeUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function sanitizeProduct(value: unknown): ProductoCatalogoOffline | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  if (
    typeof row["id"] !== "string" ||
    typeof row["nombre"] !== "string" ||
    row["publicado"] !== true
  ) return null;

  const galeria = Array.isArray(row["galeria"])
    ? row["galeria"].map(safeUrl).filter((url): url is string => url !== null).slice(0, 30)
    : [];

  return {
    id: row["id"],
    codigo: typeof row["codigo"] === "string" ? row["codigo"] : "",
    nombre: row["nombre"],
    slug: typeof row["slug"] === "string" ? row["slug"] : "",
    categoria: typeof row["categoria"] === "string" ? row["categoria"] : "",
    descripcion: typeof row["descripcion"] === "string" ? row["descripcion"] : "",
    imagen_principal_url: safeUrl(row["imagen_principal_url"]),
    galeria,
    video_url: safeUrl(row["video_url"]),
    aurum_render_url: safeUrl(row["aurum_render_url"]),
    precio_desde: typeof row["precio_desde"] === "number" && Number.isFinite(row["precio_desde"]) ? row["precio_desde"] : null,
    moneda: typeof row["moneda"] === "string" ? row["moneda"] : "",
    publicado: true,
    destacado: row["destacado"] === true,
    orden: typeof row["orden"] === "number" && Number.isFinite(row["orden"]) ? row["orden"] : 0,
    mostrar_precio: row["mostrar_precio"] === true,
  };
}

export async function guardarCatalogoOffline(input: {
  userId: string;
  participanteId: string;
  products: unknown[];
  validatedAt?: number;
}): Promise<void> {
  const products = input.products
    .map(sanitizeProduct)
    .filter((product): product is ProductoCatalogoOffline => product !== null);
  const snapshot: StoredCatalog = {
    key: catalogKey(input.userId, input.participanteId),
    userId: input.userId,
    participanteId: input.participanteId,
    validatedAt: input.validatedAt ?? Date.now(),
    products,
  };

  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put(snapshot);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("No se pudo guardar el catálogo offline."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Se canceló el guardado del catálogo offline."));
    });
  } finally {
    db.close();
  }
}

export async function leerCatalogoOffline(
  userId: string,
  participanteId: string,
  now = Date.now(),
): Promise<CatalogoOfflineSnapshot | null> {
  const db = await openDatabase();
  try {
    const snapshot = await new Promise<StoredCatalog | undefined>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(catalogKey(userId, participanteId));
      request.onsuccess = () => resolve(request.result as StoredCatalog | undefined);
      request.onerror = () => reject(request.error ?? new Error("No se pudo leer el catálogo offline."));
    });

    if (!snapshot || snapshot.userId !== userId || snapshot.participanteId !== participanteId) return null;
    const age = now - snapshot.validatedAt;
    if (!Number.isFinite(snapshot.validatedAt) || age < 0 || age > VIGENCIA_MS) return null;

    return {
      userId: snapshot.userId,
      participanteId: snapshot.participanteId,
      validatedAt: snapshot.validatedAt,
      products: snapshot.products,
    };
  } finally {
    db.close();
  }
}

export async function borrarCatalogoOffline(userId: string, participanteId: string): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).delete(catalogKey(userId, participanteId));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("No se pudo borrar el catálogo offline."));
    });
  } finally {
    db.close();
  }
}


/**
 * Busca el snapshot más reciente del usuario autenticado. La ruta offline
 * sigue comprobando la identidad Auth local antes de mostrarlo.
 */
export async function leerUltimoCatalogoOffline(
  userId: string,
  now = Date.now(),
): Promise<CatalogoOfflineSnapshot | null> {
  const db = await openDatabase();
  try {
    const snapshots = await new Promise<StoredCatalog[]>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).getAll();
      request.onsuccess = () => resolve((request.result ?? []) as StoredCatalog[]);
      request.onerror = () => reject(request.error ?? new Error("No se pudo consultar el catálogo offline."));
    });
    return snapshots
      .filter((snapshot) => snapshot.userId === userId && Number.isFinite(snapshot.validatedAt))
      .filter((snapshot) => {
        const age = now - snapshot.validatedAt;
        return age >= 0 && age <= VIGENCIA_MS;
      })
      .sort((a, b) => b.validatedAt - a.validatedAt)[0] ?? null;
  } finally {
    db.close();
  }
}
