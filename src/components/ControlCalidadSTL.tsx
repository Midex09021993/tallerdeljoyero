import { useState } from "react";
import { CircleCheck, TriangleAlert, Wrench } from "lucide-react";
import { METALES, type MetalId } from "@/lib/aurum/metales";
import { CLAVES_CALCULADORAS, leerConfigVisualizador } from "@/lib/calculadoras-config";
import { useConfigSistema } from "@/lib/taller-db";
import { pesoGramos, type InformeCalidad } from "@/lib/aurum-ai-3d/calidad";

const numero = (n: number, decimales = 1) => n.toLocaleString("es-PE", { maximumFractionDigits: decimales });

export function ControlCalidadSTL({ informe, onReparar, reparada }: { informe: InformeCalidad; onReparar: () => void; reparada: boolean }) {
  const [metalId, setMetalId] = useState<MetalId>("oro18a");
  // Mismas densidades que el visor de peso, editables desde Ajustes.
  const { data } = useConfigSistema(CLAVES_CALCULADORAS.visualizador);
  const densidad = leerConfigVisualizador(data?.valor).densidades[metalId];
  const datos: [string, string][] = [
    ["Estado", informe.cerrada ? "Cerrada" : "No cerrada"],
    ["Bordes abiertos", numero(informe.bordesAbiertos, 0)],
    ["Aristas no-manifold", numero(informe.noManifold, 0)],
    ["Triángulos degenerados", numero(informe.degenerados, 0)],
    ["Caras mal orientadas", numero(informe.carasInvertidas, 0)],
    ["Piezas", numero(informe.piezas, 0)],
    ["Ancho × alto × fondo", `${numero(informe.ancho)} × ${numero(informe.alto)} × ${numero(informe.fondo)} mm`],
    ["Triángulos", numero(informe.triangulos, 0)],
    ["Volumen", informe.cerrada ? `${numero(informe.volumenMm3)} mm³` : "Requiere malla cerrada"],
  ];
  return (
    <div className="mt-4 rounded-xl border border-white/10 bg-black/20 p-4">
      <p className={`flex items-center gap-2 text-sm font-semibold ${informe.valida ? "text-emerald-300" : "text-amber-300"}`} role="status">
        {informe.valida ? <CircleCheck className="size-4" aria-hidden="true" /> : <TriangleAlert className="size-4" aria-hidden="true" />}
        {informe.valida ? "Control de malla superado" : "La malla tiene errores. Repárala antes de descargar."}
      </p>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
        {datos.map(([nombre, valor]) => <div key={nombre}><dt className="text-xs text-white/45">{nombre}</dt><dd className="font-semibold">{valor}</dd></div>)}
      </dl>
      {informe.piezas > 1 && <p className="mt-3 flex items-start gap-2 text-sm text-amber-300"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> Hay {informe.piezas} piezas separadas: en fundición saldrían sueltas. Únelas o elimina las que sobren en tu software CAD.</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3 text-sm">
        <label htmlFor="stl-metal" className="text-white/60">Peso estimado en</label>
        <select id="stl-metal" value={metalId} onChange={(event) => setMetalId(event.target.value as MetalId)} className="h-11 rounded-lg border border-white/15 bg-[#11120f] px-2 text-white">
          {METALES.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
        </select>
        <strong>{informe.cerrada ? `${numero(pesoGramos(informe.volumenMm3, densidad), 2)} g` : "Requiere malla cerrada"}</strong>
      </div>
      <p className="mt-2 text-xs text-white/45">Peso de la pieza maciza, sin mazarota ni mermas. El control no revisa autointersecciones ni espesores mínimos.</p>
      {!informe.valida && !reparada && <button type="button" onClick={onReparar} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-amber-300 px-4 text-sm font-semibold text-[#17160f]"><Wrench className="size-4" aria-hidden="true" /> Reparar malla</button>}
      {reparada && <p className="mt-2 text-xs text-white/65">{informe.valida ? "Reparación aplicada." : "La reparación no corrigió todo. Revisa la pieza en tu software CAD."}</p>}
    </div>
  );
}
