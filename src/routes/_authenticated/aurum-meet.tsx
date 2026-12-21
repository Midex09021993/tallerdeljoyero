import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Copy, ExternalLink, Video, VideoOff } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/aurum-meet")({
  head: () => ({
    meta: [
      { title: "AURUM MEET — Videoconferencias | AURUM LAB" },
      { name: "description", content: "Crea salas de videoconferencia para reuniones, asesorías y clases en AURUM LAB." },
    ],
  }),
  component: AurumMeetPage,
});

function crearNombreSala() {
  const codigo = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().replace(/-/g, "").slice(0, 12)
    : Math.random().toString(36).slice(2, 14);
  return `AURUMLAB-${codigo}`;
}

function AurumMeetPage() {
  const [sala, setSala] = useState("");
  const [salaActiva, setSalaActiva] = useState("");

  const iniciarSala = () => {
    const nombre = sala.trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
    if (nombre.length < 4) {
      toast.error("El nombre de la sala debe tener al menos 4 caracteres.");
      return;
    }
    setSalaActiva(nombre);
  };

  const copiarEnlace = async () => {
    if (!salaActiva) return;
    const enlace = `https://meet.jit.si/${encodeURIComponent(salaActiva)}`;
    try {
      await navigator.clipboard.writeText(enlace);
      toast.success("Enlace de reunión copiado.");
    } catch {
      toast.error("No se pudo copiar el enlace. Puedes copiarlo desde la barra del navegador de la reunión.");
    }
  };

  return (
    <AppShell titulo="AURUM MEET" subtitulo="Videoconferencias integradas en AURUM LAB">
      <main className="mx-auto w-full max-w-7xl space-y-5 p-3 sm:p-6">
        <section className="rounded-2xl border border-[#e7dfcf] bg-gradient-to-br from-white via-[#fffdf8] to-[#f7f3e9] p-5 shadow-sm sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-2xl">
              <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-[#f5edda] px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#80652e]">
                <Video className="h-3.5 w-3.5" /> Reuniones en vivo
              </div>
              <h1 className="text-2xl font-semibold tracking-tight text-[#182838] sm:text-3xl">Conecta tu taller en tiempo real</h1>
              <p className="mt-2 text-sm leading-6 text-slate-600">Crea una sala para reunirte con clientes, joyeros o alumnos. Puedes activar cámara y micrófono, conversar y compartir tu pantalla.</p>
            </div>
            <div className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#f5edda] text-[#9a7418] sm:flex">
              <Video className="h-8 w-8" />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="min-w-0 flex-1 text-sm font-medium text-[#182838]">
              Nombre de la sala
              <input
                value={sala}
                onChange={(event) => setSala(event.target.value)}
                onKeyDown={(event) => { if (event.key === "Enter") iniciarSala(); }}
                placeholder="Ej. reunion-joyas-bolivar"
                maxLength={64}
                className="mt-2 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm outline-none transition focus:border-[#c5a36b] focus:ring-2 focus:ring-[#c5a36b]/20"
              />
            </label>
            <button type="button" onClick={() => setSala(crearNombreSala())} className="h-11 rounded-xl border border-[#d8c69f] px-4 text-sm font-semibold text-[#72591f] transition hover:bg-[#fff9e8]">
              Generar sala privada
            </button>
            <button type="button" onClick={iniciarSala} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#c5a36b] px-5 text-sm font-semibold text-[#172838] shadow-sm transition hover:bg-[#d6b982]">
              <Video className="h-4 w-4" /> {salaActiva ? "Cambiar de sala" : "Iniciar reunión"}
            </button>
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-500">El nombre de sala distingue mayúsculas y minúsculas. Para reducir coincidencias, utiliza el generador y comparte el enlace solo con los invitados.</p>
        </section>

        {salaActiva ? (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-[#111827] shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 text-white">
              <div className="min-w-0">
                <p className="text-xs text-slate-400">Sala activa</p>
                <p className="truncate text-sm font-semibold">{salaActiva}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={copiarEnlace} className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold hover:bg-white/10">
                  <Copy className="h-3.5 w-3.5" /> Copiar invitación
                </button>
                <a href={`https://meet.jit.si/${encodeURIComponent(salaActiva)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold hover:bg-white/10">
                  <ExternalLink className="h-3.5 w-3.5" /> Abrir aparte
                </a>
                <button type="button" onClick={() => setSalaActiva("")} className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/15">
                  <VideoOff className="h-3.5 w-3.5" /> Cerrar vista
                </button>
              </div>
            </div>
            <iframe
              key={salaActiva}
              title={`Reunión AURUM MEET: ${salaActiva}`}
              src={`https://meet.jit.si/${encodeURIComponent(salaActiva)}#config.prejoinPageEnabled=true`}
              allow="camera; microphone; display-capture; autoplay; clipboard-write; fullscreen"
              referrerPolicy="strict-origin-when-cross-origin"
              className="h-[72vh] min-h-[520px] w-full border-0 bg-[#111827]"
            />
          </section>
        ) : (
          <section className="grid gap-4 sm:grid-cols-3">
            {[
              { title: "Asesorías", description: "Conversa con clientes y presenta propuestas." },
              { title: "Clases en vivo", description: "Acompaña sesiones de formación y demostraciones." },
              { title: "Diseño colaborativo", description: "Comparte pantalla para revisar modelos y proyectos." },
            ].map((item) => (
              <article key={item.title} className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="font-semibold text-[#182838]">{item.title}</h2>
                <p className="mt-1 text-sm leading-6 text-slate-600">{item.description}</p>
              </article>
            ))}
          </section>
        )}

        <p className="text-xs leading-5 text-slate-500">Servicio de videoconferencia proporcionado por meet.jit.si. En esta primera versión, las salas no tienen autenticación propia de AURUM LAB: cualquier persona que conozca el nombre de la sala podría intentar entrar. No compartas nombres predecibles ni información sensible.</p>
      </main>
    </AppShell>
  );
}
