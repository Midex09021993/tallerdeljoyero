-- AURUM LAB · Me gusta reversible del catálogo público
-- EJECUCIÓN MANUAL por el propietario en Supabase SQL Editor.
-- Devuelve true si el visitante queda con Me gusta activo; false si lo retira.

begin;

create or replace function public.aurum_directorio_toggle_me_gusta(
  _slug text,
  _visitante_key uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_participante_id uuid;
  v_uid uuid := auth.uid();
  v_activo boolean;
begin
  if _visitante_key is null or nullif(btrim(_slug), '') is null then
    return false;
  end if;

  select c.participante_id
    into v_participante_id
  from public.catalogo_configuracion c
  join public.ecosistema_participantes ep on ep.id = c.participante_id
  where lower(btrim(c.slug)) = lower(btrim(_slug))
    and c.visible = true
    and ep.estado = 'activo'
  limit 1;

  if v_participante_id is null then return false; end if;

  if v_uid is not null and exists (
    select 1
    from public.participante_cuentas pc
    where pc.participante_id = v_participante_id
      and pc.user_id = v_uid
      and pc.estado = 'activo'
  ) then
    return false;
  end if;

  delete from public.aurum_directorio_interacciones
  where participante_id = v_participante_id
    and visitante_key = _visitante_key
    and tipo = 'me_gusta';

  if found then
    return false;
  end if;

  insert into public.aurum_directorio_interacciones
    (participante_id, tipo, visitante_key, dia_utc)
  values
    (v_participante_id, 'me_gusta', _visitante_key, (now() at time zone 'utc')::date)
  on conflict do nothing;

  select exists (
    select 1 from public.aurum_directorio_interacciones
    where participante_id = v_participante_id
      and visitante_key = _visitante_key
      and tipo = 'me_gusta'
  ) into v_activo;

  return v_activo;
end;
$function$;

revoke all on function public.aurum_directorio_toggle_me_gusta(text,uuid) from public;
grant execute on function public.aurum_directorio_toggle_me_gusta(text,uuid) to anon, authenticated;

comment on function public.aurum_directorio_toggle_me_gusta(text,uuid) is
  'Alterna el Me gusta de un visitante para un catálogo público y devuelve el estado final.';

notify pgrst, 'reload schema';
commit;

-- Verificación manual:
-- select public.aurum_directorio_toggle_me_gusta('slug-del-catalogo', 'UUID-DEL-VISITANTE');
