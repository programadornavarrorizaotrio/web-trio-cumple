-- Entradas a la web, racha diaria, carta dúo personalizada y premios nuevos. En una sola migración:
--   1. Entradas: cuándo entra cada invitado. Solo lo ven los admins (Inicio → Entradas en /admin).
--   2. Racha: días seguidos entrando. A los 7, la pegatina «Racha».
--   3. Carta dúo personalizada: cualquiera de los dos le pone una foto de los dos y, si quiere, un nombre.
--   4. Pegatina «Cuenta exacta»: una reserva en el estanco que sume justo 67,00 €.
--   5. Pegatina «Coreografía»: por hacer bailar a los tres cumpleañeros a la vez (secreto del inicio).
--   6. Meta 6.767: cuando entre todos se escriban 6.767 «67» en Tuenti, la carta «6767» para todos los que hayan
--      puesto alguno (y para los que pongan el primero después).
-- Las pegatinas y cartas las da la base: el navegador no puede pedirlas. A los admins se las dan los disparadores de
-- 20261219161525_acabados_admins.sql y …_pegatinas.sql al insertar cada una.
-- Contrato con el navegador: src/layouts/Layout.astro (apuntar_entrada), src/components/admin/entradas.ts,
-- src/components/cromos/racha.ts, duos.ts, pegatinas.ts y acabados.ts, src/components/estanco/datos.ts y
-- src/components/fotos/Fotos.astro (contador_67).

-- ═════════════════════════ 1. Entradas ═════════════════════════
--   · Una fila por entrada: si la última de esa persona fue hace menos de 5 minutos (y el mismo día), no se
--     apunta otra: recargar o ir de una página a otra es la misma visita.
--   · `pagina`: por dónde entró (la ruta, sin dominio ni parámetros).

create table public.entradas (
	id bigint generated always as identity primary key,
	invitado_id uuid not null references public.invitados (id) on delete cascade,
	en timestamptz not null default now(),
	pagina text not null default '/' check (char_length(pagina) <= 100)
);
create index entradas_invitado_en_idx on public.entradas (invitado_id, en desc);
create index entradas_en_idx on public.entradas (en desc);

alter table public.entradas enable row level security;
revoke all on public.entradas from anon, authenticated;

-- Minutos que tienen que pasar para que cuente como otra entrada
create function privado.minutos_entre_entradas() returns integer language sql immutable set search_path = '' as $$ select 5 $$;

-- ═════════════════════════ 2. Racha ═════════════════════════

-- Días seguidos con alguna entrada que terminan en `dia` (hora de Madrid). 0 si ese día no entró.
create function privado.racha_hasta(quien uuid, dia date) returns integer
language sql stable
set search_path = ''
as $$
	select count(*)::integer
	from (
		select d, d + (row_number() over (order by d desc))::integer as grupo
		from (
			select distinct (e.en at time zone 'Europe/Madrid')::date as d
			from public.entradas e
			where e.invitado_id = quien and e.en < ((dia + 1)::timestamp at time zone 'Europe/Madrid')
		) dias
	) x
	where x.grupo = dia + 1
$$;

-- La racha de ahora: la que acaba hoy o, si hoy aún no ha entrado, la que acabó ayer (todavía la puede seguir)
create function privado.racha(quien uuid) returns integer
language sql stable
set search_path = ''
as $$ select greatest(privado.racha_hasta(quien, privado.hoy()), privado.racha_hasta(quien, privado.hoy() - 1)) $$;

-- Días de racha para la pegatina
create function privado.racha_premio() returns integer language sql immutable set search_path = '' as $$ select 7 $$;

-- (después de los disparadores de pegatinas: así los admins la reciben)
insert into public.pegatinas (id, orden, la_da) values ('racha', 18, 'servidor');

-- Entradas en un mismo día (hora de Madrid) para la pegatina «Enganchado»: más de 10. Como dos entradas
-- cuentan solo si hay 5 minutos entre ellas, hace falta pasar casi una hora volviendo a la web.
create function privado.enganchado_premio() returns integer language sql immutable set search_path = '' as $$ select 11 $$;
insert into public.pegatinas (id, orden, la_da) values ('enganchado', 21, 'servidor');

