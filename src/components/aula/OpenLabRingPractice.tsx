import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";

export function OpenLabRingPractice({ onComplete }: { onComplete: () => Promise<unknown> }) {
  const [step, setStep] = useState(0);
  const [diameter, setDiameter] = useState(18);
  const [width, setWidth] = useState(4);
  const [thickness, setThickness] = useState(1.6);
  const [profile, setProfile] = useState<"classic" | "comfort" | "signet">("classic");
  const [stone, setStone] = useState<"none" | "round">("round");
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  const profileOptions = [
    { id: "classic" as const, title: "Clásico", detail: "Aro uniforme y limpio." },
    { id: "comfort" as const, title: "Media caña", detail: "Interior y exterior suavemente curvos." },
    { id: "signet" as const, title: "Sello", detail: "Parte superior más ancha." },
  ];
  const selectedProfile = profileOptions.find(item => item.id === profile)!;
  const stepLabels = ["Medidas", "Estilo", "Resultado"];
  const bandWidth = Math.max(12, Math.min(30, width * 4.4));
  const rx = 116 + (diameter - 18) * 4;
  const ry = 58 + (diameter - 18) * 2;
  const complete = step === 2;

  return (
    <section id="experiencia-anillo" className="mt-8 overflow-hidden rounded-2xl border border-[#e5e1d9] bg-white shadow-sm">
      <div className="border-b border-[#eee9df] bg-[#fffaf0] px-5 py-5 sm:px-7">
        <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#9b742d]">Tu primer proyecto · Laboratorio interactivo</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="text-xl font-bold tracking-tight text-[#263746] sm:text-2xl">Diseña tu primer anillo</h2><p className="mt-1 text-sm text-[#68727b]">Toma tres decisiones y crea una ficha inicial de tu diseño.</p></div>
          <span className="rounded-full border border-[#e8d9b6] bg-white px-3 py-1.5 text-xs font-semibold text-[#8b6b32]">Paso {step + 1} de 3</span>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2" aria-label="Progreso del ejercicio">
          {stepLabels.map((label, index) => <div key={label} className="space-y-2"><div className={`h-1.5 rounded-full ${index <= step ? "bg-[#d9ad48]" : "bg-[#e8e5df]"}`} /><span className={`text-[11px] font-semibold ${index === step ? "text-[#795b24]" : "text-[#92999f]"}`}>{label}</span></div>)}
        </div>
      </div>

      <div className="grid gap-5 p-5 sm:p-7 lg:grid-cols-[1fr_.9fr]">
        <div className="min-w-0">
          {step === 0 && <div className="space-y-5">
            <div><h3 className="font-bold text-[#354653]">1. Define las proporciones</h3><p className="mt-1 text-sm leading-6 text-[#74808a]">Empieza por las dimensiones principales. Puedes ajustarlas y ver el cambio en la vista previa.</p></div>
            {[
              { id: "diameter", label: "Diámetro interior", value: diameter, min: 14, max: 22, step: .5, unit: "mm", set: setDiameter, hint: "Abertura interior del anillo." },
              { id: "width", label: "Ancho del aro", value: width, min: 2, max: 9, step: .5, unit: "mm", set: setWidth, hint: "Medida de un borde lateral al otro." },
              { id: "thickness", label: "Espesor de sección", value: thickness, min: 1, max: 3, step: .1, unit: "mm", set: setThickness, hint: "Grosor del material en la sección." },
            ].map(item => <label key={item.id} className="block rounded-xl border border-[#eee9df] p-4">
              <span className="flex items-center justify-between gap-3 text-sm font-semibold text-[#46515b]"><span>{item.label}</span><span className="rounded-md bg-[#f7f3e9] px-2 py-1 tabular-nums text-[#906a27]">{item.value.toFixed(1)} {item.unit}</span></span>
              <input aria-label={item.label} type="range" min={item.min} max={item.max} step={item.step} value={item.value} onChange={event => item.set(Number(event.target.value))} className="mt-3 w-full accent-amber-600" />
              <span className="mt-1 block text-xs text-[#899198]">{item.hint}</span>
            </label>)}
            <p className="rounded-lg bg-[#f7f8f8] p-3 text-xs leading-5 text-[#6c7780]">Las dimensiones son didácticas. La talla final debe comprobarse con una medida de referencia y las tolerancias adecuadas antes de fabricar.</p>
          </div>}

          {step === 1 && <div className="space-y-5">
            <div><h3 className="font-bold text-[#354653]">2. Elige el carácter de tu anillo</h3><p className="mt-1 text-sm leading-6 text-[#74808a]">Selecciona un perfil y decide si llevará una piedra central.</p></div>
            <div className="grid gap-3">
              {profileOptions.map(option => <button key={option.id} type="button" onClick={() => setProfile(option.id)} aria-pressed={profile === option.id} className={`flex min-h-[76px] items-center justify-between gap-3 rounded-xl border p-4 text-left transition ${profile === option.id ? "border-[#c99a3d] bg-[#fff9e9] ring-1 ring-[#e8d6ad]" : "border-[#e8e4dc] hover:bg-[#fbfaf7]"}`}>
                <span><span className="block text-sm font-bold text-[#394955]">{option.title}</span><span className="mt-1 block text-xs text-[#818b93]">{option.detail}</span></span>
                <span className={`grid size-5 shrink-0 place-items-center rounded-full border ${profile === option.id ? "border-[#b88931] bg-[#b88931] text-white" : "border-[#d7dce0]"}`}>{profile === option.id && <Check className="size-3.5"/>}</span>
              </button>)}
            </div>
            <div className="rounded-xl border border-[#eee9df] p-4">
              <p className="text-sm font-bold text-[#46515b]">¿Quieres una piedra central?</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setStone("none")} aria-pressed={stone === "none"} className={`min-h-11 rounded-lg border px-3 text-sm font-semibold ${stone === "none" ? "border-[#c99a3d] bg-[#fff9e9] text-[#795b24]" : "border-[#e8e4dc] text-[#68727b]"}`}>Sin piedra</button>
                <button type="button" onClick={() => setStone("round")} aria-pressed={stone === "round"} className={`min-h-11 rounded-lg border px-3 text-sm font-semibold ${stone === "round" ? "border-[#c99a3d] bg-[#fff9e9] text-[#795b24]" : "border-[#e8e4dc] text-[#68727b]"}`}>Con piedra</button>
              </div>
            </div>
          </div>}

          {complete && <div className="space-y-5">
            <div><span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800"><Check className="size-4"/> Diseño conceptual creado</span><h3 className="mt-3 text-xl font-bold text-[#354653]">Tu anillo ya tiene una dirección</h3><p className="mt-1 text-sm leading-6 text-[#74808a]">Has definido las dimensiones y el estilo inicial. Este es el punto de partida para llevarlo a un modelo CAD real.</p></div>
            <div className="rounded-xl border border-[#eee9df] p-4">
              <h4 className="text-sm font-bold text-[#46515b]">Ficha de tu diseño</h4>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <div><dt className="text-xs text-[#899198]">Diámetro interior</dt><dd className="mt-1 font-bold tabular-nums">{diameter.toFixed(1)} mm</dd></div>
                <div><dt className="text-xs text-[#899198]">Ancho del aro</dt><dd className="mt-1 font-bold tabular-nums">{width.toFixed(1)} mm</dd></div>
                <div><dt className="text-xs text-[#899198]">Espesor</dt><dd className="mt-1 font-bold tabular-nums">{thickness.toFixed(1)} mm</dd></div>
                <div><dt className="text-xs text-[#899198]">Perfil</dt><dd className="mt-1 font-bold">{selectedProfile.title}</dd></div>
                <div><dt className="text-xs text-[#899198]">Piedra central</dt><dd className="mt-1 font-bold">{stone === "round" ? "Sí" : "No"}</dd></div>
              </dl>
            </div>
            <label className="flex items-start gap-3 rounded-xl border border-[#e8e4dc] p-4 text-sm leading-6 text-[#68727b]">
              <input type="checkbox" checked={checked} onChange={event => setChecked(event.target.checked)} className="mt-1 size-4 accent-amber-600"/>
              <span>Comprendo que esta vista es una representación conceptual y que el modelo debe construirse y validarse en un programa CAD antes de fabricarse.</span>
            </label>
            <a href="/?interes=curso#solicitar-demostracion" className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#e9c65f] px-5 text-sm font-bold text-[#202b35] transition hover:bg-[#dfb83e]">Quiero aprender a modelarlo en CAD <ArrowRight className="size-4"/></a>
            <button type="button" disabled={!checked || saving} onClick={async () => { setSaving(true); setSaveMessage(""); try { await onComplete(); setSaveMessage("Tu avance quedó guardado en el Aula Virtual."); } catch (error) { setSaveMessage(error instanceof Error ? error.message : "No se pudo guardar tu avance."); } finally { setSaving(false); } }} className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#d9c28b] bg-[#fffaf0] px-4 text-sm font-bold text-[#765a24] disabled:cursor-not-allowed disabled:opacity-50">{saving ? "Guardando avance…" : "Guardar mi progreso"} <Check className="size-4"/></button>
            {saveMessage ? <p role="status" className="text-center text-xs text-[#687783]">{saveMessage}</p> : null}
            <p className="text-center text-xs text-[#818b93]">Conoce el programa profesional de AURUM LAB y solicita información sobre próximas fechas.</p>
          </div>}
        </div>

        <div className="flex min-w-0 flex-col rounded-2xl border border-[#e9e3d8] bg-[#fbfaf7] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3"><span className="text-[10px] font-bold uppercase tracking-[.16em] text-[#987128]">Vista previa del diseño</span><span className="text-[10px] text-[#899198]">Conceptual</span></div>
          <div className="flex min-h-[240px] flex-1 items-center justify-center">
            <svg viewBox="0 0 340 250" className="w-full max-w-[390px]" role="img" aria-label={`Anillo conceptual estilo ${selectedProfile.title}, diámetro interior ${diameter} milímetros`}>
              <defs>
                <linearGradient id="openLabGold" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff0a8"/><stop offset=".3" stopColor="#b78227"/><stop offset=".55" stopColor="#f8dc79"/><stop offset=".8" stopColor="#98651d"/><stop offset="1" stopColor="#f5d879"/></linearGradient>
                <linearGradient id="openLabStone" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff"/><stop offset=".55" stopColor="#d9e6ed"/><stop offset="1" stopColor="#8ba6b5"/></linearGradient>
              </defs>
              <ellipse cx="170" cy="190" rx="105" ry="17" fill="#8c7447" opacity=".12"/>
              <ellipse cx="170" cy="145" rx={rx} ry={ry} fill="none" stroke="url(#openLabGold)" strokeWidth={profile === "signet" ? bandWidth + 8 : bandWidth} transform="rotate(-12 170 145)"/>
              <ellipse cx="170" cy="141" rx={rx - 9} ry={Math.max(20, ry - 8)} fill="none" stroke="#fff0ad" strokeWidth="1.5" opacity=".85" transform="rotate(-12 170 141)"/>
              {profile === "signet" && <path d="M128 82 Q170 53 212 82 L205 111 Q170 125 135 111 Z" fill="url(#openLabGold)" stroke="#a77b2b" strokeWidth="2"/>}
              {stone === "round" && <g><path d="M170 58 L194 83 L170 108 L146 83 Z" fill="url(#openLabStone)" stroke="#fff" strokeWidth="3"/><path d="M170 58 V108 M146 83 H194 M170 58 L157 83 L170 108 L183 83 Z" fill="none" stroke="#fff" strokeWidth="1.3"/><path d="M145 75 L170 45 L195 75" fill="none" stroke="url(#openLabGold)" strokeWidth="5" strokeLinecap="round"/></g>}
              <text x="170" y="232" textAnchor="middle" fill="#77818a" fontSize="10">Diagrama de concepto · no a escala de fabricación</text>
            </svg>
          </div>
          <div className="grid grid-cols-3 gap-2 border-t border-[#e9e3d8] pt-3 text-center">
            <div><p className="text-[10px] text-[#858d94]">Interior</p><p className="mt-1 text-sm font-bold tabular-nums">{diameter.toFixed(1)} mm</p></div>
            <div><p className="text-[10px] text-[#858d94]">Ancho</p><p className="mt-1 text-sm font-bold tabular-nums">{width.toFixed(1)} mm</p></div>
            <div><p className="text-[10px] text-[#858d94]">Espesor</p><p className="mt-1 text-sm font-bold tabular-nums">{thickness.toFixed(1)} mm</p></div>
          </div>
          <p className="mt-3 text-center text-xs leading-5 text-[#818b93]">La vista cambia con tus decisiones. No es un sólido CAD ni una validación para fabricación.</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eee9df] bg-[#fbfaf7] px-5 py-4 sm:px-7">
        <button type="button" onClick={() => { setStep(0); setDiameter(18); setWidth(4); setThickness(1.6); setProfile("classic"); setStone("round"); setChecked(false); }} className="min-h-10 rounded-lg px-3 text-xs font-semibold text-[#727d85] hover:bg-white">Reiniciar experiencia</button>
        <div className="flex items-center gap-2">
          {step > 0 && <button type="button" onClick={() => setStep(value => Math.max(0, value - 1))} className="min-h-10 rounded-lg border border-[#e1d9ca] px-4 text-xs font-semibold text-[#76551e]">Anterior</button>}
          {!complete && <button type="button" onClick={() => setStep(value => Math.min(2, value + 1))} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#e9c65f] px-5 text-xs font-bold text-[#202b35] hover:bg-[#dfb83e]">Siguiente <ArrowRight className="size-4"/></button>}
        </div>
      </div>
    </section>
  );
}

