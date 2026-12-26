-- Los tres mejores de cada minijuego, para la hoja de Ranking de /juegos.
-- Cuentan los LP sacados en ese juego en toda la liga (la mejor partida no serviría: con tope de 30 LP, casi todos
-- empatarían). En el casino, lo ganado menos lo perdido. Solo salen los que van en positivo.
-- Empates: primero quien los ha sacado en menos partidas o apuestas y, si no, quien llegó antes.
-- Contrato con el navegador: `mejoresMinijuegos` en src/components/juegos/liga.ts

-- [{minijuego, mejores: [{nombre, equipo, puntos, yo}]}], en el orden de los minijuegos; `mejores` vacío si nadie ha
-- puntuado. Error: 'sesion'.
create function public.mejores_minijuegos(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	return coalesce((
		with totales as (
			select m.minijuego, m.invitado_id, sum(m.puntos)::integer as puntos,
				row_number() over (partition by m.minijuego order by sum(m.puntos) desc, count(*), max(m.id)) as puesto
			from public.liga_movimientos m
			join public.liga_jugadores j on j.invitado_id = m.invitado_id
			join public.invitados i on i.id = m.invitado_id and i.visible
			where m.tipo in ('partida', 'casino')
			group by m.minijuego, m.invitado_id
			having sum(m.puntos) > 0
		)
		select jsonb_agg(jsonb_build_object('minijuego', g.id, 'mejores', coalesce((
			select jsonb_agg(jsonb_build_object('nombre', coalesce(i.apodo, i.nombre), 'equipo', j.equipo,
				'puntos', t.puntos, 'yo', t.invitado_id = quien) order by t.puesto)
			from totales t
			join public.invitados i on i.id = t.invitado_id
			join public.liga_jugadores j on j.invitado_id = t.invitado_id
			where t.minijuego = g.id and t.puesto <= 3
		), '[]'::jsonb)) order by g.orden)
		from public.minijuegos g
		where g.disponible
	), '[]'::jsonb);
end;
$$;

-- Supabase da EXECUTE a anon en cada función nueva de `public`: se quita y se da explícitamente.
revoke all on function public.mejores_minijuegos(text) from public, anon, authenticated;
grant execute on function public.mejores_minijuegos(text) to anon, authenticated;
