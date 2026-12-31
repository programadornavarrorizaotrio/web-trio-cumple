-- Regalos de Reyes: del 2 de enero de 2027 a las 12:01 (se acaba Año Nuevo) al 6 a las 8 de la mañana cada invitado puede dejar hasta 3 regalos a otros invitados (un
-- mensaje en un envoltorio, firmado o anónimo, «De: un paje-ro»). Bueno o malo: un regalo o carbón (va envuelto
-- igual: no se sabe hasta que se abre). Los cumpleañeros (rol 'admin') no tienen límite y pueden dejar el mismo
-- regalo a varios o a todos a la vez (una fila por persona). Se abren el día de Reyes, el 6 a las 8 de la mañana (no a las 12 de la noche: que nadie los abra en primicia
-- recargando a medianoche), y ya se quedan.
-- Quien deja su primer regalo se lleva la pegatina «Rey Mago». Y mientras Enrique va de paje real (del 2 de enero a
-- las 12:01 hasta que acaba el día de Reyes), quien lo tira del nenúfar en Inicio recibe su carbón: uno por persona,
-- entre sus regalos (id 0); al abrirlo, la pegatina «Carbón de Enrique». Los admins ven quién manda cada uno (aunque sea
-- anónimo) y pueden borrar los que se pasen. Fechas, en hora de Madrid (la del servidor: cambiar la del móvil no
-- sirve). Contrato con el navegador: src/components/cromos/regalos.ts y src/components/admin/datos.ts (regalos).

create table public.regalos (
	id bigint generated always as identity primary key,
	de uuid not null references public.invitados (id) on delete cascade,
	para uuid not null references public.invitados (id) on delete cascade,
	envoltorio smallint not null check (envoltorio between 1 and 4),
	mensaje text not null check (length(trim(mensaje)) between 1 and 280),
	anonimo boolean not null default false,
	carbon boolean not null default false,
	creado_en timestamptz not null default now(),
	abierto_en timestamptz,
	check (de <> para)
);
alter table public.regalos enable row level security;
revoke all on public.regalos from anon, authenticated;
create index regalos_para on public.regalos (para);
create index regalos_de on public.regalos (de);

-- (después de los disparadores de pegatinas: así los admins la reciben)
insert into public.pegatinas (id, orden, la_da) values ('rey-mago', 25, 'servidor');
insert into public.pegatinas (id, orden, la_da) values ('carbon-enrique', 26, 'servidor');

-- El carbón de Enrique: a quien lo tira del nenúfar mientras va de paje
create table public.carbon_enrique (
	invitado_id uuid primary key references public.invitados (id) on delete cascade,
	dejado_en timestamptz not null default now(),
	abierto_en timestamptz
);
alter table public.carbon_enrique enable row level security;
revoke all on public.carbon_enrique from anon, authenticated;

-- Enrique va de paje real: del 2 de enero a las 12:01 (se acaba Año Nuevo) hasta el 7 a las 8:00 (se acaba Reyes)
create function privado.es_paje() returns boolean
language sql stable
set search_path = ''
as $$
	select now() >= timestamptz '2027-01-02 12:01 Europe/Madrid' and now() < timestamptz '2027-01-07 08:00 Europe/Madrid'
$$;

-- Lo ha tirado del nenúfar: le deja su carbón (si va de paje y aún no se lo había dejado). Devuelve si es nuevo.
-- Error: 'sesion'.
create function public.dejar_carbon_enrique(clave text) returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if not privado.es_paje() then
		return false;
	end if;
	insert into public.carbon_enrique (invitado_id) values (quien) on conflict (invitado_id) do nothing;
	return found;
end;
$$;

-- El carbón de Enrique tal y como sale entre los recibidos (id 0, envoltorio 5: verde nenúfar)
create function privado.recibido_enrique(quien uuid) returns jsonb
language sql stable
set search_path = ''
as $$
	select jsonb_build_object(
		'id', 0, 'envoltorio', 5, 'carbon', true, 'enrique', true,
		'mensaje', 'Por tirarme del nenúfar con el traje de paje real. Mira cómo me lo has dejado. Esto va directo a la lista. 🪨🐸',
		'de', jsonb_build_object('nombre', 'Enrique', 'apodo', 'Paje real'),
		'abierto', ce.abierto_en is not null
	)
	from public.carbon_enrique ce where ce.invitado_id = quien
$$;

-- En qué momento estamos: 'antes' (hasta el 2 de enero a las 12:01), 'enviar' (hasta el 6 a las 8:00) o 'abrir' (desde entonces)
create function privado.regalos_fase() returns text
language sql stable
set search_path = ''
as $$
	select case
		when now() < timestamptz '2027-01-02 12:01 Europe/Madrid' then 'antes'
		when now() < timestamptz '2027-01-06 08:00 Europe/Madrid' then 'enviar'
		else 'abrir'
	end
