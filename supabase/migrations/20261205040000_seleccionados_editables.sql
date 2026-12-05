-- Seleccionados editables por asociación: lista propia por rama (crear, renombrar, ordenar, ocultar)
alter table public.asociaciones add column if not exists sel_grupos jsonb;   -- {"D":[{"c":"Sub-12"},{"c":"Sub-14 B","oculto":true}],"C":[...]}

create or replace function public.sel_guardar_grupos(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce((privado.sel_rol()).rol,'') not in ('admin','hc') then raise exception 'Solo el administrador o el Head Coach pueden cambiar los seleccionados'; end if;
  if jsonb_typeof(p) <> 'object' then raise exception 'Formato no válido'; end if;
  update public.asociaciones set sel_grupos = p where id = privado.mi_asociacion();
end $$;

-- cambia el nombre en todos lados (jugadores, entrenamientos, accesos, agenda, convocatorias y plantel)
create or replace function public.sel_renombrar_grupo(p_rama text, p_de text, p_a text) returns void
language plpgsql security definer set search_path = public as $$
declare a text := privado.mi_asociacion(); nuevo text := btrim(p_a);
begin
  if coalesce((privado.sel_rol()).rol,'') not in ('admin','hc') then raise exception 'Solo el administrador o el Head Coach pueden cambiar los seleccionados'; end if;
  if p_rama not in ('D','C') or coalesce(nuevo,'') = '' or length(nuevo) > 30 or nuevo ~ '[''"|<>\\]' then raise exception 'Nombre no válido'; end if;
  if nuevo = p_de then return; end if;
  if exists (select 1 from public.sel_jugadores where asociacion_id = a and rama = p_rama and categoria = nuevo)
     or exists (select 1 from public.sel_entrenamientos where asociacion_id = a and rama = p_rama and categoria = nuevo) then
    raise exception 'Ya hay un seleccionado con ese nombre';
  end if;
  update public.sel_jugadores      set categoria = nuevo where asociacion_id = a and rama = p_rama and categoria = p_de;
  update public.sel_entrenamientos set categoria = nuevo where asociacion_id = a and rama = p_rama and categoria = p_de;
  update public.sel_roles          set categoria = nuevo where asociacion_id = a and rama = p_rama and categoria = p_de;
  update public.sel_agenda         set categoria = nuevo where asociacion_id = a and rama = p_rama and categoria = p_de;
  update public.sel_convocatorias  set categoria = nuevo where asociacion_id = a and rama = p_rama and categoria = p_de;
  update public.sel_staff set grupos = array_replace(grupos, p_rama||'|'||p_de, p_rama||'|'||nuevo)
   where asociacion_id = a and (p_rama||'|'||p_de) = any(grupos);
end $$;

revoke all on function public.sel_guardar_grupos(jsonb) from public, anon;
revoke all on function public.sel_renombrar_grupo(text,text,text) from public, anon;
grant execute on function public.sel_guardar_grupos(jsonb), public.sel_renombrar_grupo(text,text,text) to authenticated;
