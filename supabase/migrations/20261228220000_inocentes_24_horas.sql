-- El día de los Inocentes dura 24 horas desde que salieron las inocentadas: del 28 de diciembre a las 0:00 al 29 a
-- las 17:00, hora de Madrid (antes, …_ideas_e_inocentes.sql lo alargaba el 29 entero).
-- Contrato con el navegador: esInocentes en src/components/cromos/acabados.ts tiene que decir lo mismo.

create or replace function privado.es_inocentes() returns boolean
language sql stable
set search_path = ''
as $$
	select now() >= timestamptz '2026-12-28 00:00 Europe/Madrid'
		and now() < timestamptz '2026-12-29 17:00 Europe/Madrid'
$$;

revoke all on function privado.es_inocentes() from public, anon, authenticated;
