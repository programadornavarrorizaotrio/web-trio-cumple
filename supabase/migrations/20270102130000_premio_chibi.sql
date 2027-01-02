-- Premio chibi: los 10 primeros que junten 43 cartas y pegatinas se llevan un chibi dibujado a mano con su foto.
-- No hay fecha de cierre: se acaba al llenarse las plazas. Los organizadores no compiten.
-- Los dibujos no están en la base: van en el repo (public/chibis/<plaza>.png y src/data/chibis.json).
-- EMPIEZA CERRADO (solo lo ven los admins y no se da ninguna plaza). Para abrirlo, sin publicar la web:
--   update public.ajustes set valor = 'true' where clave = 'chibi_abierto';   -- o una fecha, como reversos_abiertos
-- Contrato con el navegador: src/components/personalizar/premioChibi.ts y src/components/admin/datos.ts

-- ───────────────────────── Qué cuenta ─────────────────────────

-- Lista cerrada: una carta o pegatina nueva no cuenta si no se marca aquí
alter table public.acabados add column chibi boolean not null default false;
alter table public.pegatinas add column chibi boolean not null default false;

-- Todas las que hay menos Challenger (pide suerte en el casino) y Registro 67 (solo la tiene una persona)
update public.acabados set chibi = true where id not in ('challenger', 'registro67');
update public.pegatinas set chibi = true;

insert into public.ajustes (clave, valor, descripcion) values
	('chibi_abierto', 'false', 'Si se reparten las plazas del premio chibi (true, false o una fecha)'),
	('chibi_meta', '43', 'Cartas y pegatinas que hay que juntar para el premio chibi')
on conflict (clave) do nothing;

-- ───────────────────────── Plazas ─────────────────────────

-- Una vez dada, la plaza no se pierde aunque luego se quede sin alguna carta (la Ahumada, al anular la reserva)
create table public.chibi_ganadores (
	plaza smallint primary key check (plaza between 1 and 10),
	invitado_id uuid not null unique references public.invitados (id) on delete cascade,
	ganada_en timestamptz not null default now(),
	-- Cuándo se le enseñó que la había ganado. Null: todavía no.
	visto_en timestamptz,
	-- Si su carta sale con el chibi. No es una versión de `acabados`: así no entra en la colección ni en la funda
	en_carta boolean not null default true
);
alter table public.chibi_ganadores enable row level security;
revoke all on public.chibi_ganadores from anon, authenticated;

-- ───────────────────────── Funciones internas ─────────────────────────

