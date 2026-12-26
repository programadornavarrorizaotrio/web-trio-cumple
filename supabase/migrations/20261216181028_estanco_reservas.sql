-- Reservas del estanco (/estanco): cada invitado reserva hasta 2 unidades de cada producto, el estanquero hace
-- el pedido con el total y se paga en la fiesta.
-- Contrato con el navegador: src/components/estanco/datos.ts y src/components/admin/datos.ts
--
-- - Productos: los slugs de src/data/estanco.json, en `estanco_productos`. Nombre, precio y foto solo viven en el
--   JSON (la web); aquÃ­ basta con saber quÃ© se puede reservar. Si el estanquero quita o aÃ±ade alguno, nueva
--   migraciÃ³n con su `insert` o `update ... set activo = false` (y el cambio en el JSON).
-- - `confirmar_reserva` sustituye TODA la reserva del invitado por el carrito que manda (vacÃ­o = anularla).
-- - Cierre: ajuste `estanco_cierre` = "<iso>" (el mismo instante que `estanco.cierreReservas` de fiesta.json).
--   Sin ajuste, abierto. Para fijarlo, desde el panel:
--     insert into ajustes (clave, valor, descripcion) values ('estanco_cierre', '"2027-02-20T23:59:00+01:00"', 'Fin de las reservas del estanco')
--     on conflict (clave) do update set valor = excluded.valor, updated_at = now();
-- - El pedido: `admin_estanco` en /admin y la vista `privado.v_estanco_pedido` en el panel (exportable a CSV).

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ Tablas â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

create table public.estanco_productos (
	slug text primary key check (slug ~ '^[a-z0-9-]+$'),
	activo boolean not null default true
);

insert into public.estanco_productos (slug) values
	('marlboro-red'),
	('marlboro-gold'),
	('camel-blue'),
	('chesterfield'),
	('lucky-strike'),
	('lm'),
	('terea'),
	('golden-virginia'),
	('montecristo'),
	('smoking'),
	('ocb-filtros'),
	('clipper');

create table public.estanco_reservas (
	invitado_id uuid not null references public.invitados (id) on delete cascade,
	producto text not null references public.estanco_productos (slug) on update cascade,
	cantidad integer not null check (cantidad between 1 and 2),
	actualizada_en timestamptz not null default now(),
	primary key (invitado_id, producto)
);

create index estanco_reservas_producto_idx on public.estanco_reservas (producto);

alter table public.estanco_productos enable row level security;

alter table public.estanco_reservas enable row level security;

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ Funciones internas â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

-- MÃ¡ximo por producto y persona (el mismo que MAX_POR_PRODUCTO en la web)
create function privado.max_por_producto() returns integer language sql immutable set search_path = '' as $$ select 2 $$;

-- Lanza 'cerrado' si ya ha pasado la fecha de cierre
create function privado.exigir_estanco_abierto() returns void
language plpgsql stable
set search_path = ''
as $$
declare
	cierre text := privado.ajuste('estanco_cierre') #>> '{}';
begin
	if cierre is not null and now() > cierre::timestamptz then
		raise exception 'cerrado' using errcode = 'P0001';
	end if;
end;
$$;

-- Lo que pinta la pÃ¡gina: { mias: {slug: n}, totales: {slug: n} }. Totales entre todos los invitados visibles.
create function privado.estado_estanco(quien uuid) returns jsonb
language sql stable
set search_path = ''
as $$
	select jsonb_build_object(
		'mias', coalesce((
			select jsonb_object_agg(r.producto, r.cantidad)
			from public.estanco_reservas r
			where r.invitado_id = quien
		), '{}'::jsonb),
		'totales', coalesce((
			select jsonb_object_agg(t.producto, t.total)
			from (
				select r.producto, sum(r.cantidad)::integer as total
				from public.estanco_reservas r
				join public.invitados i on i.id = r.invitado_id
				where i.visible
				group by r.producto
			) t
		), '{}'::jsonb)
	)
$$;

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ RPC â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

-- Mi reserva y los totales de todos. Errores: 'sesion'.
create function public.estado_estanco(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	return privado.estado_estanco(privado.invitado_de_clave(clave));
end;
$$;

-- Sustituye toda la reserva del invitado por `cantidades` ({slug: n}, n de 0 a 2; {} = anularla) y devuelve el
-- estado nuevo. Errores: 'sesion', 'cerrado', 'datos' (no es un objeto), 'cantidad' (no es un entero de 0 a 2),
-- 'producto' (no existe o ya no se vende).
create function public.confirmar_reserva(clave text, cantidades jsonb) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	linea record;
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

	return privado.estado_estanco(quien);
end;
$$;

-- El pedido para el estanquero: total por producto y quiÃ©n ha reservado quÃ© (solo invitados visibles).
-- { productos: [{slug, total}], reservas: [{numero, nombre, apodo, lineas: {slug: n}, actualizada}] }.
-- Errores: 'sesion', 'no-admin'.
create function public.admin_estanco(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	return jsonb_build_object(
		'productos', coalesce((
			select jsonb_agg(jsonb_build_object('slug', t.producto, 'total', t.total) order by t.total desc, t.producto)
			from (
				select r.producto, sum(r.cantidad)::integer as total
				from public.estanco_reservas r
				join public.invitados i on i.id = r.invitado_id
				where i.visible
				group by r.producto
			) t
		), '[]'::jsonb),
		'reservas', coalesce((
			select jsonb_agg(x.fila order by x.numero)
			from (
				select i.numero, jsonb_build_object(
					'numero', i.numero,
					'nombre', i.nombre,
					'apodo', i.apodo,
					'lineas', jsonb_object_agg(r.producto, r.cantidad),
					'actualizada', max(r.actualizada_en)
				) as fila
				from public.estanco_reservas r
				join public.invitados i on i.id = r.invitado_id
				where i.visible
				group by i.id
			) x
		), '[]'::jsonb)
	);
end;
$$;

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ Vista del panel â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

-- Una fila por invitado y producto, para exportar a CSV desde el SQL editor
create view privado.v_estanco_pedido as
select i.numero, i.nombre, r.producto, r.cantidad, r.actualizada_en
from public.estanco_reservas r
join public.invitados i on i.id = r.invitado_id
where i.visible
order by r.producto, i.numero;

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ Permisos â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

-- Supabase da EXECUTE a anon en cada funciÃ³n nueva de `public`: se quita y se da explÃ­citamente.
revoke all on all tables in schema public from anon, authenticated;

revoke all on privado.v_estanco_pedido from public, anon, authenticated;

revoke all on function
	privado.max_por_producto(),
	privado.exigir_estanco_abierto(),
	privado.estado_estanco(uuid)
from public, anon, authenticated;

revoke all on function
	public.estado_estanco(text),
	public.confirmar_reserva(text, jsonb),
	public.admin_estanco(text)
from public, anon, authenticated;

grant execute on function
	public.estado_estanco(text),
	public.confirmar_reserva(text, jsonb),
	public.admin_estanco(text)
to anon, authenticated;
