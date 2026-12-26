-- Menciones en Tuenti: etiquetar a alguien sin subir una foto. Al escribir un estado o un comentario, «@» abre la
-- lista de gente y el nombre elegido queda en el texto («@Marta»). Quién se ha mencionado se guarda aparte (el texto
-- es solo texto) y la web pinta cada «@Nombre» como enlace a esa persona.
-- La pegatina Paparazzi (20261226200000_pegatina_paparazzi.sql) cuenta ahora a la gente etiquetada y a la mencionada.
-- Contrato con el navegador: src/components/fotos/datos.ts

-- ───────────────────────── Tabla ─────────────────────────

create table public.fiesta_menciones (
	id bigint generated always as identity primary key,
	-- A quién se menciona y quién lo menciona (los mismos nombres que en `fiesta_etiquetas`)
	invitado_id uuid not null references public.invitados (id) on delete cascade,
	puesta_por uuid references public.invitados (id) on delete set null,
	-- En un estado o en un comentario: exactamente uno de los dos
	estado_id bigint references public.fiesta_estados (id) on delete cascade,
	comentario_id bigint references public.fiesta_comentarios (id) on delete cascade,
	creada_en timestamptz not null default now(),
	check ((estado_id is null) <> (comentario_id is null)),
	unique (estado_id, invitado_id),
	unique (comentario_id, invitado_id)
);
create index fiesta_menciones_invitado_idx on public.fiesta_menciones (invitado_id);
create index fiesta_menciones_puesta_por_idx on public.fiesta_menciones (puesta_por);

alter table public.fiesta_menciones enable row level security;
revoke all on public.fiesta_menciones from anon, authenticated;

-- ───────────────────────── Funciones internas ─────────────────────────

-- A quién menciona un estado o un comentario (sus cromos), en el orden en que se mencionaron
create function privado.menciones_de(estado bigint, comentario bigint) returns jsonb
language sql stable
set search_path = ''
as $$
	select coalesce(jsonb_agg(privado.cromo(i) order by m.id), '[]'::jsonb)
	from public.fiesta_menciones m
	join public.invitados i on i.id = m.invitado_id
	where (m.estado_id = estado or m.comentario_id = comentario) and i.visible
$$;

-- Apunta las menciones de un estado o un comentario recién publicado: solo invitados visibles, como mucho 10
create function privado.mencionar(quien uuid, gente uuid[], estado bigint, comentario bigint) returns void
language sql
set search_path = ''
as $$
	insert into public.fiesta_menciones (invitado_id, puesta_por, estado_id, comentario_id)
	select i.id, quien, estado, comentario
	from public.invitados i
	where i.visible and i.id = any (coalesce(gente, '{}'))
	limit 10
	on conflict do nothing
$$;

-- El comentario y el estado, como antes pero con sus menciones
create or replace function privado.comentario_fiesta(c public.fiesta_comentarios) returns jsonb
language sql stable
set search_path = ''
as $$
	select jsonb_build_object('id', c.id, 'texto', c.texto, 'creada', c.creada_en, 'autor', privado.cromo(i),
		'menciones', privado.menciones_de(null, c.id))
	from public.invitados i
	where i.id = c.invitado_id
$$;

create or replace function privado.estado_fiesta(e public.fiesta_estados) returns jsonb
language sql stable
set search_path = ''
as $$
	select jsonb_build_object(
		'id', e.id,
		'texto', e.texto,
		'creada', e.creada_en,
		'autor', privado.cromo(i),
		'comentarios', privado.comentarios_de(null, e.id),
		'menciones', privado.menciones_de(e.id, null)
	)
	from public.invitados i
	where i.id = e.invitado_id
$$;

-- Paparazzi: personas distintas (sin contarse a uno mismo) entre las que ha etiquetado y las que ha mencionado.
-- Vale para los dos disparadores: las dos tablas tienen `invitado_id` y `puesta_por`.
create or replace function privado.pegatina_paparazzi() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	if new.puesta_por is not null and new.invitado_id <> new.puesta_por
		and (select count(distinct x.invitado_id) from (
				select t.invitado_id from public.fiesta_etiquetas t where t.puesta_por = new.puesta_por
				union
				select m.invitado_id from public.fiesta_menciones m where m.puesta_por = new.puesta_por
			) x where x.invitado_id <> new.puesta_por) >= privado.paparazzi_minimo() then
		perform privado.dar_pegatina(new.puesta_por, 'paparazzi');
	end if;
	return null;
end;
$$;

create trigger fiesta_menciones_paparazzi
	after insert on public.fiesta_menciones
	for each row execute function privado.pegatina_paparazzi();

-- ───────────────────────── RPC ─────────────────────────

-- Como antes, con `menciones`: los ids de la gente mencionada en el texto. Hay que quitar las de antes: con un
-- parámetro más serían otra función, y las llamadas sin menciones no sabrían cuál elegir.
drop function public.publicar_estado(text, text);
drop function public.comentar(text, text, bigint, bigint);

-- Publica un estado y lo devuelve. Máximo 20 por hora. Errores: 'sesion', 'datos', 'demasiados'.
create function public.publicar_estado(clave text, texto text, menciones uuid[] default null) returns jsonb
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
	perform privado.mencionar(quien, publicar_estado.menciones, e.id, null);
	return privado.estado_fiesta(e);
end;
$$;

-- Comenta una foto (`foto_id`) o un estado (`estado_id`), uno de los dos, y devuelve el comentario.
-- Máximo 60 por hora. Errores: 'sesion', 'datos', 'no-existe', 'demasiados'.
create function public.comentar(clave text, texto text, foto_id bigint default null, estado_id bigint default null,
	menciones uuid[] default null) returns jsonb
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
	perform privado.mencionar(quien, comentar.menciones, null, c.id);
	return privado.comentario_fiesta(c);
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function privado.menciones_de(bigint, bigint), privado.mencionar(uuid, uuid[], bigint, bigint) from public, anon, authenticated;
revoke all on function
	public.publicar_estado(text, text, uuid[]),
	public.comentar(text, text, bigint, bigint, uuid[])
from public, anon, authenticated;
grant execute on function
	public.publicar_estado(text, text, uuid[]),
	public.comentar(text, text, bigint, bigint, uuid[])
to anon, authenticated;
