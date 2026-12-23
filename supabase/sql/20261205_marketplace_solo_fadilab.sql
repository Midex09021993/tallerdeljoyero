-- Restringe la gestión de publicaciones digitales al taller FADILAB.
-- Ejecutar manualmente en el SQL Editor de Lovable Cloud.
-- No aplicar desde la aplicación ni desde este repositorio.
--
-- La interfaz también comprueba el taller activo, pero estas políticas
-- impiden que otro taller inserte, consulte, actualice o elimine publicaciones
-- llamando directamente a Supabase.

begin;

drop policy if exists "archivos digitales leer propios" on public.archivos_digitales_marketplace;
create policy "archivos digitales leer propios"
on public.archivos_digitales_marketplace for select to authenticated
using (
  vendedor_usuario_id = (select auth.uid())
  and exists (
    select 1
    from public.participante_cuentas pc
    join public.ecosistema_participantes ep on ep.id = pc.participante_id
    where pc.user_id = (select auth.uid())
      and pc.participante_id = archivos_digitales_marketplace.participante_id
      and pc.estado = 'activo'
      and ep.estado = 'activo'
      and lower(trim(ep.nombre)) = 'fadilab'
  )
);

drop policy if exists "archivos digitales crear propios" on public.archivos_digitales_marketplace;
create policy "archivos digitales crear propios"
on public.archivos_digitales_marketplace for insert to authenticated
with check (
  vendedor_usuario_id = (select auth.uid())
  and exists (
    select 1
    from public.participante_cuentas pc
    join public.ecosistema_participantes ep on ep.id = pc.participante_id
    where pc.user_id = (select auth.uid())
      and pc.participante_id = archivos_digitales_marketplace.participante_id
      and pc.estado = 'activo'
      and ep.estado = 'activo'
      and lower(trim(ep.nombre)) = 'fadilab'
  )
);

drop policy if exists "archivos digitales actualizar propios" on public.archivos_digitales_marketplace;
create policy "archivos digitales actualizar propios"
on public.archivos_digitales_marketplace for update to authenticated
using (
  vendedor_usuario_id = (select auth.uid())
  and exists (
    select 1
    from public.participante_cuentas pc
    join public.ecosistema_participantes ep on ep.id = pc.participante_id
    where pc.user_id = (select auth.uid())
      and pc.participante_id = archivos_digitales_marketplace.participante_id
      and pc.estado = 'activo'
      and ep.estado = 'activo'
      and lower(trim(ep.nombre)) = 'fadilab'
  )
)
with check (
  vendedor_usuario_id = (select auth.uid())
  and exists (
    select 1
    from public.participante_cuentas pc
    join public.ecosistema_participantes ep on ep.id = pc.participante_id
    where pc.user_id = (select auth.uid())
      and pc.participante_id = archivos_digitales_marketplace.participante_id
      and pc.estado = 'activo'
      and ep.estado = 'activo'
      and lower(trim(ep.nombre)) = 'fadilab'
  )
);

drop policy if exists "archivos digitales eliminar propios" on public.archivos_digitales_marketplace;
create policy "archivos digitales eliminar propios"
on public.archivos_digitales_marketplace for delete to authenticated
using (
  vendedor_usuario_id = (select auth.uid())
  and estado = 'borrador'
  and exists (
    select 1
    from public.participante_cuentas pc
    join public.ecosistema_participantes ep on ep.id = pc.participante_id
    where pc.user_id = (select auth.uid())
      and pc.participante_id = archivos_digitales_marketplace.participante_id
      and pc.estado = 'activo'
      and ep.estado = 'activo'
      and lower(trim(ep.nombre)) = 'fadilab'
  )
);

notify pgrst, 'reload schema';
commit;

-- Verificación: la política autoriza únicamente al participante activo FADILAB.
select id, nombre, estado
from public.ecosistema_participantes
where lower(trim(nombre)) = 'fadilab';
