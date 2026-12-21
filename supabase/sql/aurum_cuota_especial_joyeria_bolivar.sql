-- AURUM LAB · Excepción comercial permanente de catálogo
-- Beneficiario: Joyería Bolívar
-- Límite especial: 100 productos (sin cambiar su plan Emprendedor ni la cuota global).
-- EJECUTAR MANUALMENTE en Supabase SQL Editor.
--
-- Seguridad:
--   * La excepción se aplica únicamente al participante identificado por nombre.
--   * Si no existe o hay más de una coincidencia, el script se detiene sin aplicar cambios.
--   * La cuota se valida en el trigger de base de datos, incluso si se omite la validación del frontend.
--   * vigencia_hasta NULL significa permanente.

begin;

create table if not exists public.aurum_catalogo_cuotas_especiales (
  participante_id uuid primary key
    references public.ecosistema_participantes(id) on delete cascade,
  productos_catalogo_max integer not null
    check (productos_catalogo_max = -1 or productos_catalogo_max >= 0),
  motivo text not null,
  activo boolean not null default true,
  vigencia_hasta timestamptz,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  creado_por uuid references auth.users(id) on delete set null
);

create index if not exists aurum_catalogo_cuotas_especiales_activa_idx
  on public.aurum_catalogo_cuotas_especiales(participante_id)
  where activo = true;

alter table public.aurum_catalogo_cuotas_especiales enable row level security;
revoke all on public.aurum_catalogo_cuotas_especiales from anon, authenticated;

-- Reemplaza la validación existente conservando el bloqueo contra altas simultáneas.
create or replace function public.aurum_validar_cuota_catalogo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan text;
  v_limite integer;
  v_actuales integer;
begin
  -- Editar un producto del mismo taller no consume una plaza nueva.
  if tg_op = 'UPDATE' and new.participante_id = old.participante_id then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtext(new.participante_id::text));

  -- Primero se busca una excepción individual vigente.
  select e.productos_catalogo_max
    into v_limite
  from public.aurum_catalogo_cuotas_especiales e
  where e.participante_id = new.participante_id
    and e.activo = true
    and (e.vigencia_hasta is null or e.vigencia_hasta > now());

  -- Si no hay excepción vigente, se aplica la cuota general del plan.
  if not found then
    select coalesce(ep.metadata ->> 'plan_comercial', 'emprendedor')
      into v_plan
    from public.ecosistema_participantes ep
    where ep.id = new.participante_id;

    if v_plan is null then
      raise exception 'No se pudo determinar el plan comercial de este catálogo';
    end if;

    select q.productos_catalogo_max
      into v_limite
    from public.aurum_plan_quotas q
    where q.plan_id = v_plan;

    if v_limite is null then
      raise exception 'No existe una cuota de catálogo configurada para el plan %', v_plan;
    end if;
  end if;

  if v_limite = -1 then
    return new;
  end if;

  select count(*)::integer into v_actuales
  from public.catalogo_productos p
  where p.participante_id = new.participante_id;

  if v_actuales >= v_limite then
    raise exception 'LIMITE_CATALOGO_ALCANZADO: tu catálogo permite hasta % productos. Elimina un producto o consulta al administrador.', v_limite;
  end if;

  return new;
end;
$$;

revoke all on function public.aurum_validar_cuota_catalogo() from public, anon, authenticated;

-- Asigna la excepción permanente a una única joyería cuyo nombre o razón social contenga "Bolívar".
do $$
declare
  v_ids uuid[];
  v_id uuid;
begin
  select array_agg(ep.id order by ep.id)
    into v_ids
  from public.ecosistema_participantes ep
  where lower(coalesce(ep.nombre, '')) like '%bolivar%'
     or lower(coalesce(ep.razon_social, '')) like '%bolivar%';

  if coalesce(array_length(v_ids, 1), 0) = 0 then
    raise exception 'No se encontró Joyería Bolívar en ecosistema_participantes. No se asignó ninguna excepción.';
  elsif array_length(v_ids, 1) > 1 then
    raise exception 'Se encontraron varias organizaciones que coinciden con Bolívar (%). No se asignó ninguna excepción. Identifica el participante correcto antes de ejecutar.', array_length(v_ids, 1);
  end if;

  v_id := v_ids[1];

  insert into public.aurum_catalogo_cuotas_especiales
    (participante_id, productos_catalogo_max, motivo, activo, vigencia_hasta, actualizado_en)
  values
    (v_id, 100, 'Beneficio comercial permanente concedido a Joyería Bolívar', true, null, now())
  on conflict (participante_id) do update
    set productos_catalogo_max = excluded.productos_catalogo_max,
        motivo = excluded.motivo,
        activo = true,
        vigencia_hasta = null,
        actualizado_en = now();

  raise notice 'Excepción permanente de 100 productos aplicada al participante %.', v_id;
end;
$$;

comment on table public.aurum_catalogo_cuotas_especiales is
  'Excepciones individuales de cuota de catálogo. vigencia_hasta NULL representa una excepción permanente.';

notify pgrst, 'reload schema';
commit;

-- Verificación posterior:
-- select ep.nombre, e.productos_catalogo_max, e.activo, e.vigencia_hasta, e.motivo
-- from public.aurum_catalogo_cuotas_especiales e
-- join public.ecosistema_participantes ep on ep.id = e.participante_id
-- where lower(ep.nombre) like '%bolivar%' or lower(coalesce(ep.razon_social,'')) like '%bolivar%';
