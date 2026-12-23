-- AURUM LAB · Premio al campeón del Directorio + AURUM EMBAJADORES
-- EJECUCIÓN MANUAL por el propietario en Supabase SQL Editor.
--
-- 1) Reconoce al líder actual del ranking técnico del Directorio (Joyas Bolívar)
--    con una cuota individual PERMANENTE de 100 productos.
-- 2) Prepara interacciones públicas de visitas y corazones para campañas mensuales.
-- 3) No modifica las cuotas globales ni el cálculo del ranking técnico.
--
-- IMPORTANTE SOBRE ANTIFRAUDE:
-- El identificador UUID del navegador sólo deduplica interacciones ordinarias.
-- No es prueba fuerte de identidad: antes de convertir puntos en premios de alto valor,
-- conectar estas RPC a una Edge Function con verificación anti-bot (p. ej. Turnstile),
-- límites por IP/ventana y validación de origen. No publicar puntos como dinero.

begin;

-- ---------------------------------------------------------------------------
-- A. Cuota especial permanente para el campeón actual del Directorio
-- ---------------------------------------------------------------------------
create table if not exists public.aurum_catalogo_cuotas_especiales (
  participante_id uuid primary key
    references public.ecosistema_participantes(id) on delete cascade,
  productos_catalogo_max integer not null
    check (productos_catalogo_max = -1 or productos_catalogo_max >= 0),
  motivo text not null,
  activo boolean not null default true,
  vigencia_hasta timestamptz,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  creado_por uuid references auth.users(id) on delete set null
);

create index if not exists aurum_catalogo_cuotas_especiales_activa_idx
  on public.aurum_catalogo_cuotas_especiales(participante_id)
  where activo = true;

alter table public.aurum_catalogo_cuotas_especiales enable row level security;
revoke all on public.aurum_catalogo_cuotas_especiales from anon, authenticated;

create or replace function public.aurum_validar_cuota_catalogo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan text;
  v_limite integer;
  v_actuales integer;
begin
  if tg_op = 'UPDATE' and new.participante_id = old.participante_id then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtext(new.participante_id::text));

  select e.productos_catalogo_max
    into v_limite
  from public.aurum_catalogo_cuotas_especiales e
  where e.participante_id = new.participante_id
    and e.activo = true
    and (e.vigencia_hasta is null or e.vigencia_hasta > now());

  if not found then
    select coalesce(ep.metadata ->> 'plan_comercial', 'emprendedor')
      into v_plan
    from public.ecosistema_participantes ep
    where ep.id = new.participante_id;

    if v_plan is null then
      raise exception 'No se pudo determinar el plan comercial de este catálogo';
    end if;

    select q.productos_catalogo_max
      into v_limite
    from public.aurum_plan_quotas q
    where q.plan_id = v_plan;

    if v_limite is null then
      raise exception 'No existe una cuota de catálogo configurada para el plan %', v_plan;
    end if;
  end if;

  if v_limite = -1 then return new; end if;

  select count(*)::integer into v_actuales
  from public.catalogo_productos p
  where p.participante_id = new.participante_id;

  if v_actuales >= v_limite then
    raise exception 'LIMITE_CATALOGO_ALCANZADO: tu catálogo permite hasta % productos. Elimina un producto o consulta al administrador.', v_limite;
  end if;

  return new;
end;
$$;

revoke all on function public.aurum_validar_cuota_catalogo() from public, anon, authenticated;

-- El premio se asigna sólo si Joyas Bolívar es actualmente TOP 1 de talleres.
-- Si no hay coincidencia única, el bloque aborta y no concede ningún beneficio.
do $$
declare
  v_ids uuid[];
  v_id uuid;
