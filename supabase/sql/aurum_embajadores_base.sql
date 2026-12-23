-- AURUM EMBAJADORES
-- Base de medición, campañas y premios temporales.
-- EJECUCIÓN MANUAL por el propietario en Supabase SQL Editor.
-- Esta migración NO altera cuotas generales, planes, suscripciones ni el ranking técnico existente.
-- Las campañas nacen en borrador; ninguna campaña ni premio se activa automáticamente.

begin;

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

-- Un mismo navegador/visitante aporta como máximo una visita diaria por catálogo y campaña.
create unique index if not exists aurum_embajadores_visita_diaria_uidx
  on public.aurum_embajadores_eventos(campana_id, participante_id, visitante_key, dia_utc)
  where tipo = 'visita' and visitante_key is not null;

create index if not exists aurum_embajadores_eventos_participante_fecha_idx
  on public.aurum_embajadores_eventos(participante_id, campana_id, created_at desc);
create index if not exists aurum_embajadores_eventos_campana_tipo_idx
  on public.aurum_embajadores_eventos(campana_id, tipo, participante_id);

create table if not exists public.aurum_embajadores_premios (
  id uuid primary key default gen_random_uuid(),
  campana_id uuid not null references public.aurum_embajadores_campanas(id) on delete cascade,
  participante_id uuid not null references public.ecosistema_participantes(id) on delete cascade,
  puesto integer not null check (puesto between 1 and 3),
  nivel text not null check (nivel in ('diamante','oro','plata')),
  productos_extra integer not null check (productos_extra in (15,30,50)),
  dias_vigencia integer not null default 60 check (dias_vigencia > 0),
  estado text not null default 'pendiente' check (estado in ('pendiente','concedido','revocado')),
  concedido_desde timestamptz,
  concedido_hasta timestamptz,
  observaciones text,
  validado_por uuid references auth.users(id) on delete set null,
  validado_en timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint aurum_embajadores_premio_puesto_uq unique(campana_id, puesto),
  constraint aurum_embajadores_premio_nivel_puesto check (
    (puesto = 1 and nivel = 'diamante' and productos_extra = 50) or
    (puesto = 2 and nivel = 'oro' and productos_extra = 30) or
    (puesto = 3 and nivel = 'plata' and productos_extra = 15)
  ),
  constraint aurum_embajadores_premio_fechas check (
    (estado <> 'concedido') or
    (concedido_desde is not null and concedido_hasta > concedido_desde)
  )
);

create index if not exists aurum_embajadores_premios_participante_idx
  on public.aurum_embajadores_premios(participante_id, campana_id, estado);

alter table public.aurum_embajadores_campanas enable row level security;
alter table public.aurum_embajadores_eventos enable row level security;
alter table public.aurum_embajadores_premios enable row level security;

revoke all on public.aurum_embajadores_campanas from anon, authenticated;
revoke all on public.aurum_embajadores_eventos from anon, authenticated;
revoke all on public.aurum_embajadores_premios from anon, authenticated;

