-- AURUM LAB · Métricas públicas del Directorio
-- EJECUCIÓN MANUAL por el propietario en Supabase SQL Editor.
-- Registra vistas únicas diarias, me gusta únicos, compartidos diarios y valoraciones.
-- Los contadores se agregan por catálogo y nunca exponen la identidad de visitantes.

begin;

create table if not exists public.aurum_directorio_interacciones (
  id uuid primary key default gen_random_uuid(),
  participante_id uuid not null references public.ecosistema_participantes(id) on delete cascade,
  tipo text not null check (tipo in ('visita','me_gusta','compartir','valoracion')),
  visitante_key uuid not null,
  dia_utc date not null default ((now() at time zone 'utc')::date),
  created_at timestamptz not null default now()
);

-- Una vista y un compartir por visitante/catálogo/día.
create unique index if not exists aurum_directorio_visita_diaria_uidx
  on public.aurum_directorio_interacciones(participante_id, visitante_key, dia_utc)
  where tipo = 'visita';

create unique index if not exists aurum_directorio_compartir_diario_uidx
  on public.aurum_directorio_interacciones(participante_id, visitante_key, dia_utc)
  where tipo = 'compartir';

-- Un me gusta y una valoración por visitante y catálogo.
create unique index if not exists aurum_directorio_me_gusta_uidx
  on public.aurum_directorio_interacciones(participante_id, visitante_key)
  where tipo = 'me_gusta';

create unique index if not exists aurum_directorio_valoracion_uidx
  on public.aurum_directorio_interacciones(participante_id, visitante_key)
  where tipo = 'valoracion';

create index if not exists aurum_directorio_interacciones_participante_tipo_idx
  on public.aurum_directorio_interacciones(participante_id, tipo, created_at desc);

alter table public.aurum_directorio_interacciones enable row level security;
revoke all on public.aurum_directorio_interacciones from anon, authenticated;

-- El slug se resuelve en el servidor. El cliente no puede enviar participante_id.
create or replace function public.aurum_directorio_registrar_evento(
  _slug text,
  _visitante_key uuid,
  _tipo text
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
begin
  if _visitante_key is null
     or nullif(btrim(_slug), '') is null
     or _tipo not in ('visita','me_gusta','compartir','valoracion') then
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

  -- Las cuentas vinculadas a la joyería no pueden inflar sus propias métricas.
  if v_uid is not null and exists (
    select 1
    from public.participante_cuentas pc
    where pc.participante_id = v_participante_id
      and pc.user_id = v_uid
      and pc.estado = 'activo'
  ) then
    return false;
  end if;

  insert into public.aurum_directorio_interacciones
    (participante_id, tipo, visitante_key, dia_utc)
  values
    (v_participante_id, _tipo, _visitante_key, (now() at time zone 'utc')::date)
  on conflict do nothing;

  get diagnostics v_insertadas = row_count;
  return v_insertadas = 1;
end;
$function$;

revoke all on function public.aurum_directorio_registrar_evento(text,uuid,text) from public;
grant execute on function public.aurum_directorio_registrar_evento(text,uuid,text) to anon, authenticated;

-- Resumen agregado para las tarjetas públicas del Directorio.
create or replace function public.aurum_directorio_metricas_publicas()
returns table (
  participante_id uuid,
  vistas bigint,
  me_gusta bigint,
  compartidos bigint,
  valoraciones bigint
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    c.participante_id,
    count(i.id) filter (where i.tipo = 'visita')::bigint as vistas,
    count(i.id) filter (where i.tipo = 'me_gusta')::bigint as me_gusta,
    count(i.id) filter (where i.tipo = 'compartir')::bigint as compartidos,
    count(i.id) filter (where i.tipo = 'valoracion')::bigint as valoraciones
  from public.catalogo_configuracion c
  join public.ecosistema_participantes ep on ep.id = c.participante_id
  left join public.aurum_directorio_interacciones i on i.participante_id = c.participante_id
  where c.visible = true
    and ep.estado = 'activo'
    and coalesce(ep.comunidad_visible, true)
  group by c.participante_id;
$function$;

revoke all on function public.aurum_directorio_metricas_publicas() from public;
grant execute on function public.aurum_directorio_metricas_publicas() to anon, authenticated;

comment on table public.aurum_directorio_interacciones is
  'Métricas agregadas de popularidad por catálogo: vistas, me gusta, compartidos y valoraciones.';
comment on function public.aurum_directorio_registrar_evento(text,uuid,text) is
  'Registra interacciones por slug y deduplica por visitante. Excluye cuentas vinculadas al propio catálogo.';
comment on function public.aurum_directorio_metricas_publicas() is
  'Devuelve conteos públicos agregados por catálogo, sin información personal de visitantes.';

notify pgrst, 'reload schema';
commit;

-- Verificación:
-- select * from public.aurum_directorio_metricas_publicas() order by vistas desc;
