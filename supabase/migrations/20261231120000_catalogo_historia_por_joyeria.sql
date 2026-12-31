-- Historia pública independiente para cada catálogo.
begin;

alter table public.catalogo_configuracion
  add column if not exists historia_titulo text,
  add column if not exists historia_contenido text,
  add column if not exists historia_imagen_url text;

-- La historia que estaba escrita en el frontend pertenece a E&G Viale Jewelry.
-- Se conserva su contenido únicamente en su propio catálogo.
update public.catalogo_configuracion
set historia_titulo = 'Nuestra historia',
    historia_contenido = E'Todo gran viaje comienza con un pequeño paso, y el nuestro nace en Piura, entre piedras naturales, hilos, detalles y muchas ganas de crear.\n\nCada pieza está hecha con cariño y representa una parte de un sueño familiar: el de dos hermanas que decidieron emprender juntas y que hoy quieren compartir este pequeño gran proyecto contigo.\n\nGracias por acompañarnos en este viaje y ayudarnos a crecer, una joyita a la vez.',
    historia_imagen_url = '/images/sello-piura-31-oct-2025.svg'
where lower(trim(slug)) = 'e-g-viale-jewelry'
  and (historia_contenido is null or btrim(historia_contenido) = '');

create or replace function public.obtener_historia_catalogo_publica(_slug text)
returns table (
  slug text,
  nombre_publico text,
  logo_url text,
  historia_titulo text,
  historia_contenido text,
  historia_imagen_url text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.slug,
    c.nombre_publico,
    c.logo_url,
    c.historia_titulo,
    c.historia_contenido,
    c.historia_imagen_url
  from public.catalogo_configuracion c
  where lower(trim(c.slug)) = lower(trim(_slug))
    and c.visible = true
    and c.historia_contenido is not null
    and btrim(c.historia_contenido) <> ''
  limit 1;
$$;

revoke all on function public.obtener_historia_catalogo_publica(text) from public;
grant execute on function public.obtener_historia_catalogo_publica(text) to anon, authenticated;

commit;
