-- Calendario del admin: lo que ya está hecho y publicado, pero cerrado a los invitados, se abre desde ahí poniéndole día y
-- hora. La fecha se guarda en su ajuste, que es lo que ya miraba la web (privado.ya_abierto): al llegar, se abre solo.
-- Contrato con el navegador: src/components/admin/datos.ts (lanzables)
--
-- Para que algo nuevo salga en la lista, en su migración:
--   1. su ajuste: insert into public.ajustes (clave, valor, descripcion) values ('cosa_abierta', 'false', '…');
--   2. privado.ya_abierto('cosa_abierta') donde haya que mirar si los invitados lo pueden ver;
--   3. insert into public.lanzables (ajuste, titulo, detalle, orden) values ('cosa_abierta', '🎁 La cosa', '…', 60);

create table public.lanzables (
	ajuste text primary key references public.ajustes (clave),
	titulo text not null check (length(titulo) <= 80),
	detalle text check (length(detalle) <= 500),
	-- Otro que tiene que estar abierto antes (o a la vez): sin él, este no se vería
	requiere text references public.lanzables (ajuste),
	-- false: la base está, pero la web aún no. Sale en la lista sin poder ponerle fecha
	listo boolean not null default true,
	orden smallint not null
);
alter table public.lanzables enable row level security;
revoke all on public.lanzables from anon, authenticated;

insert into public.ajustes (clave, valor, descripcion) values
	('chibi_abierto', 'false', 'Si se reparten las plazas del premio chibi (true, false o una fecha)')
on conflict (clave) do nothing;
insert into public.lanzables (ajuste, titulo, detalle, requiere, listo, orden) values
	('funda_abierta', '🏅 Carta gradeada', 'Mandan su carta a Enrique y les pone nota y funda.', null, true, 10),
	('viajes_abiertos', '⏳ Viajes en el tiempo', 'Con un PSA 4 y un PSA 7, volver un día a Navidad, Inocentes o Año Nuevo.', 'funda_abierta', true, 20),
	('personalizar_abierto', '👕 Skins de Enrique', 'La ropa de la rana, en Personalizar.', null, true, 30),
	('reversos_abiertos', '🔄 Reversos de la carta', 'Cambiar la parte de atrás de la carta, en Personalizar.', 'personalizar_abierto', true, 40),
	('chibi_abierto', '🧍 Premio chibi', 'Un chibi a mano para los 10 primeros que junten bastantes cartas y pegatinas.', null, false, 50);

