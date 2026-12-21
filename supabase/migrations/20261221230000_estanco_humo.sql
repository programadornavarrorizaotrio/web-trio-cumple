-- Estanco al día y la carta «Ahumada».
--
-- 1. Productos: los de src/data/estanco.json de ahora (24). Los que se quitaron de la web se marcan como inactivos
--    (no se borran, por si alguien ya los tenía reservados en trio-dev).
-- 2. Acabado `ahumado`: se gana al reservar algo en el estanco y se pierde al anular la reserva entera (si no,
--    bastaría con reservar y anular para llevárselo). Es un easter egg (sin rango), así que en la colección no se
--    ve hasta conseguirlo. A los admins se lo da el disparador de 20261219161525_acabados_admins.sql, y lo conservan
--    aunque no reserven.
-- 3. `confirmar_reserva` igual que antes, pero da o quita el acabado y avisa con `ahumado: true` la primera vez.
-- Contrato con el navegador: src/components/estanco/datos.ts y src/components/cromos/acabados.ts

-- ───────────────────────── Productos ─────────────────────────

insert into public.estanco_productos (slug) values
	('marlboro-gold'),
	('marlboro-crafted'),
	('camel-original'),
	('camel-blue'),
	('chesterfield'),
	('winston'),
	('lucky-strike'),
	('lm'),
	('ducados'),
	('nobel'),
	('nobel-style'),
	('nobel-super-slims'),
	('nobel-super-slims-fresh'),
	('corset-marine'),
	('corset-lilas'),
	('karelia-slims'),
	('big-chief'),
	('silverado-purple'),
	('fortuna-go-50'),
	('amber-leaf'),
	('flandria-virginia'),
	('ducados-rubio-liar'),
	('toscanello-giallo'),
	('casino-royale')
on conflict (slug) do update set activo = true;

update public.estanco_productos set activo = false
where slug not in (
	'marlboro-gold', 'marlboro-crafted', 'camel-original', 'camel-blue', 'chesterfield', 'winston', 'lucky-strike',
	'lm', 'ducados', 'nobel', 'nobel-style', 'nobel-super-slims', 'nobel-super-slims-fresh', 'corset-marine',
	'corset-lilas', 'karelia-slims', 'big-chief', 'silverado-purple', 'fortuna-go-50', 'amber-leaf',
	'flandria-virginia', 'ducados-rubio-liar', 'toscanello-giallo', 'casino-royale'
);

-- ───────────────────────── La carta Ahumada ─────────────────────────

insert into public.acabados (id, orden, rango) values ('ahumado', 7, null);

-- Quien ya tenía una reserva hecha
insert into public.invitado_acabados (invitado_id, acabado)
select distinct r.invitado_id, 'ahumado' from public.estanco_reservas r
on conflict do nothing;

-- ───────────────────────── RPC ─────────────────────────

-- Sustituye toda la reserva del invitado por `cantidades` ({slug: n}, n de 0 a 2; {} = anularla) y devuelve el
-- estado nuevo, con `ahumado: true` si acaba de ganar la carta. Errores: 'sesion', 'cerrado', 'datos' (no es un
-- objeto), 'cantidad' (no es un entero de 0 a 2), 'producto' (no existe o ya no se vende).
create or replace function public.confirmar_reserva(clave text, cantidades jsonb) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	linea record;
	nueva boolean := false;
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
	else
		delete from public.invitado_acabados ia
		where ia.invitado_id = quien and ia.acabado = 'ahumado'
			and not exists (select 1 from public.invitados i where i.id = quien and i.rol = 'admin');
	end if;

	return privado.estado_estanco(quien) || jsonb_build_object('ahumado', nueva);
end;
$$;
