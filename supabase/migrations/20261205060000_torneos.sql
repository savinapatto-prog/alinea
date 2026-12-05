-- Torneos Argentinos: un torneo por seleccionado (datos en jsonb: lista de buena fe, rivales y análisis, fixture, resultados y evaluaciones)
create table if not exists public.sel_torneos (
  id uuid primary key default gen_random_uuid(),
  asociacion_id text not null default privado.mi_asociacion() references public.asociaciones(id),
  rama text not null check (rama in ('D','C')),
  categoria text not null,
  datos jsonb not null default '{}',
  creado_por text default privado.sel_mi_email(),
  creado timestamptz not null default now(),
  editado timestamptz not null default now()
);
create index if not exists sel_torneos_asoc on public.sel_torneos(asociacion_id, rama, categoria);
alter table public.sel_torneos enable row level security;

drop policy if exists "torneo ver" on public.sel_torneos;
create policy "torneo ver" on public.sel_torneos for select to authenticated
  using (asociacion_id = privado.mi_asociacion() and privado.sel_staff() and privado.sel_ve_grupos(array[rama||'|'||categoria]));
drop policy if exists "torneo crear" on public.sel_torneos;
create policy "torneo crear" on public.sel_torneos for insert to authenticated
  with check (asociacion_id = privado.mi_asociacion() and privado.sel_edita_grupos(array[rama||'|'||categoria]));
drop policy if exists "torneo editar" on public.sel_torneos;
create policy "torneo editar" on public.sel_torneos for update to authenticated
  using (asociacion_id = privado.mi_asociacion() and privado.sel_edita_grupos(array[rama||'|'||categoria]))
  with check (asociacion_id = privado.mi_asociacion() and privado.sel_edita_grupos(array[rama||'|'||categoria]));
drop policy if exists "torneo borrar" on public.sel_torneos;
create policy "torneo borrar" on public.sel_torneos for delete to authenticated
  using (asociacion_id = privado.mi_asociacion() and privado.sel_edita_grupos(array[rama||'|'||categoria]));

drop trigger if exists sel_torneos_editado on public.sel_torneos;
create trigger sel_torneos_editado before update on public.sel_torneos for each row execute function privado.sel_conv_editado();

-- el renombre de un seleccionado también mueve sus torneos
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
  update public.sel_torneos        set categoria = nuevo where asociacion_id = a and rama = p_rama and categoria = p_de;
  update public.sel_staff set grupos = array_replace(grupos, p_rama||'|'||p_de, p_rama||'|'||nuevo)
   where asociacion_id = a and (p_rama||'|'||p_de) = any(grupos);
end $$;
revoke all on function public.sel_renombrar_grupo(text,text,text) from public, anon;
grant execute on function public.sel_renombrar_grupo(text,text,text) to authenticated;

-- realtime: que lo que carga otro aparezca solo
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='sel_torneos') then
    alter publication supabase_realtime add table public.sel_torneos;
  end if;
exception when undefined_object then null; end $$;

-- demo con datos inventados: un torneo de Damas Sub-16 en cada asociación demo
insert into public.sel_torneos (asociacion_id, rama, categoria, creado_por, datos)
select a.id, 'D', 'Sub-16', 'demo', jsonb_build_object(
  'nombre', 'Argentino Sub-16 Damas 2027',
  'sede', 'Ciudad Demo', 'desde', '2027-03-18', 'hasta', '2027-03-21', 'cah', '',
  'yo', coalesce(a.ciudad, 'Nosotros'),
  'lista', '[]'::jsonb, 'staff', '[]'::jsonb,
  'rivales', jsonb_build_array(
    jsonb_build_object('id','r1','nombre','Río Claro','prov','Demo Norte','colores','Rojo y blanco',
      'fort','Presión alta muy ordenada. Salida rápida por la derecha.','deb','Les cuesta defender los cambios de frente. Arquera floja en mano a mano.',
      'clave','La 10 (volante central) arma todo el juego. La 7 es la goleadora.','corners','Arrastre directo al palo izquierdo; una variante con pase a la derecha.','notas','Ganaron 2 de 3 amistosos este año.','videos',jsonb_build_array('https://example.com/video-demo-rio-claro')),
    jsonb_build_object('id','r2','nombre','Valle Verde','prov','Demo Sur','colores','Verde','fort','Muy físicas, ganan las divididas.','deb','Defensa lenta a la espalda.','clave','','corners','','notas','','videos','[]'::jsonb),
    jsonb_build_object('id','r3','nombre','Puerto Azul','prov','Demo Este','colores','Azul y amarillo','fort','','deb','','clave','','corners','','notas','','videos','[]'::jsonb)),
  'partidos', jsonb_build_array(
    jsonb_build_object('id','p1','fecha','2027-03-18','hora','10:00','cancha','Cancha 1','zona','Zona A','loc','yo','vis','r1','gl',2,'gv',1,'eval','{}'::jsonb),
    jsonb_build_object('id','p2','fecha','2027-03-18','hora','12:00','cancha','Cancha 2','zona','Zona A','loc','r2','vis','r3','gl',0,'gv',0,'eval','{}'::jsonb),
    jsonb_build_object('id','p3','fecha','2027-03-19','hora','11:30','cancha','Cancha 1','zona','Zona A','loc','r2','vis','yo','gl',null,'gv',null,'eval','{}'::jsonb),
    jsonb_build_object('id','p4','fecha','2027-03-19','hora','15:00','cancha','Cancha 2','zona','Zona A','loc','r3','vis','r1','gl',null,'gv',null,'eval','{}'::jsonb),
    jsonb_build_object('id','p5','fecha','2027-03-20','hora','09:30','cancha','Cancha 1','zona','Zona A','loc','yo','vis','r3','gl',null,'gv',null,'eval','{}'::jsonb),
    jsonb_build_object('id','p6','fecha','2027-03-20','hora','11:00','cancha','Cancha 2','zona','Zona A','loc','r1','vis','r2','gl',null,'gv',null,'eval','{}'::jsonb))
)
from public.asociaciones a
where a.id in ('salta','amhsc')
  and not exists (select 1 from public.sel_torneos t where t.asociacion_id = a.id and t.creado_por = 'demo');

-- evaluaciones inventadas del primer partido para las seleccionadas
update public.sel_torneos t set datos = jsonb_set(t.datos, '{partidos,0,eval}', coalesce((
  select jsonb_object_agg(j.id::text, jsonb_build_object('n', jsonb_build_object(
           'Técnica', 6 + (abs(hashtext(j.id::text)) % 4), 'Táctica', 5 + (abs(hashtext(j.id::text||'t')) % 5),
           'Física', 6 + (abs(hashtext(j.id::text||'f')) % 4), 'Actitud', 7 + (abs(hashtext(j.id::text||'a')) % 4)), 'c', ''))
  from public.sel_jugadores j where j.asociacion_id = t.asociacion_id and j.rama = 'D' and j.categoria = 'Sub-16' and j.estado = 'Seleccionado'), '{}'::jsonb))
where t.creado_por = 'demo' and t.datos->'partidos'->0->'eval' = '{}'::jsonb;
