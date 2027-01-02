-- Al ganar una skin de Enrique o un reverso de la carta, la web se lo enseña una vez, con su animación. Aquí se apunta cuáles
-- ha visto ya cada uno. Mientras Personalizar siga cerrado no hay nada que enseñar.
-- Contrato con el navegador: src/components/personalizar/secreto.ts

alter table public.invitado_personalizables add column visto_en timestamptz;

-- La ropa de Enrique y los reversos se abren por separado: los reversos, a la vez o más tarde. En los dos ajustes vale true,
-- false o una fecha («2027-02-01T12:00:00+01:00»), y al llegar se abre solo.
insert into public.ajustes (clave, valor, descripcion) values
	('reversos_abiertos', 'false', 'Si todos ven los reversos de la carta (true, false o una fecha). Antes hay que abrir personalizar_abierto')
on conflict (clave) do nothing;

create function privado.ya_abierto(ajuste text) returns boolean
language sql stable
set search_path = ''
as $$
	select coalesce((
		select case jsonb_typeof(v.valor)
			when 'boolean' then v.valor = 'true'::jsonb
			when 'string' then (v.valor #>> '{}')::timestamptz <= now()
		end
		from (select privado.ajuste(ya_abierto.ajuste) as valor) v
	), false)
$$;
create or replace function privado.personalizar_abierto() returns boolean
language sql stable
set search_path = ''
as $$ select privado.ya_abierto('personalizar_abierto') $$;
create function privado.reversos_abiertos() returns boolean
language sql stable
set search_path = ''
as $$ select privado.personalizar_abierto() and privado.ya_abierto('reversos_abiertos') $$;

-- Igual que antes, pero de los reversos no da nada hasta que se abran
create or replace function privado.repartir_personalizables(solo uuid default null) returns void
language sql
set search_path = ''
as $$
	insert into public.invitado_personalizables (invitado_id, tipo, id)
	select g.invitado, g.tipo, g.id from privado.progreso_personalizar(solo) g
	where privado.personalizar_abierto() and (g.tipo <> 'reverso' or privado.reversos_abiertos()) and g.cumple and g.en is null
	on conflict do nothing
$$;

-- Igual que en 20261231210000_personalizar.sql, con `nuevo` en cada cosa y `reversos`: si ya están abiertos (si no, a los
-- invitados no les llega nada de ellos).
-- Lo que necesita la web. A quien no lo puede ver, solo {ve: false}. A los demás:
-- {ve, admin, abierto, reversos, trajes: {<invitado>: <traje>}, cosas: [{tipo, id, tengo, nuevo, toca, lleva, meta}]}
-- `nuevo`: es suya y aún no se le ha enseñado
-- Con varios requisitos, `lleva` y `meta` son cuántos cumple. No dice cómo se consigue. Error: 'sesion'
create or replace function public.personalizar(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	soy_admin boolean := privado.es_admin(quien);
	abierto boolean := privado.personalizar_abierto();
	con_reversos boolean := privado.reversos_abiertos();
begin
	if not (coalesce(soy_admin, false) or abierto) then
		return jsonb_build_object('ve', false);
	end if;
	if abierto and not soy_admin then
		perform privado.repartir_personalizables(quien);
	end if;
	return jsonb_build_object(
		've', true, 'admin', soy_admin, 'abierto', abierto, 'reversos', con_reversos,
		'trajes', coalesce((select jsonb_object_agg(i.id, i.traje) from public.invitados i
			where i.traje is not null and i.visible and i.registrado_en is not null), '{}'::jsonb),
		'cosas', case when soy_admin then '[]'::jsonb else coalesce((
			select jsonb_agg(jsonb_build_object(
				'tipo', p.tipo, 'id', p.id, 'tengo', g.en is not null, 'nuevo', s.en is not null and s.visto_en is null, 'toca', p.listo and coalesce(p.desde <= now(), true),
				'lleva', case when c.n = 1 then least(g.lleva[1], (p.requisitos -> 0 ->> 'meta')::integer) else c.cumplidos end,
				'meta', case when c.n = 1 then (p.requisitos -> 0 ->> 'meta')::integer else c.n end
			) order by p.tipo, p.orden)
			from privado.progreso_personalizar(quien) g
			join public.personalizables p on p.tipo = g.tipo and p.id = g.id and (p.tipo <> 'reverso' or con_reversos)
			left join public.invitado_personalizables s on s.invitado_id = quien and s.tipo = g.tipo and s.id = g.id
			cross join lateral (
				select count(*)::integer as n, (count(*) filter (where g.lleva[r.n] >= (r.req ->> 'meta')::integer))::integer as cumplidos
				from jsonb_array_elements(p.requisitos) with ordinality as r (req, n)
			) c
		), '[]'::jsonb) end
	);
end;
$$;

-- Para /admin → Skins. Igual que antes, con `reversos`: si ya están abiertos
create or replace function public.admin_personalizables(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	perform privado.repartir_personalizables();
	return jsonb_build_object(
		'abierto', privado.personalizar_abierto(),
		'reversos', privado.reversos_abiertos(),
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

-- Ya se le ha enseñado todo lo suyo. Error: 'sesion'
create function public.desbloqueos_vistos(clave text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	update public.invitado_personalizables s set visto_en = now() where s.invitado_id = quien and s.visto_en is null;
end;
$$;

revoke all on function privado.ya_abierto(text), privado.personalizar_abierto(), privado.reversos_abiertos(), privado.repartir_personalizables(uuid)
	from public, anon, authenticated;
revoke all on function public.personalizar(text), public.desbloqueos_vistos(text), public.admin_personalizables(text) from public, anon, authenticated;
grant execute on function public.personalizar(text), public.desbloqueos_vistos(text), public.admin_personalizables(text) to anon, authenticated;
