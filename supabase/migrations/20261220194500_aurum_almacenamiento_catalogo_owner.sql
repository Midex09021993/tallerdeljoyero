-- Medición del almacenamiento real del catálogo por participante.
-- Incluye archivos del bucket catalogo-joyas en carpetas de productos,
-- colecciones, categorías y configuración; además de archivos privados de Mi Nube
-- vinculados mediante catalogo_proyectos_nube.archivos (incluidos GLB).
-- Ejecutar manualmente en Supabase SQL Editor.

begin;

create or replace function public.aurum_resumen_almacenamiento_catalogo_owner(p_participante_id uuid)
returns table (
  archivos_catalogo bigint,
  bytes_catalogo bigint,
  archivos_glb bigint,
  bytes_glb bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not public.es_admin(auth.uid()) then
    raise exception 'No autorizado para consultar el almacenamiento del catálogo'
      using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.ecosistema_participantes ep
    where ep.id = p_participante_id
      and ep.tipo_participante = 'organizacion'
      and ep.sede_id is not null
  ) then
    raise exception 'No se encontró una organización integrada para medir el catálogo'
      using errcode = '22023';
  end if;

  return query
  with archivos_catalogo as (
    -- Recursos del catálogo alojados en el bucket público catalogo-joyas.
    select distinct
      o.bucket_id,
      o.name,
      case
        when coalesce(o.metadata->>'size', '') ~ '^[0-9]+$'
          then (o.metadata->>'size')::bigint
        else 0::bigint
      end as bytes
    from storage.objects o
    where o.bucket_id = 'catalogo-joyas'
      and split_part(o.name, '/', 1) = p_participante_id::text
      and (
        exists (
          select 1
          from public.catalogo_productos p
          where p.participante_id = p_participante_id
            and split_part(o.name, '/', 2) = p.id::text
        )
        or split_part(o.name, '/', 2) in ('colecciones', 'categorias', 'catalogo')
      )

    union

    -- Archivos privados de Mi Nube que están vinculados a fichas del catálogo.
    -- Se verifica la existencia real del objeto para obtener su tamaño real.
    select distinct
      o.bucket_id,
      o.name,
      case
        when coalesce(o.metadata->>'size', '') ~ '^[0-9]+$'
          then (o.metadata->>'size')::bigint
        else 0::bigint
      end as bytes
    from public.catalogo_proyectos_nube proyecto
    cross join lateral jsonb_array_elements(
      case
        when jsonb_typeof(proyecto.archivos) = 'array' then proyecto.archivos
        else '[]'::jsonb
      end
    ) archivo
    join storage.objects o
      on o.bucket_id = 'mi-nube'
     and o.name = archivo->>'ruta'
    where proyecto.participante_id = p_participante_id
      and archivo->>'origen' = 'supabase'
      and nullif(trim(archivo->>'ruta'), '') is not null
  )
  select
    count(*)::bigint,
    coalesce(sum(a.bytes), 0)::bigint,
    count(*) filter (where lower(a.name) like '%.glb')::bigint,
    coalesce(sum(a.bytes) filter (where lower(a.name) like '%.glb'), 0)::bigint
  from archivos_catalogo a;
end;
$function$;

revoke all on function public.aurum_resumen_almacenamiento_catalogo_owner(uuid) from public, anon;
grant execute on function public.aurum_resumen_almacenamiento_catalogo_owner(uuid) to authenticated;

comment on function public.aurum_resumen_almacenamiento_catalogo_owner(uuid) is
'Calcula el almacenamiento real de los recursos del catálogo en catalogo-joyas y de los archivos de Mi Nube vinculados a fichas mediante catalogo_proyectos_nube. Devuelve total de archivos/bytes y subtotal GLB.';

notify pgrst, 'reload schema';
commit;
