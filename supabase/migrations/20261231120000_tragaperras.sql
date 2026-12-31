-- La tragaperras: tercer juego de casino (libre: sin tirada ni límite diario, se apuestan LP propios).
-- Tres rodillos independientes de 10 posiciones: cerveza 4, cigarro 3, rana 2 y 67 1. Solo hay premio con los tres
-- iguales, y se cobra la apuesta multiplicada: ×5, ×10, ×25 y ×67. En frío devuelve el 85,7 %.
-- Máquina caliente: es la misma para todos, y cada tirada desde el último triple 67 suma diez millonésimas a la
-- probabilidad de sacarlo, hasta 200 tiradas (de 0,1 % a 0,3 %). Aun así la banca gana
-- (devuelve el 98,9 % como mucho).
-- Como el premio gordo paga mucho, solo se apuesta 1, 2 o 5 LP (tampoco en la mesa VIP).
-- Contrato con el navegador: `girarTragaperras` en src/components/juegos/liga.ts

insert into public.minijuegos (id, titulo, max_puntos, libre, disponible, orden) values
	('tragaperras', 'Tragaperras', 0, true, true, 9);

-- Errores: 'sesion', 'sin-equipo', 'apuesta-invalida', 'sin-puntos', 'liga-sin-abrir', 'liga-cerrada'.
create function public.girar_tragaperras(clave text, cantidad integer) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	j public.liga_jugadores := privado.jugador(clave, true);
	-- Cada símbolo, tantas veces como pesa
	tira text[] := array['cerveza', 'cerveza', 'cerveza', 'cerveza', 'tabaco', 'tabaco', 'tabaco', 'rana', 'rana', '67'];
	a text;
	b text;
	c text;
	gana boolean;
	ganancia integer;
	calor integer;
begin
	perform privado.validar_apuesta(j, cantidad);
	if cantidad not in (1, 2, 5) then
		raise exception 'apuesta-invalida' using errcode = 'P0001';
	end if;

	-- Las tiradas de todos desde el último triple 67 (no hace falta guardar un contador aparte)
	select least(count(*), 200) into calor from public.liga_movimientos m
	where m.tipo = 'casino' and m.minijuego = 'tragaperras' and m.id > coalesce((
		select max(g.id) from public.liga_movimientos g
		where g.tipo = 'casino' and g.minijuego = 'tragaperras' and g.detalle -> 'rodillos' = '["67", "67", "67"]'::jsonb
	), 0);

	-- El extra por estar caliente: 10 × `calor` entre un millón de que salga el triple 67 directamente
	if privado.azar(1000000) < calor * 10 then
		a := '67';
		b := '67';
		c := '67';
	else
		a := tira[1 + privado.azar(10)];
		b := tira[1 + privado.azar(10)];
		c := tira[1 + privado.azar(10)];
	end if;
	gana := a = b and b = c;
	ganancia := case
		when not gana then -cantidad
		else cantidad * (case a when 'cerveza' then 5 when 'tabaco' then 10 when 'rana' then 25 else 67 end - 1)
	end;

	insert into public.liga_movimientos (invitado_id, dia, tipo, minijuego, puntos, detalle)
	values (j.invitado_id, privado.hoy(), 'casino', 'tragaperras', ganancia,
		jsonb_build_object('cantidad', cantidad, 'rodillos', jsonb_build_array(a, b, c)));

	-- `caliente`: a partir de media temperatura lo avisa el crupier
	return jsonb_build_object('rodillos', jsonb_build_array(a, b, c), 'gana', gana, 'neto', ganancia, 'puntos', privado.puntos(j.invitado_id),
		'caliente', calor >= 100 and not (gana and a = '67'));
end;
$$;

-- Supabase da EXECUTE a anon en cada función nueva de `public`: se quita y se da explícitamente.
revoke all on function public.girar_tragaperras(text, integer) from public, anon, authenticated;
grant execute on function public.girar_tragaperras(text, integer) to anon, authenticated;
