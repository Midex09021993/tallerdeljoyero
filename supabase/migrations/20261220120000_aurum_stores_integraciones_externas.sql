-- AURUM STORES: solicitudes de integración y allowlist de dominios externos.
-- Esta migración NO habilita iframes por sí sola. Un dominio sólo será válido
-- cuando estado='verificado' y la respuesta HTTP incluya ese origen en frame-ancestors.
-- Aplicación manual por el propietario en Supabase SQL Editor.

begin;

create table if not exists public.catalogo_solicitudes_integracion (
  id uuid primary key default gen_random_uuid(),
  participante_id uuid not null references public.ecosistema_participantes(id) on delete cascade,
  dominio text not null,
  url_destino text,
  plataforma text,
  estado text not null default 'recibida',
  pago_estado text not null default 'pendiente',
  notas_internas text,
  solicitado_por uuid references auth.users(id) on delete set null,
  revisado_por uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint catalogo_solicitudes_integracion_estado_chk
    check (estado in ('recibida','en_revision','pendiente_pago','en_instalacion','en_pruebas','entregada','rechazada','cancelada')),
  constraint catalogo_solicitudes_integracion_pago_chk
    check (pago_estado in ('pendiente','confirmado','reembolsado','no_aplica')),
  constraint catalogo_solicitudes_integracion_dominio_chk
    check (
      length(dominio) between 4 and 253
      and dominio = lower(btrim(dominio))
      and dominio ~ '^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$'
      and position('..' in dominio) = 0
      and position('.' in dominio) > 1
      and dominio !~ '^[0-9.]+
      and dominio not like 'localhost%'
    )
);

create index if not exists catalogo_solicitudes_integracion_participante_estado_idx
  on public.catalogo_solicitudes_integracion(participante_id, estado, created_at desc);

create index if not exists catalogo_solicitudes_integracion_dominio_idx
  on public.catalogo_solicitudes_integracion(dominio);

drop trigger if exists catalogo_solicitudes_integracion_updated_at
  on public.catalogo_solicitudes_integracion;
create trigger catalogo_solicitudes_integracion_updated_at
  before update on public.catalogo_solicitudes_integracion
  for each row execute function public.set_updated_at();

alter table public.catalogo_solicitudes_integracion enable row level security;

drop policy if exists catalogo_solicitudes_integracion_admin_select
  on public.catalogo_solicitudes_integracion;
create policy catalogo_solicitudes_integracion_admin_select
  on public.catalogo_solicitudes_integracion
  for select to authenticated
  using (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
  );

drop policy if exists catalogo_solicitudes_integracion_admin_insert
  on public.catalogo_solicitudes_integracion;
create policy catalogo_solicitudes_integracion_admin_insert
  on public.catalogo_solicitudes_integracion
  for insert to authenticated
  with check (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
    and solicitado_por = (select auth.uid())
  );

drop policy if exists catalogo_solicitudes_integracion_admin_update
  on public.catalogo_solicitudes_integracion;
create policy catalogo_solicitudes_integracion_admin_update
  on public.catalogo_solicitudes_integracion
  for update to authenticated
  using (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
  )
  with check (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
  );

revoke all on public.catalogo_solicitudes_integracion from anon;
grant select, insert, update on public.catalogo_solicitudes_integracion to authenticated;
grant all on public.catalogo_solicitudes_integracion to service_role;

create table if not exists public.catalogo_integraciones_dominios (
  id uuid primary key default gen_random_uuid(),
  participante_id uuid not null references public.ecosistema_participantes(id) on delete cascade,
  solicitud_id uuid references public.catalogo_solicitudes_integracion(id) on delete set null,
  dominio text not null,
  estado text not null default 'pendiente',
  metodo_verificacion text not null default 'dns_txt_manual',
  token_verificacion text not null default encode(gen_random_bytes(24), 'hex'),
  verificado_at timestamptz,
  revocado_at timestamptz,
  creado_por uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint catalogo_integraciones_dominios_estado_chk
    check (estado in ('pendiente','verificado','revocado')),
  constraint catalogo_integraciones_dominios_metodo_chk
    check (metodo_verificacion in ('dns_txt_manual')),
  constraint catalogo_integraciones_dominios_dominio_chk
    check (
      length(dominio) between 4 and 253
      and dominio = lower(btrim(dominio))
      and dominio ~ '^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$'
      and position('..' in dominio) = 0
      and position('.' in dominio) > 1
      and dominio !~ '^[0-9.]+
      and dominio not like 'localhost%'
    ),
  constraint catalogo_integraciones_dominios_participante_dominio_uq
    unique (participante_id, dominio),
  constraint catalogo_integraciones_dominios_token_uq
    unique (token_verificacion)
);

