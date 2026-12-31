-- La Subida a La Santa (7 de enero): Santa Eulalia vuelve de Totana a su santuario de Sierra Espuña, 7 km de romería.
-- En la web, cada invitado sube los 7 km (a golpe de paso; los pasos los cuenta el móvil, aquí solo los kilómetros).
-- Al llegar arriba, la pegatina «Romero». Arriba se hace la mantellina (agua, limón, miel y anís, muy fría): la nota la
-- pone la base, y con 90 o más, la carta «La Santa». Las mejores, en un ranking del día. Vale del 7 de enero a las 8:00
-- (la romería sale a las 9) al 8 a las 8:00, hora de Madrid.
-- Contrato con el navegador: src/components/cromos/santaEulalia.ts y SantaEulalia.astro.

create table public.subida_santa (
	invitado_id uuid primary key references public.invitados (id) on delete cascade,
	km integer not null default 0 check (km between 0 and 7),
	actualizado timestamptz not null default now(),
	llegado timestamptz
);
alter table public.subida_santa enable row level security;
revoke all on public.subida_santa from anon, authenticated;

-- La mejor mantellina de cada uno (y cuántas ha hecho)
create table public.mantellinas (
	invitado_id uuid primary key references public.invitados (id) on delete cascade,
	mejor integer not null check (mejor between 0 and 100),
	receta jsonb not null,
	intentos integer not null default 1,
	en timestamptz not null default now()
);
alter table public.mantellinas enable row level security;
revoke all on public.mantellinas from anon, authenticated;

-- La carta y la pegatina: easter eggs (sin rango). A los admins se las dan los disparadores de siempre.
insert into public.acabados (id, orden, rango) values ('la-santa', 22, null);
insert into public.pegatinas (id, orden, la_da) values ('romero', 28, 'servidor');

create function privado.es_subida() returns boolean
language sql stable
set search_path = ''
as $$
	select now() >= timestamptz '2027-01-07 08:00 Europe/Madrid' and now() < timestamptz '2027-01-08 08:00 Europe/Madrid'
$$;

-- Nota de la mantellina (0 a 100): lo cerca que está, en proporción, de la buena (agua 50 %, limón 20 %, miel 15 %, anís
-- 15 %) y 10 menos sin hielo. Con menos de 40 en la jarra, 0. Lo mismo que notaMantellina en santaEulalia.ts.
create function privado.nota_mantellina(agua integer, limon integer, miel integer, anis integer, hielo boolean) returns integer
language plpgsql immutable
set search_path = ''
as $$
declare
	total numeric := agua + limon + miel + anis;
	error numeric;
begin
	if total < 40 then
		return 0;
	end if;
	error := abs(agua * 100 / total - 50) + abs(limon * 100 / total - 20) + abs(miel * 100 / total - 15) + abs(anis * 100 / total - 15);
	return greatest(0, least(100, round(100 - error * 1.25 - case when hielo then 0 else 10 end)))::integer;
end;
$$;

-- Las 5 mejores mantellinas: [{nombre, apodo, nota}]
create function privado.ranking_mantellinas() returns jsonb
language sql stable
set search_path = ''
as $$
	select coalesce(jsonb_agg(jsonb_build_object('nombre', x.nombre, 'apodo', x.apodo, 'nota', x.mejor) order by x.mejor desc, x.en), '[]'::jsonb)
	from (
		select i.nombre, i.apodo, m.mejor, m.en
		from public.mantellinas m
		join public.invitados i on i.id = m.invitado_id
		order by m.mejor desc, m.en
		limit 5
	) x
$$;