-- Apunta que quien llama ha entrado. Devuelve {nueva, racha, perdida, premio, enganchado}:
--   · nueva: si cuenta como entrada nueva.
--   · racha: días seguidos, contando hoy.
--   · perdida: si hoy es el primer día de una racha nueva, los días de la que tenía (si eran 2 o más); si no, 0.
--   · premio: si con esta entrada acaba de ganar la pegatina «Racha».
--   · enganchado: si con esta entrada acaba de ganar la pegatina «Enganchado».
-- Error: 'sesion'.
create function public.apuntar_entrada(clave text, pagina text default '/') returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	ultima timestamptz;
	antes integer := 0;
	dias integer;
	premio boolean := false;
	enganchado boolean := false;
begin
	-- Dos pestañas a la vez no apuntan dos entradas
	perform pg_advisory_xact_lock(hashtext('entradas:' || quien::text));
	select max(e.en) into ultima from public.entradas e where e.invitado_id = quien;
	if ultima is not null
		and ultima > now() - make_interval(mins => privado.minutos_entre_entradas())
		and (ultima at time zone 'Europe/Madrid')::date = privado.hoy() then
		return jsonb_build_object('nueva', false, 'racha', privado.racha(quien), 'perdida', 0, 'premio', false, 'enganchado', false);
	end if;

	-- Si es la primera de hoy y ayer no entró, la racha que tenía se ha roto
	if ultima is not null and (ultima at time zone 'Europe/Madrid')::date < privado.hoy() - 1 then
		antes := privado.racha_hasta(quien, (ultima at time zone 'Europe/Madrid')::date);
	end if;

	insert into public.entradas (invitado_id, pagina)
	values (quien, left(coalesce(nullif(trim(apuntar_entrada.pagina), ''), '/'), 100));

	dias := privado.racha_hasta(quien, privado.hoy());
	if dias >= privado.racha_premio() then
		premio := privado.dar_pegatina(quien, 'racha');
	end if;
	if (select count(*) from public.entradas e
		where e.invitado_id = quien and (e.en at time zone 'Europe/Madrid')::date = privado.hoy()) >= privado.enganchado_premio() then
		enganchado := privado.dar_pegatina(quien, 'enganchado');
	end if;
	return jsonb_build_object('nueva', true, 'racha', dias, 'perdida', case when antes >= 2 then antes else 0 end,
		'premio', premio, 'enganchado', enganchado);
end;
$$;

