-- Los organizadores se pueden dar fichas desde /admin (admin_ajustar_puntos), así que juegan pero no compiten: no salen en
-- el ranking ni en los mejores de cada juego (ni llevan su pegatina de campeón), no ocupan puesto en el podio y no cuentan
-- para su equipo.

-- Igual que en 20261118200100_liga.sql, pero sin organizadores. De aquí salen el ranking, los puestos, el podio y también
-- privado.marcador(): la media, los miembros y los que han jugado de cada equipo.
create or replace function privado.clasificacion()
returns table (invitado_id uuid, nombre text, equipo text, puntos integer, puesto integer)
language sql stable
set search_path = ''
as $$
	select j.invitado_id, coalesce(i.apodo, i.nombre), j.equipo, p.puntos,
		(row_number() over (order by p.puntos desc, j.elegido_en))::integer
	from public.liga_jugadores j
	join public.invitados i on i.id = j.invitado_id
	cross join lateral (select privado.puntos(j.invitado_id) as puntos) p
	where i.visible and i.rol <> 'admin'
$$;

-- Igual que en 20261226160000_pegatina_campeon.sql, pero sin organizadores
create or replace function privado.puestos_minijuegos()
returns table (minijuego text, invitado_id uuid, puntos integer, puesto integer)
language sql stable
set search_path = ''
as $$
	select m.minijuego, m.invitado_id, sum(m.puntos)::integer,
		(row_number() over (partition by m.minijuego order by sum(m.puntos) desc, count(*), max(m.id)))::integer
	from public.liga_movimientos m
	join public.liga_jugadores j on j.invitado_id = m.invitado_id
	join public.invitados i on i.id = m.invitado_id and i.visible and i.rol <> 'admin'
	join public.minijuegos g on g.id = m.minijuego and g.disponible
	where m.tipo in ('partida', 'casino')
	group by m.minijuego, m.invitado_id
	having sum(m.puntos) > 0
$$;

-- Igual que en 20261118200100_liga.sql, pero el puesto de un organizador es null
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
		'diablosHoy', (select count(*) from public.liga_tiradas t where t.invitado_id = quien and t.dia = hoy and t.resultado = 'diablo'),
		'tiradasHoy', (select count(*) from public.liga_tiradas t where t.invitado_id = quien and t.dia = hoy),
		'tiradasMax', privado.tiradas_del_dia(hoy),
		'puesto', case when not privado.es_admin(quien) then
			coalesce((select c.puesto from privado.clasificacion() c where c.invitado_id = quien),
				(select count(*) + 1 from privado.clasificacion())) end
	);
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function privado.clasificacion(), privado.puestos_minijuegos() from public, anon, authenticated;
revoke all on function public.estado_liga(text) from public, anon, authenticated;
grant execute on function public.estado_liga(text) to anon, authenticated;
