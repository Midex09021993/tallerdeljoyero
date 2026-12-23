import { useEffect, useMemo, useRef, useState } from "react";
import { Download, FileUp, Plus, Save, Trash2, Printer, Settings2, Layers3, Check, Info } from "lucide-react";

type ParameterSet = {
  layerHeight: number;
  bottomLayers: number;
  transitionLayers: number;
  bottomExposure: number;
  normalExposure: number;
  bottomWaitAfterRetract: number;
  bottomWaitBeforeLift: number;
  bottomWaitAfterLift: number;
  waitBeforeCure: number;
  waitAfterCure: number;
  waitAfterLift: number;
  bottomLiftDistance1: number;
  bottomLiftDistance2: number;
  bottomRetractDistance1: number;
  bottomRetractDistance2: number;
  liftDistance1: number;
  liftDistance2: number;
  retractDistance1: number;
  retractDistance2: number;
  bottomLiftSpeed1: number;
  bottomLiftSpeed2: number;
  bottomRetractSpeed1: number;
  bottomRetractSpeed2: number;
  liftSpeed1: number;
  liftSpeed2: number;
  retractSpeed1: number;
  retractSpeed2: number;
  parameterMode: string;
  antiAliasLevel: number;
  grayscaleLevel: number;
  imageBlurLevel: number;
  supportAntiAliasing: string;
  toleranceCompensation: number;
  bottomLightPwm: number;
  lightPwm: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  pixelTolerance: number;
};

type SavedProfile = {
  id: string;
  name: string;
  printer: string;
  resin: string;
  resinType: string;
  resinDensity: number;
  resinCost: number;
  resinCurrency: string;
  resinUnit: string;
  notes: string;
  parameters: ParameterSet;
  updatedAt: string;
};

const PRINTER_CATALOG = [
  { id: "ELEGOO MARS 4 DLP", brand: "ELEGOO", model: "MARS 4 DLP" },
  { id: "AnyCubic Photon D2", brand: "AnyCubic", model: "Photon D2" },
  { id: "AnyCubic Photon Ultra", brand: "AnyCubic", model: "Photon Ultra" },
  { id: "ELEGOO MARS 4 ULTRA 16K", brand: "ELEGOO", model: "MARS 4 ULTRA 16K" },
] as const;

const STORAGE_KEY = "aurum:params:profiles:v1";
const DEFAULT_PARAMETERS: ParameterSet = {
  layerHeight: 0.03, bottomLayers: 5, transitionLayers: 10,
  bottomExposure: 20, normalExposure: 4.5,
  bottomWaitAfterRetract: 0, bottomWaitBeforeLift: 0, bottomWaitAfterLift: 0,
  waitBeforeCure: 0, waitAfterCure: 0, waitAfterLift: 0,
  bottomLiftDistance1: 5, bottomLiftDistance2: 0,
  bottomRetractDistance1: 4.97, bottomRetractDistance2: 0,
  liftDistance1: 5, liftDistance2: 0, retractDistance1: 4.97, retractDistance2: 0,
  bottomLiftSpeed1: 60, bottomLiftSpeed2: 60,
  bottomRetractSpeed1: 60, bottomRetractSpeed2: 60,
  liftSpeed1: 60, liftSpeed2: 60, retractSpeed1: 60, retractSpeed2: 60,
  parameterMode: "static",
  antiAliasLevel: 8, grayscaleLevel: 0, imageBlurLevel: 0,
  supportAntiAliasing: "disabled", toleranceCompensation: 0,
  bottomLightPwm: 255, lightPwm: 255,
  scaleX: 1, scaleY: 1, scaleZ: 1, pixelTolerance: 0,
};

const sections: { title: string; fields: { key: keyof ParameterSet; label: string; unit: string; step?: string }[] }[] = [
  { title: "Capas inferiores", fields: [
    { key: "bottomExposure", label: "Tiempo de exposición de capas inferiores", unit: "s", step: "0.1" },
    { key: "bottomWaitAfterRetract", label: "Espera después del retorno inferior", unit: "s", step: "0.1" },
    { key: "bottomWaitBeforeLift", label: "Espera antes de la elevación inferior", unit: "s", step: "0.1" },
    { key: "bottomWaitAfterLift", label: "Espera después de la elevación inferior", unit: "s", step: "0.1" },
  ] },
  { title: "Capas normales", fields: [
    { key: "normalExposure", label: "Tiempo de exposición", unit: "s", step: "0.1" },
    { key: "waitBeforeCure", label: "Esperar antes de curar", unit: "s", step: "0.1" },
    { key: "waitAfterCure", label: "Esperar después de curar", unit: "s", step: "0.1" },
    { key: "waitAfterLift", label: "Esperar después de elevar", unit: "s", step: "0.1" },
  ] },
];

