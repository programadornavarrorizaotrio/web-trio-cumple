-- Qué se gana en la liga. Cada rango da algo para la carta (una versión o una pegatina) y los premios físicos se
-- quedan para lo más alto: Challenger, campeón, podio (2.º y 3.º) y equipo ganador.
--   Bronce, Plata, Platino, Esmeralda y Maestro: pegatina · Oro: dorada · Diamante: holográfica ·
--   Gran Maestro: arcoíris · Challenger: la carta Challenger.
-- La misma lista, en el navegador: src/components/cromos/regalosRango.ts

-- ───────────────────────── Cartas ─────────────────────────

-- Lo ya conseguido se conserva; cambia en qué rango se gana a partir de ahora
update public.acabados set orden = orden + 1 where orden > 3;
update public.acabados set rango = 'Oro', orden = 1 where id = 'dorado';
update public.acabados set rango = 'Diamante', orden = 2 where id = 'holo';
update public.acabados set rango = 'Gran Maestro', orden = 3 where id = 'arcoiris';
insert into public.acabados (id, orden, rango) values ('challenger', 4, 'Challenger');

-- ───────────────────────── Pegatinas ─────────────────────────

-- Rango al que se gana. Null: es un secreto de la web.
alter table public.pegatinas add column rango text references public.rangos (nombre) on update cascade;

insert into public.pegatinas (id, orden, la_da, rango) values
	('minion', 8, 'servidor', 'Bronce'),
	('primera-sangre', 9, 'servidor', 'Plata'),
	('pentakill', 10, 'servidor', 'Platino'),
	('tryhard', 11, 'servidor', 'Esmeralda'),
	('toca-cesped', 12, 'servidor', 'Maestro');

-- Tras cada movimiento que suma: las de los rangos alcanzados. No se pierden al bajar.
create function privado.pegatinas_de_rango() returns trigger
language plpgsql
set search_path = ''
as $$
declare
	puntos integer := privado.puntos(new.invitado_id);
begin
	insert into public.invitado_pegatinas (invitado_id, pegatina)
	select new.invitado_id, p.id
	from public.pegatinas p
	join public.rangos r on r.nombre = p.rango
	where r.desde <= puntos
	on conflict do nothing;
	return null;
end;
$$;

create trigger liga_movimientos_pegatinas_rango
	after insert on public.liga_movimientos
	for each row when (new.puntos > 0)
	execute function privado.pegatinas_de_rango();

