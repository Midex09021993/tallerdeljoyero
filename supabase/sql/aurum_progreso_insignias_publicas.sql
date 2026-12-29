-- AURUM PROGRESO: publicación automática de insignias en el Directorio.
-- Ejecutar después de aurum_progreso_base.sql. No requiere activación manual.
-- Solo expone participante_id, nivel y nombre; nunca XP ni historial.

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
;
$function$;

revoke all on function public.aurum_progreso_insignias_publicas() from public;
grant execute on function public.aurum_progreso_insignias_publicas() to anon, authenticated;

comment on column public.aurum_progreso_perfiles.mostrar_insignia_publica
  is 'Campo legado. La publicación del nivel AURUM PROGRESO en el Directorio es automática.';

comment on function public.aurum_progreso_insignias_publicas()
  is 'Devuelve automáticamente participante, nivel y nombre de insignia; nunca expone XP ni historial.';

notify pgrst, 'reload schema';

commit;

-- Verificación: devuelve una fila por cada perfil AURUM PROGRESO existente.
select * from public.aurum_progreso_insignias_publicas();
