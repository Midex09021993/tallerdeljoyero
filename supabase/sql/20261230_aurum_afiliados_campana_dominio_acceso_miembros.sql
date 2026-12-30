-- AURUM LAB · Campaña de dominio propio
-- Ajuste de identidad para cuentas de taller con usuario principal o miembro.
-- Ejecutar manualmente en Supabase SQL Editor. NO se ejecuta desde la app.
--
-- Un gerente/miembro activo de la sede puede consultar el progreso de la
-- afiliación del taller. La suscripción se sigue validando contra la cuenta
-- principal del participante; no se concede elegibilidad por rol solamente.

create or replace function public.aurum_afiliado_campana_dominio_progreso()
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_afiliado public.aurum_afiliados%rowtype;
  v_total integer := 0;
  v_estado text := 'no_elegible';
  v_premio jsonb := null;
  v_inicio timestamptz := timestamptz '2026-12-30 00:00:00 America/Lima';
  v_fin timestamptz := timestamptz '2027-01-31 00:00:00 America/Lima';
  v_plan_taller boolean := false;
  v_suscripcion_user_id uuid;
begin
  if v_uid is null then raise exception 'Debes iniciar sesión.'; end if;

  select a.* into v_afiliado
  from public.aurum_afiliados a
  where a.estado = 'activo'
    and (
      a.user_id = v_uid
      or (a.tipo = 'taller' and exists (
        select 1 from public.participante_cuentas pc
        where pc.participante_id = a.participante_id
          and pc.user_id = v_uid
          and pc.estado = 'activo'
          and pc.relacion in ('principal','miembro')
      ))
    )
  order by a.created_at desc
  limit 1;

  if not found then
    return jsonb_build_object('elegible',false,'referidos_validos',0,'objetivo',3,'estado','sin_afiliacion','inicio',v_inicio,'fecha_limite',v_fin - interval '1 second','premio',null);
  end if;

  -- La suscripción siempre se valida contra el titular principal del taller.
  select coalesce(
    (select pc.user_id
     from public.participante_cuentas pc
     where pc.participante_id = v_afiliado.participante_id
       and pc.estado = 'activo'
       and pc.relacion = 'principal'
     order by pc.created_at
     limit 1),
    v_afiliado.user_id
  ) into v_suscripcion_user_id;

  select exists (
    select 1
    from public.subscriptions s
    where s.user_id = v_suscripcion_user_id
      and s.environment = 'live'
      and s.product_id = 'plan_taller'
      and (
        (s.status in ('active','trialing','past_due') and (s.current_period_end is null or s.current_period_end > now()))
        or (s.status = 'canceled' and s.current_period_end > now())
      )
  ) into v_plan_taller;

  select count(distinct pc.participante_id)::integer
    into v_total
  from public.aurum_afiliado_atribuciones at
  join public.aurum_afiliado_referidos ar on ar.id = at.referido_id
  join public.participante_cuentas pc
    on pc.user_id = at.referido_user_id
   and pc.estado = 'activo'
   and pc.relacion = 'principal'
  join public.ecosistema_participantes ep
    on ep.id = pc.participante_id
   and ep.estado = 'activo'
   and coalesce(ep.metadata ->> 'plan_comercial','emprendedor') = 'emprendedor'
  where at.afiliado_id = v_afiliado.id
    and at.atribuido_en >= v_inicio
    and at.atribuido_en < v_fin
    and at.referido_user_id <> v_afiliado.user_id
    and pc.participante_id is distinct from v_afiliado.participante_id;

  select to_jsonb(p) into v_premio
  from public.aurum_afiliado_premios_dominio p
  where p.afiliado_id = v_afiliado.id;

  if not v_plan_taller then
    v_estado := 'requiere_plan_taller';
  elsif v_premio is not null then
    v_estado := v_premio ->> 'estado';
  elsif v_total >= 3 then
    v_estado := 'listo_para_solicitar';
  elsif now() >= v_fin then
    v_estado := 'campana_cerrada';
  else
    v_estado := 'en_progreso';
  end if;

  return jsonb_build_object(
    'elegible',v_plan_taller,
    'afiliado_id',v_afiliado.id,
    'referidos_validos',least(v_total,3),
    'objetivo',3,
    'estado',v_estado,
    'inicio',v_inicio,
    'fecha_limite',v_fin - interval '1 second',
    'premio',v_premio
  );
end;
$function$;

revoke all on function public.aurum_afiliado_campana_dominio_progreso() from public, anon;
grant execute on function public.aurum_afiliado_campana_dominio_progreso() to authenticated;
