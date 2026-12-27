-- Fondo independiente para fotografías de productos en AURUM CATÁLOGO.
-- Ejecutar manualmente en Supabase por el propietario. No modifica imágenes originales.
ALTER TABLE public.catalogo_configuracion
  ADD COLUMN IF NOT EXISTS color_fondo_productos text NOT NULL DEFAULT '#FFFFFF';
ALTER TABLE public.catalogo_configuracion
  DROP CONSTRAINT IF EXISTS catalogo_configuracion_color_fondo_productos_hex_check;
ALTER TABLE public.catalogo_configuracion
  ADD CONSTRAINT catalogo_configuracion_color_fondo_productos_hex_check
  CHECK (color_fondo_productos ~ '^#[0-9A-Fa-f]{6}$');

CREATE OR REPLACE FUNCTION public.obtener_identidad_visual_catalogo_publico(_slug text)
RETURNS TABLE (color_fondo text, color_titulos text, color_acento text, color_fondo_productos text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(c.color_fondo, '#F3F5F7'),
         COALESCE(c.color_titulos, '#19364D'),
         COALESCE(c.color_categorias, '#668A9C'),
         COALESCE(c.color_fondo_productos, '#FFFFFF')
  FROM public.catalogo_configuracion AS c
  WHERE lower(c.slug) = lower(trim(_slug)) AND c.visible = true
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.obtener_identidad_visual_catalogo_publico(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.obtener_identidad_visual_catalogo_publico(text) TO anon, authenticated;
