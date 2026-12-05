-- Entrenamientos: tipo Amistoso, descripción y rival (carga como en la app de clubes)
alter table public.sel_entrenamientos add column if not exists descripcion text;
alter table public.sel_entrenamientos add column if not exists rival text;
do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'public.sel_entrenamientos'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%tipo%' loop
    execute format('alter table public.sel_entrenamientos drop constraint %I', c);
  end loop;
end $$;
alter table public.sel_entrenamientos add constraint sel_entrenamientos_tipo_check check (tipo in ('Entrenamiento','Amistoso','Concentración'));
