import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { supabasePublic } from "@/integrations/supabase/client";

export const Route = createFileRoute("/libro-reclamaciones")({
  head: () => ({ meta: [
    { title: "Libro de Reclamaciones | AURUM LAB" },
    { name: "description", content: "Presenta una queja o reclamo sobre los servicios de AURUM LAB, operado por FADILAB E.I.R.L." },
    { name: "robots", content: "index, follow" },
  ] }),
  component: LibroReclamacionesPage,
});

function LibroReclamacionesPage() {
  const [tipo, setTipo] = useState<"reclamo" | "queja">("reclamo");
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [codigo, setCodigo] = useState("");
  const [form, setForm] = useState({ nombre: "", documento: "", email: "", telefono: "", domicilio: "", servicio: "", detalle: "", pedido: "" });

  const actualizar = (campo: keyof typeof form, valor: string) => setForm(actual => ({ ...actual, [campo]: valor }));

  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMensaje("");
    if (!form.nombre.trim() || !form.documento.trim() || !form.email.trim() || !form.detalle.trim()) {
      setMensaje("Completa los campos obligatorios antes de enviar.");
      return;
    }
    setEnviando(true);
    try {
      // La migración declara esta función; los tipos generados se actualizan cuando se aplica.
      // @ts-expect-error Mantener el formulario compilable mientras los tipos generados no incluyen la función.
      const { data, error } = await supabasePublic.rpc("registrar_reclamacion", {
        p_tipo: tipo,
        p_nombre: form.nombre.trim(),
        p_documento: form.documento.trim(),
        p_email: form.email.trim(),
        p_telefono: form.telefono.trim() || null,
        p_domicilio: form.domicilio.trim() || null,
        p_servicio: form.servicio.trim() || null,
        p_detalle: form.detalle.trim(),
        p_pedido: form.pedido.trim() || null,
      });
      if (error) throw error;
      if (typeof data !== "string" || !data) throw new Error("Constancia no recibida");
      setCodigo(data);
      setMensaje("Tu registro fue recibido. Guarda el código de constancia.");
      setForm({ nombre: "", documento: "", email: "", telefono: "", domicilio: "", servicio: "", detalle: "", pedido: "" });
    } catch {
      setMensaje("No se pudo registrar tu solicitud. Inténtalo nuevamente o contáctanos en fabricaciondigital@hotmail.com.");
    } finally {
      setEnviando(false);
    }
  }

  const campo = "mt-1 w-full rounded-xl border border-[#d9d2c2] bg-white px-3 py-3 text-sm text-[#17232d] outline-none transition focus:border-[#b18a36] focus:ring-2 focus:ring-[#b18a36]/15";
  const etiqueta = "block text-xs font-semibold text-[#34434a]";
  return <main className="min-h-screen bg-[#f7f7f5] text-[#17232d]">
    <header className="border-b border-[#d9d2c2] bg-white"><div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-5 sm:px-8">
      <Link to="/" className="flex items-center gap-3"><img src="/brand/aurum-symbol.svg" alt="" width="38" height="38"/><span className="text-lg font-extrabold">AURUM<span className="text-[#ad8734]"> LAB</span></span></Link>
      <Link to="/precios" className="text-xs font-semibold text-[#806321]">Planes y precios</Link>
    </div></header>
    <section className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
      <p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#9a7833]">Atención al consumidor</p>
      <h1 className="mt-3 font-serif text-4xl font-semibold sm:text-5xl">Libro de Reclamaciones</h1>
      <p className="mt-5 text-sm leading-7 text-[#59666c]">Conforme a la normativa peruana de protección al consumidor. Completa este formulario para registrar una queja o reclamo relacionado con los servicios de AURUM LAB.</p>
      <div className="mt-7 rounded-2xl border border-[#e3ded3] bg-white p-5 text-sm leading-6 text-[#526067]">
        <p className="font-bold text-[#17232d]">FADILAB E.I.R.L. · RUC 20612717789</p>
        <p>Teléfono: +51 948 727 973</p><p>Correo: fabricaciondigital@hotmail.com</p>
        <p className="mt-2 text-xs">Un reclamo expresa disconformidad relacionada con el servicio; una queja expresa malestar respecto de la atención al público. El registro no limita el ejercicio de otros derechos.</p>
      </div>
      <form onSubmit={enviar} className="mt-7 space-y-5 rounded-2xl border border-[#e3ded3] bg-white p-5 shadow-sm sm:p-7">
        <fieldset><legend className="text-sm font-bold">Tipo de comunicación</legend><div className="mt-3 flex flex-wrap gap-5 text-sm"><label className="flex items-center gap-2"><input type="radio" name="tipo" checked={tipo==="reclamo"} onChange={()=>setTipo("reclamo")}/> Reclamo</label><label className="flex items-center gap-2"><input type="radio" name="tipo" checked={tipo==="queja"} onChange={()=>setTipo("queja")}/> Queja</label></div></fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={etiqueta}>Nombre completo *<input required className={campo} value={form.nombre} onChange={e=>actualizar("nombre",e.target.value)} maxLength={160}/></label>
          <label className={etiqueta}>DNI / CE / RUC *<input required className={campo} value={form.documento} onChange={e=>actualizar("documento",e.target.value)} maxLength={24}/></label>
          <label className={etiqueta}>Correo electrónico *<input required type="email" className={campo} value={form.email} onChange={e=>actualizar("email",e.target.value)} maxLength={254}/></label>
          <label className={etiqueta}>Teléfono<input className={campo} value={form.telefono} onChange={e=>actualizar("telefono",e.target.value)} maxLength={30}/></label>
        </div>
        <label className={etiqueta}>Domicilio<input className={campo} value={form.domicilio} onChange={e=>actualizar("domicilio",e.target.value)} maxLength={300}/></label>
        <label className={etiqueta}>Servicio contratado<input className={campo} value={form.servicio} onChange={e=>actualizar("servicio",e.target.value)} maxLength={160}/></label>
        <label className={etiqueta}>Detalle de los hechos y motivo *<textarea required rows={5} className={campo} value={form.detalle} onChange={e=>actualizar("detalle",e.target.value)} maxLength={5000}/></label>
        <label className={etiqueta}>Pedido del consumidor<textarea rows={3} className={campo} value={form.pedido} onChange={e=>actualizar("pedido",e.target.value)} maxLength={3000}/></label>
        <p className="text-xs leading-5 text-[#68747a]">Al enviar, declaras que la información proporcionada es correcta y autorizas su uso para gestionar esta comunicación conforme a nuestra <Link to="/privacidad" className="font-semibold text-[#8a6822] underline">Política de privacidad</Link>.</p>
        {mensaje && <div role="status" className="rounded-xl bg-[#f7f3e8] p-3 text-sm text-[#5e4a1b]">{mensaje}{codigo && <p className="mt-2 font-bold">Constancia: {codigo}</p>}</div>}
        <button type="submit" disabled={enviando} className="w-full rounded-xl bg-[#c6a45d] px-5 py-3 text-sm font-bold text-[#17232d] transition hover:bg-[#dec27e] disabled:opacity-60">{enviando ? "Registrando..." : "Enviar reclamación"}</button>
      </form>
      <p className="mt-5 text-xs leading-5 text-[#68747a]">FADILAB E.I.R.L. atenderá la comunicación dentro de los plazos previstos por la normativa vigente. Para consultas: fabricaciondigital@hotmail.com · +51 948 727 973.</p>
    </section>
    <footer className="border-t border-[#d9d2c2] bg-white"><nav className="mx-auto flex max-w-4xl flex-wrap gap-5 px-5 py-6 text-xs text-[#756b5b]"><Link to="/privacidad">Privacidad</Link><Link to="/terminos">Términos</Link><Link to="/reembolsos">Reembolsos</Link><Link to="/">Inicio</Link></nav></footer>
  </main>;
}
