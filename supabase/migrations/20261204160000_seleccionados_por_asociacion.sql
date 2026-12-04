-- Seleccionados por asociación: categorías y lugar salen de los datos de cada una,
-- y usuarios que solo usan Seleccionados (sin área de Estadios).

-- lugar por defecto de la demo de cada asociación
alter table public.sel_demo_seed add column if not exists lugar text not null default 'Complejo Provincial';

-- un usuario que no está en usuarios_autorizados pero sí en sel_roles entra solo a Seleccionados
create or replace function public.crear_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
declare a public.usuarios_autorizados; s public.sel_roles;
begin
  select * into a from public.usuarios_autorizados where lower(email) = lower(new.email);
  if a.email is null then
    select * into s from public.sel_roles where email = lower(new.email);
  end if;
  insert into public.perfiles (id, email, nombre, area, es_admin, telefono, asociacion_id)
  values (new.id, new.email, coalesce(a.nombre, s.nombre, split_part(new.email,'@',1)),
          a.area, coalesce(a.es_admin,false), coalesce(a.telefono,''), coalesce(a.asociacion_id, s.asociacion_id))
  on conflict (id) do nothing;
  return new;
end $$;

-- los usuarios sin área (jugadoras, cuerpo técnico de Seleccionados) no ven los datos de contacto del resto
drop policy if exists "ver perfiles" on public.perfiles;
create policy "ver perfiles" on public.perfiles for select
  using (id = auth.uid() or (asociacion_id = privado.mi_asociacion() and privado.mi_area() is not null));

create or replace function privado.sel_cargar_demo(p_asoc text) returns void
language plpgsql security definer set search_path = public as $$
declare hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
        v_lugar text;
begin
  select lugar into v_lugar from public.sel_demo_seed where asociacion_id = p_asoc;
  if v_lugar is null then
    raise exception 'Esta asociación no tiene datos de demo de Seleccionados';
  end if;
  delete from public.sel_asistencia where asociacion_id = p_asoc;
  delete from public.sel_entrenamientos where asociacion_id = p_asoc;
  delete from public.sel_jugadores where asociacion_id = p_asoc;

  insert into public.sel_jugadores(id, asociacion_id, rama, categoria, nombre, club, puesto, estado, nacimiento, asistencia_previa,
    evaluacion, tests, posiciones, autorizacion, ficha_medica, lesion, obs, orden)
  select (j->>'id')::uuid, p_asoc, j->>'rama', j->>'categoria', j->>'nombre', j->>'club', (j->>'puesto')::int, j->>'estado',
    (j->>'nacimiento')::date, (j->>'asistencia_previa')::int, j->'evaluacion', j->'tests', j->'posiciones',
    (j->>'autorizacion')::boolean, (j->>'ficha_medica')::boolean,
    case when j->'lesion' is null or jsonb_typeof(j->'lesion') = 'null' then null else
      jsonb_build_object('tipo', j->'lesion'->>'tipo', 'estado', j->'lesion'->>'estado',
        'desde', (hoy - (j->'lesion'->>'hace')::int)::text, 'vuelve', (hoy + (j->'lesion'->>'vuelve')::int)::text) end,
    j->>'obs', (j->>'orden')::int
  from public.sel_demo_seed s, jsonb_array_elements(s.jugadores) j where s.asociacion_id = p_asoc;

  -- martes y jueves 19 hs, de 5 semanas atrás a 6 semanas adelante, para cada seleccionado que tenga jugadores
  insert into public.sel_entrenamientos(asociacion_id, rama, categoria, fecha, hora, lugar, tipo, creado_por)
  select p_asoc, g.rama, g.categoria, d::date, '19:00', v_lugar, 'Entrenamiento', null
  from (select distinct rama, categoria from public.sel_jugadores where asociacion_id = p_asoc) g,
       generate_series(hoy - 35, hoy + 42, interval '1 day') d
  where extract(dow from d) in (2,4);

  -- concentraciones: el sábado que viene las categorías juveniles del medio; una semana después el resto
  insert into public.sel_entrenamientos(asociacion_id, rama, categoria, fecha, hora, lugar, tipo, creado_por)
  select p_asoc, g.rama, g.categoria, hoy + ((6 - extract(dow from hoy)::int + 7) % 7)
    + case when g.categoria in ('Sub-16','Sub-18','Sub-19') then 0 else 7 end,
    '09:00', v_lugar, 'Concentración', null
  from (select distinct rama, categoria from public.sel_jugadores where asociacion_id = p_asoc) g;

  -- un entrenamiento suspendido por lluvia hace dos semanas
  update public.sel_entrenamientos set suspendido = true, motivo = 'Lluvia'
  where asociacion_id = p_asoc and tipo = 'Entrenamiento'
    and fecha = (select max(fecha) from public.sel_entrenamientos where asociacion_id = p_asoc and fecha <= hoy - 12 and tipo = 'Entrenamiento');

  -- asistencia de los entrenamientos pasados, según el % de cada jugador/a
  insert into public.sel_asistencia(entrenamiento_id, jugador_id, asociacion_id, estado, marcado_por)
  select e.id, j.id, p_asoc, case when abs(hashtext(j.id::text || e.fecha::text)::bigint) % 100 < coalesce(j.asistencia_previa, 80) then 'P' else 'A' end, null
  from public.sel_entrenamientos e join public.sel_jugadores j on j.asociacion_id = e.asociacion_id and j.rama = e.rama and j.categoria = e.categoria
  where e.asociacion_id = p_asoc and e.fecha < hoy and not e.suspendido and j.lesion is null and j.estado <> 'Cortado';
end $$;
revoke all on function privado.sel_cargar_demo(text) from public, anon, authenticated;