const PARAMETER_HELP: Record<string, string> = {
layerHeight:"Espesor vertical de cada capa. Capas más finas suelen reproducir mejor detalles, pero aumentan el número de capas y el tiempo. Comprueba el rango admitido por tu impresora.",
bottomLayers:"Cantidad de capas iniciales que usan la exposición inferior para adherirse a la plataforma. Ajusta según resina, plataforma y fabricante.",
transitionLayers:"Capas que realizan la transición gradual entre la exposición inferior y la exposición normal.",
bottomExposure:"Tiempo de iluminación de cada capa inicial. Una exposición inadecuada puede afectar la adhesión y las dimensiones.",
normalExposure:"Tiempo de curado de las capas normales. Debe calibrarse para impresora, resina, altura de capa y temperatura concretas.",
bottomWaitAfterRetract:"Pausa del ciclo de capas inferiores después del retorno de la plataforma.",
bottomWaitBeforeLift:"Pausa antes de elevar la plataforma durante las capas inferiores.",
bottomWaitAfterLift:"Pausa después de elevar la plataforma durante las capas inferiores.",
waitBeforeCure:"Pausa antes del curado de una capa normal. Permite que la resina se asiente según el ciclo configurado.",
waitAfterCure:"Pausa después del curado y antes del movimiento siguiente.",
waitAfterLift:"Pausa después de elevar la plataforma en las capas normales.",
bottomLiftDistance1:"Primer tramo de elevación de capas inferiores (D1). Se combina con D2 cuando se usa movimiento en dos etapas.",
bottomLiftDistance2:"Segundo tramo de elevación de capas inferiores (D2). Un valor cero indica que no se añade ese tramo.",
bottomRetractDistance1:"Primer tramo de retorno de las capas inferiores (D1).",
bottomRetractDistance2:"Segundo tramo de retorno de las capas inferiores (D2), si se configura movimiento en dos etapas.",
liftDistance1:"Primer tramo de elevación de capas normales (D1), usado para separar la pieza de la película.",
liftDistance2:"Segundo tramo de elevación de capas normales (D2), si se usa movimiento en dos etapas.",
retractDistance1:"Primer tramo de retorno de las capas normales (D1).",
retractDistance2:"Segundo tramo de retorno de las capas normales (D2), si se usa movimiento en dos etapas.",
bottomLiftSpeed1:"Velocidad del primer tramo de elevación de capas inferiores (S1).",
bottomLiftSpeed2:"Velocidad del segundo tramo de elevación de capas inferiores (S2).",
bottomRetractSpeed1:"Velocidad del primer tramo de retorno de capas inferiores (S1).",
bottomRetractSpeed2:"Velocidad del segundo tramo de retorno de capas inferiores (S2).",
liftSpeed1:"Velocidad del primer tramo de elevación de capas normales (S1).",
liftSpeed2:"Velocidad del segundo tramo de elevación de capas normales (S2).",
retractSpeed1:"Velocidad del primer tramo de retorno de capas normales (S1).",
retractSpeed2:"Velocidad del segundo tramo de retorno de capas normales (S2).",
antiAliasLevel:"Suavizado de bordes de la imagen de capa para reducir el aspecto escalonado. VoxelDance incluye anti-aliasing entre sus opciones de calidad de superficie.",
grayscaleLevel:"Nivel de gris aplicado al procesamiento de la imagen de capa. VoxelDance lo ofrece junto con anti-aliasing y desenfoque.",
imageBlurLevel:"Desenfoque aplicado a la imagen de capa. VoxelDance lo agrupa con anti-aliasing y gris. Comprueba el resultado con una prueba.",
supportAntiAliasing:"Activa o desactiva el anti-aliasing específico de las estructuras de soporte, independiente del suavizado del modelo.",
toleranceCompensation:"Compensación dimensional para corregir diferencias entre medidas diseñadas e impresas. Requiere una pieza de prueba; no existe un valor universal.",
bottomLightPwm:"Valor PWM relacionado con la iluminación de las capas inferiores. Su interpretación depende del controlador y hardware.",
lightPwm:"Valor PWM relacionado con la iluminación de las capas normales. No lo cambies sin conocer las especificaciones del equipo.",
scaleX:"Factor de escala del eje X. 1.0000 conserva el tamaño nominal; otros valores modifican la dimensión en ese eje.",
scaleY:"Factor de escala del eje Y. 1.0000 conserva el tamaño nominal; otros valores modifican la dimensión en ese eje.",
scaleZ:"Factor de escala del eje Z. 1.0000 conserva la altura nominal; otros valores modifican la dimensión vertical.",
pixelTolerance:"Tolerancia de reducción de punto de la imagen de capa. VoxelDance incluye este ajuste avanzado; su equivalencia exacta depende de su implementación.",
resinType:"Clasificación del material. Selecciona el tipo indicado por el fabricante; el tipo por sí solo no determina los tiempos de exposición.",
resinDensity:"Densidad de la resina en g/ml. Se usa para estimaciones de volumen y coste; toma el dato de la ficha técnica.",
resinCost:"Precio del material por la unidad elegida. Permite estimar el coste de resina consumida.",
notes:"Anota fabricante, referencia, lote, temperatura de trabajo y resultados de tus pruebas de calibración."
};

function ParameterHint({ label, description }: { label: string; description: string }) {
return <span className="group relative inline-flex w-fit max-w-full items-center gap-1.5"><span>{label}</span><span tabIndex={0} aria-label={`Ayuda: ${label}`} className="relative inline-flex size-4 shrink-0 cursor-help items-center justify-center rounded-full text-[#d6a36a] outline-none transition hover:bg-[#d6a36a]/15 focus-visible:ring-2 focus-visible:ring-[#d6a36a]"><Info className="size-3.5" /><span role="tooltip" className="pointer-events-none invisible absolute left-0 top-full z-[60] mt-1.5 w-[min(230px,65vw)] rounded-md border border-[#666] bg-[#202020] px-2.5 py-2 text-left text-[11px] font-normal leading-snug text-white opacity-0 shadow-xl transition duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">{description}</span></span></span>;
}

function readProfiles(): SavedProfile[] {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    if (!value) return [];
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed as SavedProfile[] : [];
  } catch {
    return [];
  }
}

