-- AURUM Transfer: permitir archivos de hasta 2 GB (bucket privado).
-- EJECUCIÓN MANUAL: el propietario debe aplicar este SQL en Supabase.
-- No cambia tablas, RLS ni funciones de transferencia.

update storage.buckets
set file_size_limit = 2147483648,
    allowed_mime_types = null,
    public = false
where id = 'aurum-transfer';

-- Confirmación
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'aurum-transfer';
