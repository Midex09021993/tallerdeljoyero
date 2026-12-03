-- AURUM LAB: degradación automática de membresías vencidas.
-- EJECUCIÓN MANUAL por el propietario en Supabase SQL Editor.
-- No ejecutar desde ChatGPT: Lovable Cloud/Supabase es administrado por el propietario.
--
-- Regla: la membresía permanece activa durante toda la fecha "plan_fecha_fin"
-- en hora de Perú. Desde el día siguiente, el taller vuelve a "emprendedor".
-- No se eliminan productos, diseños, clientes, archivos, usuarios ni vinculaciones.
-- Esta rutina cambia únicamente metadata.plan_comercial y registra auditoría.
--
-- Requisito: extensión pg_cron disponible en el proyecto Supabase.

begin;

create extension if not exists pg_cron with schema pg_catalog;

create table if not exists public.aurum_plan_historial_vencimientos (
  id uuid primary key default gen_random_uuid(),
  participante_id uuid not null references public.ecosistema_participantes(id) on delete cascade,
  plan_anterior text not null check (plan_anterior in ('taller','profesional','empresarial')),
  plan_nuevo text not null default 'emprendedor' check (plan_nuevo = 'emprendedor'),
  fecha_inicio date,
  fecha_vencimiento date not null,
  procesado_en timestamptz not null default now()
);

create index if not exists aurum_plan_historial_vencimientos_participante_fecha_idx
  on public.aurum_plan_historial_vencimientos (participante_id, procesado_en desc);

alter table public.aurum_plan_historial_vencimientos enable row level security;
revoke all on public.aurum_plan_historial_vencimientos from public, anon, authenticated, service_role;

create or replace function public.aurum_degradar_planes_vencidos()
returns integer
language plpgsql
security invoker
set search_path = pg_catalog, public
as $function$
declare
  v_hoy_peru date := (now() at time zone 'America/Lima')::date;
  v_procesados integer := 0;
begin
  with vencidos as (
    select
      ep.id,
      ep.metadata,
      ep.metadata ->> 'plan_comercial' as plan_anterior,
      case
        when (ep.metadata ->> 'plan_fecha_inicio') ~ '^\\d{4}-\\d{2}-\\d{2}$'
          then (ep.metadata ->> 'plan_fecha_inicio')::date
        else null
      end as fecha_inicio,
      (ep.metadata ->> 'plan_fecha_fin')::date as fecha_vencimiento
    from public.ecosistema_participantes ep
    where ep.tipo_participante = 'organizacion'
      and ep.sede_id is not null
      and ep.estado = 'activo'
      and ep.metadata ->> 'plan_comercial' in ('taller', 'profesional', 'empresarial')
      and coalesce(ep.metadata ->> 'plan_fecha_fin', '') ~ '^\\d{4}-\\d{2}-\\d{2}$'
      and (ep.metadata ->> 'plan_fecha_fin')::date < v_hoy_peru
    for update of ep skip locked
  ),
  historial as (
    insert into public.aurum_plan_historial_vencimientos
      (participante_id, plan_anterior, fecha_inicio, fecha_vencimiento)
    select id, plan_anterior, fecha_inicio, fecha_vencimiento
    from vencidos
    returning participante_id
  ),
  actualizados as (
    update public.ecosistema_participantes ep
    set metadata = jsonb_set(
      jsonb_set(
        coalesce(v.metadata, '{}'::jsonb),
        '{plan_comercial}',
        to_jsonb('emprendedor'::text),
        true
      ),
      '{plan_ultimo_vencimiento}',
      jsonb_build_object(
        'plan_anterior', v.plan_anterior,
        'plan_nuevo', 'emprendedor',
        'fecha_inicio', v.fecha_inicio,
        'fecha_vencimiento', v.fecha_vencimiento,
        'procesado_en', now()
      ),
      true
    )
    from vencidos v
    join historial h on h.participante_id = v.id
    where ep.id = v.id
    returning ep.id
  )
  select count(*)::integer into v_procesados from actualizados;

  return v_procesados;
end;
$function$;

-- Sólo el rol postgres (propietario de la tarea programada) puede invocarla.
revoke all on function public.aurum_degradar_planes_vencidos() from public, anon, authenticated, service_role;
grant execute on function public.aurum_degradar_planes_vencidos() to postgres;

-- Reemplaza de forma segura una programación previa con el mismo nombre.
do $schedule$
declare
  v_job record;
begin
  for v_job in
    select jobid from cron.job where jobname = 'aurum-plan-expiration-daily'
  loop
    perform cron.unschedule(v_job.jobid);
  end loop;

  -- 05:15 UTC = 00:15 en Perú. La fecha se calcula explícitamente en America/Lima.
  perform cron.schedule(
    'aurum-plan-expiration-daily',
    '15 5 * * *',
    'select public.aurum_degradar_planes_vencidos();'
  );
end;
$schedule$;

comment on table public.aurum_plan_historial_vencimientos is
  'Auditoría de degradaciones automáticas de planes comerciales vencidos.';

comment on function public.aurum_degradar_planes_vencidos() is
  'Degrada organizaciones integradas con plan pago vencido a Emprendedor, sin eliminar datos.';

commit;

-- Verificación posterior a la ejecución manual:
-- 1) Confirmar que el cron diario quedó registrado:
-- select jobname, schedule, command from cron.job
-- where jobname = 'aurum-plan-expiration-daily';
--
-- 2) Revisar ejecuciones:
-- select jobid, runid, status, return_message, start_time, end_time
-- from cron.job_run_details
-- where jobid = (select jobid from cron.job where jobname = 'aurum-plan-expiration-daily')
-- order by start_time desc limit 10;
--
-- 3) Revisar auditoría:
-- select * from public.aurum_plan_historial_vencimientos
-- order by procesado_en desc limit 50;
