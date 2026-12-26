-- AURUM CATÁLOGO: dominio propio para Joyeria Lily.
-- Ejecutar manualmente en Supabase SQL Editor DESPUÉS de confirmar que ambos
-- dominios resuelven al proyecto de producción y que la propiedad está validada.
-- No modifica dominios de AURUM LAB ni ejecuta cambios en el proveedor DNS.

begin;

alter table public.catalogo_integraciones_dominios
  add column if not exists modo_uso text not null default 'embed'
    check (modo_uso in ('embed', 'dominio_propio')),
  add column if not exists host_canonico text;

comment on column public.catalogo_integraciones_dominios.modo_uso is
  'embed permite integración en web externa; dominio_propio sirve el catálogo desde el host verificado.';
comment on column public.catalogo_integraciones_dominios.host_canonico is
  'Host HTTPS canónico compartido por los dominios vinculados al mismo catálogo.';

do $$
declare
  v_participante_id uuid;
  v_token_www text := 'aurum-domain-joyerialily3d-www-20261226';
  v_token_apex text := 'aurum-domain-joyerialily3d-apex-20261226';
begin
  select participante_id
    into v_participante_id
  from public.catalogo_configuracion
  where slug = 'joyeria-lily'
    and visible = true;

  if v_participante_id is null then
    raise exception 'No existe un catálogo visible con slug joyeria-lily.';
  end if;

  -- El estado verificado se asigna aquí porque el propietario debe ejecutar
  -- este SQL sólo después de comprobar ambos dominios en el proveedor DNS.
  insert into public.catalogo_integraciones_dominios (
    participante_id, dominio, estado, metodo_verificacion, token_verificacion,
    verificado_at, modo_uso, host_canonico
  ) values
    (
      v_participante_id, 'www.joyerialily3d.com', 'verificado',
      'dns_txt_manual', v_token_www, now(), 'dominio_propio', 'www.joyerialily3d.com'
    ),
    (
      v_participante_id, 'joyerialily3d.com', 'verificado',
      'dns_txt_manual', v_token_apex, now(), 'dominio_propio', 'www.joyerialily3d.com'
    )
  on conflict (participante_id, dominio) do update
    set estado = 'verificado',
        verificado_at = coalesce(public.catalogo_integraciones_dominios.verificado_at, now()),
        revocado_at = null,
        modo_uso = 'dominio_propio',
        host_canonico = 'www.joyerialily3d.com',
        updated_at = now();
end $$;

notify pgrst, 'reload schema';
commit;

-- Verificación posterior:
select d.dominio, d.estado, d.modo_uso, d.host_canonico, c.slug
from public.catalogo_integraciones_dominios d
join public.catalogo_configuracion c on c.participante_id = d.participante_id
where c.slug = 'joyeria-lily'
  and d.dominio in ('joyerialily3d.com', 'www.joyerialily3d.com')
order by d.dominio;
