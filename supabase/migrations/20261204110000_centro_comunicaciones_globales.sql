-- Centro de Comunicaciones Globales de AURUM LAB.
-- Ejecutar manualmente en Lovable Cloud / Supabase SQL Editor.
-- La alerta operativa queda DESACTIVADA por defecto para no interrumpir cuentas.

begin;

create table if not exists public.aurum_comunicacion_global (
  id smallint primary key default 1 check (id = 1),
  alerta_autorizacion_produccion_activa boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.aurum_comunicacion_global (id, alerta_autorizacion_produccion_activa)
values (1, false)
on conflict (id) do nothing;

alter table public.aurum_comunicacion_global enable row level security;

drop policy if exists "Authenticated users can read global communication settings"
  on public.aurum_comunicacion_global;
create policy "Authenticated users can read global communication settings"
  on public.aurum_comunicacion_global
  for select to authenticated
  using (true);

drop policy if exists "AURUM owners can insert global communication settings"
  on public.aurum_comunicacion_global;
create policy "AURUM owners can insert global communication settings"
  on public.aurum_comunicacion_global
  for insert to authenticated
  with check (
    exists (select 1 from public.user_roles ur
      where ur.user_id = auth.uid() and ur.role::text = 'dueno')
  );

drop policy if exists "AURUM owners can update global communication settings"
  on public.aurum_comunicacion_global;
create policy "AURUM owners can update global communication settings"
  on public.aurum_comunicacion_global
  for update to authenticated
  using (
    exists (select 1 from public.user_roles ur
      where ur.user_id = auth.uid() and ur.role::text = 'dueno')
  )
  with check (
    exists (select 1 from public.user_roles ur
      where ur.user_id = auth.uid() and ur.role::text = 'dueno')
  );

grant select, insert, update on public.aurum_comunicacion_global to authenticated;

create table if not exists public.aurum_comunicados (
  id uuid primary key default gen_random_uuid(),
  tipo text not null default 'comunicado'
    check (tipo in ('comunicado', 'premio', 'novedad', 'mantenimiento')),
  titulo text not null check (char_length(trim(titulo)) between 1 and 120),
  mensaje text not null check (char_length(trim(mensaje)) between 1 and 2000),
  audiencia text not null default 'todas'
    check (audiencia in ('todas', 'admins', 'operarios')),
  etiqueta_boton text null check (etiqueta_boton is null or char_length(etiqueta_boton) <= 50),
  url_boton text null check (url_boton is null or char_length(url_boton) <= 2048),
  activo boolean not null default true,
  inicia_en timestamptz null,
  termina_en timestamptz null,
  created_by uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint aurum_comunicados_fechas_validas
    check (inicia_en is null or termina_en is null or termina_en > inicia_en),
  constraint aurum_comunicados_boton_completo
    check ((etiqueta_boton is null and url_boton is null) or (etiqueta_boton is not null and url_boton is not null))
);

create index if not exists aurum_comunicados_activos_fechas_idx
  on public.aurum_comunicados (activo, inicia_en, termina_en, created_at desc);

alter table public.aurum_comunicados enable row level security;

drop policy if exists "Users can read current announcements for their audience"
  on public.aurum_comunicados;
create policy "Users can read current announcements for their audience"
  on public.aurum_comunicados
  for select to authenticated
  using (
    (
      activo = true
      and (inicia_en is null or inicia_en <= now())
      and (termina_en is null or termina_en > now())
      and (
        audiencia = 'todas'
        or (
          audiencia = 'admins'
          and exists (select 1 from public.user_roles ur
            where ur.user_id = auth.uid() and ur.role::text in ('dueno', 'gerente'))
        )
        or (
          audiencia = 'operarios'
          and exists (select 1 from public.user_roles ur
            where ur.user_id = auth.uid() and ur.role::text = 'operario')
        )
      )
    )
    or exists (select 1 from public.user_roles ur
      where ur.user_id = auth.uid() and ur.role::text = 'dueno')
  );

drop policy if exists "AURUM owners can create announcements"
  on public.aurum_comunicados;
create policy "AURUM owners can create announcements"
  on public.aurum_comunicados
  for insert to authenticated
  with check (
    exists (select 1 from public.user_roles ur
      where ur.user_id = auth.uid() and ur.role::text = 'dueno')
  );

drop policy if exists "AURUM owners can update announcements"
  on public.aurum_comunicados;
create policy "AURUM owners can update announcements"
  on public.aurum_comunicados
  for update to authenticated
  using (
    exists (select 1 from public.user_roles ur
      where ur.user_id = auth.uid() and ur.role::text = 'dueno')
  )
  with check (
    exists (select 1 from public.user_roles ur
      where ur.user_id = auth.uid() and ur.role::text = 'dueno')
  );

drop policy if exists "AURUM owners can delete announcements"
  on public.aurum_comunicados;
create policy "AURUM owners can delete announcements"
  on public.aurum_comunicados
  for delete to authenticated
  using (
    exists (select 1 from public.user_roles ur
      where ur.user_id = auth.uid() and ur.role::text = 'dueno')
  );

grant select, insert, update, delete on public.aurum_comunicados to authenticated;

commit;

notify pgrst, 'reload schema';
