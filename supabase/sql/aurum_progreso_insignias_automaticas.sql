-- AURUM PROGRESO: publicación automática de insignias en el Directorio.
-- Ejecutar manualmente en Supabase. No requiere habilitación por joyería.
-- Expone únicamente participante_id, nivel y nombre de insignia; nunca XP ni historial.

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
  select
    p.participante_id,
    n.nivel,
    n.nombre
  from public.aurum_progreso_perfiles p
  cross join lateral public.aurum_progreso_nivel(p.xp_total) n;
$function$;

revoke all on function public.aurum_progreso_insignias_publicas() from public;
grant execute on function public.aurum_progreso_insignias_publicas() to anon, authenticated;

comment on function public.aurum_progreso_insignias_publicas()
  is 'Publica automáticamente el nivel AURUM PROGRESO de cada joyería con perfil de progreso; solo devuelve participante, nivel y nombre, nunca XP ni historial.';

notify pgrst, 'reload schema';

commit;

-- Verificación: debe devolver una fila por cada perfil AURUM PROGRESO existente.
select * from public.aurum_progreso_insignias_publicas();
