begin;

alter table public.catalogo_configuracion
  add column if not exists mapa_google_url text;

alter table public.catalogo_configuracion
  drop constraint if exists catalogo_configuracion_mapa_google_url_check;

alter table public.catalogo_configuracion
  add constraint catalogo_configuracion_mapa_google_url_check
  check (
    mapa_google_url is null
    or (
      char_length(mapa_google_url) <= 2000
      and mapa_google_url ~ '^https://www[.]google[.]com/maps/embed[?]'
    )
  );

create or replace function public.obtener_mapa_catalogo_publico(_slug text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select c.mapa_google_url
  from public.catalogo_configuracion c
  where lower(btrim(c.slug)) = lower(btrim(_slug))
    and c.visible = true
    and c.mapa_google_url ~ '^https://www[.]google[.]com/maps/embed[?]'
  limit 1;
$$;

revoke all on function public.obtener_mapa_catalogo_publico(text) from public;
grant execute on function public.obtener_mapa_catalogo_publico(text) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
