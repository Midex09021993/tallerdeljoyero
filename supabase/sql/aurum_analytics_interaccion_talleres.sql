-- ============================================================
-- AURUM LAB · ANALÍTICA DE INTERACCIÓN POR TALLER
-- Ejecutar manualmente en Supabase SQL Editor (administrado por el propietario).
-- No modifica datos comerciales ni registra IP, correo o contenido de archivos.
-- ============================================================

begin;

create table if not exists public.aurum_taller_activity_events (
  id uuid primary key default gen_random_uuid(),
  participante_id uuid not null references public.ecosistema_participantes(id) on delete cascade,
  actor_user_id uuid not null references auth.users(id) on delete cascade,
  event_name text not null check (event_name in (
    'page_view',
    'tool_opened',
    'render_opened',
    'catalog_opened',
    'product_viewed',
    'whatsapp_clicked',
    'access_request_submitted',
    'contact_submitted',
    'registration_completed',
    'login_completed'
  )),
  path text not null check (char_length(path) between 1 and 500),
  tool_id text null check (tool_id is null or char_length(tool_id) <= 120),
  created_at timestamptz not null default now()
);

create index if not exists aurum_taller_activity_participante_fecha_idx
  on public.aurum_taller_activity_events (participante_id, created_at desc);

create index if not exists aurum_taller_activity_actor_fecha_idx
  on public.aurum_taller_activity_events (actor_user_id, created_at desc);

alter table public.aurum_taller_activity_events enable row level security;
revoke all on public.aurum_taller_activity_events from public, anon, authenticated, service_role;

-- El cliente no puede elegir libremente a qué taller atribuir actividad.
-- La función resuelve el participante desde la sesión autenticada y valida
-- que la cuenta tenga una vinculación activa con una organización integrada.
create or replace function public.aurum_registrar_actividad_taller(
  _evento text,
  _ruta text,
  _tool_id text default null
)
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $function$
declare
  v_uid uuid := auth.uid();
  v_participante_id uuid;
  v_evento text := lower(coalesce(_evento, ''));
  v_ruta text := left(coalesce(nullif(btrim(_ruta), ''), '/'), 500);
  v_tool_id text := nullif(left(btrim(coalesce(_tool_id, '')), 120), '');
begin
  if v_uid is null then
    return false;
  end if;

  if v_evento not in (
    'page_view',
    'tool_opened',
    'render_opened',
    'catalog_opened',
    'product_viewed',
    'whatsapp_clicked',
    'access_request_submitted',
    'contact_submitted',
    'registration_completed',
    'login_completed'
  ) then
    return false;
  end if;

  -- Prioriza el participante explícito del perfil si sigue activo y la cuenta
  -- conserva su vínculo. Si no, usa la primera vinculación activa registrada.
  select ep.id
    into v_participante_id
  from public.profiles p
  join public.ecosistema_participantes ep
    on ep.id = p.participante_id
  where p.id = v_uid
    and ep.tipo_participante = 'organizacion'
    and ep.sede_id is not null
    and ep.estado = 'activo'
    and exists (
      select 1
      from public.participante_cuentas pc
      where pc.user_id = v_uid
        and pc.participante_id = ep.id
        and pc.estado = 'activo'
    )
  limit 1;

  if v_participante_id is null then
    select ep.id
      into v_participante_id
    from public.participante_cuentas pc
    join public.ecosistema_participantes ep
      on ep.id = pc.participante_id
    where pc.user_id = v_uid
      and pc.estado = 'activo'
      and ep.tipo_participante = 'organizacion'
      and ep.sede_id is not null
      and ep.estado = 'activo'
    order by pc.created_at asc
    limit 1;
  end if;

  if v_participante_id is null then
    return false;
  end if;

  insert into public.aurum_taller_activity_events (
    participante_id, actor_user_id, event_name, path, tool_id
  ) values (
    v_participante_id, v_uid, v_evento, v_ruta, v_tool_id
  );

  return true;
end;
$function$;

revoke all on function public.aurum_registrar_actividad_taller(text, text, text)
  from public, anon;
grant execute on function public.aurum_registrar_actividad_taller(text, text, text)
  to authenticated;

-- Resumen administrativo: solo Dueño general. No devuelve correos ni nombres
-- de trabajadores; únicamente métricas agregadas por organización.
create or replace function public.aurum_analitica_interaccion_talleres(_dias integer default 30)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $function$
declare
  v_dias integer := greatest(1, least(coalesce(_dias, 30), 365));
  v_desde timestamptz := now() - make_interval(days => greatest(1, least(coalesce(_dias, 30), 365)));
  v_inicio_hoy timestamptz :=
    (((now() at time zone 'America/Lima')::date)::timestamp at time zone 'America/Lima');
  v_total_talleres integer := 0;
  v_talleres_activos integer := 0;
  v_talleres_hoy integer := 0;
  v_talleres_sin_actividad integer := 0;
  v_visitas_anonimas bigint := 0;
  v_sesiones_anonimas bigint := 0;
  v_interacciones_anonimas bigint := 0;
  v_contactos_anonimos bigint := 0;
  v_lista jsonb := '[]'::jsonb;
