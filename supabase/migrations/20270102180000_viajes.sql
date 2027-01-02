-- Viajes en el tiempo: con la nota de la carta gradeada (…_gradeo.sql) se ganan viajes para volver a un evento pasado. El
-- primero, con un 4; el segundo, con un 7. Viajar no da nada: durante 24 horas la web está como aquel día, solo para él,
-- y lo que se ganaba hay que ganárselo. Con todo conseguido se apunta `completado_en` (la entrada de recuerdo con el
-- sello «Viajero en el tiempo»). Si se acaba el día, se queda lo que haya ganado y nada más.
--
-- MIENTRAS NO SE ABRA SOLO LO VEN LOS ADMINS. Para abrirlo (true, o una fecha; hace falta también `funda_abierta`):
--   update public.ajustes set valor = 'true' where clave = 'viajes_abiertos';
--
-- Las piezas del viaje van en su tabla y no en retos_dia ni inocentadas: lo del día de verdad se queda como fue. A los
-- invitados les cuenta lo que ya tenían de entonces; los admins empiezan siempre de cero y viajan cuanto quieran, para
-- probarlo.
-- Contrato con el navegador: src/components/cromos/viaje.ts

insert into public.ajustes (clave, valor, descripcion) values
	('viajes_abiertos', 'false', 'Si todos pueden usar los viajes en el tiempo (true, false o una fecha). Antes hay que abrir funda_abierta')
on conflict (clave) do nothing;

create table public.viajes (
	id bigint generated always as identity primary key,
	invitado_id uuid not null references public.invitados (id) on delete cascade,
	evento text not null,
	empezado_en timestamptz not null default now(),
	hasta timestamptz not null default now() + interval '24 hours',
	completado_en timestamptz,
	-- Cuándo ha vuelto al presente por su cuenta
	vuelto_en timestamptz
);
create index viajes_invitado on public.viajes (invitado_id);
alter table public.viajes enable row level security;

create table public.viaje_piezas (
	viaje_id bigint not null references public.viajes (id) on delete cascade,
	parte text not null,
	pieza text not null,
	en timestamptz not null default now(),
	primary key (viaje_id, parte, pieza)
);
alter table public.viaje_piezas enable row level security;
revoke all on public.viajes, public.viaje_piezas from anon, authenticated;

-- ───────────────────────── Funciones internas ─────────────────────────

-- Lo que hay que hacer en cada evento y lo que se lleva quien completa cada parte. Navidad era un regalo por entrar: aquí
-- hay que encontrar los 10 regalos que se le han caído a Enrique (src/components/cromos/regalosPerdidos.ts).
create function privado.partes_viaje() returns table (evento text, parte text, piezas text[], pegatina text, acabado text)
language sql stable
set search_path = ''
as $$
	select 'inocentes', 'inocentes', array['ex', 'album', 'enriquia', 'contador', 'chibis', 'nenufar', 'tuenti', 'estanco'], 'inocente', 'ex'
	union all
	select 'ano-nuevo', x.reto, r.piezas, r.pegatina, r.acabado
	from unnest(array['moscas', 'brindis']) as x (reto) cross join lateral privado.reto(x.reto) r
	union all
	select 'navidad', 'regalos', array['inicio-1', 'inicio-2', 'participantes-1', 'participantes-2', 'estanco-1', 'estanco-2',
		'canciones-1', 'canciones-2', 'juegos-1', 'fotos-1'], null, 'navidad'
$$;

-- Cuándo fue de verdad (para saber si entró)
create function privado.fechas_viaje() returns table (evento text, desde timestamptz, hasta timestamptz)
language sql stable
set search_path = ''
as $$
	values
		('navidad', timestamptz '2026-12-25 00:00 Europe/Madrid', timestamptz '2026-12-26 00:00 Europe/Madrid'),
		('inocentes', timestamptz '2026-12-28 00:00 Europe/Madrid', timestamptz '2026-12-29 17:00 Europe/Madrid'),
		('ano-nuevo', timestamptz '2026-12-31 22:00 Europe/Madrid', timestamptz '2027-01-02 12:00 Europe/Madrid')
$$;

create function privado.ve_viajes(quien uuid) returns boolean
language sql stable
set search_path = ''
as $$
	select coalesce(privado.es_admin(quien), false) or (privado.ve_gradeo(quien) and privado.ya_abierto('viajes_abiertos'))
$$;

-- Las piezas que tiene de un evento: lo de este viaje y, si no es admin, lo de entonces y lo de otros viajes al mismo sitio
create function privado.piezas_viaje(v public.viajes) returns table (parte text, pieza text)
language sql stable
set search_path = ''
as $$
	with yo as (select coalesce(privado.es_admin(v.invitado_id), false) as admin)
	select vp.parte, vp.pieza from public.viaje_piezas vp join public.viajes o on o.id = vp.viaje_id, yo
	where o.id = v.id or (not yo.admin and o.invitado_id = v.invitado_id and o.evento = v.evento)
	union
	select d.reto, d.pieza from public.retos_dia d, yo
	where not yo.admin and v.evento = 'ano-nuevo' and d.invitado_id = v.invitado_id
	union
	select 'inocentes', n.cual from public.inocentadas n, yo
	where not yo.admin and v.evento = 'inocentes' and n.invitado_id = v.invitado_id
