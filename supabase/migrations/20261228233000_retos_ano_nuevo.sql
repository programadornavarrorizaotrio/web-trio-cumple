-- Retos de los días especiales: cosas escondidas por la web que solo cuentan un día (como las inocentadas del 28 de
-- diciembre, pero sirve para todos los que vengan). Cada reto tiene sus fechas, sus piezas y su premio (pegatina y
-- carta) en privado.reto; uno nuevo se añade con un `create or replace` de esa función.
--
-- El primero, Año Nuevo (del 31 de diciembre a las 22:00 al 2 de enero a las 12:00): Enrique no come uvas (es una rana): se come 12 moscas escondidas por la web.
-- Con las 12, la pegatina «Mosca fiestera». Y brindar 67 veces con Enrique en Inicio (reto «brindis», una sola pieza:
-- los brindis se cuentan en el móvil) da la carta «Brindis 20267».
-- Contrato con el navegador: src/components/cromos/retos.ts (pillarReto, y las mismas fechas y piezas),
-- src/components/cromos/anoNuevo.ts y src/components/admin/datos.ts (retos).

create table public.retos_dia (
	invitado_id uuid not null references public.invitados (id) on delete cascade,
	reto text not null,
	pieza text not null,
	en timestamptz not null default now(),
	primary key (invitado_id, reto, pieza)
);
alter table public.retos_dia enable row level security;
revoke all on public.retos_dia from anon, authenticated;

-- La carta («Brindis 20267») y la pegatina («Mosca fiestera») de Año Nuevo: easter eggs (sin rango). A los admins se las dan los disparadores de siempre.
insert into public.acabados (id, orden, rango) values ('ano-nuevo', 20, null);
insert into public.pegatinas (id, orden, la_da) values ('doce-moscas', 24, 'servidor');

-- Cómo es cada reto: cuándo vale (hora de Madrid), qué piezas tiene y qué se lleva quien las encuentra todas (una
-- pegatina, una carta o las dos; null la que no). Ninguna fila si no existe.
create function privado.reto(reto text) returns table (desde timestamptz, hasta timestamptz, piezas text[], pegatina text, acabado text)
language sql stable
set search_path = ''
as $$
	select r.desde, r.hasta, r.piezas, r.pegatina, r.acabado from (values
		('moscas', timestamptz '2026-12-31 22:00 Europe/Madrid', timestamptz '2027-01-02 12:00 Europe/Madrid',
			array['inicio-1', 'inicio-2', 'inicio-3', 'participantes-1', 'participantes-2', 'estanco-1', 'estanco-2',
				'canciones-1', 'canciones-2', 'juegos-1', 'fotos-1', 'fotos-2'],
			'doce-moscas', null),
		('brindis', timestamptz '2026-12-31 22:00 Europe/Madrid', timestamptz '2027-01-02 12:00 Europe/Madrid',
			array['67'], null, 'ano-nuevo')
	) r (id, desde, hasta, piezas, pegatina, acabado)
	where r.id = reto.reto
$$;

