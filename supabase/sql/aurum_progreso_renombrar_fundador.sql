-- AURUM PROGRESO: renombrar el primer nivel de Aprendiz a Fundador.
-- Mantiene el código interno 'aprendiz' para no romper referencias existentes.

begin;

create or replace function public.aurum_progreso_nivel(_xp bigint)
returns table(nivel integer, nombre text, xp_siguiente bigint)
language sql immutable
set search_path = ''
as $$
  select case when _xp >= 7000 then 5 when _xp >= 3500 then 4
              when _xp >= 1500 then 3 when _xp >= 500 then 2 else 1 end,
         case when _xp >= 7000 then 'Leyenda AURUM'
              when _xp >= 3500 then 'Diamante'
              when _xp >= 1500 then 'Maestro Joyero'
              when _xp >= 500 then 'Artesano' else 'Fundador' end,
         case when _xp < 500 then 500 when _xp < 1500 then 1500
              when _xp < 3500 then 3500 when _xp < 7000 then 7000 else null end;
$$;

update public.aurum_progreso_logros
set nombre = 'Fundador',
    descripcion = 'Inicio de la trayectoria en AURUM LAB'
where codigo = 'aprendiz';

notify pgrst, 'reload schema';

commit;

-- Verificación
select * from public.aurum_progreso_nivel(0);
select codigo, nombre, descripcion
from public.aurum_progreso_logros
where codigo = 'aprendiz';
