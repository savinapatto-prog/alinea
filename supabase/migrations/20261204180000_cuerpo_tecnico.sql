-- Cuerpo técnico: accesos (crear usuarios y permisos desde la app), agenda y secciones por asociación/perfil.

-- ---------- accesos ----------
alter table public.sel_roles add column if not exists activo boolean not null default true;
alter table public.sel_roles add column if not exists telefono text;
alter table public.sel_roles add column if not exists creado timestamptz not null default now();

-- un acceso dado de baja no tiene rol
create or replace function privado.sel_rol() returns public.sel_roles
language sql stable security definer set search_path = public as $$
  select r.* from public.sel_roles r join public.perfiles p on lower(p.email) = r.email
  where p.id = auth.uid() and r.asociacion_id = p.asociacion_id and r.activo
$$;

-- crear o editar un acceso. Si viene clave, crea el usuario para entrar (o le cambia la clave
-- si es un usuario solo de Seleccionados de esta asociación). Nunca toca usuarios de Estadios.
create or replace function public.sel_guardar_acceso(p_email text, p_nombre text, p_rol text, p_rama text, p_categoria text,
  p_jugador uuid, p_telefono text, p_clave text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  yo public.sel_roles := privado.sel_rol();
  e text := lower(trim(p_email));
  ex public.sel_roles; per public.perfiles; uid uuid;
begin
  if yo.rol is null or yo.rol not in ('admin','hc') then
    raise exception 'Solo el administrador o el Head Coach pueden gestionar accesos';
  end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'El mail no es válido'; end if;
  if coalesce(trim(p_nombre),'') = '' then raise exception 'Falta el nombre'; end if;
  if p_rol not in ('admin','hc','entrenador','pf','jugadora') then raise exception 'Rol no válido'; end if;
  if p_rol = 'admin' and yo.rol <> 'admin' then raise exception 'Solo el administrador puede crear otro administrador'; end if;
  if p_rol in ('entrenador','pf') and (p_rama is null or p_categoria is null) then raise exception 'Elegí rama y categoría'; end if;
  if p_rol = 'jugadora' and not exists (select 1 from public.sel_jugadores where id = p_jugador and asociacion_id = yo.asociacion_id) then
    raise exception 'Elegí la jugadora del plantel';
  end if;
  select * into ex from public.sel_roles where email = e;
  if ex.email is not null and ex.asociacion_id <> yo.asociacion_id then raise exception 'Ese mail ya está en otra asociación'; end if;
  if ex.rol = 'admin' and yo.rol <> 'admin' then raise exception 'No podés cambiar al administrador'; end if;
  if ex.email = yo.email and p_rol <> yo.rol then raise exception 'No podés cambiar tu propio rol'; end if;

  insert into public.sel_roles(email, asociacion_id, nombre, rol, rama, categoria, jugador_id, telefono, activo)
  values (e, yo.asociacion_id, trim(p_nombre), p_rol,
          case when p_rol in ('entrenador','pf') then p_rama end,
          case when p_rol in ('entrenador','pf') then p_categoria end,
          case when p_rol = 'jugadora' then p_jugador end, nullif(trim(coalesce(p_telefono,'')),''), true)
  on conflict (email) do update set nombre = excluded.nombre, rol = excluded.rol, rama = excluded.rama,
    categoria = excluded.categoria, jugador_id = excluded.jugador_id, telefono = excluded.telefono, activo = true;

  if coalesce(p_clave,'') <> '' then
    if length(p_clave) < 4 then raise exception 'La clave tiene que tener al menos 4 caracteres'; end if;
    select id into uid from auth.users where lower(email) = e;
    if uid is null then
      uid := gen_random_uuid();
      insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,
        created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
      values('00000000-0000-0000-0000-000000000000',uid,'authenticated','authenticated',e,crypt(p_clave,gen_salt('bf')),now(),
        '{"provider":"email","providers":["email"]}','{}',now(),now(),'','','','');
      insert into auth.identities(id,user_id,provider_id,identity_data,provider,last_sign_in_at,created_at,updated_at)
      values(gen_random_uuid(),uid,uid::text,jsonb_build_object('sub',uid::text,'email',e,'email_verified',true),'email',now(),now(),now());
    else
      select * into per from public.perfiles where id = uid;
      if per.area is not null or per.es_admin or per.asociacion_id is distinct from yo.asociacion_id then
        raise exception 'Ese usuario ya entra con su propia clave; no se la puedo cambiar desde acá';
      end if;
      update auth.users set encrypted_password = crypt(p_clave,gen_salt('bf')), updated_at = now() where id = uid;
    end if;
    -- por si el perfil se creó antes de tener rol
    update public.perfiles set asociacion_id = yo.asociacion_id, nombre = trim(p_nombre)
    where id = uid and area is null and asociacion_id is null;
  end if;
end $$;

create or replace function public.sel_baja_acceso(p_email text, p_activo boolean) returns void
language plpgsql security definer set search_path = public as $$
declare yo public.sel_roles := privado.sel_rol(); ex public.sel_roles;
begin
  if yo.rol is null or yo.rol not in ('admin','hc') then raise exception 'Solo el administrador o el Head Coach pueden gestionar accesos'; end if;
  select * into ex from public.sel_roles where email = lower(trim(p_email)) and asociacion_id = yo.asociacion_id;
  if ex.email is null then raise exception 'No encontré ese acceso'; end if;
  if ex.email = yo.email then raise exception 'No te podés dar de baja a vos'; end if;
  if ex.rol = 'admin' and yo.rol <> 'admin' then raise exception 'No podés dar de baja al administrador'; end if;
  update public.sel_roles set activo = p_activo where email = ex.email;
end $$;

revoke all on function public.sel_guardar_acceso(text,text,text,text,text,uuid,text,text) from public, anon;
revoke all on function public.sel_baja_acceso(text,boolean) from public, anon;
grant execute on function public.sel_guardar_acceso(text,text,text,text,text,uuid,text,text), public.sel_baja_acceso(text,boolean) to authenticated;

-- ---------- agenda del cuerpo técnico ----------
create table if not exists public.sel_agenda (
  id uuid primary key default gen_random_uuid(),
  asociacion_id text not null default privado.mi_asociacion() references public.asociaciones(id),
  rama text check (rama in ('D','C')),
  categoria text,                       -- rama y categoría vacías = para todo el cuerpo técnico
  fecha date not null,
  hora time,
  tipo text not null default 'Reunión' check (tipo in ('Reunión','Viaje','Partido','Otro')),
  titulo text not null,
  lugar text,
  notas text,
  creado_por text,
  creado timestamptz not null default now()
);
create index if not exists sel_agenda_fecha on public.sel_agenda(asociacion_id, fecha);
alter table public.sel_agenda enable row level security;

create or replace function privado.sel_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select rol in ('admin','hc','entrenador','pf') from privado.sel_rol()), false)
$$;
grant execute on function privado.sel_staff() to authenticated;

