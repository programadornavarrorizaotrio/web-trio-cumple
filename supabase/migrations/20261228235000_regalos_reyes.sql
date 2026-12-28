-- Regalos de Reyes: del 2 al 5 de enero de 2027 cada invitado puede dejar hasta 3 regalos a otros invitados (un
-- mensaje en un envoltorio, firmado o anónimo, «De: un Rey Mago»). Se abren el día de Reyes, el 6, y ya se quedan.
-- Quien deja su primer regalo se lleva la pegatina «Rey Mago». Los admins ven quién manda cada uno (aunque sea
-- anónimo) y pueden borrar los que se pasen. Fechas, en hora de Madrid (la del servidor: cambiar la del móvil no
-- sirve). Contrato con el navegador: src/components/cromos/regalos.ts y src/components/admin/datos.ts (regalos).

create table public.regalos (
	id bigint generated always as identity primary key,
	de uuid not null references public.invitados (id) on delete cascade,
	para uuid not null references public.invitados (id) on delete cascade,
	envoltorio smallint not null check (envoltorio between 1 and 4),
	mensaje text not null check (length(trim(mensaje)) between 1 and 280),
	anonimo boolean not null default false,
	creado_en timestamptz not null default now(),
	abierto_en timestamptz,
	check (de <> para),
	unique (de, para)
);
alter table public.regalos enable row level security;
revoke all on public.regalos from anon, authenticated;
create index regalos_para on public.regalos (para);

-- (después de los disparadores de pegatinas: así los admins la reciben)
insert into public.pegatinas (id, orden, la_da) values ('rey-mago', 25, 'servidor');

-- En qué momento estamos: 'antes' (hasta el 2 de enero), 'enviar' (del 2 al 5) o 'abrir' (desde el 6)
create function privado.regalos_fase() returns text
language sql stable
set search_path = ''
as $$
	select case
		when now() < timestamptz '2027-01-02 00:00 Europe/Madrid' then 'antes'
		when now() < timestamptz '2027-01-06 00:00 Europe/Madrid' then 'enviar'
		else 'abrir'
	end
$$;

