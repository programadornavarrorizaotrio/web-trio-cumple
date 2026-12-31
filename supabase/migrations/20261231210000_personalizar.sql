-- Personalizar: la ropa de Enrique y los reversos de la carta. Quién los puede ver, quién se los ha ganado y cuánto le
-- falta a cada uno. MIENTRAS NO SE ABRA SOLO LO VEN LOS ADMINS, y lo decide la base: a los demás no les llega nada.
-- Para abrirlo a todos (y al momento, sin publicar la web):
--   update public.ajustes set valor = 'true' where clave = 'personalizar_abierto';
-- Contrato con el navegador: src/components/personalizar/secreto.ts y src/components/admin/datos.ts

insert into public.ajustes (clave, valor, descripcion) values
	('personalizar_abierto', 'false', 'Si todos ven la ropa de Enrique y los reversos de la carta (si no, solo los admins)')
on conflict (clave) do nothing;

-- La ropa que cada uno le ha puesto a Enrique. Null: el de siempre
alter table public.invitados add column if not exists traje text check (traje ~ '^[a-z0-9-]{1,30}$');

-- Todo lo que se puede ganar. Las filas no están aquí porque el repo es público: se cargan aparte.
create table if not exists public.personalizables (
	tipo text not null check (tipo in ('enrique', 'reverso')),
	id text not null check (id ~ '^[a-z0-9-]{1,30}$'),
	orden integer not null,
	nombre text not null,
	-- Cómo se consigue, para /admin
	condicion text not null,
	-- [{"logro": "<de v_personalizar>", "meta": 3, "que": "lo que se cuenta", "mejor": true}]: hay que cumplirlos todos.
	-- Con `mejor` cuenta su mejor marca y no las veces. El logro 'skins' es especial: cuántas de Enrique tiene ya.
	requisitos jsonb not null check (jsonb_typeof(requisitos) = 'array' and jsonb_array_length(requisitos) > 0),
	-- Antes de ese momento no se da
	desde timestamptz,
	-- false: todavía no se puede conseguir (falta programarlo o que llegue su día)
	listo boolean not null default true,
	primary key (tipo, id)
);
alter table public.personalizables enable row level security;
revoke all on public.personalizables from anon, authenticated;

-- Lo que ya es de cada uno. Se reparte solo cuando está abierto, y no se quita
create table if not exists public.invitado_personalizables (
	invitado_id uuid not null references public.invitados (id) on delete cascade,
	tipo text not null,
	id text not null,
	en timestamptz not null default now(),
	primary key (invitado_id, tipo, id),
	foreign key (tipo, id) references public.personalizables (tipo, id) on delete cascade
);
alter table public.invitado_personalizables enable row level security;
revoke all on public.invitado_personalizables from anon, authenticated;

-- ───────────────────────── Funciones internas ─────────────────────────

create or replace function privado.personalizar_abierto() returns boolean
language sql stable
set search_path = ''
as $$ select coalesce(privado.ajuste('personalizar_abierto') = 'true'::jsonb, false) $$;

-- Lo de v_logros y lo demás que puede pedir un requisito. Una fila por logro e invitado
create or replace view privado.v_personalizar as
select l.logro, l.invitado_id, l.veces, l.mejor from privado.v_logros l
union all
select 'pegatina:' || p.pegatina, p.invitado_id, 1, null from public.invitado_pegatinas p
union all
select 'carta:' || a.acabado, a.invitado_id, 1, null from public.invitado_acabados a
union all
select 'asiste', c.invitado_id, 1, null from public.confirmaciones c where c.asiste
union all
select 'antes-2027', i.id, 1, null from public.invitados i where i.registrado_en < '2027-01-01T00:00:00+01:00'
-- Días distintos en los que ha entrado, y las madrugadas (de 0 a 6)
union all
select 'dias', e.invitado_id, count(distinct (e.en at time zone 'Europe/Madrid')::date)::integer, null from public.entradas e group by 2
union all
select 'madrugadas', e.invitado_id, count(distinct (e.en at time zone 'Europe/Madrid')::date)::integer, null
from public.entradas e where extract(hour from e.en at time zone 'Europe/Madrid') < 6 group by 2
-- Días en los que ha entrado de 6:00 a 7:00 de la mañana (las 7:00 cuentan)
union all
select 'madrugones', e.invitado_id, count(distinct (e.en at time zone 'Europe/Madrid')::date)::integer, null
from public.entradas e
where (e.en at time zone 'Europe/Madrid')::time >= '06:00' and (e.en at time zone 'Europe/Madrid')::time < '07:01' group by 2
-- La racha de días seguidos más larga
union all
select 'dias-seguidos', r.invitado_id, max(r.n)::integer, null
from (
	select g.invitado_id, count(*) as n
	from (
		select d.invitado_id, d.dia - (row_number() over (partition by d.invitado_id order by d.dia))::integer as grupo
		from (select distinct e.invitado_id, (e.en at time zone 'Europe/Madrid')::date as dia from public.entradas e) d
	) g
	group by g.invitado_id, g.grupo
) r group by 2
union all
select 'veces-67', i.id, privado.veces_67(i.id), null from public.invitados i where i.registrado_en is not null
-- A cuántas personas distintas ha etiquetado o mencionado en Tuenti
union all
select 'tuenti-personas', t.de, count(distinct t.a)::integer, null
from (
	select e.puesta_por as de, e.invitado_id as a from public.fiesta_etiquetas e
	union all select m.puesta_por, m.invitado_id from public.fiesta_menciones m
) t where t.de is not null and t.a <> t.de group by 2
-- A cuántos juegos distintos de la liga ha jugado
union all
select 'juegos', m.invitado_id, count(distinct m.minijuego)::integer, null
from public.liga_movimientos m join public.minijuegos j on j.id = m.minijuego and j.disponible
where m.tipo in ('partida', 'casino') group by 2;

