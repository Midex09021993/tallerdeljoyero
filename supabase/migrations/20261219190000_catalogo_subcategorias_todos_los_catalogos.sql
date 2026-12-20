-- Habilita el mismo catálogo de subcategorías para todos los talleres.
-- Incluye catálogos existentes y los que se creen en el futuro.
-- Esta migración debe ser aplicada manualmente por el propietario en Supabase.

begin;

-- Los nombres de subcategoría pueden repetirse en categorías principales distintas
-- (por ejemplo, "Con piedras" en Anillos, Aretes y Pulseras), pero no dentro del
-- mismo padre. Las categorías principales conservan nombre único por participante.
alter table public.catalogo_categorias
  drop constraint if exists catalogo_categorias_participante_nombre_uq;

create unique index if not exists catalogo_categorias_raiz_nombre_uq
  on public.catalogo_categorias (participante_id, lower(trim(nombre)))
  where parent_id is null;

create unique index if not exists catalogo_categorias_hija_nombre_uq
  on public.catalogo_categorias (participante_id, parent_id, lower(trim(nombre)))
  where parent_id is not null;

-- La función se ejecuta al crear un catálogo nuevo.
create or replace function public.catalogo_sembrar_categorias_base()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.catalogo_categorias (participante_id, nombre, slug, orden, activo, parent_id)
  values
    (new.participante_id, 'Anillos', 'anillos', 10, true, null),
    (new.participante_id, 'Aretes', 'aretes', 20, true, null),
    (new.participante_id, 'Collares', 'collares', 30, true, null),
    (new.participante_id, 'Pulseras', 'pulseras', 40, true, null),
    (new.participante_id, 'Dijes', 'dijes', 50, true, null),
    (new.participante_id, 'Broches', 'broches', 60, true, null),
    (new.participante_id, 'Sets / Conjuntos', 'sets-conjuntos', 80, true, null),
    (new.participante_id, 'Otros', 'otros', 90, true, null)
  on conflict (participante_id, slug) do update
    set nombre = excluded.nombre,
        orden = excluded.orden,
        activo = true,
        parent_id = null,
        updated_at = now();

  insert into public.catalogo_categorias
    (participante_id, nombre, slug, parent_id, orden, activo)
  select
    categoria_padre.participante_id,
    child.nombre,
    left(categoria_padre.slug || '-' || public.catalogo_normalizar_slug(child.nombre), 80),
    categoria_padre.id,
    child.orden,
    true
  from (
    values
      ('anillos', 'Compromiso', 10),
      ('anillos', 'Matrimonio / Alianzas', 20),
      ('anillos', 'Solitarios', 30),
      ('anillos', 'Con piedras', 40),
      ('anillos', 'Sellos', 50),
      ('anillos', 'Diseño / Moda', 60),
      ('anillos', 'Eternidad', 70),
      ('aretes', 'Studs / Topos', 10),
      ('aretes', 'Argollas', 20),
      ('aretes', 'Colgantes', 30),
      ('aretes', 'Trepadores', 40),
      ('aretes', 'Con piedras', 50),
      ('aretes', 'Perlas', 60),
      ('collares', 'Cadenas', 10),
      ('collares', 'Con dije', 20),
      ('collares', 'Gargantillas', 30),
      ('collares', 'Colgantes', 40),
      ('collares', 'Perlas', 50),
      ('collares', 'Statement', 60),
      ('pulseras', 'Esclavas', 10),
      ('pulseras', 'Cadena', 20),
      ('pulseras', 'Tenis', 30),
      ('pulseras', 'Charm / Dijes', 40),
      ('pulseras', 'Brazaletes', 50),
      ('pulseras', 'Con piedras', 60),
      ('dijes', 'Nombres', 10),
      ('dijes', 'Iniciales', 20),
      ('dijes', 'Religiosos', 30),
      ('dijes', 'Corazones', 40),
      ('dijes', 'Infantiles', 50),
      ('dijes', 'Medallas', 60),
      ('dijes', 'Personalizados', 70),
      ('broches', 'Florales', 10),
      ('broches', 'Animales', 20),
      ('broches', 'Geométricos', 30),
      ('broches', 'Vintage', 40),
      ('broches', 'Con piedras', 50),
      ('sets-conjuntos', 'Collar y aretes', 10),
      ('sets-conjuntos', 'Anillo y aretes', 20),
      ('sets-conjuntos', 'Juego completo', 30),
      ('sets-conjuntos', 'Novia', 40),
      ('otros', 'Gemelos', 10),
      ('otros', 'Alfileres', 20),
      ('otros', 'Accesorios', 30),
      ('otros', 'Diseños especiales', 40)
  ) as child(slug_padre, nombre, orden)
  join public.catalogo_categorias categoria_padre
    on categoria_padre.participante_id = new.participante_id
   and categoria_padre.slug = child.slug_padre
   and categoria_padre.parent_id is null
  on conflict (participante_id, slug) do update
    set nombre = excluded.nombre,
        parent_id = excluded.parent_id,
        orden = excluded.orden,
        activo = true,
        updated_at = now();

  return new;
