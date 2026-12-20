-- Sincroniza categorías principales y subcategorías entre todos los catálogos.
-- Al eliminar una categoría, conserva las joyas y retira únicamente su clasificación.
-- Ejecutar manualmente en Supabase después de revisar este archivo.

begin;

create or replace function public.catalogo_replicar_categoria_principal_global()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_participante record;
begin
  if pg_trigger_depth() > 1 then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    update public.catalogo_productos
       set categoria = 'Sin categoría'
     where categoria = old.nombre
        or left(categoria, length(old.nombre) + 3) = old.nombre || ' / ';

    delete from public.catalogo_categorias replica
     where replica.parent_id is null
       and replica.slug = old.slug
       and replica.participante_id <> old.participante_id;

    return old;
  end if;

  if tg_op = 'UPDATE' then
    if old.nombre is distinct from new.nombre then
      update public.catalogo_productos
         set categoria = new.nombre || substring(categoria from length(old.nombre) + 1)
       where categoria = old.nombre
          or left(categoria, length(old.nombre) + 3) = old.nombre || ' / ';
    end if;

    for v_participante in
      select distinct c.participante_id
        from public.catalogo_configuracion c
       where c.participante_id <> new.participante_id
    loop
      update public.catalogo_categorias replica
         set nombre = new.nombre,
             slug = new.slug,
             orden = new.orden,
             activo = new.activo,
             updated_at = now()
       where replica.participante_id = v_participante.participante_id
         and replica.parent_id is null
         and replica.slug = old.slug;
    end loop;

    return new;
  end if;

  for v_participante in
    select distinct c.participante_id
      from public.catalogo_configuracion c
     where c.participante_id <> new.participante_id
  loop
    insert into public.catalogo_categorias
      (participante_id, nombre, slug, orden, activo, parent_id)
    values
      (v_participante.participante_id, new.nombre, new.slug, new.orden, new.activo, null)
    on conflict (participante_id, slug) do update
      set nombre = excluded.nombre,
          orden = excluded.orden,
          activo = excluded.activo,
          parent_id = null,
          updated_at = now();
  end loop;

  return new;
end;
$$;

drop trigger if exists catalogo_categorias_principal_global_insert_trg
  on public.catalogo_categorias;
drop trigger if exists catalogo_categorias_principal_global_update_trg
  on public.catalogo_categorias;
drop trigger if exists catalogo_categorias_principal_global_delete_trg
  on public.catalogo_categorias;

create trigger catalogo_categorias_principal_global_insert_trg
after insert on public.catalogo_categorias
for each row when (new.parent_id is null)
execute function public.catalogo_replicar_categoria_principal_global();

create trigger catalogo_categorias_principal_global_update_trg
after update of nombre, slug, orden, activo on public.catalogo_categorias
for each row when (new.parent_id is null)
execute function public.catalogo_replicar_categoria_principal_global();

create trigger catalogo_categorias_principal_global_delete_trg
after delete on public.catalogo_categorias
for each row when (old.parent_id is null)
execute function public.catalogo_replicar_categoria_principal_global();


create or replace function public.catalogo_replicar_subcategoria_global()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slug_padre text;
  v_nombre_padre text;
  v_nombre_padre_anterior text;
  v_slug_padre_anterior text;
  v_raiz record;
begin
  if pg_trigger_depth() > 1 then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    select c.slug, c.nombre
      into v_slug_padre, v_nombre_padre
      from public.catalogo_categorias c
     where c.id = old.parent_id
       and c.participante_id = old.participante_id
       and c.parent_id is null;

    if v_slug_padre is not null then
      update public.catalogo_productos producto
         set categoria = raiz.nombre
        from public.catalogo_categorias raiz
       where raiz.parent_id is null
         and raiz.slug = v_slug_padre
         and producto.participante_id = raiz.participante_id
         and producto.categoria = raiz.nombre || ' / ' || old.nombre;

      delete from public.catalogo_categorias replica
       using public.catalogo_categorias raiz
       where replica.parent_id = raiz.id
         and raiz.parent_id is null
         and raiz.slug = v_slug_padre
         and replica.slug = old.slug
         and replica.participante_id <> old.participante_id;
    end if;
    return old;
  end if;

  select c.slug, c.nombre
    into v_slug_padre, v_nombre_padre
    from public.catalogo_categorias c
   where c.id = new.parent_id
     and c.participante_id = new.participante_id
     and c.parent_id is null;

  if v_slug_padre is null then return new; end if;

  if tg_op = 'UPDATE' and (old.nombre is distinct from new.nombre or old.parent_id is distinct from new.parent_id) then
    select c.slug, c.nombre
      into v_slug_padre_anterior, v_nombre_padre_anterior
      from public.catalogo_categorias c
     where c.id = old.parent_id
       and c.participante_id = old.participante_id
       and c.parent_id is null;

    if v_nombre_padre_anterior is not null then
      update public.catalogo_productos producto
         set categoria = v_nombre_padre || ' / ' || new.nombre
       where producto.categoria = v_nombre_padre_anterior || ' / ' || old.nombre;
    end if;
  end if;

  for v_raiz in
    select c.id, c.participante_id, c.slug
      from public.catalogo_categorias c
     where c.parent_id is null
       and c.slug = v_slug_padre
       and c.participante_id <> new.participante_id
  loop
    insert into public.catalogo_categorias
      (participante_id, nombre, slug, parent_id, orden, activo)
    values
      (
        v_raiz.participante_id,
        new.nombre,
        left(v_raiz.slug || '-' || public.catalogo_normalizar_slug(new.nombre), 80),
        v_raiz.id,
        new.orden,
        new.activo
      )
    on conflict (participante_id, slug) do update
      set nombre = excluded.nombre,
          parent_id = excluded.parent_id,
          orden = excluded.orden,
          activo = excluded.activo,
          updated_at = now();
  end loop;

  return new;
end;
$$;

-- Elimina la política anterior de borrado condicionado: las fichas se conservan.
-- La función de sincronización de subcategorías ahora las reclasifica al padre.

notify pgrst, 'reload schema';
commit;
