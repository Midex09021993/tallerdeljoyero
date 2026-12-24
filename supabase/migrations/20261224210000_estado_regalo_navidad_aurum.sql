-- Permite que el comunicado muestre "Ver mi regalo 3D" después de reclamarlo.
-- La consulta solo devuelve el estado de reclamación del taller activo del usuario.
create or replace function public.estado_regalo_navidad_aurum()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.participante_cuentas pc
    join public.aurum_regalos_reclamaciones r
      on r.destinatario_participante_id = pc.participante_id
     and r.campana = 'navidad-2026'
    join public.mi_nube_compartidas s
      on s.id = r.comparticion_id
     and s.revoked_at is null
    where pc.user_id = auth.uid()
      and pc.estado = 'activo'
  );
$$;

revoke all on function public.estado_regalo_navidad_aurum() from public, anon;
grant execute on function public.estado_regalo_navidad_aurum() to authenticated;