-- {km, total, arriba, mantellina, ranking}: lo suyo, los km de todos, cuántos han llegado, su mejor mantellina (o null)
-- y las 5 mejores. Error: 'sesion'.
create function public.estado_subida(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	return jsonb_build_object(
		'km', coalesce((select s.km from public.subida_santa s where s.invitado_id = quien), 0),
		'total', coalesce((select sum(s.km) from public.subida_santa s), 0),
		'arriba', (select count(*) from public.subida_santa s where s.km = 7),
		'mantellina', (select m.mejor from public.mantellinas m where m.invitado_id = quien),
		'ranking', privado.ranking_mantellinas()
	);
end;
$$;

-- Ha llegado al kilómetro `km`: tiene que ser el siguiente al que tenía y con 2 segundos desde el anterior. Con el 7,
-- la pegatina «Romero», ya vista (el navegador la enseña al momento).
-- Devuelve lo de estado_subida y {premio}. Errores: 'sesion', 'fecha', 'datos', 'deprisa'.
create function public.subir_km(clave text, km integer) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	antes public.subida_santa;
	premio boolean := false;
begin
	if not privado.es_subida() then
		raise exception 'fecha' using errcode = 'P0001';
	end if;
	insert into public.subida_santa (invitado_id, actualizado) values (quien, now() - interval '1 minute') on conflict do nothing;
	select * into antes from public.subida_santa s where s.invitado_id = quien for update;
	if subir_km.km is null or subir_km.km <> antes.km + 1 or subir_km.km > 7 then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	if antes.actualizado > now() - interval '2 seconds' then
		raise exception 'deprisa' using errcode = 'P0001';
	end if;
	update public.subida_santa s
	set km = subir_km.km, actualizado = now(), llegado = case when subir_km.km = 7 then now() else null end
	where s.invitado_id = quien;
	if subir_km.km = 7 then
		premio := privado.dar_pegatina(quien, 'romero');
		update public.invitado_pegatinas ip set vista_en = now() where ip.invitado_id = quien and ip.pegatina = 'romero' and ip.vista_en is null;
	end if;
	return public.estado_subida(clave) || jsonb_build_object('premio', premio);
end;
$$;

-- Ha hecho una mantellina (cantidades de 0 a 100, y si lleva hielo). Solo arriba (7 km) y el día de la Subida. Guarda la
-- mejor; con 90 o más, la carta «La Santa», ya vista.
-- Devuelve {nota, mejor, premio, ranking}. Errores: 'sesion', 'fecha', 'abajo', 'datos'.
create function public.hacer_mantellina(clave text, agua integer, limon integer, miel integer, anis integer, hielo boolean) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	nota integer;
	mejor integer;
	premio boolean := false;
begin
	if not privado.es_subida() then
		raise exception 'fecha' using errcode = 'P0001';
	end if;
	if coalesce((select s.km from public.subida_santa s where s.invitado_id = quien), 0) < 7 then
		raise exception 'abajo' using errcode = 'P0001';
	end if;
	if agua is null or limon is null or miel is null or anis is null or hielo is null
		or least(agua, limon, miel, anis) < 0 or agua + limon + miel + anis > 100 then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	nota := privado.nota_mantellina(agua, limon, miel, anis, hielo);
	insert into public.mantellinas (invitado_id, mejor, receta)
	values (quien, nota, jsonb_build_object('agua', agua, 'limon', limon, 'miel', miel, 'anis', anis, 'hielo', hielo))
	on conflict (invitado_id) do update
	set intentos = public.mantellinas.intentos + 1,
		mejor = greatest(public.mantellinas.mejor, excluded.mejor),
		receta = case when excluded.mejor > public.mantellinas.mejor then excluded.receta else public.mantellinas.receta end,
		en = case when excluded.mejor > public.mantellinas.mejor then now() else public.mantellinas.en end;
	select m.mejor into mejor from public.mantellinas m where m.invitado_id = quien;
	if nota >= 90 then
		premio := privado.dar_acabado(quien, 'la-santa');
		update public.invitado_acabados ia set visto_en = now() where ia.invitado_id = quien and ia.acabado = 'la-santa' and ia.visto_en is null;
	end if;
	return jsonb_build_object('nota', nota, 'mejor', mejor, 'premio', premio, 'ranking', privado.ranking_mantellinas());
end;
$$;

-- Admin: cómo va cada invitado. [{id, nombre, apodo, km, actualizado, llegado, mantellina, intentos}], de más a menos.
-- Sin los admins. Errores: 'sesion', 'no-admin'.
create function public.admin_subida(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	return coalesce((
		select jsonb_agg(jsonb_build_object(
			'id', i.id, 'nombre', i.nombre, 'apodo', i.apodo, 'km', s.km, 'actualizado', s.actualizado, 'llegado', s.llegado,
			'mantellina', m.mejor, 'intentos', m.intentos, 'receta', m.receta
		) order by s.km desc, m.mejor desc nulls last, s.llegado nulls last, s.actualizado)
		from public.subida_santa s
		join public.invitados i on i.id = s.invitado_id
		left join public.mantellinas m on m.invitado_id = s.invitado_id
		where i.rol <> 'admin' and s.km > 0
	), '[]'::jsonb);
end;
$$;

-- Supabase da EXECUTE a anon en cada función nueva: se quita y se da explícitamente.
revoke all on function privado.es_subida(), privado.nota_mantellina(integer, integer, integer, integer, boolean), privado.ranking_mantellinas() from public, anon, authenticated;
revoke all on function public.estado_subida(text), public.subir_km(text, integer), public.hacer_mantellina(text, integer, integer, integer, integer, boolean), public.admin_subida(text) from public, anon, authenticated;
grant execute on function public.estado_subida(text), public.subir_km(text, integer), public.hacer_mantellina(text, integer, integer, integer, integer, boolean), public.admin_subida(text) to anon, authenticated;
