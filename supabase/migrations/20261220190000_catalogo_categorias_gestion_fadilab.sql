-- Gobierno del catálogo maestro de categorías.
-- FADILAB administra la estructura global; cada joyería solo personaliza su portada.
-- Ejecutar manualmente en Supabase SQL Editor después de revisar.
-- No se ejecuta desde la aplicación ni desde este repositorio.

begin;

drop policy if exists catalogo_categorias_write on public.catalogo_categorias;
drop policy if exists catalogo_categorias_insert_fadilab on public.catalogo_categorias;
drop policy if exists catalogo_categorias_update_participante on public.catalogo_categorias;
drop policy if exists catalogo_categorias_delete_fadilab on public.catalogo_categorias;

create policy catalogo_categorias_insert_fadilab
on public.catalogo_categorias
for insert
to authenticated
with check (
  public.es_admin(auth.uid())
  and public.tiene_participante(auth.uid(), participante_id)
  and exists (
    select 1
    from public.ecosistema_participantes ep
    where ep.id = catalogo_categorias.participante_id
      and ep.estado = 'activo'
      and lower(trim(ep.nombre)) = 'fadilab'
  )
);

create policy catalogo_categorias_update_participante
on public.catalogo_categorias
for update
to authenticated
using (
  public.es_admin(auth.uid())
  and public.tiene_participante(auth.uid(), participante_id)
)
with check (
  public.es_admin(auth.uid())
  and public.tiene_participante(auth.uid(), participante_id)
);

create policy catalogo_categorias_delete_fadilab
on public.catalogo_categorias
for delete
to authenticated
using (
  public.es_admin(auth.uid())
  and public.tiene_participante(auth.uid(), participante_id)
  and exists (
    select 1
    from public.ecosistema_participantes ep
    where ep.id = catalogo_categorias.participante_id
      and ep.estado = 'activo'
      and lower(trim(ep.nombre)) = 'fadilab'
  )
);

create or replace function public.catalogo_proteger_estructura_categoria()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_es_fadilab_admin boolean;
begin
  -- Las réplicas ejecutadas por los triggers SECURITY DEFINER existentes
  -- son cambios internos del catálogo maestro y deben poder propagarse.
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  select exists (
    select 1
    from public.ecosistema_participantes ep
    where ep.id = old.participante_id
      and ep.estado = 'activo'
      and lower(trim(ep.nombre)) = 'fadilab'
  )
  and public.es_admin(auth.uid())
  and public.tiene_participante(auth.uid(), old.participante_id)
  into v_es_fadilab_admin;

  if v_es_fadilab_admin then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.participante_id is distinct from old.participante_id
     or new.nombre is distinct from old.nombre
     or new.slug is distinct from old.slug
     or new.orden is distinct from old.orden
     or new.activo is distinct from old.activo
     or new.parent_id is distinct from old.parent_id
     or new.created_at is distinct from old.created_at then
    raise exception using
      errcode = '42501',
      message = 'Solo FADILAB puede crear o modificar la estructura del catálogo maestro. Las joyerías solo pueden cambiar la foto de portada.';
  end if;

  return new;
end;
$$;

drop trigger if exists catalogo_proteger_estructura_categoria_trg
  on public.catalogo_categorias;

create trigger catalogo_proteger_estructura_categoria_trg
before update on public.catalogo_categorias
for each row
execute function public.catalogo_proteger_estructura_categoria();

notify pgrst, 'reload schema';
commit;

-- Verificación de participantes: FADILAB debe existir y estar activo.
select id, nombre, estado
from public.ecosistema_participantes
where lower(trim(nombre)) = 'fadilab';
