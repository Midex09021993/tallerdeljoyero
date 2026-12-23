-- Portadas de categoría independientes por catálogo.
-- Ejecutar manualmente en Supabase después de desplegar el código.

begin;

alter table public.catalogo_categorias
  add column if not exists imagen_portada_url text null;

comment on column public.catalogo_categorias.imagen_portada_url is
  'URL pública de la imagen elegida para la tarjeta de esta categoría en este catálogo. No se replica entre joyerías.';

create or replace function public.obtener_portadas_categorias_publicas(_slug text)
returns table (
  categoria_slug text,
  imagen_portada_url text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    categoria.slug,
    categoria.imagen_portada_url
  from public.catalogo_configuracion configuracion
  join public.catalogo_categorias categoria
    on categoria.participante_id = configuracion.participante_id
  where lower(trim(configuracion.slug)) = lower(trim(_slug))
    and configuracion.visible = true
    and categoria.activo = true
    and categoria.parent_id is null
    and nullif(trim(categoria.imagen_portada_url), '') is not null
  order by categoria.orden asc, categoria.nombre asc;
$$;

revoke all on function public.obtener_portadas_categorias_publicas(text) from public;
grant execute on function public.obtener_portadas_categorias_publicas(text) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
