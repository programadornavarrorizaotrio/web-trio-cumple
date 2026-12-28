-- Carta dúo: se puede cambiar todo y cada cambio lo tiene que aceptar el otro. Pegatina «Pareja de diseño».
--   1. Qué se puede cambiar: además de la foto y el nombre (20261227180000_entradas_racha_y_premios.sql), los dos
--      tipos, los PS, la habilidad, el ataque con su daño y la regla del pie (`datos`). Lo que no se toque sigue
--      saliendo solo, como en la carta normal.
--   2. Propuestas: uno propone cómo quiere que quede la carta y al otro le llega para aceptarla o rechazarla. Hasta
--      entonces la carta no cambia. Una propuesta pendiente por dúo. `guardar_carta_duo` (cambiar sin preguntar) se
--      quita.
--   3. Pegatina «Pareja de diseño»: para los dos cuando se acepta un cambio. Los dúos que ya cambiaron su carta con
--      la versión anterior la reciben ya. Con ella se abre el álbum secreto de cartas dúo (en el navegador).
-- Contrato con el navegador: src/components/cromos/duos.ts, cartaDoble.ts y editarDuo.ts.

-- ═════════════════════════ 1. Qué se puede cambiar ═════════════════════════

-- `datos` de una carta dúo: {tipos: [2 tipos], ps, dano, habilidad, habilidadTexto, ataque, ataqueTexto, regla,
-- reglaTexto}, todos opcionales. Límites en cartaDoble.ts (LIMITES_DUO).
create function privado.carta_duo_valida(c jsonb) returns boolean
language plpgsql immutable
set search_path = ''
as $$
declare
	tipos constant text[] := array['planta', 'fuego', 'agua', 'rayo', 'psiquico', 'lucha', 'oscuridad', 'metalico', 'dragon', 'incoloro'];
	textos constant jsonb := '{"habilidad": 24, "habilidadTexto": 110, "ataque": 24, "ataqueTexto": 110, "regla": 30, "reglaTexto": 110}';
	numeros constant jsonb := '{"ps": [10, 999], "dano": [0, 999]}';
	clave text;
	valor jsonb;
