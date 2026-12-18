-- Propuestas de los invitados: canciones para quien no usa Spotify (/canciones, las ve solo quien las propone
-- y los organizadores, que las meten en la lista) y juegos para la fiesta (/juegos, las ven todos).
-- Los organizadores las revisan en /admin → Inicio → Propuestas: marcan las canciones ya metidas en la lista
-- y pueden ocultar un juego. Ocultar no devuelve el hueco: el límite cuenta todo lo propuesto.
-- Contrato con el navegador: src/components/spotify/datos.ts, src/components/juegos/datos.ts
-- y src/components/admin/datos.ts

-- ───────────────────────── Tablas ─────────────────────────

create table public.canciones_propuestas (
	id bigint generated always as identity primary key,
	invitado_id uuid not null references public.invitados (id) on delete cascade,
	titulo text not null check (length(trim(titulo)) between 1 and 80),
	artista text not null check (length(trim(artista)) between 1 and 80),
	-- Cuándo la metió un organizador en la lista de Spotify (null: aún no)
	anadida_en timestamptz,
	created_at timestamptz not null default now()
);
create index canciones_propuestas_invitado_idx on public.canciones_propuestas (invitado_id);

create table public.juegos_propuestas (
	id bigint generated always as identity primary key,
	invitado_id uuid not null references public.invitados (id) on delete cascade,
	titulo text not null check (length(trim(titulo)) between 1 and 50),
	reglas text not null check (length(trim(reglas)) between 1 and 500),
	min_jugadores integer not null check (min_jugadores between 1 and 50),
	-- Null: sin límite
	max_jugadores integer check (max_jugadores between 1 and 50),
	lugar text not null check (lugar in ('dentro', 'fuera', 'igual')),
	visible boolean not null default true,
	created_at timestamptz not null default now(),
	check (max_jugadores is null or max_jugadores >= min_jugadores)
);
create index juegos_propuestas_invitado_idx on public.juegos_propuestas (invitado_id);

alter table public.canciones_propuestas enable row level security;
alter table public.juegos_propuestas enable row level security;

-- Límites por invitado (los mismos que MAX_CANCIONES y MAX_JUEGOS en la web)
create function privado.max_canciones() returns integer language sql immutable set search_path = '' as $$ select 4 $$;
create function privado.max_juegos() returns integer language sql immutable set search_path = '' as $$ select 3 $$;

-- ───────────────────────── Canciones ─────────────────────────

