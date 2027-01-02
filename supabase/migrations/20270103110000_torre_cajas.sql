-- La torre de cajas: otro minijuego de la tirada, sin final (1 LP por caja; `max_puntos` es solo contra trampas). Entra en
-- el reparto del día siguiente (ver 20270103100000_rotacion_minijuegos.sql). Publicar antes la web.
-- Contrato con el navegador: src/components/juegos/liga.ts

insert into public.minijuegos (id, titulo, max_puntos, libre, disponible, orden) values
	('torre-cajas', 'La torre de cajas', 100, false, true, 13);

-- Igual que en 20270103100000_rotacion_minijuegos.sql, con la marca de la torre
create or replace function privado.contador_tope(cosa text) returns integer
language sql immutable
set search_path = ''
as $$
	select case
		when cosa in ('caida', 'scratch', 'baile', 'insulto', 'ingles', 'brindis') then 1000
		when cosa in ('marca-memory-cromos', 'marca-golpea-rana', 'marca-adivina-cromo', 'marca-conga-catan', 'marca-rana-voladora',
			'marca-rana-calle', 'marca-tira-cana', 'marca-quien-lo-dijo', 'marca-torre-cajas') then 50
	end
$$;
revoke all on function privado.contador_tope(text) from public, anon, authenticated;