create index if not exists catalogo_integraciones_dominios_activos_idx
  on public.catalogo_integraciones_dominios(participante_id, dominio)
  where estado = 'verificado';

create index if not exists catalogo_integraciones_dominios_solicitud_idx
  on public.catalogo_integraciones_dominios(solicitud_id);

drop trigger if exists catalogo_integraciones_dominios_updated_at
  on public.catalogo_integraciones_dominios;
create trigger catalogo_integraciones_dominios_updated_at
  before update on public.catalogo_integraciones_dominios
  for each row execute function public.set_updated_at();

alter table public.catalogo_integraciones_dominios enable row level security;

drop policy if exists catalogo_integraciones_dominios_admin_select
  on public.catalogo_integraciones_dominios;
create policy catalogo_integraciones_dominios_admin_select
  on public.catalogo_integraciones_dominios
  for select to authenticated
  using (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
  );

-- Sólo administradores del propio participante pueden solicitar/actualizar dominios.
-- La transición a 'verificado' se reservará al proceso de verificación operado por AURUM LAB.
drop policy if exists catalogo_integraciones_dominios_admin_insert
  on public.catalogo_integraciones_dominios;
create policy catalogo_integraciones_dominios_admin_insert
  on public.catalogo_integraciones_dominios
  for insert to authenticated
  with check (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
    and estado = 'pendiente'
    and verificado_at is null
    and revocado_at is null
  );

drop policy if exists catalogo_integraciones_dominios_admin_update
  on public.catalogo_integraciones_dominios;
create policy catalogo_integraciones_dominios_admin_update
  on public.catalogo_integraciones_dominios
  for update to authenticated
  using (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
  )
  with check (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
    and estado <> 'verificado'
    and verificado_at is null
  );

revoke all on public.catalogo_integraciones_dominios from anon;
grant select, insert, update on public.catalogo_integraciones_dominios to authenticated;
grant all on public.catalogo_integraciones_dominios to service_role;

comment on table public.catalogo_solicitudes_integracion is
  'Solicitudes de instalación de AURUM STORES en webs externas. No habilita el iframe.';
comment on table public.catalogo_integraciones_dominios is
  'Allowlist por participante. Sólo dominios verificados podrán aparecer en frame-ancestors.';

notify pgrst, 'reload schema';
commit;

      and dominio not like '%.localhost'
      and dominio not like 'localhost%'
    )
);

create index if not exists catalogo_solicitudes_integracion_participante_estado_idx
  on public.catalogo_solicitudes_integracion(participante_id, estado, created_at desc);

create index if not exists catalogo_solicitudes_integracion_dominio_idx
  on public.catalogo_solicitudes_integracion(dominio);

drop trigger if exists catalogo_solicitudes_integracion_updated_at
  on public.catalogo_solicitudes_integracion;
create trigger catalogo_solicitudes_integracion_updated_at
  before update on public.catalogo_solicitudes_integracion
  for each row execute function public.set_updated_at();

alter table public.catalogo_solicitudes_integracion enable row level security;

drop policy if exists catalogo_solicitudes_integracion_admin_select
  on public.catalogo_solicitudes_integracion;
create policy catalogo_solicitudes_integracion_admin_select
  on public.catalogo_solicitudes_integracion
  for select to authenticated
  using (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
  );

drop policy if exists catalogo_solicitudes_integracion_admin_insert
  on public.catalogo_solicitudes_integracion;
create policy catalogo_solicitudes_integracion_admin_insert
  on public.catalogo_solicitudes_integracion
  for insert to authenticated
  with check (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
    and solicitado_por = (select auth.uid())
  );

