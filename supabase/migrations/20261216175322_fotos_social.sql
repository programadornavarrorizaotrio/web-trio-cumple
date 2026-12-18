-- Fotos de la fiesta, parte social (/fotos al estilo de las redes de 2008): estados, comentarios, etiquetas
-- y quién está conectado. Va sobre 20261202100000_fotos_fiesta.sql.
-- Contrato con el navegador: src/components/fotos/datos.ts
--
-- - Estados («Actualiza tu estado»): frases de hasta 140 caracteres que salen en Novedades junto a las fotos.
-- - Comentarios: bajo una foto o un estado, de hasta 200 caracteres.
-- - Etiquetas: quién sale en cada foto. Cualquiera puede etiquetar y desetiquetar en cualquier foto.
-- - Conectado: alguien con una sesión usada en los últimos 5 minutos. `privado.invitado_de_clave` ya apunta
--   `sesiones.usada_en` en cada RPC, y el muro pregunta cada 20 s mientras está a la vista.
-- Borrar oculta (`visible = false`), como con las fotos: solo el autor o un admin (queda apuntado).
-- Los estados, comentarios y etiquetas no dependen del plazo de `fotos_plazo`: solo la subida de fotos.
-- Las «visitas a tu perfil» de la web son inventadas a propósito: no se guardan.

-- ───────────────────────── Tablas ─────────────────────────

create table public.fiesta_estados (
	id bigint generated always as identity primary key,
	invitado_id uuid not null references public.invitados (id) on delete cascade,
	texto text not null check (length(trim(texto)) between 1 and 140),
	visible boolean not null default true,
	creada_en timestamptz not null default now()
);
create index fiesta_estados_muro_idx on public.fiesta_estados (creada_en desc) where visible;
create index fiesta_estados_invitado_idx on public.fiesta_estados (invitado_id, creada_en);

create table public.fiesta_comentarios (
	id bigint generated always as identity primary key,
	invitado_id uuid not null references public.invitados (id) on delete cascade,
	-- En una foto o en un estado: exactamente uno de los dos
	foto_id bigint references public.fiesta_fotos (id) on delete cascade,
	estado_id bigint references public.fiesta_estados (id) on delete cascade,
	texto text not null check (length(trim(texto)) between 1 and 200),
	visible boolean not null default true,
	creada_en timestamptz not null default now(),
	check ((foto_id is null) <> (estado_id is null))
);
create index fiesta_comentarios_foto_idx on public.fiesta_comentarios (foto_id, creada_en) where visible;
create index fiesta_comentarios_estado_idx on public.fiesta_comentarios (estado_id, creada_en) where visible;
create index fiesta_comentarios_invitado_idx on public.fiesta_comentarios (invitado_id, creada_en);

create table public.fiesta_etiquetas (
	foto_id bigint not null references public.fiesta_fotos (id) on delete cascade,
	invitado_id uuid not null references public.invitados (id) on delete cascade,
	-- Quién puso la etiqueta
	puesta_por uuid references public.invitados (id) on delete set null,
	creada_en timestamptz not null default now(),
	primary key (foto_id, invitado_id)
);
create index fiesta_etiquetas_invitado_idx on public.fiesta_etiquetas (invitado_id);

alter table public.fiesta_estados enable row level security;
alter table public.fiesta_comentarios enable row level security;
alter table public.fiesta_etiquetas enable row level security;

-- ───────────────────────── Funciones internas ─────────────────────────

-- Lanza 'demasiados' si el invitado ha escrito más de `maximo` filas en la última hora en esa tabla
create function privado.exigir_ritmo(quien uuid, tabla text, maximo integer) returns void
language plpgsql stable
set search_path = ''
as $$
declare
	n integer;
begin
	if tabla = 'estados' then
		select count(*) into n from public.fiesta_estados e where e.invitado_id = quien and e.creada_en > now() - interval '1 hour';
	else
		select count(*) into n from public.fiesta_comentarios c where c.invitado_id = quien and c.creada_en > now() - interval '1 hour';
	end if;
	if n >= maximo then
		raise exception 'demasiados' using errcode = 'P0001';
	end if;
end;
$$;

-- Un comentario tal y como lo pinta la web
create function privado.comentario_fiesta(c public.fiesta_comentarios) returns jsonb
language sql stable
set search_path = ''
as $$
	select jsonb_build_object('id', c.id, 'texto', c.texto, 'creada', c.creada_en, 'autor', privado.cromo(i))
	from public.invitados i
	where i.id = c.invitado_id
