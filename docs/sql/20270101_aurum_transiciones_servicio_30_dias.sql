-- AURUM LAB · Transición de hosting y migración de catálogo (30 días)
-- Ejecutar manualmente por el propietario en Supabase.
-- Esta estructura NO modifica visibilidad, dominios ni catálogos existentes.
-- El código de aplicación se conectará después de aplicar y verificar este SQL.

begin;

create table if not exists public.aurum_transiciones_servicio (
  id uuid primary key default gen_random_uuid(),
  participante_id uuid not null references public.ecosistema_participantes(id) on delete restrict,
  proveedor text not null check (proveedor in ('paypal','paddle','manual')),
  suscripcion_ref text not null,
  plan_anterior text not null default 'emprendedor',
  dominio_canonico text,
  estado text not null default 'transicion'
    check (estado in ('transicion','migracion_en_curso','migrado','desconectado','reactivado','extension_aprobada')),
  cancelacion_registrada_at timestamptz not null default now(),
  fin_periodo_pagado_at timestamptz not null,
  transicion_inicio_at timestamptz not null,
  transicion_fin_at timestamptz not null,
  migracion_destino text,
  migracion_confirmada_at timestamptz,
  desconectado_at timestamptz,
  extension_motivo text,
  extension_aprobada_por uuid references auth.users(id) on delete set null,
  historial_notificaciones jsonb not null default '[]'::jsonb
    check (jsonb_typeof(historial_notificaciones) = 'array'),
  notas_propietario text,
  creado_at timestamptz not null default now(),
  actualizado_at timestamptz not null default now(),
  constraint aurum_transicion_30_dias_chk
    check (transicion_fin_at >= transicion_inicio_at + interval '30 days'),
  constraint aurum_transicion_migracion_chk
    check (migracion_confirmada_at is null or migracion_destino is not null)
);

create unique index if not exists aurum_transiciones_suscripcion_uq
  on public.aurum_transiciones_servicio (proveedor, suscripcion_ref);

create index if not exists aurum_transiciones_estado_fin_idx
  on public.aurum_transiciones_servicio (estado, transicion_fin_at);

create index if not exists aurum_transiciones_participante_idx
  on public.aurum_transiciones_servicio (participante_id, creado_at desc);

alter table public.aurum_transiciones_servicio enable row level security;

drop policy if exists aurum_transiciones_select_participante on public.aurum_transiciones_servicio;
create policy aurum_transiciones_select_participante
  on public.aurum_transiciones_servicio
  for select to authenticated
  using (
    public.es_admin((select auth.uid()))
    or public.tiene_participante((select auth.uid()), participante_id)
  );

drop policy if exists aurum_transiciones_owner_write on public.aurum_transiciones_servicio;
create policy aurum_transiciones_owner_write
  on public.aurum_transiciones_servicio
  for all to authenticated
  using (public.es_admin((select auth.uid())))
  with check (public.es_admin((select auth.uid())));

revoke all on public.aurum_transiciones_servicio from anon;
grant select on public.aurum_transiciones_servicio to authenticated;
grant insert, update, delete on public.aurum_transiciones_servicio to authenticated;
grant all on public.aurum_transiciones_servicio to service_role;

commit;

-- Verificación posterior:
select estado, count(*) as total
from public.aurum_transiciones_servicio
group by estado
order by estado;
