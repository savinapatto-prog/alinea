-- =====================================================================
-- Módulo SELECCIONADOS (Alinea Asociaciones)
-- Todo lleva asociacion_id: cada asociación ve solo lo suyo.
-- Permisos por rol dentro de Seleccionados (sel_roles):
--   admin       todo + reiniciar demo
--   hc          Head Coach: todo
--   entrenador  solo su rama/categoría
--   pf          su rama/categoría; en jugadores solo tests físicos y lesiones
--   jugadora    solo su perfil, sus entrenamientos y avisar "No voy"
-- =====================================================================

-- ---------- roles ----------
create table if not exists public.sel_roles(
  email text primary key check (email = lower(email)),
  asociacion_id text not null references public.asociaciones(id),
  nombre text not null,
  rol text not null check (rol in ('admin','hc','entrenador','pf','jugadora')),
  rama text check (rama in ('D','C')),
  categoria text,
  jugador_id uuid,
  creado timestamptz not null default now()
);
comment on table public.sel_roles is 'Rol de cada usuario en el módulo Seleccionados. rama/categoria vacías = todas.';

create or replace function privado.sel_rol() returns public.sel_roles
language sql stable security definer set search_path = public as $$
  select r.* from public.sel_roles r join public.perfiles p on lower(p.email) = r.email
  where p.id = auth.uid() and r.asociacion_id = p.asociacion_id
$$;

-- staff que ve una rama/categoría
create or replace function privado.sel_ve(p_rama text, p_cat text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select case
      when r.rol in ('admin','hc') then true
      when r.rol in ('entrenador','pf') then (r.rama is null or r.rama = p_rama) and (r.categoria is null or r.categoria = p_cat)
      else false end
    from privado.sel_rol() r), false)
$$;

-- staff que puede editar jugadores (altas, estados, cortes, evaluación)
create or replace function privado.sel_edita(p_rama text, p_cat text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select case
      when r.rol in ('admin','hc') then true
      when r.rol = 'entrenador' then (r.rama is null or r.rama = p_rama) and (r.categoria is null or r.categoria = p_cat)
      else false end
    from privado.sel_rol() r), false)
$$;

-- id de jugador/a del usuario (solo rol jugadora)
create or replace function privado.sel_mi_jugador() returns uuid
language sql stable security definer set search_path = public as $$
  select r.jugador_id from privado.sel_rol() r where r.rol = 'jugadora'
$$;

-- ---------- jugadores ----------
create table if not exists public.sel_jugadores(
  id uuid primary key default gen_random_uuid(),
  asociacion_id text not null default privado.mi_asociacion() references public.asociaciones(id),
  rama text not null check (rama in ('D','C')),
  categoria text not null,
  nombre text not null,
  club text not null default '',
  puesto int not null default 1 check (puesto between 0 and 3),
  estado text not null default 'Seguimiento' check (estado in ('Seguimiento','Preselección','Seleccionado','Cortado')),
  estado_previo text,
  corte_fecha date,
  nacimiento date,
  asistencia_previa int,
  evaluacion jsonb not null default '{}',
  tests jsonb not null default '[]',
  posiciones jsonb not null default '{}',
  autorizacion boolean not null default false,
  ficha_medica boolean not null default false,
  lesion jsonb,
  obs text not null default '',
  orden int not null default 0,
  creado timestamptz not null default now(),
  editado timestamptz
);
create index if not exists sel_jugadores_grupo on public.sel_jugadores(asociacion_id, rama, categoria);

-- rama y categoría de la jugadora logueada
create or replace function privado.sel_mi_grupo() returns text
language sql stable security definer set search_path = public as $$
  select j.rama || '|' || j.categoria from public.sel_jugadores j where j.id = privado.sel_mi_jugador()
$$;

-- el PF solo cambia tests y lesiones; nadie mueve jugadores a otra asociación
create or replace function privado.sel_jugadores_guardia() returns trigger
language plpgsql security definer set search_path = public as $$
declare r public.sel_roles;
begin
  select * into r from privado.sel_rol();
  if new.asociacion_id is distinct from old.asociacion_id then raise exception 'No se puede cambiar la asociación'; end if;
  if r.rol = 'pf' and (to_jsonb(new) - 'tests' - 'lesion' - 'editado') is distinct from (to_jsonb(old) - 'tests' - 'lesion' - 'editado') then
    raise exception 'El preparador físico solo puede cargar tests físicos y lesiones';
  end if;
  new.editado := now();
  return new;
