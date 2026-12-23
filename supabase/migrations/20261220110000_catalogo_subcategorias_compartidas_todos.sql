-- Comparte las subcategorías creadas desde cualquier catálogo con todas las joyerías.
-- Las categorías principales siguen siendo propias de cada catálogo.
-- Ejecutar manualmente en Supabase.

begin;

-- Permite repetir el mismo nombre bajo categorías principales distintas.
alter table public.catalogo_categorias
  drop constraint if exists catalogo_categorias_participante_nombre_uq;

create unique index if not exists catalogo_categorias_raiz_nombre_uq
  on public.catalogo_categorias (participante_id, lower(trim(nombre)))
  where parent_id is null;

create unique index if not exists catalogo_categorias_hija_nombre_uq
  on public.catalogo_categorias (participante_id, parent_id, lower(trim(nombre)))
  where parent_id is not null;

-- Sincroniza una subcategoría creada/modificada con los demás catálogos
-- que tengan la misma categoría principal.
create or replace function public.catalogo_replicar_subcategoria_global()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slug_padre text;
  v_nombre_padre text;
  v_raiz record;
begin
  if pg_trigger_depth() > 1 then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    select c.slug, c.nombre
      into v_slug_padre, v_nombre_padre
    from public.catalogo_categorias c
    where c.id = old.parent_id
      and c.participante_id = old.participante_id
      and c.parent_id is null;

    if v_slug_padre is not null then
      delete from public.catalogo_categorias replica
      using public.catalogo_categorias raiz
      where replica.parent_id = raiz.id
        and raiz.parent_id is null
        and raiz.slug = v_slug_padre
        and replica.slug = old.slug
        and replica.participante_id <> old.participante_id
        and not exists (
          select 1
          from public.catalogo_productos producto
          where producto.participante_id = replica.participante_id
            and producto.categoria = raiz.nombre || ' / ' || old.nombre
        );
    end if;
    return old;
  end if;

  if new.parent_id is null then
    return new;
  end if;

  select c.slug
    into v_slug_padre
  from public.catalogo_categorias c
  where c.id = new.parent_id
    and c.participante_id = new.participante_id
    and c.parent_id is null;

  if v_slug_padre is null then
    return new;
  end if;

  for v_raiz in
    select c.id, c.participante_id, c.slug
    from public.catalogo_categorias c
    where c.parent_id is null
      and c.slug = v_slug_padre
      and c.participante_id <> new.participante_id
  loop
    insert into public.catalogo_categorias
      (participante_id, nombre, slug, parent_id, orden, activo)
    values
      (
        v_raiz.participante_id,
        new.nombre,
        left(v_raiz.slug || '-' || public.catalogo_normalizar_slug(new.nombre), 80),
        v_raiz.id,
        new.orden,
        new.activo
      )
    on conflict (participante_id, slug) do update
      set nombre = excluded.nombre,
          parent_id = excluded.parent_id,
          orden = excluded.orden,
          activo = excluded.activo,
          updated_at = now();
  end loop;

  return new;
end;
$$;

drop trigger if exists catalogo_categorias_replicar_subcategoria_trg
  on public.catalogo_categorias;

create trigger catalogo_categorias_replicar_subcategoria_trg
after insert or update of nombre, slug, orden, activo, parent_id, participante_id
on public.catalogo_categorias
for each row
when (new.parent_id is not null)
execute function public.catalogo_replicar_subcategoria_global();

drop trigger if exists catalogo_categorias_eliminar_subcategoria_global_trg
  on public.catalogo_categorias;

create trigger catalogo_categorias_eliminar_subcategoria_global_trg
after delete on public.catalogo_categorias
for each row
when (old.parent_id is not null)
execute function public.catalogo_replicar_subcategoria_global();

-- Copia las subcategorías ya existentes a todos los catálogos que tengan
-- la misma categoría principal. Si hay duplicados, conserva el registro
-- actualizado más recientemente.
with fuentes as (
  select distinct on (padre.slug, hija.slug)
    padre.slug as categoria_slug,
    hija.nombre,
    hija.slug as subcategoria_slug,
    hija.orden,
    hija.activo,
    hija.participante_id as origen_participante_id,
    hija.updated_at
  from public.catalogo_categorias hija
  join public.catalogo_categorias padre
    on padre.id = hija.parent_id
   and padre.participante_id = hija.participante_id
   and padre.parent_id is null
  where hija.parent_id is not null
  order by padre.slug, hija.slug, hija.updated_at desc
)
insert into public.catalogo_categorias
  (participante_id, nombre, slug, parent_id, orden, activo)
select
  destino.participante_id,
  fuente.nombre,
  left(destino.slug || '-' || public.catalogo_normalizar_slug(fuente.nombre), 80),
  destino.id,
  fuente.orden,
  fuente.activo
from fuentes fuente
join public.catalogo_categorias destino
  on destino.slug = fuente.categoria_slug
 and destino.parent_id is null
 and destino.participante_id <> fuente.origen_participante_id
on conflict (participante_id, slug) do update
  set nombre = excluded.nombre,
      parent_id = excluded.parent_id,
      orden = excluded.orden,
      activo = excluded.activo,
      updated_at = now();

-- Cuando se crea un catálogo nuevo, hereda todas las subcategorías compartidas.
create or replace function public.catalogo_copiar_subcategorias_nuevo_catalogo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  with fuentes as (
    select distinct on (padre.slug, hija.slug)
      padre.slug as categoria_slug,
      hija.nombre,
      hija.orden,
      hija.activo,
      hija.updated_at
    from public.catalogo_categorias hija
    join public.catalogo_categorias padre
      on padre.id = hija.parent_id
     and padre.participante_id = hija.participante_id
     and padre.parent_id is null
    where hija.parent_id is not null
      and hija.participante_id <> new.participante_id
    order by padre.slug, hija.slug, hija.updated_at desc
  )
  insert into public.catalogo_categorias
    (participante_id, nombre, slug, parent_id, orden, activo)
  select
    raiz.participante_id,
    fuente.nombre,
    left(raiz.slug || '-' || public.catalogo_normalizar_slug(fuente.nombre), 80),
    raiz.id,
    fuente.orden,
    fuente.activo
  from fuentes fuente
  join public.catalogo_categorias raiz
    on raiz.participante_id = new.participante_id
   and raiz.slug = fuente.categoria_slug
   and raiz.parent_id is null
  on conflict (participante_id, slug) do update
    set nombre = excluded.nombre,
        parent_id = excluded.parent_id,
        orden = excluded.orden,
        activo = excluded.activo,
        updated_at = now();

  return new;
end;
$$;

drop trigger if exists zz_catalogo_configuracion_copiar_subcategorias_trg
  on public.catalogo_configuracion;

create trigger zz_catalogo_configuracion_copiar_subcategorias_trg
after insert on public.catalogo_configuracion
for each row
execute function public.catalogo_copiar_subcategorias_nuevo_catalogo();

notify pgrst, 'reload schema';

commit;