drop policy if exists "ver agenda" on public.sel_agenda;
create policy "ver agenda" on public.sel_agenda for select using (
  asociacion_id = privado.mi_asociacion() and privado.sel_staff()
  and (categoria is null or privado.sel_ve(rama, categoria)));
drop policy if exists "cargar agenda" on public.sel_agenda;
create policy "cargar agenda" on public.sel_agenda for insert with check (
  asociacion_id = privado.mi_asociacion() and privado.sel_staff()
  and (case when categoria is null then (privado.sel_rol()).rol in ('admin','hc') else privado.sel_ve(rama, categoria) end));
drop policy if exists "editar agenda" on public.sel_agenda;
create policy "editar agenda" on public.sel_agenda for update using (
  asociacion_id = privado.mi_asociacion() and privado.sel_staff()
  and (case when categoria is null then (privado.sel_rol()).rol in ('admin','hc') else privado.sel_ve(rama, categoria) end))
  with check (asociacion_id = privado.mi_asociacion()
  and (case when categoria is null then (privado.sel_rol()).rol in ('admin','hc') else privado.sel_ve(rama, categoria) end));
drop policy if exists "borrar agenda" on public.sel_agenda;
create policy "borrar agenda" on public.sel_agenda for delete using (
  asociacion_id = privado.mi_asociacion() and privado.sel_staff()
  and (case when categoria is null then (privado.sel_rol()).rol in ('admin','hc') else privado.sel_ve(rama, categoria) end));
