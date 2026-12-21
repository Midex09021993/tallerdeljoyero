-- AURUM IMAGE MIGRATOR
-- Registro persistente de trabajos y elementos. Ejecutar manualmente en Supabase SQL Editor.
-- Esta migración NO modifica Storage ni URLs existentes.

begin;

create table if not exists public.aurum_image_migration_jobs (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete restrict,
  status text not null default 'draft'
    check (status in ('draft', 'scanning', 'ready', 'running', 'paused', 'completed', 'failed', 'cancelled')),
  scan_cursor text,
  total_found integer not null default 0 check (total_found >= 0),
  total_eligible integer not null default 0 check (total_eligible >= 0),
  total_converted integer not null default 0 check (total_converted >= 0),
  total_skipped integer not null default 0 check (total_skipped >= 0),
  total_failed integer not null default 0 check (total_failed >= 0),
  batch_size integer not null default 10 check (batch_size between 1 and 25),
  options jsonb not null default '{}'::jsonb check (jsonb_typeof(options) = 'object'),
  last_error text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.aurum_image_migration_items (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.aurum_image_migration_jobs(id) on delete cascade,
  participante_id uuid not null references public.ecosistema_participantes(id) on delete restrict,
  source_bucket text not null default 'catalogo-joyas'
    check (source_bucket = 'catalogo-joyas'),
  source_path text not null,
  source_url text not null,
  target_path text,
  target_url text,
  resource_type text not null
    check (resource_type in ('product_main', 'product_gallery', 'collection_cover', 'category_cover', 'catalog_logo', 'catalog_cover')),
  resource_table text not null
    check (resource_table in ('catalogo_productos', 'catalogo_colecciones', 'catalogo_categorias', 'catalogo_configuracion')),
  resource_id uuid not null,
  resource_field text not null,
  array_index integer,
  array_index_key integer generated always as (coalesce(array_index, -1)) stored,
  source_bytes bigint check (source_bytes is null or source_bytes >= 0),
  target_bytes bigint check (target_bytes is null or target_bytes >= 0),
  source_mime text,
  target_mime text,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'converted', 'verified', 'applied', 'skipped', 'failed')),
  attempts integer not null default 0 check (attempts >= 0),
  error_message text,
  verified_at timestamptz,
  applied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint aurum_image_migration_item_source_uq unique (job_id, source_bucket, source_path, resource_table, resource_id, resource_field, array_index_key)
);

create index if not exists aurum_image_migration_jobs_status_created_idx
  on public.aurum_image_migration_jobs (status, created_at desc);

create index if not exists aurum_image_migration_items_job_status_idx
  on public.aurum_image_migration_items (job_id, status, created_at);

create index if not exists aurum_image_migration_items_participante_idx
  on public.aurum_image_migration_items (participante_id, resource_type);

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

-- No se crean políticas para anon/authenticated: el acceso se hará exclusivamente
-- desde Edge Functions tras validar JWT y rol dueno. service_role opera con bypass RLS.
revoke all on public.aurum_image_migration_jobs from anon, authenticated;
revoke all on public.aurum_image_migration_items from anon, authenticated;

grant all on public.aurum_image_migration_jobs to service_role;
grant all on public.aurum_image_migration_items to service_role;

comment on table public.aurum_image_migration_jobs is
  'Trabajos globales de AURUM IMAGE MIGRATOR. Acceso exclusivo mediante Edge Functions con validación de rol dueno.';
comment on table public.aurum_image_migration_items is
  'Inventario de referencias de imagen a migrar. Conserva rutas originales y registra destino, verificación y aplicación por separado.';

notify pgrst, 'reload schema';
commit;