begin
  if auth.uid() is null
     or not public.has_role(auth.uid(), 'dueno'::public.app_role) then
    raise exception 'No autorizado para consultar la analítica de talleres'
      using errcode = '42501';
  end if;

  select count(*)::integer
    into v_total_talleres
  from public.ecosistema_participantes ep
  where ep.tipo_participante = 'organizacion'
    and ep.sede_id is not null
    and ep.estado = 'activo';

  select
    count(*) filter (where actividad.ultima_actividad >= v_desde)::integer,
    count(*) filter (where actividad.ultima_actividad >= v_inicio_hoy)::integer,
    count(*) filter (where actividad.ultima_actividad is null or actividad.ultima_actividad < v_desde)::integer
  into v_talleres_activos, v_talleres_hoy, v_talleres_sin_actividad
  from public.ecosistema_participantes ep
  left join lateral (
    select max(e.created_at) as ultima_actividad
    from public.aurum_taller_activity_events e
    where e.participante_id = ep.id
  ) actividad on true
  where ep.tipo_participante = 'organizacion'
    and ep.sede_id is not null
    and ep.estado = 'activo';

  -- Prospectos anónimos: se cuentan únicamente eventos registrados como
  -- audience=anonymous desde la instrumentación nueva. No se intenta inferir
  -- ni reclasificar el histórico anterior, que no guardaba esta dimensión.
  select
    count(*) filter (where event_name = 'page_view')::bigint,
    count(distinct session_id)::bigint,
    count(*) filter (where event_name <> 'page_view')::bigint,
    count(*) filter (where event_name in ('contact_submitted', 'access_request_submitted'))::bigint
  into v_visitas_anonimas, v_sesiones_anonimas, v_interacciones_anonimas, v_contactos_anonimos
  from public.aurum_analytics_events
  where created_at >= v_desde
    and metadata ->> 'audience' = 'anonymous';

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'participante_id', q.participante_id,
      'nombre', q.nombre,
      'ciudad', q.ciudad,
      'plan', q.plan,
      'interacciones', q.interacciones,
      'usuarios_activos', q.usuarios_activos,
      'ultima_actividad', q.ultima_actividad,
      'herramientas', q.herramientas
    ) order by q.interacciones desc, q.ultima_actividad desc nulls last, q.nombre
  ), '[]'::jsonb)
  into v_lista
  from (
    select
      ep.id as participante_id,
      ep.nombre,
      ep.ciudad,
      coalesce(nullif(ep.metadata ->> 'plan_comercial', ''), 'emprendedor') as plan,
      count(e.id)::integer as interacciones,
      count(distinct e.actor_user_id)::integer as usuarios_activos,
      max(e.created_at) as ultima_actividad,
      coalesce((
        select jsonb_agg(jsonb_build_object('tool_id', t.tool_id, 'eventos', t.cantidad)
          order by t.cantidad desc, t.tool_id)
        from (
          select e2.tool_id, count(*)::integer as cantidad
          from public.aurum_taller_activity_events e2
          where e2.participante_id = ep.id
            and e2.created_at >= v_desde
            and e2.event_name = 'tool_opened'
            and e2.tool_id is not null
          group by e2.tool_id
          order by count(*) desc, e2.tool_id
          limit 5
        ) t
      ), '[]'::jsonb) as herramientas
    from public.ecosistema_participantes ep
    left join public.aurum_taller_activity_events e
      on e.participante_id = ep.id
     and e.created_at >= v_desde
    where ep.tipo_participante = 'organizacion'
      and ep.sede_id is not null
      and ep.estado = 'activo'
    group by ep.id, ep.nombre, ep.ciudad, ep.metadata
  ) q;

  return jsonb_build_object(
    'dias', v_dias,
    'talleres_total', v_total_talleres,
    'talleres_activos', v_talleres_activos,
    'talleres_hoy', v_talleres_hoy,
    'talleres_sin_actividad', v_talleres_sin_actividad,
    'visitantes_anonimos', jsonb_build_object(
      'visitas', v_visitas_anonimas,
      'sesiones', v_sesiones_anonimas,
      'interacciones', v_interacciones_anonimas,
      'consultas', v_contactos_anonimos
    ),
    'talleres', v_lista
  );
end;
$function$;

revoke all on function public.aurum_analitica_interaccion_talleres(integer)
  from public, anon;
grant execute on function public.aurum_analitica_interaccion_talleres(integer)
  to authenticated;

comment on table public.aurum_taller_activity_events is
  'Eventos agregables de actividad de cuentas autenticadas por taller. Sin IP, correo ni contenido de archivos.';
comment on function public.aurum_registrar_actividad_taller(text, text, text) is
  'Registra actividad autenticada solo para el taller al que la cuenta pertenece activamente.';
comment on function public.aurum_analitica_interaccion_talleres(integer) is
  'Resumen de interacción por organización integrado, visible únicamente para Dueño general.';

commit;

-- Verificación manual después de ejecutar:
-- select public.aurum_analitica_interaccion_talleres(30);