function downloadJson(profile: SavedProfile) {
  const blob = new Blob([JSON.stringify(profile, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `aurum-parametros-${profile.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function AurumParamsManager() {
  const [profiles, setProfiles] = useState<SavedProfile[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [profileName, setProfileName] = useState("Mi configuración");
  const [isNewResin, setIsNewResin] = useState(false);
  const [printer, setPrinter] = useState<string>(PRINTER_CATALOG[0].id);
  const [resin, setResin] = useState("Resina estándar");
  const [resinType, setResinType] = useState("normal");
  const [resinDensity, setResinDensity] = useState(1.3);
  const [resinCost, setResinCost] = useState(0);
  const [resinCurrency, setResinCurrency] = useState("USD");
  const [resinUnit, setResinUnit] = useState("L");
  const [notes, setNotes] = useState("");
  const [parameters, setParameters] = useState<ParameterSet>(DEFAULT_PARAMETERS);
  const [tab, setTab] = useState<"price" | "print" | "advanced">("price");
  const [notice, setNotice] = useState("");
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const stored = readProfiles();
    setProfiles(stored);
    if (stored[0]) {
      setSelectedId(stored[0].id);
      setProfileName(stored[0].name);
      setPrinter(stored[0].printer);
      setResin(stored[0].resin);
      setParameters({ ...DEFAULT_PARAMETERS, ...stored[0].parameters });
    }
  }, []);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), 2800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const printerProfiles = useMemo(() => profiles.filter((profile) => profile.printer === printer), [profiles, printer]);
  const activeProfile = useMemo(() => profiles.find((profile) => profile.id === selectedId), [profiles, selectedId]);

  const selectPrinter = (nextPrinter: string) => {
    setPrinter(nextPrinter);
    const firstProfile = profiles.find((profile) => profile.printer === nextPrinter);
    if (firstProfile) {
      loadProfile(firstProfile);
      return;
    }
    setSelectedId("");
    setProfileName("Nueva configuración");
    setResin("Resina estándar");
    setResinType("normal");
    setResinDensity(1.3);
    setResinCost(0);
    setResinCurrency("USD");
    setResinUnit("L");
    setNotes("");
    setParameters(DEFAULT_PARAMETERS);
    setNotice("Impresora seleccionada. Crea su primer perfil.");
  };

  const updateNumber = (key: keyof ParameterSet, value: string) => {
    setParameters((current) => ({ ...current, [key]: value === "" ? 0 : Number(value) }));
  };

  const loadProfile = (profile: SavedProfile) => {
    setIsNewResin(false);
    setSelectedId(profile.id);
    setProfileName(profile.name);
    setPrinter(profile.printer);
    setResin(profile.resin);
    setResinType(profile.resinType || "normal");
    setResinDensity(profile.resinDensity ?? 1.3);
    setResinCost(profile.resinCost ?? 0);
    setResinCurrency(profile.resinCurrency || "USD");
    setResinUnit(profile.resinUnit || "L");
    setNotes(profile.notes || "");
    setParameters({ ...DEFAULT_PARAMETERS, ...profile.parameters });
    setNotice("Configuración cargada");
  };

  const persist = (next: SavedProfile[]) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setProfiles(next);
      return true;
    } catch {
      setNotice("No se pudo guardar. Revisa el espacio disponible del navegador.");
      return false;
    }
  };

  const saveProfile = () => {
    const name = profileName.trim();
    if (!name) { setNotice("Escribe un nombre para el perfil"); return; }
    if (!resin.trim()) { setNotice("Escribe el nombre de la resina"); return; }
    const now = new Date().toISOString();
    const profile: SavedProfile = {
      id: selectedId || (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now())),
      name, printer, resin, resinType, resinDensity, resinCost, resinCurrency, resinUnit, notes, parameters, updatedAt: now,
    };
    const next = selectedId
      ? profiles.map((item) => item.id === selectedId ? profile : item)
      : [...profiles, profile];
    if (persist(next)) {
      setIsNewResin(false);
      setSelectedId(profile.id);
      setNotice("Configuración guardada en este dispositivo");
    }
  };

  const newProfile = () => {
    setIsNewResin(true);
    setSelectedId("");
    setProfileName("");
    setResin("");
    setResinType("normal");
    setResinDensity(1.3);
    setResinCost(0);
    setResinCurrency("USD");
    setResinUnit("L");
    setNotes("");
    setParameters(DEFAULT_PARAMETERS);
    setNotice("Nueva resina lista. Asigna un nombre de perfil y completa sus datos.");
  };

  const deleteProfile = () => {
    if (!activeProfile) return;
    const next = profiles.filter((profile) => profile.id !== activeProfile.id);
    if (persist(next)) {
      setSelectedId("");
      setProfileName("Nueva configuración");
      setParameters(DEFAULT_PARAMETERS);
      setNotice("Configuración eliminada");
    }
  };

  const importProfile = async (file?: File) => {
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== "object" || !("parameters" in parsed)) throw new Error("Formato no válido");
      const candidate = parsed as Partial<SavedProfile>;
      if (!candidate.parameters || typeof candidate.parameters !== "object") throw new Error("Faltan los parámetros");
      const imported: SavedProfile = {
        id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now()),
        name: typeof candidate.name === "string" ? candidate.name : file.name.replace(/\.json$/i, ""),
        printer: typeof candidate.printer === "string" ? candidate.printer : "Impresora 3D",
        resin: typeof candidate.resin === "string" ? candidate.resin : "Resina estándar",
        resinType: typeof candidate.resinType === "string" ? candidate.resinType : "normal",
        resinDensity: typeof candidate.resinDensity === "number" ? candidate.resinDensity : 1.3,
        resinCost: typeof candidate.resinCost === "number" ? candidate.resinCost : 0,
        resinCurrency: typeof candidate.resinCurrency === "string" ? candidate.resinCurrency : "USD",
        resinUnit: typeof candidate.resinUnit === "string" ? candidate.resinUnit : "L",
        notes: typeof candidate.notes === "string" ? candidate.notes : "",
        parameters: { ...DEFAULT_PARAMETERS, ...candidate.parameters },
        updatedAt: new Date().toISOString(),
      };
      const next = [...profiles, imported];
      if (persist(next)) loadProfile(imported);
      setNotice("Configuración importada");
    } catch {
      setNotice("No se pudo importar: el archivo JSON no tiene un perfil válido");
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  };

  const field = (key: keyof ParameterSet, label: string, unit: string, step = "0.01") => (
    <label key={key} className="grid min-w-0 grid-cols-[1fr_116px] items-center gap-3 border-b border-[#555]/70 py-3 last:border-0">
      <ParameterHint label={label} description={PARAMETER_HELP[key] || "Parámetro de impresión. Contrasta su función y rango con el manual de tu impresora."} />
      <span className="relative">
        <input type="number" min="0" step={step} value={parameters[key] as number} onChange={(event) => updateNumber(key, event.target.value)} className="h-10 w-full rounded-sm border border-[#222] bg-[#171717] px-3 pr-9 text-right text-sm font-medium tabular-nums text-[#eee] outline-none focus:border-[#f07861] focus:ring-2 focus:ring-gold/20" />
        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#aaa]">{unit}</span>
      </span>
    </label>
  );

  const distanceFields = (title: string, first: keyof ParameterSet, second: keyof ParameterSet) => (
    <div className="space-y-2">
      <div className="grid grid-cols-[1fr_100px_100px] items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-[#aaa]">
        <span>{title}</span><span className="text-center">D1 · mm</span><span className="text-center">D2 · mm</span>
      </div>
      <div className="grid grid-cols-[1fr_100px_100px] items-center gap-2">
        <span className="text-xs text-[#aaa]">Distancia</span>
        {[first, second].map((key) => <input key={key} aria-label={String(key)} type="number" min="0" step="0.01" value={parameters[key] as number} onChange={(event) => updateNumber(key, event.target.value)} className="h-8 w-full rounded-sm border border-[#555] bg-[#171717] px-2 text-right text-xs tabular-nums outline-none focus:border-[#f07861]" />)}
      </div>
    </div>
  );

  const speedFields = (title: string, first: keyof ParameterSet, second: keyof ParameterSet) => (
    <div className="space-y-2">
      <div className="grid grid-cols-[1fr_100px_100px] items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-[#aaa]">
        <span>{title}</span><span className="text-center">S1 · mm/min</span><span className="text-center">S2 · mm/min</span>
      </div>
      <div className="grid grid-cols-[1fr_100px_100px] items-center gap-2">
        <span className="text-xs text-[#aaa]">Velocidad</span>
        {[first, second].map((key) => <input key={key} aria-label={String(key)} type="number" min="0" step="1" value={parameters[key] as number} onChange={(event) => updateNumber(key, event.target.value)} className="h-9 w-full rounded-lg border border-[#555] bg-[#171717] px-2 text-right text-xs tabular-nums outline-none focus:border-[#f07861]" />)}
      </div>
    </div>
  );

  return (
    <div className="relative left-1/2 w-[calc(100%+240px)] max-w-none -translate-x-1/2 overflow-hidden border border-[#555] bg-[#3b3b3b] text-[#e6e6e6] xl:w-[calc(100%+320px)]">
      <header className="flex flex-wrap items-start justify-between gap-3 flex h-11 items-center justify-between border-b border-[#242424] bg-[#303030] px-3">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl border border-[#f07861]/40 bg-[#454545] text-[#f07861]"><Settings2 className="size-5" /></span>
          <div><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#f07861]">AURUM LAB · Biblioteca técnica</p><h2 className="text-xl font-semibold">AURUM PARAMS</h2><p className="text-xs text-[#aaa]">Perfiles de impresión 3D · resina</p></div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={newProfile} className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#555] bg-[#171717] px-3 text-xs font-semibold hover:border-[#f07861]/60"><Plus className="size-4" /> Nuevo</button>
          <button type="button" onClick={() => importRef.current?.click()} className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#555] bg-[#171717] px-3 text-xs font-semibold hover:border-[#f07861]/60"><FileUp className="size-4" /> Importar</button>
          <input ref={importRef} type="file" accept="application/json,.json" className="hidden" onChange={(event) => void importProfile(event.target.files?.[0])} />
        </div>
      </header>

      <div className="grid gap-0 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="overflow-hidden border-r border-[#222] bg-[#303030]">
          <div className="border-b border-[#555] p-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#aaa]">Impresoras disponibles</p>
            <p className="mt-1 text-xs text-[#aaa]">{PRINTER_CATALOG.length} equipos en el catálogo</p>
          </div>
          <div className="max-h-[520px] space-y-1 overflow-y-auto p-2">
            {PRINTER_CATALOG.map((item) => {
              const count = profiles.filter((profile) => profile.printer === item.id).length;
              const isSelected = printer === item.id;
              return (
                <button key={item.id} type="button" onClick={() => selectPrinter(item.id)} aria-pressed={isSelected} className={`w-full rounded-md border p-3 text-left transition ${isSelected ? "border-[#f07861]/60 bg-[#454545]" : "border-transparent hover:border-[#555] hover:bg-[#3b3b3b]"}`}>
                  <span className="flex items-center gap-2 text-xs font-semibold text-[#eee]"><Printer className="size-3.5 shrink-0 text-[#f07861]" />{item.id}</span>
                  <span className="mt-1 block pl-5 text-[10px] text-[#aaa]">{count} {count === 1 ? "perfil guardado" : "perfiles guardados"}</span>
                </button>
              );
            })}
          </div>
          <div className="border-t border-[#555] p-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#aaa]">Perfiles de esta impresora</p>
            <div className="mt-2 space-y-1">
              {printerProfiles.length === 0 ? <p className="px-1 py-3 text-center text-[10px] leading-4 text-[#999]">Aún no hay perfiles guardados para este equipo.</p> : printerProfiles.map((profile) => (
                <button key={profile.id} type="button" onClick={() => loadProfile(profile)} className={`w-full rounded-md border p-2 text-left transition ${selectedId === profile.id ? "border-[#f07861]/50 bg-[#454545]" : "border-transparent hover:border-[#555] hover:bg-[#3b3b3b]"}`}>
                  <span className="block truncate text-xs font-semibold text-[#eee]">{profile.name}</span>
                  <span className="mt-1 block truncate text-[10px] text-[#aaa]">{profile.resin}</span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        <section className="min-w-0 overflow-hidden rounded-xl border border-[#555] bg-[#3b3b3b]">
          <div className="flex flex-wrap items-center gap-2 border-b border-[#555] bg-[#414141] p-3">
            <label className="min-w-[180px] flex-1">
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-[#aaa]">{isNewResin ? "Nombre del perfil" : "Resina / perfil"}</span>
              {isNewResin ? (
                <div className="flex gap-1">
                  <input autoFocus value={profileName} onChange={(event) => setProfileName(event.target.value)} placeholder="Nombre del perfil" className="h-8 min-w-0 flex-1 rounded-sm border border-[#555] bg-[#171717] px-3 text-sm outline-none focus:border-[#f07861]" />
                  <button type="button" onClick={() => setIsNewResin(false)} className="h-8 rounded-sm border border-[#666] px-2 text-[10px] text-[#ddd] hover:bg-[#505050]">Cancelar</button>
                </div>
              ) : (
                <select value={selectedId} onChange={(event) => {
                  if (event.target.value === "__new_resin__") { newProfile(); return; }
                  const selected = profiles.find((profile) => profile.id === event.target.value);
                  if (selected) loadProfile(selected);
                }} className="h-8 w-full rounded-sm border border-[#555] bg-[#171717] px-3 text-sm text-white outline-none focus:border-[#f07861]">
                  <option value="">Seleccionar resina / perfil…</option>
                  {printerProfiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.resin || profile.name} — {profile.name}</option>)}
                  <option value="__new_resin__">＋ New Resin</option>
                </select>
              )}
            </label>
            <div className="min-w-[150px] flex-1"><span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-[#aaa]">Equipo activo</span><p className="flex h-8 items-center rounded-sm border border-[#555] bg-[#171717] px-3 text-xs text-white">{printer}</p></div>
            <label className="min-w-[150px] flex-1"><span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-[#aaa]">Nombre de resina</span><input value={resin} onChange={(event) => setResin(event.target.value)} placeholder="Ej. BlueCast X-One" className="h-8 w-full rounded-sm border border-[#555] bg-[#171717] px-3 text-sm outline-none focus:border-[#f07861]" /></label>
          </div>

          <nav aria-label="Secciones de parámetros" className="grid grid-cols-3 border-b border-[#555]">
            {([{ id: "price", label: "Precio", icon: Settings2 }, { id: "print", label: "Imprimir", icon: Printer }, { id: "advanced", label: "Avanzado", icon: Layers3 }] as const).map((item) => {
              const Icon = item.icon;
              return <button key={item.id} type="button" onClick={() => setTab(item.id)} aria-pressed={tab === item.id} className={`inline-flex min-h-11 items-center justify-center gap-2 border-r border-[#555] px-3 text-xs font-semibold last:border-r-0 ${tab === item.id ? "bg-white text-[#171717]" : "text-[#aaa] hover:bg-[#505050]"}`}><Icon className="size-4" />{item.label}</button>;
            })}
          </nav>

          <div className="h-[560px] overflow-y-auto overflow-x-hidden p-4 sm:p-5">
            {tab === "price" ? (
              <div className="space-y-3">
                <label className="grid grid-cols-[minmax(145px,205px)_minmax(0,1fr)] items-center gap-3 text-xs text-[#ddd]">
                  <ParameterHint label="Tipo de resina :" description={PARAMETER_HELP["resinType"] ?? "Clasificación de la resina."} />
                  <select value={resinType} onChange={(event) => setResinType(event.target.value)} className="h-8 min-w-0 rounded-sm border border-[#222] bg-[#171717] px-2 text-xs text-white outline-none focus:border-[#f07861]">
                    <option value="normal">normal</option><option value="castable">Castable / calcinable</option><option value="water-washable">Lavable con agua</option><option value="tough">Tough / resistente</option><option value="flexible">Flexible</option><option value="other">Otra</option>
                  </select>
                </label>
                <label className="grid grid-cols-[minmax(145px,205px)_minmax(0,1fr)] items-center gap-3 text-xs text-[#ddd]">
                  <ParameterHint label="Densidad de la resina :" description={PARAMETER_HELP["resinDensity"] ?? "Densidad indicada por el fabricante."} />
                  <span className="relative"><input type="number" min="0" step="0.001" value={resinDensity} onChange={(event) => setResinDensity(Math.max(0, Number(event.target.value)))} className="h-8 w-full rounded-sm border border-[#222] bg-[#171717] px-2 pr-14 text-right text-xs tabular-nums text-white outline-none focus:border-[#f07861]" /><span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#aaa]">g/ml</span></span>
                </label>
                <div className="grid grid-cols-[minmax(145px,205px)_minmax(0,1fr)] items-center gap-3 text-xs text-[#ddd]">
                  <ParameterHint label="Costo de la resina :" description={PARAMETER_HELP["resinCost"] ?? "Costo de la resina por unidad."} />
                  <div className="grid min-w-0 grid-cols-[minmax(75px,1fr)_minmax(130px,1.7fr)_18px_minmax(55px,.7fr)] items-center gap-2">
                    <input type="number" min="0" step="0.001" value={resinCost} onChange={(event) => setResinCost(Math.max(0, Number(event.target.value)))} className="h-8 min-w-0 rounded-sm border border-[#222] bg-[#171717] px-2 text-right text-xs tabular-nums text-white outline-none focus:border-[#f07861]" />
                    <select value={resinCurrency} onChange={(event) => setResinCurrency(event.target.value)} className="h-8 min-w-0 rounded-sm border border-[#222] bg-[#171717] px-2 text-xs text-white outline-none focus:border-[#f07861]"><option value="USD">USD (dólar estadounidense)</option><option value="PEN">PEN (sol peruano)</option><option value="EUR">EUR (euro)</option><option value="MXN">MXN (peso mexicano)</option><option value="COP">COP (peso colombiano)</option><option value="CLP">CLP (peso chileno)</option></select>
                    <span className="text-center text-[#aaa]">/</span>
                    <select value={resinUnit} onChange={(event) => setResinUnit(event.target.value)} className="h-8 min-w-0 rounded-sm border border-[#222] bg-[#171717] px-2 text-xs text-white outline-none focus:border-[#f07861]"><option value="L">L</option><option value="ml">ml</option><option value="kg">kg</option><option value="g">g</option></select>
                  </div>
                </div>
                <label className="grid grid-cols-[minmax(145px,205px)_minmax(0,1fr)] items-start gap-3 text-xs text-[#ddd]">
                  <ParameterHint label="Notas :" description={PARAMETER_HELP["notes"] ?? "Notas del perfil de impresión."} />
                  <textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} className="min-h-8 w-full resize-y rounded-sm border border-[#222] bg-[#171717] px-2 py-2 text-xs text-white outline-none focus:border-[#f07861]" />
                </label>
                <p className="pt-2 text-[10px] text-[#999]">Estos datos se guardan junto con el perfil de impresora y resina.</p>
              </div>
            ) : null}
            {tab === "print" ? <>
              <div className="grid min-w-0 grid-cols-1 gap-3 border-b border-[#555] pb-3 sm:grid-cols-2 2xl:grid-cols-3">
                {[
                  { key: "layerHeight" as const, label: "Layer Height :", unit: "mm", step: "0.001" },
                  { key: "bottomLayers" as const, label: "Cantidad de capas inferiores :", unit: "", step: "1" },
                  { key: "transitionLayers" as const, label: "Transition layer :", unit: "", step: "1" },
                ].map((item) => (
                  <label key={item.key} className="flex min-w-0 items-center gap-2 text-[11px] text-[#ddd]">
                    <span className="min-w-0 flex-1"><ParameterHint label={item.label} description={PARAMETER_HELP[item.key] ?? "Parámetro de impresión; verifica su valor con el fabricante."} /></span>
                    <span className="relative w-24 shrink-0">
                      <input type="number" min="0" step={item.step} value={item.key === "layerHeight" ? parameters[item.key].toFixed(3) : parameters[item.key]} onChange={(event) => updateNumber(item.key, event.target.value)} className="h-8 w-full rounded-sm border border-[#222] bg-[#171717] px-2 pr-8 text-right text-xs tabular-nums text-white outline-none focus:border-[#f07861]" />
                      {item.unit ? <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#aaa]">{item.unit}</span> : null}
                    </span>
                  </label>
                ))}
              </div>

              <div className="grid gap-x-8 gap-y-4 lg:grid-cols-2">
                <section className="min-w-0">
                  <h3 className="mb-1 border-b border-[#555] pb-2 text-[11px] font-bold text-[#eee]">Bottom layer settings</h3>
                  {[
                    { key: "bottomExposure" as const, label: "Tiempo de exposición de capas inferiores :", unit: "s", step: "0.1" },
                    { key: "bottomWaitAfterRetract" as const, label: "Tiempo de espera después del retorno inferior :", unit: "s", step: "0.1" },
                    { key: "bottomWaitBeforeLift" as const, label: "Tiempo de espera antes de la elevación inferior :", unit: "s", step: "0.1" },
                    { key: "bottomWaitAfterLift" as const, label: "Tiempo de espera después de la elevación inferior :", unit: "s", step: "0.1" },
                  ].map((item) => (
                    <label key={item.key} className="grid min-h-10 grid-cols-[minmax(0,1fr)_minmax(110px,220px)] items-center gap-3 text-[11px] text-[#ddd]">
                      <ParameterHint label={item.label} description={PARAMETER_HELP[item.key] ?? "Parámetro de impresión; verifica su valor con el fabricante."} />
                      <span className="relative"><input type="number" min="0" step={item.step} value={parameters[item.key]} onChange={(event) => updateNumber(item.key, event.target.value)} className="h-8 w-full rounded-sm border border-[#222] bg-[#171717] px-2 pr-7 text-right text-xs tabular-nums text-white outline-none focus:border-[#f07861]" /><span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#aaa]">{item.unit}</span></span>
                    </label>
                  ))}
                  <div className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(72px,.48fr)_minmax(72px,.48fr)] gap-2 text-[10px] text-[#ddd]">
                    <span></span><span className="text-center">D1</span><span className="text-center">D2</span>
                    {[
                      ["Distancia de elevación inferior :", "bottomLiftDistance1", "bottomLiftDistance2"] as const,
                      ["Distancia de retracción inferior :", "bottomRetractDistance1", "bottomRetractDistance2"] as const,
                    ].map(([label, first, second]) => <div key={first} className="contents">
                      <ParameterHint label={label} description={PARAMETER_HELP[first] ?? PARAMETER_HELP[second] ?? "Parámetro de movimiento de la impresora."} />
                      {[first, second].map((key) => <span key={key} className="relative"><input aria-label={key} type="number" min="0" step="0.001" value={parameters[key as keyof ParameterSet] as number} onChange={(event) => updateNumber(key as keyof ParameterSet, event.target.value)} className="h-8 w-full rounded-sm border border-[#222] bg-[#171717] px-2 pr-7 text-right text-xs tabular-nums text-white outline-none focus:border-[#f07861]" /><span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#aaa]">mm</span></span>)}
                    </div>)}
                  </div>
                  <div className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(72px,.48fr)_minmax(72px,.48fr)] gap-2 text-[10px] text-[#ddd]">
                    <span></span><span className="text-center">S1</span><span className="text-center">S2</span>
                    {[
                      ["Velocidad de elevación inferior :", "bottomLiftSpeed1", "bottomLiftSpeed2"] as const,
                      ["Velocidad de retracción inferior :", "bottomRetractSpeed1", "bottomRetractSpeed2"] as const,
                    ].map(([label, first, second]) => <div key={first} className="contents">
                      <ParameterHint label={label} description={PARAMETER_HELP[first] ?? PARAMETER_HELP[second] ?? "Parámetro de movimiento de la impresora."} />
                      {[first, second].map((key) => <span key={key} className="relative"><input aria-label={key} type="number" min="0" step="1" value={parameters[key as keyof ParameterSet] as number} onChange={(event) => updateNumber(key as keyof ParameterSet, event.target.value)} className="h-8 w-full rounded-sm border border-[#222] bg-[#171717] px-2 pr-12 text-right text-xs tabular-nums text-white outline-none focus:border-[#f07861]" /><span className="absolute right-1 top-1/2 -translate-y-1/2 text-[9px] text-[#aaa]">mm/min</span></span>)}
                    </div>)}
                  </div>
                </section>

                <section className="min-w-0">
                  <h3 className="mb-1 border-b border-[#555] pb-2 text-[11px] font-bold text-[#eee]">Common layer settings</h3>
                  {[
                    { key: "normalExposure" as const, label: "Tiempo de exposición :", unit: "s", step: "0.1" },
                    { key: "waitBeforeCure" as const, label: "Esperar antes de curar :", unit: "s", step: "0.1" },
                    { key: "waitAfterCure" as const, label: "Esperar después de curar :", unit: "s", step: "0.1" },
                    { key: "waitAfterLift" as const, label: "Esperar después de elevar :", unit: "s", step: "0.1" },
                  ].map((item) => (
                    <label key={item.key} className="grid min-h-10 grid-cols-[minmax(0,1fr)_minmax(110px,220px)] items-center gap-3 text-[11px] text-[#ddd]">
                      <ParameterHint label={item.label} description={PARAMETER_HELP[item.key] ?? "Parámetro de impresión; verifica su valor con el fabricante."} />
                      <span className="relative"><input type="number" min="0" step={item.step} value={parameters[item.key]} onChange={(event) => updateNumber(item.key, event.target.value)} className="h-8 w-full rounded-sm border border-[#222] bg-[#171717] px-2 pr-7 text-right text-xs tabular-nums text-white outline-none focus:border-[#f07861]" /><span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#aaa]">{item.unit}</span></span>
                    </label>
                  ))}
                  <div className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(72px,.48fr)_minmax(72px,.48fr)] gap-2 text-[10px] text-[#ddd]">
                    <span></span><span className="text-center">D1</span><span className="text-center">D2</span>
                    {[
                      ["Distancia de elevación :", "liftDistance1", "liftDistance2"] as const,
                      ["Distancia de retracción :", "retractDistance1", "retractDistance2"] as const,
                    ].map(([label, first, second]) => <div key={first} className="contents">
                      <ParameterHint label={label} description={PARAMETER_HELP[first] ?? PARAMETER_HELP[second] ?? "Parámetro de movimiento de la impresora."} />
                      {[first, second].map((key) => <span key={key} className="relative"><input aria-label={key} type="number" min="0" step="0.001" value={parameters[key as keyof ParameterSet] as number} onChange={(event) => updateNumber(key as keyof ParameterSet, event.target.value)} className="h-8 w-full rounded-sm border border-[#222] bg-[#171717] px-2 pr-7 text-right text-xs tabular-nums text-white outline-none focus:border-[#f07861]" /><span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#aaa]">mm</span></span>)}
                    </div>)}
                  </div>
                  <div className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(72px,.48fr)_minmax(72px,.48fr)] gap-2 text-[10px] text-[#ddd]">
                    <span></span><span className="text-center">S1</span><span className="text-center">S2</span>
                    {[
                      ["Velocidad de elevación :", "liftSpeed1", "liftSpeed2"] as const,
                      ["Velocidad de retracción :", "retractSpeed1", "retractSpeed2"] as const,
                    ].map(([label, first, second]) => <div key={first} className="contents">
                      <ParameterHint label={label} description={PARAMETER_HELP[first] ?? PARAMETER_HELP[second] ?? "Parámetro de movimiento de la impresora."} />
                      {[first, second].map((key) => <span key={key} className="relative"><input aria-label={key} type="number" min="0" step="1" value={parameters[key as keyof ParameterSet] as number} onChange={(event) => updateNumber(key as keyof ParameterSet, event.target.value)} className="h-8 w-full rounded-sm border border-[#222] bg-[#171717] px-2 pr-12 text-right text-xs tabular-nums text-white outline-none focus:border-[#f07861]" /><span className="absolute right-1 top-1/2 -translate-y-1/2 text-[9px] text-[#aaa]">mm/min</span></span>)}
                    </div>)}
                  </div>
                </section>
              </div>
            </> : null}
            {tab === "advanced" ? <>
              <div className="space-y-3">
                {[
                  { key: "antiAliasLevel" as const, label: "Nivel de anti-alias", options: [0, 2, 4, 8, 16].map((n) => ({ value: String(n), label: String(n) })) },
                  { key: "grayscaleLevel" as const, label: "Nivel de gris", options: [0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ value: String(n), label: n === 0 ? "0 [Desactivado]" : String(n) })) },
                  { key: "imageBlurLevel" as const, label: "Nivel de desenfoque de imagen", options: [0, 1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: n === 0 ? "0 [Desactivado]" : String(n) })) },
                ].map((item) => (
                  <label key={item.key} className="grid grid-cols-[minmax(220px,1fr)_minmax(180px,1fr)] items-center gap-3 text-xs text-[#ddd]">
                    <ParameterHint label={item.label} description={PARAMETER_HELP[item.key] ?? "Parámetro de impresión; verifica su valor con el fabricante."} />
                    <select value={String(parameters[item.key])} onChange={(event) => updateNumber(item.key, event.target.value)} className="h-8 w-full rounded-sm border border-[#222] bg-[#171717] px-2 text-xs text-white outline-none focus:border-[#f07861]">{item.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
                  </label>
                ))}
                <label className="grid grid-cols-[minmax(220px,1fr)_minmax(180px,1fr)] items-center gap-3 text-xs text-[#ddd]">
                  <ParameterHint label="Anti-Aliasing of support :" description={PARAMETER_HELP["supportAntiAliasing"] ?? "Suavizado de estructuras de soporte."} />
                  <select value={parameters.supportAntiAliasing} onChange={(event) => setParameters((current) => ({ ...current, supportAntiAliasing: event.target.value }))} className="h-8 w-full rounded-sm border border-[#222] bg-[#171717] px-2 text-xs text-white outline-none focus:border-[#f07861]"><option value="disabled">Desactivado</option><option value="enabled">Activado</option></select>
                </label>
              </div>
              <div className="space-y-3 border-y border-[#555] py-3">
                {[
                  { key: "toleranceCompensation" as const, label: "Compensación de tolerancia", unit: "mm", step: "0.001" },
                  { key: "bottomLightPwm" as const, label: "PWM de la luz inferior", unit: "", step: "1" },
                  { key: "lightPwm" as const, label: "PWM de la luz", unit: "", step: "1" },
                ].map((item) => (
                  <label key={item.key} className="grid grid-cols-[minmax(220px,1fr)_minmax(180px,1fr)] items-center gap-3 text-xs text-[#ddd]">
                    <ParameterHint label={item.label} description={PARAMETER_HELP[item.key] ?? "Parámetro de impresión; verifica su valor con el fabricante."} />
                    <span className="relative"><input type="number" min="0" step={item.step} value={parameters[item.key]} onChange={(event) => updateNumber(item.key, event.target.value)} className="h-8 w-full rounded-sm border border-[#222] bg-[#171717] px-2 pr-10 text-right text-xs tabular-nums text-white outline-none focus:border-[#f07861]" /><span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#aaa]">{item.unit}</span></span>
                  </label>
                ))}
              </div>
              <div className="space-y-3 border-b border-[#555] pb-3">
                <div className="grid grid-cols-[minmax(220px,1fr)_minmax(180px,1fr)] items-center gap-3 text-xs text-[#ddd]"><ParameterHint label="Factor de escalado :" description="Los factores X, Y y Z modifican el tamaño del modelo por eje. Un valor 1.0000 mantiene la dimensión original. Verifica cualquier corrección con una pieza de prueba." /><span className="text-right text-[10px] text-[#aaa]">X / Y / Z</span></div>
                {([{ key: "scaleX", axis: "X" }, { key: "scaleY", axis: "Y" }, { key: "scaleZ", axis: "Z" }] as const).map((item) => (
                  <label key={item.key} className="grid grid-cols-[minmax(220px,1fr)_minmax(180px,1fr)] items-center gap-3 text-xs text-[#ddd]">
                    <ParameterHint label={item.axis + " :"} description={PARAMETER_HELP[item.key] ?? "Parámetro de impresión; verifica su valor con el fabricante."} />
                    <input type="number" min="0" step="0.0001" value={parameters[item.key]} onChange={(event) => updateNumber(item.key, event.target.value)} className="h-8 w-full rounded-sm border border-[#222] bg-[#171717] px-2 text-right text-xs tabular-nums text-white outline-none focus:border-[#f07861]" />
                  </label>
                ))}
              </div>
              <label className="grid grid-cols-[minmax(220px,1fr)_minmax(180px,1fr)] items-center gap-3 text-xs text-[#ddd]">
                <ParameterHint label="Tolerancia de reducción de punto de lámina :" description={PARAMETER_HELP["pixelTolerance"] ?? "Tolerancia de simplificación de puntos, expresada en milímetros."} />
                <span className="relative"><input type="number" min="0" step="0.001" value={parameters.pixelTolerance} onChange={(event) => updateNumber("pixelTolerance", event.target.value)} className="h-8 w-full rounded-sm border border-[#222] bg-[#171717] px-2 pr-10 text-right text-xs tabular-nums text-white outline-none focus:border-[#f07861]" /><span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#aaa]">mm</span></span>
              </label>
            </> : null}
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#555] bg-[#414141] p-3">
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={saveProfile} className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#f07861] px-4 text-xs font-semibold text-[#222] hover:opacity-90"><Save className="size-4" /> Guardar perfil</button>
              <button type="button" disabled={!activeProfile} onClick={() => activeProfile && downloadJson(activeProfile)} className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#555] bg-[#171717] px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40"><Download className="size-4" /> Exportar</button>
            </div>
            <div className="flex gap-2">
              <button type="button" disabled={!activeProfile} onClick={deleteProfile} className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#f07861]/40 px-3 text-xs font-semibold text-[#f07861] disabled:opacity-40"><Trash2 className="size-4" /> Eliminar</button>
            </div>
          </footer>
        </section>
      </div>
      {notice ? <div role="status" className="fixed bottom-5 right-5 z-50 rounded-xl border border-[#f07861]/40 bg-[#3b3b3b] px-4 py-3 text-sm font-medium text-[#eee] shadow-xl"><Check className="mr-2 inline size-4 text-[#f07861]" />{notice}</div> : null}
      <p className="text-[10px] leading-5 text-[#aaa]">Los perfiles se guardan localmente en este navegador. Exporta una copia JSON para trasladarlos a otro equipo o conservar un respaldo. Esta herramienta almacena parámetros; no envía configuraciones directamente a la impresora.</p>
    </div>
  );
}