$$;

-- Lo suyo: los que ha dejado (y cuántos le quedan) y los que le han dejado. Antes de Reyes, de los recibidos solo
-- cuántos hay (sin abrir nada); desde el 6, cada uno con su mensaje y quién lo manda (null si es anónimo).
-- Devuelve {fase, sin_limite, quedan (null si es cumpleañero), enviados: [{id, para: {id, nombre, apodo}, envoltorio,
-- mensaje, anonimo, carbon, creado}] (los que dejó a la vez comparten `creado`),
-- cuantos_recibidos, recibidos: [{id, envoltorio, mensaje, carbon, de: {nombre, apodo} | null, abierto, enrique?}] | null}
-- (el carbón de Enrique, si lo tiene, va el último, con id 0).
-- Error: 'sesion'.
create function public.mis_regalos(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	fase text := privado.regalos_fase();
	cumple boolean := privado.es_admin(quien);
begin
	return jsonb_build_object(
		'fase', fase,
		'sin_limite', cumple,
		'quedan', case when not cumple then greatest(0, 3 - (select count(*) from public.regalos r where r.de = quien)) end,
		'enviados', coalesce((
			select jsonb_agg(jsonb_build_object(
				'id', r.id, 'para', jsonb_build_object('id', i.id, 'nombre', i.nombre, 'apodo', i.apodo),
				'envoltorio', r.envoltorio, 'mensaje', r.mensaje, 'anonimo', r.anonimo, 'carbon', r.carbon, 'creado', r.creado_en
			) order by r.creado_en, r.id)
			from public.regalos r join public.invitados i on i.id = r.para
			where r.de = quien
		), '[]'::jsonb),
		'cuantos_recibidos', (select count(*) from public.regalos r where r.para = quien)
			+ (select count(*) from public.carbon_enrique ce where ce.invitado_id = quien),
		'recibidos', case when fase = 'abrir' then coalesce((
			select jsonb_agg(jsonb_build_object(
				'id', r.id, 'envoltorio', r.envoltorio, 'mensaje', r.mensaje, 'carbon', r.carbon,
				'de', case when r.anonimo then null else jsonb_build_object('nombre', i.nombre, 'apodo', i.apodo) end,
				'abierto', r.abierto_en is not null
			) order by r.creado_en)
			from public.regalos r join public.invitados i on i.id = r.de
			where r.para = quien
		), '[]'::jsonb) || coalesce((
			select jsonb_agg(privado.recibido_enrique(ce.invitado_id)) from public.carbon_enrique ce where ce.invitado_id = quien
		), '[]'::jsonb) end
	);
end;
$$;

-- Deja un regalo (o carbón). Solo del 2 de enero (12:01) al 6 a las 8:00, a otros invitados visibles. Un invitado: a una persona cada
-- vez, uno por persona y hasta 3 en total. Un cumpleañero: a los que quiera a la vez y sin límite.
-- Con el primero, la pegatina «Rey Mago» (ya vista: el navegador la enseña al momento).
-- Devuelve {cuantos, pegatina}. Errores: 'sesion', 'fecha', 'para', 'texto', 'datos', 'limite', 'repetido'.
create function public.regalar(clave text, para uuid[], envoltorio integer, mensaje text, anonimo boolean, carbon boolean) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	cumple boolean := privado.es_admin(quien);
	destinos uuid[] := (select array_agg(distinct d) from unnest(regalar.para) d where d is not null);
	cuantos integer;
	pegatina boolean := false;
begin
	if privado.regalos_fase() <> 'enviar' then
		raise exception 'fecha' using errcode = 'P0001';
	end if;
	if destinos is null or quien = any (destinos) or (not cumple and cardinality(destinos) <> 1)
		or (select count(*) from public.invitados i where i.id = any (destinos) and i.visible) <> cardinality(destinos) then
		raise exception 'para' using errcode = 'P0001';
	end if;
	if regalar.mensaje is null or length(trim(regalar.mensaje)) not between 1 and 280 then
		raise exception 'texto' using errcode = 'P0001';
	end if;
	if regalar.envoltorio is null or regalar.envoltorio not between 1 and 4 then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	if not cumple then
		-- Uno a uno: que dos regalos a la vez no se salten el límite
		perform 1 from public.invitados i where i.id = quien for update;
		if (select count(*) from public.regalos r where r.de = quien) >= 3 then
			raise exception 'limite' using errcode = 'P0001';
		end if;
		if exists (select 1 from public.regalos r where r.de = quien and r.para = any (destinos)) then
			raise exception 'repetido' using errcode = 'P0001';
		end if;
	end if;
	insert into public.regalos (de, para, envoltorio, mensaje, anonimo, carbon)
	select quien, d, regalar.envoltorio, trim(regalar.mensaje), coalesce(regalar.anonimo, false), coalesce(regalar.carbon, false)
	from unnest(destinos) d;
	get diagnostics cuantos = row_count;
	if privado.dar_pegatina(quien, 'rey-mago') then
		update public.invitado_pegatinas ip set vista_en = now() where ip.invitado_id = quien and ip.pegatina = 'rey-mago';
		pegatina := true;
	end if;
	return jsonb_build_object('cuantos', cuantos, 'pegatina', pegatina);
end;
$$;

-- Se arrepiente de los que ha dejado (hasta Reyes; varios a la vez si los mandó juntos). La pegatina se queda.
-- Errores: 'sesion', 'fecha', 'no-existe'.
create function public.quitar_regalo(clave text, regalos bigint[]) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if privado.regalos_fase() <> 'enviar' then
		raise exception 'fecha' using errcode = 'P0001';
	end if;
	delete from public.regalos r where r.id = any (quitar_regalo.regalos) and r.de = quien;
	if not found then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
end;
$$;

-- Abre uno de los suyos (desde el 6). El 0 es el carbón de Enrique: al abrirlo, la pegatina «Carbón de Enrique» (ya
-- vista: el navegador la enseña al momento). Devuelve si se acaba de llevar la pegatina.
-- Errores: 'sesion', 'fecha', 'no-existe'.
create function public.abrir_regalo(clave text, regalo bigint) returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if privado.regalos_fase() <> 'abrir' then
		raise exception 'fecha' using errcode = 'P0001';
	end if;
	if abrir_regalo.regalo = 0 then
		update public.carbon_enrique ce set abierto_en = coalesce(ce.abierto_en, now()) where ce.invitado_id = quien;
		if not found then
			raise exception 'no-existe' using errcode = 'P0001';
		end if;
		if privado.dar_pegatina(quien, 'carbon-enrique') then
			update public.invitado_pegatinas ip set vista_en = now() where ip.invitado_id = quien and ip.pegatina = 'carbon-enrique';
			return true;
		end if;
		return false;
	end if;
	update public.regalos r set abierto_en = coalesce(r.abierto_en, now()) where r.id = abrir_regalo.regalo and r.para = quien;
	if not found then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
	return false;
end;
$$;

-- Admin: todos los regalos, con quién los manda aunque sean anónimos, los últimos arriba.
-- [{id, de: {id, nombre, apodo}, para: {id, nombre, apodo}, envoltorio, mensaje, anonimo, carbon, creado, abierto}]. Errores: 'sesion', 'no-admin'.
create function public.admin_regalos(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	return coalesce((
		select jsonb_agg(jsonb_build_object(
			'id', r.id,
			'de', jsonb_build_object('id', d.id, 'nombre', d.nombre, 'apodo', d.apodo),
			'para', jsonb_build_object('id', p.id, 'nombre', p.nombre, 'apodo', p.apodo),
			'envoltorio', r.envoltorio, 'mensaje', r.mensaje, 'anonimo', r.anonimo, 'carbon', r.carbon,
			'creado', r.creado_en, 'abierto', r.abierto_en
		) order by r.creado_en desc, r.id)
		from public.regalos r
		join public.invitados d on d.id = r.de
		join public.invitados p on p.id = r.para
	), '[]'::jsonb);
end;
$$;

-- Admin: quién ha tirado a Enrique del nenúfar las veces que hacen falta (tiene su carbón) y si ya lo ha abierto (al
-- abrirlo, la pegatina «Carbón de Enrique»). Los primeros, arriba.
-- [{id, nombre, apodo, dejado, abierto}]. Errores: 'sesion', 'no-admin'.
create function public.admin_carbon_enrique(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	return coalesce((
		select jsonb_agg(jsonb_build_object(
			'id', i.id, 'nombre', i.nombre, 'apodo', i.apodo, 'dejado', ce.dejado_en, 'abierto', ce.abierto_en
		) order by ce.dejado_en)
		from public.carbon_enrique ce join public.invitados i on i.id = ce.invitado_id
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
revoke all on function privado.regalos_fase(), privado.es_paje(), privado.recibido_enrique(uuid) from public, anon, authenticated;
revoke all on function
	public.mis_regalos(text), public.regalar(text, uuid[], integer, text, boolean, boolean), public.quitar_regalo(text, bigint[]),
	public.abrir_regalo(text, bigint), public.admin_regalos(text), public.admin_borrar_regalo(text, bigint),
	public.dejar_carbon_enrique(text), public.admin_carbon_enrique(text)
	from public, anon, authenticated;
grant execute on function
	public.mis_regalos(text), public.regalar(text, uuid[], integer, text, boolean, boolean), public.quitar_regalo(text, bigint[]),
	public.abrir_regalo(text, bigint), public.admin_regalos(text), public.admin_borrar_regalo(text, bigint),
	public.dejar_carbon_enrique(text), public.admin_carbon_enrique(text)
	to anon, authenticated;
