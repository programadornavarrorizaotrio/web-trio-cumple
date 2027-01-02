-- Dos minijuegos más (La rana cruza la calle y Tira la caña) y números que cambian cada día. Todos los juegos de la tirada
-- están todos los días con un número cada uno, repartido de nuevo. Hay diez números (el 7 es el diablillo): si hay más
-- juegos, los que más salen los comparten dos y, al salir, se sortea entre ellos. Da igual cuántos juegos haya: no se
-- juega más.
-- La rana voladora, La rana cruza la calle, Tira la caña y La conga no tienen final: 1 LP por torre, carril, cliente o
-- comida, cada vez más difícil. Su `max_puntos` no es una meta, sino un tope contra trampas: los puntos los manda el navegador.
-- Para añadir otro juego: su fila en `minijuegos` (y el juego en la web). Entra en el reparto del día siguiente.
-- Publicar antes la web: la de antes no conoce los juegos nuevos.
-- Contrato con el navegador: src/components/juegos/liga.ts

-- ───────────────────────── Tablas ─────────────────────────

-- El número que toca a cada juego cada día. El reparto se hace una vez, la primera vez que alguien lo mira
create table public.liga_fichas (
	dia date not null,
	minijuego text not null references public.minijuegos (id),
	numeros integer[] not null check (numeros <@ array[2, 3, 4, 5, 6, 8, 9, 10, 11, 12]),
	primary key (dia, minijuego)
);
alter table public.liga_fichas enable row level security;
revoke all on public.liga_fichas from anon, authenticated;

-- Hoy se queda como estaba, para no cambiar los números a mitad del día. Los nuevos entran mañana
insert into public.liga_fichas (dia, minijuego, numeros)
select privado.hoy(), m.id, m.numeros from public.minijuegos m where not m.libre and m.disponible and m.numeros <> '{}';

alter table public.minijuegos drop column numeros;

insert into public.minijuegos (id, titulo, max_puntos, libre, disponible, orden) values
	('rana-calle', 'La rana cruza la calle', 100, false, true, 10),
	('tira-cana', 'Tira la caña', 100, false, true, 11);

update public.minijuegos set max_puntos = 100 where id in ('rana-voladora', 'conga-catan');

-- ───────────────────────── Funciones internas ─────────────────────────

-- El reparto de un día. Si aún no está hecho, lo hace: un número para cada juego, al azar
create function privado.fichas_del_dia(cual date) returns setof public.liga_fichas
language plpgsql volatile
set search_path = ''
as $$
declare
	-- Del que más sale al que menos. Con más de diez juegos se vuelve a empezar, así que se comparten los que más salen
	orden constant integer[] := array[6, 8, 5, 9, 4, 10, 3, 11, 2, 12];
	juegos text[];
	anterior date;
begin
	if not exists (select 1 from public.liga_fichas f where f.dia = cual) then
		-- Que dos peticiones a la vez no hagan dos repartos
		perform pg_advisory_xact_lock(hashtext('liga_fichas'));
		if not exists (select 1 from public.liga_fichas f where f.dia = cual) then
			select max(f.dia) into anterior from public.liga_fichas f where f.dia < cual;
			-- Se baraja hasta que ninguno repite el número de la última vez. Sale enseguida; si no, vale el último intento
			for i in 1..50 loop
				juegos := array(select m.id from public.minijuegos m where m.disponible and not m.libre order by random());
				exit when not exists (
					select 1 from unnest(juegos) with ordinality u (id, n)
					join public.liga_fichas f on f.dia = anterior and f.minijuego = u.id
					where orden[1 + (u.n - 1) % 10] = any (f.numeros)
				);
			end loop;
			insert into public.liga_fichas (dia, minijuego, numeros)
			select cual, u.id, array[orden[1 + (u.n - 1) % 10]] from unnest(juegos) with ordinality u (id, n);
		end if;
	end if;
	return query select * from public.liga_fichas f where f.dia = cual;
end;
$$;

-- Igual que en 20261231230000_contador_brindis.sql, con las marcas de los juegos nuevos
create or replace function privado.contador_tope(cosa text) returns integer
language sql immutable
set search_path = ''
as $$
	select case
		when cosa in ('caida', 'scratch', 'baile', 'insulto', 'ingles', 'brindis') then 1000
		when cosa in ('marca-memory-cromos', 'marca-golpea-rana', 'marca-adivina-cromo', 'marca-conga-catan', 'marca-rana-voladora',
			'marca-rana-calle', 'marca-tira-cana') then 50
	end
$$;

-- ───────────────────────── RPC ─────────────────────────

