-- Configura de forma independiente la atención presencial y virtual del catálogo.
-- Ejecutar manualmente en Supabase por el propietario.
begin;
alter table public.catalogo_configuracion
  add column if not exists permite_cita_presencial boolean not null default true,
  add column if not exists permite_cita_virtual boolean not null default true;
create or replace function public.obtener_modalidades_atencion_catalogo_publico(_slug text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('presencial', c.permite_cita_presencial, 'virtual', c.permite_cita_virtual)
  from public.catalogo_configuracion c
  where lower(btrim(c.slug)) = lower(btrim(_slug)) and c.visible = true limit 1;
$$;
revoke all on function public.obtener_modalidades_atencion_catalogo_publico(text) from public;
grant execute on function public.obtener_modalidades_atencion_catalogo_publico(text) to anon, authenticated;
notify pgrst, 'reload schema';
commit;
