-- La pegatina del campeón: quien va primero en un minijuego la lleva en su carta, arriba a la izquierda. No se guarda
-- en ninguna tabla: sale del mismo cálculo que «Los mejores de cada juego» del Ranking, así que pasa sola de una carta
-- a otra en cuanto alguien adelanta.
-- Contrato con el navegador: `campeonesMinijuegos` en src/components/cromos/pegatinas.ts

-- El puesto de cada jugador en cada minijuego. Es el cálculo de 20261226150000_mejores_minijuegos.sql, sacado a una
-- función para que el Ranking y la pegatina no puedan decir cosas distintas (las reglas y los empates, allí).
create function privado.puestos_minijuegos()
returns table (minijuego text, invitado_id uuid, puntos integer, puesto integer)
language sql stable
set search_path = ''
as $$
	select m.minijuego, m.invitado_id, sum(m.puntos)::integer,
		(row_number() over (partition by m.minijuego order by sum(m.puntos) desc, count(*), max(m.id)))::integer
	from public.liga_movimientos m
	join public.liga_jugadores j on j.invitado_id = m.invitado_id
	join public.invitados i on i.id = m.invitado_id and i.visible
	join public.minijuegos g on g.id = m.minijuego and g.disponible
	where m.tipo in ('partida', 'casino')
	group by m.minijuego, m.invitado_id
	having sum(m.puntos) > 0
$$;

-- Igual que antes, pero con el cálculo compartido
create or replace function public.mejores_minijuegos(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	return coalesce((
		with totales as materialized (select * from privado.puestos_minijuegos() p where p.puesto <= 3)
		select jsonb_agg(jsonb_build_object('minijuego', g.id, 'mejores', coalesce((
			select jsonb_agg(jsonb_build_object('nombre', coalesce(i.apodo, i.nombre), 'equipo', j.equipo,
				'puntos', t.puntos, 'yo', t.invitado_id = quien) order by t.puesto)
			from totales t
			join public.invitados i on i.id = t.invitado_id
			join public.liga_jugadores j on j.invitado_id = t.invitado_id
			where t.minijuego = g.id
		), '[]'::jsonb)) order by g.orden)
		from public.minijuegos g
		where g.disponible
	), '[]'::jsonb);
end;
$$;

-- Quién va primero en cada minijuego: {"<id del invitado>": ["<minijuego>", …]}. Si alguien gana en varios, delante
-- el juego en el que más LP ha sacado (es el que se dibuja). {} si nadie ha puntuado. Error: 'sesion'.
create function public.campeones_minijuegos(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.invitado_de_clave(clave);
	return coalesce((
		select jsonb_object_agg(c.invitado_id, c.juegos)
		from (
			select p.invitado_id, jsonb_agg(p.minijuego order by p.puntos desc, g.orden) as juegos
			from privado.puestos_minijuegos() p
			join public.minijuegos g on g.id = p.minijuego
			where p.puesto = 1
			group by p.invitado_id
		) c
	), '{}'::jsonb);
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function privado.puestos_minijuegos() from public, anon, authenticated;
revoke all on function public.mejores_minijuegos(text), public.campeones_minijuegos(text) from public, anon, authenticated;
grant execute on function public.mejores_minijuegos(text), public.campeones_minijuegos(text) to anon, authenticated;