$$;

create function privado.estado_viaje(v public.viajes) returns jsonb
language sql stable
set search_path = ''
as $$
	select jsonb_build_object(
		'evento', v.evento, 'desde', v.empezado_en, 'hasta', v.hasta, 'completado', v.completado_en is not null,
		'hechas', (
			select jsonb_object_agg(p.parte, coalesce((select jsonb_agg(h.pieza) from privado.piezas_viaje(v) h where h.parte = p.parte and h.pieza = any (p.piezas)), '[]'::jsonb))
			from privado.partes_viaje() p where p.evento = v.evento
		)
	)
$$;

-- El viaje en el que está ahora mismo (ninguna fila si no está de viaje)
create function privado.viaje_actual(quien uuid) returns setof public.viajes
language sql stable
set search_path = ''
as $$
	select * from public.viajes v
	where v.invitado_id = quien and v.vuelto_en is null and v.hasta > now() and privado.ve_viajes(quien)
	order by v.id desc limit 1
$$;

create function privado.viajes_quedan(quien uuid) returns integer
language sql stable
set search_path = ''
as $$
	select case when privado.es_admin(quien) then 1 else greatest(0,
		coalesce((select (g.nota >= 4)::integer + (g.nota >= 7)::integer from public.gradeos g where g.invitado_id = quien), 0)
		- (select count(*)::integer from public.viajes v where v.invitado_id = quien)) end
$$;

-- Ya tiene todo lo de un evento (los admins lo tienen todo de regalo: a ellos no se les cierra ninguno)
create function privado.evento_completo(quien uuid, evento text) returns boolean
language sql stable
set search_path = ''
as $$
	select not coalesce(privado.es_admin(quien), false) and bool_and(
		(p.pegatina is null or exists (select 1 from public.invitado_pegatinas ip where ip.invitado_id = quien and ip.pegatina = p.pegatina))
		and (p.acabado is null or exists (select 1 from public.invitado_acabados ia where ia.invitado_id = quien and ia.acabado = p.acabado)))
	from privado.partes_viaje() p where p.evento = evento_completo.evento
$$;

-- {abierto, quedan, actual: <estado_viaje> | null, eventos: [{id, estuvo, completo, sello}]}. Null a quien no lo puede ver.
-- `sello`: cuándo completó el viaje, si su entrada de recuerdo lleva el sello. Quien ya entró ese día tiene la suya, sin él
-- (menos los admins, que lo ven siempre para probarlo).
create function privado.estado_viajes(quien uuid) returns jsonb
language sql stable
set search_path = ''
as $$
	select case when privado.ve_viajes(quien) then jsonb_build_object(
		'abierto', privado.ya_abierto('funda_abierta') and privado.ya_abierto('viajes_abiertos'),
		'quedan', privado.viajes_quedan(quien),
		'actual', (select privado.estado_viaje(v) from privado.viaje_actual(quien) v),
		'eventos', (
			select jsonb_agg(jsonb_build_object(
				'id', f.evento,
				'estuvo', x.estuvo,
				'completo', privado.evento_completo(quien, f.evento),
				'sello', case when not x.estuvo or privado.es_admin(quien) then
					(select min(v.completado_en) from public.viajes v where v.invitado_id = quien and v.evento = f.evento) end
			) order by f.desde)
			from privado.fechas_viaje() f
			-- También quien pilló algo ese día, por si su entrada no llegó a apuntarse
			cross join lateral (select exists (select 1 from public.entradas e where e.invitado_id = quien and e.en >= f.desde and e.en < f.hasta)
				or (f.evento = 'inocentes' and exists (select 1 from public.inocentadas n where n.invitado_id = quien))
				or (f.evento = 'ano-nuevo' and exists (select 1 from public.retos_dia d where d.invitado_id = quien and d.reto in ('moscas', 'brindis'))) as estuvo) x
		)
	) end
$$;

-- Igual que en 20270102120000_gradeo.sql, con `viajes`
create or replace function privado.estado_gradeo(quien uuid) returns jsonb
language sql stable
set search_path = ''
as $$
	select jsonb_build_object(
		've', true, 'admin', a.admin, 'abierto', privado.ya_abierto('funda_abierta'),
		'nota', case when g.invitado_id is null then null when a.admin then to_jsonb('juez'::text) else to_jsonb(g.nota) end,
		'puesta', coalesce(g.puesta, false),
		'piezas', privado.piezas_gradeo(quien),
		'faltan', case when a.admin or g.nota is null or g.nota = 10 then null
			else greatest(0, (privado.escala_gradeo())[g.nota + 1] - privado.piezas_gradeo(quien)) end,
		'puede', g.invitado_id is null or (not a.admin and privado.nota_gradeo(quien) > g.nota),
		'viajes', privado.estado_viajes(quien)
	)
	from (select coalesce(privado.es_admin(quien), false) as admin) a
	left join public.gradeos g on g.invitado_id = quien
