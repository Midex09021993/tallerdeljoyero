-- Prioriza el logo vigente de identidad comercial sobre URLs antiguas del catálogo.
-- Si la identidad no tiene logo, conserva el logo configurado directamente en el catálogo.
-- Esta migración no modifica ni elimina archivos de Storage ni registros de logos.

create or replace function public.obtener_catalogo_publico(_slug text)
returns table(
  slug text,
  nombre_publico text,
  descripcion_publica text,
  logo_url text,
  whatsapp text,
  producto_id uuid,
  producto_slug text,
  codigo text,
  nombre text,
  categoria text,
  descripcion_producto text,
  imagen_principal_url text,
  galeria jsonb,
  video_url text,
  aurum_render_url text,
  precio_desde numeric,
  moneda text,
  destacado boolean,
  metal_principal text,
  peso_gramos numeric,
  piedras text,
  medidas text,
  talla text,
  tecnica text,
  acabado text,
  disponibilidad text,
  tiempo_fabricacion_dias integer,
  ficha_tecnica_url text,
  mostrar_precio boolean,
  mostrar_ficha_tecnica boolean,
  coleccion_slug text,
  coleccion_nombre text
)
language sql
stable
security definer
set search_path=''
as $$
  select distinct on (p.id, col.id)
    c.slug,
    c.nombre_publico,
    c.descripcion,
    coalesce(nullif(btrim(ic.logo_url), ''), nullif(btrim(c.logo_url), '')),
    c.whatsapp,
    p.id,
    p.slug,
    p.codigo,
    p.nombre,
    p.categoria,
    p.descripcion,
    p.imagen_principal_url,
    p.galeria,
    p.video_url,
    p.aurum_render_url,
    p.precio_desde,
    p.moneda,
    p.destacado,
    p.metal_principal,
    p.peso_gramos,
    p.piedras,
    p.medidas,
    p.talla,
    p.tecnica,
    p.acabado,
    p.disponibilidad,
    p.tiempo_fabricacion_dias,
    case when p.mostrar_ficha_tecnica then p.ficha_tecnica_url else null end,
    p.mostrar_precio,
    p.mostrar_ficha_tecnica,
    col.slug,
    col.nombre
  from public.catalogo_configuracion c
  left join public.ecosistema_participantes ep on ep.id = c.participante_id
  left join lateral (
    select identidad.logo_url
    from public.identidades_comerciales identidad
    where (identidad.participante_id = c.participante_id
       or (identidad.participante_id is null and identidad.sede_id = ep.sede_id))
      and nullif(btrim(identidad.logo_url), '') is not null
    order by (identidad.participante_id = c.participante_id) desc,
             identidad.activa desc, identidad.updated_at desc, identidad.created_at desc
    limit 1
  ) ic on true
  left join public.catalogo_productos p
    on p.participante_id = c.participante_id
   and p.publicado = true
  left join public.catalogo_productos_colecciones pc
    on pc.producto_id = p.id
  left join public.catalogo_colecciones col
    on col.id = pc.coleccion_id
   and col.participante_id = c.participante_id
   and col.publicado = true
  where lower(trim(c.slug)) = lower(trim(_slug))
    and c.visible = true
  order by p.id, col.id, p.destacado desc, p.orden asc, p.nombre asc;
$$;

revoke all on function public.obtener_catalogo_publico(text) from public;
grant execute on function public.obtener_catalogo_publico(text) to anon, authenticated;

notify pgrst, 'reload schema';