-- Las canciones que ha propuesto, en orden: [{titulo, artista, anadida}]. Error: 'sesion'.
create function public.mis_canciones(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	return coalesce((
		select jsonb_agg(jsonb_build_object('titulo', c.titulo, 'artista', c.artista, 'anadida', c.anadida_en is not null) order by c.id)
		from public.canciones_propuestas c
		where c.invitado_id = quien
	), '[]'::jsonb);
end;
$$;

-- Propone una canción y devuelve sus canciones, como `mis_canciones`. Errores: 'sesion', 'datos', 'limite'.
create function public.proponer_cancion(clave text, titulo text, artista text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	t text := trim(coalesce(proponer_cancion.titulo, ''));
	a text := trim(coalesce(proponer_cancion.artista, ''));
begin
	if length(t) not between 1 and 80 or length(a) not between 1 and 80 then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	-- Bloquea al invitado: dos envíos a la vez no se saltan el límite
	perform 1 from public.invitados i where i.id = quien for update;
	if (select count(*) from public.canciones_propuestas c where c.invitado_id = quien) >= privado.max_canciones() then
		raise exception 'limite' using errcode = 'P0001';
	end if;
	insert into public.canciones_propuestas (invitado_id, titulo, artista) values (quien, t, a);
	return public.mis_canciones(clave);
end;
$$;

-- ───────────────────────── Juegos ─────────────────────────

create function privado.juego_json(j public.juegos_propuestas, autor text, quien uuid) returns jsonb
language sql stable
set search_path = ''
as $$
	select jsonb_build_object(
		'id', j.id::text, 'titulo', j.titulo, 'reglas', j.reglas, 'minJugadores', j.min_jugadores,
		'maxJugadores', j.max_jugadores, 'lugar', j.lugar, 'autor', autor, 'mio', j.invitado_id = quien
	)
$$;

-- Los juegos de todos, del más nuevo al más antiguo, con `mio` marcado. Sin los ocultos ni los de
-- invitados ocultos. Error: 'sesion'.
create function public.listar_juegos(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	return coalesce((
		select jsonb_agg(privado.juego_json(j, i.nombre, quien) order by j.id desc)
		from public.juegos_propuestas j
		join public.invitados i on i.id = j.invitado_id
		where j.visible and i.visible
	), '[]'::jsonb);
end;
$$;

-- Propone un juego y lo devuelve como en `listar_juegos`. `max_jugadores` null: sin límite.
-- Errores: 'sesion', 'datos', 'limite'.
create function public.proponer_juego(
	clave text, titulo text, reglas text, min_jugadores integer, max_jugadores integer, lugar text
) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	t text := trim(coalesce(proponer_juego.titulo, ''));
	r text := trim(coalesce(proponer_juego.reglas, ''));
	nuevo public.juegos_propuestas;
	autor text;
begin
	if length(t) not between 1 and 50 or length(r) not between 1 and 500
		or coalesce(proponer_juego.min_jugadores, 0) not between 1 and 50
		or (proponer_juego.max_jugadores is not null and proponer_juego.max_jugadores not between proponer_juego.min_jugadores and 50)
		or coalesce(proponer_juego.lugar, '') not in ('dentro', 'fuera', 'igual') then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	select i.nombre into autor from public.invitados i where i.id = quien for update;
	if (select count(*) from public.juegos_propuestas j where j.invitado_id = quien) >= privado.max_juegos() then
		raise exception 'limite' using errcode = 'P0001';
	end if;
	insert into public.juegos_propuestas as j (invitado_id, titulo, reglas, min_jugadores, max_jugadores, lugar)
	values (quien, t, r, proponer_juego.min_jugadores, proponer_juego.max_jugadores, proponer_juego.lugar)
	returning * into nuevo;
	return privado.juego_json(nuevo, autor, quien);
end;
$$;

-- ───────────────────────── RPC de admin ─────────────────────────

-- Todas las propuestas: canciones (primero las que faltan por meter) y juegos (del más nuevo al más antiguo,
-- también los ocultos). Errores: 'sesion', 'no-admin'.
create function public.admin_propuestas(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	return jsonb_build_object(
		'canciones', coalesce((
			select jsonb_agg(jsonb_build_object(
				'id', c.id, 'titulo', c.titulo, 'artista', c.artista, 'autor', i.nombre,
				'anadida', c.anadida_en is not null, 'creadoEn', c.created_at
			) order by c.anadida_en is not null, c.id)
			from public.canciones_propuestas c
			join public.invitados i on i.id = c.invitado_id
		), '[]'::jsonb),
		'juegos', coalesce((
			select jsonb_agg(jsonb_build_object(
				'id', j.id, 'titulo', j.titulo, 'reglas', j.reglas, 'minJugadores', j.min_jugadores,
				'maxJugadores', j.max_jugadores, 'lugar', j.lugar, 'autor', i.nombre, 'visible', j.visible,
				'creadoEn', j.created_at
			) order by j.id desc)
			from public.juegos_propuestas j
			join public.invitados i on i.id = j.invitado_id
		), '[]'::jsonb)
	);
end;
$$;

-- Marca (o desmarca) una canción como ya metida en la lista de Spotify. Error: 'no-existe'.
create function public.admin_cancion_anadida(clave text, cancion bigint, anadida boolean) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	admin uuid := privado.admin_de_clave(clave);
begin
	update public.canciones_propuestas c
	set anadida_en = case when admin_cancion_anadida.anadida then coalesce(c.anadida_en, now()) end
	where c.id = admin_cancion_anadida.cancion;
	if not found then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
	perform privado.apuntar(admin, 'cancion-anadida', jsonb_build_object('id', admin_cancion_anadida.cancion, 'anadida', admin_cancion_anadida.anadida));
end;
$$;

-- Oculta (o vuelve a enseñar) un juego propuesto. Error: 'no-existe'.
create function public.admin_juego_visible(clave text, juego bigint, visible boolean) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	admin uuid := privado.admin_de_clave(clave);
begin
	update public.juegos_propuestas j set visible = coalesce(admin_juego_visible.visible, true) where j.id = admin_juego_visible.juego;
	if not found then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
	perform privado.apuntar(admin, 'juego-visible', jsonb_build_object('id', admin_juego_visible.juego, 'visible', admin_juego_visible.visible));
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on all tables in schema public from anon, authenticated;
revoke all on function
	privado.max_canciones(),
	privado.max_juegos(),
	privado.juego_json(public.juegos_propuestas, text, uuid)
from public, anon, authenticated;
revoke all on function
	public.mis_canciones(text),
	public.proponer_cancion(text, text, text),
	public.listar_juegos(text),
	public.proponer_juego(text, text, text, integer, integer, text),
	public.admin_propuestas(text),
	public.admin_cancion_anadida(text, bigint, boolean),
	public.admin_juego_visible(text, bigint, boolean)
from public, anon, authenticated;
grant execute on function
	public.mis_canciones(text),
	public.proponer_cancion(text, text, text),
	public.listar_juegos(text),
	public.proponer_juego(text, text, text, integer, integer, text),
	public.admin_propuestas(text),
	public.admin_cancion_anadida(text, bigint, boolean),
	public.admin_juego_visible(text, bigint, boolean)
to anon, authenticated;
