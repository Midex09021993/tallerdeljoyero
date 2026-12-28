-- AURUM Color Studio: exponer la paleta completa a todas las vistas públicas.
-- Ejecutar manualmente en Supabase por el propietario del proyecto.
-- La función anterior tiene una firma de retorno incompatible; se elimina y recrea
-- dentro de una transacción. No se utiliza CASCADE para proteger dependencias.
BEGIN;

DROP FUNCTION IF EXISTS public.obtener_identidad_visual_catalogo_publico(text);

CREATE FUNCTION public.obtener_identidad_visual_catalogo_publico(_slug text)
RETURNS TABLE (
  color_fondo text,
  color_titulos text,
  color_acento text,
  color_fondo_productos text,
  plantilla_id text,
  color_categorias text,
  color_colecciones text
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
    COALESCE(c.color_fondo_productos, '#FFFFFF'),
    COALESCE(c.plantilla_id, 'elegance'),
    COALESCE(c.color_categorias, '#668A9C'),
    COALESCE(c.color_colecciones, c.color_categorias, '#98713D')
  FROM public.catalogo_configuracion AS c
  WHERE lower(c.slug) = lower(trim(_slug))
    AND c.visible = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.obtener_identidad_visual_catalogo_publico(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.obtener_identidad_visual_catalogo_publico(text) TO anon, authenticated;

COMMIT;
