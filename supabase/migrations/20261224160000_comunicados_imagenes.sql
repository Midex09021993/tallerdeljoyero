-- Imagen opcional para comunicados globales.
-- La subida se realiza desde el navegador, optimizada a WebP/JPEG.
-- Solo el dueño general puede publicar archivos en la carpeta global/comunicados.

begin;

alter table public.aurum_comunicados
  add column if not exists imagen_url text null;

drop policy if exists "AURUM owners can upload global announcement images" on storage.objects;
create policy "AURUM owners can upload global announcement images"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'catalogo-joyas'
  and split_part(name, '/', 1) = 'global'
  and split_part(name, '/', 2) = 'comunicados'
  and exists (
    select 1
    from public.user_roles ur
    where ur.user_id = (select auth.uid())
      and ur.role::text = 'dueno'
  )
);

drop policy if exists "Public can read global announcement images" on storage.objects;
create policy "Public can read global announcement images"
on storage.objects
for select
to public
using (
  bucket_id = 'catalogo-joyas'
  and split_part(name, '/', 1) = 'global'
  and split_part(name, '/', 2) = 'comunicados'
);

commit;

notify pgrst, 'reload schema';
