-- Dúos: dos invitados que van juntos (pareja, hermanos, mejores amigos…) y se ve en sus cartas del álbum.
--   · Los ponen los organizadores desde la ficha del invitado en /admin. Cada uno, en un dúo como mucho.
--   · Cualquiera de los dos lo puede quitar desde su carta. Entonces queda apuntado, y para volver a ponerlo el
--     admin tiene que confirmarlo (`forzar`): la última palabra es suya.
-- No va dentro de `privado.cromo`: el álbum lo pide aparte, como las medallas de campeón.
-- Contrato con el navegador: src/components/cromos/duos.ts y src/components/admin/datos.ts

-- Dos filas por dúo, una por persona: así la clave primaria impide estar en dos a la vez
create table public.duos (
	invitado_id uuid primary key references public.invitados (id) on delete cascade,
	con uuid not null unique references public.invitados (id) on delete cascade,
	created_at timestamptz not null default now(),
	check (invitado_id <> con)
);

-- Los que ha quitado uno de los dos. `a` < `b`, para que cada pareja salga una sola vez
create table public.duos_quitados (
	a uuid not null references public.invitados (id) on delete cascade,
	b uuid not null references public.invitados (id) on delete cascade,
	quitado_en timestamptz not null default now(),
	primary key (a, b),
	check (a < b)
);

alter table public.duos enable row level security;
alter table public.duos_quitados enable row level security;
revoke all on public.duos, public.duos_quitados from anon, authenticated;

-- Deshace el dúo de alguien (las dos filas). Devuelve con quién estaba, o null.
create function privado.deshacer_duo(quien uuid) returns uuid
language plpgsql
set search_path = ''
as $$
declare
	otro uuid;
begin
	-- De uno en uno, para que dos cambios a la vez no dejen un dúo a medias
	perform pg_advisory_xact_lock(hashtext('duos'));
	delete from public.duos d where d.invitado_id = quien returning d.con into otro;
	delete from public.duos d where d.invitado_id = otro;
	return otro;
end;
$$;
revoke all on function privado.deshacer_duo(uuid) from public, anon, authenticated;

-- {id de invitado: id de su dúo}, en los dos sentidos. Solo si los dos están visibles. Error: 'sesion'.
create function public.duos(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.invitado_de_clave(clave);
	return coalesce((
		select jsonb_object_agg(d.invitado_id, d.con)
		from public.duos d
		join public.invitados i on i.id = d.invitado_id and i.visible
		join public.invitados o on o.id = d.con and o.visible
	), '{}'::jsonb);
end;
$$;

-- Quita el dúo de quien llama. Si no tiene, no hace nada. Error: 'sesion'.
create function public.quitar_duo(clave text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	otro uuid := privado.deshacer_duo(quien);
begin
	if otro is not null then
		insert into public.duos_quitados (a, b) values (least(quien, otro), greatest(quien, otro))
		on conflict (a, b) do update set quitado_en = now();
	end if;
end;
$$;

-- Como `duos`, pero también con los ocultos. Errores: 'sesion', 'no-admin'.
create function public.admin_duos(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	return coalesce((select jsonb_object_agg(d.invitado_id, d.con) from public.duos d), '{}'::jsonb);
end;
$$;

-- Pone (o cambia) el dúo de un invitado; con `con` null, lo quita.
-- Errores: 'sesion', 'no-admin', 'datos' (consigo mismo), 'no-existe', 'duo-ocupado' (el otro ya está en uno) y
-- 'duo-quitado' (lo quitó uno de los dos: solo se vuelve a poner con `forzar`).
create function public.admin_guardar_duo(clave text, invitado_id uuid, con uuid default null, forzar boolean default false)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	admin uuid := privado.admin_de_clave(clave);
	uno uuid := admin_guardar_duo.invitado_id;
	otro uuid := admin_guardar_duo.con;
begin
	if uno is null or uno = otro then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	perform pg_advisory_xact_lock(hashtext('duos'));
	if otro is not null then
		if (select count(*) from public.invitados i where i.id in (uno, otro)) < 2 then
			raise exception 'no-existe' using errcode = 'P0001';
		end if;
		if exists (select 1 from public.duos d where d.invitado_id = otro and d.con <> uno) then
			raise exception 'duo-ocupado' using errcode = 'P0001';
		end if;
		if not coalesce(forzar, false) and exists (
			select 1 from public.duos_quitados q where q.a = least(uno, otro) and q.b = greatest(uno, otro)
		) then
			raise exception 'duo-quitado' using errcode = 'P0001';
		end if;
	end if;

	perform privado.deshacer_duo(uno);
	if otro is not null then
		insert into public.duos (invitado_id, con) values (uno, otro), (otro, uno);
		delete from public.duos_quitados q where q.a = least(uno, otro) and q.b = greatest(uno, otro);
	end if;
	perform privado.apuntar(admin, 'duo', jsonb_build_object('invitado', uno, 'con', otro));
end;
$$;

revoke all on function
	public.duos(text),
	public.quitar_duo(text),
	public.admin_duos(text),
	public.admin_guardar_duo(text, uuid, uuid, boolean)
from public, anon, authenticated;
grant execute on function
	public.duos(text),
	public.quitar_duo(text),
	public.admin_duos(text),
	public.admin_guardar_duo(text, uuid, uuid, boolean)
to anon, authenticated;
