-- Franja promocional dinámica por catálogo.
-- El propietario debe ejecutar esta migración manualmente en Supabase.
begin;

alter table public.catalogo_configuracion
  add column if not exists campana_barra jsonb not null
  default '{"activa":false,"mensaje":"✨ COMPRA SEGURA · ATENCIÓN PERSONALIZADA","inicio":null,"fin":null,"colorInicio":"#087d66","colorFin":"#064e49","enlace":"","animacion":true}'::jsonb;

create or replace function public.obtener_campana_barra_publica(_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select c.campana_barra
  from public.catalogo_configuracion c
  where lower(btrim(c.slug)) = lower(btrim(_slug))
    and c.visible = true
  limit 1;
$$;

revoke all on function public.obtener_campana_barra_publica(text) from public;
grant execute on function public.obtener_campana_barra_publica(text) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
