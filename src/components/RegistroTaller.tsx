import { useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Building2, Eye, EyeOff, MapPin, Mail, UserRound, X } from "lucide-react";
import { TelefonoInternacional, PAISES_TELEFONO } from "@/components/TelefonoInternacional";
import { supabase } from "@/integrations/supabase/client";
import { registrarTaller } from "@/lib/cuentas.functions";
import { registrarEvento } from "@/lib/analytics";

type Props = {
  className?: string;
  label?: string;
  planSolicitado?: "emprendedor" | "taller" | "profesional" | "empresarial";
  periodoPago?: "mensual" | "trimestral" | "anual";
};

export function RegistroTaller({ className = "", label = "Crear mi taller", planSolicitado = "emprendedor", periodoPago = "mensual" }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [creado, setCreado] = useState(false);
  const [correoEnviado, setCorreoEnviado] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [form, setForm] = useState({
    nombre: "",
    taller: "",
    email: "",
    telefono: "",
    ciudad: "",
    pais: "Perú",
    password: "",
  });

  function cerrar() {
    if (cargando) return;
    setAbierto(false);
    setCreado(false);
    setCorreoEnviado(false);
    setError("");
  }

  async function registrar(e: FormEvent) {
    e.preventDefault();
    setError("");
    setCargando(true);
    let tallerCreado = false;

    try {
      const resultado = await registrarTaller({ data: { ...form, planSolicitado, periodoPago } });
      tallerCreado = true;
      registrarEvento("registration_completed", { source: "public_workshop_form" });
      setCorreoEnviado(resultado.correoEnviado === true);
      const { error: loginError } = await supabase.auth.signInWithPassword({
        email: resultado.email,
        password: form.password,
      });

      if (loginError) throw new Error("El taller se creó, pero no se pudo iniciar la sesión automáticamente.");
      setCreado(true);
      const importTransfer = new URLSearchParams(window.location.search).get("importTransfer");
      window.setTimeout(() => {
        if (importTransfer && /^[A-Za-z0-9_-]{30,100}$/.test(importTransfer)) {
          window.location.href = `/mi-nube?importTransfer=${encodeURIComponent(importTransfer)}`;
        } else {
          const next = new URLSearchParams(window.location.search).get("next");
          window.location.href = next === "/open-lab-inscripcion" ? next : "/inicio";
        }
      }, 450);
    } catch (e2) {
      if (!tallerCreado) registrarEvento("registration_failed", { source: "public_workshop_form" });
      setError(e2 instanceof Error ? e2.message : "No se pudo crear el taller.");
    } finally {
      setCargando(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setAbierto(true);
          registrarEvento("registration_started", { source: "public_workshop_form" });
          setCreado(false);
          setCorreoEnviado(false);
          setError("");
        }}
        className={className || "inline-flex items-center gap-2 rounded-lg border border-gold/50 px-5 py-3 text-xs font-semibold uppercase tracking-wider text-gold transition hover:bg-gold/10"}
      >
        {label}<ArrowRight className="size-4" />
      </button>

      {abierto ? createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-[#17232d]/55 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-labelledby="registro-taller-title">
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#e8dfca] bg-white p-6 shadow-[0_28px_90px_rgba(23,35,45,.22)] sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-[#987400]">Aurum Lab · Tu taller</p>
                <h2 id="registro-taller-title" className="mt-2 text-2xl font-extrabold tracking-tight text-[#17232d]">Crea tu taller</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Un solo registro. Aurum crea tu taller, tu cuenta y tu acceso automáticamente.
                </p>
              </div>
              <button type="button" onClick={cerrar} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-[#17232d]" aria-label="Cerrar">
                <X className="size-5" />
              </button>
            </div>

            {creado ? (
              <div className="mt-8 rounded-2xl border border-[#eadca8] bg-[#fffaf0] p-6 text-center">
                <Building2 className="mx-auto size-8 text-gold" />
                <p className="mt-3 text-lg font-semibold text-gold">Tu taller está listo</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {correoEnviado
                    ? `Tu cuenta y tu taller fueron creados con el plan Emprendedor. ${planSolicitado === "emprendedor" ? "Ya puedes comenzar a utilizar AURUM LAB." : `Registramos tu solicitud del plan ${planSolicitado.charAt(0).toUpperCase() + planSolicitado.slice(1)} (${periodoPago}). Te contactaremos para coordinar el pago y activar las funciones contratadas.`} También enviamos a tu correo el acceso.`
                    : `Tu cuenta y tu taller fueron creados con el plan Emprendedor. ${planSolicitado === "emprendedor" ? "Ya puedes comenzar a utilizar AURUM LAB." : `Tu solicitud del plan ${planSolicitado.charAt(0).toUpperCase() + planSolicitado.slice(1)} (${periodoPago}) quedó registrada. Te contactaremos para coordinar el pago y activar las funciones contratadas.`} Puedes entrar ahora.`}
                </p>
              </div>
            ) : (
              <form onSubmit={registrar} className="mt-7 space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Nombre de usuario
                    <span className="relative mt-2 block">
                      <UserRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                      <input required maxLength={120} autoComplete="username" aria-label="Nombre de usuario para iniciar sesión" placeholder="Elige tu usuario" value={form.nombre} onChange={(e) => setForm((v) => ({ ...v, nombre: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm text-[#17232d] outline-none transition placeholder:text-slate-400 focus:border-[#c59a18] focus:ring-2 focus:ring-[#f8c928]/25" />
                    </span>
                    <span className="mt-1.5 block text-[10px] font-normal normal-case tracking-normal text-slate-400">Este será tu usuario para iniciar sesión.</span>
                  </label>

                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Contraseña
                    <span className="relative mt-2 block">
                      <input required minLength={8} maxLength={128} type={mostrarPassword ? "text" : "password"} autoComplete="new-password" placeholder="Crea una contraseña segura" value={form.password} onChange={(e) => setForm((v) => ({ ...v, password: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-3 pr-10 text-sm text-[#17232d] outline-none transition placeholder:text-slate-400 focus:border-[#c59a18] focus:ring-2 focus:ring-[#f8c928]/25" />
                      <button type="button" onClick={() => setMostrarPassword((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#987400]" aria-label={mostrarPassword ? "Ocultar contraseña" : "Mostrar contraseña"}>
                        {mostrarPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </span>
                    <span className="mt-1.5 block text-[10px] font-normal normal-case tracking-normal text-slate-400">Mínimo 8 caracteres.</span>
                  </label>

                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Nombre de joyería o taller
                    <span className="relative mt-2 block">
                      <Building2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                      <input required maxLength={160} placeholder="Ej. Joyería Lucas" value={form.taller} onChange={(e) => setForm((v) => ({ ...v, taller: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm text-[#17232d] outline-none transition placeholder:text-slate-400 focus:border-[#c59a18] focus:ring-2 focus:ring-[#f8c928]/25" />
                    </span>
                  </label>

                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Correo electrónico
                    <span className="relative mt-2 block">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                      <input required type="email" maxLength={160} autoComplete="email" placeholder="tucorreo@ejemplo.com" value={form.email} onChange={(e) => setForm((v) => ({ ...v, email: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm text-[#17232d] outline-none transition placeholder:text-slate-400 focus:border-[#c59a18] focus:ring-2 focus:ring-[#f8c928]/25" />
                    </span>
                  </label>

                  

                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    País
                    <span className="relative mt-2 block">
                      <select required autoComplete="country-name" value={form.pais} onChange={(e) => setForm((v) => ({ ...v, pais: e.target.value }))} className="w-full min-h-[46px] appearance-none rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#17232d] outline-none transition focus:border-[#c59a18] focus:ring-2 focus:ring-[#f8c928]/25">
                        {PAISES_TELEFONO.map((item) => <option key={item.iso} value={item.nombre}>{item.bandera} {item.nombre}</option>)}
                        <option value="Otro país">Otro país</option>
                      </select>
                    </span>
                  </label>

<label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Ciudad
                    <span className="relative mt-2 block">
                      <MapPin className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                      <input maxLength={80} placeholder="Tu ciudad" value={form.ciudad} onChange={(e) => setForm((v) => ({ ...v, ciudad: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm text-[#17232d] outline-none transition placeholder:text-slate-400 focus:border-[#c59a18] focus:ring-2 focus:ring-[#f8c928]/25" />
                    </span>
                  </label>

<div className="sm:col-span-2">
                    <TelefonoInternacional
                      value={form.telefono}
                      onChange={(telefono) => setForm((v) => ({ ...v, telefono }))}
                      defaultCountry={PAISES_TELEFONO.find((item) => item.nombre === form.pais)?.iso ?? "PE"}
                      label="WhatsApp / teléfono"
                      optional
                      id="registro-taller-telefono"
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-[#eadca8] bg-[#fffaf0] p-4 text-sm leading-relaxed text-slate-700">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-[#987400]">Plan de acceso inicial: Emprendedor</p>
                    <span className="rounded-full border border-[#d9bd68] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#987400]">Gratis</span>
                  </div>
                  <p className="mt-2">Tu taller se creará con acceso gratuito. ${planSolicitado !== "emprendedor" ? `Has solicitado el plan ${planSolicitado} (${periodoPago}).` : "Puedes comenzar sin contratar un plan de pago."}</p>
                  <p className="mt-2 text-xs text-slate-500">Si elegiste un plan de pago, revisaremos tu solicitud y te enviaremos los datos para realizar el pago. Las funciones de pago se activarán después de confirmar el abono.</p>
                </div>

                {error ? <p role="alert" className="text-xs text-danger">{error}</p> : null}

                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                  <button type="button" onClick={cerrar} className="rounded-xl border border-slate-200 px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-600 transition hover:bg-slate-50">
                    Cancelar
                  </button>
                  <button type="submit" disabled={cargando} className="rounded-xl bg-[#f8c928] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#17232d] shadow-sm transition hover:bg-[#ffdf65] disabled:opacity-50">
                    {cargando ? "Creando taller…" : "Crear mi taller"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>,
        document.body,
      ) : null}
    </>
  );
}
