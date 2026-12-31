-- AURI comercial: configuración independiente por joyería.
-- Ejecutar manualmente en el SQL Editor de Supabase.
-- No habilita ni publica el asistente por sí solo.

ALTER TABLE public.catalogo_configuracion
  ADD COLUMN IF NOT EXISTS auri_comercial_activo boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS auri_bienvenida text,
  ADD COLUMN IF NOT EXISTS auri_respuestas_faq jsonb NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.catalogo_configuracion.auri_comercial_activo IS
  'Indica si la joyería habilitó su asistente comercial AURI. Desactivado por defecto.';

COMMENT ON COLUMN public.catalogo_configuracion.auri_bienvenida IS
  'Mensaje de bienvenida personalizado para el asistente comercial AURI de esta joyería.';

COMMENT ON COLUMN public.catalogo_configuracion.auri_respuestas_faq IS
  'Hasta 20 pares pregunta/respuesta públicos configurados por la joyería para AURI comercial.';

-- Expone únicamente la configuración comercial mínima de un catálogo visible
-- y con AURI activado. No expone datos internos ni acepta participante_id.
-- La firma amplía el retorno respecto de la versión inicial de AURI comercial.
-- Se elimina antes de recrearla para evitar el error PostgreSQL 42P13.
DROP FUNCTION IF EXISTS public.obtener_configuracion_auri_comercial_publica(text);

CREATE FUNCTION public.obtener_configuracion_auri_comercial_publica(_slug text)
RETURNS TABLE (
  nombre_publico text,
  mensaje_bienvenida text,
  whatsapp text,
  respuestas_faq jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    c.nombre_publico,
    COALESCE(
      NULLIF(btrim(left(c.auri_bienvenida, 500)), ''),
      '¡Hola! Soy AURI, la asistente virtual de esta joyería. Puedo ayudarte a conocer nuestras joyas, precios y disponibilidad.'
    ),
    c.whatsapp,
    CASE WHEN jsonb_typeof(c.auri_respuestas_faq) = 'array' THEN c.auri_respuestas_faq ELSE '[]'::jsonb END
  FROM public.catalogo_configuracion c
  WHERE lower(btrim(c.slug)) = lower(btrim(_slug))
    AND c.visible = true
    AND c.auri_comercial_activo = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.obtener_configuracion_auri_comercial_publica(text) FROM public;
GRANT EXECUTE ON FUNCTION public.obtener_configuracion_auri_comercial_publica(text) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
