-- Plantel del cuerpo técnico: una ficha por persona (tenga o no usuario), con los seleccionados que tiene a cargo.
create table if not exists public.sel_staff (
  id uuid primary key default gen_random_uuid(),
  asociacion_id text not null default privado.mi_asociacion() references public.asociaciones(id),
  nombre text not null,
  funcion text not null default 'Asistente',
  grupos text[] not null default '{}',        -- 'D|Sub-16', 'C|Mayor'...
  telefono text,
  email text,
  dni text,
  nacimiento date,
  foto text,                                  -- imagen chica (data URL)
  emergencia text,
  titulos text,
  cert_fecha date,                            -- certificado de buena conducta: fecha de emisión
  cert_archivo text,                          -- ruta en el bucket sel-docs
  obs text,
  orden int not null default 0,
  creado timestamptz not null default now(),
  editado timestamptz not null default now()
);
create index if not exists sel_staff_asoc on public.sel_staff(asociacion_id);
alter table public.sel_staff enable row level security;

create or replace function privado.sel_mi_email() returns text
language sql stable security definer set search_path = public as $$
  select lower(email) from public.perfiles where id = auth.uid()
$$;
-- ve una ficha si es del cuerpo técnico y la persona trabaja en algún grupo que ve (HC: todas)
create or replace function privado.sel_ve_grupos(g text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select rol in ('admin','hc') from privado.sel_rol()), false)
      or exists (select 1 from unnest(g) x where privado.sel_ve(split_part(x,'|',1), split_part(x,'|',2)))
$$;
-- puede editar la ficha completa: HC, o el entrenador si todos los grupos son suyos
create or replace function privado.sel_edita_grupos(g text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select rol in ('admin','hc') from privado.sel_rol()), false)
      or (cardinality(g) > 0 and not exists (select 1 from unnest(g) x where not privado.sel_edita(split_part(x,'|',1), split_part(x,'|',2))))
$$;
grant execute on function privado.sel_mi_email(), privado.sel_ve_grupos(text[]), privado.sel_edita_grupos(text[]) to authenticated;

drop policy if exists "ver staff" on public.sel_staff;
create policy "ver staff" on public.sel_staff for select using (
  asociacion_id = privado.mi_asociacion() and privado.sel_staff()
  and (privado.sel_ve_grupos(grupos) or lower(email) = privado.sel_mi_email()));
drop policy if exists "cargar staff" on public.sel_staff;
create policy "cargar staff" on public.sel_staff for insert with check (
  asociacion_id = privado.mi_asociacion() and privado.sel_staff()
  and (privado.sel_edita_grupos(grupos) or lower(email) = privado.sel_mi_email()));
drop policy if exists "editar staff" on public.sel_staff;
create policy "editar staff" on public.sel_staff for update using (
  asociacion_id = privado.mi_asociacion() and privado.sel_staff()
  and (privado.sel_edita_grupos(grupos) or lower(email) = privado.sel_mi_email()))
  with check (asociacion_id = privado.mi_asociacion());
drop policy if exists "borrar staff" on public.sel_staff;
create policy "borrar staff" on public.sel_staff for delete using (
  asociacion_id = privado.mi_asociacion() and privado.sel_edita_grupos(grupos));
grant select, insert, update, delete on public.sel_staff to authenticated;

-- quien edita solo su propia ficha no puede cambiarse la función ni los grupos
create or replace function privado.sel_staff_guardia() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.editado := now();
  if auth.uid() is null then return new; end if;   -- cargas internas (demo, SQL)
  if tg_op = 'UPDATE' then
    new.asociacion_id := old.asociacion_id;
    if not privado.sel_edita_grupos(old.grupos) then
      new.funcion := old.funcion; new.grupos := old.grupos; new.email := old.email; new.orden := old.orden;
    end if;
  elsif not privado.sel_edita_grupos(new.grupos) then
    -- alta de la propia ficha: queda en el grupo de su rol
    new.grupos := coalesce((select array[r.rama||'|'||r.categoria] from privado.sel_rol() r where r.categoria is not null), '{}');
  end if;
  return new;
end $$;
drop trigger if exists sel_staff_guardia on public.sel_staff;
create trigger sel_staff_guardia before insert or update on public.sel_staff for each row execute function privado.sel_staff_guardia();

do $$ begin
  alter publication supabase_realtime add table public.sel_staff;
exception when duplicate_object then null; end $$;

-- certificados (PDF o foto) en un bucket privado, una carpeta por asociación
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sel-docs', 'sel-docs', false, 5242880, array['application/pdf','image/jpeg','image/png','image/heic','image/webp'])
on conflict (id) do nothing;
drop policy if exists "sel docs ver" on storage.objects;
create policy "sel docs ver" on storage.objects for select to authenticated
  using (bucket_id = 'sel-docs' and (storage.foldername(name))[1] = privado.mi_asociacion() and privado.sel_staff());
