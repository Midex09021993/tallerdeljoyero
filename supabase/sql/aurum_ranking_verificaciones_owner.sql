-- AURUM LAB · Administración de verificaciones del Ranking AURUM.
-- Este SQL debe ejecutarlo manualmente el propietario en Supabase SQL Editor.
-- Las operaciones quedan limitadas al usuario con rol dueno vinculado a FADILAB.
-- No se habilitan escrituras directas sobre la tabla desde el navegador.

begin;

alter table public.directorio_ranking_verificaciones
  add column if not exists estado text not null default 'pendiente';

alter table public.directorio_ranking_verificaciones
  drop constraint if exists directorio_ranking_verificaciones_estado_check;

alter table public.directorio_ranking_verificaciones
  add constraint directorio_ranking_verificaciones_estado_check
  check (estado in ('pendiente','verificado','rechazado'));

create or replace function public.owner_listar_verificaciones_directorio()
returns table (
  participante_id uuid,
  nombre text,
  tipo text,
  ciudad text,
  pais text,
  estado text,
  tipo_verificacion text,
  observaciones text,
  verificado_en timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if not public.has_role(auth.uid(), 'dueno'::public.app_role)
     or not (
       exists (
         select 1
         from public.participante_cuentas pc
         join public.ecosistema_participantes ep on ep.id = pc.participante_id
         where pc.user_id = auth.uid()
           and pc.estado = 'activo'
           and lower(btrim(ep.nombre)) = 'fadilab'
       )
       or exists (
         select 1
         from public.profiles pr
         join public.ecosistema_participantes ep on ep.id = pr.participante_id
         where pr.id = auth.uid()
           and lower(btrim(ep.nombre)) = 'fadilab'
       )
     ) then
    raise exception 'No tienes autorización para administrar las verificaciones de AURUM LAB.'
      using errcode = '42501';
  end if;

  return query
  select
    d.participante_id,
    coalesce(nullif(btrim(d.identidad_nombre), ''), d.nombre)::text,
    d.tipo::text,
    d.identidad_ciudad::text,
    d.identidad_pais::text,
    coalesce(v.estado, case when coalesce(v.verificado, false) then 'verificado' else 'pendiente' end)::text,
    v.tipo_verificacion::text,
    v.observaciones::text,
    v.verificado_en
  from public.obtener_directorio_comunidad_publica_ranking() d
  left join public.directorio_ranking_verificaciones v
    on v.participante_id = d.participante_id
  order by
    case coalesce(v.estado, case when coalesce(v.verificado, false) then 'verificado' else 'pendiente' end)
      when 'pendiente' then 0 when 'verificado' then 1 else 2 end,
    coalesce(nullif(btrim(d.identidad_nombre), ''), d.nombre);
end;
$function$;

create or replace function public.owner_actualizar_verificacion_directorio(
  p_participante_id uuid,
  p_estado text,
  p_tipo_verificacion text default 'manual',
  p_observaciones text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not public.has_role(auth.uid(), 'dueno'::public.app_role)
     or not (
       exists (
         select 1
         from public.participante_cuentas pc
         join public.ecosistema_participantes ep on ep.id = pc.participante_id
         where pc.user_id = auth.uid()
           and pc.estado = 'activo'
           and lower(btrim(ep.nombre)) = 'fadilab'
       )
       or exists (
         select 1
         from public.profiles pr
         join public.ecosistema_participantes ep on ep.id = pr.participante_id
         where pr.id = auth.uid()
           and lower(btrim(ep.nombre)) = 'fadilab'
       )
     ) then
    raise exception 'No tienes autorización para modificar verificaciones de AURUM LAB.'
      using errcode = '42501';
  end if;

  if p_estado not in ('pendiente','verificado','rechazado') then
    raise exception 'Estado de verificación no válido.' using errcode = '22023';
  end if;

  if p_tipo_verificacion not in ('identidad','negocio','documentacion','manual','otro') then
    raise exception 'Tipo de verificación no válido.' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.obtener_directorio_comunidad_publica_ranking() d
    where d.participante_id = p_participante_id
  ) then
    raise exception 'La joyería o taller no está disponible en el directorio público.'
      using errcode = 'P0002';
  end if;

  insert into public.directorio_ranking_verificaciones (
    participante_id,
    estado,
    verificado,
    tipo_verificacion,
    observaciones,
    verificado_por,
    verificado_en,
    actualizado_en
  )
  values (
    p_participante_id,
    p_estado,
    p_estado = 'verificado',
    p_tipo_verificacion,
    nullif(btrim(coalesce(p_observaciones, '')), ''),
    auth.uid(),
    case when p_estado = 'verificado' then now() else null end,
    now()
  )
  on conflict (participante_id) do update
  set estado = excluded.estado,
      verificado = excluded.verificado,
      tipo_verificacion = excluded.tipo_verificacion,
      observaciones = excluded.observaciones,
      verificado_por = excluded.verificado_por,
      verificado_en = excluded.verificado_en,
      actualizado_en = now();

  return true;
end;
$function$;

revoke all on function public.owner_listar_verificaciones_directorio() from public, anon;
revoke all on function public.owner_actualizar_verificacion_directorio(uuid,text,text,text) from public, anon;
grant execute on function public.owner_listar_verificaciones_directorio() to authenticated;
grant execute on function public.owner_actualizar_verificacion_directorio(uuid,text,text,text) to authenticated;

notify pgrst, 'reload schema';

commit;

-- Comprobación después de ejecutar:
-- select * from public.owner_listar_verificaciones_directorio();
