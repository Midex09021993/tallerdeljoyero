-- Reclamación automática del regalo navideño desde el comunicado de AURUM LAB.
-- El permiso se concede sobre la carpeta original de Mi Nube; no se duplican archivos.
begin;

create table if not exists public.aurum_regalos_reclamaciones (
  id uuid primary key default gen_random_uuid(),
  campana text not null,
  destinatario_participante_id uuid not null references public.ecosistema_participantes(id) on delete cascade,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  comparticion_id uuid not null references public.mi_nube_compartidas(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint aurum_regalos_reclamaciones_unica unique (campana, destinatario_participante_id)
);

create index if not exists aurum_regalos_reclamaciones_fecha_idx
  on public.aurum_regalos_reclamaciones(campana, created_at desc);

alter table public.aurum_regalos_reclamaciones enable row level security;
revoke all on table public.aurum_regalos_reclamaciones from anon, authenticated;

create or replace function public.reclamar_regalo_navidad_aurum()
returns table (comparticion_id uuid, taller_nombre text, ya_reclamado boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_participante uuid;
  v_nombre text;
  v_propietario_participante uuid;
  v_propietario_usuario uuid;
  v_comparticion uuid;
  v_ya_reclamado boolean := false;
  v_filas_insertadas integer := 0;
  v_carpeta constant text := 'REGALO_NAVIDAD_AURUM_2026';
  v_campana constant text := 'navidad-2026';
begin
  if v_usuario is null then
    raise exception 'Debes iniciar sesión para reclamar el regalo.';
  end if;

  select ep.id, ep.nombre
    into v_participante, v_nombre
  from public.participante_cuentas pc
  join public.ecosistema_participantes ep on ep.id = pc.participante_id
  where pc.user_id = v_usuario
    and pc.estado = 'activo'
    and ep.estado = 'activo'
    and ep.tipo_participante = 'organizacion'
  order by pc.created_at asc
  limit 1;

  if v_participante is null then
    raise exception 'Tu cuenta no tiene un taller activo vinculado.';
  end if;

  select case when split_part(o.name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
  where o.bucket_id = 'mi-nube'
    and split_part(o.name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
    and origen.estado = 'activo'
  order by o.created_at asc
  limit 1;

  if v_propietario_participante is null or v_propietario_usuario is null then
    raise exception 'El regalo todavía no está disponible en Mi Nube. Contacta con AURUM LAB.';
  end if;

  if v_participante = v_propietario_participante then
    raise exception 'Esta cuenta corresponde al taller propietario del regalo.';
  end if;

  insert into public.mi_nube_compartidas (
    propietario_participante_id, propietario_usuario_id, carpeta,
    destinatario_participante_id, creado_por, revoked_at
  ) values (
    v_propietario_participante, v_propietario_usuario, v_carpeta,
    v_participante, v_propietario_usuario, null
  )
  on conflict (propietario_usuario_id, propietario_participante_id, carpeta, destinatario_participante_id)
  do update set revoked_at = null
  returning id into v_comparticion;

  insert into public.aurum_regalos_reclamaciones (
    campana, destinatario_participante_id, usuario_id, comparticion_id
  ) values (v_campana, v_participante, v_usuario, v_comparticion)
  on conflict (campana, destinatario_participante_id) do nothing;

  get diagnostics v_filas_insertadas = row_count;
  v_ya_reclamado := v_filas_insertadas = 0;

  return query select v_comparticion, v_nombre, v_ya_reclamado;
end;
$$;

create or replace function public.listar_reclamaciones_regalo_navidad_aurum()
returns table (
  taller_id uuid,
  taller_nombre text,
  ciudad text,
  reclamado_en timestamptz,
  acceso_activo boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.user_roles ur
    join public.participante_cuentas pc on pc.user_id = ur.user_id and pc.estado = 'activo'
    join public.ecosistema_participantes ep on ep.id = pc.participante_id
    where ur.user_id = auth.uid()
      and ur.role = 'dueno'
      and lower(trim(ep.nombre)) = 'fadilab'
      and ep.estado = 'activo'
  ) then
    raise exception 'No tienes permiso para consultar las reclamaciones.';
  end if;

  return query
  select r.destinatario_participante_id, ep.nombre, ep.ciudad, r.created_at,
    (s.revoked_at is null)
  from public.aurum_regalos_reclamaciones r
  join public.ecosistema_participantes ep on ep.id = r.destinatario_participante_id
  join public.mi_nube_compartidas s on s.id = r.comparticion_id
  where r.campana = 'navidad-2026'
  order by r.created_at desc;
end;
$$;

revoke all on function public.reclamar_regalo_navidad_aurum() from public, anon;
grant execute on function public.reclamar_regalo_navidad_aurum() to authenticated;
revoke all on function public.listar_reclamaciones_regalo_navidad_aurum() from public, anon;
grant execute on function public.listar_reclamaciones_regalo_navidad_aurum() to authenticated;

comment on table public.aurum_regalos_reclamaciones is
  'Registro de talleres que reclaman regalos de campañas AURUM LAB; el acceso se concede mediante mi_nube_compartidas.';

-- Conecta el CTA del comunicado navideño existente con la reclamación autenticada.
update public.aurum_comunicados
set etiqueta_boton = 'Reclamar mi regalo 3D',
    url_boton = '/mi-nube?reclamar-regalo=navidad-2026'
where titulo = 'Una Navidad para celebrar y brillar'
  and activo = true;

commit;

    and split_part(o.name, '/', 2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
    and origen.estado = 'activo'
  order by o.created_at asc
  limit 1;

  if v_propietario_participante is null or v_propietario_usuario is null then
    raise exception 'El regalo todavía no está disponible en Mi Nube. Contacta con AURUM LAB.';
  end if;

  if v_participante = v_propietario_participante then
    raise exception 'Esta cuenta corresponde al taller propietario del regalo.';
  end if;

  insert into public.mi_nube_compartidas (
    propietario_participante_id, propietario_usuario_id, carpeta,
    destinatario_participante_id, creado_por, revoked_at
  ) values (
    v_propietario_participante, v_propietario_usuario, v_carpeta,
    v_participante, v_propietario_usuario, null
  )
  on conflict (propietario_usuario_id, propietario_participante_id, carpeta, destinatario_participante_id)
  do update set revoked_at = null
  returning id into v_comparticion;

  insert into public.aurum_regalos_reclamaciones (
    campana, destinatario_participante_id, usuario_id, comparticion_id
  ) values (v_campana, v_participante, v_usuario, v_comparticion)
  on conflict (campana, destinatario_participante_id) do nothing;

  get diagnostics v_filas_insertadas = row_count;
  v_ya_reclamado := v_filas_insertadas = 0;

  return query select v_comparticion, v_nombre, v_ya_reclamado;
end;
$$;

create or replace function public.listar_reclamaciones_regalo_navidad_aurum()
returns table (
  taller_id uuid,
  taller_nombre text,
  ciudad text,
  reclamado_en timestamptz,
  acceso_activo boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.user_roles ur
    join public.participante_cuentas pc on pc.user_id = ur.user_id and pc.estado = 'activo'
    join public.ecosistema_participantes ep on ep.id = pc.participante_id
    where ur.user_id = auth.uid()
      and ur.role = 'dueno'
      and lower(trim(ep.nombre)) = 'fadilab'
      and ep.estado = 'activo'
  ) then
    raise exception 'No tienes permiso para consultar las reclamaciones.';
  end if;

  return query
  select r.destinatario_participante_id, ep.nombre, ep.ciudad, r.created_at,
    (s.revoked_at is null)
  from public.aurum_regalos_reclamaciones r
  join public.ecosistema_participantes ep on ep.id = r.destinatario_participante_id
  join public.mi_nube_compartidas s on s.id = r.comparticion_id
  where r.campana = 'navidad-2026'
  order by r.created_at desc;
end;
$$;

revoke all on function public.reclamar_regalo_navidad_aurum() from public, anon;
grant execute on function public.reclamar_regalo_navidad_aurum() to authenticated;
revoke all on function public.listar_reclamaciones_regalo_navidad_aurum() from public, anon;
grant execute on function public.listar_reclamaciones_regalo_navidad_aurum() to authenticated;

comment on table public.aurum_regalos_reclamaciones is
  'Registro de talleres que reclaman regalos de campañas AURUM LAB; el acceso se concede mediante mi_nube_compartidas.';

commit;

    and split_part(o.name, '/', 3) = v_carpeta
    and lower(trim(origen.nombre)) = 'fadilab'
    and origen.estado = 'activo'
  order by o.created_at asc
  limit 1;

  if v_propietario_participante is null or v_propietario_usuario is null then
    raise exception 'El regalo todavía no está disponible en Mi Nube. Contacta con AURUM LAB.';
  end if;

  if v_participante = v_propietario_participante then
    raise exception 'Esta cuenta corresponde al taller propietario del regalo.';
  end if;

  insert into public.mi_nube_compartidas (
    propietario_participante_id, propietario_usuario_id, carpeta,
    destinatario_participante_id, creado_por, revoked_at
  ) values (
    v_propietario_participante, v_propietario_usuario, v_carpeta,
    v_participante, v_propietario_usuario, null
  )
  on conflict (propietario_usuario_id, propietario_participante_id, carpeta, destinatario_participante_id)
  do update set revoked_at = null
  returning id into v_comparticion;

  insert into public.aurum_regalos_reclamaciones (
    campana, destinatario_participante_id, usuario_id, comparticion_id
  ) values (v_campana, v_participante, v_usuario, v_comparticion)
  on conflict (campana, destinatario_participante_id) do nothing;

  get diagnostics v_filas_insertadas = row_count;
  v_ya_reclamado := v_filas_insertadas = 0;

  return query select v_comparticion, v_nombre, v_ya_reclamado;
end;
$$;

create or replace function public.listar_reclamaciones_regalo_navidad_aurum()
returns table (
  taller_id uuid,
  taller_nombre text,
  ciudad text,
  reclamado_en timestamptz,
  acceso_activo boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.user_roles ur
    join public.participante_cuentas pc on pc.user_id = ur.user_id and pc.estado = 'activo'
    join public.ecosistema_participantes ep on ep.id = pc.participante_id
    where ur.user_id = auth.uid()
      and ur.role = 'dueno'
      and lower(trim(ep.nombre)) = 'fadilab'
      and ep.estado = 'activo'
  ) then
    raise exception 'No tienes permiso para consultar las reclamaciones.';
  end if;

  return query
  select r.destinatario_participante_id, ep.nombre, ep.ciudad, r.created_at,
    (s.revoked_at is null)
  from public.aurum_regalos_reclamaciones r
  join public.ecosistema_participantes ep on ep.id = r.destinatario_participante_id
  join public.mi_nube_compartidas s on s.id = r.comparticion_id
  where r.campana = 'navidad-2026'
  order by r.created_at desc;
end;
$$;

revoke all on function public.reclamar_regalo_navidad_aurum() from public, anon;
grant execute on function public.reclamar_regalo_navidad_aurum() to authenticated;
revoke all on function public.listar_reclamaciones_regalo_navidad_aurum() from public, anon;
grant execute on function public.listar_reclamaciones_regalo_navidad_aurum() to authenticated;

comment on table public.aurum_regalos_reclamaciones is
  'Registro de talleres que reclaman regalos de campañas AURUM LAB; el acceso se concede mediante mi_nube_compartidas.';

commit;
 then split_part(o.name, '/', 1)::uuid end,
         case when split_part(o.name, '/', 2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
  where o.bucket_id = 'mi-nube'
    and split_part(o.name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
    and origen.estado = 'activo'
  order by o.created_at asc
  limit 1;

  if v_propietario_participante is null or v_propietario_usuario is null then
    raise exception 'El regalo todavía no está disponible en Mi Nube. Contacta con AURUM LAB.';
  end if;

  if v_participante = v_propietario_participante then
    raise exception 'Esta cuenta corresponde al taller propietario del regalo.';
  end if;

  insert into public.mi_nube_compartidas (
    propietario_participante_id, propietario_usuario_id, carpeta,
    destinatario_participante_id, creado_por, revoked_at
  ) values (
    v_propietario_participante, v_propietario_usuario, v_carpeta,
    v_participante, v_propietario_usuario, null
  )
  on conflict (propietario_usuario_id, propietario_participante_id, carpeta, destinatario_participante_id)
  do update set revoked_at = null
  returning id into v_comparticion;

  insert into public.aurum_regalos_reclamaciones (
    campana, destinatario_participante_id, usuario_id, comparticion_id
  ) values (v_campana, v_participante, v_usuario, v_comparticion)
  on conflict (campana, destinatario_participante_id) do nothing;

  get diagnostics v_filas_insertadas = row_count;
  v_ya_reclamado := v_filas_insertadas = 0;

  return query select v_comparticion, v_nombre, v_ya_reclamado;
end;
$$;

create or replace function public.listar_reclamaciones_regalo_navidad_aurum()
returns table (
  taller_id uuid,
  taller_nombre text,
  ciudad text,
  reclamado_en timestamptz,
  acceso_activo boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.user_roles ur
    join public.participante_cuentas pc on pc.user_id = ur.user_id and pc.estado = 'activo'
    join public.ecosistema_participantes ep on ep.id = pc.participante_id
    where ur.user_id = auth.uid()
      and ur.role = 'dueno'
      and lower(trim(ep.nombre)) = 'fadilab'
      and ep.estado = 'activo'
  ) then
    raise exception 'No tienes permiso para consultar las reclamaciones.';
  end if;

  return query
  select r.destinatario_participante_id, ep.nombre, ep.ciudad, r.created_at,
    (s.revoked_at is null)
  from public.aurum_regalos_reclamaciones r
  join public.ecosistema_participantes ep on ep.id = r.destinatario_participante_id
  join public.mi_nube_compartidas s on s.id = r.comparticion_id
  where r.campana = 'navidad-2026'
  order by r.created_at desc;
end;
$$;

revoke all on function public.reclamar_regalo_navidad_aurum() from public, anon;
grant execute on function public.reclamar_regalo_navidad_aurum() to authenticated;
revoke all on function public.listar_reclamaciones_regalo_navidad_aurum() from public, anon;
grant execute on function public.listar_reclamaciones_regalo_navidad_aurum() to authenticated;

comment on table public.aurum_regalos_reclamaciones is
  'Registro de talleres que reclaman regalos de campañas AURUM LAB; el acceso se concede mediante mi_nube_compartidas.';

-- Conecta el CTA del comunicado navideño existente con la reclamación autenticada.
update public.aurum_comunicados
set etiqueta_boton = 'Reclamar mi regalo 3D',
    url_boton = '/mi-nube?reclamar-regalo=navidad-2026'
where titulo = 'Una Navidad para celebrar y brillar'
  and activo = true;

commit;

    and split_part(o.name, '/', 2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
    and origen.estado = 'activo'
  order by o.created_at asc
  limit 1;

  if v_propietario_participante is null or v_propietario_usuario is null then
    raise exception 'El regalo todavía no está disponible en Mi Nube. Contacta con AURUM LAB.';
  end if;

  if v_participante = v_propietario_participante then
    raise exception 'Esta cuenta corresponde al taller propietario del regalo.';
  end if;

  insert into public.mi_nube_compartidas (
    propietario_participante_id, propietario_usuario_id, carpeta,
    destinatario_participante_id, creado_por, revoked_at
  ) values (
    v_propietario_participante, v_propietario_usuario, v_carpeta,
    v_participante, v_propietario_usuario, null
  )
  on conflict (propietario_usuario_id, propietario_participante_id, carpeta, destinatario_participante_id)
  do update set revoked_at = null
  returning id into v_comparticion;

  insert into public.aurum_regalos_reclamaciones (
    campana, destinatario_participante_id, usuario_id, comparticion_id
  ) values (v_campana, v_participante, v_usuario, v_comparticion)
  on conflict (campana, destinatario_participante_id) do nothing;

  get diagnostics v_filas_insertadas = row_count;
  v_ya_reclamado := v_filas_insertadas = 0;

  return query select v_comparticion, v_nombre, v_ya_reclamado;
end;
$$;

create or replace function public.listar_reclamaciones_regalo_navidad_aurum()
returns table (
  taller_id uuid,
  taller_nombre text,
  ciudad text,
  reclamado_en timestamptz,
  acceso_activo boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.user_roles ur
    join public.participante_cuentas pc on pc.user_id = ur.user_id and pc.estado = 'activo'
    join public.ecosistema_participantes ep on ep.id = pc.participante_id
    where ur.user_id = auth.uid()
      and ur.role = 'dueno'
      and lower(trim(ep.nombre)) = 'fadilab'
      and ep.estado = 'activo'
  ) then
    raise exception 'No tienes permiso para consultar las reclamaciones.';
  end if;

  return query
  select r.destinatario_participante_id, ep.nombre, ep.ciudad, r.created_at,
    (s.revoked_at is null)
  from public.aurum_regalos_reclamaciones r
  join public.ecosistema_participantes ep on ep.id = r.destinatario_participante_id
  join public.mi_nube_compartidas s on s.id = r.comparticion_id
  where r.campana = 'navidad-2026'
  order by r.created_at desc;
end;
$$;

revoke all on function public.reclamar_regalo_navidad_aurum() from public, anon;
grant execute on function public.reclamar_regalo_navidad_aurum() to authenticated;
revoke all on function public.listar_reclamaciones_regalo_navidad_aurum() from public, anon;
grant execute on function public.listar_reclamaciones_regalo_navidad_aurum() to authenticated;

comment on table public.aurum_regalos_reclamaciones is
  'Registro de talleres que reclaman regalos de campañas AURUM LAB; el acceso se concede mediante mi_nube_compartidas.';

commit;

    and split_part(o.name, '/', 3) = v_carpeta
    and lower(trim(origen.nombre)) = 'fadilab'
    and origen.estado = 'activo'
  order by o.created_at asc
  limit 1;

  if v_propietario_participante is null or v_propietario_usuario is null then
    raise exception 'El regalo todavía no está disponible en Mi Nube. Contacta con AURUM LAB.';
  end if;

  if v_participante = v_propietario_participante then
    raise exception 'Esta cuenta corresponde al taller propietario del regalo.';
  end if;

  insert into public.mi_nube_compartidas (
    propietario_participante_id, propietario_usuario_id, carpeta,
    destinatario_participante_id, creado_por, revoked_at
  ) values (
    v_propietario_participante, v_propietario_usuario, v_carpeta,
    v_participante, v_propietario_usuario, null
  )
  on conflict (propietario_usuario_id, propietario_participante_id, carpeta, destinatario_participante_id)
  do update set revoked_at = null
  returning id into v_comparticion;

  insert into public.aurum_regalos_reclamaciones (
    campana, destinatario_participante_id, usuario_id, comparticion_id
  ) values (v_campana, v_participante, v_usuario, v_comparticion)
  on conflict (campana, destinatario_participante_id) do nothing;

  get diagnostics v_filas_insertadas = row_count;
  v_ya_reclamado := v_filas_insertadas = 0;

  return query select v_comparticion, v_nombre, v_ya_reclamado;
end;
$$;

create or replace function public.listar_reclamaciones_regalo_navidad_aurum()
returns table (
  taller_id uuid,
  taller_nombre text,
  ciudad text,
  reclamado_en timestamptz,
  acceso_activo boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.user_roles ur
    join public.participante_cuentas pc on pc.user_id = ur.user_id and pc.estado = 'activo'
    join public.ecosistema_participantes ep on ep.id = pc.participante_id
    where ur.user_id = auth.uid()
      and ur.role = 'dueno'
      and lower(trim(ep.nombre)) = 'fadilab'
      and ep.estado = 'activo'
  ) then
    raise exception 'No tienes permiso para consultar las reclamaciones.';
  end if;

  return query
  select r.destinatario_participante_id, ep.nombre, ep.ciudad, r.created_at,
    (s.revoked_at is null)
  from public.aurum_regalos_reclamaciones r
  join public.ecosistema_participantes ep on ep.id = r.destinatario_participante_id
  join public.mi_nube_compartidas s on s.id = r.comparticion_id
  where r.campana = 'navidad-2026'
  order by r.created_at desc;
end;
$$;

revoke all on function public.reclamar_regalo_navidad_aurum() from public, anon;
grant execute on function public.reclamar_regalo_navidad_aurum() to authenticated;
revoke all on function public.listar_reclamaciones_regalo_navidad_aurum() from public, anon;
grant execute on function public.listar_reclamaciones_regalo_navidad_aurum() to authenticated;

comment on table public.aurum_regalos_reclamaciones is
  'Registro de talleres que reclaman regalos de campañas AURUM LAB; el acceso se concede mediante mi_nube_compartidas.';

commit;
 then split_part(o.name, '/', 2)::uuid end
    into v_propietario_participante, v_propietario_usuario
  from storage.objects o
  join public.ecosistema_participantes origen
    on origen.id = case when split_part(o.name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
  where o.bucket_id = 'mi-nube'
    and split_part(o.name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
    and origen.estado = 'activo'
  order by o.created_at asc
  limit 1;

  if v_propietario_participante is null or v_propietario_usuario is null then
    raise exception 'El regalo todavía no está disponible en Mi Nube. Contacta con AURUM LAB.';
  end if;

  if v_participante = v_propietario_participante then
    raise exception 'Esta cuenta corresponde al taller propietario del regalo.';
  end if;

  insert into public.mi_nube_compartidas (
    propietario_participante_id, propietario_usuario_id, carpeta,
    destinatario_participante_id, creado_por, revoked_at
  ) values (
    v_propietario_participante, v_propietario_usuario, v_carpeta,
    v_participante, v_propietario_usuario, null
  )
  on conflict (propietario_usuario_id, propietario_participante_id, carpeta, destinatario_participante_id)
  do update set revoked_at = null
  returning id into v_comparticion;

  insert into public.aurum_regalos_reclamaciones (
    campana, destinatario_participante_id, usuario_id, comparticion_id
  ) values (v_campana, v_participante, v_usuario, v_comparticion)
  on conflict (campana, destinatario_participante_id) do nothing;

  get diagnostics v_filas_insertadas = row_count;
  v_ya_reclamado := v_filas_insertadas = 0;

  return query select v_comparticion, v_nombre, v_ya_reclamado;
end;
$$;

create or replace function public.listar_reclamaciones_regalo_navidad_aurum()
returns table (
  taller_id uuid,
  taller_nombre text,
  ciudad text,
  reclamado_en timestamptz,
  acceso_activo boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.user_roles ur
    join public.participante_cuentas pc on pc.user_id = ur.user_id and pc.estado = 'activo'
    join public.ecosistema_participantes ep on ep.id = pc.participante_id
    where ur.user_id = auth.uid()
      and ur.role = 'dueno'
      and lower(trim(ep.nombre)) = 'fadilab'
      and ep.estado = 'activo'
  ) then
    raise exception 'No tienes permiso para consultar las reclamaciones.';
  end if;

  return query
  select r.destinatario_participante_id, ep.nombre, ep.ciudad, r.created_at,
    (s.revoked_at is null)
  from public.aurum_regalos_reclamaciones r
  join public.ecosistema_participantes ep on ep.id = r.destinatario_participante_id
  join public.mi_nube_compartidas s on s.id = r.comparticion_id
  where r.campana = 'navidad-2026'
  order by r.created_at desc;
end;
$$;

revoke all on function public.reclamar_regalo_navidad_aurum() from public, anon;
grant execute on function public.reclamar_regalo_navidad_aurum() to authenticated;
revoke all on function public.listar_reclamaciones_regalo_navidad_aurum() from public, anon;
grant execute on function public.listar_reclamaciones_regalo_navidad_aurum() to authenticated;

comment on table public.aurum_regalos_reclamaciones is
  'Registro de talleres que reclaman regalos de campañas AURUM LAB; el acceso se concede mediante mi_nube_compartidas.';

-- Conecta el CTA del comunicado navideño existente con la reclamación autenticada.
update public.aurum_comunicados
set etiqueta_boton = 'Reclamar mi regalo 3D',
    url_boton = '/mi-nube?reclamar-regalo=navidad-2026'
where titulo = 'Una Navidad para celebrar y brillar'
  and activo = true;

commit;

    and split_part(o.name, '/', 2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
    and origen.estado = 'activo'
  order by o.created_at asc
  limit 1;

  if v_propietario_participante is null or v_propietario_usuario is null then
    raise exception 'El regalo todavía no está disponible en Mi Nube. Contacta con AURUM LAB.';
  end if;

  if v_participante = v_propietario_participante then
    raise exception 'Esta cuenta corresponde al taller propietario del regalo.';
  end if;

  insert into public.mi_nube_compartidas (
    propietario_participante_id, propietario_usuario_id, carpeta,
    destinatario_participante_id, creado_por, revoked_at
  ) values (
    v_propietario_participante, v_propietario_usuario, v_carpeta,
    v_participante, v_propietario_usuario, null
  )
  on conflict (propietario_usuario_id, propietario_participante_id, carpeta, destinatario_participante_id)
  do update set revoked_at = null
  returning id into v_comparticion;

  insert into public.aurum_regalos_reclamaciones (
    campana, destinatario_participante_id, usuario_id, comparticion_id
  ) values (v_campana, v_participante, v_usuario, v_comparticion)
  on conflict (campana, destinatario_participante_id) do nothing;

  get diagnostics v_filas_insertadas = row_count;
  v_ya_reclamado := v_filas_insertadas = 0;

  return query select v_comparticion, v_nombre, v_ya_reclamado;
end;
$$;

create or replace function public.listar_reclamaciones_regalo_navidad_aurum()
returns table (
  taller_id uuid,
  taller_nombre text,
  ciudad text,
  reclamado_en timestamptz,
  acceso_activo boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.user_roles ur
    join public.participante_cuentas pc on pc.user_id = ur.user_id and pc.estado = 'activo'
    join public.ecosistema_participantes ep on ep.id = pc.participante_id
    where ur.user_id = auth.uid()
      and ur.role = 'dueno'
      and lower(trim(ep.nombre)) = 'fadilab'
      and ep.estado = 'activo'
  ) then
    raise exception 'No tienes permiso para consultar las reclamaciones.';
  end if;

  return query
  select r.destinatario_participante_id, ep.nombre, ep.ciudad, r.created_at,
    (s.revoked_at is null)
  from public.aurum_regalos_reclamaciones r
  join public.ecosistema_participantes ep on ep.id = r.destinatario_participante_id
  join public.mi_nube_compartidas s on s.id = r.comparticion_id
  where r.campana = 'navidad-2026'
  order by r.created_at desc;
end;
$$;

revoke all on function public.reclamar_regalo_navidad_aurum() from public, anon;
grant execute on function public.reclamar_regalo_navidad_aurum() to authenticated;
revoke all on function public.listar_reclamaciones_regalo_navidad_aurum() from public, anon;
grant execute on function public.listar_reclamaciones_regalo_navidad_aurum() to authenticated;

comment on table public.aurum_regalos_reclamaciones is
  'Registro de talleres que reclaman regalos de campañas AURUM LAB; el acceso se concede mediante mi_nube_compartidas.';

commit;

    and split_part(o.name, '/', 3) = v_carpeta
    and lower(trim(origen.nombre)) = 'fadilab'
    and origen.estado = 'activo'
  order by o.created_at asc
  limit 1;

  if v_propietario_participante is null or v_propietario_usuario is null then
    raise exception 'El regalo todavía no está disponible en Mi Nube. Contacta con AURUM LAB.';
  end if;

  if v_participante = v_propietario_participante then
    raise exception 'Esta cuenta corresponde al taller propietario del regalo.';
  end if;

  insert into public.mi_nube_compartidas (
    propietario_participante_id, propietario_usuario_id, carpeta,
    destinatario_participante_id, creado_por, revoked_at
  ) values (
    v_propietario_participante, v_propietario_usuario, v_carpeta,
    v_participante, v_propietario_usuario, null
  )
  on conflict (propietario_usuario_id, propietario_participante_id, carpeta, destinatario_participante_id)
  do update set revoked_at = null
  returning id into v_comparticion;

  insert into public.aurum_regalos_reclamaciones (
    campana, destinatario_participante_id, usuario_id, comparticion_id
  ) values (v_campana, v_participante, v_usuario, v_comparticion)
  on conflict (campana, destinatario_participante_id) do nothing;

  get diagnostics v_filas_insertadas = row_count;
  v_ya_reclamado := v_filas_insertadas = 0;

  return query select v_comparticion, v_nombre, v_ya_reclamado;
end;
$$;

create or replace function public.listar_reclamaciones_regalo_navidad_aurum()
returns table (
  taller_id uuid,
  taller_nombre text,
  ciudad text,
  reclamado_en timestamptz,
  acceso_activo boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.user_roles ur
    join public.participante_cuentas pc on pc.user_id = ur.user_id and pc.estado = 'activo'
    join public.ecosistema_participantes ep on ep.id = pc.participante_id
    where ur.user_id = auth.uid()
      and ur.role = 'dueno'
      and lower(trim(ep.nombre)) = 'fadilab'
      and ep.estado = 'activo'
  ) then
    raise exception 'No tienes permiso para consultar las reclamaciones.';
  end if;

  return query
  select r.destinatario_participante_id, ep.nombre, ep.ciudad, r.created_at,
    (s.revoked_at is null)
  from public.aurum_regalos_reclamaciones r
  join public.ecosistema_participantes ep on ep.id = r.destinatario_participante_id
  join public.mi_nube_compartidas s on s.id = r.comparticion_id
  where r.campana = 'navidad-2026'
  order by r.created_at desc;
end;
$$;

revoke all on function public.reclamar_regalo_navidad_aurum() from public, anon;
grant execute on function public.reclamar_regalo_navidad_aurum() to authenticated;
revoke all on function public.listar_reclamaciones_regalo_navidad_aurum() from public, anon;
grant execute on function public.listar_reclamaciones_regalo_navidad_aurum() to authenticated;

comment on table public.aurum_regalos_reclamaciones is
  'Registro de talleres que reclaman regalos de campañas AURUM LAB; el acceso se concede mediante mi_nube_compartidas.';

commit;
 then split_part(o.name, '/', 1)::uuid end
  where o.bucket_id = 'mi-nube'
    and split_part(o.name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
    and origen.estado = 'activo'
  order by o.created_at asc
  limit 1;

  if v_propietario_participante is null or v_propietario_usuario is null then
    raise exception 'El regalo todavía no está disponible en Mi Nube. Contacta con AURUM LAB.';
  end if;

  if v_participante = v_propietario_participante then
    raise exception 'Esta cuenta corresponde al taller propietario del regalo.';
  end if;

  insert into public.mi_nube_compartidas (
    propietario_participante_id, propietario_usuario_id, carpeta,
    destinatario_participante_id, creado_por, revoked_at
  ) values (
    v_propietario_participante, v_propietario_usuario, v_carpeta,
    v_participante, v_propietario_usuario, null
  )
  on conflict (propietario_usuario_id, propietario_participante_id, carpeta, destinatario_participante_id)
  do update set revoked_at = null
  returning id into v_comparticion;

  insert into public.aurum_regalos_reclamaciones (
    campana, destinatario_participante_id, usuario_id, comparticion_id
  ) values (v_campana, v_participante, v_usuario, v_comparticion)
  on conflict (campana, destinatario_participante_id) do nothing;

  get diagnostics v_filas_insertadas = row_count;
  v_ya_reclamado := v_filas_insertadas = 0;

  return query select v_comparticion, v_nombre, v_ya_reclamado;
end;
$$;

create or replace function public.listar_reclamaciones_regalo_navidad_aurum()
returns table (
  taller_id uuid,
  taller_nombre text,
  ciudad text,
  reclamado_en timestamptz,
  acceso_activo boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.user_roles ur
    join public.participante_cuentas pc on pc.user_id = ur.user_id and pc.estado = 'activo'
    join public.ecosistema_participantes ep on ep.id = pc.participante_id
    where ur.user_id = auth.uid()
      and ur.role = 'dueno'
      and lower(trim(ep.nombre)) = 'fadilab'
      and ep.estado = 'activo'
  ) then
    raise exception 'No tienes permiso para consultar las reclamaciones.';
  end if;

  return query
  select r.destinatario_participante_id, ep.nombre, ep.ciudad, r.created_at,
    (s.revoked_at is null)
  from public.aurum_regalos_reclamaciones r
  join public.ecosistema_participantes ep on ep.id = r.destinatario_participante_id
  join public.mi_nube_compartidas s on s.id = r.comparticion_id
  where r.campana = 'navidad-2026'
  order by r.created_at desc;
end;
$$;

revoke all on function public.reclamar_regalo_navidad_aurum() from public, anon;
grant execute on function public.reclamar_regalo_navidad_aurum() to authenticated;
revoke all on function public.listar_reclamaciones_regalo_navidad_aurum() from public, anon;
grant execute on function public.listar_reclamaciones_regalo_navidad_aurum() to authenticated;

comment on table public.aurum_regalos_reclamaciones is
  'Registro de talleres que reclaman regalos de campañas AURUM LAB; el acceso se concede mediante mi_nube_compartidas.';

-- Conecta el CTA del comunicado navideño existente con la reclamación autenticada.
update public.aurum_comunicados
set etiqueta_boton = 'Reclamar mi regalo 3D',
    url_boton = '/mi-nube?reclamar-regalo=navidad-2026'
where titulo = 'Una Navidad para celebrar y brillar'
  and activo = true;

commit;

    and split_part(o.name, '/', 2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
    and origen.estado = 'activo'
  order by o.created_at asc
  limit 1;

  if v_propietario_participante is null or v_propietario_usuario is null then
    raise exception 'El regalo todavía no está disponible en Mi Nube. Contacta con AURUM LAB.';
  end if;

  if v_participante = v_propietario_participante then
    raise exception 'Esta cuenta corresponde al taller propietario del regalo.';
  end if;

  insert into public.mi_nube_compartidas (
    propietario_participante_id, propietario_usuario_id, carpeta,
    destinatario_participante_id, creado_por, revoked_at
  ) values (
    v_propietario_participante, v_propietario_usuario, v_carpeta,
    v_participante, v_propietario_usuario, null
  )
  on conflict (propietario_usuario_id, propietario_participante_id, carpeta, destinatario_participante_id)
  do update set revoked_at = null
  returning id into v_comparticion;

  insert into public.aurum_regalos_reclamaciones (
    campana, destinatario_participante_id, usuario_id, comparticion_id
  ) values (v_campana, v_participante, v_usuario, v_comparticion)
  on conflict (campana, destinatario_participante_id) do nothing;

  get diagnostics v_filas_insertadas = row_count;
  v_ya_reclamado := v_filas_insertadas = 0;

  return query select v_comparticion, v_nombre, v_ya_reclamado;
end;
$$;

create or replace function public.listar_reclamaciones_regalo_navidad_aurum()
returns table (
  taller_id uuid,
  taller_nombre text,
  ciudad text,
  reclamado_en timestamptz,
  acceso_activo boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.user_roles ur
    join public.participante_cuentas pc on pc.user_id = ur.user_id and pc.estado = 'activo'
    join public.ecosistema_participantes ep on ep.id = pc.participante_id
    where ur.user_id = auth.uid()
      and ur.role = 'dueno'
      and lower(trim(ep.nombre)) = 'fadilab'
      and ep.estado = 'activo'
  ) then
    raise exception 'No tienes permiso para consultar las reclamaciones.';
  end if;

  return query
  select r.destinatario_participante_id, ep.nombre, ep.ciudad, r.created_at,
    (s.revoked_at is null)
  from public.aurum_regalos_reclamaciones r
  join public.ecosistema_participantes ep on ep.id = r.destinatario_participante_id
  join public.mi_nube_compartidas s on s.id = r.comparticion_id
  where r.campana = 'navidad-2026'
  order by r.created_at desc;
end;
$$;

revoke all on function public.reclamar_regalo_navidad_aurum() from public, anon;
grant execute on function public.reclamar_regalo_navidad_aurum() to authenticated;
revoke all on function public.listar_reclamaciones_regalo_navidad_aurum() from public, anon;
grant execute on function public.listar_reclamaciones_regalo_navidad_aurum() to authenticated;

comment on table public.aurum_regalos_reclamaciones is
  'Registro de talleres que reclaman regalos de campañas AURUM LAB; el acceso se concede mediante mi_nube_compartidas.';

commit;

    and split_part(o.name, '/', 3) = v_carpeta
    and lower(trim(origen.nombre)) = 'fadilab'
    and origen.estado = 'activo'
  order by o.created_at asc
  limit 1;

  if v_propietario_participante is null or v_propietario_usuario is null then
    raise exception 'El regalo todavía no está disponible en Mi Nube. Contacta con AURUM LAB.';
  end if;

  if v_participante = v_propietario_participante then
    raise exception 'Esta cuenta corresponde al taller propietario del regalo.';
  end if;

  insert into public.mi_nube_compartidas (
    propietario_participante_id, propietario_usuario_id, carpeta,
    destinatario_participante_id, creado_por, revoked_at
  ) values (
    v_propietario_participante, v_propietario_usuario, v_carpeta,
    v_participante, v_propietario_usuario, null
  )
  on conflict (propietario_usuario_id, propietario_participante_id, carpeta, destinatario_participante_id)
  do update set revoked_at = null
  returning id into v_comparticion;

  insert into public.aurum_regalos_reclamaciones (
    campana, destinatario_participante_id, usuario_id, comparticion_id
  ) values (v_campana, v_participante, v_usuario, v_comparticion)
  on conflict (campana, destinatario_participante_id) do nothing;

  get diagnostics v_filas_insertadas = row_count;
  v_ya_reclamado := v_filas_insertadas = 0;

  return query select v_comparticion, v_nombre, v_ya_reclamado;
end;
$$;

create or replace function public.listar_reclamaciones_regalo_navidad_aurum()
returns table (
  taller_id uuid,
  taller_nombre text,
  ciudad text,
  reclamado_en timestamptz,
  acceso_activo boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.user_roles ur
    join public.participante_cuentas pc on pc.user_id = ur.user_id and pc.estado = 'activo'
    join public.ecosistema_participantes ep on ep.id = pc.participante_id
    where ur.user_id = auth.uid()
      and ur.role = 'dueno'
      and lower(trim(ep.nombre)) = 'fadilab'
      and ep.estado = 'activo'
  ) then
    raise exception 'No tienes permiso para consultar las reclamaciones.';
  end if;

  return query
  select r.destinatario_participante_id, ep.nombre, ep.ciudad, r.created_at,
    (s.revoked_at is null)
  from public.aurum_regalos_reclamaciones r
  join public.ecosistema_participantes ep on ep.id = r.destinatario_participante_id
  join public.mi_nube_compartidas s on s.id = r.comparticion_id
  where r.campana = 'navidad-2026'
  order by r.created_at desc;
end;
$$;

revoke all on function public.reclamar_regalo_navidad_aurum() from public, anon;
grant execute on function public.reclamar_regalo_navidad_aurum() to authenticated;
revoke all on function public.listar_reclamaciones_regalo_navidad_aurum() from public, anon;
grant execute on function public.listar_reclamaciones_regalo_navidad_aurum() to authenticated;

comment on table public.aurum_regalos_reclamaciones is
  'Registro de talleres que reclaman regalos de campañas AURUM LAB; el acceso se concede mediante mi_nube_compartidas.';

commit;
