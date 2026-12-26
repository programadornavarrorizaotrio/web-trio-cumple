-- La liga se equilibra antes de abrir (1 de enero de 2027):
--   · Apertura: hasta `liga_apertura` el servidor no deja tirar, jugar ni apostar (antes solo lo tapaba la web).
--   · Rangos: Gran Maestro es la meta de quien juega casi todos los días. A Challenger no se llega sin el casino:
--     con 30 LP en las 75 tiradas de la temporada y sin diablillos se harían 2250, y pide 2500.
--   · Casino: a un número, 1 LP como mucho (paga 35 a 1). Desde Gran Maestro se abre la mesa VIP, con apuestas de
--     hasta 100. Sigue sin haber límite diario.
--   · Marcador por equipos: la media de quienes han jugado alguna partida, no la suma (los equipos no son iguales).
--   · Wordle: puntos según el intento 30, 30, 26, 22, 18, 12 (daba bastante menos que los demás juegos).
--   · La primera tirada de cada uno nunca es el diablillo.
--   · `empezar_partida`: recargar la página a media partida deja repetirla una vez, no las que se quiera.
-- Contrato con el navegador: src/components/juegos/liga.ts

-- ───────────────────────── Configuración ─────────────────────────

insert into public.ajustes (clave, valor, descripcion) values
	('liga_apertura', to_jsonb('2027-01-01T00:00:00+01:00'::text), 'Apertura de la liga (ABREN en src/components/juegos/apertura.ts)');

update public.ajustes
set valor = valor || jsonb_build_object(
		'apuesta_maxima_numero', 1,
		'apuesta_maxima_vip', 100,
		'fichas_vip', jsonb_build_array(50, 100),
		'rango_vip', 'Gran Maestro',
		'reintentos_partida', 1),
	updated_at = now()
where clave = 'liga';

-- De arriba abajo, para no chocar con el `unique` de `desde`
update public.rangos set desde = 2500 where nombre = 'Challenger';
update public.rangos set desde = 850 where nombre = 'Gran Maestro';
update public.rangos set desde = 640 where nombre = 'Maestro';
update public.rangos set desde = 470 where nombre = 'Diamante';
update public.rangos set desde = 350 where nombre = 'Esmeralda';
update public.rangos set desde = 240 where nombre = 'Platino';
update public.rangos set desde = 150 where nombre = 'Oro';
update public.rangos set desde = 80 where nombre = 'Plata';
update public.rangos set desde = 30 where nombre = 'Bronce';

-- Veces que se ha empezado cada partida del día (la primera y los reintentos)
create table public.liga_partidas_empezadas (
	invitado_id uuid not null references public.invitados (id) on delete cascade,
	dia date not null,
	minijuego text not null references public.minijuegos (id),
	veces integer not null default 1,
	primary key (invitado_id, dia, minijuego)
);
alter table public.liga_partidas_empezadas enable row level security;
revoke all on table public.liga_partidas_empezadas from anon, authenticated;

-- ───────────────────────── Apertura ─────────────────────────

