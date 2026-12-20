-- Publicar únicamente los enlaces sociales configurados para catálogos visibles.
-- Conserva instagram_url como respaldo para catálogos antiguos.

begin;

alter table public.catalogo_configuracion
  add column if not exists redes_sociales jsonb not null
  default '{"instagram":null,"tiktok":null,"youtube":null,"facebook":null,"pinterest":null}'::jsonb;

create or replace function public.obtener_redes_sociales_catalogo_publico(_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'instagram', coalesce(
      nullif(btrim(c.redes_sociales ->> 'instagram'), ''),
      nullif(btrim(c.instagram_url), '')
    ),
    'tiktok', nullif(btrim(c.redes_sociales ->> 'tiktok'), ''),
    'youtube', nullif(btrim(c.redes_sociales ->> 'youtube'), ''),
    'facebook', nullif(btrim(c.redes_sociales ->> 'facebook'), ''),
    'pinterest', nullif(btrim(c.redes_sociales ->> 'pinterest'), '')
  )
  from public.catalogo_configuracion c
  where lower(btrim(c.slug)) = lower(btrim(_slug))
    and c.visible = true
  limit 1;
$$;

revoke all on function public.obtener_redes_sociales_catalogo_publico(text) from public;
grant execute on function public.obtener_redes_sociales_catalogo_publico(text) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
