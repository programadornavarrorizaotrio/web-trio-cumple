-- Separar en el blackjack: con dos cartas del mismo número, la mano se parte en dos y se apuesta otra vez lo mismo en la
-- segunda. Una sola vez por mano, sin doblar después; el 21 de una mano separada paga 1 a 1 y los ases reciben una sola
-- carta cada uno. Compatible con la web anterior: solo añade datos a la respuesta.

-- `jugador2`: la segunda mano, si ha separado (`apuesta` es entonces la suma de las dos). `activa`: la que se está jugando.
alter table public.casino_manos
	add column jugador2 jsonb,
	add column activa smallint not null default 1 check (activa in (1, 2));

create function privado.puede_separar(m public.casino_manos) returns boolean
language sql immutable
set search_path = ''
as $$
	select m.estado = 'en-juego' and not m.doblada and m.jugador2 is null and jsonb_array_length(m.jugador) = 2
		and m.jugador -> 0 ->> 'rango' = m.jugador -> 1 ->> 'rango'
$$;

-- Igual que en 20261118200100_liga.sql, con la segunda mano
create or replace function privado.mano_json(m public.casino_manos, puntos integer) returns jsonb
language sql stable
set search_path = ''
as $$
	select jsonb_build_object(
		'id', m.id,
		'apuesta', m.apuesta,
		'jugador', m.jugador,
		'jugador2', m.jugador2,
		'activa', m.activa,
		'banca', case when m.estado = 'terminada' then m.banca else jsonb_build_array(m.banca -> 0) end,
		'estado', m.estado,
		'neto', m.neto,
		'puedeDoblar', m.estado = 'en-juego' and not m.doblada and m.jugador2 is null and jsonb_array_length(m.jugador) = 2,
		'puedeSeparar', privado.puede_separar(m),
		'puntos', puntos
	)
$$;

-- Igual que en 20261118200100_liga.sql, y si ha separado compara las dos manos con la misma banca (`pasado` no se usa)
create or replace function privado.resolver_mano(m public.casino_manos, pasado boolean) returns public.casino_manos
language plpgsql
set search_path = ''
as $$
declare
	mia integer := privado.valor_mano(m.jugador);
	segunda integer;
	suya integer;
	ganancia integer;
	roba boolean;
begin
	if m.jugador2 is not null then
		segunda := privado.valor_mano(m.jugador2);
		roba := mia <= 21 or segunda <= 21;
	else
		roba := not pasado and not privado.es_blackjack(m.jugador);
	end if;
	if roba then
		while privado.valor_mano(m.banca) < 17 loop
			m.banca := m.banca || jsonb_build_array(privado.carta());
		end loop;
	end if;
	suya := privado.valor_mano(m.banca);

	if m.jugador2 is not null then
		select sum(case
			when v > 21 then -1
			when suya > 21 or v > suya then 1
			when v < suya then -1
			else 0
		end) * (m.apuesta / 2) into ganancia
		from unnest(array[mia, segunda]) v;
	else
		ganancia := case
			when pasado then -m.apuesta
			when privado.es_blackjack(m.jugador) and privado.es_blackjack(m.banca) then 0
			when privado.es_blackjack(m.jugador) then floor(m.apuesta * 1.5)::integer
			when privado.es_blackjack(m.banca) then -m.apuesta
			when suya > 21 then m.apuesta
			when mia > suya then m.apuesta
			when mia < suya then -m.apuesta
			else 0
		end;
	end if;

	update public.casino_manos
	set banca = m.banca, estado = 'terminada', neto = ganancia, terminada_en = now()
	where id = m.id
	returning * into m;

	-- Al repartir (y al doblar o separar) ya se descontó la apuesta: se devuelve lo apostado más la ganancia
	if m.apuesta + ganancia > 0 then
		insert into public.liga_movimientos (invitado_id, dia, tipo, minijuego, puntos, detalle)
		values (m.invitado_id, privado.hoy(), 'casino', 'blackjack', m.apuesta + ganancia, jsonb_build_object('mano', m.id, 'neto', ganancia));
	end if;
	return m;
end;
$$;

-- Ha terminado la mano activa de una separada: se pasa a la segunda o, si ya no queda nada que jugar, se resuelve
create function privado.avanzar_separada(m public.casino_manos) returns public.casino_manos
language plpgsql
set search_path = ''
as $$
begin
	if m.activa = 1 then
		update public.casino_manos set activa = 2 where id = m.id returning * into m;
		if privado.valor_mano(m.jugador2) < 21 then
			return m;
		end if;
	end if;
	return privado.resolver_mano(m, false);
end;
$$;