drop policy if exists catalogo_solicitudes_integracion_admin_update
  on public.catalogo_solicitudes_integracion;
create policy catalogo_solicitudes_integracion_admin_update
  on public.catalogo_solicitudes_integracion
  for update to authenticated
  using (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
  )
  with check (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
  );

revoke all on public.catalogo_solicitudes_integracion from anon;
grant select, insert, update on public.catalogo_solicitudes_integracion to authenticated;
grant all on public.catalogo_solicitudes_integracion to service_role;

create table if not exists public.catalogo_integraciones_dominios (
  id uuid primary key default gen_random_uuid(),
  participante_id uuid not null references public.ecosistema_participantes(id) on delete cascade,
  solicitud_id uuid references public.catalogo_solicitudes_integracion(id) on delete set null,
  dominio text not null,
  estado text not null default 'pendiente',
  metodo_verificacion text not null default 'dns_txt_manual',
  token_verificacion text not null default encode(gen_random_bytes(24), 'hex'),
  verificado_at timestamptz,
  revocado_at timestamptz,
  creado_por uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint catalogo_integraciones_dominios_estado_chk
    check (estado in ('pendiente','verificado','revocado')),
  constraint catalogo_integraciones_dominios_metodo_chk
    check (metodo_verificacion in ('dns_txt_manual')),
  constraint catalogo_integraciones_dominios_dominio_chk
    check (
      length(dominio) between 4 and 253
      and dominio = lower(btrim(dominio))
      and dominio ~ '^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$'
      and position('..' in dominio) = 0
      and position('.' in dominio) > 1
      and dominio not like '%.localhost'
      and dominio not like 'localhost%'
    ),
  constraint catalogo_integraciones_dominios_participante_dominio_uq
    unique (participante_id, dominio),
  constraint catalogo_integraciones_dominios_token_uq
    unique (token_verificacion)
);

create index if not exists catalogo_integraciones_dominios_activos_idx
  on public.catalogo_integraciones_dominios(participante_id, dominio)
  where estado = 'verificado';

create index if not exists catalogo_integraciones_dominios_solicitud_idx
  on public.catalogo_integraciones_dominios(solicitud_id);

drop trigger if exists catalogo_integraciones_dominios_updated_at
  on public.catalogo_integraciones_dominios;
create trigger catalogo_integraciones_dominios_updated_at
  before update on public.catalogo_integraciones_dominios
  for each row execute function public.set_updated_at();

alter table public.catalogo_integraciones_dominios enable row level security;

drop policy if exists catalogo_integraciones_dominios_admin_select
  on public.catalogo_integraciones_dominios;
create policy catalogo_integraciones_dominios_admin_select
  on public.catalogo_integraciones_dominios
  for select to authenticated
  using (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
  );

-- Sólo administradores del propio participante pueden solicitar/actualizar dominios.
-- La transición a 'verificado' se reservará al proceso de verificación operado por AURUM LAB.
drop policy if exists catalogo_integraciones_dominios_admin_insert
  on public.catalogo_integraciones_dominios;
create policy catalogo_integraciones_dominios_admin_insert
  on public.catalogo_integraciones_dominios
  for insert to authenticated
  with check (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
    and estado = 'pendiente'
    and verificado_at is null
    and revocado_at is null
  );

drop policy if exists catalogo_integraciones_dominios_admin_update
  on public.catalogo_integraciones_dominios;
create policy catalogo_integraciones_dominios_admin_update
  on public.catalogo_integraciones_dominios
  for update to authenticated
  using (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
  )
  with check (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
    and estado <> 'verificado'
    and verificado_at is null
  );

revoke all on public.catalogo_integraciones_dominios from anon;
grant select, insert, update on public.catalogo_integraciones_dominios to authenticated;
grant all on public.catalogo_integraciones_dominios to service_role;

comment on table public.catalogo_solicitudes_integracion is
  'Solicitudes de instalación de AURUM STORES en webs externas. No habilita el iframe.';
comment on table public.catalogo_integraciones_dominios is
  'Allowlist por participante. Sólo dominios verificados podrán aparecer en frame-ancestors.';

