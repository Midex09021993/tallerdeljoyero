import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { iniciarSesionUsuario } from "@/lib/cuentas.functions";
import {
  ArrowRight, Bookmark, Check, ChevronDown, Clock3, GraduationCap,
  Laptop, Share2, Sparkles, Users, X, Eye, EyeOff, LockKeyhole,
} from "lucide-react";

export const Route = createFileRoute("/open-lab-joyeria-3d")({
  head: () => ({
    meta: [
      { title: "Diseña tu primer anillo en 3D | AURUM LAB" },
      { name: "description", content: "Microcurso gratuito de AURUM LAB para iniciarte en el diseño CAD de joyería. Aprende los fundamentos para crear y presentar tu primera pieza digital." },
      { name: "robots", content: "index, follow, max-image-preview:large" },
      { property: "og:title", content: "Diseña tu primer anillo en 3D | AURUM LAB" },
      { property: "og:description", content: "Diseña un anillo conceptual, elige sus proporciones y descubre cómo llevarlo a CAD." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.tallerdeljoyero.com/open-lab-joyeria-3d" },
    ],
    links: [{ rel: "canonical", href: "https://www.tallerdeljoyero.com/open-lab-joyeria-3d" }],
  }),
  component: OpenLabJoyeriaPage,
});

const curso = {
  "@context": "https://schema.org",
  "@type": "Course",
  name: "Diseña tu primer anillo en 3D",
  description: "Microcurso gratuito para definir las proporciones y el estilo de un primer anillo.",
  inLanguage: "es-PE",
  educationalLevel: "Principiante",
  timeRequired: "PT45M",
  provider: { "@type": "Organization", name: "AURUM LAB", url: "https://www.tallerdeljoyero.com/" },
};

const modulos = [
  {
    title: "01 · Conoce las medidas de tu anillo",
    duration: "10 min",
    topics: ["Qué es el diseño CAD aplicado a joyería.", "Cómo se transforma una idea en geometría tridimensional.", "Medidas y proporciones básicas de una pieza."],
  },
  {
    title: "02 · Define el estilo de tu anillo",
    duration: "20 min",
    topics: ["Reconoce las partes principales de un anillo.", "Comprende el aro, el perfil y el volumen.", "Identifica qué revisar antes de fabricar un modelo."],
  },
  {
    title: "03 · Prepara tu siguiente paso en CAD",
    duration: "15 min",
    topics: ["Diferencia geometría, material e iluminación.", "Descubre cómo se presenta una pieza con un render.", "Conoce los siguientes pasos hacia la fabricación digital."],
  },
];


function OpenLabJoyeriaPage() {
  const [tab, setTab] = useState<"info" | "reviews">("info");
  const [openModule, setOpenModule] = useState<number | null>(0);
  const [saved, setSaved] = useState(false);
  const [shareMessage, setShareMessage] = useState("");
  const [loginAbierto, setLoginAbierto] = useState(false);
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loginCargando, setLoginCargando] = useState(false);

  const comenzarOpenLab = async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      window.location.assign("/open-lab-inscripcion");
      return;
    }
    setLoginAbierto(true);
    setLoginError("");
  };

  const entrarOpenLab = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginError("");
    setLoginCargando(true);
    try {
      const tokens = await iniciarSesionUsuario({ data: { usuario: usuario.trim(), password } });
      const { error } = await supabase.auth.setSession(tokens);
      if (error) throw new Error("No se pudo iniciar la sesión.");
      window.location.assign("/open-lab-inscripcion");
    } catch (cause) {
      setLoginError(cause instanceof Error ? cause.message : "No se pudo iniciar sesión.");
    } finally {
      setLoginCargando(false);
    }
  };

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: "Diseña tu primer anillo en 3D", url: window.location.href });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        setShareMessage("Enlace copiado.");
      }
    } catch (error) {
      if (error instanceof Error && error.name !== "AbortError") setShareMessage("No se pudo compartir. Copia el enlace desde tu navegador.");
    }
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(curso) }} />
      <main className="min-h-screen bg-[#faf9f6] text-[#202b35]">
        <header className="border-b border-[#e9e5dc] bg-white">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
            <a href="/" className="flex items-center gap-3" aria-label="AURUM LAB, inicio">
              <img src="/brand/aurum-symbol.svg" alt="Logotipo de AURUM LAB" width="42" height="36" className="h-9 w-11 shrink-0 object-contain" />
              <span><span className="block text-sm font-bold tracking-wide">AURUM LAB</span><span className="block text-[10px] uppercase tracking-[.2em] text-[#9b7a3c]">Open Lab</span></span>
            </a>
            <a href="/?interes=curso#solicitar-demostracion" className="hidden rounded-xl bg-[#e9c65f] px-4 py-2.5 text-sm font-bold text-[#202b35] transition hover:bg-[#dfb83e] sm:inline-flex">Solicitar información</a>
          </div>
        </header>

        <div className="mx-auto max-w-7xl px-4 pb-16 pt-7 sm:px-8 sm:pt-9">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-flex rounded-full border border-[#ead7a5] bg-[#fff8e6] px-3 py-1 text-[10px] font-bold uppercase tracking-[.16em] text-[#987128]">Microcurso gratuito</span>
              <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">Diseña tu primer anillo en 3D</h1>
              <p className="mt-2 text-sm text-[#7a838b]">Categoría: <span className="font-medium text-[#46515b]">Diseño CAD y fabricación digital para joyería</span></p>
            </div>
            <div className="flex items-center gap-2 text-sm text-[#7a838b]">
              <button type="button" onClick={() => setSaved(v => !v)} className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2 hover:bg-white" aria-pressed={saved}><Bookmark className={`size-4 ${saved ? "fill-[#e9c65f] text-[#a47b2c]" : ""}`} /> <span className="hidden sm:inline">{saved ? "Guardado" : "Lista de deseos"}</span></button>
              <button type="button" onClick={() => void share()} className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2 hover:bg-white"><Share2 className="size-4" /> Compartir</button>
            </div>
          </div>

          <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_334px]">
            <div className="min-w-0">
              <section className="relative flex aspect-[16/9] min-h-[250px] items-center justify-center overflow-hidden rounded-xl border border-[#e8e1d3] bg-[radial-gradient(ellipse_at_50%_42%,#fff8e5_0%,#f2ead8_48%,#e7e5df_100%)]">
                <div className="absolute left-[12%] top-[14%] size-32 rounded-full bg-white/50 blur-3xl" />
                <div className="absolute bottom-[8%] right-[12%] size-40 rounded-full bg-[#d5b56e]/25 blur-3xl" />
                <svg viewBox="0 0 760 430" role="img" aria-label="Ilustración de un anillo dorado con piedra central" className="relative h-full w-full max-h-[430px] drop-shadow-[0_24px_25px_rgba(77,58,24,.18)]">
                  <defs>
                    <linearGradient id="goldBand" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff0a8"/><stop offset=".25" stopColor="#b78227"/><stop offset=".48" stopColor="#f8dc79"/><stop offset=".72" stopColor="#98651d"/><stop offset="1" stopColor="#f5d879"/></linearGradient>
                    <linearGradient id="stone" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff"/><stop offset=".45" stopColor="#d9e6ed"/><stop offset="1" stopColor="#8ba6b5"/></linearGradient>
                  </defs>
                  <ellipse cx="380" cy="320" rx="210" ry="34" fill="#8c7447" opacity=".13"/>
                  <ellipse cx="380" cy="260" rx="185" ry="95" fill="none" stroke="url(#goldBand)" strokeWidth="35" transform="rotate(-13 380 260)"/>
                  <ellipse cx="380" cy="251" rx="170" ry="81" fill="none" stroke="#fff0ad" strokeWidth="3" opacity=".8" transform="rotate(-13 380 251)"/>
                  <path d="M345 150 L380 91 L415 150 L402 195 L358 195 Z" fill="url(#goldBand)" stroke="#9e742d" strokeWidth="4"/>
                  <path d="M380 76 L416 118 L380 160 L344 118 Z" fill="url(#stone)" stroke="#fff" strokeWidth="5"/>
                  <path d="M380 76 L380 160 M344 118 L416 118 M380 76 L360 118 L380 160 L400 118 Z" fill="none" stroke="#fff" strokeWidth="2" opacity=".9"/>
                  <path d="M344 150 L380 91 L416 150" fill="none" stroke="#f8e4a0" strokeWidth="7" strokeLinecap="round"/>
                  <circle cx="380" cy="118" r="5" fill="#fff"/>
                </svg>
                <span className="absolute bottom-4 left-4 rounded-full border border-white/70 bg-white/80 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.18em] text-[#876629] backdrop-blur">Experiencia introductoria · Open Lab</span>
              </section>

              <div className="mt-7 flex gap-7 border-b border-[#e5e1d9]">
                <button type="button" onClick={() => setTab("info")} className={`border-b-2 px-1 pb-3 text-sm font-semibold ${tab === "info" ? "border-[#d99c2b] text-[#b17a1f]" : "border-transparent text-[#737b82]"}`}>Información del curso</button>
                <button type="button" onClick={() => setTab("reviews")} className={`border-b-2 px-1 pb-3 text-sm font-semibold ${tab === "reviews" ? "border-[#d99c2b] text-[#b17a1f]" : "border-transparent text-[#737b82]"}`}>Reseñas</button>
              </div>

              {tab === "info" ? (
                <div className="grid gap-8 pt-7 xl:grid-cols-[minmax(0,1fr)_260px]">
                  <div className="space-y-8">
                    <section>
                      <h2 className="text-lg font-bold">Acerca de este curso</h2>
                      <p className="mt-3 text-sm leading-7 text-[#59636d]">Crea el concepto de tu primer anillo con una experiencia guiada e interactiva. En esta experiencia introductoria conocerás los fundamentos del diseño CAD aplicado a joyería y el recorrido que sigue una pieza desde su forma inicial hasta su presentación visual.</p>
                      <p className="mt-3 text-sm leading-7 text-[#59636d]">No necesitas experiencia previa. El objetivo es que comprendas el proceso, identifiques las partes de un anillo y conozcas las posibilidades del diseño y la fabricación digital.</p>
                      <h3 className="mt-6 text-sm font-bold">Conceptos clave cubiertos:</h3>
                      <ul className="mt-3 list-disc space-y-3 pl-5 text-sm leading-6 text-[#59636d]">
                        <li>Fundamentos del diseño CAD aplicado a joyería.</li>
                        <li>Proporciones, medidas y partes principales de un anillo.</li>
                        <li>Geometría tridimensional y preparación del modelo.</li>
                        <li>Diferencia entre modelado, materiales e iluminación.</li>
                        <li>Introducción a la visualización y fabricación digital.</li>
                      </ul>
                    </section>
                    <section>
                      <h2 className="text-lg font-bold">¿Qué aprenderás?</h2>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        {["Reconocer las etapas del diseño digital de una joya.","Identificar las partes y proporciones de un anillo.","Comprender cómo se construye una forma tridimensional.","Distinguir el modelo CAD de su presentación renderizada.","Conocer el camino desde el diseño hasta la fabricación."].map(item => <div key={item} className="flex gap-2 text-sm leading-6 text-[#59636d]"><Check className="mt-1 size-4 shrink-0 text-[#b88a31]"/>{item}</div>)}
                      </div>
                    </section>
                    <section>
                      <h2 className="text-lg font-bold">Contenido del curso</h2>
                      <div className="mt-4 space-y-3">
                        {modulos.map((modulo, index) => (
                          <div key={modulo.title} className="overflow-hidden rounded-lg border border-[#e6e2da] bg-white">
                            <button type="button" onClick={() => setOpenModule(openModule === index ? null : index)} aria-expanded={openModule === index} className="flex min-h-16 w-full items-center justify-between gap-4 px-4 py-3 text-left">
                              <span className="font-semibold text-[#3a4650]">{modulo.title}</span>
                              <span className="flex shrink-0 items-center gap-3 text-xs text-[#899097]">{modulo.duration}<ChevronDown className={`size-4 text-[#d58f20] transition-transform ${openModule === index ? "rotate-180" : ""}`}/></span>
                            </button>
                            {openModule === index && <ul className="space-y-2 border-t border-[#eeeae3] px-5 py-4 text-sm leading-6 text-[#68727b]">{modulo.topics.map(topic => <li key={topic} className="flex gap-2"><span className="text-[#c28d2c]">•</span>{topic}</li>)}</ul>}
                          </div>
                        ))}
                      </div>
                    </section>
                  </div>
                  <aside className="space-y-5">
                    <section className="rounded-xl border border-[#e7e2d9] bg-white p-5">
                      <h3 className="font-bold">Materiales de apoyo</h3>
                      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-[#626d76]"><li>Guía de conceptos básicos de diseño CAD.</li><li>Ficha de referencia: partes y medidas de un anillo.</li><li>Ruta de aprendizaje para continuar practicando.</li></ul>
                      <h3 className="mt-6 font-bold">Requisitos</h3>
                      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-[#626d76]"><li>Computadora o laptop con conexión a internet.</li><li>Interés por el diseño y la fabricación de joyería.</li><li>No se requieren conocimientos previos.</li></ul>
                      <h3 className="mt-6 font-bold">Audiencia</h3>
                      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-[#626d76]"><li>Joyeros que quieren conocer el diseño digital.</li><li>Estudiantes y aprendices de joyería.</li><li>Emprendedores interesados en nuevas herramientas.</li></ul>
                    </section>
                  </aside>
                </div>
              ) : (
                <section className="py-10 text-center">
                  <div className="mx-auto grid size-12 place-items-center rounded-full bg-[#f8edcf] text-[#987128]"><Sparkles className="size-5"/></div>
                  <h2 className="mt-4 font-bold">Sé de los primeros en compartir tu experiencia</h2>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#737b82]">Este microcurso está comenzando. Cuando los participantes completen la experiencia podrán dejar sus reseñas.</p>
                </section>
              )}
            </div>

\n\n            <aside className="space-y-5 lg:sticky lg:top-6">
              <section className="overflow-hidden rounded-xl border border-[#e5e1d9] bg-white shadow-sm">
                <div className="bg-[#f3f4f6] p-6">
                  <p className="text-2xl font-bold">Gratis</p>
                  <button type="button" onClick={() => void comenzarOpenLab()} className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#e9c65f] px-4 text-sm font-bold text-[#202b35] transition hover:bg-[#dfb83e]">Comenzar gratis <ArrowRight className="size-4"/></button>
                  <p className="mt-4 text-center text-xs text-[#838b92]">Inicia sesión o crea tu cuenta AURUM LAB para matricularte.</p>
                </div>
                <div className="space-y-4 border-t border-[#e8e5df] p-6 text-sm text-[#58636c]">
                  <div className="flex items-center gap-3"><Laptop className="size-4"/> Nivel principiante</div>
                  <div className="flex items-center gap-3"><Users className="size-4"/> Experiencia abierta</div>
                  <div className="flex items-center gap-3"><Clock3 className="size-4"/> 15–20 minutos de duración</div>
                  <div className="flex items-center gap-3"><Sparkles className="size-4"/> Introducción práctica</div>
                </div>
              </section>
              <section className="rounded-xl border border-[#e5e1d9] bg-white p-5">
                <h3 className="font-bold">¿Quieres seguir aprendiendo?</h3>
                <p className="mt-2 text-sm leading-6 text-[#6d7780]">Conoce nuestros programas de formación profesional en diseño CAD 3D para joyería.</p>
                <a href="/cursos-diseno-3d" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#a47727]">Explorar formación profesional <ArrowRight className="size-4"/></a>
              </section>
            </aside>
          </div>
          {shareMessage && <p role="status" className="mt-5 text-center text-xs text-[#737b82]">{shareMessage}</p>}
        </div>
        <footer className="border-t border-[#e8e3d9] bg-white">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-7 text-center text-xs text-[#838b92] sm:px-8"><span className="font-semibold tracking-wide text-[#59636d]">AURUM LAB · Open Lab</span><span>El arte de crear. La inteligencia de gestionar.</span></div>
        </footer>
      </main>

      {loginAbierto ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#111820]/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="open-lab-login-title">
          <section className="relative w-full max-w-md rounded-2xl border border-[#e8e1d9] bg-white px-6 py-9 shadow-2xl sm:px-8">
            <button type="button" onClick={() => setLoginAbierto(false)} aria-label="Cerrar acceso" className="absolute right-4 top-4 rounded-lg p-2 text-[#899097] transition hover:bg-[#f3f4f5] hover:text-[#263746]"><X className="size-5"/></button>
            <div className="mb-7 flex items-center gap-3">
              <img src="/brand/aurum-symbol.svg" alt="AURUM LAB" width="42" height="42" className="size-11 object-contain"/>
              <div><p className="text-sm font-extrabold tracking-wide text-[#1d2b39]">AURUM LAB</p><p className="text-[10px] uppercase tracking-[.18em] text-[#9b7a3c]">Acceso al Aula Virtual</p></div>
            </div>
            <h2 id="open-lab-login-title" className="text-2xl font-semibold text-[#263746]">¡Hola, bienvenido de nuevo!</h2>
            <p className="mt-2 text-sm text-[#78838c]">Ingresa con tu usuario y contraseña de AURUM LAB.</p>
            <form onSubmit={entrarOpenLab} className="mt-7 space-y-4">
              <label className="block text-xs font-medium text-[#59636d]">Usuario
                <input required autoComplete="username" value={usuario} onChange={event => setUsuario(event.target.value)} className="mt-2 w-full rounded-lg border border-[#dce2e8] bg-[#f3f7ff] px-4 py-3 text-sm text-[#263746] outline-none focus:border-[#8ea6e9] focus:ring-2 focus:ring-[#8ea6e9]/25"/>
              </label>
              <label className="block text-xs font-medium text-[#59636d]">Contraseña
                <span className="relative mt-2 block">
                  <input required minLength={6} maxLength={256} type={mostrarPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} className="w-full rounded-lg border border-[#dce2e8] bg-[#f3f7ff] px-4 py-3 pr-11 text-sm text-[#263746] outline-none focus:border-[#8ea6e9] focus:ring-2 focus:ring-[#8ea6e9]/25"/>
                  <button type="button" onClick={() => setMostrarPassword(value => !value)} aria-label={mostrarPassword ? "Ocultar contraseña" : "Mostrar contraseña"} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#899097]">{mostrarPassword ? <EyeOff className="size-4"/> : <Eye className="size-4"/>}</button>
                </span>
              </label>
              <div className="flex justify-end"><a href="/recuperar-contrasena" className="text-xs text-[#78838c] underline underline-offset-2">¿Olvidaste la contraseña?</a></div>
              {loginError ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{loginError}</p> : null}
              <button type="submit" disabled={loginCargando} className="w-full rounded-lg bg-[#e9a000] py-3.5 text-sm font-bold uppercase tracking-wider text-white transition hover:bg-[#d98d00] disabled:opacity-50">{loginCargando ? "Accediendo…" : "Acceder"}</button>
            </form>
            <p className="mt-6 text-center text-sm text-[#59636d]">¿No tienes una cuenta? <a href="/auth?next=%2Fopen-lab-inscripcion" className="font-semibold text-[#b47d20] underline underline-offset-2">Regístrate ahora</a></p>
          </section>
        </div>
      ) : null}
    </>
  );
}