begin
	if jsonb_typeof(c) <> 'object' then
		return false;
	end if;
	for clave, valor in select * from jsonb_each(c) loop
		if textos ? clave then
			if jsonb_typeof(valor) <> 'string' or length(trim(valor #>> '{}')) not between 1 and (textos ->> clave)::integer then
				return false;
			end if;
		elsif numeros ? clave then
			if jsonb_typeof(valor) <> 'number'
				or (valor #>> '{}')::numeric not between (numeros -> clave ->> 0)::numeric and (numeros -> clave ->> 1)::numeric
				or (valor #>> '{}')::numeric <> trunc((valor #>> '{}')::numeric) then
				return false;
			end if;
		elsif clave = 'tipos' then
			if jsonb_typeof(valor) <> 'array' or jsonb_array_length(valor) <> 2
				or exists (select 1 from jsonb_array_elements(valor) e where jsonb_typeof(e) <> 'string' or not (e #>> '{}') = any (tipos)) then
				return false;
			end if;
		else
			return false;
		end if;
	end loop;
	return true;
end;
$$;

alter table public.duos_carta
	add column datos jsonb not null default '{}'::jsonb check (privado.carta_duo_valida(datos));

-- ═════════════════════════ 2. Propuestas ═════════════════════════
--   · Una fila por dúo (`a` < `b`) con la carta tal y como quedaría: foto (null: las dos de siempre), nombre (null:
--     «Marta y Luis») y datos. Todo vacío: volver a la carta de siempre.
--   · `de`: quien la propone. Solo el otro la puede aceptar o rechazar; quien la propone, retirarla.

create table public.duos_carta_propuestas (
	a uuid not null references public.invitados (id) on delete cascade,
	b uuid not null references public.invitados (id) on delete cascade,
	de uuid not null references public.invitados (id) on delete cascade,
	foto_path text,
	nombre text check (char_length(nombre) between 1 and 40),
	datos jsonb not null default '{}'::jsonb check (privado.carta_duo_valida(datos)),
	creada timestamptz not null default now(),
	primary key (a, b),
	check (a < b),
	check (de in (a, b))
);
alter table public.duos_carta_propuestas enable row level security;
revoke all on public.duos_carta_propuestas from anon, authenticated;

-- Al deshacer un dúo, su carta y lo que tuviera propuesto se van con él
create or replace function privado.borrar_carta_duo() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	delete from public.duos_carta c where c.a = least(old.invitado_id, old.con) and c.b = greatest(old.invitado_id, old.con);
	delete from public.duos_carta_propuestas p where p.a = least(old.invitado_id, old.con) and p.b = greatest(old.invitado_id, old.con);
	return null;
end;
$$;

-- [{a, b, foto, nombre, datos}]: las cartas dúo cambiadas (solo de dúos que siguen en pie). Error: 'sesion'.
create or replace function public.cartas_duo(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.invitado_de_clave(clave);
	return coalesce((
		select jsonb_agg(jsonb_build_object('a', c.a, 'b', c.b, 'foto', c.foto_path, 'nombre', c.nombre, 'datos', c.datos))
		from public.duos_carta c
		where exists (select 1 from public.duos d where d.invitado_id = c.a and d.con = c.b)
	), '[]'::jsonb);
end;
$$;

-- La propuesta pendiente del dúo de quien llama: {de, foto, nombre, datos, creada}, o null. Error: 'sesion'.
create function public.propuesta_carta_duo(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	otro uuid;
begin
	select d.con into otro from public.duos d where d.invitado_id = quien;
	if otro is null then
		return null;
	end if;
	return (
		select jsonb_build_object('de', p.de, 'foto', p.foto_path, 'nombre', p.nombre, 'datos', p.datos, 'creada', p.creada)
		from public.duos_carta_propuestas p
		where p.a = least(quien, otro) and p.b = greatest(quien, otro)
	);
end;
$$;

-- Propone cómo quiere que quede la carta del dúo de quien llama y devuelve la propuesta.
--   · ruta: una foto recién subida con `pedir_subida_foto`; null, se queda la que tenga ahora la carta.
--   · sin_foto: sin foto de los dos (vuelven las dos de siempre).
--   · nombre: el del dúo ('' o null: el de siempre). datos: lo demás que cambia ({}: nada).
-- Sustituye a la que hubiera propuesto antes. Si la pendiente es del otro, hay que responderle primero.
-- Errores: 'sesion', 'sin-duo', 'responde-antes', 'foto', 'datos'.
create function public.proponer_carta_duo(clave text, ruta text default null, nombre text default null, datos jsonb default '{}'::jsonb, sin_foto boolean default false)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	otro uuid;
	limpio text := nullif(trim(regexp_replace(coalesce(proponer_carta_duo.nombre, ''), '\s+', ' ', 'g')), '');
	lo_de_ahora public.duos_carta;
	foto text;
	pendiente uuid;
begin
	select d.con into otro from public.duos d where d.invitado_id = quien;
	if otro is null then
		raise exception 'sin-duo' using errcode = 'P0001';
	end if;
	select p.de into pendiente from public.duos_carta_propuestas p where p.a = least(quien, otro) and p.b = greatest(quien, otro);
	if pendiente = otro then
		raise exception 'responde-antes' using errcode = 'P0001';
	end if;
	if char_length(limpio) > 40 or proponer_carta_duo.datos is null or not privado.carta_duo_valida(proponer_carta_duo.datos) then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	if proponer_carta_duo.ruta is not null then
		update public.fotos_subidas f set usada_en = now()
		where f.ruta = proponer_carta_duo.ruta and f.invitado_id = quien and f.usada_en is null
			and exists (select 1 from storage.objects o where o.bucket_id = 'cromos' and o.name = proponer_carta_duo.ruta);
		if not found then
			raise exception 'foto' using errcode = 'P0001';
		end if;
	end if;

	select * into lo_de_ahora from public.duos_carta c where c.a = least(quien, otro) and c.b = greatest(quien, otro);
	foto := case when sin_foto then null else coalesce(proponer_carta_duo.ruta, lo_de_ahora.foto_path) end;

	insert into public.duos_carta_propuestas as p (a, b, de, foto_path, nombre, datos)
	values (least(quien, otro), greatest(quien, otro), quien, foto, limpio, proponer_carta_duo.datos)
	on conflict (a, b) do update set
		de = quien, foto_path = excluded.foto_path, nombre = excluded.nombre, datos = excluded.datos, creada = now();

	return jsonb_build_object('de', quien, 'foto', foto, 'nombre', limpio, 'datos', proponer_carta_duo.datos, 'creada', now());
end;
$$;

-- Quien la propuso, la retira. Error: 'sesion'.
create function public.retirar_carta_duo(clave text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	delete from public.duos_carta_propuestas p where p.de = quien;
end;
$$;

-- El otro acepta o rechaza la propuesta pendiente. Al aceptarla, la carta queda así (o vuelve a la de siempre) y, si
-- ha cambiado algo, los dos reciben la pegatina «Pareja de diseño».
-- Devuelve {carta: {a, b, foto, nombre, datos} o null, pegatina: si quien responde la acaba de ganar}.
-- Errores: 'sesion', 'sin-propuesta'.
create function public.responder_carta_duo(clave text, acepta boolean) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	otro uuid;
	p public.duos_carta_propuestas;
	carta public.duos_carta;
	nueva boolean := false;
begin
	select d.con into otro from public.duos d where d.invitado_id = quien;
	delete from public.duos_carta_propuestas x
	where otro is not null and x.a = least(quien, otro) and x.b = greatest(quien, otro) and x.de = otro
	returning * into p;
	if p.a is null then
		raise exception 'sin-propuesta' using errcode = 'P0001';
	end if;

	if not acepta then
		select * into carta from public.duos_carta c where c.a = p.a and c.b = p.b;
	elsif p.foto_path is null and p.nombre is null and p.datos = '{}'::jsonb then
		delete from public.duos_carta c where c.a = p.a and c.b = p.b;
	else
		insert into public.duos_carta as c (a, b, foto_path, nombre, datos, cambiado_por)
		values (p.a, p.b, p.foto_path, p.nombre, p.datos, p.de)
		on conflict (a, b) do update set
			foto_path = excluded.foto_path, nombre = excluded.nombre, datos = excluded.datos,
			cambiado_por = excluded.cambiado_por, cambiado_en = now()
		returning * into carta;
		perform privado.dar_pegatina(p.de, 'pareja-diseno');
		nueva := privado.dar_pegatina(quien, 'pareja-diseno');
	end if;

	return jsonb_build_object(
		'carta', case when carta.a is null then null
			else jsonb_build_object('a', carta.a, 'b', carta.b, 'foto', carta.foto_path, 'nombre', carta.nombre, 'datos', carta.datos) end,
		'pegatina', nueva
	);
end;
$$;

-- Cambiar sin preguntar ya no se puede
drop function public.guardar_carta_duo(text, text, text, boolean);

-- ═════════════════════════ 3. Pegatina «Pareja de diseño» ═════════════════════════

-- (después de los disparadores de pegatinas: así los admins la reciben)
insert into public.pegatinas (id, orden, la_da) values ('pareja-diseno', 22, 'servidor');

-- Los dúos que ya cambiaron su carta la reciben ya
select privado.dar_pegatina(x.quien, 'pareja-diseno')
from (select c.a as quien from public.duos_carta c union select c.b from public.duos_carta c) x;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function privado.carta_duo_valida(jsonb) from public, anon, authenticated;
revoke all on function
	public.propuesta_carta_duo(text), public.proponer_carta_duo(text, text, text, jsonb, boolean),
	public.retirar_carta_duo(text), public.responder_carta_duo(text, boolean)
	from public, anon, authenticated;
grant execute on function
	public.propuesta_carta_duo(text), public.proponer_carta_duo(text, text, text, jsonb, boolean),
	public.retirar_carta_duo(text), public.responder_carta_duo(text, boolean)
	to anon, authenticated;
