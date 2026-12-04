-- Plantel: sacar a alguien ya no borra la ficha. Queda "dado de baja" (con fecha)
-- y, si tenía usuario en la app de esa asociación, se le corta el acceso.
alter table public.sel_staff add column if not exists baja date;

-- quien no edita ese grupo no puede cambiar la baja por su cuenta
create or replace function privado.sel_staff_guardia() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.editado := now();
  if auth.uid() is null then return new; end if;   -- cargas internas (demo, SQL)
  if tg_op = 'UPDATE' then
    new.asociacion_id := old.asociacion_id;
    if not privado.sel_edita_grupos(old.grupos) then
      new.funcion := old.funcion; new.grupos := old.grupos; new.email := old.email; new.orden := old.orden; new.baja := old.baja;
    end if;
  elsif not privado.sel_edita_grupos(new.grupos) then
    new.grupos := coalesce((select array[r.rama||'|'||r.categoria] from privado.sel_rol() r where r.categoria is not null), '{}');
    new.baja := null;
  end if;
  return new;
end $$;

create or replace function public.sel_staff_baja(p_id uuid, p_baja boolean) returns text
language plpgsql security definer set search_path = public as $$
declare yo public.sel_roles := privado.sel_rol(); x public.sel_staff; ac public.sel_roles; res text := 'sin_acceso';
begin
  select * into x from public.sel_staff where id = p_id and asociacion_id = yo.asociacion_id;
  if x.id is null then raise exception 'No encontré esa ficha'; end if;
  if not privado.sel_edita_grupos(x.grupos) then raise exception 'No podés sacar a esta persona del plantel'; end if;
  if lower(coalesce(x.email,'')) = lower(yo.email) then raise exception 'No te podés sacar a vos del plantel'; end if;
  update public.sel_staff set baja = case when p_baja then (now() at time zone 'America/Argentina/Buenos_Aires')::date end where id = p_id;
  if x.email is not null then
    select * into ac from public.sel_roles where email = lower(trim(x.email)) and asociacion_id = yo.asociacion_id;
    if ac.email is not null and ac.rol <> 'admin' then
      update public.sel_roles set activo = not p_baja where email = ac.email;
      res := case when p_baja then 'acceso_cortado' else 'acceso_vuelto' end;
    end if;
  end if;
  return res;
end $$;
revoke all on function public.sel_staff_baja(uuid,boolean) from public, anon;
grant execute on function public.sel_staff_baja(uuid,boolean) to authenticated;