-- Cómo va cada uno (o solo uno) con cada cosa. `lleva`: por requisito, en su orden. `cumple`: ya es suya o lo sería si
-- estuviera abierto. `en`: desde cuándo la tiene de verdad (null: no la tiene). Los admins no salen: las llevan todas.
create or replace function privado.progreso_personalizar(solo uuid default null)
returns table (invitado uuid, tipo text, id text, lleva integer[], cumple boolean, en timestamptz)
language sql stable
set search_path = ''
as $$
	with logros as materialized (
		select v.logro, v.invitado_id, v.veces, v.mejor from privado.v_personalizar v where solo is null or v.invitado_id = solo
	),
	partes as (
		select i.id as invitado, p.tipo, p.id, r.n, r.req ->> 'logro' as logro, (r.req ->> 'meta')::integer as meta,
			coalesce(case when (r.req ->> 'mejor')::boolean then l.mejor else l.veces end, 0) as valor,
			p.listo and coalesce(p.desde <= now(), true) as toca, s.en
		from public.invitados i
		cross join public.personalizables p
		cross join lateral jsonb_array_elements(p.requisitos) with ordinality as r (req, n)
		left join logros l on l.invitado_id = i.id and l.logro = r.req ->> 'logro'
		left join public.invitado_personalizables s on s.invitado_id = i.id and s.tipo = p.tipo and s.id = p.id
		where i.registrado_en is not null and i.visible and i.rol <> 'admin' and (solo is null or i.id = solo)
	),
	-- Primero todas menos las que dependen de cuántas skins tiene
	skins as (
		select x.invitado, count(*)::integer as cuantas
		from (
			select a.invitado, a.id from partes a
			where a.tipo = 'enrique' and not exists (select 1 from partes b where b.invitado = a.invitado and b.tipo = a.tipo and b.id = a.id and b.logro = 'skins')
			group by a.invitado, a.id, a.toca, a.en
			having a.en is not null or (a.toca and bool_and(a.valor >= a.meta))
		) x group by x.invitado
	),
	todo as (
		select a.*, case when a.logro = 'skins' then coalesce(k.cuantas, 0) else a.valor end as tiene
		from partes a left join skins k on k.invitado = a.invitado
	)
	select t.invitado, t.tipo, t.id, array_agg(t.tiene order by t.n), t.en is not null or (t.toca and bool_and(t.tiene >= t.meta)), t.en
	from todo t
	group by t.invitado, t.tipo, t.id, t.toca, t.en
$$;

-- Da lo que ya se ha ganado cada uno (o solo uno). Cerrado, no da nada
create or replace function privado.repartir_personalizables(solo uuid default null) returns void
language sql
set search_path = ''
as $$
	insert into public.invitado_personalizables (invitado_id, tipo, id)
	select g.invitado, g.tipo, g.id from privado.progreso_personalizar(solo) g
	where privado.personalizar_abierto() and g.cumple and g.en is null
	on conflict do nothing
$$;

-- ───────────────────────── RPC ─────────────────────────

