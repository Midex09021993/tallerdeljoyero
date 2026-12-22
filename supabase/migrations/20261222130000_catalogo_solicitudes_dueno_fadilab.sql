-- Autorizar al dueño vinculado a FADILAB a gestionar solicitudes
-- de catálogo de todos los participantes activos del ecosistema.
-- Aplicar manualmente en Supabase SQL Editor. No ejecutar desde la app.

begin;

create or replace function public.es_dueno_fadilab(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    _user_id = auth.uid()
    and public.has_role(auth.uid(), 'dueno'::app_role)
    and exists (
      select 1
      from public.participante_cuentas pc
      join public.ecosistema_participantes ep
        on ep.id = pc.participante_id
      where pc.user_id = auth.uid()
        and pc.estado = 'activo'
        and ep.estado = 'activo'
        and lower(trim(ep.nombre)) = 'fadilab'
    );
$$;

revoke all on function public.es_dueno_fadilab(uuid) from public;
grant execute on function public.es_dueno_fadilab(uuid) to authenticated;

drop policy if exists catalogo_solicitudes_admin_select
  on public.catalogo_solicitudes_cotizacion;
create policy catalogo_solicitudes_admin_select
on public.catalogo_solicitudes_cotizacion
for select to authenticated
using (
  public.tiene_participante(auth.uid(), participante_id)
  or public.es_dueno_fadilab(auth.uid())
);

drop policy if exists catalogo_solicitudes_admin_update
  on public.catalogo_solicitudes_cotizacion;
create policy catalogo_solicitudes_admin_update
on public.catalogo_solicitudes_cotizacion
for update to authenticated
using (
  public.tiene_participante(auth.uid(), participante_id)
  or public.es_dueno_fadilab(auth.uid())
)
with check (
  public.tiene_participante(auth.uid(), participante_id)
  or public.es_dueno_fadilab(auth.uid())
);

commit;

-- Verificación: debe devolver true para el dueño de FADILAB.
select public.es_dueno_fadilab(auth.uid()) as es_dueno_fadilab;