-- Igual que en 20261118200100_liga.sql, con 'separar'.
-- Errores: 'sesion', 'sin-equipo', 'sin-mano', 'accion-invalida', 'sin-puntos'.
create or replace function public.blackjack_jugar(clave text, accion text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	j public.liga_jugadores := privado.jugador(clave, true);
	m public.casino_manos;
	total integer;
begin
	select * into m from public.casino_manos c where c.invitado_id = j.invitado_id and c.estado = 'en-juego' for update;
	if not found then
		raise exception 'sin-mano' using errcode = 'P0001';
	end if;

	if accion = 'pedir' and m.jugador2 is not null then
		if m.activa = 1 then
			update public.casino_manos set jugador = jugador || jsonb_build_array(privado.carta()) where id = m.id returning * into m;
			total := privado.valor_mano(m.jugador);
		else
			update public.casino_manos set jugador2 = jugador2 || jsonb_build_array(privado.carta()) where id = m.id returning * into m;
			total := privado.valor_mano(m.jugador2);
		end if;
		if total >= 21 then
			m := privado.avanzar_separada(m);
		end if;
	elsif accion = 'pedir' then
		update public.casino_manos set jugador = jugador || jsonb_build_array(privado.carta()) where id = m.id returning * into m;
		total := privado.valor_mano(m.jugador);
		if total >= 21 then
			m := privado.resolver_mano(m, total > 21);
		end if;
	elsif accion = 'plantarse' then
		if m.jugador2 is not null then
			m := privado.avanzar_separada(m);
		else
			m := privado.resolver_mano(m, false);
		end if;
	elsif accion in ('doblar', 'separar') then
		if accion = 'doblar' and (m.doblada or m.jugador2 is not null or jsonb_array_length(m.jugador) <> 2)
			or accion = 'separar' and not privado.puede_separar(m) then
			raise exception 'accion-invalida' using errcode = 'P0001';
		end if;
		if m.apuesta > privado.puntos(j.invitado_id) then
			raise exception 'sin-puntos' using errcode = 'P0001';
		end if;
		insert into public.liga_movimientos (invitado_id, dia, tipo, minijuego, puntos, detalle)
		values (j.invitado_id, privado.hoy(), 'casino', 'blackjack', -m.apuesta, jsonb_build_object('mano', m.id, accion, true));

		if accion = 'doblar' then
			update public.casino_manos
			set jugador = jugador || jsonb_build_array(privado.carta()), apuesta = apuesta * 2, doblada = true
			where id = m.id returning * into m;
			m := privado.resolver_mano(m, privado.valor_mano(m.jugador) > 21);
		else
			update public.casino_manos
			set jugador = jsonb_build_array(jugador -> 0, privado.carta()),
				jugador2 = jsonb_build_array(jugador -> 1, privado.carta()),
				apuesta = apuesta * 2
			where id = m.id returning * into m;
			if m.jugador -> 0 ->> 'rango' = 'A' then
				m := privado.resolver_mano(m, false); -- ases: una carta cada uno y a esperar a la banca
			elsif privado.valor_mano(m.jugador) = 21 then
				m := privado.avanzar_separada(m);
			end if;
		end if;
	else
		raise exception 'accion-invalida' using errcode = 'P0001';
	end if;

	return privado.mano_json(m, privado.puntos(j.invitado_id));
end;
$$;

revoke all on function privado.puede_separar(public.casino_manos), privado.avanzar_separada(public.casino_manos) from public, anon, authenticated;

-- La vista de 20270101100000_contador_crupier.sql con dos cambios para las manos separadas: 'veintiuno' mira también la
-- segunda mano, y 'ruina' exige perderlo todo (separando se puede perder y recuperar una parte).
create or replace view privado.v_logros as
select c.cosa as logro, c.invitado_id, sum(c.veces)::integer as veces, max(c.mejor) as mejor, max(c.ultima_en) as ultima
from public.contadores c group by 1, 2
-- Tuenti (lo que se borra deja de contar)
union all
select 'tuenti-mensajes', x.invitado_id, count(*)::integer, null, max(x.creada_en)
from (select e.invitado_id, e.creada_en from public.fiesta_estados e where e.visible
	union all select k.invitado_id, k.creada_en from public.fiesta_comentarios k where k.visible) x group by 2
union all
select 'tuenti-fotos', f.invitado_id, count(*)::integer, null, max(f.creada_en) from public.fiesta_fotos f where f.visible group by 2
union all
select 'tuenti-etiquetas', t.puesta_por, count(*)::integer, null, max(t.creada_en) from public.fiesta_etiquetas t where t.puesta_por is not null group by 2
union all
select 'tuenti-menciones', m.puesta_por, count(*)::integer, null, max(m.creada_en) from public.fiesta_menciones m where m.puesta_por is not null group by 2
-- Minijuegos de la liga: partidas, y las que llegan al máximo de LP
union all
select 'partidas', m.invitado_id, count(*)::integer, max(m.puntos), max(m.created_at) from public.liga_movimientos m where m.tipo = 'partida' group by 2
union all
select 'perfecta-' || m.minijuego, m.invitado_id, count(*)::integer, null, max(m.created_at)
from public.liga_movimientos m join public.minijuegos j on j.id = m.minijuego
where m.tipo = 'partida' and j.max_puntos > 0 and m.puntos >= j.max_puntos group by 1, 2
union all
select 'wordle-acertados', m.invitado_id, count(*)::integer, null, max(m.created_at)
from public.liga_movimientos m where m.tipo = 'partida' and m.minijuego = 'wordle-trio' and m.puntos > 0 group by 2
union all
select 'diablillo', t.invitado_id, count(*)::integer, null, max(t.created_at) from public.liga_tiradas t where t.resultado = 'diablo' group by 2
-- Casino
union all
select 'blackjack', c.invitado_id, count(*)::integer, null, max(c.created_at) from public.casino_manos c where c.estado = 'terminada' group by 2
union all
select 'veintiuno', c.invitado_id, count(*)::integer, null, max(c.terminada_en)
from public.casino_manos c where c.estado = 'terminada' and 21 in (privado.valor_mano(c.jugador), privado.valor_mano(coalesce(c.jugador2, '[]'::jsonb))) group by 2
-- Las veces que el crupier le ha sacado blackjack (21 con dos cartas), también si él tenía otro
union all
select 'crupier-blackjack', c.invitado_id, count(*)::integer, null, max(c.terminada_en)
from public.casino_manos c where c.estado = 'terminada' and privado.es_blackjack(c.banca) group by 2
union all
select 'ruleta', m.invitado_id, count(*)::integer, null, max(m.created_at) from public.liga_movimientos m where m.tipo = 'casino' and m.minijuego = 'ruleta-casino' group by 2
union all
select 'ruleta-pleno', m.invitado_id, count(*)::integer, null, max(m.created_at)
from public.liga_movimientos m where m.tipo = 'casino' and m.minijuego = 'ruleta-casino' and m.detalle ->> 'apuesta' = 'numero' and m.puntos > 0 group by 2
-- Las veces que ha salido el 67 (la casilla de la banca), apostara a lo que apostara
union all
select 'ruleta-67', m.invitado_id, count(*)::integer, null, max(m.created_at)
from public.liga_movimientos m where m.tipo = 'casino' and m.minijuego = 'ruleta-casino' and m.detalle ->> 'casilla' = '67' group by 2
union all
select 'tragaperras', m.invitado_id, count(*)::integer, null, max(m.created_at) from public.liga_movimientos m where m.tipo = 'casino' and m.minijuego = 'tragaperras' group by 2
union all
select 'tragaperras-premio', m.invitado_id, count(*)::integer, null, max(m.created_at)
from public.liga_movimientos m where m.tipo = 'casino' and m.minijuego = 'tragaperras' and m.puntos > 0 group by 2
-- El premio gordo: los tres 67 (`mejor`: lo más que ha ganado con uno)
union all
select 'tragaperras-gordo', m.invitado_id, count(*)::integer, max(m.puntos), max(m.created_at)
from public.liga_movimientos m where m.tipo = 'casino' and m.minijuego = 'tragaperras' and m.detalle -> 'rodillos' = '["67", "67", "67"]'::jsonb group by 2
-- Arruinarse: perder en el casino y quedarse a cero (`mejor`: los LP que se fueron en esa última apuesta). En el blackjack
-- la apuesta se descuenta al repartir, así que solo cuenta si la mano acabó perdida.
union all
select 'ruina', r.invitado_id, count(*)::integer, max(-r.puntos), max(coalesce(c.terminada_en, r.created_at))
from (
	select m.*, sum(m.puntos) over (partition by m.invitado_id order by m.id) as quedan
	from public.liga_movimientos m
) r
left join public.casino_manos c on r.minijuego = 'blackjack' and c.id::text = r.detalle ->> 'mano'
where r.tipo = 'casino' and r.puntos < 0 and r.quedan <= 0 and (r.minijuego <> 'blackjack' or c.neto = -c.apuesta)
group by 2
-- Lo demás
union all
select 'canciones', c.invitado_id, count(*)::integer, null, max(c.created_at) from public.canciones_propuestas c group by 2
union all
select 'sugerencias', s.invitado_id, count(*)::integer, null, max(s.creada_en) from public.sugerencias s group by 2
union all
select 'regalos', r.de, count(*)::integer, null, max(r.creado_en) from public.regalos r group by 2;

revoke all on privado.v_logros from public, anon, authenticated;