-- Lo que necesita la web. A quien no lo puede ver, solo {ve: false}. A los demás:
-- {ve, admin, abierto, trajes: {<invitado>: <traje>}, cosas: [{tipo, id, tengo, toca, lleva, meta}]}
-- Con varios requisitos, `lleva` y `meta` son cuántos cumple. No dice cómo se consigue. Error: 'sesion'
create or replace function public.personalizar(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	soy_admin boolean := privado.es_admin(quien);
	abierto boolean := privado.personalizar_abierto();
begin
	if not (coalesce(soy_admin, false) or abierto) then
		return jsonb_build_object('ve', false);
	end if;
	if abierto and not soy_admin then
		perform privado.repartir_personalizables(quien);
	end if;
	return jsonb_build_object(
		've', true, 'admin', soy_admin, 'abierto', abierto,
		'trajes', coalesce((select jsonb_object_agg(i.id, i.traje) from public.invitados i
			where i.traje is not null and i.visible and i.registrado_en is not null), '{}'::jsonb),
		'cosas', case when soy_admin then '[]'::jsonb else coalesce((
			select jsonb_agg(jsonb_build_object(
				'tipo', p.tipo, 'id', p.id, 'tengo', g.en is not null, 'toca', p.listo and coalesce(p.desde <= now(), true),
				'lleva', case when c.n = 1 then least(g.lleva[1], (p.requisitos -> 0 ->> 'meta')::integer) else c.cumplidos end,
				'meta', case when c.n = 1 then (p.requisitos -> 0 ->> 'meta')::integer else c.n end
			) order by p.tipo, p.orden)
			from privado.progreso_personalizar(quien) g
			join public.personalizables p on p.tipo = g.tipo and p.id = g.id
			cross join lateral (
				select count(*)::integer as n, (count(*) filter (where g.lleva[r.n] >= (r.req ->> 'meta')::integer))::integer as cumplidos
				from jsonb_array_elements(p.requisitos) with ordinality as r (req, n)
			) c
		), '[]'::jsonb) end
	);
end;
$$;

-- Le pone un traje a su Enrique (null: el de siempre). Los admins, cualquiera; los demás, solo si es suyo.
-- Errores: 'sesion', 'datos', 'cerrado', 'bloqueado'
create or replace function public.poner_traje(clave text, traje text default null) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if poner_traje.traje !~ '^[a-z0-9-]{1,30}$' then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	if not coalesce(privado.es_admin(quien), false) then
		if not privado.personalizar_abierto() then
			raise exception 'cerrado' using errcode = 'P0001';
		end if;
		if poner_traje.traje is not null and not exists (
			select 1 from public.invitado_personalizables s
			where s.invitado_id = quien and s.tipo = 'enrique' and s.id = poner_traje.traje
		) then
			raise exception 'bloqueado' using errcode = 'P0001';
		end if;
	end if;
	update public.invitados i set traje = poner_traje.traje where i.id = quien;
end;
$$;

-- Para /admin → Skins. {abierto, gente: [{id, nombre, apodo}], cosas: [{tipo, id, nombre, condicion, desde, listo,
-- requisitos: [{que, meta}], quienes: [{invitado, lleva, cumple, en}]}]}. En `quienes`, solo los que llevan algo.
-- Errores: 'sesion', 'no-admin'
create or replace function public.admin_personalizables(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	perform privado.repartir_personalizables();
	return jsonb_build_object(
		'abierto', privado.personalizar_abierto(),
		'gente', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'nombre', i.nombre, 'apodo', i.apodo) order by i.nombre)
			from public.invitados i where i.registrado_en is not null and i.visible and i.rol <> 'admin'), '[]'::jsonb),
		'cosas', coalesce((
			with g as materialized (select * from privado.progreso_personalizar())
			select jsonb_agg(jsonb_build_object(
				'tipo', p.tipo, 'id', p.id, 'nombre', p.nombre, 'condicion', p.condicion, 'desde', p.desde, 'listo', p.listo,
				'requisitos', (select jsonb_agg(jsonb_build_object('que', r.req ->> 'que', 'meta', (r.req ->> 'meta')::integer) order by r.n)
					from jsonb_array_elements(p.requisitos) with ordinality as r (req, n)),
				'quienes', coalesce((select jsonb_agg(jsonb_build_object('invitado', g.invitado, 'lleva', g.lleva, 'cumple', g.cumple, 'en', g.en))
					from g where g.tipo = p.tipo and g.id = p.id and (g.cumple or 0 < any (g.lleva))), '[]'::jsonb)
			) order by p.tipo, p.orden)
			from public.personalizables p
		), '[]'::jsonb)
	);
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on privado.v_personalizar from public, anon, authenticated;
revoke all on function privado.personalizar_abierto(), privado.progreso_personalizar(uuid), privado.repartir_personalizables(uuid)
	from public, anon, authenticated;
revoke all on function public.personalizar(text), public.poner_traje(text, text), public.admin_personalizables(text) from public, anon, authenticated;
grant execute on function public.personalizar(text), public.poner_traje(text, text), public.admin_personalizables(text) to anon, authenticated;
