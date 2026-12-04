-- Plantel: foto del DNI, archivos de títulos, "Jefe de equipo" en vez de Manager.
alter table public.sel_staff add column if not exists dni_archivo text;
alter table public.sel_staff add column if not exists titulos_archivos jsonb not null default '[]'::jsonb;
update public.sel_staff set funcion = 'Jefe de equipo' where funcion = 'Manager';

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
  values (p_asoc, 'Valeria Godoy', 'Jefe de equipo', array(select 'D|' || c from unnest(cats) c), tel || '0103', 4);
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
