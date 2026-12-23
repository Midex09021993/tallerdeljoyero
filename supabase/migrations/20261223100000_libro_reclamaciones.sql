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


-- Public submission endpoint: inserts one record and returns only its receipt code.
-- Personal data remains inaccessible through table SELECT for anon/authenticated roles.
create or replace function public.registrar_reclamacion(
  p_tipo text,
  p_nombre text,
  p_documento text,
  p_email text,
  p_telefono text default null,
  p_domicilio text default null,
  p_servicio text default null,
  p_detalle text default null,
  p_pedido text default null
)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_codigo text;
begin
  if p_tipo not in ('reclamo', 'queja')
    or length(trim(coalesce(p_nombre, ''))) not between 2 and 160
    or length(trim(coalesce(p_documento, ''))) not between 5 and 24
    or length(trim(coalesce(p_email, ''))) not between 5 and 254
    or position('@' in trim(coalesce(p_email, ''))) < 2
    or length(trim(coalesce(p_detalle, ''))) not between 5 and 5000
    or length(coalesce(p_pedido, '')) > 3000
    or length(coalesce(p_domicilio, '')) > 300
    or length(coalesce(p_servicio, '')) > 160
    or length(coalesce(p_telefono, '')) > 30 then
    raise exception 'Datos de reclamación inválidos';
  end if;

  insert into public.libro_reclamaciones (
    tipo, consumidor_nombre, consumidor_documento, consumidor_email,
    consumidor_telefono, consumidor_domicilio, servicio_contratado,
    detalle, pedido_consumidor
  ) values (
    p_tipo, trim(p_nombre), trim(p_documento), lower(trim(p_email)),
    nullif(trim(coalesce(p_telefono, '')), ''),
    nullif(trim(coalesce(p_domicilio, '')), ''),
    nullif(trim(coalesce(p_servicio, '')), ''),
    trim(p_detalle),
    nullif(trim(coalesce(p_pedido, '')), '')
  )
  returning codigo into v_codigo;

  return v_codigo;
end;
$$;

revoke all on function public.registrar_reclamacion(text, text, text, text, text, text, text, text, text) from public;
revoke all on function public.registrar_reclamacion(text, text, text, text, text, text, text, text, text) from anon, authenticated;
grant execute on function public.registrar_reclamacion(text, text, text, text, text, text, text, text, text) to anon, authenticated;
