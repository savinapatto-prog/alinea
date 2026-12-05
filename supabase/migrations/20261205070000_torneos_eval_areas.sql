-- Evaluaciones por partido: ofensivo, defensivo, actitudinal (1 a 3), disciplinario (0 a 3) y tiempo de juego (0 a 100 %).
-- Solo cambia la demo (datos inventados): pasa las notas viejas de 1 a 10 al formato nuevo.
update public.sel_torneos t set datos = jsonb_set(t.datos, '{partidos,0,eval}', coalesce((
  select jsonb_object_agg(k, jsonb_build_object(
    'of',  1 + (abs(hashtext(k||'o')) % 3),
    'def', 1 + (abs(hashtext(k||'d')) % 3),
    'act', 1 + (abs(hashtext(k||'a')) % 3),
    'dis', (array[3,3,3,2,3,1])[1 + abs(hashtext(k||'s')) % 6],
    'min', (array[100,75,100,50,25,75])[1 + abs(hashtext(k||'m')) % 6]))
  from jsonb_object_keys(t.datos->'partidos'->0->'eval') k), '{}'::jsonb))
where t.creado_por = 'demo' and exists (select 1 from jsonb_each(t.datos->'partidos'->0->'eval') e where e.value ? 'n');