notify pgrst, 'reload schema';
commit;

      and dominio not like '%.localhost'
      and dominio not like 'localhost%'
    ),
  constraint catalogo_integraciones_dominios_participante_dominio_uq
    unique (participante_id, dominio),
  constraint catalogo_integraciones_dominios_token_uq
    unique (token_verificacion)
);

create index if not exists catalogo_integraciones_dominios_activos_idx
  on public.catalogo_integraciones_dominios(participante_id, dominio)
  where estado = 'verificado';

create index if not exists catalogo_integraciones_dominios_solicitud_idx
  on public.catalogo_integraciones_dominios(solicitud_id);

drop trigger if exists catalogo_integraciones_dominios_updated_at
  on public.catalogo_integraciones_dominios;
create trigger catalogo_integraciones_dominios_updated_at
  before update on public.catalogo_integraciones_dominios
  for each row execute function public.set_updated_at();

alter table public.catalogo_integraciones_dominios enable row level security;

drop policy if exists catalogo_integraciones_dominios_admin_select
  on public.catalogo_integraciones_dominios;
create policy catalogo_integraciones_dominios_admin_select
  on public.catalogo_integraciones_dominios
  for select to authenticated
  using (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
  );

-- Sólo administradores del propio participante pueden solicitar/actualizar dominios.
-- La transición a 'verificado' se reservará al proceso de verificación operado por AURUM LAB.
drop policy if exists catalogo_integraciones_dominios_admin_insert
  on public.catalogo_integraciones_dominios;
create policy catalogo_integraciones_dominios_admin_insert
  on public.catalogo_integraciones_dominios
  for insert to authenticated
  with check (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
    and estado = 'pendiente'
    and verificado_at is null
    and revocado_at is null
  );

drop policy if exists catalogo_integraciones_dominios_admin_update
  on public.catalogo_integraciones_dominios;
create policy catalogo_integraciones_dominios_admin_update
  on public.catalogo_integraciones_dominios
  for update to authenticated
  using (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
  )
  with check (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
    and estado <> 'verificado'
    and verificado_at is null
  );

revoke all on public.catalogo_integraciones_dominios from anon;
grant select, insert, update on public.catalogo_integraciones_dominios to authenticated;
grant all on public.catalogo_integraciones_dominios to service_role;

comment on table public.catalogo_solicitudes_integracion is
  'Solicitudes de instalación de AURUM STORES en webs externas. No habilita el iframe.';
comment on table public.catalogo_integraciones_dominios is
  'Allowlist por participante. Sólo dominios verificados podrán aparecer en frame-ancestors.';

notify pgrst, 'reload schema';
commit;

      and dominio not like '%.localhost'
      and dominio not like 'localhost%'
    )
);

create index if not exists catalogo_solicitudes_integracion_participante_estado_idx
  on public.catalogo_solicitudes_integracion(participante_id, estado, created_at desc);

create index if not exists catalogo_solicitudes_integracion_dominio_idx
  on public.catalogo_solicitudes_integracion(dominio);

drop trigger if exists catalogo_solicitudes_integracion_updated_at
  on public.catalogo_solicitudes_integracion;
create trigger catalogo_solicitudes_integracion_updated_at
  before update on public.catalogo_solicitudes_integracion
  for each row execute function public.set_updated_at();

alter table public.catalogo_solicitudes_integracion enable row level security;

drop policy if exists catalogo_solicitudes_integracion_admin_select
  on public.catalogo_solicitudes_integracion;
create policy catalogo_solicitudes_integracion_admin_select
  on public.catalogo_solicitudes_integracion
  for select to authenticated
  using (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
  );

drop policy if exists catalogo_solicitudes_integracion_admin_insert
  on public.catalogo_solicitudes_integracion;
create policy catalogo_solicitudes_integracion_admin_insert
  on public.catalogo_solicitudes_integracion
  for insert to authenticated
  with check (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
    and solicitado_por = (select auth.uid())
  );

drop policy if exists catalogo_solicitudes_integracion_admin_update
  on public.catalogo_solicitudes_integracion;
