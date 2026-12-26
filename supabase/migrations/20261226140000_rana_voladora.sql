-- La rana voladora (a la izquierda del Ranking en la isla) y las fichas repartidas para que los seis juegos de la
-- tirada salgan igual: cada uno, 5 de las 36 combinaciones de dos dados, y el diablillo (el 7), 6. Ya no hay números
-- sin juego, así que solo se repite la tirada si sale un juego que ya ha tocado ese día.
--   6 → Golpea la rana · 8 → Memory · 2 y 5 → La conga · 3 y 10 → Wordle · 9 y 12 → Adivina · 4 y 11 → Rana voladora
-- Al salir más juegos y menos diablillos se suman más LP: Gran Maestro sube a 950 y Maestro a 700.
-- Contrato con el navegador: src/components/juegos/liga.ts

-- ───────────────────────── Fichas ─────────────────────────

-- Un juego puede tener varias fichas. Que dos juegos no compartan número no lo comprueba la base: cuidado al editarlas.
alter table public.minijuegos add column numeros integer[] not null default '{}'
	check (numeros <@ array[2, 3, 4, 5, 6, 8, 9, 10, 11, 12]);
alter table public.minijuegos drop column numero;

insert into public.minijuegos (id, titulo, max_puntos, libre, disponible, orden) values
	('rana-voladora', 'La rana voladora', 30, false, true, 8);

update public.minijuegos set numeros = array[6] where id = 'golpea-rana';
update public.minijuegos set numeros = array[8] where id = 'memory-cromos';
update public.minijuegos set numeros = array[2, 5] where id = 'conga-catan';
update public.minijuegos set numeros = array[3, 10] where id = 'wordle-trio';
update public.minijuegos set numeros = array[9, 12] where id = 'adivina-cromo';
update public.minijuegos set numeros = array[4, 11] where id = 'rana-voladora';

-- De arriba abajo, para no chocar con el `unique` de `desde`
update public.rangos set desde = 950 where nombre = 'Gran Maestro';
update public.rangos set desde = 700 where nombre = 'Maestro';

-- ───────────────────────── Funciones ─────────────────────────

-- Igual que en 20261226100000_liga_equilibrio.sql, pero con varias fichas por juego
create or replace function public.tirar_dados(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	j public.liga_jugadores := privado.jugador(clave, true);
	hoy date := privado.hoy();
	tiradas jsonb := '[]'::jsonb;
	a integer;
	b integer;
	juego text;
	perdidos integer;
	hay_wordle boolean;
	estreno boolean;
begin
	perform privado.exigir_liga_abierta();
	if (select count(*) from public.liga_tiradas t where t.invitado_id = j.invitado_id and t.dia = hoy) >= privado.tiradas_del_dia(hoy) then
		raise exception 'sin-tiradas' using errcode = 'P0001';
	end if;
	hay_wordle := privado.wordle_palabra(hoy) is not null;

	estreno := not exists (select 1 from public.liga_tiradas t where t.invitado_id = j.invitado_id);

	for i in 1..200 loop
		a := 1 + privado.azar(6);
		b := 1 + privado.azar(6);
		-- En la primera tirada de cada uno no hay diablillo: el 7 ni se enseña, se vuelve a tirar
		continue when estreno and a + b = 7;
		tiradas := tiradas || jsonb_build_object('a', a, 'b', b, 'suma', a + b);

		if a + b = 7 then
			perdidos := least(privado.liga_ajuste('penalizacion_diablo')::integer, privado.puntos(j.invitado_id));
			insert into public.liga_tiradas (invitado_id, dia, dados, resultado) values (j.invitado_id, hoy, tiradas, 'diablo');
			if perdidos > 0 then
				insert into public.liga_movimientos (invitado_id, dia, tipo, puntos) values (j.invitado_id, hoy, 'diablo', -perdidos);
			end if;
			return jsonb_build_object('tipo', 'diablo', 'perdidos', perdidos, 'tiradas', tiradas);
		end if;

		select m.id into juego from public.minijuegos m
		where a + b = any (m.numeros) and m.disponible and not m.libre
			and (m.id <> 'wordle-trio' or hay_wordle)
			and m.id not in (select t.resultado from public.liga_tiradas t where t.invitado_id = j.invitado_id and t.dia = hoy);
		if juego is not null then
			insert into public.liga_tiradas (invitado_id, dia, dados, resultado) values (j.invitado_id, hoy, tiradas, juego);
			return jsonb_build_object('tipo', 'juego', 'juego', juego, 'tiradas', tiradas);
		end if;
	end loop;
	raise exception 'sin-juegos' using errcode = 'P0001';
end;
$$;

-- Igual que en 20261118200100_liga.sql, pero con `numeros` en vez de `numero`
create or replace function public.config_liga(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.invitado_de_clave(clave);
	return jsonb_build_object(
		'ajustes', privado.ajuste('liga'),
		'cierre', privado.ajuste('liga_cierre'),
		'minijuegos', (select jsonb_agg(jsonb_build_object('id', id, 'titulo', titulo, 'maxPuntos', max_puntos,
			'numeros', numeros, 'libre', libre, 'disponible', disponible) order by orden) from public.minijuegos),
		'rangos', (select jsonb_agg(privado.rango_json(r) order by r.desde) from public.rangos r)
	);
end;
$$;
