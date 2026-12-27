-- AURUM CATÁLOGO: base de selección de plantillas.
-- Ejecutar manualmente en Supabase por el propietario. No cambia la plantilla de los catálogos existentes.
ALTER TABLE public.catalogo_configuracion
  ADD COLUMN IF NOT EXISTS plantilla_id text NOT NULL DEFAULT 'elegance';

ALTER TABLE public.catalogo_configuracion
  DROP CONSTRAINT IF EXISTS catalogo_configuracion_plantilla_id_check;

ALTER TABLE public.catalogo_configuracion
  ADD CONSTRAINT catalogo_configuracion_plantilla_id_check
  CHECK (plantilla_id IN ('elegance', 'prestige', 'minimal', 'artisan', 'signature'));

DROP FUNCTION IF EXISTS public.obtener_identidad_visual_catalogo_publico(text);

CREATE FUNCTION public.obtener_identidad_visual_catalogo_publico(_slug text)
RETURNS TABLE (
  color_fondo text,
  color_titulos text,
  color_acento text,
  plantilla_id text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    COALESCE(c.color_fondo, '#F3F5F7'),
    COALESCE(c.color_titulos, '#19364D'),
    COALESCE(c.color_categorias, '#668A9C'),
    COALESCE(c.plantilla_id, 'elegance')
  FROM public.catalogo_configuracion AS c
  WHERE lower(c.slug) = lower(trim(_slug))
    AND c.visible = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.obtener_identidad_visual_catalogo_publico(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.obtener_identidad_visual_catalogo_publico(text) TO anon, authenticated;
