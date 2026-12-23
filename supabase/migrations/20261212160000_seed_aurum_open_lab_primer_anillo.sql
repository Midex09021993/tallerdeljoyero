-- AURUM OPEN LAB: curso gratuito integrado al Aula de Formación.
-- Ejecutar manualmente en Supabase por el propietario. No altera cursos existentes.
do $$
declare
  v_participante_id uuid;
  v_creado_por uuid;
  v_curso_id uuid;
begin
  select pc.participante_id, ur.user_id
    into v_participante_id, v_creado_por
  from public.user_roles ur
  join public.participante_cuentas pc
    on pc.user_id = ur.user_id and pc.estado = 'activo'
  join public.ecosistema_participantes ep
    on ep.id = pc.participante_id and ep.estado = 'activo'
  where ur.role = 'dueno'
  order by pc.created_at asc
  limit 1;

  if v_participante_id is null then
    select ep.id, ur.user_id
      into v_participante_id, v_creado_por
    from public.user_roles ur
    join public.profiles p on p.id = ur.user_id
    join public.ecosistema_participantes ep
      on ep.id = p.participante_id and ep.estado = 'activo'
    where ur.role = 'dueno'
    limit 1;
  end if;

  if v_participante_id is null then
    select ep.id, ur.user_id
      into v_participante_id, v_creado_por
    from public.user_roles ur
    join public.profiles p on p.id = ur.user_id
    join public.ecosistema_participantes ep
      on ep.sede_id = p.sede_id and ep.estado = 'activo'
    where ur.role = 'dueno'
    limit 1;
  end if;

  if v_participante_id is null then
    raise exception 'No se encontró un participante activo vinculado a una cuenta dueña. No se creó el curso.';
  end if;

  select id, participante_id into v_curso_id, v_participante_id
  from public.formacion_cursos
  where slug = 'open-lab-primer-anillo-3d'
  limit 1;

  if v_curso_id is null then
    insert into public.formacion_cursos
      (participante_id, titulo, slug, descripcion, modalidad, duracion_horas, estado, creado_por)
    values
      (v_participante_id,
       'AURUM OPEN LAB · Diseña tu primer anillo en 3D',
       'open-lab-primer-anillo-3d',
       'Microcurso gratuito e interactivo para conocer las proporciones de un anillo, definir su estilo y preparar el paso al modelado CAD.',
       'virtual',
       1,
       'activo',
       v_creado_por)
    returning id into v_curso_id;
  end if;

  insert into public.formacion_sesiones
    (participante_id, curso_id, numero, titulo, descripcion, duracion_horas, orden, publicada, bloqueada)
  select v_participante_id, v_curso_id, s.numero, s.titulo, s.descripcion, s.duracion_horas, s.numero, true, false
  from (values
    (1, 'Conoce las medidas de tu anillo', 'Identifica diámetro interior, ancho del aro y espesor de sección. Comprende qué representa cada dimensión y por qué debe verificarse antes de fabricar.', 0.25::numeric),
    (2, 'Define el estilo de tu anillo', 'Compara perfiles clásico, media caña y sello. Decide si tu diseño conceptual llevará una piedra central y reconoce sus implicaciones de diseño.', 0.25::numeric),
    (3, 'Crea tu primer concepto y continúa en CAD', 'Completa el laboratorio interactivo, revisa tu ficha conceptual y conoce el recorrido para construir y validar el sólido en un programa CAD.', 0.5::numeric)
  ) as s(numero, titulo, descripcion, duracion_horas)
  where not exists (
    select 1 from public.formacion_sesiones fs
    where fs.curso_id = v_curso_id and fs.participante_id = v_participante_id and fs.numero = s.numero
  );
end $$;

notify pgrst, 'reload schema';