-- Cuándo se abre (o se abrió). Null si no tiene fecha: cerrado, o abierto con un true puesto a mano
create function privado.abre_en(ajuste text) returns timestamptz
language sql stable
set search_path = ''
as $$
	select case when jsonb_typeof(v.valor) = 'string' then (v.valor #>> '{}')::timestamptz end
	from (select privado.ajuste(abre_en.ajuste) as valor) v
$$;

-- [{id, titulo, detalle, requiere, listo, dia: 'YYYY-MM-DD' | null, hora: 'HH:MM' | null, abierto}], con hora de Madrid
create function public.admin_lanzables(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	return coalesce((
		select jsonb_agg(jsonb_build_object(
			'id', z.ajuste, 'titulo', z.titulo, 'detalle', z.detalle, 'requiere', z.requiere, 'listo', z.listo,
			'dia', e.en::date, 'hora', to_char(e.en, 'HH24:MI'), 'abierto', privado.ya_abierto(z.ajuste)
		) order by z.orden)
		from public.lanzables z
		cross join lateral (select privado.abre_en(z.ajuste) at time zone 'Europe/Madrid' as en) e
	), '[]'::jsonb);
end;
$$;

-- Le pone fecha; `ahora`: lo abre ya; sin día y sin `ahora`: le quita la fecha o lo cierra. Errores: 'datos', 'no-listo',
-- 'pasado', 'requiere' (se abriría antes que lo que necesita), 'dependen' (hay otro que lo necesita abierto para entonces).
create function public.admin_programar_lanzable(clave text, cual text, dia date default null, hora time default null, ahora boolean default false)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	admin uuid := privado.admin_de_clave(clave);
	z public.lanzables;
	cuando timestamptz;
begin
	-- Dos organizadores a la vez: uno detrás de otro, para que las comprobaciones valgan
	perform pg_advisory_xact_lock(hashtext('lanzables'));
	select * into z from public.lanzables l where l.ajuste = admin_programar_lanzable.cual;
	if not found or (admin_programar_lanzable.dia is null) <> (admin_programar_lanzable.hora is null)
		or (coalesce(admin_programar_lanzable.ahora, false) and admin_programar_lanzable.dia is not null) then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	if admin_programar_lanzable.ahora then
		cuando := now();
	elsif admin_programar_lanzable.dia is not null then
		cuando := (admin_programar_lanzable.dia + admin_programar_lanzable.hora) at time zone 'Europe/Madrid';
		if cuando <= now() then
			raise exception 'pasado' using errcode = 'P0001';
		end if;
	end if;
	if cuando is not null and not z.listo then
		raise exception 'no-listo' using errcode = 'P0001';
	end if;
	if cuando is not null and z.requiere is not null and not privado.ya_abierto(z.requiere)
		and coalesce(privado.abre_en(z.requiere) > cuando, true) then
		raise exception 'requiere' using errcode = 'P0001';
	end if;
	if exists (
		select 1 from public.lanzables o
		where o.requiere = z.ajuste and (privado.ya_abierto(o.ajuste) or privado.abre_en(o.ajuste) is not null)
			and (cuando is null or cuando > greatest(now(), privado.abre_en(o.ajuste)))
	) then
		raise exception 'dependen' using errcode = 'P0001';
	end if;
	update public.ajustes a set valor = coalesce(to_jsonb(cuando), 'false'::jsonb), updated_at = now() where a.clave = z.ajuste;
	perform privado.apuntar(admin, 'lanzable', jsonb_build_object('cual', z.ajuste, 'cuando', cuando));
end;
$$;

-- El calendario de Entradas. Igual que en 20270102140000_entradas_recuerdo.sql, pero a los admins también les salen los que
-- tienen fecha, con lo apuntado a mano.
create or replace function public.mis_entradas(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	es_admin boolean := exists (select 1 from public.invitados i where i.id = quien and i.rol = 'admin');
	planes jsonb := '[]'::jsonb;
begin
	-- Quien ya estaba dentro al empezar un evento no apunta otra entrada hasta pasados unos minutos: se le apunta aquí. La
	-- primera del día no: esa es de apuntar_entrada, que es la que lleva la racha y da su pegatina
	if privado.racha_hasta(quien, privado.hoy()) > 0 and exists (
		select 1 from privado.eventos() v where v.resguardo and now() >= v.desde and now() < v.hasta
			and not exists (select 1 from public.entradas e where e.invitado_id = quien and e.en >= v.desde)
	) then
		insert into public.entradas (invitado_id, pagina) values (quien, '/entradas');
	end if;
	if es_admin then
		select coalesce(jsonb_agg(x.plan order by x.dia, x.hora nulls last, x.orden), '[]'::jsonb) into planes
		from (
			select l.dia, l.hora, l.id as orden, jsonb_build_object(
				'dia', l.dia, 'dias', l.dias, 'hora', to_char(l.hora, 'HH24:MI'), 'titulo', l.titulo, 'detalle', l.detalle,
				'lanzado', l.lanzado_en is not null,
				'skin', case when p.id is not null then jsonb_build_object('id', p.id, 'nombre', p.nombre, 'condicion', p.condicion) end
			) as plan
			from public.lanzamientos l
			left join public.personalizables p on p.tipo = 'enrique' and p.id = l.traje
			union all
			select e.en::date, e.en::time, 0, jsonb_build_object(
				'dia', e.en::date, 'dias', 1, 'hora', to_char(e.en, 'HH24:MI'), 'titulo', z.titulo, 'detalle', z.detalle,
				'lanzado', privado.ya_abierto(z.ajuste), 'skin', null
			)
			from public.lanzables z
			cross join lateral (select privado.abre_en(z.ajuste) at time zone 'Europe/Madrid' as en) e
			where e.en is not null
		) x;
	end if;
	return jsonb_build_object('hoy', privado.hoy(), 'admin', es_admin, 'planes', planes, 'eventos', coalesce((
		with a as materialized (
			select s.evento, s.invitado_id, s.en,
				case when s.en is not null then rank() over (partition by s.evento order by s.en) end as puesto,
				count(*) over (partition by s.evento) as total
			from privado.asistencia_eventos() s
			join public.invitados i on i.id = s.invitado_id
			where i.visible or i.id = quien
		)
		select jsonb_agg(jsonb_build_object(
			'id', v.id, 'desde', v.desde, 'hasta', v.hasta, 'resguardo', v.resguardo,
			'empezado', now() >= v.desde, 'abierto', now() >= v.desde and now() < v.hasta,
			'estuvo', m.invitado_id is not null, 'en', m.en, 'puesto', m.puesto,
			'total', coalesce((select max(a.total) from a where a.evento = v.id), 0)
		) order by v.desde, v.id)
		from privado.eventos() v
		left join a m on m.evento = v.id and m.invitado_id = quien
		where es_admin or now() >= v.desde
	), '[]'::jsonb));
end;
$$;

revoke all on function privado.abre_en(text), public.admin_lanzables(text), public.admin_programar_lanzable(text, text, date, time, boolean), public.mis_entradas(text)
	from public, anon, authenticated;
grant execute on function public.admin_lanzables(text), public.admin_programar_lanzable(text, text, date, time, boolean), public.mis_entradas(text)
	to anon, authenticated;
