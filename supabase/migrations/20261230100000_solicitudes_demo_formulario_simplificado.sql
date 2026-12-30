-- Formulario público simplificado: nombre, WhatsApp e interés.
-- Ejecutar manualmente en Supabase/Lovable Cloud antes de publicar el frontend.

begin;

drop function if exists public.agenda_solicitar_demo_sin_reserva_publica(text, text, text, text, text);

create function public.agenda_solicitar_demo_sin_reserva_publica(
  _nombre text,
  _telefono text,
  _interes text
)
returns table (solicitud_id uuid)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_solicitud_id uuid;
begin
  if _nombre is null or char_length(btrim(_nombre)) not between 2 and 120
    or _telefono is null or char_length(btrim(_telefono)) not between 7 and 30
    or _interes is null or char_length(btrim(_interes)) not between 3 and 120 then
    raise exception using errcode = '22023', message = 'Revisa los datos del formulario de demostración.';
  end if;

  insert into public.solicitudes_demo (
    empresa, nombre, telefono, email, interes, horario_preferido, origen, estado
  ) values (
    'No especificado', btrim(_nombre), btrim(_telefono), 'No proporcionado',
    btrim(_interes), null, 'landing_home', 'pendiente'
  ) returning id into v_solicitud_id;

  return query select v_solicitud_id;
end;
$$;

revoke all on function public.agenda_solicitar_demo_sin_reserva_publica(text, text, text) from public;
grant execute on function public.agenda_solicitar_demo_sin_reserva_publica(text, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
