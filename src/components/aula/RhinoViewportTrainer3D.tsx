import FadilabViewport3D, { type FadilabViewport3DProps } from "./FadilabViewport3D";

/**
 * Compatibilidad para el laboratorio de navegación de Sesión 01.
 * El motor gráfico y de interacción vive en FadilabViewport3D.
 */
export type RhinoViewportTrainer3DProps = FadilabViewport3DProps;
export default function RhinoViewportTrainer3D(props: RhinoViewportTrainer3DProps) {
  return <FadilabViewport3D {...props} />;
}
