-- Ruleta con varias apuestas en el mismo giro (negro y par, tres números…). Es una función nueva: `girar_ruleta`, de una
-- sola apuesta, se queda para quien tenga abierta la web anterior.
-- apuestas: [{"apuesta": "negro", "cantidad": 5}, {"apuesta": "numero", "numero": 7, "cantidad": 1}, …], con las mismas
-- apuestas y pagos que `girar_ruleta`. El máximo es por apuesta (10, o 100 en la mesa VIP; 1 a cada número), no se puede
-- repetir ninguna y entre todas no pueden pasar de los LP que se tienen.
-- Errores: 'sesion', 'sin-equipo', 'apuesta-invalida', 'sin-puntos', 'liga-sin-abrir', 'liga-cerrada'.

create function privado.gana_ruleta(apuesta text, numero integer, casilla integer) returns boolean
language sql immutable
set search_path = ''
as $$
	select case gana_ruleta.apuesta
		when 'numero' then casilla = gana_ruleta.numero
		when 'rojo' then casilla in (1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36)
		when 'negro' then casilla not in (67, 1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36)
		when 'par' then casilla <> 67 and casilla % 2 = 0
		when 'impar' then casilla <> 67 and casilla % 2 = 1
		when 'd1' then casilla between 1 and 12
		when 'd2' then casilla between 13 and 24
		when 'd3' then casilla between 25 and 36
		else false
	end
$$;

create function public.girar_ruleta_combinada(clave text, apuestas jsonb) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	j public.liga_jugadores := privado.jugador(clave, true);
	a record;
	vistas text[] := '{}';
	total integer := 0;
	casilla integer;
	ganancia integer := 0;
	acierta boolean := false;
	pleno boolean := false;
begin
	perform privado.exigir_liga_abierta();
	-- 7 apuestas sencillas y 37 números: no hay más
	if apuestas is null or jsonb_typeof(apuestas) <> 'array' or jsonb_array_length(apuestas) not between 1 and 44 then
		raise exception 'apuesta-invalida' using errcode = 'P0001';
	end if;

	for a in select x.apuesta, x.numero, x.cantidad from jsonb_to_recordset(apuestas) as x(apuesta text, numero integer, cantidad integer) loop
		if a.apuesta is null or a.apuesta not in ('rojo', 'negro', 'par', 'impar', 'd1', 'd2', 'd3', 'numero')
			or (a.apuesta = 'numero' and (a.numero is null or not (a.numero between 1 and 36 or a.numero = 67)
				or a.cantidad > privado.liga_ajuste('apuesta_maxima_numero')::integer))
			or (a.apuesta <> 'numero' and a.numero is not null)
			or concat(a.apuesta, a.numero) = any (vistas) then
			raise exception 'apuesta-invalida' using errcode = 'P0001';
		end if;
		perform privado.validar_apuesta(j, a.cantidad);
		vistas := vistas || concat(a.apuesta, a.numero);
		total := total + a.cantidad;
	end loop;
	if total > privado.puntos(j.invitado_id) then
		raise exception 'sin-puntos' using errcode = 'P0001';
	end if;

	casilla := privado.azar(37);
	if casilla = 0 then casilla := 67; end if;

	for a in select x.apuesta, x.numero, x.cantidad from jsonb_to_recordset(apuestas) as x(apuesta text, numero integer, cantidad integer) loop
		if privado.gana_ruleta(a.apuesta, a.numero, casilla) then
			acierta := true;
			pleno := pleno or a.apuesta = 'numero';
			ganancia := ganancia + a.cantidad * case when a.apuesta = 'numero' then 35 when a.apuesta in ('d1', 'd2', 'd3') then 2 else 1 end;
		else
			ganancia := ganancia - a.cantidad;
		end if;
	end loop;

	-- Un solo movimiento por giro. Si ha acertado un número se guarda como una apuesta a ese número, que es lo que miran
	-- privado.revisar_acabados() (la carta Six Seven) y los plenos de privado.v_logros.
	insert into public.liga_movimientos (invitado_id, dia, tipo, minijuego, puntos, detalle)
	values (j.invitado_id, privado.hoy(), 'casino', 'ruleta-casino', ganancia, jsonb_build_object(
		'apuesta', case when pleno then 'numero' else 'combinada' end,
		'numero', case when pleno then casilla end,
		'cantidad', total, 'casilla', casilla, 'apuestas', apuestas));

	return jsonb_build_object('casilla', casilla, 'gana', acierta, 'neto', ganancia, 'puntos', privado.puntos(j.invitado_id));
end;
$$;

revoke all on function privado.gana_ruleta(text, integer, integer) from public, anon, authenticated;
revoke all on function public.girar_ruleta_combinada(text, jsonb) from public, anon, authenticated;
grant execute on function public.girar_ruleta_combinada(text, jsonb) to anon, authenticated;
