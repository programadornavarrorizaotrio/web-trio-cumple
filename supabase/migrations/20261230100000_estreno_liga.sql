-- El día que abre la liga hay 3 tiradas (la mitad de los seis juegos) y el diablillo no sale, para que todos
-- prueben tres juegos distintos. No repetir juego en el mismo día ya lo garantiza `tirar_dados`.
-- Contrato con el navegador: src/components/juegos/liga.ts

update public.ajustes
set valor = valor || jsonb_build_object('tiradas_estreno', 3), updated_at = now()
where clave = 'liga';

-- El día (en Madrid) de `liga_apertura`
create function privado.es_estreno(dia date) returns boolean
language sql stable
set search_path = ''
as $$ select coalesce(dia = ((privado.ajuste('liga_apertura') #>> '{}')::timestamptz at time zone 'Europe/Madrid')::date, false) $$;

revoke all on function privado.es_estreno(date) from public, anon, authenticated;

create or replace function privado.tiradas_del_dia(dia date) returns integer
language sql stable
set search_path = ''
as $$
	select (privado.liga_ajuste(
		case
			when privado.es_estreno(dia) then 'tiradas_estreno'
			when extract(isodow from dia) in (6, 7) then 'tiradas_fin_de_semana'
			else 'tiradas_entre_semana'
		end
	))::integer
$$;

-- Igual que en 20261226140000_rana_voladora.sql, pero el día del estreno no sale el diablillo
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