end $$;
drop trigger if exists sel_jugadores_guardia on public.sel_jugadores;
create trigger sel_jugadores_guardia before update on public.sel_jugadores for each row execute function privado.sel_jugadores_guardia();

-- ---------- entrenamientos ----------
create table if not exists public.sel_entrenamientos(
  id uuid primary key default gen_random_uuid(),
  asociacion_id text not null default privado.mi_asociacion() references public.asociaciones(id),
  rama text not null check (rama in ('D','C')),
  categoria text not null,
  fecha date not null,
  hora time not null default '19:00',
  lugar text not null default 'Complejo Provincial',
  tipo text not null default 'Entrenamiento' check (tipo in ('Entrenamiento','Concentración')),
  suspendido boolean not null default false,
  motivo text,
  creado_por uuid default auth.uid(),
  creado timestamptz not null default now()
);
create index if not exists sel_entrenamientos_grupo on public.sel_entrenamientos(asociacion_id, rama, categoria, fecha);

-- ---------- asistencia ----------
-- P presente · A ausente · N la jugadora avisó que no va
create table if not exists public.sel_asistencia(
  entrenamiento_id uuid not null references public.sel_entrenamientos(id) on delete cascade,
  jugador_id uuid not null references public.sel_jugadores(id) on delete cascade,
  asociacion_id text not null default privado.mi_asociacion() references public.asociaciones(id),
  estado text not null check (estado in ('P','A','N')),
  marcado_por uuid default auth.uid(),
  editado timestamptz not null default now(),
  primary key (entrenamiento_id, jugador_id)
);
create index if not exists sel_asistencia_jug on public.sel_asistencia(jugador_id);

-- ---------- datos de demo ----------
create table if not exists public.sel_demo_seed(
  asociacion_id text primary key references public.asociaciones(id),
  jugadores jsonb not null
);

-- ---------- RLS ----------
alter table public.sel_roles enable row level security;
alter table public.sel_jugadores enable row level security;
alter table public.sel_entrenamientos enable row level security;
alter table public.sel_asistencia enable row level security;
alter table public.sel_demo_seed enable row level security;

revoke all on public.sel_roles, public.sel_jugadores, public.sel_entrenamientos, public.sel_asistencia, public.sel_demo_seed from anon;
revoke all on public.sel_demo_seed from authenticated;
revoke insert, update, delete, truncate on public.sel_roles from authenticated;
revoke truncate, references, trigger on public.sel_jugadores, public.sel_entrenamientos, public.sel_asistencia from authenticated;

-- roles: cada uno ve el suyo; admin y HC ven todos los de su asociación
create policy "ver roles" on public.sel_roles for select to authenticated
  using (asociacion_id = privado.mi_asociacion() and (email = (select lower(email) from public.perfiles where id = auth.uid()) or (privado.sel_rol()).rol in ('admin','hc')));

create policy "ver jugadores" on public.sel_jugadores for select to authenticated
  using (asociacion_id = privado.mi_asociacion() and (privado.sel_ve(rama, categoria) or id = privado.sel_mi_jugador()));
create policy "alta jugadores" on public.sel_jugadores for insert to authenticated
  with check (asociacion_id = privado.mi_asociacion() and privado.sel_edita(rama, categoria));
create policy "editar jugadores" on public.sel_jugadores for update to authenticated
  using (asociacion_id = privado.mi_asociacion() and privado.sel_ve(rama, categoria))
  with check (asociacion_id = privado.mi_asociacion() and privado.sel_ve(rama, categoria));
create policy "borrar jugadores" on public.sel_jugadores for delete to authenticated
  using (asociacion_id = privado.mi_asociacion() and privado.sel_edita(rama, categoria));

create policy "ver entrenamientos" on public.sel_entrenamientos for select to authenticated
  using (asociacion_id = privado.mi_asociacion() and (privado.sel_ve(rama, categoria) or rama || '|' || categoria = privado.sel_mi_grupo()));
create policy "crear entrenamientos" on public.sel_entrenamientos for insert to authenticated
  with check (asociacion_id = privado.mi_asociacion() and privado.sel_ve(rama, categoria));
create policy "editar entrenamientos" on public.sel_entrenamientos for update to authenticated
  using (asociacion_id = privado.mi_asociacion() and privado.sel_ve(rama, categoria))
  with check (asociacion_id = privado.mi_asociacion() and privado.sel_ve(rama, categoria));
create policy "borrar entrenamientos" on public.sel_entrenamientos for delete to authenticated
  using (asociacion_id = privado.mi_asociacion() and privado.sel_ve(rama, categoria));