$$;

-- Los comentarios visibles de una foto o de un estado, del más antiguo al más nuevo
create function privado.comentarios_de(foto bigint, estado bigint) returns jsonb
language sql stable
set search_path = ''
as $$
	select coalesce(jsonb_agg(privado.comentario_fiesta(c) order by c.creada_en, c.id), '[]'::jsonb)
	from public.fiesta_comentarios c
	join public.invitados i on i.id = c.invitado_id
	where c.visible and i.visible
		and (c.foto_id = foto or c.estado_id = estado)
$$;

-- Quién sale en una foto (sus cromos), por número de álbum
create function privado.etiquetados_de(foto bigint) returns jsonb
language sql stable
set search_path = ''
as $$
	select coalesce(jsonb_agg(privado.cromo(i) order by i.numero), '[]'::jsonb)
	from public.fiesta_etiquetas t
	join public.invitados i on i.id = t.invitado_id
	where t.foto_id = foto and i.visible
$$;

-- La foto del muro ahora lleva también sus etiquetas y comentarios (`listar_fotos` y `publicar_foto` la usan)
create or replace function privado.foto_fiesta(f public.fiesta_fotos) returns jsonb
language sql stable
set search_path = ''
as $$
	select jsonb_build_object(
		'id', f.id,
		'ruta', f.ruta,
		'descripcion', f.descripcion,
		'creada', f.creada_en,
		'autor', privado.cromo(i),
		'etiquetados', privado.etiquetados_de(f.id),
		'comentarios', privado.comentarios_de(f.id, null)
	)
	from public.invitados i
	where i.id = f.invitado_id
$$;

create function privado.estado_fiesta(e public.fiesta_estados) returns jsonb
language sql stable
set search_path = ''
as $$
	select jsonb_build_object(
		'id', e.id,
		'texto', e.texto,
		'creada', e.creada_en,
		'autor', privado.cromo(i),
		'comentarios', privado.comentarios_de(null, e.id)
	)
	from public.invitados i
	where i.id = e.invitado_id
$$;

-- ───────────────────────── RPC: estados ─────────────────────────

