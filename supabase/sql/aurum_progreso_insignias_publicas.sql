-- AURUM PROGRESO: insignias públicas voluntarias para el Directorio.
-- Ejecutar manualmente después de aurum_progreso_base.sql.
-- Por defecto ninguna joyería publica su nivel. No expone XP ni historial.

begin;

alter table public.aurum_progreso_perfiles
  add column if not exists mostrar_insignia_publica boolean not null default false;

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
  cross join lateral public.aurum_progreso_nivel(p.xp_total) n
  where p.mostrar_insignia_publica = true;
$function$;

revoke all on function public.aurum_progreso_insignias_publicas() from public;
grant execute on function public.aurum_progreso_insignias_publicas() to anon, authenticated;

comment on column public.aurum_progreso_perfiles.mostrar_insignia_publica
  is 'Permite mostrar voluntariamente el nombre del nivel AURUM PROGRESO en el Directorio público.';

comment on function public.aurum_progreso_insignias_publicas()
  is 'Devuelve solo participante, nivel y nombre de insignia para perfiles que habilitaron su publicación; nunca expone XP.';

notify pgrst, 'reload schema';

commit;

-- Verificación: por defecto debe devolver cero filas hasta que una joyería active su insignia.
select * from public.aurum_progreso_insignias_publicas();
