-- AURUM PROGRESO
-- Activacion de eventos automaticos para catalogo y pedidos.
-- EJECUCION MANUAL por el propietario en Supabase SQL Editor.
-- Requiere haber ejecutado previamente aurum_progreso_base.sql.
-- Los eventos solo se generan cuando existe un usuario autenticado en la operacion.
-- No concede XP retroactivo.

begin;

create or replace function public.aurum_progreso_evento_catalogo_producto()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if new.publicado = true
     and (tg_op = 'INSERT' or old.publicado is distinct from new.publicado) then
    perform public.aurum_progreso_registrar_evento(
      'catalogo_primer_producto',
      'producto:' || new.id::text,
      jsonb_build_object('producto_id', new.id)
    );
  end if;

  return new;
end;
$$;

drop trigger if exists aurum_progreso_producto_trg
  on public.catalogo_productos;

create trigger aurum_progreso_producto_trg
after insert or update of publicado
on public.catalogo_productos
for each row
execute function public.aurum_progreso_evento_catalogo_producto();


create or replace function public.aurum_progreso_evento_catalogo_configuracion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if new.visible = true
     and nullif(btrim(new.slug), '') is not null
     and (
       tg_op = 'INSERT'
       or old.visible is distinct from new.visible
       or old.slug is distinct from new.slug
     ) then
    perform public.aurum_progreso_registrar_evento(
      'catalogo_configurado',
      'configuracion:' || new.participante_id::text,
      jsonb_build_object('participante_id', new.participante_id)
    );
  end if;

  return new;
end;
$$;

drop trigger if exists aurum_progreso_configuracion_trg
  on public.catalogo_configuracion;

create trigger aurum_progreso_configuracion_trg
after insert or update of visible, slug
on public.catalogo_configuracion
for each row
execute function public.aurum_progreso_evento_catalogo_configuracion();


create or replace function public.aurum_progreso_evento_pedido_entregado()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if new.entregado_at is null
     or new.estado <> 'Entregado'
     or (
       tg_op = 'UPDATE'
       and old.entregado_at is not distinct from new.entregado_at
       and old.estado = new.estado
     ) then
    return new;
  end if;

  perform public.aurum_progreso_registrar_evento(
    'pedido_primero_completado',
    'pedido:' || new.id::text,
    jsonb_build_object('pedido_id', new.id)
  );

  perform public.aurum_progreso_registrar_evento(
    'pedidos_10_completados',
    'hito:10',
    jsonb_build_object('pedido_id', new.id)
  );

  perform public.aurum_progreso_registrar_evento(
    'pedidos_50_completados',
    'hito:50',
    jsonb_build_object('pedido_id', new.id)
  );

  perform public.aurum_progreso_registrar_evento(
    'pedidos_100_completados',
    'hito:100',
    jsonb_build_object('pedido_id', new.id)
  );

  return new;
end;
$$;

drop trigger if exists aurum_progreso_pedido_entregado_trg
  on public.pedidos;

create trigger aurum_progreso_pedido_entregado_trg
after insert or update of estado, entregado_at
on public.pedidos
for each row
execute function public.aurum_progreso_evento_pedido_entregado();


revoke all on function public.aurum_progreso_evento_catalogo_producto()
  from public, anon, authenticated;
revoke all on function public.aurum_progreso_evento_catalogo_configuracion()
  from public, anon, authenticated;
revoke all on function public.aurum_progreso_evento_pedido_entregado()
  from public, anon, authenticated;

commit;
