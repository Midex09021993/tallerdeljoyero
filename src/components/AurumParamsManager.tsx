import { useEffect, useMemo, useRef, useState } from "react";
import { Download, FileUp, Plus, Save, Trash2, Printer, Settings2, Layers3, Check } from "lucide-react";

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
};

type SavedProfile = {
  id: string;
  name: string;
  printer: string;
  resin: string;
  parameters: ParameterSet;
  updatedAt: string;
};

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
  const [printer, setPrinter] = useState("Impresora 3D");
  const [resin, setResin] = useState("Resina estándar");
  const [parameters, setParameters] = useState<ParameterSet>(DEFAULT_PARAMETERS);
  const [tab, setTab] = useState<"price" | "print" | "advanced">("print");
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
    return (
    <div className="w-full overflow-hidden border border-[#555] bg-[#3b3b3b] text-[#e6e6e6] shadow-2xl">
      <header className="flex h-11 items-center justify-between border-b border-[#242424] bg-[#303030] px-3">
        <div className="flex items-center gap-2 text-[15px] font-medium tracking-wide">
          <span className="grid size-6 place-items-center rounded-sm bg-[#f07861] text-[#202020]"><Settings2 className="size-4" /></span>
          <span>AURUM PARAMS</span>
          <span className="ml-2 hidden text-[11px] font-normal text-[#aaa] sm:inline">Gestor de parámetros</span>
        </div>
        <span className="text-lg leading-none text-[#ddd]">×</span>
      </header>

      <div className="grid min-h-[610px] grid-cols-1 md:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="flex flex-col border-b border-[#222] bg-[#303030] md:border-b-0 md:border-r md:border-[#222]">
          <div className="border-b border-[#222] px-4 py-3 text-xs font-medium text-[#eee]">Estándar</div>
          <div className="flex-1 space-y-0.5 overflow-y-auto">
            {profiles.length === 0 ? (
              <div className="px-4 py-7 text-center text-xs leading-5 text-[#aaa]">Aún no hay configuraciones guardadas.</div>
            ) : profiles.map((profile) => (
              <button key={profile.id} type="button" onClick={() => loadProfile(profile)} className={`block w-full truncate px-4 py-3 text-left text-xs transition ${selectedId === profile.id ? "bg-[#454545] text-white" : "text-[#ccc] hover:bg-[#3c3c3c]"}`}>
                {profile.name}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-around border-t border-[#222] px-2 py-3">
            <button type="button" title="Añadir perfil" onClick={newProfile} className="text-[#f07861] hover:text-[#ff9a83]"><Plus className="size-6" /></button>
            <button type="button" title="Importar perfil" onClick={() => importRef.current?.click()} className="text-[#f07861] hover:text-[#ff9a83]"><FileUp className="size-5" /></button>
            <button type="button" title="Exportar perfil" disabled={!activeProfile} onClick={() => activeProfile && downloadJson(activeProfile)} className="text-[#f07861] hover:text-[#ff9a83] disabled:opacity-30"><Download className="size-5" /></button>
            <button type="button" title="Eliminar perfil" disabled={!activeProfile} onClick={deleteProfile} className="text-[#f07861] hover:text-[#ff9a83] disabled:opacity-30"><Trash2 className="size-5" /></button>
            <input ref={importRef} type="file" accept="application/json,.json" className="hidden" onChange={(event) => void importProfile(event.target.files?.[0])} />
          </div>
        </aside>

        <main className="min-w-0 bg-[#3b3b3b]">
          <div className="grid grid-cols-2 gap-0 border-b border-[#252525] px-3 pt-3">
            <button type="button" className="h-9 border border-[#555] bg-[#424242] text-xs text-[#ddd]">Impresora</button>
            <button type="button" className="h-9 border border-[#555] bg-[#777] text-xs text-white">Resina</button>
          </div>

          <div className="grid grid-cols-1 items-center gap-2 px-3 py-3 sm:grid-cols-[minmax(180px,1fr)_auto_auto_auto]">
            <input aria-label="Nombre del perfil" value={profileName} onChange={(event) => setProfileName(event.target.value)} className="h-8 min-w-0 rounded-sm border border-[#222] bg-[#171717] px-2 text-sm text-white outline-none focus:border-[#f07861]" />
            <button type="button" onClick={saveProfile} className="px-3 py-2 text-xs text-[#eee] hover:bg-[#505050]">Guardar</button>
            <button type="button" onClick={newProfile} className="px-3 py-2 text-xs text-[#eee] hover:bg-[#505050]">Añadir</button>
            <button type="button" disabled={!activeProfile} onClick={deleteProfile} className="px-3 py-2 text-xs text-[#eee] hover:bg-[#505050] disabled:opacity-30">Eliminar</button>
          </div>

          <div className="grid grid-cols-3 border-y border-[#252525] px-3">
            {([{ id: "price", label: "Precio", icon: Settings2 }, { id: "print", label: "Imprimir", icon: Printer }, { id: "advanced", label: "Avanzado", icon: Layers3 }] as const).map((item) => {
              const Icon = item.icon;
              return <button key={item.id} type="button" onClick={() => setTab(item.id)} aria-pressed={tab === item.id} className={`h-9 border-x border-[#555] text-xs ${tab === item.id ? "bg-[#777] text-white" : "bg-[#555] text-[#ddd] hover:bg-[#666]"}`}><Icon className="mr-2 inline size-3.5" />{item.label}</button>;
            })}
          </div>

          <div className="space-y-4 p-3 sm:p-4">
            {tab === "price" ? (
              <div className="space-y-3">
                <label className="grid grid-cols-[1fr_minmax(120px,220px)] items-center gap-3 text-xs text-[#ddd]">Nombre de impresora<input value={printer} onChange={(event) => setPrinter(event.target.value)} className="h-8 rounded-sm border border-[#222] bg-[#171717] px-2 text-right text-xs text-white outline-none focus:border-[#f07861]" /></label>
                <label className="grid grid-cols-[1fr_minmax(120px,220px)] items-center gap-3 text-xs text-[#ddd]">Tipo de resina<input value={resin} onChange={(event) => setResin(event.target.value)} className="h-8 rounded-sm border border-[#222] bg-[#171717] px-2 text-right text-xs text-white outline-none focus:border-[#f07861]" /></label>
                <p className="pt-3 text-[11px] text-[#aaa]">Identificación del equipo y material asociado al perfil.</p>
              </div>
            ) : null}

            {tab === "print" ? <>
              <div className="grid gap-3 border-b border-[#555] pb-3 sm:grid-cols-3">
                {[{ key: "layerHeight" as const, label: "Layer Height", unit: "mm", step: "0.001" }, { key: "bottomLayers" as const, label: "Cantidad de capas inferiores", unit: "", step: "1" }, { key: "transitionLayers" as const, label: "Transition layer", unit: "", step: "1" }].map((item) => (
                  <label key={item.key} className="grid grid-cols-[1fr_112px] items-center gap-2 text-[11px] text-[#ddd]"><span>{item.label} :</span><span className="relative"><input type="number" min="0" step={item.step} value={parameters[item.key]} onChange={(event) => updateNumber(item.key, event.target.value)} className="h-8 w-full rounded-sm border border-[#222] bg-[#171717] px-2 pr-8 text-right text-xs tabular-nums text-white outline-none focus:border-[#f07861]" /><span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#aaa]">{item.unit}</span></span></label>
                ))}
              </div>
              <div className="grid gap-x-8 gap-y-4 lg:grid-cols-2">
                {sections.map((section) => <section key={section.title} className="min-w-0">
                  <h3 className="mb-1 border-b border-[#555] pb-2 text-[11px] font-bold text-[#eee]">{section.title}</h3>
                  {section.fields.map((item) => (
                    <label key={item.key} className="grid min-h-10 grid-cols-[minmax(0,1fr)_112px] items-center gap-2 text-[11px] text-[#ddd]">
                      <span className="leading-4">{item.label} :</span>
                      <span className="relative"><input type="number" min="0" step={item.step} value={parameters[item.key] as number} onChange={(event) => updateNumber(item.key, event.target.value)} className="h-8 w-full rounded-sm border border-[#222] bg-[#171717] px-2 pr-7 text-right text-xs tabular-nums text-white outline-none focus:border-[#f07861]" /><span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#aaa]">{item.unit}</span></span>
                    </label>
                  ))}
                </section>)}
              </div>
            </> : null}

            {tab === "advanced" ? <>
              <div className="grid gap-x-8 gap-y-6 lg:grid-cols-2">
                <section className="space-y-4">
                  <h3 className="border-b border-[#555] pb-2 text-[11px] font-bold text-[#eee]">Bottom layer settings</h3>
                  {distanceFields("Distancia de elevación inferior", "bottomLiftDistance1", "bottomLiftDistance2")}
                  {distanceFields("Distancia de retracción inferior", "bottomRetractDistance1", "bottomRetractDistance2")}
                  {speedFields("Velocidad de elevación inferior", "bottomLiftSpeed1", "bottomLiftSpeed2")}
                  {speedFields("Velocidad de retracción inferior", "bottomRetractSpeed1", "bottomRetractSpeed2")}
                </section>
                <section className="space-y-4">
                  <h3 className="border-b border-[#555] pb-2 text-[11px] font-bold text-[#eee]">Common layer settings</h3>
                  {distanceFields("Distancia de elevación", "liftDistance1", "liftDistance2")}
                  {distanceFields("Distancia de retracción", "retractDistance1", "retractDistance2")}
                  {speedFields("Velocidad de elevación", "liftSpeed1", "liftSpeed2")}
                  {speedFields("Velocidad de retracción", "retractSpeed1", "retractSpeed2")}
                </section>
              </div>
              <label className="grid grid-cols-[1fr_minmax(150px,220px)] items-center gap-3 border-t border-[#555] pt-4 text-xs text-[#ddd]">Modo de parámetros<select value={parameters.parameterMode} onChange={(event) => setParameters((current) => ({ ...current, parameterMode: event.target.value }))} className="h-8 rounded-sm border border-[#222] bg-[#171717] px-2 text-xs text-white outline-none focus:border-[#f07861]"><option value="static">El modo estático</option><option value="dynamic">El modo dinámico</option></select></label>
            </> : null}
          </div>

          <footer className="border-t border-[#555] px-3 py-3">
            <button type="button" onClick={saveProfile} className="h-9 w-full border border-[#666] bg-[#414141] text-xs text-[#bbb] hover:bg-[#505050]">Guardar parámetros</button>
          </footer>
        </main>
      </div>
      {notice ? <div role="status" className="fixed bottom-5 right-5 z-50 border border-[#f07861] bg-[#292929] px-4 py-3 text-sm text-white shadow-xl"><Check className="mr-2 inline size-4 text-[#f07861]" />{notice}</div> : null}
    </div>
  );
}
