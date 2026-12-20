-- Color global para títulos y nombres del showroom público.
-- Ejecutar manualmente en Supabase por el propietario del proyecto.

ALTER TABLE public.catalogo_configuracion
  ADD COLUMN IF NOT EXISTS color_titulos text NOT NULL DEFAULT '#174633';

ALTER TABLE public.catalogo_configuracion
  DROP CONSTRAINT IF EXISTS catalogo_configuracion_color_titulos_hex_check;

ALTER TABLE public.catalogo_configuracion
  ADD CONSTRAINT catalogo_configuracion_color_titulos_hex_check
  CHECK (color_titulos ~ '^#[0-9A-Fa-f]{6}$');

CREATE OR REPLACE FUNCTION public.obtener_color_titulos_catalogo_publico(_slug text)
RETURNS TABLE (color_titulos text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(c.color_titulos, '#174633') AS color_titulos
  FROM public.catalogo_configuracion AS c
  WHERE lower(c.slug) = lower(trim(_slug))
    AND c.visible = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.obtener_color_titulos_catalogo_publico(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.obtener_color_titulos_catalogo_publico(text) TO anon, authenticated;