end;
$$;

drop trigger if exists catalogo_configuracion_sembrar_categorias_trg
  on public.catalogo_configuracion;

create trigger catalogo_configuracion_sembrar_categorias_trg
after insert on public.catalogo_configuracion
for each row execute function public.catalogo_sembrar_categorias_base();

-- Backfill all existing catalog participants, including participants that have
-- products but whose catalog configuration was created before category seeding.
with participantes as (
  select participante_id
  from public.catalogo_configuracion
  where participante_id is not null
  union
  select participante_id
  from public.catalogo_productos
  where participante_id is not null
),
categorias_base as (
  select *
  from (values
    ('Anillos', 'anillos', 10),
    ('Aretes', 'aretes', 20),
    ('Collares', 'collares', 30),
    ('Pulseras', 'pulseras', 40),
    ('Dijes', 'dijes', 50),
    ('Broches', 'broches', 60),
    ('Sets / Conjuntos', 'sets-conjuntos', 80),
    ('Otros', 'otros', 90)
  ) as v(nombre, slug, orden)
)
insert into public.catalogo_categorias (participante_id, nombre, slug, orden, activo, parent_id)
select p.participante_id, c.nombre, c.slug, c.orden, true, null
from participantes p
cross join categorias_base c
on conflict (participante_id, slug) do update
  set nombre = excluded.nombre,
      orden = excluded.orden,
      activo = true,
      parent_id = null,
      updated_at = now();

-- Seed and activate the standard subcategories for every existing catalog.
insert into public.catalogo_categorias
  (participante_id, nombre, slug, parent_id, orden, activo)
select
  categoria_padre.participante_id,
  child.nombre,
  left(categoria_padre.slug || '-' || public.catalogo_normalizar_slug(child.nombre), 80),
  categoria_padre.id,
  child.orden,
  true
from (
  values
    ('anillos', 'Compromiso', 10),
    ('anillos', 'Matrimonio / Alianzas', 20),
    ('anillos', 'Solitarios', 30),
    ('anillos', 'Con piedras', 40),
    ('anillos', 'Sellos', 50),
    ('anillos', 'Diseño / Moda', 60),
    ('anillos', 'Eternidad', 70),
    ('aretes', 'Studs / Topos', 10),
    ('aretes', 'Argollas', 20),
    ('aretes', 'Colgantes', 30),
    ('aretes', 'Trepadores', 40),
    ('aretes', 'Con piedras', 50),
    ('aretes', 'Perlas', 60),
    ('collares', 'Cadenas', 10),
    ('collares', 'Con dije', 20),
    ('collares', 'Gargantillas', 30),
    ('collares', 'Colgantes', 40),
    ('collares', 'Perlas', 50),
    ('collares', 'Statement', 60),
    ('pulseras', 'Esclavas', 10),
    ('pulseras', 'Cadena', 20),
    ('pulseras', 'Tenis', 30),
    ('pulseras', 'Charm / Dijes', 40),
    ('pulseras', 'Brazaletes', 50),
    ('pulseras', 'Con piedras', 60),
    ('dijes', 'Nombres', 10),
    ('dijes', 'Iniciales', 20),
    ('dijes', 'Religiosos', 30),
    ('dijes', 'Corazones', 40),
    ('dijes', 'Infantiles', 50),
    ('dijes', 'Medallas', 60),
    ('dijes', 'Personalizados', 70),
    ('broches', 'Florales', 10),
    ('broches', 'Animales', 20),
    ('broches', 'Geométricos', 30),
    ('broches', 'Vintage', 40),
    ('broches', 'Con piedras', 50),
    ('sets-conjuntos', 'Collar y aretes', 10),
    ('sets-conjuntos', 'Anillo y aretes', 20),
    ('sets-conjuntos', 'Juego completo', 30),
    ('sets-conjuntos', 'Novia', 40),
    ('otros', 'Gemelos', 10),
    ('otros', 'Alfileres', 20),
    ('otros', 'Accesorios', 30),
    ('otros', 'Diseños especiales', 40)
) as child(slug_padre, nombre, orden)
join public.catalogo_categorias categoria_padre
  on categoria_padre.slug = child.slug_padre
 and categoria_padre.parent_id is null
on conflict (participante_id, slug) do update
  set nombre = excluded.nombre,
      parent_id = excluded.parent_id,
      orden = excluded.orden,
      activo = true,
      updated_at = now();

notify pgrst, 'reload schema';
commit;
