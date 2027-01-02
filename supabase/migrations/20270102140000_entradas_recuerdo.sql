-- Entradas de recuerdo (/entradas): un calendario con lo que ha pasado en la web cada día y, en cada evento, el resguardo de
-- quien entró. Quien no entró mientras duraba no lo tiene, y ya no se puede conseguir. No se guarda nada nuevo: sale de
-- lo que ya hay apuntado, así que los eventos que ya han pasado también cuentan.
-- Contrato con el navegador: src/components/recuerdos/entradas.ts (los mismos ids; los textos y dibujos van allí).

-- Lo apuntado en Admin → Calendario (…_calendario.sql) puede durar varios días y traer una skin de Enrique. Las dos cosas son
-- opcionales y de momento se ponen desde la base: al cambiar algo en Admin → Calendario se quedan como estaban.
alter table public.lanzamientos add column dias smallint not null default 1 check (dias between 1 and 31);
-- El id de public.personalizables (tipo 'enrique')
alter table public.lanzamientos add column traje text check (length(traje) <= 30);

-- Lo que pasa en la web y cuándo (hora de Madrid). `resguardo`: si da entrada de recuerdo o solo sale en el calendario.
-- Uno nuevo se añade con un `create or replace` de esta función.
create function privado.eventos() returns table (id text, desde timestamptz, hasta timestamptz, resguardo boolean)
language sql stable
set search_path = ''
as $$
	values
		('navidad', timestamptz '2026-12-25 00:00 Europe/Madrid', timestamptz '2026-12-26 00:00 Europe/Madrid', true),
		('inocentes', timestamptz '2026-12-28 00:00 Europe/Madrid', timestamptz '2026-12-29 17:00 Europe/Madrid', true),
		('ano-nuevo', timestamptz '2026-12-31 22:00 Europe/Madrid', timestamptz '2027-01-02 12:00 Europe/Madrid', true),
		('juegos', timestamptz '2027-01-01 00:00 Europe/Madrid', timestamptz '2027-01-02 00:00 Europe/Madrid', false),
		('regalos', timestamptz '2027-01-02 12:01 Europe/Madrid', timestamptz '2027-01-06 08:00 Europe/Madrid', false),
		('reyes', timestamptz '2027-01-06 08:00 Europe/Madrid', timestamptz '2027-01-07 08:00 Europe/Madrid', true),
		('santa', timestamptz '2027-01-07 08:00 Europe/Madrid', timestamptz '2027-01-08 08:00 Europe/Madrid', true),
		('fotos', timestamptz '2027-02-20 00:00 Europe/Madrid', timestamptz '2027-02-21 00:00 Europe/Madrid', false),
		('estanco', timestamptz '2027-02-20 00:00 Europe/Madrid', timestamptz '2027-02-21 00:00 Europe/Madrid', false),
		-- La fiesta: el día entero y hasta el mediodía siguiente
		('fiesta', timestamptz '2027-02-27 00:00 Europe/Madrid', timestamptz '2027-02-28 12:00 Europe/Madrid', true)
$$;

-- Quién estuvo en cada evento y a qué hora entró por primera vez (null si no se sabe):
--   · lo normal, las entradas a la web (public.entradas);
--   · en Navidad aún no se apuntaban: vale la carta «Navidad», que solo se dio a quien entró ese día. Los admins las
--     tienen todas de serie, así que no se sabe si entraron: se les da por buena, sin hora;
--   · en Inocentes y Año Nuevo, también quien pilló algo (por si su entrada no llegó a apuntarse).
create function privado.asistencia_eventos() returns table (evento text, invitado_id uuid, en timestamptz)
language sql stable
set search_path = ''
as $$
	select v.id, x.invitado_id, min(x.en)
	from privado.eventos() v
	join (
		select e.invitado_id, e.en, null::text as solo from public.entradas e
		union all select i.invitado_id, i.en, 'inocentes' from public.inocentadas i
		union all select r.invitado_id, r.en, 'ano-nuevo' from public.retos_dia r where r.reto in ('moscas', 'brindis')
	) x on x.en >= v.desde and x.en < v.hasta and (x.solo is null or x.solo = v.id)
	where v.resguardo and v.id <> 'navidad'
	group by 1, 2
	union all
	select v.id, a.invitado_id, case when i.rol <> 'admin' and a.conseguido_en >= v.desde and a.conseguido_en < v.hasta then a.conseguido_en end
	from privado.eventos() v
	join public.invitado_acabados a on a.acabado = 'navidad'
	join public.invitados i on i.id = a.invitado_id
	where v.id = 'navidad'
$$;

-- El calendario de quien llama: {hoy, admin, eventos: [{id, desde, hasta, resguardo, empezado, abierto, estuvo, en, puesto,
-- total}], planes: [{dia, dias, hora, titulo, detalle, lanzado, skin: {id, nombre, condicion} | null}]}.
--   · hoy: la fecha de hoy en Madrid. abierto: todavía dura.
--   · en: cuándo entró por primera vez; puesto: en qué lugar llegó (null si no se sabe); total: cuántos estuvieron.
--   · A los invitados solo se les mandan los eventos que ya han empezado (los que faltan son sorpresa) y ningún plan. A los
--     admins, todos, y además lo que tienen apuntado en Admin → Calendario (public.lanzamientos).
-- Error: 'sesion'.
create function public.mis_entradas(clave text) returns jsonb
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
		select coalesce(jsonb_agg(jsonb_build_object(
			'dia', l.dia, 'dias', l.dias, 'hora', to_char(l.hora, 'HH24:MI'), 'titulo', l.titulo, 'detalle', l.detalle,
			'lanzado', l.lanzado_en is not null,
			'skin', case when p.id is not null then jsonb_build_object('id', p.id, 'nombre', p.nombre, 'condicion', p.condicion) end
		) order by l.dia, l.hora nulls last, l.id), '[]'::jsonb) into planes
		from public.lanzamientos l
		left join public.personalizables p on p.tipo = 'enrique' and p.id = l.traje;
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

-- Supabase da EXECUTE a anon en cada función nueva: se quita y se da explícitamente.
revoke all on function privado.eventos(), privado.asistencia_eventos(), public.mis_entradas(text) from public, anon, authenticated;
grant execute on function public.mis_entradas(text) to anon, authenticated;