-- Ha encontrado una pieza. Solo cuenta mientras dura el reto (la hora la pone el servidor: cambiar la del móvil no
-- sirve); fuera de fechas devuelve las que tiene. Con todas, la pegatina y la carta del reto, ya vistas (el navegador
-- las enseña al momento).
-- Devuelve {hechas: [pieza…], total, premio: si es la primera vez que las completa}. Errores: 'sesion', 'datos'.
create function public.pillar_reto(clave text, reto text, pieza text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	r record;
	hechas text[];
	nueva boolean := false;
begin
	select * into r from privado.reto(pillar_reto.reto);
	if not found or pillar_reto.pieza is null or not (pillar_reto.pieza = any (r.piezas)) then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	if now() >= r.desde and now() < r.hasta then
		insert into public.retos_dia (invitado_id, reto, pieza) values (quien, pillar_reto.reto, pillar_reto.pieza) on conflict do nothing;
	end if;
	select coalesce(array_agg(d.pieza order by d.en), '{}') into hechas
	from public.retos_dia d where d.invitado_id = quien and d.reto = pillar_reto.reto;
	if r.piezas <@ hechas then
		if r.pegatina is not null and privado.dar_pegatina(quien, r.pegatina) then
			nueva := true;
		end if;
		if r.acabado is not null and privado.dar_acabado(quien, r.acabado) then
			nueva := true;
		end if;
		update public.invitado_pegatinas ip set vista_en = now() where ip.invitado_id = quien and ip.pegatina = r.pegatina and ip.vista_en is null;
		update public.invitado_acabados ia set visto_en = now() where ia.invitado_id = quien and ia.acabado = r.acabado and ia.visto_en is null;
	end if;
	return jsonb_build_object('hechas', to_jsonb(hechas), 'total', cardinality(r.piezas), 'premio', nueva);
end;
$$;

-- Admin (Skins): cómo va cada invitado en un reto. [{id, nombre, apodo, hechas: [pieza…], ultima, premio}], de más a
-- menos. Sin los admins. Errores: 'sesion', 'no-admin'.
create function public.admin_retos(clave text, reto text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	r record;
begin
	perform privado.admin_de_clave(clave);
	select * into r from privado.reto(admin_retos.reto);
	return coalesce((
		select jsonb_agg(jsonb_build_object(
			'id', x.id, 'nombre', x.nombre, 'apodo', x.apodo, 'hechas', x.hechas, 'ultima', x.ultima, 'premio', x.premio
		) order by cardinality(x.hechas) desc, x.ultima, x.nombre)
		from (
			select i.id, i.nombre, i.apodo,
				coalesce((select array_agg(d.pieza order by d.en) from public.retos_dia d where d.invitado_id = i.id and d.reto = admin_retos.reto), '{}') as hechas,
				(select max(d.en) from public.retos_dia d where d.invitado_id = i.id and d.reto = admin_retos.reto) as ultima,
				exists (select 1 from public.invitado_pegatinas p where p.invitado_id = i.id and p.pegatina = r.pegatina)
					or exists (select 1 from public.invitado_acabados a where a.invitado_id = i.id and a.acabado = r.acabado) as premio
			from public.invitados i
			where i.visible and i.rol <> 'admin'
		) x
	), '[]'::jsonb);
end;
$$;

-- Supabase da EXECUTE a anon en cada función nueva: se quita y se da explícitamente.
revoke all on function privado.reto(text) from public, anon, authenticated;
revoke all on function public.pillar_reto(text, text, text), public.admin_retos(text, text) from public, anon, authenticated;
grant execute on function public.pillar_reto(text, text, text), public.admin_retos(text, text) to anon, authenticated;

-- Semana grande: del 1 al 7 de enero pasa algo cada día en la web. Quien entra los 7 días (hora de Madrid; cuentan
-- las entradas de public.entradas, las que apunta apuntar_entrada al cargar cada página) se lleva la pegatina
-- «Semana grande», ya vista (el navegador la enseña al momento). Contrato con el navegador: src/components/cromos/Marcador.astro.
insert into public.pegatinas (id, orden, la_da) values ('semana-grande', 27, 'servidor');

-- Los días de esa semana en los que ha entrado y si con esta llamada acaba de ganar la pegatina: {dias: [1, 2…], pegatina}.
-- Error: 'sesion'.
create function public.semana_grande(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	dias jsonb;
	nueva boolean := false;
begin
	select coalesce(jsonb_agg(s.dia order by s.dia), '[]'::jsonb) into dias
	from (
		select distinct extract(day from (e.en at time zone 'Europe/Madrid'))::integer as dia
		from public.entradas e
		where e.invitado_id = quien
			and (e.en at time zone 'Europe/Madrid')::date between date '2027-01-01' and date '2027-01-07'
	) s;
	if jsonb_array_length(dias) = 7 and privado.dar_pegatina(quien, 'semana-grande') then
		nueva := true;
		update public.invitado_pegatinas ip set vista_en = now()
		where ip.invitado_id = quien and ip.pegatina = 'semana-grande' and ip.vista_en is null;
	end if;
	return jsonb_build_object('dias', dias, 'pegatina', nueva);
end;
$$;

revoke all on function public.semana_grande(text) from public, anon, authenticated;
grant execute on function public.semana_grande(text) to anon, authenticated;