-- Su colección, en orden. De los secretos que le faltan, solo el hueco; de las de rango, también en cuál se gana.
-- `nueva`: aún no se le ha enseñado. De paso, si son entre las 4 y las 6 de la mañana en Madrid, le da la del búho.
-- Error: 'sesion'.
create or replace function public.mis_pegatinas(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if extract(hour from now() at time zone 'Europe/Madrid') in (4, 5) then
		perform privado.dar_pegatina(quien, 'buho');
	end if;
	return (
		select jsonb_agg(
			case when ip.pegatina is null then jsonb_strip_nulls(jsonb_build_object('oculta', true, 'rango', p.rango))
			else jsonb_build_object('id', p.id, 'nueva', ip.vista_en is null, 'hueco', ip.hueco) end
			order by p.orden)
		from public.pegatinas p
		left join public.invitado_pegatinas ip on ip.pegatina = p.id and ip.invitado_id = quien
	);
end;
$$;

-- ───────────────────────── Premios físicos ─────────────────────────

-- Un podio puede no empezar en el primero: {"tipo":"podio","desde":2,"hasta":3}
delete from public.premios where id in ('rango-plata', 'rango-oro');
insert into public.premios (id, titulo, descripcion, requisito, orden) values
	('rango-challenger', 'Llegar a Challenger', 'Premio por anunciar.', '{"tipo":"rango","rango":"Challenger"}', 1);
update public.premios set orden = 2 where id = 'campeon';
update public.premios set orden = 3, requisito = '{"tipo":"podio","desde":2,"hasta":3}' where id = 'podio';
update public.premios set orden = 4 where id = 'equipo';
-- El texto, solo si nadie lo ha cambiado desde /admin
update public.premios set descripcion = 'Premio por anunciar. Para el segundo y el tercero al cierre.'
where id = 'podio' and descripcion = 'Premio por anunciar. Para los 3 primeros al cierre.';

-- Igual que antes, pero el podio mira también desde qué puesto
create or replace function public.listar_premios(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	mi_equipo text;
	cerrada boolean := privado.liga_cerrada();
	pts integer := privado.puntos(quien);
	mio public.rangos := privado.rango(pts);
	mi_puesto integer;
	puesto_equipo integer;
	lider text;
	p public.premios;
	objetivo public.rangos;
	estado text;
	detalle text;
	cod text;
	entregado boolean;
	lista jsonb := '[]'::jsonb;
begin
	select j.equipo into mi_equipo from public.liga_jugadores j where j.invitado_id = quien;
	select c.puesto into mi_puesto from privado.clasificacion() c where c.invitado_id = quien;
	select m.equipo into lider from privado.marcador() m limit 1;
	select x.n into puesto_equipo
	from (select m.equipo, row_number() over (order by m.puntos desc, m.equipo) as n from privado.marcador() m) x
	where x.equipo = mi_equipo;

	for p in select * from public.premios where activo order by orden loop
		estado := 'bloqueado';
		if mi_equipo is null then
			detalle := 'Elige un equipo para empezar a puntuar.';
		elsif p.requisito ->> 'tipo' = 'rango' then
			select * into objetivo from public.rangos where nombre = p.requisito ->> 'rango';
			if pts >= objetivo.desde then
				estado := 'conseguido';
				detalle := 'Has llegado a ' || objetivo.nombre || '.';
			else
				detalle := 'Te faltan ' || (objetivo.desde - pts) || ' LP para ' || objetivo.nombre || '.';
			end if;
		elsif p.requisito ->> 'tipo' = 'podio' then
			if not cerrada then
				estado := 'en-juego';
				detalle := 'Vas el ' || mi_puesto || 'º. Se decide al cierre de la liga.';
			else
				estado := case when mi_puesto between coalesce((p.requisito ->> 'desde')::integer, 1) and (p.requisito ->> 'hasta')::integer then 'conseguido' else 'perdido' end;
				detalle := 'Terminaste el ' || mi_puesto || 'º.';
			end if;
		else
			if not cerrada then
				estado := 'en-juego';
				detalle := 'Tu equipo va el ' || puesto_equipo || 'º. Se decide al cierre de la liga.';
			elsif lider = mi_equipo then
				estado := 'conseguido';
				detalle := 'Tu equipo ha ganado la liga.';
			else
				estado := 'perdido';
				detalle := 'Tu equipo terminó el ' || puesto_equipo || 'º.';
			end if;
		end if;

		cod := null;
		entregado := false;
		if estado = 'conseguido' then
			insert into public.premios_codigos (invitado_id, premio_id, codigo)
			values (quien, p.id, upper(encode(extensions.gen_random_bytes(3), 'hex') || '-' || encode(extensions.gen_random_bytes(3), 'hex')))
			on conflict (invitado_id, premio_id) do nothing;
			select pc.codigo, pc.entregado_en is not null into cod, entregado
			from public.premios_codigos pc where pc.invitado_id = quien and pc.premio_id = p.id;
		end if;

		lista := lista || jsonb_build_object(
			'id', p.id, 'titulo', p.titulo, 'descripcion', p.descripcion, 'requisito', p.requisito,
			'estado', estado, 'detalle', detalle, 'codigo', cod, 'entregado', entregado
		);
	end loop;
	return lista;
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function privado.pegatinas_de_rango() from public, anon, authenticated;
