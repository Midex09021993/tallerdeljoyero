-- AURUM LAB · WhatsApp Cloud API multi-joyería (fase 1: recepción)
-- EJECUCIÓN MANUAL por el propietario en Supabase SQL Editor.
--
-- Alcance:
--   1) Relacionar phone_number_id de Meta con participante_id.
--   2) Guardar mensajes entrantes para procesamiento posterior.
--   3) Evitar duplicados mediante message_id único.
--   4) Retención del contenido: 30 días.
--
-- Seguridad:
--   - No se guardan access tokens ni app secrets en estas tablas.
--   - RLS habilitado y sin políticas para anon/authenticated: acceso solo backend.
--   - La Edge Function deberá usar SUPABASE_SERVICE_ROLE_KEY en servidor,
--     validar HMAC sobre el body original y resolver el tenant exclusivamente
--     por phone_number_id. Nunca confiar en participante_id enviado por Meta.
--   - No habilitar respuestas salientes hasta definir almacenamiento seguro
--     de credenciales por joyería y consentimiento de cada titular.

begin;

create table if not exists public.aurum_whatsapp_numeros (
  id uuid primary key default gen_random_uuid(),
  participante_id uuid not null
    references public.ecosistema_participantes(id) on delete cascade,
  phone_number_id text not null,
  activo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint aurum_whatsapp_numeros_phone_id_chk
    check (char_length(btrim(phone_number_id)) between 1 and 128),
  constraint aurum_whatsapp_numeros_phone_id_uq unique (phone_number_id),
  constraint aurum_whatsapp_numeros_participante_uq unique (participante_id),
  constraint aurum_whatsapp_numeros_phone_participante_uq
    unique (phone_number_id, participante_id)
);

-- Compatibilidad si la tabla ya existía de una ejecución parcial anterior:
-- PostgreSQL exige UNIQUE sobre el conjunto exacto referenciado por la FK compuesta.
do $aurum_fix$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.aurum_whatsapp_numeros'::regclass
      and conname = 'aurum_whatsapp_numeros_phone_participante_uq'
      and contype = 'u'
  ) then
    alter table public.aurum_whatsapp_numeros
      add constraint aurum_whatsapp_numeros_phone_participante_uq
      unique (phone_number_id, participante_id);
  end if;
end;
$aurum_fix$;

comment on table public.aurum_whatsapp_numeros is
  'Asociación de un phone_number_id de WhatsApp Cloud API con una joyería AURUM LAB. Sin credenciales de Meta.';
comment on column public.aurum_whatsapp_numeros.activo is
  'Debe permanecer false hasta que el propietario confirme la asociación y habilite la recepción para esa joyería.';

create index if not exists aurum_whatsapp_numeros_participante_idx
  on public.aurum_whatsapp_numeros(participante_id);

create table if not exists public.aurum_whatsapp_mensajes (
  id uuid primary key default gen_random_uuid(),
  participante_id uuid not null
    references public.ecosistema_participantes(id) on delete cascade,
  phone_number_id text not null,
  message_id text not null,
  remitente text not null,
  timestamp_meta timestamptz,
  tipo text not null default 'unknown',
  contenido_texto text,
  recibido_en timestamptz not null default now(),
  constraint aurum_whatsapp_mensajes_message_id_uq unique (message_id),
  constraint aurum_whatsapp_mensajes_message_id_chk
    check (char_length(btrim(message_id)) between 1 and 256),
  constraint aurum_whatsapp_mensajes_phone_id_chk
    check (char_length(btrim(phone_number_id)) between 1 and 128),
  constraint aurum_whatsapp_mensajes_remitente_chk
    check (remitente ~ '^[0-9]{6,20}$'),
  constraint aurum_whatsapp_mensajes_tipo_chk
    check (char_length(tipo) between 1 and 40),
  constraint aurum_whatsapp_mensajes_texto_chk
    check (contenido_texto is null or char_length(contenido_texto) <= 4096),
  constraint aurum_whatsapp_mensajes_numero_tenant_fk
    foreign key (phone_number_id, participante_id)
    references public.aurum_whatsapp_numeros(phone_number_id, participante_id)
    on delete cascade
);

comment on table public.aurum_whatsapp_mensajes is
  'Mensajes entrantes de WhatsApp. Contenido y teléfono del remitente se eliminan tras 30 días.';
comment on column public.aurum_whatsapp_mensajes.message_id is
  'ID de Meta único para deduplicar reintentos del webhook.';
comment on column public.aurum_whatsapp_mensajes.contenido_texto is
  'Contenido de texto entrante; retención máxima operativa de 30 días. No guardar adjuntos binarios aquí.';

create index if not exists aurum_whatsapp_mensajes_participante_recibido_idx
  on public.aurum_whatsapp_mensajes(participante_id, recibido_en desc);

create index if not exists aurum_whatsapp_mensajes_retencion_idx
  on public.aurum_whatsapp_mensajes(recibido_en);

alter table public.aurum_whatsapp_numeros enable row level security;
alter table public.aurum_whatsapp_mensajes enable row level security;

-- Denegar acceso directo desde navegador. La Edge Function usará service_role
-- exclusivamente en servidor, después de validar la firma de Meta.
revoke all on table public.aurum_whatsapp_numeros from public, anon, authenticated;
revoke all on table public.aurum_whatsapp_mensajes from public, anon, authenticated;
grant select, insert, update, delete on table public.aurum_whatsapp_numeros to service_role;
grant select, insert, update, delete on table public.aurum_whatsapp_mensajes to service_role;

-- Limpieza de datos personales/contenido una vez vencidos los 30 días.
-- Ejecutar diariamente mediante un programador controlado por el propietario.
-- No se crea cron automáticamente porque el proyecto no tiene pg_cron verificado.
create or replace function public.aurum_whatsapp_purgar_mensajes_vencidos()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_eliminados bigint;
begin
  delete from public.aurum_whatsapp_mensajes
  where recibido_en < now() - interval '30 days';

  get diagnostics v_eliminados = row_count;
  return v_eliminados;
end;
$$;

revoke all on function public.aurum_whatsapp_purgar_mensajes_vencidos() from public, anon, authenticated;
grant execute on function public.aurum_whatsapp_purgar_mensajes_vencidos() to service_role;

notify pgrst, 'reload schema';
commit;

-- VERIFICACIÓN POSTERIOR A LA EJECUCIÓN:
-- select tablename, rowsecurity
-- from pg_tables
-- where schemaname = 'public'
--   and tablename in ('aurum_whatsapp_numeros', 'aurum_whatsapp_mensajes');
--
-- CARGA DE UNA ASOCIACIÓN (solo después de validar el dato real de Meta):
-- insert into public.aurum_whatsapp_numeros (participante_id, phone_number_id, activo)
-- values ('UUID_REAL_DEL_PARTICIPANTE', 'PHONE_NUMBER_ID_REAL_DE_META', false);
--
-- La asociación se crea inactiva. Activarla será una acción posterior y explícita.
