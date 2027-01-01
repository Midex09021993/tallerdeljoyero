-- AURUM LAB · Credenciales Meta por joyería mediante Supabase Vault
-- EJECUCIÓN MANUAL por el propietario. No ejecutar desde ChatGPT/Lovable.
--
-- Requisitos previos:
--   1. Habilitar Supabase Vault (extensión supabase_vault) en el proyecto.
--   2. Confirmar que existen vault.secrets, vault.decrypted_secrets
--      y vault.create_secret(text, text, text).
--   3. Haber aplicado previamente 20261231_aurum_whatsapp_multi_joyeria.sql.
--
-- Diseño:
--   - Cada phone_number_id activo tiene una credencial Meta independiente.
--   - El access token se guarda como secreto en Vault; nunca en una tabla propia.
--   - La tabla solo conserva el UUID del secreto y metadatos no secretos.
--   - Solo service_role puede leer la RPC; anon/authenticated no tienen acceso.
--   - La RPC devuelve el token descifrado únicamente al backend.
--
-- IMPORTANTE: no insertar tokens en SQL versionado ni en el repositorio.
-- Crear/actualizar cada secreto con vault.create_secret desde el SQL Editor,
-- usando un parámetro/valor pegado directamente allí y sin guardar el query
-- en historial compartido. El token no debe aparecer en capturas ni logs.

begin;

do $$
begin
  if to_regclass('vault.secrets') is null
     or to_regclass('vault.decrypted_secrets') is null
     or to_regprocedure('vault.create_secret(text,text,text)') is null then
    raise exception 'Supabase Vault no está habilitado o su API no coincide. Habilita supabase_vault y verifica vault.create_secret(text,text,text) antes de continuar.';
  end if;

  if to_regclass('public.aurum_whatsapp_numeros') is null then
    raise exception 'Falta public.aurum_whatsapp_numeros. Aplica primero la fase 1 de WhatsApp multi-joyería.';
  end if;
end;
$$;

create table if not exists public.aurum_whatsapp_credenciales (
  id uuid primary key default gen_random_uuid(),
  participante_id uuid not null
    references public.ecosistema_participantes(id) on delete cascade,
  phone_number_id text not null,
  waba_id text not null,
  vault_secret_id uuid not null unique
    references vault.secrets(id) on delete restrict,
  token_expires_at timestamptz,
  scopes text[] not null default '{}'::text[],
  estado text not null default 'pendiente'
    check (estado in ('pendiente', 'activa', 'revocada', 'expirada', 'error')),
  coexistence_status text not null default 'no_verificado'
    check (coexistence_status in ('no_verificado', 'elegible', 'no_elegible', 'activo')),
  connected_at timestamptz,
  last_validated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint aurum_whatsapp_cred_phone_id_chk
    check (char_length(btrim(phone_number_id)) between 1 and 128),
  constraint aurum_whatsapp_cred_waba_id_chk
    check (waba_id ~ '^[0-9]{5,32}$'),
  constraint aurum_whatsapp_cred_participante_phone_uq
    unique (participante_id, phone_number_id),
  constraint aurum_whatsapp_cred_phone_uq
    unique (phone_number_id),
  constraint aurum_whatsapp_cred_number_fk
    foreign key (phone_number_id)
    references public.aurum_whatsapp_numeros(phone_number_id)
    on delete cascade
);

comment on table public.aurum_whatsapp_credenciales is
  'Metadatos de conexión Meta por joyería. El access token reside exclusivamente en Supabase Vault.';
comment on column public.aurum_whatsapp_credenciales.vault_secret_id is
  'Referencia al secreto cifrado en vault.secrets; nunca guardar el token en esta tabla.';
comment on column public.aurum_whatsapp_credenciales.coexistence_status is
  'Estado de elegibilidad/activación de WhatsApp Coexistence confirmado por Meta; no inferirlo.';

create index if not exists aurum_whatsapp_credenciales_participante_idx
  on public.aurum_whatsapp_credenciales(participante_id);

alter table public.aurum_whatsapp_credenciales enable row level security;
revoke all on table public.aurum_whatsapp_credenciales from public, anon, authenticated;
grant select, insert, update, delete on table public.aurum_whatsapp_credenciales to service_role;

-- RPC estrictamente backend: resuelve el token a partir del phone_number_id
-- recibido del evento Meta, verificando asociación y estado activo.
create or replace function public.aurum_whatsapp_obtener_credencial(
  p_phone_number_id text
)
returns table (
  participante_id uuid,
  phone_number_id text,
  waba_id text,
  access_token text,
  token_expires_at timestamptz
)
language sql
security definer
set search_path = ''
stable
as $function$
  select
    c.participante_id,
    c.phone_number_id,
    c.waba_id,
    s.decrypted_secret,
    c.token_expires_at
  from public.aurum_whatsapp_credenciales c
  join public.aurum_whatsapp_numeros n
    on n.phone_number_id = c.phone_number_id
   and n.participante_id = c.participante_id
   and n.activo = true
  join vault.decrypted_secrets s
    on s.id = c.vault_secret_id
  where c.phone_number_id = p_phone_number_id
    and c.estado = 'activa'
    and (c.token_expires_at is null or c.token_expires_at > now() + interval '5 minutes')
  limit 1;
$function$;

revoke all on function public.aurum_whatsapp_obtener_credencial(text)
  from public, anon, authenticated;
grant execute on function public.aurum_whatsapp_obtener_credencial(text)
  to service_role;

notify pgrst, 'reload schema';
commit;

-- ---------------------------------------------------------------------------
-- ALTA MANUAL DE CREDENCIAL (solo tras Embedded Signup y consentimiento):
--
-- 1) Crear el secreto en Vault. Pega el token real directamente en el editor
--    y NO guardes ni compartas este query:
--
-- select vault.create_secret(
--   '<ACCESS_TOKEN_REAL>',
--   'aurum-whatsapp-<PHONE_NUMBER_ID>',
--   'Token Meta de la joyería <PARTICIPANTE_ID>'
-- );
--
-- 2) Copiar el UUID devuelto por Vault y asociarlo:
--
-- insert into public.aurum_whatsapp_credenciales (
--   participante_id, phone_number_id, waba_id, vault_secret_id,
--   token_expires_at, scopes, estado, coexistence_status
-- )
-- values (
--   '<PARTICIPANTE_UUID>',
--   '<PHONE_NUMBER_ID>',
--   '<WABA_ID>',
--   '<VAULT_SECRET_UUID>',
--   '<FECHA_EXPIRACION_UTC>',
--   array['whatsapp_business_management','whatsapp_business_messaging'],
--   'pendiente',
--   'no_verificado'
-- );
--
-- 3) Tras validar scopes, número y elegibilidad con Meta, activar explícitamente:
--
-- update public.aurum_whatsapp_credenciales
-- set estado = 'activa', last_validated_at = now(), updated_at = now()
-- where phone_number_id = '<PHONE_NUMBER_ID>'
--   and participante_id = '<PARTICIPANTE_UUID>';
--
-- 4) Rotación: crear nuevo secreto Vault, actualizar vault_secret_id y
--    token_expires_at; después eliminar el secreto anterior de vault.secrets.
--
-- No habilitar envío automático hasta implementar consentimiento, ventana
-- de atención de 24 horas, plantillas, opt-in y manejo de estados de Meta.
