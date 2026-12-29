-- AURUM PROGRESO
-- Base inicial de prestigio compartido por joyeria (participante_id).
-- EJECUCION MANUAL por el propietario en Supabase SQL Editor.
-- No ejecutar desde la aplicacion ni desde Lovable Cloud.
-- Este script no modifica AURUM RENDER ni reutiliza AURUM EMBAJADORES.

begin;

create table if not exists public.aurum_progreso_config (
  id boolean primary key default true check (id = true),
  activado_en timestamptz not null default now()
);

insert into public.aurum_progreso_config(id) values (true) on conflict (id) do nothing;
revoke all on public.aurum_progreso_config from anon, authenticated;

create table if not exists public.aurum_progreso_perfiles (
  participante_id uuid primary key references public.ecosistema_participantes(id) on delete cascade,
  xp_total bigint not null default 0 check (xp_total >= 0),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create table if not exists public.aurum_progreso_eventos (
  id uuid primary key default gen_random_uuid(),
  participante_id uuid not null references public.ecosistema_participantes(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  codigo text not null,
  xp integer not null check (xp > 0),
  referencia text not null,
  metadata jsonb not null default '{}'::jsonb,
  creado_en timestamptz not null default now(),
  constraint aurum_progreso_evento_unico unique (participante_id, codigo, referencia)
);

create index if not exists aurum_progreso_eventos_participante_fecha_idx
  on public.aurum_progreso_eventos(participante_id, creado_en desc);

create table if not exists public.aurum_progreso_logros (
  codigo text primary key,
  nombre text not null,
  descripcion text not null,
  xp_referencia integer not null default 0 check (xp_referencia >= 0),
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

create table if not exists public.aurum_progreso_logros_obtenidos (
  participante_id uuid not null references public.ecosistema_participantes(id) on delete cascade,
  logro_codigo text not null references public.aurum_progreso_logros(codigo) on delete restrict,
  evento_id uuid references public.aurum_progreso_eventos(id) on delete set null,
  obtenido_en timestamptz not null default now(),
  primary key (participante_id, logro_codigo)
);

create table if not exists public.aurum_progreso_retos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nombre text not null,
  descripcion text not null,
  xp integer not null check (xp between 1 and 300),
  inicia_en timestamptz not null,
  termina_en timestamptz not null,
  activo boolean not null default false,
  creado_por uuid references auth.users(id) on delete set null,
  creado_en timestamptz not null default now(),
  constraint aurum_progreso_reto_fechas check (termina_en > inicia_en)
);

create table if not exists public.aurum_progreso_retos_participantes (
  reto_id uuid not null references public.aurum_progreso_retos(id) on delete cascade,
  participante_id uuid not null references public.ecosistema_participantes(id) on delete cascade,
  estado text not null default 'inscrito' check (estado in ('inscrito','en_revision','completado','rechazado')),
  evidencia jsonb not null default '{}'::jsonb,
  validado_por uuid references auth.users(id) on delete set null,
  validado_en timestamptz,
  evento_id uuid references public.aurum_progreso_eventos(id) on delete set null,
  creado_en timestamptz not null default now(),
  primary key (reto_id, participante_id)
);

create table if not exists public.aurum_progreso_validaciones (
  id uuid primary key default gen_random_uuid(),
  participante_id uuid not null references public.ecosistema_participantes(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  codigo text not null check (codigo in ('perfil_comercial','aporte_comunidad','actividad_presencial')),
  xp integer not null check (
    (codigo = 'perfil_comercial' and xp = 50) or
    (codigo = 'aporte_comunidad' and xp between 100 and 500) or
    (codigo = 'actividad_presencial' and xp between 300 and 700)
  ),
  descripcion text not null,
  estado text not null default 'pendiente' check (estado in ('pendiente','aprobada','rechazada')),
  revisado_por uuid references auth.users(id) on delete set null,
  revisado_en timestamptz,
  evento_id uuid references public.aurum_progreso_eventos(id) on delete set null,
  creado_en timestamptz not null default now()
);

create index if not exists aurum_progreso_validaciones_estado_idx
  on public.aurum_progreso_validaciones(estado, creado_en desc);

-- El nivel siempre se deriva del XP; no se almacena un nivel manipulable.
create or replace function public.aurum_progreso_nivel(_xp bigint)
returns table(nivel integer, nombre text, xp_siguiente bigint)
language sql immutable
set search_path = ''
as $$
  select case when _xp >= 7000 then 5 when _xp >= 3500 then 4
              when _xp >= 1500 then 3 when _xp >= 500 then 2 else 1 end,
         case when _xp >= 7000 then 'Leyenda AURUM'
              when _xp >= 3500 then 'Diamante'
              when _xp >= 1500 then 'Maestro Joyero'
              when _xp >= 500 then 'Artesano' else 'Aprendiz' end,
         case when _xp < 500 then 500 when _xp < 1500 then 1500
              when _xp < 3500 then 3500 when _xp < 7000 then 7000 else null end;
$$;

-- Punto unico de escritura. El participante se resuelve desde la cuenta autenticada.
-- No acepta participante_id desde el navegador.
create or replace function public.aurum_progreso_registrar_evento(
  _codigo text,
  _referencia text,
  _metadata jsonb default '{}'::jsonb
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_participante uuid;
  v_xp integer;
  v_insertadas integer := 0;
  v_ref text := nullif(btrim(_referencia), '');
  v_activado_en timestamptz;
begin
  if v_uid is null then raise exception 'Debes iniciar sesion'; end if;
  if v_ref is null or length(v_ref) > 180 then raise exception 'Referencia invalida'; end if;

  select pc.participante_id into v_participante
  from public.participante_cuentas pc
  join public.ecosistema_participantes ep on ep.id = pc.participante_id
  where pc.user_id = v_uid and pc.estado = 'activo' and ep.estado = 'activo'
  order by case pc.relacion when 'principal' then 0 else 1 end, pc.created_at
  limit 1;

  if v_participante is null then
    select p.participante_id into v_participante
    from public.profiles p
    join public.ecosistema_participantes ep on ep.id = p.participante_id
    where p.id = v_uid and ep.estado = 'activo'
    limit 1;
  end if;
  if v_participante is null then raise exception 'No se encontro una joyeria vinculada'; end if;
  select activado_en into v_activado_en from public.aurum_progreso_config where id = true;

  case _codigo
    when 'catalogo_primer_producto' then
      v_ref := 'unico';
      if exists (select 1 from public.catalogo_productos cp
                 where cp.participante_id = v_participante and cp.publicado = true
                   and cp.created_at >= v_activado_en) then
        v_xp := 100;
      end if;
    when 'catalogo_configurado' then
      v_ref := 'unico';
      if exists (select 1 from public.catalogo_configuracion cc
                 where cc.participante_id = v_participante
                   and cc.visible = true and nullif(btrim(cc.slug), '') is not null
                   and cc.created_at >= v_activado_en) then
        v_xp := 100;
      end if;
    when 'pedido_primero_completado' then
      v_ref := 'unico';
      if exists (select 1 from public.pedidos p
                 where p.participante_id = v_participante
                   and (p.estado = 'Entregado' or p.entregado_at is not null)
                   and p.entregado_at >= v_activado_en) then
        v_xp := 150;
      end if;
    when 'pedidos_10_completados' then
      v_ref := 'unico';
      if (select count(*) from public.pedidos p
          where p.participante_id = v_participante
            and (p.estado = 'Entregado' or p.entregado_at is not null)
            and coalesce(p.entregado_at, p.updated_at) >= v_activado_en) >= 10 then
        v_xp := 250;
      end if;
    when 'pedidos_50_completados' then
      v_ref := 'unico';
      if (select count(*) from public.pedidos p
          where p.participante_id = v_participante
            and (p.estado = 'Entregado' or p.entregado_at is not null)
            and coalesce(p.entregado_at, p.updated_at) >= v_activado_en) >= 50 then
        v_xp := 400;
      end if;
    when 'pedidos_100_completados' then
      v_ref := 'unico';
      if (select count(*) from public.pedidos p
          where p.participante_id = v_participante
            and (p.estado = 'Entregado' or p.entregado_at is not null)
            and coalesce(p.entregado_at, p.updated_at) >= v_activado_en) >= 100 then
        v_xp := 600;
      end if;
    when 'actividad_mensual' then
      if length(v_ref) <> 17 or substring(v_ref from 1 for 10) <> 'actividad:'
         or substring(v_ref from 15 for 1) <> '-' then
        raise exception 'Referencia mensual invalida';
      end if;
      if substring(v_ref from 11 for 4)::integer < 2000
         or substring(v_ref from 16 for 2)::integer not between 1 and 12 then
        raise exception 'Referencia mensual invalida';
      end if;
      if substring(v_ref from 11 for 7) <> to_char(now(), 'YYYY-MM') then
        raise exception 'Solo se puede reclamar la actividad del mes en curso';
      end if;
      if exists (
        select 1 from public.pedidos p
        where p.participante_id = v_participante
          and (p.estado = 'Entregado' or p.entregado_at is not null)
          and coalesce(p.entregado_at, p.updated_at) >= v_activado_en
          and to_char(p.entregado_at, 'YYYY-MM') = substring(v_ref from 11)
      ) then v_xp := 100; end if;
    else
      raise exception 'Accion XP no reconocida';
  end case;

  if v_xp is null then raise exception 'La accion aun no cumple las condiciones verificables'; end if;

  insert into public.aurum_progreso_eventos
    (participante_id, actor_user_id, codigo, xp, referencia, metadata)
  values (v_participante, v_uid, _codigo, v_xp, v_ref, coalesce(_metadata, '{}'::jsonb))
  on conflict (participante_id, codigo, referencia) do nothing;

  get diagnostics v_insertadas = row_count;
  if v_insertadas = 0 then return false; end if;

  insert into public.aurum_progreso_perfiles(participante_id, xp_total)
  values (v_participante, v_xp)
  on conflict (participante_id) do update
    set xp_total = public.aurum_progreso_perfiles.xp_total + excluded.xp_total,
        actualizado_en = now();

  return true;
end;
$$;

-- La administracion global puede revisar validaciones; el equipo solo crea solicitudes propias.
create or replace function public.aurum_progreso_resolver_validacion(
  _validacion_id uuid,
  _aprobar boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.aurum_progreso_validaciones%rowtype;
  v_uid uuid := auth.uid();
  v_evento uuid;
begin
  if v_uid is null or not public.has_role(v_uid, 'dueno'::public.app_role) then
    raise exception 'Solo el propietario de AURUM LAB puede validar reconocimientos';
  end if;

  select * into v_row from public.aurum_progreso_validaciones
  where id = _validacion_id for update;
  if not found then raise exception 'Validacion no encontrada'; end if;
  if v_row.estado <> 'pendiente' then return false; end if;

  if _aprobar then
    insert into public.aurum_progreso_eventos
      (participante_id, actor_user_id, codigo, xp, referencia, metadata)
    values (v_row.participante_id, v_row.actor_user_id, v_row.codigo,
            v_row.xp, 'validacion:' || v_row.id::text,
            jsonb_build_object('descripcion', v_row.descripcion, 'validado_por', v_uid))
    returning id into v_evento;

    insert into public.aurum_progreso_perfiles(participante_id, xp_total)
    values (v_row.participante_id, v_row.xp)
    on conflict (participante_id) do update
      set xp_total = public.aurum_progreso_perfiles.xp_total + excluded.xp_total,
          actualizado_en = now();
  end if;

  update public.aurum_progreso_validaciones
  set estado = case when _aprobar then 'aprobada' else 'rechazada' end,
      revisado_por = v_uid, revisado_en = now(), evento_id = v_evento
  where id = _validacion_id;
  return true;
end;
$$;

-- Lectura aislada por participante. Escrituras solo mediante funciones controladas.
alter table public.aurum_progreso_perfiles enable row level security;
alter table public.aurum_progreso_eventos enable row level security;
alter table public.aurum_progreso_logros enable row level security;
alter table public.aurum_progreso_logros_obtenidos enable row level security;
alter table public.aurum_progreso_retos enable row level security;
alter table public.aurum_progreso_retos_participantes enable row level security;
alter table public.aurum_progreso_validaciones enable row level security;

revoke all on public.aurum_progreso_perfiles, public.aurum_progreso_eventos,
  public.aurum_progreso_logros, public.aurum_progreso_logros_obtenidos,
  public.aurum_progreso_retos, public.aurum_progreso_retos_participantes,
  public.aurum_progreso_validaciones from anon, authenticated;

grant select on public.aurum_progreso_perfiles, public.aurum_progreso_eventos,
  public.aurum_progreso_logros, public.aurum_progreso_logros_obtenidos,
  public.aurum_progreso_retos, public.aurum_progreso_retos_participantes,
  public.aurum_progreso_validaciones to authenticated;

drop policy if exists aurum_progreso_perfiles_select on public.aurum_progreso_perfiles;
create policy aurum_progreso_perfiles_select on public.aurum_progreso_perfiles
for select to authenticated using (
  public.has_role(auth.uid(), 'dueno'::public.app_role) or exists (
    select 1 from public.participante_cuentas pc
    where pc.participante_id = aurum_progreso_perfiles.participante_id
      and pc.user_id = auth.uid() and pc.estado = 'activo'
  )
);

drop policy if exists aurum_progreso_eventos_select on public.aurum_progreso_eventos;
create policy aurum_progreso_eventos_select on public.aurum_progreso_eventos
for select to authenticated using (
  public.has_role(auth.uid(), 'dueno'::public.app_role) or exists (
    select 1 from public.participante_cuentas pc
    where pc.participante_id = aurum_progreso_eventos.participante_id
      and pc.user_id = auth.uid() and pc.estado = 'activo'
  )
);

drop policy if exists aurum_progreso_logros_select on public.aurum_progreso_logros;
create policy aurum_progreso_logros_select on public.aurum_progreso_logros
for select to authenticated using (true);

drop policy if exists aurum_progreso_logros_obtenidos_select on public.aurum_progreso_logros_obtenidos;
create policy aurum_progreso_logros_obtenidos_select on public.aurum_progreso_logros_obtenidos
for select to authenticated using (
  public.has_role(auth.uid(), 'dueno'::public.app_role) or exists (
    select 1 from public.participante_cuentas pc
    where pc.participante_id = aurum_progreso_logros_obtenidos.participante_id
      and pc.user_id = auth.uid() and pc.estado = 'activo'
  )
);

drop policy if exists aurum_progreso_retos_select on public.aurum_progreso_retos;
create policy aurum_progreso_retos_select on public.aurum_progreso_retos
for select to authenticated using (true);

drop policy if exists aurum_progreso_retos_participantes_select on public.aurum_progreso_retos_participantes;
create policy aurum_progreso_retos_participantes_select on public.aurum_progreso_retos_participantes
for select to authenticated using (
  public.has_role(auth.uid(), 'dueno'::public.app_role) or exists (
    select 1 from public.participante_cuentas pc
    where pc.participante_id = aurum_progreso_retos_participantes.participante_id
      and pc.user_id = auth.uid() and pc.estado = 'activo'
  )
);

drop policy if exists aurum_progreso_validaciones_select on public.aurum_progreso_validaciones;
create policy aurum_progreso_validaciones_select on public.aurum_progreso_validaciones
for select to authenticated using (
  public.has_role(auth.uid(), 'dueno'::public.app_role) or exists (
    select 1 from public.participante_cuentas pc
    where pc.participante_id = aurum_progreso_validaciones.participante_id
      and pc.user_id = auth.uid() and pc.estado = 'activo'
  )
);

revoke all on function public.aurum_progreso_registrar_evento(text,text,jsonb) from public, anon;
grant execute on function public.aurum_progreso_registrar_evento(text,text,jsonb) to authenticated;
revoke all on function public.aurum_progreso_resolver_validacion(uuid,boolean) from public, anon, authenticated;
grant execute on function public.aurum_progreso_resolver_validacion(uuid,boolean) to authenticated;
revoke all on function public.aurum_progreso_nivel(bigint) from public, anon;
grant execute on function public.aurum_progreso_nivel(bigint) to authenticated;

insert into public.aurum_progreso_logros(codigo,nombre,descripcion,xp_referencia)
values
 ('aprendiz','Aprendiz','Primeros pasos en AURUM LAB',0),
 ('artesano','Artesano','Alcanza 500 XP',500),
 ('maestro_joyero','Maestro Joyero','Alcanza 1,500 XP',1500),
 ('diamante','Diamante','Alcanza 3,500 XP',3500),
 ('leyenda_aurum','Leyenda AURUM','Alcanza 7,000 XP',7000)
on conflict (codigo) do nothing;

commit;

-- Acciones disponibles para la funcion:
-- catalogo_primer_producto: 100 XP (producto publicado existente).
-- catalogo_configurado: 100 XP (catalogo visible con slug).
-- pedido_primero_completado: 150 XP.
-- pedidos_10_completados: 250 XP.
-- pedidos_50_completados: 400 XP.
-- pedidos_100_completados: 600 XP.
-- actividad_mensual: 100 XP, una vez por referencia actividad:AAAA-MM.
-- Perfil comercial, aportes comunitarios y asistencia presencial requieren validacion.
-- No se conceden puntos retroactivos automaticamente.

         or substring(v_ref from 11) <> to_char(now(), 'YYYY-MM') then
        raise exception 'Solo se puede reclamar la actividad del mes en curso';
      end if;
      if exists (
        select 1 from public.pedidos p
        where p.participante_id = v_participante
          and (p.estado = 'Entregado' or p.entregado_at is not null)
          and to_char(coalesce(p.entregado_at, p.updated_at), 'YYYY-MM') = substring(v_ref from 11)
      ) then v_xp := 100; end if;
    else
      raise exception 'Accion XP no reconocida';
  end case;

  if v_xp is null then raise exception 'La accion aun no cumple las condiciones verificables'; end if;

  insert into public.aurum_progreso_eventos
    (participante_id, actor_user_id, codigo, xp, referencia, metadata)
  values (v_participante, v_uid, _codigo, v_xp, v_ref, coalesce(_metadata, '{}'::jsonb))
  on conflict (participante_id, codigo, referencia) do nothing;

  get diagnostics v_insertadas = row_count;
  if v_insertadas = 0 then return false; end if;

  insert into public.aurum_progreso_perfiles(participante_id, xp_total)
  values (v_participante, v_xp)
  on conflict (participante_id) do update
    set xp_total = public.aurum_progreso_perfiles.xp_total + excluded.xp_total,
        actualizado_en = now();

  return true;
end;
$$;

-- La administracion global puede revisar validaciones; el equipo solo crea solicitudes propias.
create or replace function public.aurum_progreso_resolver_validacion(
  _validacion_id uuid,
  _aprobar boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.aurum_progreso_validaciones%rowtype;
  v_uid uuid := auth.uid();
  v_evento uuid;
begin
  if v_uid is null or not public.has_role(v_uid, 'dueno'::public.app_role) then
    raise exception 'Solo el propietario de AURUM LAB puede validar reconocimientos';
  end if;

  select * into v_row from public.aurum_progreso_validaciones
  where id = _validacion_id for update;
  if not found then raise exception 'Validacion no encontrada'; end if;
  if v_row.estado <> 'pendiente' then return false; end if;

  if _aprobar then
    insert into public.aurum_progreso_eventos
      (participante_id, actor_user_id, codigo, xp, referencia, metadata)
    values (v_row.participante_id, v_row.actor_user_id, v_row.codigo,
            v_row.xp, 'validacion:' || v_row.id::text,
            jsonb_build_object('descripcion', v_row.descripcion, 'validado_por', v_uid))
    returning id into v_evento;

    insert into public.aurum_progreso_perfiles(participante_id, xp_total)
    values (v_row.participante_id, v_row.xp)
    on conflict (participante_id) do update
      set xp_total = public.aurum_progreso_perfiles.xp_total + excluded.xp_total,
          actualizado_en = now();
  end if;

  update public.aurum_progreso_validaciones
  set estado = case when _aprobar then 'aprobada' else 'rechazada' end,
      revisado_por = v_uid, revisado_en = now(), evento_id = v_evento
  where id = _validacion_id;
  return true;
end;
$$;

-- Lectura aislada por participante. Escrituras solo mediante funciones controladas.
alter table public.aurum_progreso_perfiles enable row level security;
alter table public.aurum_progreso_eventos enable row level security;
alter table public.aurum_progreso_logros enable row level security;
alter table public.aurum_progreso_logros_obtenidos enable row level security;
alter table public.aurum_progreso_retos enable row level security;
alter table public.aurum_progreso_retos_participantes enable row level security;
alter table public.aurum_progreso_validaciones enable row level security;

revoke all on public.aurum_progreso_perfiles, public.aurum_progreso_eventos,
  public.aurum_progreso_logros, public.aurum_progreso_logros_obtenidos,
  public.aurum_progreso_retos, public.aurum_progreso_retos_participantes,
  public.aurum_progreso_validaciones from anon, authenticated;

grant select on public.aurum_progreso_perfiles, public.aurum_progreso_eventos,
  public.aurum_progreso_logros, public.aurum_progreso_logros_obtenidos,
  public.aurum_progreso_retos, public.aurum_progreso_retos_participantes,
  public.aurum_progreso_validaciones to authenticated;

create policy aurum_progreso_perfiles_select on public.aurum_progreso_perfiles
for select to authenticated using (
  public.has_role(auth.uid(), 'dueno'::public.app_role) or exists (
    select 1 from public.participante_cuentas pc
    where pc.participante_id = aurum_progreso_perfiles.participante_id
      and pc.user_id = auth.uid() and pc.estado = 'activo'
  )
);

create policy aurum_progreso_eventos_select on public.aurum_progreso_eventos
for select to authenticated using (
  public.has_role(auth.uid(), 'dueno'::public.app_role) or exists (
    select 1 from public.participante_cuentas pc
    where pc.participante_id = aurum_progreso_eventos.participante_id
      and pc.user_id = auth.uid() and pc.estado = 'activo'
  )
);

create policy aurum_progreso_logros_select on public.aurum_progreso_logros
for select to authenticated using (true);

create policy aurum_progreso_logros_obtenidos_select on public.aurum_progreso_logros_obtenidos
for select to authenticated using (
  public.has_role(auth.uid(), 'dueno'::public.app_role) or exists (
    select 1 from public.participante_cuentas pc
    where pc.participante_id = aurum_progreso_logros_obtenidos.participante_id
      and pc.user_id = auth.uid() and pc.estado = 'activo'
  )
);

create policy aurum_progreso_retos_select on public.aurum_progreso_retos
for select to authenticated using (true);

create policy aurum_progreso_retos_participantes_select on public.aurum_progreso_retos_participantes
for select to authenticated using (
  public.has_role(auth.uid(), 'dueno'::public.app_role) or exists (
    select 1 from public.participante_cuentas pc
    where pc.participante_id = aurum_progreso_retos_participantes.participante_id
      and pc.user_id = auth.uid() and pc.estado = 'activo'
  )
);

create policy aurum_progreso_validaciones_select on public.aurum_progreso_validaciones
for select to authenticated using (
  public.has_role(auth.uid(), 'dueno'::public.app_role) or exists (
    select 1 from public.participante_cuentas pc
    where pc.participante_id = aurum_progreso_validaciones.participante_id
      and pc.user_id = auth.uid() and pc.estado = 'activo'
  )
);

revoke all on function public.aurum_progreso_registrar_evento(text,text,jsonb) from public, anon;
grant execute on function public.aurum_progreso_registrar_evento(text,text,jsonb) to authenticated;
revoke all on function public.aurum_progreso_resolver_validacion(uuid,boolean) from public, anon, authenticated;
grant execute on function public.aurum_progreso_resolver_validacion(uuid,boolean) to authenticated;
revoke all on function public.aurum_progreso_nivel(bigint) from public, anon;
grant execute on function public.aurum_progreso_nivel(bigint) to authenticated;

insert into public.aurum_progreso_logros(codigo,nombre,descripcion,xp_referencia)
values
 ('aprendiz','Aprendiz','Primeros pasos en AURUM LAB',0),
 ('artesano','Artesano','Alcanza 500 XP',500),
 ('maestro_joyero','Maestro Joyero','Alcanza 1,500 XP',1500),
 ('diamante','Diamante','Alcanza 3,500 XP',3500),
 ('leyenda_aurum','Leyenda AURUM','Alcanza 7,000 XP',7000)
on conflict (codigo) do nothing;

commit;

-- Acciones disponibles para la funcion:
-- catalogo_primer_producto: 100 XP (producto publicado existente).
-- catalogo_configurado: 100 XP (catalogo visible con slug).
-- pedido_primero_completado: 150 XP.
-- pedidos_10_completados: 250 XP.
-- pedidos_50_completados: 400 XP.
-- pedidos_100_completados: 600 XP.
-- actividad_mensual: 100 XP, una vez por referencia actividad:AAAA-MM.
-- Perfil comercial, aportes comunitarios y asistencia presencial requieren validacion.
-- No se conceden puntos retroactivos automaticamente.
 then
        raise exception 'Referencia mensual invalida';
      end if;
      if substring(v_ref from 11 for 7) <> to_char(now(), 'YYYY-MM') then
        raise exception 'Solo se puede reclamar la actividad del mes en curso';
      end if;
      if exists (
        select 1 from public.pedidos p
        where p.participante_id = v_participante
          and (p.estado = 'Entregado' or p.entregado_at is not null)
          and coalesce(p.entregado_at, p.updated_at) >= v_activado_en
          and to_char(p.entregado_at, 'YYYY-MM') = substring(v_ref from 11)
      ) then v_xp := 100; end if;
    else
      raise exception 'Accion XP no reconocida';
  end case;

  if v_xp is null then raise exception 'La accion aun no cumple las condiciones verificables'; end if;

  insert into public.aurum_progreso_eventos
    (participante_id, actor_user_id, codigo, xp, referencia, metadata)
  values (v_participante, v_uid, _codigo, v_xp, v_ref, coalesce(_metadata, '{}'::jsonb))
  on conflict (participante_id, codigo, referencia) do nothing;

  get diagnostics v_insertadas = row_count;
  if v_insertadas = 0 then return false; end if;

  insert into public.aurum_progreso_perfiles(participante_id, xp_total)
  values (v_participante, v_xp)
  on conflict (participante_id) do update
    set xp_total = public.aurum_progreso_perfiles.xp_total + excluded.xp_total,
        actualizado_en = now();

  return true;
end;
$$;

-- La administracion global puede revisar validaciones; el equipo solo crea solicitudes propias.
create or replace function public.aurum_progreso_resolver_validacion(
  _validacion_id uuid,
  _aprobar boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.aurum_progreso_validaciones%rowtype;
  v_uid uuid := auth.uid();
  v_evento uuid;
begin
  if v_uid is null or not public.has_role(v_uid, 'dueno'::public.app_role) then
    raise exception 'Solo el propietario de AURUM LAB puede validar reconocimientos';
  end if;

  select * into v_row from public.aurum_progreso_validaciones
  where id = _validacion_id for update;
  if not found then raise exception 'Validacion no encontrada'; end if;
  if v_row.estado <> 'pendiente' then return false; end if;

  if _aprobar then
    insert into public.aurum_progreso_eventos
      (participante_id, actor_user_id, codigo, xp, referencia, metadata)
    values (v_row.participante_id, v_row.actor_user_id, v_row.codigo,
            v_row.xp, 'validacion:' || v_row.id::text,
            jsonb_build_object('descripcion', v_row.descripcion, 'validado_por', v_uid))
    returning id into v_evento;

    insert into public.aurum_progreso_perfiles(participante_id, xp_total)
    values (v_row.participante_id, v_row.xp)
    on conflict (participante_id) do update
      set xp_total = public.aurum_progreso_perfiles.xp_total + excluded.xp_total,
          actualizado_en = now();
  end if;

  update public.aurum_progreso_validaciones
  set estado = case when _aprobar then 'aprobada' else 'rechazada' end,
      revisado_por = v_uid, revisado_en = now(), evento_id = v_evento
  where id = _validacion_id;
  return true;
end;
$$;

-- Lectura aislada por participante. Escrituras solo mediante funciones controladas.
alter table public.aurum_progreso_perfiles enable row level security;
alter table public.aurum_progreso_eventos enable row level security;
alter table public.aurum_progreso_logros enable row level security;
alter table public.aurum_progreso_logros_obtenidos enable row level security;
alter table public.aurum_progreso_retos enable row level security;
alter table public.aurum_progreso_retos_participantes enable row level security;
alter table public.aurum_progreso_validaciones enable row level security;

revoke all on public.aurum_progreso_perfiles, public.aurum_progreso_eventos,
  public.aurum_progreso_logros, public.aurum_progreso_logros_obtenidos,
  public.aurum_progreso_retos, public.aurum_progreso_retos_participantes,
  public.aurum_progreso_validaciones from anon, authenticated;

grant select on public.aurum_progreso_perfiles, public.aurum_progreso_eventos,
  public.aurum_progreso_logros, public.aurum_progreso_logros_obtenidos,
  public.aurum_progreso_retos, public.aurum_progreso_retos_participantes,
  public.aurum_progreso_validaciones to authenticated;

drop policy if exists aurum_progreso_perfiles_select on public.aurum_progreso_perfiles;
create policy aurum_progreso_perfiles_select on public.aurum_progreso_perfiles
for select to authenticated using (
  public.has_role(auth.uid(), 'dueno'::public.app_role) or exists (
    select 1 from public.participante_cuentas pc
    where pc.participante_id = aurum_progreso_perfiles.participante_id
      and pc.user_id = auth.uid() and pc.estado = 'activo'
  )
);

drop policy if exists aurum_progreso_eventos_select on public.aurum_progreso_eventos;
create policy aurum_progreso_eventos_select on public.aurum_progreso_eventos
for select to authenticated using (
  public.has_role(auth.uid(), 'dueno'::public.app_role) or exists (
    select 1 from public.participante_cuentas pc
    where pc.participante_id = aurum_progreso_eventos.participante_id
      and pc.user_id = auth.uid() and pc.estado = 'activo'
  )
);

drop policy if exists aurum_progreso_logros_select on public.aurum_progreso_logros;
create policy aurum_progreso_logros_select on public.aurum_progreso_logros
for select to authenticated using (true);

drop policy if exists aurum_progreso_logros_obtenidos_select on public.aurum_progreso_logros_obtenidos;
create policy aurum_progreso_logros_obtenidos_select on public.aurum_progreso_logros_obtenidos
for select to authenticated using (
  public.has_role(auth.uid(), 'dueno'::public.app_role) or exists (
    select 1 from public.participante_cuentas pc
    where pc.participante_id = aurum_progreso_logros_obtenidos.participante_id
      and pc.user_id = auth.uid() and pc.estado = 'activo'
  )
);

drop policy if exists aurum_progreso_retos_select on public.aurum_progreso_retos;
create policy aurum_progreso_retos_select on public.aurum_progreso_retos
for select to authenticated using (true);

drop policy if exists aurum_progreso_retos_participantes_select on public.aurum_progreso_retos_participantes;
create policy aurum_progreso_retos_participantes_select on public.aurum_progreso_retos_participantes
for select to authenticated using (
  public.has_role(auth.uid(), 'dueno'::public.app_role) or exists (
    select 1 from public.participante_cuentas pc
    where pc.participante_id = aurum_progreso_retos_participantes.participante_id
      and pc.user_id = auth.uid() and pc.estado = 'activo'
  )
);

drop policy if exists aurum_progreso_validaciones_select on public.aurum_progreso_validaciones;
create policy aurum_progreso_validaciones_select on public.aurum_progreso_validaciones
for select to authenticated using (
  public.has_role(auth.uid(), 'dueno'::public.app_role) or exists (
    select 1 from public.participante_cuentas pc
    where pc.participante_id = aurum_progreso_validaciones.participante_id
      and pc.user_id = auth.uid() and pc.estado = 'activo'
  )
);

revoke all on function public.aurum_progreso_registrar_evento(text,text,jsonb) from public, anon;
grant execute on function public.aurum_progreso_registrar_evento(text,text,jsonb) to authenticated;
revoke all on function public.aurum_progreso_resolver_validacion(uuid,boolean) from public, anon, authenticated;
grant execute on function public.aurum_progreso_resolver_validacion(uuid,boolean) to authenticated;
revoke all on function public.aurum_progreso_nivel(bigint) from public, anon;
grant execute on function public.aurum_progreso_nivel(bigint) to authenticated;

insert into public.aurum_progreso_logros(codigo,nombre,descripcion,xp_referencia)
values
 ('aprendiz','Aprendiz','Primeros pasos en AURUM LAB',0),
 ('artesano','Artesano','Alcanza 500 XP',500),
 ('maestro_joyero','Maestro Joyero','Alcanza 1,500 XP',1500),
 ('diamante','Diamante','Alcanza 3,500 XP',3500),
 ('leyenda_aurum','Leyenda AURUM','Alcanza 7,000 XP',7000)
on conflict (codigo) do nothing;

commit;

-- Acciones disponibles para la funcion:
-- catalogo_primer_producto: 100 XP (producto publicado existente).
-- catalogo_configurado: 100 XP (catalogo visible con slug).
-- pedido_primero_completado: 150 XP.
-- pedidos_10_completados: 250 XP.
-- pedidos_50_completados: 400 XP.
-- pedidos_100_completados: 600 XP.
-- actividad_mensual: 100 XP, una vez por referencia actividad:AAAA-MM.
-- Perfil comercial, aportes comunitarios y asistencia presencial requieren validacion.
-- No se conceden puntos retroactivos automaticamente.

         or substring(v_ref from 11) <> to_char(now(), 'YYYY-MM') then
        raise exception 'Solo se puede reclamar la actividad del mes en curso';
      end if;
      if exists (
        select 1 from public.pedidos p
        where p.participante_id = v_participante
          and (p.estado = 'Entregado' or p.entregado_at is not null)
          and to_char(coalesce(p.entregado_at, p.updated_at), 'YYYY-MM') = substring(v_ref from 11)
      ) then v_xp := 100; end if;
    else
      raise exception 'Accion XP no reconocida';
  end case;

  if v_xp is null then raise exception 'La accion aun no cumple las condiciones verificables'; end if;

  insert into public.aurum_progreso_eventos
    (participante_id, actor_user_id, codigo, xp, referencia, metadata)
  values (v_participante, v_uid, _codigo, v_xp, v_ref, coalesce(_metadata, '{}'::jsonb))
  on conflict (participante_id, codigo, referencia) do nothing;

  get diagnostics v_insertadas = row_count;
  if v_insertadas = 0 then return false; end if;

  insert into public.aurum_progreso_perfiles(participante_id, xp_total)
  values (v_participante, v_xp)
  on conflict (participante_id) do update
    set xp_total = public.aurum_progreso_perfiles.xp_total + excluded.xp_total,
        actualizado_en = now();

  return true;
end;
$$;

-- La administracion global puede revisar validaciones; el equipo solo crea solicitudes propias.
create or replace function public.aurum_progreso_resolver_validacion(
  _validacion_id uuid,
  _aprobar boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.aurum_progreso_validaciones%rowtype;
  v_uid uuid := auth.uid();
  v_evento uuid;
begin
  if v_uid is null or not public.has_role(v_uid, 'dueno'::public.app_role) then
    raise exception 'Solo el propietario de AURUM LAB puede validar reconocimientos';
  end if;

  select * into v_row from public.aurum_progreso_validaciones
  where id = _validacion_id for update;
  if not found then raise exception 'Validacion no encontrada'; end if;
  if v_row.estado <> 'pendiente' then return false; end if;

  if _aprobar then
    insert into public.aurum_progreso_eventos
      (participante_id, actor_user_id, codigo, xp, referencia, metadata)
    values (v_row.participante_id, v_row.actor_user_id, v_row.codigo,
            v_row.xp, 'validacion:' || v_row.id::text,
            jsonb_build_object('descripcion', v_row.descripcion, 'validado_por', v_uid))
    returning id into v_evento;

    insert into public.aurum_progreso_perfiles(participante_id, xp_total)
    values (v_row.participante_id, v_row.xp)
    on conflict (participante_id) do update
      set xp_total = public.aurum_progreso_perfiles.xp_total + excluded.xp_total,
          actualizado_en = now();
  end if;

  update public.aurum_progreso_validaciones
  set estado = case when _aprobar then 'aprobada' else 'rechazada' end,
      revisado_por = v_uid, revisado_en = now(), evento_id = v_evento
  where id = _validacion_id;
  return true;
end;
$$;

-- Lectura aislada por participante. Escrituras solo mediante funciones controladas.
alter table public.aurum_progreso_perfiles enable row level security;
alter table public.aurum_progreso_eventos enable row level security;
alter table public.aurum_progreso_logros enable row level security;
alter table public.aurum_progreso_logros_obtenidos enable row level security;
alter table public.aurum_progreso_retos enable row level security;
alter table public.aurum_progreso_retos_participantes enable row level security;
alter table public.aurum_progreso_validaciones enable row level security;

revoke all on public.aurum_progreso_perfiles, public.aurum_progreso_eventos,
  public.aurum_progreso_logros, public.aurum_progreso_logros_obtenidos,
  public.aurum_progreso_retos, public.aurum_progreso_retos_participantes,
  public.aurum_progreso_validaciones from anon, authenticated;

grant select on public.aurum_progreso_perfiles, public.aurum_progreso_eventos,
  public.aurum_progreso_logros, public.aurum_progreso_logros_obtenidos,
  public.aurum_progreso_retos, public.aurum_progreso_retos_participantes,
  public.aurum_progreso_validaciones to authenticated;

create policy aurum_progreso_perfiles_select on public.aurum_progreso_perfiles
for select to authenticated using (
  public.has_role(auth.uid(), 'dueno'::public.app_role) or exists (
    select 1 from public.participante_cuentas pc
    where pc.participante_id = aurum_progreso_perfiles.participante_id
      and pc.user_id = auth.uid() and pc.estado = 'activo'
  )
);

create policy aurum_progreso_eventos_select on public.aurum_progreso_eventos
for select to authenticated using (
  public.has_role(auth.uid(), 'dueno'::public.app_role) or exists (
    select 1 from public.participante_cuentas pc
    where pc.participante_id = aurum_progreso_eventos.participante_id
      and pc.user_id = auth.uid() and pc.estado = 'activo'
  )
);

create policy aurum_progreso_logros_select on public.aurum_progreso_logros
for select to authenticated using (true);

create policy aurum_progreso_logros_obtenidos_select on public.aurum_progreso_logros_obtenidos
for select to authenticated using (
  public.has_role(auth.uid(), 'dueno'::public.app_role) or exists (
    select 1 from public.participante_cuentas pc
    where pc.participante_id = aurum_progreso_logros_obtenidos.participante_id
      and pc.user_id = auth.uid() and pc.estado = 'activo'
  )
);

create policy aurum_progreso_retos_select on public.aurum_progreso_retos
for select to authenticated using (true);

create policy aurum_progreso_retos_participantes_select on public.aurum_progreso_retos_participantes
for select to authenticated using (
  public.has_role(auth.uid(), 'dueno'::public.app_role) or exists (
    select 1 from public.participante_cuentas pc
    where pc.participante_id = aurum_progreso_retos_participantes.participante_id
      and pc.user_id = auth.uid() and pc.estado = 'activo'
  )
);

create policy aurum_progreso_validaciones_select on public.aurum_progreso_validaciones
for select to authenticated using (
  public.has_role(auth.uid(), 'dueno'::public.app_role) or exists (
    select 1 from public.participante_cuentas pc
    where pc.participante_id = aurum_progreso_validaciones.participante_id
      and pc.user_id = auth.uid() and pc.estado = 'activo'
  )
);

revoke all on function public.aurum_progreso_registrar_evento(text,text,jsonb) from public, anon;
grant execute on function public.aurum_progreso_registrar_evento(text,text,jsonb) to authenticated;
revoke all on function public.aurum_progreso_resolver_validacion(uuid,boolean) from public, anon, authenticated;
grant execute on function public.aurum_progreso_resolver_validacion(uuid,boolean) to authenticated;
revoke all on function public.aurum_progreso_nivel(bigint) from public, anon;
grant execute on function public.aurum_progreso_nivel(bigint) to authenticated;

insert into public.aurum_progreso_logros(codigo,nombre,descripcion,xp_referencia)
values
 ('aprendiz','Aprendiz','Primeros pasos en AURUM LAB',0),
 ('artesano','Artesano','Alcanza 500 XP',500),
 ('maestro_joyero','Maestro Joyero','Alcanza 1,500 XP',1500),
 ('diamante','Diamante','Alcanza 3,500 XP',3500),
 ('leyenda_aurum','Leyenda AURUM','Alcanza 7,000 XP',7000)
on conflict (codigo) do nothing;

commit;

-- Acciones disponibles para la funcion:
-- catalogo_primer_producto: 100 XP (producto publicado existente).
-- catalogo_configurado: 100 XP (catalogo visible con slug).
-- pedido_primero_completado: 150 XP.
-- pedidos_10_completados: 250 XP.
-- pedidos_50_completados: 400 XP.
-- pedidos_100_completados: 600 XP.
-- actividad_mensual: 100 XP, una vez por referencia actividad:AAAA-MM.
-- Perfil comercial, aportes comunitarios y asistencia presencial requieren validacion.
-- No se conceden puntos retroactivos automaticamente.
