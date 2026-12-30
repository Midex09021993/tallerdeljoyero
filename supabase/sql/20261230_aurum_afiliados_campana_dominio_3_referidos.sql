-- ============================================================
-- AURUM LAB · CAMPAÑA DE AFILIADOS: 3 REFERIDOS = DOMINIO GRATIS
-- Vigencia para completar los registros: 2026-12-30 a 2027-01-30
-- Ejecutar manualmente por el propietario en Supabase SQL Editor.
-- No modifica suscripciones, planes, comisiones ni dominios.
-- ============================================================

begin;

create table if not exists public.aurum_afiliado_premios_dominio (
  id uuid primary key default gen_random_uuid(),
  afiliado_id uuid not null references public.aurum_afiliados(id) on delete restrict,
  estado text not null default 'pendiente_revision'
    check (estado in ('pendiente_revision','aprobada','rechazada','entregada')),
  dominio text,
  solicitado_en timestamptz not null default now(),
  revisado_en timestamptz,
  revisado_por uuid references auth.users(id) on delete set null,
  entregado_en timestamptz,
  vence_en timestamptz,
  observaciones text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint aurum_afiliado_premio_dominio_entrega_chk
    check (estado <> 'entregada' or (nullif(btrim(dominio),'') is not null and entregado_en is not null and vence_en > entregado_en))
);

create unique index if not exists aurum_afiliado_premio_dominio_unico
  on public.aurum_afiliado_premios_dominio(afiliado_id);

alter table public.aurum_afiliado_premios_dominio enable row level security;
revoke all on public.aurum_afiliado_premios_dominio from anon, authenticated;

-- Progreso de la campaña para el afiliado. Sólo se cuentan negocios distintos,
-- vinculados a una cuenta principal activa, con plan Emprendedor y atribución
-- confirmada antes del cierre. La identidad de afiliados se valida en servidor.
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
          and pc.relacion = 'principal'
      ))
    )
  order by a.created_at desc
  limit 1;

  if not found then
    return jsonb_build_object('elegible',false,'referidos_validos',0,'objetivo',3,'estado','sin_afiliacion','inicio',v_inicio,'fecha_limite',v_fin - interval '1 second','premio',null);
  end if;

  -- La suscripción pertenece a la cuenta principal del taller. En afiliaciones
  -- tipo taller no se debe asumir que aurum_afiliados.user_id es el titular.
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
    and at.atribuido_en <= v_fin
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
    -- Se conserva el derecho si los tres registros se completaron en plazo,
    -- aunque la revisión/solicitud administrativa ocurra después del cierre.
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

-- Solicitud idempotente. El servidor vuelve a comprobar el plan y los 3 negocios.
create or replace function public.aurum_afiliado_solicitar_premio_dominio()
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_progreso jsonb;
  v_afiliado_id uuid;
  v_id uuid;
begin
  if v_uid is null then raise exception 'Debes iniciar sesión.'; end if;
  v_progreso := public.aurum_afiliado_campana_dominio_progreso();
  if coalesce((v_progreso ->> 'elegible')::boolean,false) is not true then
    raise exception 'Necesitas mantener activo el plan Taller para participar.';
  end if;
  if (v_progreso ->> 'estado') not in ('listo_para_solicitar','pendiente_revision') then
    raise exception 'Necesitas tres registros válidos antes del 30 de enero de 2027.';
  end if;
  v_afiliado_id := (v_progreso ->> 'afiliado_id')::uuid;
  insert into public.aurum_afiliado_premios_dominio(afiliado_id)
  values (v_afiliado_id)
  on conflict (afiliado_id) do update set updated_at = now()
  returning id into v_id;
  return v_id;
end;
$function$;

revoke all on function public.aurum_afiliado_solicitar_premio_dominio() from public, anon;
grant execute on function public.aurum_afiliado_solicitar_premio_dominio() to authenticated;

-- Administración: listado de solicitudes con progreso validado por servidor.
create or replace function public.aurum_admin_listar_premios_dominio()
returns table (
  premio_id uuid,
  afiliado_id uuid,
  codigo text,
  tipo text,
  estado text,
  referidos_validos integer,
  dominio text,
  solicitado_en timestamptz,
  observaciones text
)
language plpgsql
stable
security definer
set search_path to ''
as $function$
begin
  if auth.uid() is null
     or not (public.has_role(auth.uid(),'dueno'::public.app_role) or public.has_role(auth.uid(),'gerente'::public.app_role)) then
    raise exception 'No tienes permisos de administración.';
  end if;

  return query
  select p.id, a.id, a.codigo, a.tipo, p.estado,
    (select count(distinct pc.participante_id)::integer
     from public.aurum_afiliado_atribuciones at
     join public.participante_cuentas pc on pc.user_id = at.referido_user_id and pc.estado='activo' and pc.relacion='principal'
     join public.ecosistema_participantes ep on ep.id=pc.participante_id and ep.estado='activo'
     where at.afiliado_id=a.id
       and at.atribuido_en >= timestamptz '2026-12-30 00:00:00 America/Lima'
       and at.atribuido_en < timestamptz '2027-01-31 00:00:00 America/Lima'
       and coalesce(ep.metadata ->> 'plan_comercial','emprendedor')='emprendedor'
       and pc.participante_id is distinct from a.participante_id),
    p.dominio, p.solicitado_en, p.observaciones
  from public.aurum_afiliado_premios_dominio p
  join public.aurum_afiliados a on a.id=p.afiliado_id
  order by p.solicitado_en;
