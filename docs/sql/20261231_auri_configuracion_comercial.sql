-- AURI comercial: configuración independiente por joyería.
-- Ejecutar manualmente en el SQL Editor de Supabase.
-- No habilita ni publica el asistente por sí solo.

ALTER TABLE public.catalogo_configuracion
  ADD COLUMN IF NOT EXISTS auri_comercial_activo boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS auri_bienvenida text;

COMMENT ON COLUMN public.catalogo_configuracion.auri_comercial_activo IS
  'Indica si la joyería habilitó su asistente comercial AURI. Desactivado por defecto.';

COMMENT ON COLUMN public.catalogo_configuracion.auri_bienvenida IS
  'Mensaje de bienvenida personalizado para el asistente comercial AURI de esta joyería.';
