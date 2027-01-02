-- Tres minijuegos más de la tirada, sin final (`max_puntos` es solo contra trampas): El portero de la fiesta, Junta las
-- copas y Esquiva la Q. Entran en el reparto del día siguiente (ver 20270103100000_rotacion_minijuegos.sql).
-- Publicar antes la web.
-- Contrato con el navegador: src/components/juegos/liga.ts

insert into public.minijuegos (id, titulo, max_puntos, libre, disponible, orden) values
	('portero', 'El portero de la fiesta', 100, false, true, 13),
	('junta-copas', 'Junta las copas', 100, false, true, 14),
	('esquiva-q', 'Esquiva la Q', 100, false, true, 15);

-- Igual que en 20270103110000_torre_cajas.sql, con las marcas de los tres
create or replace function privado.contador_tope(cosa text) returns integer
language sql immutable
set search_path = ''
as $$
	select case
		when cosa in ('caida', 'scratch', 'baile', 'insulto', 'ingles', 'brindis') then 1000
		when cosa in ('marca-memory-cromos', 'marca-golpea-rana', 'marca-adivina-cromo', 'marca-conga-catan', 'marca-rana-voladora',
			'marca-rana-calle', 'marca-tira-cana', 'marca-torre-cajas', 'marca-portero', 'marca-junta-copas', 'marca-esquiva-q') then 50
	end
$$;
revoke all on function privado.contador_tope(text) from public, anon, authenticated;
