-- Permite repetir nombres de subcategorías en padres distintos,
-- manteniendo unicidad dentro de cada categoría principal.
-- Ejecutar manualmente en Supabase.

begin;

alter table public.catalogo_categorias
  drop constraint if exists catalogo_categorias_participante_nombre_uq;

create unique index if not exists catalogo_categorias_raiz_nombre_uq
  on public.catalogo_categorias (participante_id, lower(trim(nombre)))
  where parent_id is null;

create unique index if not exists catalogo_categorias_hija_nombre_uq
  on public.catalogo_categorias (participante_id, parent_id, lower(trim(nombre)))
  where parent_id is not null;

create or replace function public.catalogo_categorias_slug()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  categoria_padre_slug text;
begin
  new.nombre := trim(new.nombre);

  if new.parent_id is not null then
    select c.slug
      into categoria_padre_slug
    from public.catalogo_categorias c
    where c.id = new.parent_id
      and c.participante_id = new.participante_id
      and c.parent_id is null;

    if categoria_padre_slug is null then
      raise exception 'La subcategoría debe pertenecer a una categoría principal del mismo catálogo.';
    end if;

    new.slug := left(categoria_padre_slug || '-' || public.catalogo_normalizar_slug(new.nombre), 80);
  else
    new.slug := public.catalogo_normalizar_slug(new.nombre);
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists catalogo_categorias_slug_trg
  on public.catalogo_categorias;

create trigger catalogo_categorias_slug_trg
before insert or update of nombre, parent_id, participante_id
on public.catalogo_categorias
for each row execute function public.catalogo_categorias_slug();

notify pgrst, 'reload schema';

commit;
