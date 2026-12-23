-- AURUM IMAGE MIGRATOR
-- Esquema compatible con la Edge Function y actualización de instalaciones previas.
-- No modifica ni elimina imágenes, archivos ni referencias del catálogo.

begin;

create table if not exists public.aurum_image_migration_jobs (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete restrict,
  status text not null default 'draft',
  scan_cursor text,
  total_found integer not null default 0,
  total_eligible integer not null default 0,
  total_converted integer not null default 0,
  total_skipped integer not null default 0,
  total_failed integer not null default 0,
  batch_size integer not null default 5,
  options jsonb not null default '{}'::jsonb,
  last_error text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Compatibilidad con la primera versión del SQL ya ejecutada.
alter table public.aurum_image_migration_jobs
  add column if not exists total_found integer not null default 0,
  add column if not exists total_eligible integer not null default 0,
  add column if not exists total_converted integer not null default 0,
  add column if not exists total_skipped integer not null default 0,
  add column if not exists total_failed integer not null default 0,
  add column if not exists batch_size integer not null default 5,
  add column if not exists scan_cursor text,
  add column if not exists options jsonb not null default '{}'::jsonb,
  add column if not exists last_error text,
  add column if not exists finished_at timestamptz;

create table if not exists public.aurum_image_migration_items (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.aurum_image_migration_jobs(id) on delete cascade,
  participante_id uuid,
  source_bucket text not null default 'catalogo-joyas',
  source_path text not null,
  source_url text not null,
  target_path text,
  target_url text,
  resource_type text not null,
  resource_table text not null,
  resource_id text not null,
  resource_field text not null,
  array_index integer,
  array_index_key integer generated always as (coalesce(array_index, -1)) stored,
  source_bytes bigint,
  target_bytes bigint,
  source_mime text,
  target_mime text,
  status text not null default 'pending',
  attempts integer not null default 0,
  error_message text,
  verified_at timestamptz,
  applied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Completa tablas creadas por la versión inicial del instalador.
alter table public.aurum_image_migration_items
  add column if not exists participante_id uuid,
  add column if not exists array_index_key integer
    generated always as (coalesce(array_index, -1)) stored,
  add column if not exists verified_at timestamptz;

create index if not exists aurum_image_migration_jobs_status_created_idx
  on public.aurum_image_migration_jobs (status, created_at desc);

create index if not exists aurum_image_migration_items_job_status_idx
  on public.aurum_image_migration_items (job_id, status, created_at);

create index if not exists aurum_image_migration_items_participante_idx
  on public.aurum_image_migration_items (participante_id, resource_type);

-- Índice requerido por el upsert de la Edge Function.
drop index if exists public.uq_aurum_migration_items_source;
create unique index uq_aurum_migration_items_source
  on public.aurum_image_migration_items (
    job_id, source_bucket, source_path, resource_table,
    resource_id, resource_field, array_index_key
  );

create or replace function public.aurum_image_migration_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists aurum_image_migration_jobs_touch on public.aurum_image_migration_jobs;
create trigger aurum_image_migration_jobs_touch
before update on public.aurum_image_migration_jobs
for each row execute function public.aurum_image_migration_touch_updated_at();

drop trigger if exists aurum_image_migration_items_touch on public.aurum_image_migration_items;
create trigger aurum_image_migration_items_touch
before update on public.aurum_image_migration_items
for each row execute function public.aurum_image_migration_touch_updated_at();

alter table public.aurum_image_migration_jobs enable row level security;
alter table public.aurum_image_migration_items enable row level security;

revoke all on public.aurum_image_migration_jobs from anon, authenticated;
revoke all on public.aurum_image_migration_items from anon, authenticated;
grant all on public.aurum_image_migration_jobs to service_role;
grant all on public.aurum_image_migration_items to service_role;

comment on table public.aurum_image_migration_jobs is
  'Trabajos globales de AURUM IMAGE MIGRATOR; acceso exclusivo desde Edge Function autorizada.';
comment on table public.aurum_image_migration_items is
  'Referencias de imagen; conserva origen y registra destino, verificación y aplicación.';

notify pgrst, 'reload schema';
commit;