end;
$function$;

revoke all on function public.aurum_admin_listar_premios_dominio() from public, anon;
grant execute on function public.aurum_admin_listar_premios_dominio() to authenticated;

-- Aprobar/rechazar y registrar entrega manual del dominio. La fecha de vencimiento
-- se fija un año después de la entrega, no de la aprobación.
create or replace function public.aurum_admin_resolver_premio_dominio(
  _premio_id uuid,
  _decision text,
  _dominio text default null,
  _observaciones text default null
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_p public.aurum_afiliado_premios_dominio%rowtype;
  v_total integer;
  v_plan_taller boolean := false;
  v_suscripcion_user_id uuid;
begin
  if auth.uid() is null
     or not (public.has_role(auth.uid(),'dueno'::public.app_role) or public.has_role(auth.uid(),'gerente'::public.app_role)) then
    raise exception 'No tienes permisos de administración.';
  end if;
  select * into v_p from public.aurum_afiliado_premios_dominio where id=_premio_id for update;
  if not found then raise exception 'No existe la solicitud.'; end if;

  if _decision = 'aprobada' then
    -- Revalidar al momento de aprobar: el plan Taller y los tres negocios
    -- deben seguir cumpliendo las condiciones de la campaña.
    select coalesce(
      (select pc.user_id
       from public.participante_cuentas pc
       where pc.participante_id = (select a.participante_id from public.aurum_afiliados a where a.id=v_p.afiliado_id)
         and pc.estado='activo' and pc.relacion='principal'
       order by pc.created_at limit 1),
      (select a.user_id from public.aurum_afiliados a where a.id=v_p.afiliado_id)
    ) into v_suscripcion_user_id;

    select exists (
      select 1 from public.subscriptions s
      where s.user_id=v_suscripcion_user_id
        and s.environment='live'
        and s.product_id='plan_taller'
        and (
          (s.status in ('active','trialing','past_due') and (s.current_period_end is null or s.current_period_end > now()))
          or (s.status='canceled' and s.current_period_end > now())
        )
    ) into v_plan_taller;

    select count(distinct pc.participante_id)::integer into v_total
    from public.aurum_afiliado_atribuciones at
    join public.participante_cuentas pc on pc.user_id=at.referido_user_id and pc.estado='activo' and pc.relacion='principal'
    join public.ecosistema_participantes ep on ep.id=pc.participante_id and ep.estado='activo'
      and coalesce(ep.metadata ->> 'plan_comercial','emprendedor')='emprendedor'
    join public.aurum_afiliados a on a.id=v_p.afiliado_id
    where at.afiliado_id=v_p.afiliado_id
      and at.atribuido_en >= timestamptz '2026-12-30 00:00:00 America/Lima'
      and at.atribuido_en < timestamptz '2027-01-31 00:00:00 America/Lima'
      and at.referido_user_id <> a.user_id
      and pc.participante_id is distinct from a.participante_id;

    if not v_plan_taller or v_total < 3 then
      raise exception 'La solicitud ya no cumple los requisitos: verifica plan Taller activo y tres negocios válidos.';
    end if;
  end if;

  if _decision = 'rechazada' then
    update public.aurum_afiliado_premios_dominio
      set estado='rechazada', revisado_en=now(), revisado_por=auth.uid(),
          observaciones=nullif(btrim(_observaciones),'')
      where id=_premio_id;
  elsif _decision = 'aprobada' then
    if v_p.estado not in ('pendiente_revision','aprobada') then
      raise exception 'La solicitud no está pendiente de aprobación.';
    end if;
    update public.aurum_afiliado_premios_dominio
      set estado='aprobada', revisado_en=now(), revisado_por=auth.uid(),
          observaciones=nullif(btrim(_observaciones),'')
      where id=_premio_id;
  elsif _decision = 'entregada' then
    if v_p.estado <> 'aprobada' then raise exception 'Primero debes aprobar la solicitud.'; end if;
    if nullif(btrim(_dominio),'') is null then raise exception 'Indica el dominio entregado.'; end if;
    update public.aurum_afiliado_premios_dominio
      set estado='entregada', dominio=lower(btrim(_dominio)),
          entregado_en=now(), vence_en=now() + interval '1 year',
          revisado_por=auth.uid(), observaciones=nullif(btrim(_observaciones),'')
      where id=_premio_id;
  else
    raise exception 'Decisión no válida.';
  end if;
end;
$function$;

revoke all on function public.aurum_admin_resolver_premio_dominio(uuid,text,text,text) from public, anon;
grant execute on function public.aurum_admin_resolver_premio_dominio(uuid,text,text,text) to authenticated;

notify pgrst, 'reload schema';
commit;

-- Comprobación de instalación
select to_regclass('public.aurum_afiliado_premios_dominio') as tabla_instalada;
