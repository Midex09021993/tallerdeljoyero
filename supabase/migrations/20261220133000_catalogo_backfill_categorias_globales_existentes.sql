-- Sincronización inicial de categorías y subcategorías que ya existían
-- antes de instalar los disparadores globales.
-- Ejecutar manualmente en Supabase. Es idempotente y no modifica productos.

begin;

-- 1) Replicar categorías principales existentes a todos los catálogos.
with catalogos as (
  select distinct participante_id
  from public.catalogo_configuracion
),
maestras as (
  select distinct on (slug)
    nombre, slug, orden, activo
  from public.catalogo_categorias
  where parent_id is null
  order by slug, participante_id
)
insert into public.catalogo_categorias
  (participante_id, nombre, slug, orden, activo, parent_id)
select
  catalogos.participante_id,
  maestras.nombre,
  maestras.slug,
  maestras.orden,
  maestras.activo,
  null
from catalogos
cross join maestras
on conflict (participante_id, slug) do update
set nombre = excluded.nombre,
    orden = excluded.orden,
    activo = excluded.activo,
    parent_id = null,
    updated_at = now();

-- 2) Replicar subcategorías bajo la categoría principal equivalente
--    de cada catálogo. No se toca catalogo_productos.
with catalogos as (
  select distinct participante_id
  from public.catalogo_configuracion
),
subcategorias_maestras as (
  select distinct on (raiz.slug, hija.slug)
    raiz.slug as slug_categoria_principal,
    hija.nombre,
    hija.slug as slug_subcategoria,
    hija.orden,
    hija.activo
  from public.catalogo_categorias hija
  join public.catalogo_categorias raiz
    on raiz.id = hija.parent_id
   and raiz.participante_id = hija.participante_id
  where raiz.parent_id is null
  order by raiz.slug, hija.slug, hija.participante_id
)
insert into public.catalogo_categorias
  (participante_id, nombre, slug, orden, activo, parent_id)
select
  catalogos.participante_id,
  subcategorias_maestras.nombre,
  subcategorias_maestras.slug_subcategoria,
  subcategorias_maestras.orden,
  subcategorias_maestras.activo,
  raiz_destino.id
from catalogos
join public.catalogo_categorias raiz_destino
  on raiz_destino.participante_id = catalogos.participante_id
 and raiz_destino.parent_id is null
join subcategorias_maestras
  on subcategorias_maestras.slug_categoria_principal = raiz_destino.slug
on conflict (participante_id, slug) do update
set nombre = excluded.nombre,
    orden = excluded.orden,
    activo = excluded.activo,
    parent_id = excluded.parent_id,
    updated_at = now();

notify pgrst, 'reload schema';
commit;