-- Registro público: el participante se resuelve desde el slug, nunca desde un ID enviado por el navegador.
-- Los visitantes autenticados que pertenecen a la joyería no generan visitas premiables.
create or replace function public.aurum_embajadores_registrar_visita(
  _slug text,
  _campana_codigo text,
  _visitante_key uuid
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
  v_insertadas integer := 0;
begin
  if _visitante_key is null or nullif(btrim(_slug), '') is null or nullif(btrim(_campana_codigo), '') is null then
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

  insert into public.aurum_embajadores_eventos
    (campana_id, participante_id, tipo, visitante_key, dia_utc, origen, puntos)
  values
    (v_campana_id, v_participante_id, 'visita', _visitante_key, (now() at time zone 'utc')::date, 'catalogo', 1)
  on conflict do nothing;

  get diagnostics v_insertadas = row_count;
  return v_insertadas = 1;
end;
$function$;

revoke all on function public.aurum_embajadores_registrar_visita(text,text,uuid) from public;
grant execute on function public.aurum_embajadores_registrar_visita(text,text,uuid) to anon, authenticated;

-- Estadísticas privadas de la joyería autenticada.
create or replace function public.aurum_embajadores_mis_estadisticas(_campana_codigo text)
returns table (
  campana_codigo text,
  campana_nombre text,
  inicia_en timestamptz,
  termina_en timestamptz,
  visitas_validas bigint,
  puntos bigint,
  posicion bigint,
  total_participantes bigint,
  premio_estado text,
  productos_extra integer,
  premio_hasta timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_participante_id uuid;
begin
  if v_uid is null then raise exception 'Debes iniciar sesión'; end if;

  select pc.participante_id into v_participante_id
  from public.participante_cuentas pc
  join public.ecosistema_participantes ep on ep.id = pc.participante_id
  where pc.user_id = v_uid and pc.estado = 'activo' and ep.estado = 'activo'
  order by case pc.relacion when 'principal' then 0 else 1 end, pc.created_at
  limit 1;

  if v_participante_id is null then
    select p.participante_id into v_participante_id
    from public.profiles p
    join public.ecosistema_participantes ep on ep.id = p.participante_id
    where p.id = v_uid and ep.estado = 'activo'
    limit 1;
  end if;

  if v_participante_id is null then raise exception 'No se encontró una joyería vinculada a tu cuenta'; end if;

  return query
  with camp as (
    select c.id, c.codigo, c.nombre, c.inicia_en, c.termina_en
    from public.aurum_embajadores_campanas c
    where c.codigo = _campana_codigo
  ),
  scores as (
    select e.participante_id,
      count(*) filter (where e.tipo = 'visita')::bigint as visitas,
      coalesce(sum(e.puntos),0)::bigint as score
    from public.aurum_embajadores_eventos e
    join camp c on c.id = e.campana_id
    group by e.participante_id
  ),
  ranked as (
    select s.participante_id, s.visitas, s.score,
      row_number() over(order by s.score desc, s.visitas desc, s.participante_id) as puesto
    from scores s
  )
  select c.codigo, c.nombre, c.inicia_en, c.termina_en,
    coalesce(m.visitas,0), coalesce(m.score,0), coalesce(r.puesto,0),
    (select count(*) from ranked),
    pr.estado, pr.productos_extra, pr.concedido_hasta
  from camp c
  left join scores m on m.participante_id = v_participante_id
  left join ranked r on r.participante_id = v_participante_id
  left join public.aurum_embajadores_premios pr
    on pr.campana_id = c.id and pr.participante_id = v_participante_id
  limit 1;
end;
$function$;

revoke all on function public.aurum_embajadores_mis_estadisticas(text) from public, anon;
grant execute on function public.aurum_embajadores_mis_estadisticas(text) to authenticated;

-- Ranking operativo para el panel del propietario. Sólo administradores globales.
create or replace function public.aurum_embajadores_ranking_admin(_campana_codigo text)
returns table (
  puesto bigint,
  participante_id uuid,
  nombre text,
  slug text,
  visitas_validas bigint,
  puntos bigint,
  premio_estado text
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not public.es_admin(auth.uid()) then
    raise exception 'No tienes permisos para consultar el ranking de embajadores';
  end if;

  return query
  with camp as (
    select id from public.aurum_embajadores_campanas where codigo = _campana_codigo
  ),
  scores as (
    select e.participante_id,
      count(*) filter (where e.tipo = 'visita')::bigint as visitas,
      coalesce(sum(e.puntos),0)::bigint as score
    from public.aurum_embajadores_eventos e
    join camp c on c.id = e.campana_id
    group by e.participante_id
  )
  select row_number() over(order by s.score desc, s.visitas desc, s.participante_id),
    s.participante_id, ep.nombre, cc.slug, s.visitas, s.score, pr.estado
  from scores s
  join public.ecosistema_participantes ep on ep.id = s.participante_id
  left join public.catalogo_configuracion cc on cc.participante_id = s.participante_id
  left join camp c on true
  left join public.aurum_embajadores_premios pr
    on pr.campana_id = c.id and pr.participante_id = s.participante_id
  order by s.score desc, s.visitas desc, ep.nombre;
end;
$function$;

revoke all on function public.aurum_embajadores_ranking_admin(text) from public, anon;
grant execute on function public.aurum_embajadores_ranking_admin(text) to authenticated;

comment on table public.aurum_embajadores_campanas is 'Ciclos del programa AURUM EMBAJADORES; deben activarse explícitamente.';
comment on table public.aurum_embajadores_eventos is 'Eventos de campaña. Visitas deduplicadas por visitante, catálogo y día UTC.';
comment on table public.aurum_embajadores_premios is 'Premios temporales sujetos a validación administrativa; no modifican automáticamente cuotas ni suscripciones.';
comment on function public.aurum_embajadores_registrar_visita(text,text,uuid) is 'Registra una visita pública válida a partir del slug y campaña; excluye cuentas vinculadas al catálogo.';
comment on function public.aurum_embajadores_mis_estadisticas(text) is 'Devuelve únicamente estadísticas del participante asociado a auth.uid().';
comment on function public.aurum_embajadores_ranking_admin(text) is 'Ranking interno de campaña disponible sólo para administradores globales.';

notify pgrst, 'reload schema';
commit;