drop policy if exists "sel docs subir" on storage.objects;
create policy "sel docs subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'sel-docs' and (storage.foldername(name))[1] = privado.mi_asociacion() and privado.sel_staff());
drop policy if exists "sel docs cambiar" on storage.objects;
create policy "sel docs cambiar" on storage.objects for update to authenticated
  using (bucket_id = 'sel-docs' and (storage.foldername(name))[1] = privado.mi_asociacion() and privado.sel_staff());

-- datos inventados para la demo
create or replace function privado.sel_cargar_staff_demo(p_asoc text) returns void
language plpgsql security definer set search_path = public as $$
declare
  nom text[] := array['Mariana','Pablo','Gabriela','Diego','Carolina','Martín','Verónica','Sebastián','Natalia','Federico','Lorena','Hernán','Silvina','Andrés','Paula','Ezequiel','Romina','Gustavo','Daniela','Leandro'];
  ape text[] := array['Ferreyra','Paz','Ibáñez','Rossi','Carrizo','Navarro','Suárez','Acosta','Peralta','Ríos','Luna','Vera','Toledo','Ojeda','Cabrera','Barrios','Rey','Montes','Gallo','Correa'];
  tel text := case when p_asoc = 'salta' then '387 555 ' else '261 555 ' end;
  g record; f text; k bigint; n int := 0; cats text[]; hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  delete from public.sel_staff where asociacion_id = p_asoc;
  select array_agg(distinct categoria order by categoria) into cats from public.sel_jugadores where asociacion_id = p_asoc;
  for g in select distinct rama, categoria from public.sel_jugadores where asociacion_id = p_asoc order by 1, 2 loop
    foreach f in array case when g.categoria like 'May%' then array['Entrenador/a principal','Asistente','Kinesiólogo/a']
                            else array['Entrenador/a principal','Asistente'] end loop
      n := n + 1; k := abs(hashtext(p_asoc || g.rama || g.categoria || f)::bigint);
      insert into public.sel_staff(asociacion_id, nombre, funcion, grupos, telefono, dni, nacimiento, emergencia, titulos, cert_fecha, orden)
      values (p_asoc, nom[1 + k % 20] || ' ' || ape[1 + (k / 20) % 20], f, array[g.rama || '|' || g.categoria],
        tel || lpad((1000 + n * 37 % 9000)::text, 4, '0'),
        case when k % 3 = 0 then null else (20000000 + k % 19000000)::text end,
        case when k % 3 = 0 then null else (date '1975-01-01' + (k % 9000)::int) end,
        case when k % 2 = 0 then 'Familiar · ' || tel || '0000' end,
        case when f like 'Entrenador%' then 'Entrenador/a nivel ' || (1 + k % 3) when f like 'Kine%' then 'Lic. en Kinesiología' end,
        case when k % 4 = 0 then hoy - (k % 300)::int when k % 4 = 1 then hoy - 400 end,
        case f when 'Entrenador/a principal' then 0 when 'Asistente' then 1 else 3 end);
    end loop;
  end loop;
  -- preparadores físicos que llevan varias categorías de cada rama
  insert into public.sel_staff(asociacion_id, nombre, funcion, grupos, telefono, titulos, orden)
  select p_asoc, x.n, 'Preparador/a físico/a', array(select r || '|' || c from unnest(cats) c), tel || x.t, 'Prof. de Educación Física', 2
  from (values ('D', 'Luciana Ortega', '0101'), ('C', 'Ignacio Salinas', '0102')) x(r, n, t);
  insert into public.sel_staff(asociacion_id, nombre, funcion, grupos, telefono, orden)
  values (p_asoc, 'Valeria Godoy', 'Manager', array(select 'D|' || c from unnest(cats) c), tel || '0103', 4);
  -- los usuarios demo de entrenador y PF quedan como esa persona
  update public.sel_staff s set nombre = r.nombre, email = r.email
  from public.sel_roles r
  where s.asociacion_id = p_asoc and r.asociacion_id = p_asoc and r.activo and r.rol = 'entrenador'
    and s.funcion = 'Entrenador/a principal' and s.grupos = array[r.rama || '|' || r.categoria];
  update public.sel_staff s set nombre = r.nombre, email = r.email
  from public.sel_roles r
  where s.asociacion_id = p_asoc and r.asociacion_id = p_asoc and r.activo and r.rol = 'pf'
    and s.funcion = 'Preparador/a físico/a' and (r.rama || '|' || r.categoria) = any(s.grupos);
end $$;
revoke all on function privado.sel_cargar_staff_demo(text) from public, anon, authenticated;

create or replace function public.sel_reiniciar_demo() returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce((privado.sel_rol()).rol, '') <> 'admin' then
    raise exception 'Solo el administrador puede reiniciar la demo';
  end if;
  perform privado.sel_cargar_demo(privado.mi_asociacion());
  perform privado.sel_cargar_agenda_demo(privado.mi_asociacion());
  perform privado.sel_cargar_staff_demo(privado.mi_asociacion());
end $$;

select privado.sel_cargar_staff_demo('salta');
select privado.sel_cargar_staff_demo('amhsc');
