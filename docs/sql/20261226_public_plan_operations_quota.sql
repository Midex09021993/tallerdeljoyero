-- Permitir que las tarjetas públicas consulten el límite mensual de operaciones por plan.
-- Mantiene el acceso limitado a SELECT sobre esta columna; no concede INSERT, UPDATE ni DELETE.
-- Ejecutar manualmente en el SQL Editor de Supabase.

grant select (operaciones_comerciales_mes)
on table public.aurum_plan_quotas
to anon;

-- La política aurum_plan_quotas_public_plan_cards ya permite SELECT público
-- de las filas de planes; no se modifica ninguna política ni dato.
