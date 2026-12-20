import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Globe2, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Props = {
  open: boolean;
  participanteId: string;
  onClose: () => void;
};

function normalizarDominio(value: string) {
  let candidate = value.trim().toLowerCase();
  if (!candidate) return "";
  try {
    if (candidate.includes("://")) candidate = new URL(candidate).hostname;
  } catch {
    return "";
  }
  candidate = candidate.replace(/^www\./, "").replace(/\.$/, "");
  return /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(candidate)
    ? candidate
    : "";
}

export function AurumStoresSolicitudIntegracionDialog({ open, participanteId, onClose }: Props) {
  const queryClient = useQueryClient();
  const [dominio, setDominio] = useState("");
  const [urlDestino, setUrlDestino] = useState("");
  const [plataforma, setPlataforma] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enviar = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (guardando) return;
    const dominioNormalizado = normalizarDominio(dominio);
    if (!dominioNormalizado) {
      setError("Escribe un dominio válido, por ejemplo tujoyeria.com.");
      return;
    }
    let destino: string | null = null;
    if (urlDestino.trim()) {
      try {
        const parsed = new URL(urlDestino.trim());
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error();
        if (parsed.hostname.replace(/^www\./, "") !== dominioNormalizado) throw new Error();
        destino = parsed.toString();
      } catch {
        setError("La URL de destino debe usar http o https y pertenecer al dominio indicado.");
        return;
      }
    }

    setGuardando(true);
    setError(null);
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) throw new Error("Tu sesión expiró. Vuelve a iniciar sesión.");
      const { error: insertError } = await supabase.from("catalogo_solicitudes_integracion").insert({
        participante_id: participanteId,
        dominio: dominioNormalizado,
        url_destino: destino,
        plataforma: plataforma.trim() || null,
        solicitado_por: auth.user.id,
      });
      if (insertError) {
        if (insertError.code === "42P01" || insertError.code === "PGRST205") {
          throw new Error("La solicitud todavía no está habilitada. El propietario de AURUM LAB debe aplicar primero la migración SQL.");
        }
        throw insertError;
      }
      toast.success("Solicitud enviada. AURUM LAB revisará los datos y se pondrá en contacto contigo.");
      setDominio("");
      setUrlDestino("");
      setPlataforma("");
      await queryClient.invalidateQueries({ queryKey: ["aurum-stores-integraciones-owner"] });
      onClose();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "No se pudo enviar la solicitud.";
      setError(message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next && !guardando) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Globe2 className="size-5 text-gold" /> Integrar mi catálogo en mi web</DialogTitle>
          <DialogDescription>
            Solicita la instalación del catálogo de tu joyería dentro de tu sitio web actual. El equipo de AURUM LAB revisará el dominio y coordinará contigo la instalación.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => void enviar(event)} className="space-y-4">
          <label className="grid gap-1.5 text-sm font-medium">
            Dominio de tu web
            <input required value={dominio} onChange={(event) => setDominio(event.target.value)} placeholder="tujoyeria.com" autoComplete="url" className="h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal" />
            <span className="text-xs font-normal text-muted-foreground">Sin rutas ni parámetros. Ejemplo: tujoyeria.com.</span>
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Página donde deseas mostrar el catálogo (opcional)
            <input value={urlDestino} onChange={(event) => setUrlDestino(event.target.value)} placeholder="https://tujoyeria.com/catalogo" className="h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal" />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Plataforma de tu web (opcional)
            <select value={plataforma} onChange={(event) => setPlataforma(event.target.value)} className="h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal">
              <option value="">Seleccionar después</option>
              <option value="WordPress">WordPress</option>
              <option value="Shopify">Shopify</option>
              <option value="Wix">Wix</option>
              <option value="Tiendanube">Tiendanube</option>
              <option value="Desarrollo propio">Desarrollo propio</option>
              <option value="Otra">Otra</option>
            </select>
          </label>
          <div className="rounded-xl border border-gold/20 bg-gold/5 p-3 text-xs leading-relaxed text-muted-foreground">
            La instalación tiene un pago único de US$35. No incluye mensualidad adicional. No compartas contraseñas en este formulario; coordinaremos los accesos técnicos necesarios de forma segura.
          </div>
          {error ? <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-xs text-destructive">{error}</p> : null}
          <DialogFooter>
            <button type="button" onClick={onClose} disabled={guardando} className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold disabled:opacity-50">Cancelar</button>
            <button type="submit" disabled={guardando} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gold px-4 py-2.5 text-sm font-semibold text-gold-foreground disabled:opacity-50">
              {guardando ? <LoaderCircle className="size-4 animate-spin" /> : null}
              {guardando ? "Enviando…" : "Enviar solicitud"}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
