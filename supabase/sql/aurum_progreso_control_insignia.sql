-- AURUM PROGRESO: control seguro de publicación de insignia.
-- Ejecutar manualmente después de aurum_progreso_insignias_publicas.sql.

begin;

create or replace function public.aurum_progreso_configurar_insignia_publica(_mostrar boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_participante_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión para cambiar la visibilidad de la insignia.';
  end if;

  if not exists (
    select 1
    from public.user_roles ur
    where ur.user_id = auth.uid()
      and ur.role::text in ('dueno', 'gerente')
  ) then
    raise exception 'Solo el dueño o gerente de la joyería puede cambiar la insignia pública.';
  end if;

  select pc.participante_id
    into v_participante_id
  from public.participante_cuentas pc
  where pc.user_id = auth.uid()
    and pc.estado = 'activo'
  order by pc.created_at asc
  limit 1;

  if v_participante_id is null then
    select p.participante_id
      into v_participante_id
    from public.profiles p
    where p.id = auth.uid()
    limit 1;
  end if;

  if v_participante_id is null then
    raise exception 'No se encontró una joyería vinculada a esta cuenta.';
  end if;

  update public.aurum_progreso_perfiles
  set mostrar_insignia_publica = coalesce(_mostrar, false),
      actualizado_en = now()
  where participante_id = v_participante_id;

  if not found then
    raise exception 'La joyería todavía no tiene un perfil de AURUM PROGRESO.';
  end if;

  return coalesce(_mostrar, false);
end;
$function$;

revoke all on function public.aurum_progreso_configurar_insignia_publica(boolean) from public;
grant execute on function public.aurum_progreso_configurar_insignia_publica(boolean) to authenticated;

comment on function public.aurum_progreso_configurar_insignia_publica(boolean)
  is 'Permite al dueño o gerente vinculado activar u ocultar la insignia pública de su joyería.';

notify pgrst, 'reload schema';

commit;