create function privado.chibi_meta() returns integer
language sql stable
set search_path = ''
as $$ select coalesce((privado.ajuste('chibi_meta') #>> '{}')::integer, 43) $$;

-- Lo que cuenta de cada uno y cuándo lo consiguió
create function privado.chibi_piezas() returns table (invitado_id uuid, en timestamptz)
language sql stable
set search_path = ''
as $$
	select ia.invitado_id, ia.conseguido_en
	from public.invitado_acabados ia
	join public.acabados a on a.id = ia.acabado and a.chibi
	union all
	select ip.invitado_id, ip.conseguida_en
	from public.invitado_pegatinas ip
	join public.pegatinas p on p.id = ip.pegatina and p.chibi
$$;

-- Quién ha llegado a la meta y todavía no tiene plaza, y cuándo llegó
create function privado.chibi_esperando() returns table (invitado_id uuid, llego_en timestamptz)
language sql stable
set search_path = ''
as $$
	select t.invitado_id, t.en
	from (
		select c.invitado_id, c.en, row_number() over (partition by c.invitado_id order by c.en) as n
		from privado.chibi_piezas() c
	) t
	join public.invitados i on i.id = t.invitado_id and i.visible and i.rol <> 'admin'
	where t.n = privado.chibi_meta()
		and not exists (select 1 from public.chibi_ganadores g where g.invitado_id = t.invitado_id)
$$;

-- Da las plazas libres por orden de llegada a la meta. El bloqueo evita que dos a la vez se queden con la misma.
create function privado.chibi_repartir() returns void
language plpgsql
set search_path = ''
as $$
begin
	if not privado.ya_abierto('chibi_abierto')
		or (select count(*) from public.chibi_ganadores) >= 10
		or not exists (select 1 from privado.chibi_esperando()) then
		return;
	end if;

	perform pg_advisory_xact_lock(hashtext('premio_chibi'));

	insert into public.chibi_ganadores (plaza, invitado_id, ganada_en)
	select libre.plaza, cola.invitado_id, cola.llego_en
	from (
		select s.plaza, row_number() over (order by s.plaza) as turno
		from generate_series(1, 10) as s (plaza)
		where not exists (select 1 from public.chibi_ganadores g where g.plaza = s.plaza)
	) libre
	join (
		select e.invitado_id, e.llego_en, row_number() over (order by e.llego_en, e.invitado_id) as turno
		from privado.chibi_esperando() e
	) cola using (turno)
	on conflict do nothing;
end;
$$;

create function privado.chibi_disparador() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	perform privado.chibi_repartir();
	return null;
end;
$$;

create trigger invitado_acabados_chibi
	after insert on public.invitado_acabados
	for each statement execute function privado.chibi_disparador();

create trigger invitado_pegatinas_chibi
	after insert on public.invitado_pegatinas
	for each statement execute function privado.chibi_disparador();

-- Igual que en 20261226120000_pegatinas.sql, con `chibi`: su plaza del premio, si la lleva en la carta
create or replace function privado.cromo(i public.invitados) returns jsonb
language sql stable
set search_path = ''
as $$
	select jsonb_build_object(
		'id', i.id,
		'numero', i.numero,
		'nombre', i.nombre,
		'apodo', coalesce(i.apodo, i.nombre),
		'frase', i.frase,
		'foto', i.foto_path,
		'especial', i.especial or exists (select 1 from public.registro_67 r where r.invitado_id = i.id),
		'acabado', (select ia.acabado from public.invitado_acabados ia where ia.invitado_id = i.id and ia.puesto),
		'carta', i.carta,
		'pegatinas', (select jsonb_agg(ip.pegatina order by h.hueco)
			from generate_series(1, 3) as h (hueco)
			left join public.invitado_pegatinas ip on ip.invitado_id = i.id and ip.hueco = h.hueco),
		'chibi', (select g.plaza from public.chibi_ganadores g where g.invitado_id = i.id and g.en_carta)
	)
$$;

-- ───────────────────────── RPC ─────────────────────────

-- Cómo va el premio para quien pregunta. Null mientras esté cerrado (salvo a los admins, para probarlo).
-- {abierto, admin, meta, llevo, plazas, quedan, plaza (la suya o null), nueva (aún no se le ha enseñado), en_carta}. Error: 'sesion'.
create function public.premio_chibi(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if not privado.ya_abierto('chibi_abierto') and not privado.es_admin(quien) then
		return null;
	end if;

	-- Por si ya había quien llegaba al abrirse, o dos cosas ganadas a la vez
	perform privado.chibi_repartir();

	return jsonb_build_object(
		'abierto', privado.ya_abierto('chibi_abierto'),
		'admin', privado.es_admin(quien),
		'meta', privado.chibi_meta(),
		'llevo', (select count(*) from privado.chibi_piezas() c where c.invitado_id = quien),
		'plazas', 10,
		'quedan', 10 - (select count(*) from public.chibi_ganadores),
		'plaza', (select g.plaza from public.chibi_ganadores g where g.invitado_id = quien),
		'nueva', exists (select 1 from public.chibi_ganadores g where g.invitado_id = quien and g.visto_en is null),
		'en_carta', coalesce((select g.en_carta from public.chibi_ganadores g where g.invitado_id = quien), false)
	);
end;
$$;

-- Ya se le ha enseñado que ha ganado. Error: 'sesion'.
create function public.premio_chibi_visto(clave text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	update public.chibi_ganadores set visto_en = now() where invitado_id = quien and visto_en is null;
end;
$$;

-- Los ganadores, con su foto (ruta en el bucket `cromos`), para saber a quién dibujar. Errores: 'sesion', 'no-admin'.
create function public.admin_chibis(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	perform privado.chibi_repartir();
	return coalesce((
		select jsonb_agg(jsonb_build_object(
			'plaza', g.plaza, 'nombre', i.nombre, 'apodo', i.apodo, 'foto', i.foto_path, 'ganada', g.ganada_en
		) order by g.plaza)
		from public.chibi_ganadores g
		join public.invitados i on i.id = g.invitado_id
	), '[]'::jsonb);
end;
$$;

-- Los ganadores por orden de llegada, para el expositor de Inicio y el podio de Personalizar. Null mientras esté
-- cerrado (salvo a los admins). Error: 'sesion'.
create function public.chibis_ganadores(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if not privado.ya_abierto('chibi_abierto') and not privado.es_admin(quien) then
		return null;
	end if;
	return coalesce((
		select jsonb_agg(jsonb_build_object('plaza', g.plaza, 'apodo', coalesce(i.apodo, i.nombre)) order by g.plaza)
		from public.chibi_ganadores g
		join public.invitados i on i.id = g.invitado_id and i.visible
	), '[]'::jsonb);
end;
$$;

-- Llevar o quitar el chibi de su carta. Errores: 'sesion', 'no-existe' (no tiene plaza).
create function public.poner_chibi(clave text, puesto boolean) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	update public.chibi_ganadores set en_carta = puesto where invitado_id = quien;
	if not found then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function privado.chibi_meta(), privado.chibi_piezas(), privado.chibi_esperando(), privado.chibi_repartir(), privado.chibi_disparador()
	from public, anon, authenticated;
revoke all on function public.premio_chibi(text), public.premio_chibi_visto(text), public.admin_chibis(text),
	public.chibis_ganadores(text), public.poner_chibi(text, boolean)
	from public, anon, authenticated;
grant execute on function public.premio_chibi(text), public.premio_chibi_visto(text), public.admin_chibis(text),
	public.chibis_ganadores(text), public.poner_chibi(text, boolean)
	to anon, authenticated;
