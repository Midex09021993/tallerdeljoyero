-- AURUM LAB · Desglose público del RANKING AURUM.
-- EJECUCIÓN MANUAL por el propietario en Supabase SQL Editor.
-- Devuelve únicamente los cuatro aportes ponderados y el total para un participante visible.

create or replace function public.obtener_directorio_ranking_desglose(_participante_id uuid)
returns table (
  perfil numeric,
  productos numeric,
  actividad numeric,
  verificacion numeric,
  total numeric
)
language sql
stable
security definer
set search_path = ''
as $function$
  with metricas as (
    select
      ep.id,
      (
        (case when nullif(btrim(coalesce(ep.nombre,'')), '') is not null then 1 else 0 end) +
        (case when nullif(btrim(coalesce(ep.descripcion,'')), '') is not null or nullif(btrim(coalesce(c.descripcion,'')), '') is not null then 1 else 0 end) +
        (case when nullif(btrim(coalesce(c.logo_url,'')), '') is not null or nullif(btrim(coalesce(ic.logo_url,'')), '') is not null then 1 else 0 end) +
        (case when nullif(btrim(coalesce(ic.ciudad,ep.ciudad,'')), '') is not null and nullif(btrim(coalesce(ic.pais_nombre,'')), '') is not null then 1 else 0 end) +
        (case when coalesce(
          nullif(btrim(coalesce(c.telefono_contacto,'')),''),
          nullif(btrim(coalesce(c.whatsapp,'')),''),
          nullif(btrim(coalesce(c.email_contacto,'')),''),
          nullif(btrim(coalesce(ic.telefono,'')),''),
          nullif(btrim(coalesce(ic.email,'')),''),
          nullif(btrim(coalesce(ic.sitio_web,'')),'')
        ) is not null then 1 else 0 end)
      ) * 20.0 as perfil_score,
      least(100.0, count(distinct p.id)::numeric * 10) as productos_score,
      least(100.0, count(distinct a.id)::numeric * 10) as actividad_score,
      case when coalesce(v.verificado,false) then 100.0 else 0.0 end as verificacion_score,
      cfg.peso_perfil, cfg.peso_productos, cfg.peso_actividad, cfg.peso_verificacion
    from public.ecosistema_participantes ep
    left join public.catalogo_configuracion c on c.participante_id=ep.id
    left join public.identidades_comerciales ic on ic.participante_id=ep.id and ic.activa=true
    left join public.catalogo_productos p on p.participante_id=ep.id and p.publicado=true
    left join public.directorio_ranking_verificaciones v on v.participante_id=ep.id
    cross join public.directorio_ranking_config cfg
    left join public.aurum_community_activity a
      on a.participante_id=ep.id
      and a.is_public=true
      and a.created_at >= now() - make_interval(days => cfg.actividad_dias)
    where ep.id=_participante_id
      and ep.estado='activo'
      and coalesce(ep.comunidad_visible,true)
      and exists (
        select 1 from public.obtener_directorio_comunidad_publica() base
        where base.participante_id=ep.id
      )
    group by ep.id, ep.nombre, ep.descripcion, ep.ciudad,
      c.descripcion, c.logo_url, c.telefono_contacto, c.whatsapp, c.email_contacto,
      ic.logo_url, ic.ciudad, ic.pais_nombre, ic.telefono, ic.email, ic.sitio_web,
      v.verificado, cfg.peso_perfil, cfg.peso_productos, cfg.peso_actividad,
      cfg.peso_verificacion, cfg.actividad_dias
  )
  select
    round(m.perfil_score * m.peso_perfil / 100.0, 2),
    round(m.productos_score * m.peso_productos / 100.0, 2),
    round(m.actividad_score * m.peso_actividad / 100.0, 2),
    round(m.verificacion_score * m.peso_verificacion / 100.0, 2),
    round((
      m.perfil_score * m.peso_perfil +
      m.productos_score * m.peso_productos +
      m.actividad_score * m.peso_actividad +
      m.verificacion_score * m.peso_verificacion
    ) / 100.0, 2)
  from metricas m;
$function$;

revoke all on function public.obtener_directorio_ranking_desglose(uuid) from public;
grant execute on function public.obtener_directorio_ranking_desglose(uuid) to anon, authenticated;

notify pgrst, 'reload schema';

-- Verificación manual:
-- select * from public.obtener_directorio_ranking_desglose('<UUID_DEL_PARTICIPANTE>');