$$;

-- ───────────────────────── RPC ─────────────────────────

-- Empieza un viaje: se gasta en ese momento. Devuelve <estado_viaje>.
-- Errores: 'sesion', 'cerrado', 'datos', 'ya-viajando', 'sin-viajes', 'completo'
create function public.viajar(clave text, evento text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	v public.viajes;
begin
	if not privado.ve_viajes(quien) then
		raise exception 'cerrado' using errcode = 'P0001';
	end if;
	if not exists (select 1 from privado.fechas_viaje() f where f.evento = viajar.evento and f.hasta <= now()) then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	-- Dos toques a la vez no gastan dos
	perform 1 from public.invitados i where i.id = quien for update;
	if exists (select 1 from privado.viaje_actual(quien)) then
		raise exception 'ya-viajando' using errcode = 'P0001';
	end if;
	if privado.viajes_quedan(quien) < 1 then
		raise exception 'sin-viajes' using errcode = 'P0001';
	end if;
	if privado.evento_completo(quien, viajar.evento) then
		raise exception 'completo' using errcode = 'P0001';
	end if;
	insert into public.viajes (invitado_id, evento) values (quien, viajar.evento) returning * into v;
	return privado.estado_viaje(v);
end;
$$;

-- Ha encontrado una pieza en su viaje. Al completar una parte, su premio, ya visto (el navegador lo enseña al momento).
-- Devuelve <estado_viaje> con `premio`: si con esta ha completado la parte. Errores: 'sesion', 'sin-viaje', 'datos'
create function public.pillar_en_viaje(clave text, parte text, pieza text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	v public.viajes;
	p record;
	tenia boolean;
	premio boolean := false;
begin
	select * into v from privado.viaje_actual(quien);
	if not found then
		raise exception 'sin-viaje' using errcode = 'P0001';
	end if;
	select * into p from privado.partes_viaje() x where x.evento = v.evento and x.parte = pillar_en_viaje.parte;
	if not found or pillar_en_viaje.pieza is null or not (pillar_en_viaje.pieza = any (p.piezas)) then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	select exists (select 1 from privado.piezas_viaje(v) h where h.parte = p.parte and h.pieza = pillar_en_viaje.pieza) into tenia;
	insert into public.viaje_piezas (viaje_id, parte, pieza) values (v.id, p.parte, pillar_en_viaje.pieza) on conflict do nothing;
	if p.piezas <@ (select array_agg(h.pieza) from privado.piezas_viaje(v) h where h.parte = p.parte) then
		premio := not tenia;
		if p.pegatina is not null then
			perform privado.dar_pegatina(quien, p.pegatina);
			update public.invitado_pegatinas ip set vista_en = now() where ip.invitado_id = quien and ip.pegatina = p.pegatina and ip.vista_en is null;
		end if;
		if p.acabado is not null then
			perform privado.dar_acabado(quien, p.acabado);
			update public.invitado_acabados ia set visto_en = now() where ia.invitado_id = quien and ia.acabado = p.acabado and ia.visto_en is null;
		end if;
		if v.completado_en is null and not exists (
			select 1 from privado.partes_viaje() x where x.evento = v.evento
				and not x.piezas <@ coalesce((select array_agg(h.pieza) from privado.piezas_viaje(v) h where h.parte = x.parte), '{}')
		) then
			update public.viajes w set completado_en = now() where w.id = v.id returning * into v;
		end if;
	end if;
	return privado.estado_viaje(v) || jsonb_build_object('premio', premio);
end;
$$;

-- Vuelve al presente antes de que se acabe el día. El viaje no se devuelve. Error: 'sesion'
create function public.volver_del_viaje(clave text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	update public.viajes v set vuelto_en = now() where v.invitado_id = quien and v.vuelto_en is null and v.hasta > now();
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function
	privado.partes_viaje(), privado.fechas_viaje(), privado.ve_viajes(uuid), privado.piezas_viaje(public.viajes),
	privado.estado_viaje(public.viajes), privado.viaje_actual(uuid), privado.viajes_quedan(uuid), privado.evento_completo(uuid, text),
	privado.estado_viajes(uuid), privado.estado_gradeo(uuid),
	public.viajar(text, text), public.pillar_en_viaje(text, text, text), public.volver_del_viaje(text)
from public, anon, authenticated;
grant execute on function public.viajar(text, text), public.pillar_en_viaje(text, text, text), public.volver_del_viaje(text) to anon, authenticated;
