-- AURUM CATÁLOGO
-- Fechas de vigencia administrativa de dominios propios.
-- Ejecutar manualmente en Supabase SQL Editor.
-- Las fechas las establece el dueño de FADILAB desde Gestión.
-- No altera el estado DNS ni modifica la renovación con el registrador.

begin;

alter table public.catalogo_integraciones_dominios
  add column if not exists fecha_inicio date,
  add column if not exists fecha_fin date;

comment on column public.catalogo_integraciones_dominios.fecha_inicio is
  'Fecha de inicio de la vigencia comercial/administrativa del dominio, asignada por el dueño de FADILAB.';
comment on column public.catalogo_integraciones_dominios.fecha_fin is
  'Fecha de finalización de la vigencia comercial/administrativa del dominio, asignada por el dueño de FADILAB.';

do $$
begin
  if exists (
    select 1
    from public.catalogo_integraciones_dominios
    where fecha_inicio is not null
      and fecha_fin is not null
      and fecha_fin < fecha_inicio
  ) then
    raise exception 'Hay dominios cuya fecha_fin es anterior a fecha_inicio.';
  end if;
end;
$$;

alter table public.catalogo_integraciones_dominios
  drop constraint if exists catalogo_integraciones_dominios_vigencia_check;

alter table public.catalogo_integraciones_dominios
  add constraint catalogo_integraciones_dominios_vigencia_check
  check (fecha_inicio is null or fecha_fin is null or fecha_fin >= fecha_inicio);

commit;

-- Verificación:
select
  dominio,
  estado,
  modo_uso,
  fecha_inicio,
  fecha_fin,
  verificado_at,
  revocado_at
from public.catalogo_integraciones_dominios
order by created_at desc;