-- Igual que en 20270101120000_liga_sin_admins.sql, más `fichasHoy`: {<minijuego>: [números]}
create or replace function public.estado_liga(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	hoy date := privado.hoy();
	mi_equipo text;
	pts integer;
	r public.rangos;
	sig public.rangos;
begin
	select j.equipo into mi_equipo from public.liga_jugadores j where j.invitado_id = quien;
	pts := privado.puntos(quien);
	r := privado.rango(pts);
	select * into sig from public.rangos where desde > r.desde order by desde limit 1;
	return jsonb_build_object(
		'equipo', mi_equipo,
		'puntos', pts,
		'rango', privado.rango_json(r),
		'siguienteRango', privado.rango_json(sig),
		'jugadosHoy', coalesce((select jsonb_agg(distinct m.minijuego) from public.liga_movimientos m
			where m.invitado_id = quien and m.dia = hoy and m.tipo = 'partida'), '[]'::jsonb),
		'asignadosHoy', coalesce((select jsonb_agg(t.resultado order by t.id) from public.liga_tiradas t
			where t.invitado_id = quien and t.dia = hoy and t.resultado <> 'diablo'), '[]'::jsonb),
		'fichasHoy', coalesce((select jsonb_object_agg(f.minijuego, f.numeros) from privado.fichas_del_dia(hoy) f), '{}'::jsonb),
		'diablosHoy', (select count(*) from public.liga_tiradas t where t.invitado_id = quien and t.dia = hoy and t.resultado = 'diablo'),
		'tiradasHoy', (select count(*) from public.liga_tiradas t where t.invitado_id = quien and t.dia = hoy),
		'tiradasMax', privado.tiradas_del_dia(hoy),
		'puesto', case when not privado.es_admin(quien) then
			coalesce((select c.puesto from privado.clasificacion() c where c.invitado_id = quien),
				(select count(*) + 1 from privado.clasificacion())) end
	);
end;
$$;

-- Igual que en 20261230100000_estreno_liga.sql, pero con los números de hoy (`liga_fichas`). Si dos
-- juegos tienen el que ha salido, se sortea entre ellos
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
	perform privado.fichas_del_dia(hoy);
	hay_wordle := privado.wordle_palabra(hoy) is not null;

	estreno := privado.es_estreno(hoy) or not exists (select 1 from public.liga_tiradas t where t.invitado_id = j.invitado_id);

	for i in 1..200 loop
		a := 1 + privado.azar(6);
		b := 1 + privado.azar(6);
		-- En la primera tirada de cada uno, y todo el día del estreno, no hay diablillo: el 7 ni se enseña, se vuelve a tirar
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

		select m.id into juego from public.liga_fichas f join public.minijuegos m on m.id = f.minijuego
		where f.dia = hoy and a + b = any (f.numeros) and m.disponible and not m.libre
			and (m.id <> 'wordle-trio' or hay_wordle)
			and m.id not in (select t.resultado from public.liga_tiradas t where t.invitado_id = j.invitado_id and t.dia = hoy)
		order by random() limit 1;
		if juego is not null then
			insert into public.liga_tiradas (invitado_id, dia, dados, resultado) values (j.invitado_id, hoy, tiradas, juego);
			return jsonb_build_object('tipo', 'juego', 'juego', juego, 'tiradas', tiradas);
		end if;
	end loop;
	raise exception 'sin-juegos' using errcode = 'P0001';
end;
$$;

-- Igual que en 20261226140000_rana_voladora.sql, pero `numeros` son los de hoy (vacío: empieza mañana)
create or replace function public.config_liga(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.invitado_de_clave(clave);
	perform privado.fichas_del_dia(privado.hoy());
	return jsonb_build_object(
		'ajustes', privado.ajuste('liga'),
		'cierre', privado.ajuste('liga_cierre'),
		'minijuegos', (select jsonb_agg(jsonb_build_object('id', m.id, 'titulo', m.titulo, 'maxPuntos', m.max_puntos,
			'numeros', coalesce(f.numeros, '{}'), 'libre', m.libre, 'disponible', m.disponible) order by m.orden)
			from public.minijuegos m left join public.liga_fichas f on f.minijuego = m.id and f.dia = privado.hoy()),
		'rangos', (select jsonb_agg(privado.rango_json(r) order by r.desde) from public.rangos r)
	);
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function privado.fichas_del_dia(date), privado.contador_tope(text) from public, anon, authenticated;
revoke all on function public.estado_liga(text), public.tirar_dados(text), public.config_liga(text) from public, anon, authenticated;
grant execute on function public.estado_liga(text), public.tirar_dados(text), public.config_liga(text) to anon, authenticated;