create policy catalogo_solicitudes_integracion_admin_update
  on public.catalogo_solicitudes_integracion
  for update to authenticated
  using (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
  )
  with check (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
  );

revoke all on public.catalogo_solicitudes_integracion from anon;
grant select, insert, update on public.catalogo_solicitudes_integracion to authenticated;
grant all on public.catalogo_solicitudes_integracion to service_role;

create table if not exists public.catalogo_integraciones_dominios (
  id uuid primary key default gen_random_uuid(),
  participante_id uuid not null references public.ecosistema_participantes(id) on delete cascade,
  solicitud_id uuid references public.catalogo_solicitudes_integracion(id) on delete set null,
  dominio text not null,
  estado text not null default 'pendiente',
  metodo_verificacion text not null default 'dns_txt_manual',
  token_verificacion text not null default encode(gen_random_bytes(24), 'hex'),
  verificado_at timestamptz,
  revocado_at timestamptz,
  creado_por uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint catalogo_integraciones_dominios_estado_chk
    check (estado in ('pendiente','verificado','revocado')),
  constraint catalogo_integraciones_dominios_metodo_chk
    check (metodo_verificacion in ('dns_txt_manual')),
  constraint catalogo_integraciones_dominios_dominio_chk
    check (
      length(dominio) between 4 and 253
      and dominio = lower(btrim(dominio))
      and dominio ~ '^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$'
      and position('..' in dominio) = 0
      and position('.' in dominio) > 1
      and dominio not like '%.localhost'
      and dominio not like 'localhost%'
    ),
  constraint catalogo_integraciones_dominios_participante_dominio_uq
    unique (participante_id, dominio),
  constraint catalogo_integraciones_dominios_token_uq
    unique (token_verificacion)
);

create index if not exists catalogo_integraciones_dominios_activos_idx
  on public.catalogo_integraciones_dominios(participante_id, dominio)
  where estado = 'verificado';

create index if not exists catalogo_integraciones_dominios_solicitud_idx
  on public.catalogo_integraciones_dominios(solicitud_id);

drop trigger if exists catalogo_integraciones_dominios_updated_at
  on public.catalogo_integraciones_dominios;
create trigger catalogo_integraciones_dominios_updated_at
  before update on public.catalogo_integraciones_dominios
  for each row execute function public.set_updated_at();

alter table public.catalogo_integraciones_dominios enable row level security;

drop policy if exists catalogo_integraciones_dominios_admin_select
  on public.catalogo_integraciones_dominios;
create policy catalogo_integraciones_dominios_admin_select
  on public.catalogo_integraciones_dominios
  for select to authenticated
  using (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
  );

-- Sólo administradores del propio participante pueden solicitar/actualizar dominios.
-- La transición a 'verificado' se reservará al proceso de verificación operado por AURUM LAB.
drop policy if exists catalogo_integraciones_dominios_admin_insert
  on public.catalogo_integraciones_dominios;
create policy catalogo_integraciones_dominios_admin_insert
  on public.catalogo_integraciones_dominios
  for insert to authenticated
  with check (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
    and estado = 'pendiente'
    and verificado_at is null
    and revocado_at is null
  );

drop policy if exists catalogo_integraciones_dominios_admin_update
  on public.catalogo_integraciones_dominios;
create policy catalogo_integraciones_dominios_admin_update
  on public.catalogo_integraciones_dominios
  for update to authenticated
  using (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
  )
  with check (
    public.es_admin((select auth.uid()))
    and public.tiene_participante((select auth.uid()), participante_id)
    and estado <> 'verificado'
    and verificado_at is null
  );

revoke all on public.catalogo_integraciones_dominios from anon;
grant select, insert, update on public.catalogo_integraciones_dominios to authenticated;
grant all on public.catalogo_integraciones_dominios to service_role;

comment on table public.catalogo_solicitudes_integracion is
  'Solicitudes de instalación de AURUM STORES en webs externas. No habilita el iframe.';
comment on table public.catalogo_integraciones_dominios is
  'Allowlist por participante. Sólo dominios verificados podrán aparecer en frame-ancestors.';

notify pgrst, 'reload schema';
commit;
