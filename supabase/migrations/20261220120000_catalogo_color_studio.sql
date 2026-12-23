-- AURUM Color Studio: colores independientes para títulos, categorías y colecciones.
-- Ejecutar manualmente en Supabase por el propietario del proyecto.
-- Conserva color_titulos existente y agrega dos colores con valores iniciales profesionales.

ALTER TABLE public.catalogo_configuracion
  ADD COLUMN IF NOT EXISTS color_categorias text NOT NULL DEFAULT '#98713D',
  ADD COLUMN IF NOT EXISTS color_colecciones text NOT NULL DEFAULT '#76536E';

ALTER TABLE public.catalogo_configuracion
  DROP CONSTRAINT IF EXISTS catalogo_configuracion_color_categorias_hex_check,
  DROP CONSTRAINT IF EXISTS catalogo_configuracion_color_colecciones_hex_check;

ALTER TABLE public.catalogo_configuracion
  ADD CONSTRAINT catalogo_configuracion_color_categorias_hex_check
    CHECK (color_categorias ~ '^#[0-9A-Fa-f]{6}$'),
  ADD CONSTRAINT catalogo_configuracion_color_colecciones_hex_check
    CHECK (color_colecciones ~ '^#[0-9A-Fa-f]{6}$');

CREATE OR REPLACE FUNCTION public.obtener_paleta_catalogo_publico(_slug text)
RETURNS TABLE (
  color_titulos text,
  color_categorias text,
  color_colecciones text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    COALESCE(c.color_titulos, '#183B35'),
    COALESCE(c.color_categorias, '#98713D'),
    COALESCE(c.color_colecciones, '#76536E')
  FROM public.catalogo_configuracion AS c
  WHERE lower(c.slug) = lower(trim(_slug))
    AND c.visible = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.obtener_paleta_catalogo_publico(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.obtener_paleta_catalogo_publico(text) TO anon, authenticated;
