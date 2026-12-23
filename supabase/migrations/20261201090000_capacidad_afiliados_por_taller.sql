-- AURUM LAB · Capacidad opcional Afiliados por taller
-- Aplicación manual por el propietario en Supabase SQL Editor.
-- No activa la capacidad para ningún taller existente.
insert into public.especialidades (nombre, categoria, activa)
values ('Afiliados', 'Administración', true)
on conflict (nombre) do update
set categoria = excluded.categoria,
    activa = true;

-- Verificación:
select id, nombre, categoria, activa
from public.especialidades
where nombre = 'Afiliados';