grant select, insert, update, delete on public.sel_agenda to authenticated;
do $$ begin
  alter publication supabase_realtime add table public.sel_agenda;
exception when duplicate_object then null; end $$;

-- ---------- secciones: qué perfil ve qué, por asociación ----------
-- {"cuerpo":["admin","hc"], ...}; si una sección no está, se usa lo de fábrica
alter table public.asociaciones add column if not exists sel_secciones jsonb not null default '{}'::jsonb;

create or replace function public.sel_guardar_secciones(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce((privado.sel_rol()).rol,'') <> 'admin' then raise exception 'Solo el administrador puede cambiar las secciones'; end if;
  if jsonb_typeof(p) <> 'object' then raise exception 'Formato no válido'; end if;
  update public.asociaciones set sel_secciones = p where id = privado.mi_asociacion();
end $$;
revoke all on function public.sel_guardar_secciones(jsonb) from public, anon;
grant execute on function public.sel_guardar_secciones(jsonb) to authenticated;

-- ---------- datos de la demo: algunas reuniones y viajes ----------
create or replace function privado.sel_cargar_agenda_demo(p_asoc text) returns void
language plpgsql security definer set search_path = public as $$
declare hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date; lunes date;
begin
  lunes := hoy - ((extract(isodow from hoy)::int) - 1);
  delete from public.sel_agenda where asociacion_id = p_asoc;
  insert into public.sel_agenda(asociacion_id, rama, categoria, fecha, hora, tipo, titulo, lugar, notas) values
   (p_asoc, null, null, lunes + 7, '20:30', 'Reunión', 'Reunión de cuerpo técnico', 'Sede de la asociación', 'Repaso de convocatorias y cargas de la semana'),
   (p_asoc, null, null, lunes + 21, '20:30', 'Reunión', 'Reunión de cuerpo técnico', 'Videollamada', 'Planificación de diciembre'),
   (p_asoc, null, null, lunes - 7, '20:30', 'Reunión', 'Reunión de cuerpo técnico', 'Sede de la asociación', null),
   (p_asoc, 'D', 'Sub-16', lunes + 12, '07:00', 'Viaje', 'Salida al Torneo Argentino', 'Terminal de ómnibus', 'Llevar autorización firmada y ficha médica'),
   (p_asoc, 'D', 'Sub-16', lunes + 13, '10:00', 'Partido', 'Torneo Argentino · fecha 1', null, null),
   (p_asoc, 'D', (select max(categoria) from public.sel_jugadores where asociacion_id = p_asoc and categoria like 'May%'), lunes + 9, '21:00', 'Reunión', 'Charla con el plantel', 'Vestuario', 'Objetivos del año'),
   (p_asoc, 'C', 'Sub-16', lunes + 19, '18:00', 'Partido', 'Amistoso de preparación', null, null);
end $$;
revoke all on function privado.sel_cargar_agenda_demo(text) from public, anon, authenticated;

create or replace function public.sel_reiniciar_demo() returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce((privado.sel_rol()).rol, '') <> 'admin' then
    raise exception 'Solo el administrador puede reiniciar la demo';
  end if;
  perform privado.sel_cargar_demo(privado.mi_asociacion());
  perform privado.sel_cargar_agenda_demo(privado.mi_asociacion());
end $$;

select privado.sel_cargar_agenda_demo('salta');
select privado.sel_cargar_agenda_demo('amhsc');
