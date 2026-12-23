-- Ofertas administrables para el marketplace de archivos digitales.
-- Ejecutar manualmente en el SQL Editor de Supabase.
-- Solo el rol dueno puede gestionar promociones; el catálogo público recibe
-- únicamente los datos necesarios para mostrar una oferta vigente.

begin;

alter table public.archivos_digitales_marketplace
  add column if not exists precio_oferta numeric(12,2),
  add column if not exists oferta_activa boolean not null default false,
  add column if not exists oferta_desde timestamptz,
  add column if not exists oferta_hasta timestamptz;

alter table public.archivos_digitales_marketplace
  drop constraint if exists archivos_digitales_precio_oferta_check;
alter table public.archivos_digitales_marketplace
  add constraint archivos_digitales_precio_oferta_check
  check (
    precio_oferta is null
    or (precio_oferta > 0 and precio_oferta < precio)
  );

alter table public.archivos_digitales_marketplace
  drop constraint if exists archivos_digitales_periodo_oferta_check;
alter table public.archivos_digitales_marketplace
  add constraint archivos_digitales_periodo_oferta_check
  check (
    oferta_desde is null
    or oferta_hasta is null
    or oferta_hasta > oferta_desde
  );

drop policy if exists "marketplace dueno ver todas las publicaciones"
  on public.archivos_digitales_marketplace;
create policy "marketplace dueno ver todas las publicaciones"
  on public.archivos_digitales_marketplace
  for select to authenticated
  using (public.has_role((select auth.uid()), 'dueno'::public.app_role));

drop policy if exists "marketplace dueno gestionar ofertas"
  on public.archivos_digitales_marketplace;
create policy "marketplace dueno gestionar ofertas"
  on public.archivos_digitales_marketplace
  for update to authenticated
  using (public.has_role((select auth.uid()), 'dueno'::public.app_role))
  with check (public.has_role((select auth.uid()), 'dueno'::public.app_role));

grant select, update on public.archivos_digitales_marketplace to authenticated;

drop function if exists public.obtener_marketplace_archivos_publico();
create function public.obtener_marketplace_archivos_publico()
returns table (
  archivo_id uuid,
  titulo text,
  descripcion text,
  categoria text,
  formatos text[],
  precio numeric,
  moneda text,
  imagen_portada_url text,
  nombre_vendedor text,
  creado_en timestamptz,
  precio_oferta numeric,
  oferta_activa boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    a.id,
    a.titulo,
    a.descripcion,
    a.categoria,
    a.formatos,
    a.precio,
    a.moneda,
    a.imagen_portada_url,
    ep.nombre,
    a.created_at,
    case
      when a.oferta_activa
        and a.precio_oferta is not null
        and (a.oferta_desde is null or a.oferta_desde <= now())
        and (a.oferta_hasta is null or a.oferta_hasta > now())
      then a.precio_oferta
      else null
    end,
    (
      a.oferta_activa
      and a.precio_oferta is not null
      and (a.oferta_desde is null or a.oferta_desde <= now())
      and (a.oferta_hasta is null or a.oferta_hasta > now())
    )
  from public.archivos_digitales_marketplace a
  join public.ecosistema_participantes ep on ep.id = a.participante_id
  where a.estado = 'publicado'
    and ep.estado = 'activo'
  order by
    (
      a.oferta_activa
      and a.precio_oferta is not null
      and (a.oferta_desde is null or a.oferta_desde <= now())
      and (a.oferta_hasta is null or a.oferta_hasta > now())
    ) desc,
    a.created_at desc;
$$;

revoke all on function public.obtener_marketplace_archivos_publico() from public;
grant execute on function public.obtener_marketplace_archivos_publico() to anon, authenticated;

-- Los vendedores conservan la edición de sus publicaciones, pero no pueden
-- activar ni alterar descuentos: esa operación pertenece al dueño general.
create or replace function public.proteger_oferta_marketplace()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $trigger$
begin
  if not public.has_role((select auth.uid()), 'dueno'::public.app_role)
    and (
      new.precio_oferta is distinct from old.precio_oferta
      or new.oferta_activa is distinct from old.oferta_activa
      or new.oferta_desde is distinct from old.oferta_desde
      or new.oferta_hasta is distinct from old.oferta_hasta
    )
  then
    raise exception 'Solo el dueño general puede administrar ofertas del marketplace.'
      using errcode = '42501';
  end if;
  return new;
end;
$trigger$;

drop trigger if exists proteger_oferta_marketplace
  on public.archivos_digitales_marketplace;
create trigger proteger_oferta_marketplace
  before update on public.archivos_digitales_marketplace
  for each row execute function public.proteger_oferta_marketplace();

revoke all on function public.proteger_oferta_marketplace() from public;

notify pgrst, 'reload schema';
commit;

-- Verificación:
select archivo_id, titulo, precio, precio_oferta, oferta_activa
from public.obtener_marketplace_archivos_publico()
limit 20;
