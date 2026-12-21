-- AURUM LAB · Valoraciones públicas de catálogos
-- EJECUCIÓN MANUAL por el propietario en Supabase SQL Editor.
-- Una valoración por visitante/catálogo. Las opiniones quedan pendientes
-- de moderación y no se exponen públicamente con esta migración.

begin;

create table if not exists public.aurum_directorio_valoraciones (
  id uuid primary key default gen_random_uuid(),
  participante_id uuid not null references public.ecosistema_participantes(id) on delete cascade,
  visitante_key uuid not null,
  puntuacion smallint not null check (puntuacion between 1 and 5),
  opinion text not null default '',
  estado_revision text not null default 'pendiente'
    check (estado_revision in ('pendiente','aprobada','rechazada')),
  created_at timestamptz not null default now(),
  constraint aurum_directorio_valoracion_visitante_uq unique (participante_id, visitante_key),
  constraint aurum_directorio_valoracion_opinion_chk check (char_length(opinion) <= 500)
);

create index if not exists aurum_directorio_valoraciones_participante_fecha_idx
  on public.aurum_directorio_valoraciones(participante_id, created_at desc);

alter table public.aurum_directorio_valoraciones enable row level security;
revoke all on public.aurum_directorio_valoraciones from anon, authenticated;

create or replace function public.aurum_directorio_enviar_valoracion(
  _slug text,
  _visitante_key uuid,
  _puntuacion integer,
  _opinion text default ''
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_participante_id uuid;
  v_uid uuid := auth.uid();
  v_insertadas integer := 0;
  v_opinion text := left(btrim(coalesce(_opinion, '')), 500);
begin
  if _visitante_key is null
     or nullif(btrim(_slug), '') is null
     or _puntuacion is null
     or _puntuacion < 1
     or _puntuacion > 5 then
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

  -- Evita que una cuenta vinculada a la joyería valore su propio catálogo.
  if v_uid is not null and exists (
    select 1
    from public.participante_cuentas pc
    where pc.participante_id = v_participante_id
      and pc.user_id = v_uid
      and pc.estado = 'activo'
  ) then
    return false;
  end if;

  -- La interacción existente alimenta el contador agregado del Directorio.
  insert into public.aurum_directorio_interacciones
    (participante_id, tipo, visitante_key, dia_utc)
  values
    (v_participante_id, 'valoracion', _visitante_key, (now() at time zone 'utc')::date)
  on conflict do nothing;

  get diagnostics v_insertadas = row_count;
  if v_insertadas = 0 then return false; end if;

  insert into public.aurum_directorio_valoraciones
    (participante_id, visitante_key, puntuacion, opinion)
  values
    (v_participante_id, _visitante_key, _puntuacion::smallint, v_opinion);

  return true;
end;
$function$;

revoke all on function public.aurum_directorio_enviar_valoracion(text,uuid,integer,text) from public;
grant execute on function public.aurum_directorio_enviar_valoracion(text,uuid,integer,text) to anon, authenticated;

comment on table public.aurum_directorio_valoraciones is
  'Valoraciones por visitante y catálogo. Las opiniones requieren moderación antes de publicarse.';
comment on function public.aurum_directorio_enviar_valoracion(text,uuid,integer,text) is
  'Registra una puntuación de 1 a 5 y una opinión opcional de hasta 500 caracteres. Una por visitante/catálogo; excluye cuentas vinculadas al catálogo.';

notify pgrst, 'reload schema';
commit;

-- Verificación:
-- select participante_id, puntuacion, opinion, estado_revision, created_at
-- from public.aurum_directorio_valoraciones
-- order by created_at desc
-- limit 50;