-- Lo suyo: los que ha dejado (y cuántos le quedan) y los que le han dejado. Antes de Reyes, de los recibidos solo
-- cuántos hay (sin abrir nada); desde el 6, cada uno con su mensaje y quién lo manda (null si es anónimo).
-- Devuelve {fase, quedan, enviados: [{id, para: {id, nombre, apodo}, envoltorio, mensaje, anonimo}],
-- cuantos_recibidos, recibidos: [{id, envoltorio, mensaje, de: {nombre, apodo} | null, abierto}] | null}.
-- Error: 'sesion'.
create function public.mis_regalos(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	fase text := privado.regalos_fase();
begin
	return jsonb_build_object(
		'fase', fase,
		'quedan', greatest(0, 3 - (select count(*) from public.regalos r where r.de = quien)),
		'enviados', coalesce((
			select jsonb_agg(jsonb_build_object(
				'id', r.id, 'para', jsonb_build_object('id', i.id, 'nombre', i.nombre, 'apodo', i.apodo),
				'envoltorio', r.envoltorio, 'mensaje', r.mensaje, 'anonimo', r.anonimo
			) order by r.creado_en)
			from public.regalos r join public.invitados i on i.id = r.para
			where r.de = quien
		), '[]'::jsonb),
		'cuantos_recibidos', (select count(*) from public.regalos r where r.para = quien),
		'recibidos', case when fase = 'abrir' then coalesce((
			select jsonb_agg(jsonb_build_object(
				'id', r.id, 'envoltorio', r.envoltorio, 'mensaje', r.mensaje,
				'de', case when r.anonimo then null else jsonb_build_object('nombre', i.nombre, 'apodo', i.apodo) end,
				'abierto', r.abierto_en is not null
			) order by r.creado_en)
			from public.regalos r join public.invitados i on i.id = r.de
			where r.para = quien
		), '[]'::jsonb) end
	);
end;
$$;

-- Deja un regalo. Solo del 2 al 5 de enero, a otro invitado visible, uno por persona y hasta 3 en total. Con el
-- primero, la pegatina «Rey Mago» (ya vista: el navegador la enseña al momento).
-- Devuelve {id, pegatina}. Errores: 'sesion', 'fecha', 'para', 'texto', 'datos', 'limite', 'repetido'.
create function public.regalar(clave text, para uuid, envoltorio integer, mensaje text, anonimo boolean) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	nuevo bigint;
	pegatina boolean := false;
begin
	if privado.regalos_fase() <> 'enviar' then
		raise exception 'fecha' using errcode = 'P0001';
	end if;
	if regalar.para is null or regalar.para = quien
		or not exists (select 1 from public.invitados i where i.id = regalar.para and i.visible) then
		raise exception 'para' using errcode = 'P0001';
	end if;
	if regalar.mensaje is null or length(trim(regalar.mensaje)) not between 1 and 280 then
		raise exception 'texto' using errcode = 'P0001';
	end if;
	if regalar.envoltorio is null or regalar.envoltorio not between 1 and 4 then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	-- Uno a uno: que dos regalos a la vez no se salten el límite
	perform 1 from public.invitados i where i.id = quien for update;
	if (select count(*) from public.regalos r where r.de = quien) >= 3 then
		raise exception 'limite' using errcode = 'P0001';
	end if;
	if exists (select 1 from public.regalos r where r.de = quien and r.para = regalar.para) then
		raise exception 'repetido' using errcode = 'P0001';
	end if;
	insert into public.regalos (de, para, envoltorio, mensaje, anonimo)
	values (quien, regalar.para, regalar.envoltorio, trim(regalar.mensaje), coalesce(regalar.anonimo, false))
	returning id into nuevo;
	if privado.dar_pegatina(quien, 'rey-mago') then
		update public.invitado_pegatinas ip set vista_en = now() where ip.invitado_id = quien and ip.pegatina = 'rey-mago';
		pegatina := true;
	end if;
	return jsonb_build_object('id', nuevo, 'pegatina', pegatina);
end;
$$;

-- Se arrepiente de uno que ha dejado (hasta Reyes). La pegatina se queda. Errores: 'sesion', 'fecha', 'no-existe'.
create function public.quitar_regalo(clave text, regalo bigint) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if privado.regalos_fase() <> 'enviar' then
		raise exception 'fecha' using errcode = 'P0001';
	end if;
	delete from public.regalos r where r.id = quitar_regalo.regalo and r.de = quien;
	if not found then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
end;
$$;

-- Abre uno de los suyos (desde el 6). Errores: 'sesion', 'fecha', 'no-existe'.
create function public.abrir_regalo(clave text, regalo bigint) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if privado.regalos_fase() <> 'abrir' then
		raise exception 'fecha' using errcode = 'P0001';
	end if;
	update public.regalos r set abierto_en = coalesce(r.abierto_en, now()) where r.id = abrir_regalo.regalo and r.para = quien;
	if not found then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
end;
$$;

-- Admin: todos los regalos, con quién los manda aunque sean anónimos, los últimos arriba.
-- [{id, de: {nombre, apodo}, para: {nombre, apodo}, envoltorio, mensaje, anonimo, creado, abierto}]. Errores: 'sesion', 'no-admin'.
create function public.admin_regalos(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	return coalesce((
		select jsonb_agg(jsonb_build_object(
			'id', r.id,
			'de', jsonb_build_object('nombre', d.nombre, 'apodo', d.apodo),
			'para', jsonb_build_object('nombre', p.nombre, 'apodo', p.apodo),
			'envoltorio', r.envoltorio, 'mensaje', r.mensaje, 'anonimo', r.anonimo,
			'creado', r.creado_en, 'abierto', r.abierto_en
		) order by r.creado_en desc)
		from public.regalos r
		join public.invitados d on d.id = r.de
		join public.invitados p on p.id = r.para
	), '[]'::jsonb);
end;
$$;

-- Admin: borra uno que se pasa (queda apuntado en el historial). Errores: 'sesion', 'no-admin', 'no-existe'.
create function public.admin_borrar_regalo(clave text, regalo bigint) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	admin uuid := privado.admin_de_clave(clave);
	borrado record;
begin
	delete from public.regalos r where r.id = admin_borrar_regalo.regalo returning r.de, r.para, r.mensaje into borrado;
	if not found then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
	perform privado.apuntar(admin, 'regalo-borrado', jsonb_build_object('id', admin_borrar_regalo.regalo, 'de', borrado.de, 'para', borrado.para, 'mensaje', borrado.mensaje));
end;
$$;

-- Supabase da EXECUTE a anon en cada función nueva: se quita y se da explícitamente.
revoke all on function privado.regalos_fase() from public, anon, authenticated;
revoke all on function
	public.mis_regalos(text), public.regalar(text, uuid, integer, text, boolean), public.quitar_regalo(text, bigint),
	public.abrir_regalo(text, bigint), public.admin_regalos(text), public.admin_borrar_regalo(text, bigint)
	from public, anon, authenticated;
grant execute on function
	public.mis_regalos(text), public.regalar(text, uuid, integer, text, boolean), public.quitar_regalo(text, bigint),
	public.abrir_regalo(text, bigint), public.admin_regalos(text), public.admin_borrar_regalo(text, bigint)
	to anon, authenticated;