-- Los estados visibles, del más nuevo al más antiguo (los 200 últimos). Errores: 'sesion'.
create function public.listar_estados(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.invitado_de_clave(clave);
	return coalesce((
		select jsonb_agg(privado.estado_fiesta(x) order by x.creada_en desc, x.id desc)
		from (
			select e.*
			from public.fiesta_estados e
			join public.invitados i on i.id = e.invitado_id
			where e.visible and i.visible
			order by e.creada_en desc, e.id desc
			limit 200
		) x
	), '[]'::jsonb);
end;
$$;

-- Publica un estado y lo devuelve. Máximo 20 por hora. Errores: 'sesion', 'datos', 'demasiados'.
create function public.publicar_estado(clave text, texto text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	limpio text := trim(coalesce(publicar_estado.texto, ''));
	e public.fiesta_estados;
begin
	if length(limpio) not between 1 and 140 then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	perform privado.exigir_ritmo(quien, 'estados', 20);
	insert into public.fiesta_estados (invitado_id, texto) values (quien, limpio) returning * into e;
	return privado.estado_fiesta(e);
end;
$$;

-- Oculta un estado: su autor o un admin. Errores: 'sesion', 'no-existe', 'no-es-tuyo'.
create function public.borrar_estado(clave text, id bigint) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	e public.fiesta_estados;
begin
	select * into e from public.fiesta_estados x where x.id = borrar_estado.id and x.visible;
	if not found then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
	if e.invitado_id <> quien then
		if not privado.es_admin(quien) then
			raise exception 'no-es-tuyo' using errcode = 'P0001';
		end if;
		perform privado.apuntar(quien, 'borrar-estado', jsonb_build_object('estado', e.id, 'autor', e.invitado_id, 'texto', e.texto));
	end if;
	update public.fiesta_estados x set visible = false where x.id = e.id;
end;
$$;

-- ───────────────────────── RPC: comentarios ─────────────────────────

-- Comenta una foto (`foto_id`) o un estado (`estado_id`), uno de los dos, y devuelve el comentario.
-- Máximo 60 por hora. Errores: 'sesion', 'datos', 'no-existe', 'demasiados'.
create function public.comentar(clave text, texto text, foto_id bigint default null, estado_id bigint default null) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	limpio text := trim(coalesce(comentar.texto, ''));
	c public.fiesta_comentarios;
begin
	if length(limpio) not between 1 and 200 or (comentar.foto_id is null) = (comentar.estado_id is null) then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	if comentar.foto_id is not null and not exists (select 1 from public.fiesta_fotos f where f.id = comentar.foto_id and f.visible)
		or comentar.estado_id is not null and not exists (select 1 from public.fiesta_estados e where e.id = comentar.estado_id and e.visible) then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
	perform privado.exigir_ritmo(quien, 'comentarios', 60);
	insert into public.fiesta_comentarios (invitado_id, foto_id, estado_id, texto)
	values (quien, comentar.foto_id, comentar.estado_id, limpio)
	returning * into c;
	return privado.comentario_fiesta(c);
end;
$$;

-- Oculta un comentario: su autor o un admin. Errores: 'sesion', 'no-existe', 'no-es-tuyo'.
create function public.borrar_comentario(clave text, id bigint) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	c public.fiesta_comentarios;
begin
	select * into c from public.fiesta_comentarios x where x.id = borrar_comentario.id and x.visible;
	if not found then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
	if c.invitado_id <> quien then
		if not privado.es_admin(quien) then
			raise exception 'no-es-tuyo' using errcode = 'P0001';
		end if;
		perform privado.apuntar(quien, 'borrar-comentario', jsonb_build_object('comentario', c.id, 'autor', c.invitado_id, 'texto', c.texto));
	end if;
	update public.fiesta_comentarios x set visible = false where x.id = c.id;
end;
$$;

-- ───────────────────────── RPC: etiquetas y gente ─────────────────────────

-- Deja en la foto exactamente a esta gente (lista vacía = nadie) y devuelve quién sale. Se ignoran los ids
-- que no son invitados visibles. Máximo 30 por foto. Errores: 'sesion', 'no-existe', 'datos'.
create function public.etiquetar(clave text, foto_id bigint, invitados uuid[]) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	elegidos uuid[] := array(select distinct unnest(coalesce(etiquetar.invitados, '{}')));
begin
	if cardinality(elegidos) > 30 then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	if not exists (select 1 from public.fiesta_fotos f where f.id = etiquetar.foto_id and f.visible) then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
	delete from public.fiesta_etiquetas t where t.foto_id = etiquetar.foto_id and not (t.invitado_id = any (elegidos));
	insert into public.fiesta_etiquetas (foto_id, invitado_id, puesta_por)
	select etiquetar.foto_id, i.id, quien
	from public.invitados i
	where i.id = any (elegidos) and i.visible
	on conflict do nothing;
	return privado.etiquetados_de(etiquetar.foto_id);
end;
$$;

-- Ids de los invitados con una sesión usada en los últimos 5 minutos (el punto verde). Errores: 'sesion'.
create function public.conectados(clave text) returns uuid[]
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.invitado_de_clave(clave);
	return array(
		select distinct s.invitado_id
		from public.sesiones s
		join public.invitados i on i.id = s.invitado_id
		where s.revocada_en is null and s.usada_en > now() - interval '5 minutes' and i.visible
	);
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

-- Supabase da EXECUTE a anon en cada función nueva de `public`: se quita y se da explícitamente.
revoke all on all tables in schema public from anon, authenticated;
revoke all on function
	privado.exigir_ritmo(uuid, text, integer),
	privado.comentario_fiesta(public.fiesta_comentarios),
	privado.comentarios_de(bigint, bigint),
	privado.etiquetados_de(bigint),
	privado.foto_fiesta(public.fiesta_fotos),
	privado.estado_fiesta(public.fiesta_estados)
from public, anon, authenticated;
revoke all on function
	public.listar_estados(text),
	public.publicar_estado(text, text),
	public.borrar_estado(text, bigint),
	public.comentar(text, text, bigint, bigint),
	public.borrar_comentario(text, bigint),
	public.etiquetar(text, bigint, uuid[]),
	public.conectados(text)
from public, anon, authenticated;
grant execute on function
	public.listar_estados(text),
	public.publicar_estado(text, text),
	public.borrar_estado(text, bigint),
	public.comentar(text, text, bigint, bigint),
	public.borrar_comentario(text, bigint),
	public.etiquetar(text, bigint, uuid[]),
	public.conectados(text)
to anon, authenticated;
