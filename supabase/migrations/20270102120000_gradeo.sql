-- La funda gradeada («PSA»: Perjudicados Sin Arreglo). Cada invitado manda su carta a gradear y Enrique le pone una nota
-- del 0 al 10 según cuántas piezas tiene entre versiones de carta (acabados) y pegatinas. Hasta que no la manda, no
-- tiene funda. Cuando consigue más piezas puede volver a mandarla; la nota nunca baja, aunque pierda alguna pieza.
-- Los admins tienen todas las piezas de regalo, así que van «fuera de concurso»: su nota es 'juez'.
--
-- MIENTRAS NO SE ABRA SOLO LO VEN LOS ADMINS, y lo decide la base: a los demás no les llega nada. Para abrirla a todos
-- sin publicar la web (true, o una fecha y al llegar se abre sola):
--   update public.ajustes set valor = '"2027-01-08T12:00:00+01:00"' where clave = 'funda_abierta';
--
-- Solo añade cosas: la nota va en su propia RPC (`gradeos`) y no en privado.cromo, para no redefinirla.
-- Contrato con el navegador: src/components/cromos/gradeo.ts

insert into public.ajustes (clave, valor, descripcion) values
	('funda_abierta', 'false', 'Si todos pueden mandar su carta a gradear y ver las fundas (true, false o una fecha). Si no, solo los admins')
on conflict (clave) do nothing;

create table public.gradeos (
	invitado_id uuid primary key references public.invitados (id) on delete cascade,
	-- En los admins no cuenta (se enseña 'juez')
	nota smallint not null check (nota between 0 and 10),
	-- Si quiere que se vea la funda
	puesta boolean not null default true,
	gradeada_en timestamptz not null default now()
);
alter table public.gradeos enable row level security;

-- ───────────────────────── Funciones internas ─────────────────────────

create function privado.ve_gradeo(quien uuid) returns boolean
language sql stable
set search_path = ''
as $$ select coalesce(privado.es_admin(quien), false) or privado.ya_abierto('funda_abierta') $$;

-- Piezas que hacen falta para el 1, el 2… y el 10. Del 1 al 9, fijas; el 10 tiene que costar siempre: el 80 % de todas las
-- que haya (40 de 50), así que sube solo al añadir coleccionables. Quien ya tenga un 10 lo conserva.
-- La misma escala, para los datos de ejemplo, en funda.ts.
create function privado.escala_gradeo() returns integer[]
language sql stable
set search_path = ''
as $$
	select array[1, 3, 6, 10, 15, 20, 25, 30, 36] || greatest(37, ceil(0.8 * (
		(select count(*) from public.acabados) + (select count(*) from public.pegatinas)
	)))::integer
$$;

create function privado.piezas_gradeo(quien uuid) returns integer
language sql stable
set search_path = ''
as $$
	select ((select count(*) from public.invitado_acabados ia where ia.invitado_id = quien)
		+ (select count(*) from public.invitado_pegatinas ip where ip.invitado_id = quien))::integer
$$;

-- La nota que le tocaría ahora mismo
create function privado.nota_gradeo(quien uuid) returns smallint
language sql stable
set search_path = ''
as $$ select count(*)::smallint from unnest(privado.escala_gradeo()) as minimo where minimo <= privado.piezas_gradeo(quien) $$;

-- Cómo va: `ve` (true), `admin`, `abierto`, `nota` (null: sin gradear; 'juez': admin), `puesta`, `piezas`, `faltan` (piezas para la siguiente nota;
-- null si no hay siguiente) y `puede` (mandarla ahora serviría de algo)
create function privado.estado_gradeo(quien uuid) returns jsonb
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
		'puede', g.invitado_id is null or (not a.admin and privado.nota_gradeo(quien) > g.nota)
	)
	from (select coalesce(privado.es_admin(quien), false) as admin) a
	left join public.gradeos g on g.invitado_id = quien
$$;

-- ───────────────────────── RPC ─────────────────────────

-- Cómo va la suya; a quien no lo puede ver, solo {ve: false}. Error: 'sesion'.
create function public.mi_gradeo(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if not privado.ve_gradeo(quien) then
		return jsonb_build_object('ve', false);
	end if;
	return privado.estado_gradeo(quien);
end;
$$;

-- La manda a gradear: guarda la nota y le pone la funda. Devuelve cómo queda.
-- Errores: 'sesion', 'cerrado', 'sin-cambios' (ya la tiene y no le subiría).
create function public.mandar_a_gradear(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if not privado.ve_gradeo(quien) then
		raise exception 'cerrado' using errcode = 'P0001';
	end if;
	insert into public.gradeos as g (invitado_id, nota) values (quien, privado.nota_gradeo(quien))
	on conflict (invitado_id) do update set nota = excluded.nota, puesta = true, gradeada_en = now()
		where g.nota < excluded.nota and not privado.es_admin(quien);
	if not found then
		raise exception 'sin-cambios' using errcode = 'P0001';
	end if;
	return privado.estado_gradeo(quien);
end;
$$;

-- Ponerse o quitarse la funda, sin perder la nota. Errores: 'sesion', 'cerrado'.
create function public.poner_funda(clave text, puesta boolean) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if not privado.ve_gradeo(quien) then
		raise exception 'cerrado' using errcode = 'P0001';
	end if;
	update public.gradeos g set puesta = coalesce(poner_funda.puesta, true) where g.invitado_id = quien;
end;
$$;

-- Las notas de todos los del álbum que llevan la funda puesta, por id de invitado. A quien no lo puede ver, {}. Error:
-- 'sesion'.
create function public.gradeos(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	if not privado.ve_gradeo(privado.invitado_de_clave(clave)) then
		return '{}'::jsonb;
	end if;
	return coalesce((
		select jsonb_object_agg(i.id, case when i.rol = 'admin' then to_jsonb('juez'::text) else to_jsonb(g.nota) end)
		from public.gradeos g join public.invitados i on i.id = g.invitado_id
		where g.puesta and i.visible and i.registrado_en is not null
	), '{}'::jsonb);
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on public.gradeos from anon, authenticated;
revoke all on function
	privado.ve_gradeo(uuid),
	privado.escala_gradeo(),
	privado.piezas_gradeo(uuid),
	privado.nota_gradeo(uuid),
	privado.estado_gradeo(uuid),
	public.mi_gradeo(text),
	public.mandar_a_gradear(text),
	public.poner_funda(text, boolean),
	public.gradeos(text)
from public, anon, authenticated;
grant execute on function
	public.mi_gradeo(text),
	public.mandar_a_gradear(text),
	public.poner_funda(text, boolean),
	public.gradeos(text)
to anon, authenticated;