begin
  select array_agg(r.participante_id order by r.participante_id)
    into v_ids
  from public.obtener_directorio_comunidad_publica_ranking() r
  where r.tipo = 'taller'
    and r.ranking_diamond_position = 1
    and lower(coalesce(r.identidad_nombre, r.nombre, '')) like '%bolivar%';

  if coalesce(array_length(v_ids, 1), 0) = 0 then
    raise exception 'No se encontró a Joyas Bolívar como TOP 1 actual del Directorio. No se concedió el premio.';
  elsif array_length(v_ids, 1) > 1 then
    raise exception 'Hay más de un resultado TOP 1 que coincide con Bolívar. No se concedió el premio.';
  end if;

  v_id := v_ids[1];

  insert into public.aurum_catalogo_cuotas_especiales
    (participante_id, productos_catalogo_max, motivo, activo, vigencia_hasta, actualizado_en)
  values
    (v_id, 100, 'Premio permanente por ocupar el primer puesto del Directorio AURUM LAB', true, null, now())
  on conflict (participante_id) do update
    set productos_catalogo_max = 100,
        motivo = 'Premio permanente por ocupar el primer puesto del Directorio AURUM LAB',
        activo = true,
        vigencia_hasta = null,
        actualizado_en = now();

  raise notice 'Premio TOP 1: cuota permanente de 100 productos asignada a participante %.', v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- B. Campañas y eventos de AURUM EMBAJADORES
-- ---------------------------------------------------------------------------
create table if not exists public.aurum_embajadores_campanas (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nombre text not null,
  inicia_en timestamptz not null,
  termina_en timestamptz not null,
  estado text not null default 'borrador'
    check (estado in ('borrador','activa','finalizada','cancelada')),
  creada_por uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint aurum_embajadores_campana_fechas check (termina_en > inicia_en)
);

