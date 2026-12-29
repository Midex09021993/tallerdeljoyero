import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, CircleDollarSign, Download, FileUp, Printer, RotateCcw, Ruler, Waves } from "lucide-react";
import { toast } from "sonner";
import { VisorPesoJoyeria } from "@/components/VisorPesoJoyeria";
import { repararMalla, revisarMalla } from "@/lib/aurum-ai-3d/calidad";

import { inspeccionarSTL, type InformeInspeccionSTL } from "@/lib/impresion3d/inspeccion-stl";
import { unirEnSolidoContinuo } from "@/lib/impresion3d/unir-solido-continuo";

const formato = (valor: number, decimales = 2) =>
  new Intl.NumberFormat("es-PE", { maximumFractionDigits: decimales }).format(valor);

export function AsistenteImpresion3D() {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [inspeccion, setInspeccion] = useState<InformeInspeccionSTL | null>(null);
  const [procesando, setProcesando] = useState(false);
  const [reparando, setReparando] = useState(false);
  const [archivoReparado, setArchivoReparado] = useState(false);
  const [uniendoSolido, setUniendoSolido] = useState(false);
  const [radioPuenteMm, setRadioPuenteMm] = useState("0.35");
  const [precioMl, setPrecioMl] = useState("1.80");
  const [desperdicio, setDesperdicio] = useState("15");
  const [cantidad, setCantidad] = useState("1");
  const [horasMaquina, setHorasMaquina] = useState("3");
  const [costeHora, setCosteHora] = useState("2.50");
  const [unidad, setUnidad] = useState<"mm" | "cm" | "in">("mm");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const url = params.get("archivoUrl");
    if (!url) return;
    let cancelado = false;
    const nombre = params.get("archivoNombre") || "modelo.stl";
    (async () => {
      try {
        const respuesta = await fetch(url);
        if (!respuesta.ok) throw new Error("No se pudo descargar el modelo desde Mi Nube.");
        const blob = await respuesta.blob();
        if (!cancelado) setArchivo(new File([blob], nombre, { type: "model/stl" }));
      } catch (error) {
        if (!cancelado) toast.error(error instanceof Error ? error.message : "No se pudo abrir el modelo de Mi Nube.");
      }
    })();
    return () => { cancelado = true; };
  }, []);

  useEffect(() => {
    let cancelado = false;
    if (!archivo) {
      setInspeccion(null);
      return;
    }
    setProcesando(true);
    (async () => {
      try {
        if (!archivo.name.toLowerCase().endsWith(".stl")) {
          throw new Error("La inspección geométrica inicial admite STL. Puedes seguir usando otros formatos en el visualizador general.");
        }
        const [{ STLLoader }] = await Promise.all([
          import("three/examples/jsm/loaders/STLLoader.js"),
        ]);
        const geometria = new STLLoader().parse(await archivo.arrayBuffer());
        try {
          const resultado = inspeccionarSTL(geometria);
          if (!cancelado) setInspeccion(resultado);
        } finally {
          geometria.dispose();
        }
      } catch (error) {
        if (!cancelado) {
          setInspeccion(null);
          toast.error(error instanceof Error ? error.message : "No se pudo inspeccionar el STL.");
        }
      } finally {
        if (!cancelado) setProcesando(false);
      }
    })();
    return () => { cancelado = true; };
  }, [archivo]);

  const calculo = useMemo(() => {
    if (!inspeccion) return null;
    const factorUnidad = unidad === "mm" ? 1 : unidad === "cm" ? 10 : 25.4;
    const volumenMl = (inspeccion.volumenMm3 * factorUnidad ** 3) / 1000;
    const precio = Math.max(0, Number(precioMl) || 0);
    const factorDesperdicio = Math.max(0, Number(desperdicio) || 0) / 100;
    const piezas = Math.max(1, Math.floor(Number(cantidad) || 1));
    const horas = Math.max(0, Number(horasMaquina) || 0);
    const maquina = Math.max(0, Number(costeHora) || 0);
    const resinaMl = volumenMl * piezas * (1 + factorDesperdicio);
    const costeResina = resinaMl * precio;
    const costeMaquina = horas * maquina;
    return {
      volumenMl,
      resinaMl,
      costeResina,
      costeMaquina,
      total: costeResina + costeMaquina,
      porPieza: (costeResina + costeMaquina) / piezas,
      piezas,
      dimensiones: inspeccion.dimensionesMm,
    };
  }, [inspeccion, unidad, precioMl, desperdicio, cantidad, horasMaquina, costeHora]);

  const repararArchivo = async () => {
    if (!archivo || reparando) return;
    setReparando(true);
    try {
      const [{ STLLoader }, { STLExporter }, THREE] = await Promise.all([
        import("three/examples/jsm/loaders/STLLoader.js"),
        import("three/examples/jsm/exporters/STLExporter.js"),
        import("three"),
      ]);
      const original = new STLLoader().parse(await archivo.arrayBuffer());
      let reparada: import("three").BufferGeometry | null = null;
      try {
        reparada = repararMalla(original);
        const informe = revisarMalla(reparada);
        if (!informe.valida) throw new Error("La reparación automática no pudo corregir todos los problemas. Se conserva el STL original.");
        // STLExporter recibe un Object3D (con traverse), no BufferGeometry directamente.
        const objetoExportable = new THREE.Mesh(reparada, new THREE.MeshBasicMaterial());
        let datos: DataView<ArrayBuffer>;
        try {
          datos = new STLExporter().parse(objetoExportable, { binary: true }) as DataView<ArrayBuffer>;
        } finally {
          objetoExportable.material.dispose();
        }
        const buffer = new ArrayBuffer(datos.byteLength);
        new Uint8Array(buffer).set(new Uint8Array(datos.buffer, datos.byteOffset, datos.byteLength));
        const blob = new Blob([buffer], { type: "model/stl" });
        const nombre = archivo.name.replace(/\\.stl$/i, "") + "-reparado.stl";
        setArchivo(new File([blob], nombre, { type: "model/stl" }));
        setArchivoReparado(true);
        toast.success("Modelo reparado. Se ha creado un STL nuevo; el original no se modifica.");
      } finally {
        original.dispose();
        reparada?.dispose();
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo reparar el STL.");
    } finally {
      setReparando(false);
    }
  };
  const unirComponentes = async () => {
    if (!archivo || uniendoSolido) return;
    setUniendoSolido(true);
    try {
      const [{ STLLoader }, { STLExporter }, THREE] = await Promise.all([
        import("three/examples/jsm/loaders/STLLoader.js"),
        import("three/examples/jsm/exporters/STLExporter.js"),
        import("three"),
      ]);
      const original = new STLLoader().parse(await archivo.arrayBuffer());
      let resultado: import("three").BufferGeometry | null = null;
      try {
        resultado = unirEnSolidoContinuo(original, { radioPuenteMm: Number(radioPuenteMm) });
        const mesh = new THREE.Mesh(resultado, new THREE.MeshBasicMaterial());
        let datos: DataView<ArrayBuffer>;
        try {
          datos = new STLExporter().parse(mesh, { binary: true }) as DataView<ArrayBuffer>;
        } finally {
          mesh.material.dispose();
        }
        const buffer = new ArrayBuffer(datos.byteLength);
        new Uint8Array(buffer).set(new Uint8Array(datos.buffer, datos.byteOffset, datos.byteLength));
        const blob = new Blob([buffer], { type: "model/stl" });
        const nombre = archivo.name.replace(/\\.stl$/i, "") + "-solido-continuo.stl";
        setArchivo(new File([blob], nombre, { type: "model/stl" }));
        setArchivoReparado(true);
        toast.success("Sólido continuo generado y validado. El STL original se conserva.");
      } finally {
        original.dispose();
        resultado?.dispose();
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo generar el sólido continuo.");
    } finally {
      setUniendoSolido(false);
    }
  };
  const descargarArchivo = () => {
    if (!archivo || !archivoReparado) return;
    const url = URL.createObjectURL(archivo);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = archivo.name;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const reiniciar = () => {
    setArchivo(null);
    setArchivoReparado(false);
    setInspeccion(null);
    setUnidad("mm");
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold">Taller del Joyero · Fabricación digital</p>
            <h2 className="mt-2 text-2xl font-semibold">Asistente de impresión 3D</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Inspecciona tu STL y estima el coste de resina calcinable antes de preparar la microfusión.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {archivoReparado && <button type="button" onClick={descargarArchivo} className="inline-flex items-center gap-2 rounded-lg bg-gold px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-95"><Download className="size-4" /> Descargar STL reparado</button>}
            {archivo && <button type="button" onClick={reiniciar} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:border-gold/50"><RotateCcw className="size-4" /> Nuevo modelo</button>}
          </div>
        </div>

        <label className="mt-5 flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-gold/50 bg-gold/[0.04] px-4 py-5 text-center transition hover:bg-gold/[0.08]">
          <FileUp className="size-6 text-gold" />
          <span className="mt-2 text-sm font-semibold">{archivo ? archivo.name : "Seleccionar modelo STL"}</span>
          <span className="mt-1 text-xs text-muted-foreground">La inspección inicial analiza STL en milímetros por defecto. No sube el archivo a la nube.</span>
          <input type="file" accept=".stl,model/stl,application/sla" className="sr-only" onChange={(event) => setArchivo(event.target.files?.[0] ?? null)} />
        </label>

        {procesando && <p className="mt-4 text-sm text-muted-foreground">Analizando triángulos y bordes de la malla…</p>}

        {inspeccion && calculo && (
          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-border bg-background p-4"><Ruler className="size-4 text-gold" /><p className="mt-3 text-xs text-muted-foreground">Dimensiones ({unidad})</p><p className="mt-1 font-semibold tabular-nums">{calculo.dimensiones.map((v) => formato(v)).join(" × ")}</p></div>
              <div className="rounded-xl border border-border bg-background p-4"><Waves className="size-4 text-gold" /><p className="mt-3 text-xs text-muted-foreground">Volumen geométrico</p><p className="mt-1 font-semibold tabular-nums">{formato(calculo.volumenMl, 4)} ml</p><p className="mt-1 text-xs text-muted-foreground">{formato(inspeccion.triangulos, 0)} triángulos</p></div>
              <div className={inspeccion.bordesAbiertos > 0 || inspeccion.aristasNoManifold > 0 || inspeccion.triangulosDegenerados > 0 ? "rounded-xl border border-red-300 bg-red-50 p-4 text-red-950 dark:border-red-800 dark:bg-red-950/30 dark:text-red-100" : inspeccion.carasConOrientacionInconsistente > 0 ? "rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100" : "rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-100"}>{inspeccion.bordesAbiertos > 0 || inspeccion.aristasNoManifold > 0 || inspeccion.triangulosDegenerados > 0 ? <AlertTriangle className="size-5 text-red-600 dark:text-red-400" /> : inspeccion.carasConOrientacionInconsistente > 0 ? <AlertTriangle className="size-5 text-amber-600 dark:text-amber-400" /> : <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400" />}<p className="mt-3 text-xs font-medium opacity-75">Estado de la malla</p><p className="mt-1 font-semibold">{inspeccion.bordesAbiertos > 0 ? `${formato(inspeccion.bordesAbiertos, 0)} bordes abiertos` : inspeccion.aristasNoManifold > 0 ? "Conexiones no válidas" : inspeccion.triangulosDegenerados > 0 ? "Caras degeneradas" : inspeccion.carasConOrientacionInconsistente > 0 ? "Revisar orientación" : "Sin errores detectados"}</p></div>
            </div>
            {(inspeccion.aristasNoManifold > 0 || inspeccion.triangulosDegenerados > 0 || inspeccion.carasConOrientacionInconsistente > 0 || inspeccion.piezasDesconectadas > 1) && <div className="flex flex-wrap gap-2 text-xs">{inspeccion.aristasNoManifold > 0 && <span className="rounded-full bg-red-100 px-3 py-1 text-red-800 dark:bg-red-950 dark:text-red-200">{formato(inspeccion.aristasNoManifold, 0)} aristas no-manifold</span>}{inspeccion.triangulosDegenerados > 0 && <span className="rounded-full bg-red-100 px-3 py-1 text-red-800 dark:bg-red-950 dark:text-red-200">{formato(inspeccion.triangulosDegenerados, 0)} caras degeneradas</span>}{inspeccion.carasConOrientacionInconsistente > 0 && <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-800 dark:bg-amber-950 dark:text-amber-200">{formato(inspeccion.carasConOrientacionInconsistente, 0)} conflictos de orientación</span>}{inspeccion.piezasDesconectadas > 1 && <span className="rounded-full bg-muted px-3 py-1 text-foreground">{formato(inspeccion.piezasDesconectadas, 0)} piezas desconectadas</span>}</div>}
            {(inspeccion.bordesAbiertos > 0 || inspeccion.aristasNoManifold > 0 || inspeccion.triangulosDegenerados > 0 || inspeccion.carasConOrientacionInconsistente > 0) && <div className="flex flex-wrap items-center gap-3"><button type="button" onClick={repararArchivo} disabled={reparando || procesando} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-95 disabled:cursor-wait disabled:opacity-60"><Waves className="size-4" />{reparando ? "Reparando modelo…" : "Reparar modelo"}</button><span className="text-xs text-muted-foreground">Se generará un STL reparado sin sobrescribir el original.</span></div>}
            {inspeccion.piezasDesconectadas > 1 && (
              <div className="space-y-3 rounded-xl border border-gold/30 bg-gold/[0.04] p-4">
                <div><p className="font-semibold">Unir componentes en un sólido continuo</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Añade puentes de material entre componentes y realiza una unión booleana. Solo se genera el STL si supera la validación topológica.</p></div>
                <label className="block max-w-xs space-y-1.5 text-sm"><span className="font-medium">Radio de los puentes (mm)</span><input type="number" min="0.05" max="5" step="0.05" value={radioPuenteMm} onChange={(event) => setRadioPuenteMm(event.target.value)} className="h-10 w-full rounded-lg border border-border bg-background px-3" /></label>
                <button type="button" onClick={unirComponentes} disabled={uniendoSolido || procesando || !Number.isFinite(Number(radioPuenteMm)) || Number(radioPuenteMm) <= 0 || Number(radioPuenteMm) > 5} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-95 disabled:cursor-wait disabled:opacity-60"><Waves className="size-4" />{uniendoSolido ? "Generando sólido…" : "Convertir en sólido continuo"}</button>
                <p className="text-xs text-muted-foreground">El proceso puede modificar ligeramente la geometría en las zonas de unión. Si no se obtiene una malla cerrada de un solo componente, se cancela y se conserva el archivo original.</p>
              </div>
            )}
            <p className="rounded-lg border border-border bg-muted/30 p-3 text-xs leading-5 text-muted-foreground">Diagnóstico geométrico preliminar. No sustituye la comprobación de espesores, autointersecciones ni parámetros del laminador.</p>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl border border-gold/25 bg-gold/10 text-gold"><CircleDollarSign className="size-5" /></span><div><h3 className="text-lg font-semibold">Estimador de coste</h3><p className="text-sm text-muted-foreground">Ajusta los valores a tu proveedor y a tu impresora.</p></div></div>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="space-y-1.5 text-sm"><span className="font-medium">Precio de resina por ml (S/)</span><input type="number" min="0" step="0.01" value={precioMl} onChange={(e) => setPrecioMl(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-background px-3" /></label>
          <label className="space-y-1.5 text-sm"><span className="font-medium">Desperdicio estimado (%)</span><input type="number" min="0" max="300" step="1" value={desperdicio} onChange={(e) => setDesperdicio(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-background px-3" /></label>
          <label className="space-y-1.5 text-sm"><span className="font-medium">Cantidad de piezas</span><input type="number" min="1" step="1" value={cantidad} onChange={(e) => setCantidad(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-background px-3" /></label>
          <label className="space-y-1.5 text-sm"><span className="font-medium">Tiempo estimado de máquina (h)</span><input type="number" min="0" step="0.25" value={horasMaquina} onChange={(e) => setHorasMaquina(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-background px-3" /></label>
          <label className="space-y-1.5 text-sm"><span className="font-medium">Coste por hora de máquina (S/)</span><input type="number" min="0" step="0.1" value={costeHora} onChange={(e) => setCosteHora(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-background px-3" /></label>
          <label className="space-y-1.5 text-sm"><span className="font-medium">Unidades del STL</span><select value={unidad} onChange={(e) => setUnidad(e.target.value as "mm" | "cm" | "in")} className="h-10 w-full rounded-lg border border-border bg-background px-3"><option value="mm">Milímetros (mm)</option><option value="cm">Centímetros (cm)</option><option value="in">Pulgadas (in)</option></select></label>
        </div>
        {calculo ? <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl bg-muted/40 p-4"><p className="text-xs text-muted-foreground">Resina estimada</p><p className="mt-1 text-xl font-semibold">{formato(calculo.resinaMl, 2)} ml</p></div>
          <div className="rounded-xl bg-muted/40 p-4"><p className="text-xs text-muted-foreground">Coste de resina</p><p className="mt-1 text-xl font-semibold">S/ {formato(calculo.costeResina)}</p></div>
          <div className="rounded-xl bg-muted/40 p-4"><p className="text-xs text-muted-foreground">Coste de máquina</p><p className="mt-1 text-xl font-semibold">S/ {formato(calculo.costeMaquina)}</p></div>
          <div className="rounded-xl border border-gold/40 bg-gold/[0.07] p-4"><p className="text-xs text-muted-foreground">Total estimado</p><p className="mt-1 text-xl font-semibold">S/ {formato(calculo.total)}</p><p className="mt-1 text-xs text-muted-foreground">S/ {formato(calculo.porPieza)} por pieza</p></div>
        </div> : <p className="mt-5 rounded-lg bg-muted/30 p-3 text-sm text-muted-foreground">Carga un STL para calcular el volumen y estimar el coste.</p>}
        <p className="mt-4 text-xs leading-5 text-muted-foreground">El coste es una estimación preliminar: no incluye automáticamente soportes reales, lavado, curado, fallos de impresión, mano de obra ni parámetros del laminador. El volumen se calcula sobre la malla STL; el selector de unidades debe coincidir con las unidades reales del archivo.</p>
      </section>

      {archivo && (
        <section className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
          <div className="mb-4 flex items-center gap-3"><Printer className="size-5 text-gold" /><div><h3 className="font-semibold">Visualizador compartido</h3><p className="text-sm text-muted-foreground">La vista previa utiliza el mismo visor 3D de Taller del Joyero.</p></div></div>
          <VisorPesoJoyeria compacto archivoInicial={archivo} />
        </section>
      )}
    </div>
  );
}
