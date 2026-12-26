-- Pegatina Paparazzi: basta con etiquetar o mencionar a 3 personas distintas (antes, 10).
-- Las reglas, en 20261226200000_pegatina_paparazzi.sql y 20261226230000_menciones.sql.
-- Contrato con el navegador: el texto de la pegatina en src/components/cromos/pegatinas.ts

create or replace function privado.paparazzi_minimo() returns integer
language sql immutable
set search_path = ''
as $$ select 3 $$;

-- Los que ya llegan con el mínimo nuevo (el disparador solo mira al etiquetar o mencionar)
insert into public.invitado_pegatinas (invitado_id, pegatina)
select x.puesta_por, 'paparazzi'
from (
	select t.puesta_por, t.invitado_id from public.fiesta_etiquetas t
	union
	select m.puesta_por, m.invitado_id from public.fiesta_menciones m
) x
where x.puesta_por is not null and x.invitado_id <> x.puesta_por
group by x.puesta_por
having count(distinct x.invitado_id) >= privado.paparazzi_minimo()
on conflict do nothing;
