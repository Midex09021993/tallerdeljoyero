/** Radio del volumen que reconstruye TripoSR. */
export const RADIO = 0.87;

/** Recibe puntos [x, y, z, x, y, z, …] y devuelve la densidad de cada uno. */
export type ConsultaDensidad = (puntos: Float32Array) => Promise<Float32Array>;

/**
 * Muestrea el volumen en dos pasadas: una gruesa completa y otra fina solo en
 * las celdas cercanas a la superficie. Así se gana resolución sin calcular
 * millones de puntos vacíos.
 *
 * Devuelve el logaritmo de la densidad: la densidad de TripoSR crece de forma
 * exponencial e interpolarla directamente produce escalones en la superficie.
 */
export async function muestrearVolumen(
  consultar: ConsultaDensidad,
  opciones: {
    celdas: number;
    factor: number;
    umbral: number;
    lote: number;
    alAvanzar?: (fraccion: number) => void;
  },
): Promise<{ campo: Float32Array; lado: number; nivel: number }> {
  const { celdas, factor, umbral, lote, alAvanzar } = opciones;
  const nivel = Math.log(umbral);
  const grueso = celdas + 1;
  const lado = celdas * factor + 1;

  const evaluar = async (
    destino: Float32Array,
    indices: Int32Array | null,
    n: number,
    cantidad: number,
    desde: number,
    hasta: number,
  ) => {
    const coordenada = (i: number) => (i / (n - 1)) * 2 * RADIO - RADIO;
    for (let inicio = 0; inicio < cantidad; inicio += lote) {
      const fin = Math.min(cantidad, inicio + lote);
      const puntos = new Float32Array((fin - inicio) * 3);
      for (let k = inicio; k < fin; k += 1) {
        const p = indices ? indices[k]! : k;
        const fila = (k - inicio) * 3;
        puntos[fila] = coordenada(p % n);
        puntos[fila + 1] = coordenada(Math.floor(p / n) % n);
        puntos[fila + 2] = coordenada(Math.floor(p / (n * n)));
      }
      const densidades = await consultar(puntos);
      for (let k = inicio; k < fin; k += 1) {
        const d = densidades[k - inicio]!;
        if (!Number.isFinite(d)) throw new Error("El modelo devolvió valores de densidad no válidos.");
        destino[indices ? indices[k]! : k] = Math.log(Math.max(d, 1e-4));
      }
      alAvanzar?.(desde + (hasta - desde) * (fin / cantidad));
    }
  };

  const base = new Float32Array(grueso ** 3);
  await evaluar(base, null, grueso, base.length, 0, factor > 1 ? 0.5 : 1);
  if (factor === 1) return { campo: base, lado, nivel };

  // También se consulta el centro de cada celda: una protuberancia pequeña
  // puede quedar completamente entre los ocho vértices de la rejilla gruesa.
  const centros = new Float32Array(celdas ** 3);
  const puntosCentro = new Float32Array(celdas ** 3 * 3);
  for (let z = 0; z < celdas; z += 1) {
    for (let y = 0; y < celdas; y += 1) {
      for (let x = 0; x < celdas; x += 1) {
        const i = x + y * celdas + z * celdas * celdas;
        puntosCentro[i * 3] = ((x + 0.5) / celdas) * 2 * RADIO - RADIO;
        puntosCentro[i * 3 + 1] = ((y + 0.5) / celdas) * 2 * RADIO - RADIO;
        puntosCentro[i * 3 + 2] = ((z + 0.5) / celdas) * 2 * RADIO - RADIO;
      }
    }
  }
  for (let inicio = 0; inicio < centros.length; inicio += lote) {
    const fin = Math.min(centros.length, inicio + lote);
    const densidades = await consultar(puntosCentro.subarray(inicio * 3, fin * 3));
    for (let i = inicio; i < fin; i += 1) {
      const d = densidades[i - inicio]!;
      if (!Number.isFinite(d)) throw new Error("El modelo devolvió valores de densidad no válidos.");
      centros[i] = Math.log(Math.max(d, 1e-4));
    }
    alAvanzar?.(0.5 + 0.12 * (fin / centros.length));
  }

  // Celdas que cruzan el umbral, incluidas las que solo lo detecta el centro,
  // más sus vecinas para que la interpolación fina cierre la superficie.
  const activa = new Uint8Array(celdas ** 3);
  for (let z = 0; z < celdas; z += 1) {
    for (let y = 0; y < celdas; y += 1) {
      for (let x = 0; x < celdas; x += 1) {
        let dentro = 0;
        for (let k = 0; k < 8; k += 1) {
          const i = x + (k & 1) + (y + ((k >> 1) & 1)) * grueso + (z + (k >> 2)) * grueso * grueso;
          if (base[i]! >= nivel) dentro += 1;
        }
        const centroDentro = centros[x + y * celdas + z * celdas * celdas]! >= nivel;
        if ((dentro === 0 || dentro === 8) && centroDentro === (dentro === 8)) continue;
        for (let vz = Math.max(0, z - 1); vz <= Math.min(celdas - 1, z + 1); vz += 1)
          for (let vy = Math.max(0, y - 1); vy <= Math.min(celdas - 1, y + 1); vy += 1)
            for (let vx = Math.max(0, x - 1); vx <= Math.min(celdas - 1, x + 1); vx += 1)
              activa[vx + vy * celdas + vz * celdas * celdas] = 1;
      }
    }
  }

  // Fuera de la franja basta con el valor grueso: no cambia de lado.
  const campo = new Float32Array(lado ** 3);
  for (let z = 0; z < lado; z += 1) {
    const gz = Math.floor(z / factor);
    for (let y = 0; y < lado; y += 1) {
      const gy = Math.floor(y / factor);
      for (let x = 0; x < lado; x += 1) {
        campo[x + y * lado + z * lado * lado] =
          base[Math.floor(x / factor) + gy * grueso + gz * grueso * grueso]!;
      }
    }
  }

  const pendiente = new Uint8Array(lado ** 3);
  let cantidad = 0;
  for (let c = 0; c < activa.length; c += 1) {
    if (!activa[c]) continue;
    const cx = c % celdas, cy = Math.floor(c / celdas) % celdas, cz = Math.floor(c / (celdas * celdas));
    for (let dz = 0; dz <= factor; dz += 1)
      for (let dy = 0; dy <= factor; dy += 1)
        for (let dx = 0; dx <= factor; dx += 1) {
          const i = cx * factor + dx + (cy * factor + dy) * lado + (cz * factor + dz) * lado * lado;
          if (!pendiente[i]) { pendiente[i] = 1; cantidad += 1; }
        }
  }
  const indices = new Int32Array(cantidad);
  for (let i = 0, k = 0; i < pendiente.length; i += 1) if (pendiente[i]) indices[k++] = i;
  await evaluar(campo, indices, lado, cantidad, 0.62, 1);
  return { campo, lado, nivel };
}
