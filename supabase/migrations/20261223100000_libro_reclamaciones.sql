-- AURUM LAB · Libro de Reclamaciones
-- Ejecutar manualmente por el propietario en Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.libro_reclamaciones (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique default ('AL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))),
  tipo text not null check (tipo in ('reclamo', 'queja')),
  consumidor_nombre text not null,
  consumidor_documento text not null,
  consumidor_email text not null,
  consumidor_telefono text,
  consumidor_domicilio text,
  servicio_contratado text,
  detalle text not null,
  pedido_consumidor text,
  estado text not null default 'recibido' check (estado in ('recibido', 'en_revision', 'respondido', 'cerrado')),
  respuesta text,
  respondido_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.libro_reclamaciones enable row level security;

drop policy if exists "Public can submit complaints" on public.libro_reclamaciones;
create policy "Public can submit complaints"
  on public.libro_reclamaciones
  for insert to anon, authenticated
  with check (
    tipo in ('reclamo', 'queja')
    and length(trim(consumidor_nombre)) between 2 and 160
    and length(trim(consumidor_documento)) between 5 and 24
    and length(trim(consumidor_email)) between 5 and 254
    and length(trim(detalle)) between 5 and 5000
  );

revoke all on public.libro_reclamaciones from anon, authenticated;
grant insert on public.libro_reclamaciones to anon, authenticated;
-- No se concede SELECT público: los datos personales de reclamantes son privados.
-- El equipo autorizado debe consultar y responder desde un entorno administrativo seguro.
