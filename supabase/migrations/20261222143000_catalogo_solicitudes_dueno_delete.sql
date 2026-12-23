-- Permitir que el dueño gestione y elimine solicitudes de catálogo
-- de participantes a los que tiene acceso, incluido el dueño FADILAB.
-- Aplicar manualmente en Supabase SQL Editor.

begin;

drop policy if exists catalogo_solicitudes_admin_delete
  on public.catalogo_solicitudes_cotizacion;

create policy catalogo_solicitudes_admin_delete
on public.catalogo_solicitudes_cotizacion
for delete to authenticated
using (
  public.tiene_participante(auth.uid(), participante_id)
  or public.es_dueno_fadilab(auth.uid())
);

commit;
