/** Aleaciones compartidas por el visor de peso y AURUM AI 3D. Densidad en g/cm³. */
export type MetalId =
  | "oro18a"
  | "oro18b"
  | "oro18r"
  | "oro14"
  | "oro10"
  | "plata925"
  | "plata950"
  | "plata970"
  | "plataPd900"
  | "platino";

export type Metal = {
  id: MetalId;
  nombre: string;
  densidad: number;
  /** Apariencia del material en el visor. */
  color: number;
  metalness: number;
  roughness: number;
};

export const METALES: Metal[] = [
  { id: "oro18a", nombre: "Oro 18K Amarillo", densidad: 15.5, color: 0xe6c15a, metalness: 1, roughness: 0.22 },
  { id: "oro18b", nombre: "Oro 18K Blanco", densidad: 15.8, color: 0xe8e8ea, metalness: 1, roughness: 0.15 },
  { id: "oro18r", nombre: "Oro 18K Rosa", densidad: 15.3, color: 0xe0a380, metalness: 1, roughness: 0.24 },
  { id: "oro14", nombre: "Oro 14K", densidad: 13.1, color: 0xdcb865, metalness: 1, roughness: 0.26 },
  { id: "oro10", nombre: "Oro 10K", densidad: 11.6, color: 0xd4aa4d, metalness: 1, roughness: 0.28 },
  { id: "plata925", nombre: "Plata 925", densidad: 10.36, color: 0xcfd2d6, metalness: 1, roughness: 0.22 },
  { id: "plata950", nombre: "Plata 950", densidad: 10.4, color: 0xd8dade, metalness: 1, roughness: 0.2 },
  { id: "plata970", nombre: "Plata 970", densidad: 10.43, color: 0xe2e4e6, metalness: 1, roughness: 0.18 },
  { id: "plataPd900", nombre: "Plata-Paladio 900 (Ag 90 / Pd 10)", densidad: 10.6, color: 0xd9dde1, metalness: 1, roughness: 0.17 },
  { id: "platino", nombre: "Platino", densidad: 21.4, color: 0xcfd3d6, metalness: 1, roughness: 0.3 },
];
