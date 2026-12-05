-- Comunicación: convocatorias en PDF (se guardan los datos; el PDF se arma en el navegador)
create table if not exists public.sel_convocatorias (
  id uuid primary key default gen_random_uuid(),
  asociacion_id text not null default privado.mi_asociacion() references public.asociaciones(id),
  rama text not null check (rama in ('D','C')),
  categoria text not null,
  datos jsonb not null default '{}',
  creado_por text default privado.sel_mi_email(),
  creado timestamptz not null default now(),
  editado timestamptz not null default now()
);
create index if not exists sel_convocatorias_asoc on public.sel_convocatorias(asociacion_id, rama, categoria);
alter table public.sel_convocatorias enable row level security;

drop policy if exists "conv ver" on public.sel_convocatorias;
create policy "conv ver" on public.sel_convocatorias for select to authenticated
  using (asociacion_id = privado.mi_asociacion() and privado.sel_staff() and privado.sel_ve_grupos(array[rama||'|'||categoria]));
drop policy if exists "conv crear" on public.sel_convocatorias;
create policy "conv crear" on public.sel_convocatorias for insert to authenticated
  with check (asociacion_id = privado.mi_asociacion() and privado.sel_edita_grupos(array[rama||'|'||categoria]));
drop policy if exists "conv editar" on public.sel_convocatorias;
create policy "conv editar" on public.sel_convocatorias for update to authenticated
  using (asociacion_id = privado.mi_asociacion() and privado.sel_edita_grupos(array[rama||'|'||categoria]))
  with check (asociacion_id = privado.mi_asociacion() and privado.sel_edita_grupos(array[rama||'|'||categoria]));
drop policy if exists "conv borrar" on public.sel_convocatorias;
create policy "conv borrar" on public.sel_convocatorias for delete to authenticated
  using (asociacion_id = privado.mi_asociacion() and privado.sel_edita_grupos(array[rama||'|'||categoria]));

create or replace function privado.sel_conv_editado() returns trigger language plpgsql as $$
begin new.editado := now(); new.asociacion_id := coalesce(old.asociacion_id, new.asociacion_id); return new; end $$;
drop trigger if exists sel_conv_editado on public.sel_convocatorias;
create trigger sel_conv_editado before update on public.sel_convocatorias for each row execute function privado.sel_conv_editado();
