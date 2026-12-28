-- Dos cosas para los organizadores:
--   1. «Ideas»: un bloc de notas compartido en el admin para ir apuntando cosas para la fiesta, desde el móvil.
--   2. El día de los Inocentes se alarga: las inocentadas (…_inocentadas.sql) valen el 28 y el 29 de diciembre de
--      2026, hora de Madrid. Y en Skins, cuántas lleva cada uno.
-- Contrato con el navegador: src/components/admin/datos.ts (ideas, inocentadas) y src/components/cromos/acabados.ts
-- (esInocentes, que tiene que decir lo mismo que privado.es_inocentes).

-- ───────────────────────── Ideas ─────────────────────────

create table public.ideas (
	id bigint generated always as identity primary key,
	invitado_id uuid not null references public.invitados (id) on delete cascade,
	texto text not null check (length(trim(texto)) between 1 and 500),
	creada_en timestamptz not null default now(),
	-- Cuándo se dio por hecha (o descartada). Null: pendiente.
	hecha_en timestamptz
);
alter table public.ideas enable row level security;
revoke all on public.ideas from anon, authenticated;

-- Todas: las pendientes primero, lo más nuevo arriba
create function public.admin_ideas(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	admin uuid := privado.admin_de_clave(clave);
begin
	return coalesce((
		select jsonb_agg(jsonb_build_object(
			'id', d.id, 'texto', d.texto, 'autor', i.nombre, 'apodo', i.apodo, 'mia', d.invitado_id = admin,
			'creada', d.creada_en, 'hecha', d.hecha_en is not null
		) order by d.hecha_en is not null, d.id desc)
		from public.ideas d
		join public.invitados i on i.id = d.invitado_id
	), '[]'::jsonb);
end;
$$;

-- Apunta una. Error: 'texto' (vacía o de más de 500 letras).
create function public.admin_nueva_idea(clave text, texto text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	admin uuid := privado.admin_de_clave(clave);
begin
	if admin_nueva_idea.texto is null or length(trim(admin_nueva_idea.texto)) not between 1 and 500 then
		raise exception 'texto' using errcode = 'P0001';
	end if;
	insert into public.ideas (invitado_id, texto) values (admin, trim(admin_nueva_idea.texto));
end;
$$;

-- La da por hecha (o la vuelve a dejar pendiente). Error: 'no-existe'.
create function public.admin_idea_hecha(clave text, idea bigint, hecha boolean) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	update public.ideas d
	set hecha_en = case when admin_idea_hecha.hecha then coalesce(d.hecha_en, now()) end
	where d.id = admin_idea_hecha.idea;
	if not found then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
end;
$$;

-- La borra. Error: 'no-existe'.
create function public.admin_borrar_idea(clave text, idea bigint) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	admin uuid := privado.admin_de_clave(clave);
	borrada text;
begin
	delete from public.ideas d where d.id = admin_borrar_idea.idea returning d.texto into borrada;
	if not found then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
	perform privado.apuntar(admin, 'idea-borrada', jsonb_build_object('id', admin_borrar_idea.idea, 'texto', borrada));
end;
$$;

-- ───────────────────────── Inocentes: el 28 y el 29 ─────────────────────────

-- Si ahora es el día (o los días) de los Inocentes, en hora de Madrid
create function privado.es_inocentes() returns boolean
language sql stable
set search_path = ''
as $$ select (now() at time zone 'Europe/Madrid')::date between date '2026-12-28' and date '2026-12-29' $$;

create or replace function public.inocentada(clave text) returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if not privado.es_inocentes() then
		return false;
	end if;
	perform privado.dar_acabado(quien, 'ex');
	update public.invitado_acabados ia set visto_en = now()
	where ia.invitado_id = quien and ia.acabado = 'ex' and ia.visto_en is null;
	if not found then
		return false;
	end if;
	update public.invitado_acabados ia set puesto = false where ia.invitado_id = quien and ia.puesto;
	update public.invitado_acabados ia set puesto = true where ia.invitado_id = quien and ia.acabado = 'ex';
	return true;
end;
$$;

create or replace function public.pillar_inocentada(clave text, cual text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	hechas text[];
	nueva boolean := false;
begin
	if pillar_inocentada.cual is null or pillar_inocentada.cual not in ('ex', 'album', 'enriquia', 'contador', 'chibis', 'nenufar', 'tuenti', 'estanco') then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	if privado.es_inocentes() then
		insert into public.inocentadas (invitado_id, cual) values (quien, pillar_inocentada.cual) on conflict do nothing;
	end if;
	select coalesce(array_agg(i.cual order by i.en), '{}') into hechas from public.inocentadas i where i.invitado_id = quien;
	if cardinality(hechas) >= 8 and privado.dar_pegatina(quien, 'inocente') then
		update public.invitado_pegatinas ip set vista_en = now() where ip.invitado_id = quien and ip.pegatina = 'inocente';
		nueva := true;
	end if;
	return jsonb_build_object('hechas', to_jsonb(hechas), 'total', 8, 'pegatina', nueva);
end;
$$;

-- Skins del admin: cuántas inocentadas lleva cada invitado (sin los admins), los que más arriba.
-- [{id, nombre, apodo, hechas: [cual…], ultima, pegatina}]
create function public.admin_inocentadas(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	return coalesce((
		select jsonb_agg(jsonb_build_object(
			'id', x.id, 'nombre', x.nombre, 'apodo', x.apodo, 'hechas', x.hechas, 'ultima', x.ultima, 'pegatina', x.pegatina
		) order by cardinality(x.hechas) desc, x.ultima, x.nombre)
		from (
			select i.id, i.nombre, i.apodo,
				coalesce((select array_agg(n.cual order by n.en) from public.inocentadas n where n.invitado_id = i.id), '{}') as hechas,
				(select max(n.en) from public.inocentadas n where n.invitado_id = i.id) as ultima,
				exists (select 1 from public.invitado_pegatinas p where p.invitado_id = i.id and p.pegatina = 'inocente') as pegatina
			from public.invitados i
			where i.visible and i.rol <> 'admin'
		) x
	), '[]'::jsonb);
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function privado.es_inocentes() from public, anon, authenticated;
revoke all on function
	public.admin_ideas(text), public.admin_nueva_idea(text, text), public.admin_idea_hecha(text, bigint, boolean),
	public.admin_borrar_idea(text, bigint), public.admin_inocentadas(text)
	from public, anon, authenticated;
grant execute on function
	public.admin_ideas(text), public.admin_nueva_idea(text, text), public.admin_idea_hecha(text, bigint, boolean),
	public.admin_borrar_idea(text, bigint), public.admin_inocentadas(text)
	to anon, authenticated;
