-- AURUM PROGRESO: insignias automáticas para joyerías con catálogo público.
-- Ejecutar manualmente en Supabase después de aurum_progreso_base.sql.
-- Incluye también joyerías con 0 XP (nivel Fundador).
-- Solo expone participante_id, nivel y nombre; nunca XP ni historial.

begin;

create or replace function public.aurum_progreso_insignias_publicas()
returns table (
  participante_id uuid,
  nivel integer,
  nombre text
)
language sql
stable
security definer
set search_path = ''
as $function$
  select distinct on (ep.id)
    ep.id as participante_id,
    n.nivel,
    n.nombre
  from public.ecosistema_participantes ep
  join public.catalogo_configuracion cc
    on cc.participante_id = ep.id
   and cc.visible = true
   and nullif(btrim(cc.slug), '') is not null
  left join public.aurum_progreso_perfiles p
    on p.participante_id = ep.id
  cross join lateral public.aurum_progreso_nivel(coalesce(p.xp_total, 0)::bigint) n
  where ep.estado = 'activo'
  order by ep.id, cc.created_at desc nulls last;
$function$;

revoke all on function public.aurum_progreso_insignias_publicas() from public;
grant execute on function public.aurum_progreso_insignias_publicas() to anon, authenticated;

comment on function public.aurum_progreso_insignias_publicas()
  is 'Devuelve automáticamente el nivel de cada joyería activa con catálogo público visible; incluye Fundador con 0 XP y no expone XP ni historial.';

notify pgrst, 'reload schema';

commit;

-- Verificación: devuelve una fila por cada joyería activa con catálogo público visible.
select * from public.aurum_progreso_insignias_publicas();