-- Errores: 'liga-sin-abrir', 'liga-cerrada'
create or replace function privado.exigir_liga_abierta() returns void
language plpgsql stable
set search_path = ''
as $$
begin
	if now() < (privado.ajuste('liga_apertura') #>> '{}')::timestamptz then
		raise exception 'liga-sin-abrir' using errcode = 'P0001';
	end if;
	if privado.liga_cerrada() then
		raise exception 'liga-cerrada' using errcode = 'P0001';
	end if;
end;
$$;

-- ───────────────────────── Equipos ─────────────────────────

-- `puntos` es la media (con un decimal) de los que han jugado al menos una partida; `miembros`, todos los del
-- equipo, y `activos`, los que cuentan. Cambia el tipo de lo que devuelve, así que hay que crearla de nuevo.
drop function privado.marcador();
create function privado.marcador()
returns table (equipo text, puntos numeric, miembros integer, activos integer)
language sql stable
set search_path = ''
as $$
	select e.equipo,
		coalesce(round(avg(c.puntos) filter (where c.activo), 1), 0),
		count(c.invitado_id)::integer,
		(count(*) filter (where c.activo))::integer
	from (values ('pencho'), ('fran'), ('juan')) as e (equipo)
	left join (
		select x.invitado_id, x.equipo, x.puntos,
			exists (select 1 from public.liga_movimientos m where m.invitado_id = x.invitado_id and m.tipo = 'partida') as activo
		from privado.clasificacion() x
	) c on c.equipo = e.equipo
	group by e.equipo
	order by 2 desc, 1
$$;

create or replace function public.marcador_equipos(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.invitado_de_clave(clave);
	return (select jsonb_agg(jsonb_build_object('equipo', m.equipo, 'puntos', m.puntos, 'miembros', m.miembros, 'activos', m.activos)) from privado.marcador() m);
end;
$$;

-- ───────────────────────── Tirada y partidas ─────────────────────────

-- Igual que en 20261122100000_wordle.sql, pero la primera tirada de cada uno no puede ser el diablillo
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
		where m.numero = a + b and m.disponible and not m.libre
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

create or replace function privado.wordle_puntos(n integer) returns integer
language sql immutable
set search_path = ''
as $$ select coalesce((array[30, 30, 26, 22, 18, 12])[n], 0) $$;

-- Se llama al pulsar Jugar en los minijuegos que puntúa el navegador. Devuelve si se puede jugar: al agotar los
-- reintentos la partida queda apuntada con 0 LP. Errores: 'sesion', 'sin-equipo', 'no-asignado', 'ya-jugado',
-- 'liga-sin-abrir', 'liga-cerrada'.
create function public.empezar_partida(clave text, minijuego text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	j public.liga_jugadores := privado.jugador(clave, true);
	hoy date := privado.hoy();
	maximo integer := 1 + privado.liga_ajuste('reintentos_partida')::integer;
	van integer;
begin
	perform privado.exigir_liga_abierta();
	if not exists (select 1 from public.minijuegos m where m.id = empezar_partida.minijuego and not m.libre and not m.servidor)
		or not exists (select 1 from public.liga_tiradas t
			where t.invitado_id = j.invitado_id and t.dia = hoy and t.resultado = empezar_partida.minijuego) then
		raise exception 'no-asignado' using errcode = 'P0001';
	end if;
	if exists (select 1 from public.liga_movimientos m
		where m.invitado_id = j.invitado_id and m.dia = hoy and m.tipo = 'partida' and m.minijuego = empezar_partida.minijuego) then
		raise exception 'ya-jugado' using errcode = 'P0001';
	end if;

	select e.veces into van from public.liga_partidas_empezadas e
	where e.invitado_id = j.invitado_id and e.dia = hoy and e.minijuego = empezar_partida.minijuego;
	van := coalesce(van, 0);
	if van >= maximo then
		insert into public.liga_movimientos (invitado_id, dia, tipo, minijuego, puntos, detalle)
		values (j.invitado_id, hoy, 'partida', empezar_partida.minijuego, 0, jsonb_build_object('sin_terminar', van));
		return jsonb_build_object('puede', false, 'reintentos', 0);
	end if;

	insert into public.liga_partidas_empezadas (invitado_id, dia, minijuego) values (j.invitado_id, hoy, empezar_partida.minijuego)
	on conflict on constraint liga_partidas_empezadas_pkey do update set veces = liga_partidas_empezadas.veces + 1;
	return jsonb_build_object('puede', true, 'reintentos', maximo - van - 1);
end;
$$;

-- ───────────────────────── Casino ─────────────────────────

-- Lo máximo por apuesta: más en la mesa VIP, mientras se conserven los LP del rango que la abre
create function privado.apuesta_maxima(puntos integer) returns integer
language sql stable
set search_path = ''
as $$
	select privado.liga_ajuste(case
		when apuesta_maxima.puntos >= (select r.desde from public.rangos r where r.nombre = privado.liga_ajuste('rango_vip') #>> '{}')
		then 'apuesta_maxima_vip' else 'apuesta_maxima_casino' end)::integer
$$;

create or replace function privado.validar_apuesta(j public.liga_jugadores, cantidad integer) returns void
language plpgsql stable
set search_path = ''
as $$
declare
	tiene integer := privado.puntos(j.invitado_id);
begin
	perform privado.exigir_liga_abierta();
	if cantidad is null or cantidad < 1 or cantidad > privado.apuesta_maxima(tiene) then
		raise exception 'apuesta-invalida' using errcode = 'P0001';
	end if;
	if cantidad > tiene then
		raise exception 'sin-puntos' using errcode = 'P0001';
	end if;
end;
$$;

-- Igual que en 20261118200100_liga.sql, pero a un número se apuesta como mucho `apuesta_maxima_numero`
create or replace function public.girar_ruleta(clave text, apuesta text, cantidad integer, numero integer default null) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	j public.liga_jugadores := privado.jugador(clave, true);
	rojos integer[] := array[1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
	casilla integer;
	paga integer;
	gana boolean;
	ganancia integer;
begin
	perform privado.validar_apuesta(j, cantidad);
	paga := case apuesta when 'rojo' then 1 when 'negro' then 1 when 'par' then 1 when 'impar' then 1
		when 'd1' then 2 when 'd2' then 2 when 'd3' then 2 when 'numero' then 35 end;
	if paga is null or (apuesta = 'numero' and (numero is null or not (numero between 1 and 36 or numero = 67))) then
		raise exception 'apuesta-invalida' using errcode = 'P0001';
	end if;

	if apuesta = 'numero' and cantidad > privado.liga_ajuste('apuesta_maxima_numero')::integer then
		raise exception 'apuesta-invalida' using errcode = 'P0001';
	end if;

	casilla := privado.azar(37);
	if casilla = 0 then casilla := 67; end if;

	gana := case apuesta
		when 'rojo' then casilla = any (rojos)
		when 'negro' then casilla <> 67 and not casilla = any (rojos)
		when 'par' then casilla <> 67 and casilla % 2 = 0
		when 'impar' then casilla <> 67 and casilla % 2 = 1
		when 'd1' then casilla between 1 and 12
		when 'd2' then casilla between 13 and 24
		when 'd3' then casilla between 25 and 36
		when 'numero' then casilla = numero
	end;
	ganancia := case when gana then cantidad * paga else -cantidad end;

	insert into public.liga_movimientos (invitado_id, dia, tipo, minijuego, puntos, detalle)
	values (j.invitado_id, privado.hoy(), 'casino', 'ruleta-casino', ganancia,
		jsonb_build_object('apuesta', apuesta, 'numero', numero, 'cantidad', cantidad, 'casilla', casilla));

	return jsonb_build_object('casilla', casilla, 'gana', gana, 'neto', ganancia, 'puntos', privado.puntos(j.invitado_id));
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function privado.marcador(), privado.apuesta_maxima(integer) from public, anon, authenticated;
-- Supabase da EXECUTE a anon en cada función nueva de `public`: se quita y se da explícitamente.
revoke all on function public.empezar_partida(text, text) from public, anon, authenticated;
grant execute on function public.empezar_partida(text, text) to anon, authenticated;