create table if not exists public.aurum_embajadores_eventos (
  id uuid primary key default gen_random_uuid(),
  campana_id uuid not null references public.aurum_embajadores_campanas(id) on delete cascade,
  participante_id uuid not null references public.ecosistema_participantes(id) on delete cascade,
  tipo text not null check (tipo in ('visita','me_gusta','valoracion','compartir')),
  visitante_key uuid,
  dia_utc date not null default ((now() at time zone 'utc')::date),
  origen text not null default 'catalogo' check (origen in ('catalogo','directorio','panel')),
  puntos integer not null default 0 check (puntos >= 0),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create unique index if not exists aurum_embajadores_visita_diaria_uidx
  on public.aurum_embajadores_eventos(campana_id, participante_id, visitante_key, dia_utc)
  where tipo = 'visita' and visitante_key is not null;

create unique index if not exists aurum_embajadores_me_gusta_unico_uidx
  on public.aurum_embajadores_eventos(campana_id, participante_id, visitante_key)
  where tipo = 'me_gusta' and visitante_key is not null;

create index if not exists aurum_embajadores_eventos_participante_fecha_idx
  on public.aurum_embajadores_eventos(participante_id, campana_id, created_at desc);

alter table public.aurum_embajadores_campanas enable row level security;
alter table public.aurum_embajadores_eventos enable row level security;
revoke all on public.aurum_embajadores_campanas from anon, authenticated;
revoke all on public.aurum_embajadores_eventos from anon, authenticated;

-- Crear el ciclo del mes actual en borrador. El propietario lo activa cuando el frontend esté listo.
insert into public.aurum_embajadores_campanas(codigo, nombre, inicia_en, termina_en, estado)
values (
  to_char(date_trunc('month', now()), 'YYYY-MM'),
  'AURUM EMBAJADORES · ' || to_char(now(), 'TMMonth YYYY'),
  date_trunc('month', now()),
  date_trunc('month', now()) + interval '1 month',
  'borrador'
)
on conflict (codigo) do nothing;

-- Puntos asignados en servidor: visita = 1, corazón = 3.
-- Una visita cuenta una vez por visitante/navegador al día por catálogo.
-- Un corazón cuenta una sola vez por visitante/navegador, catálogo y campaña.
create or replace function public.aurum_embajadores_registrar_interaccion(
  _slug text,
  _campana_codigo text,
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
  v_campana_id uuid;
  v_uid uuid := auth.uid();
  v_puntos integer;
  v_insertadas integer := 0;
begin
  if _visitante_key is null
     or nullif(btrim(_slug), '') is null
     or nullif(btrim(_campana_codigo), '') is null
     or _tipo not in ('visita','me_gusta') then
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
    select 1 from public.participante_cuentas pc
    where pc.participante_id = v_participante_id
      and pc.user_id = v_uid
      and pc.estado = 'activo'
  ) then
    return false;
  end if;

  select id into v_campana_id
  from public.aurum_embajadores_campanas
  where codigo = btrim(_campana_codigo)
    and estado = 'activa'
    and now() >= inicia_en
    and now() < termina_en
  limit 1;

  if v_campana_id is null then return false; end if;

  v_puntos := case _tipo when 'visita' then 1 when 'me_gusta' then 3 end;

  insert into public.aurum_embajadores_eventos
    (campana_id, participante_id, tipo, visitante_key, dia_utc, origen, puntos)
  values
    (v_campana_id, v_participante_id, _tipo, _visitante_key,
     (now() at time zone 'utc')::date, 'catalogo', v_puntos)
  on conflict do nothing;

  get diagnostics v_insertadas = row_count;
  return v_insertadas = 1;
end;
$function$;

revoke all on function public.aurum_embajadores_registrar_interaccion(text,text,uuid,text) from public;
grant execute on function public.aurum_embajadores_registrar_interaccion(text,text,uuid,text) to anon, authenticated;

-- Resumen público agregado: nunca devuelve identificadores de visitantes.
create or replace function public.aurum_embajadores_resumen_publico(
  _slug text,
  _campana_codigo text
)
returns table (
  visitas_validas bigint,
  corazones bigint,
  puntos bigint
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    count(*) filter (where e.tipo = 'visita')::bigint,
    count(*) filter (where e.tipo = 'me_gusta')::bigint,
    coalesce(sum(e.puntos), 0)::bigint
  from public.catalogo_configuracion c
  join public.aurum_embajadores_campanas ca
    on ca.codigo = _campana_codigo
  left join public.aurum_embajadores_eventos e
    on e.participante_id = c.participante_id
   and e.campana_id = ca.id
  where lower(btrim(c.slug)) = lower(btrim(_slug))
    and c.visible = true;
$function$;

revoke all on function public.aurum_embajadores_resumen_publico(text,text) from public;
grant execute on function public.aurum_embajadores_resumen_publico(text,text) to anon, authenticated;

comment on table public.aurum_catalogo_cuotas_especiales is
  'Excepciones individuales de cuota de catálogo. vigencia_hasta NULL significa permanente.';
comment on table public.aurum_embajadores_eventos is
  'Eventos de campañas AURUM EMBAJADORES; visitas y corazones con puntos asignados en servidor.';
comment on function public.aurum_embajadores_registrar_interaccion(text,text,uuid,text) is
  'Registra visitas y corazones deduplicados por visitante_key; requiere controles anti-bot adicionales antes de premiar.';
comment on function public.aurum_embajadores_resumen_publico(text,text) is
  'Devuelve conteos agregados de visitas, corazones y puntos de un catálogo, sin datos de visitantes.';

notify pgrst, 'reload schema';
commit;

-- VERIFICACIÓN DEL PREMIO:
-- select ep.nombre, e.productos_catalogo_max, e.activo, e.vigencia_hasta, e.motivo
-- from public.aurum_catalogo_cuotas_especiales e
-- join public.ecosistema_participantes ep on ep.id = e.participante_id
-- where lower(ep.nombre) like '%bolivar%';

-- VERIFICACIÓN DE LA CAMPAÑA:
-- select codigo, nombre, inicia_en, termina_en, estado
-- from public.aurum_embajadores_campanas
-- order by inicia_en desc;