create or replace function privado.sel_ve_entrenamiento(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.sel_entrenamientos e where e.id = p_id and e.asociacion_id = privado.mi_asociacion() and privado.sel_ve(e.rama, e.categoria))
$$;
create or replace function privado.sel_es_mi_grupo(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.sel_entrenamientos e where e.id = p_id and e.asociacion_id = privado.mi_asociacion() and e.rama || '|' || e.categoria = privado.sel_mi_grupo())
$$;

create policy "ver asistencia" on public.sel_asistencia for select to authenticated
  using (asociacion_id = privado.mi_asociacion() and (privado.sel_ve_entrenamiento(entrenamiento_id) or jugador_id = privado.sel_mi_jugador()));
create policy "tomar asistencia" on public.sel_asistencia for insert to authenticated
  with check (asociacion_id = privado.mi_asociacion() and (privado.sel_ve_entrenamiento(entrenamiento_id)
    or (jugador_id = privado.sel_mi_jugador() and estado = 'N' and privado.sel_es_mi_grupo(entrenamiento_id))));
create policy "corregir asistencia" on public.sel_asistencia for update to authenticated
  using (asociacion_id = privado.mi_asociacion() and (privado.sel_ve_entrenamiento(entrenamiento_id) or (jugador_id = privado.sel_mi_jugador() and estado = 'N')))
  with check (asociacion_id = privado.mi_asociacion() and (privado.sel_ve_entrenamiento(entrenamiento_id) or (jugador_id = privado.sel_mi_jugador() and estado = 'N')));
create policy "borrar asistencia" on public.sel_asistencia for delete to authenticated
  using (asociacion_id = privado.mi_asociacion() and (privado.sel_ve_entrenamiento(entrenamiento_id) or (jugador_id = privado.sel_mi_jugador() and estado = 'N')));

-- ---------- cargar / reiniciar la demo ----------
-- Solo para asociaciones con plan 'demo'. Borra los datos de Seleccionados de esa asociación y los vuelve a cargar.
create or replace function privado.sel_cargar_demo(p_asoc text) returns void
language plpgsql security definer set search_path = public as $$
declare hoy date := (now() at time zone 'America/Argentina/Salta')::date;
begin
  if (select plan from public.asociaciones where id = p_asoc) is distinct from 'demo' then
    raise exception 'Solo se puede reiniciar una asociación en modo demo';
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

  -- martes y jueves 19 hs, de 5 semanas atrás a 6 semanas adelante
  insert into public.sel_entrenamientos(asociacion_id, rama, categoria, fecha, hora, lugar, tipo, creado_por)
  select p_asoc, r, c, d::date, '19:00', 'Complejo Provincial', 'Entrenamiento', null
  from unnest(array['D','C']) r, unnest(array['Sub-12','Sub-14','Sub-16','Sub-19','Mayores']) c,
       generate_series(hoy - 35, hoy + 42, interval '1 day') d
  where extract(dow from d) in (2,4);

  -- concentraciones: el sábado que viene Sub-16 y Sub-19; en dos semanas todas
  insert into public.sel_entrenamientos(asociacion_id, rama, categoria, fecha, hora, lugar, tipo, creado_por)
  select p_asoc, r, c, hoy + ((6 - extract(dow from hoy)::int + 7) % 7) + case when c in ('Sub-16','Sub-19') then 0 else 7 end,
    '09:00', 'Complejo Provincial', 'Concentración', null
  from unnest(array['D','C']) r, unnest(array['Sub-12','Sub-14','Sub-16','Sub-19','Mayores']) c;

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

create or replace function public.sel_reiniciar_demo() returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce((privado.sel_rol()).rol, '') <> 'admin' then
    raise exception 'Solo el administrador puede reiniciar la demo';
  end if;
  perform privado.sel_cargar_demo(privado.mi_asociacion());
end $$;
revoke all on function public.sel_reiniciar_demo() from public, anon;
grant execute on function public.sel_reiniciar_demo() to authenticated;
revoke all on function privado.sel_cargar_demo(text) from public, anon, authenticated;
grant execute on function privado.sel_rol(), privado.sel_ve(text,text), privado.sel_edita(text,text), privado.sel_mi_jugador(),
  privado.sel_mi_grupo(), privado.sel_ve_entrenamiento(uuid), privado.sel_es_mi_grupo(uuid) to authenticated;

-- ---------- tiempo real ----------
alter publication supabase_realtime add table public.sel_jugadores, public.sel_entrenamientos, public.sel_asistencia;
