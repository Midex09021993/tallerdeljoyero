-- Resultados comerciales para solicitudes de demostración.
-- Ejecutar manualmente en Supabase/Lovable Cloud antes de usar los nuevos estados.

begin;

alter table public.solicitudes_demo
  drop constraint if exists solicitudes_demo_estado_check;

alter table public.solicitudes_demo
  add constraint solicitudes_demo_estado_check
  check (estado in (
    'pendiente',
    'contactado',
    'demo_agendada',
    'atendida',
    'no_atendida',
    'sin_respuesta',
    'cerrado'
  ));

create or replace function public.agenda_actualizar_solicitud_demo(
  _solicitud_id uuid,
  _estado text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.agenda_es_administrador() then
    raise exception using
      errcode = '42501',
      message = 'Sólo el administrador de FADILAB puede actualizar solicitudes.';
  end if;

  if _estado not in (
    'pendiente',
    'contactado',
    'demo_agendada',
    'atendida',
    'no_atendida',
    'sin_respuesta',
    'cerrado'
  ) then
    raise exception using
      errcode = '22023',
      message = 'Estado de solicitud no válido.';
  end if;

  update public.solicitudes_demo
  set estado = _estado
  where id = _solicitud_id;

  if not found then
    raise exception using
      errcode = 'P0002',
      message = 'No se encontró la solicitud de demostración.';
  end if;
end;
$$;

revoke all on function public.agenda_actualizar_solicitud_demo(uuid, text)
from public, anon;

grant execute on function public.agenda_actualizar_solicitud_demo(uuid, text)
to authenticated;

notify pgrst, 'reload schema';

commit;