-- {dias, hoy}: la racha de ahora y si hoy ya ha entrado. Error: 'sesion'.
create function public.mi_racha(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	return jsonb_build_object(
		'dias', privado.racha(quien),
		'hoy', privado.racha_hasta(quien, privado.hoy()) > 0,
		'meta', privado.racha_premio()
	);
end;
$$;

-- Admin: las entradas de los últimos `dias` días (hoy incluido, hora de Madrid), de la más nueva a la más
-- vieja, y cuántas lleva cada uno en total (con su racha de ahora).
-- {entradas: [{id, nombre, apodo, admin, en, pagina}], totales: [{id, nombre, apodo, admin, veces, primera, ultima, racha}]}
-- Errores: 'sesion', 'no-admin'.
create function public.admin_entradas(clave text, dias integer default 14) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	desde timestamptz := ((privado.hoy() - (greatest(1, least(coalesce(dias, 14), 90)) - 1))::timestamp at time zone 'Europe/Madrid');
begin
	perform privado.admin_de_clave(clave);
	return jsonb_build_object(
		'entradas', coalesce((
			select jsonb_agg(jsonb_build_object(
				'id', i.id, 'nombre', i.nombre, 'apodo', i.apodo, 'admin', i.rol = 'admin', 'en', e.en, 'pagina', e.pagina
			) order by e.en desc)
			from public.entradas e
			join public.invitados i on i.id = e.invitado_id
			where e.en >= desde
		), '[]'::jsonb),
		'totales', coalesce((
			select jsonb_agg(jsonb_build_object(
				'id', t.id, 'nombre', t.nombre, 'apodo', t.apodo, 'admin', t.rol = 'admin',
				'veces', t.veces, 'primera', t.primera, 'ultima', t.ultima, 'racha', privado.racha(t.id)
			) order by t.veces desc, t.ultima desc)
			from (
				select i.id, i.nombre, i.apodo, i.rol, count(*)::integer as veces, min(e.en) as primera, max(e.en) as ultima
				from public.entradas e
				join public.invitados i on i.id = e.invitado_id
				group by i.id
			) t
		), '[]'::jsonb)
	);
end;
$$;

-- ═════════════════════════ 3. Carta dúo personalizada ═════════════════════════
--   · Una fila por dúo (`a` < `b`). Sin fila, la de siempre: las dos fotos y «Marta y Luis».
--   · La cambia cualquiera de los dos, sin permiso. Si el dúo se deshace, se borra.
--   · La foto se sube como la del cromo: reserva con `pedir_subida_foto`, subida a Storage y confirmación aquí.

create table public.duos_carta (
	a uuid not null references public.invitados (id) on delete cascade,
	b uuid not null references public.invitados (id) on delete cascade,
	foto_path text,
	nombre text check (char_length(nombre) between 1 and 40),
	cambiado_por uuid references public.invitados (id) on delete set null,
	cambiado_en timestamptz not null default now(),
	primary key (a, b),
	check (a < b)
);
alter table public.duos_carta enable row level security;
revoke all on public.duos_carta from anon, authenticated;

-- Al deshacer un dúo (se borran sus dos filas), su carta se va con él
create function privado.borrar_carta_duo() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	delete from public.duos_carta c where c.a = least(old.invitado_id, old.con) and c.b = greatest(old.invitado_id, old.con);
	return null;
end;
$$;
create trigger duos_borrar_carta
	after delete on public.duos
	for each row execute function privado.borrar_carta_duo();

-- [{a, b, foto, nombre}]: las cartas dúo cambiadas (solo de dúos que siguen en pie). Error: 'sesion'.
create function public.cartas_duo(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.invitado_de_clave(clave);
	return coalesce((
		select jsonb_agg(jsonb_build_object('a', c.a, 'b', c.b, 'foto', c.foto_path, 'nombre', c.nombre))
		from public.duos_carta c
		where exists (select 1 from public.duos d where d.invitado_id = c.a and d.con = c.b)
	), '[]'::jsonb);
end;
$$;

-- Cambia la carta del dúo de quien llama y la devuelve ({a, b, foto, nombre}, o null si vuelve a la de siempre).
--   · ruta: una foto recién subida con `pedir_subida_foto`; null, se queda la que hubiera.
--   · nombre: el del dúo ('' o null: el de siempre).
--   · sin_foto: quita la foto (vuelven las dos).
-- Sin foto ni nombre, la carta vuelve a ser la de siempre. Errores: 'sesion', 'sin-duo', 'foto', 'datos'.
create function public.guardar_carta_duo(clave text, ruta text default null, nombre text default null, sin_foto boolean default false)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	otro uuid;
	limpio text := nullif(trim(regexp_replace(coalesce(guardar_carta_duo.nombre, ''), '\s+', ' ', 'g')), '');
	carta public.duos_carta;
begin
	select d.con into otro from public.duos d where d.invitado_id = quien;
	if otro is null then
		raise exception 'sin-duo' using errcode = 'P0001';
	end if;
	if char_length(limpio) > 40 then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	if guardar_carta_duo.ruta is not null then
		update public.fotos_subidas f set usada_en = now()
		where f.ruta = guardar_carta_duo.ruta and f.invitado_id = quien and f.usada_en is null
			and exists (select 1 from storage.objects o where o.bucket_id = 'cromos' and o.name = guardar_carta_duo.ruta);
		if not found then
			raise exception 'foto' using errcode = 'P0001';
		end if;
	end if;

	insert into public.duos_carta as c (a, b, foto_path, nombre, cambiado_por)
	values (least(quien, otro), greatest(quien, otro), case when sin_foto then null else guardar_carta_duo.ruta end, limpio, quien)
	on conflict (a, b) do update set
		foto_path = case when sin_foto then null else coalesce(guardar_carta_duo.ruta, c.foto_path) end,
		nombre = limpio,
		cambiado_por = quien,
		cambiado_en = now()
	returning * into carta;

	if carta.foto_path is null and carta.nombre is null then
		delete from public.duos_carta c where c.a = carta.a and c.b = carta.b;
		return null;
	end if;
	return jsonb_build_object('a', carta.a, 'b', carta.b, 'foto', carta.foto_path, 'nombre', carta.nombre);
end;
$$;

-- ═════════════════════════ 4. Estanco: «Cuenta exacta» ═════════════════════════
-- El precio de cada producto, el mismo que en src/data/estanco.json (si cambia allí, hay que cambiarlo aquí).

alter table public.estanco_productos add column precio numeric(6, 2);
update public.estanco_productos p set precio = v.precio
from (values
	('marlboro-gold', 6.10), ('marlboro-crafted', 5.60), ('camel-original', 5.90), ('camel-blue', 5.90),
	('chesterfield', 5.70), ('winston', 5.60), ('lucky-strike', 5.85), ('lm', 5.20), ('ducados', 5.10),
	('nobel', 4.95), ('nobel-style', 4.95), ('nobel-super-slims', 5.00), ('nobel-super-slims-fresh', 5.00),
	('corset-marine', 4.80), ('corset-lilas', 4.80), ('karelia-slims', 4.80), ('big-chief', 4.50),
	('silverado-purple', 2.70), ('fortuna-go-50', 12.00), ('amber-leaf', 6.50), ('flandria-virginia', 6.20),
	('ducados-rubio-liar', 37.50), ('toscanello-giallo', 4.80), ('casino-royale', 2.50)
) as v (slug, precio)
where p.slug = v.slug;

create function privado.cuenta_exacta() returns numeric language sql immutable set search_path = '' as $$ select 67.00::numeric $$;

insert into public.pegatinas (id, orden, la_da) values ('cuenta-exacta', 19, 'servidor');

-- Igual que en 20261221230000_estanco_humo.sql, y además da la pegatina si la reserva suma justo 67,00 € y avisa
-- con `cuenta_exacta: true` la primera vez.
create or replace function public.confirmar_reserva(clave text, cantidades jsonb) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	linea record;
	nueva boolean := false;
	exacta boolean := false;
begin
	perform privado.exigir_estanco_abierto();
	if jsonb_typeof(cantidades) is distinct from 'object' then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	for linea in select key, value from jsonb_each(cantidades) loop
		if jsonb_typeof(linea.value) <> 'number'
			or (linea.value #>> '{}')::numeric <> trunc((linea.value #>> '{}')::numeric)
			or (linea.value #>> '{}')::numeric not between 0 and privado.max_por_producto() then
			raise exception 'cantidad' using errcode = 'P0001';
		end if;
		if not exists (select 1 from public.estanco_productos p where p.slug = linea.key and p.activo) then
			raise exception 'producto' using errcode = 'P0001';
		end if;
	end loop;

	delete from public.estanco_reservas r where r.invitado_id = quien;
	insert into public.estanco_reservas (invitado_id, producto, cantidad)
	select quien, key, (value #>> '{}')::integer
	from jsonb_each(cantidades)
	where (value #>> '{}')::integer > 0;

	if exists (select 1 from public.estanco_reservas r where r.invitado_id = quien) then
		nueva := privado.dar_acabado(quien, 'ahumado');
		if (select sum(r.cantidad * p.precio) from public.estanco_reservas r join public.estanco_productos p on p.slug = r.producto
			where r.invitado_id = quien) = privado.cuenta_exacta() then
			exacta := privado.dar_pegatina(quien, 'cuenta-exacta');
		end if;
	else
		delete from public.invitado_acabados ia
		where ia.invitado_id = quien and ia.acabado = 'ahumado'
			and not exists (select 1 from public.invitados i where i.id = quien and i.rol = 'admin');
	end if;

	return privado.estado_estanco(quien) || jsonb_build_object('ahumado', nueva, 'cuenta_exacta', exacta);
end;
$$;

-- Los que ya tienen una reserva de 67,00 €
select privado.dar_pegatina(t.invitado_id, 'cuenta-exacta')
from (
	select r.invitado_id, sum(r.cantidad * p.precio) as total
	from public.estanco_reservas r join public.estanco_productos p on p.slug = r.producto
	group by r.invitado_id
) t
where t.total = privado.cuenta_exacta();

-- ═════════════════════════ 5. Pegatina «Coreografía» ═════════════════════════
-- Secreto del inicio: tocar a los tres cumpleañeros en menos de 3 segundos y se ponen a bailar. La pide el navegador
-- con `ganar_pegatina` (20261226120000_pegatinas.sql), como «Pesado» o «Disco rayado».
insert into public.pegatinas (id, orden, la_da) values ('coreografia', 20, 'navegador');

-- ═════════════════════════ 6. Meta 6.767 ═════════════════════════
-- Cuenta como privado.veces_67 (20261227160000_pegatina_six_seven.sql), pero de todos.

create function privado.meta_67() returns integer language sql immutable set search_path = '' as $$ select 6767 $$;

create function privado.total_67() returns integer
language sql stable
set search_path = ''
as $$
	select (coalesce((select sum(privado.cuantos_67(e.texto)) from public.fiesta_estados e), 0)
		+ coalesce((select sum(privado.cuantos_67(c.texto)) from public.fiesta_comentarios c), 0)
		+ coalesce((select sum(privado.cuantos_67(f.descripcion)) from public.fiesta_fotos f), 0))::integer
$$;

insert into public.acabados (id, orden, rango) values ('n6767', 18, null);

-- Al llegar a la meta, la carta para todos los que hayan puesto alguno. Después, para cada uno que ponga el primero.
create function privado.meta_67_disparador() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	if privado.cuantos_67(to_jsonb(new) ->> 'texto') + privado.cuantos_67(to_jsonb(new) ->> 'descripcion') = 0 then
		return null;
	end if;
	-- ¿Ya se llegó? Alguien que no es admin la tiene (los admins la tienen desde el principio)
	if exists (
		select 1 from public.invitado_acabados ia join public.invitados i on i.id = ia.invitado_id
		where ia.acabado = 'n6767' and i.rol <> 'admin'
	) then
		perform privado.dar_acabado(new.invitado_id, 'n6767');
	elsif privado.total_67() >= privado.meta_67() then
		insert into public.invitado_acabados (invitado_id, acabado)
		select i.id, 'n6767' from public.invitados i where privado.veces_67(i.id) > 0
		on conflict do nothing;
	end if;
	return null;
end;
$$;

create trigger fiesta_estados_meta_67
	after insert on public.fiesta_estados
	for each row execute function privado.meta_67_disparador();
create trigger fiesta_comentarios_meta_67
	after insert on public.fiesta_comentarios
	for each row execute function privado.meta_67_disparador();
create trigger fiesta_fotos_meta_67
	after insert or update of descripcion on public.fiesta_fotos
	for each row execute function privado.meta_67_disparador();

-- {total, meta, llegado}: cuántos «67» van entre todos. Error: 'sesion'.
create function public.contador_67(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	total integer;
begin
	perform privado.invitado_de_clave(clave);
	total := privado.total_67();
	return jsonb_build_object('total', total, 'meta', privado.meta_67(), 'llegado', total >= privado.meta_67());
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function
	privado.minutos_entre_entradas(), privado.racha_hasta(uuid, date), privado.racha(uuid), privado.racha_premio(), privado.enganchado_premio(),
	privado.borrar_carta_duo(), privado.cuenta_exacta(), privado.meta_67(), privado.total_67(), privado.meta_67_disparador()
	from public, anon, authenticated;

revoke all on function
	public.apuntar_entrada(text, text), public.mi_racha(text), public.admin_entradas(text, integer),
	public.cartas_duo(text), public.guardar_carta_duo(text, text, text, boolean), public.contador_67(text)
	from public, anon, authenticated;
grant execute on function
	public.apuntar_entrada(text, text), public.mi_racha(text), public.admin_entradas(text, integer),
	public.cartas_duo(text), public.guardar_carta_duo(text, text, text, boolean), public.contador_67(text)
	to anon, authenticated;
