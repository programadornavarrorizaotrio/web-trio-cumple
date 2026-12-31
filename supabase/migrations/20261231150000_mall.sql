-- El mall (/mall): el estanco pasa a ser una de sus tres tiendas, con una librería feminista y una farmacia. Comparten
-- carrito, reserva y ticket, así que siguen en las mismas tablas (`estanco_productos` y `estanco_reservas`).
--
-- 1. `estanco_productos.tienda`: de qué tienda es cada producto. Los de antes son del estanco.
-- 2. Productos nuevos: vapers en el estanco, libros y condones, con el mismo precio que en src/data/estanco.json,
--    libreria.json y farmacia.json (si cambia allí, hay que cambiarlo aquí). Las sustancias de la farmacia son de broma y
--    no se reservan: no están aquí.
-- 3. `confirmar_reserva`: igual, pero la carta «Ahumada» solo la da lo del estanco (y se pierde al quitarlo). La pegatina
--    «Cuenta exacta» cuenta lo de las tres.
-- 4. `privado.v_estanco_pedido`: con la tienda y el precio, para hacer cada pedido por su lado.
-- Contrato con el navegador: src/components/mall/catalogo.ts y src/components/estanco/datos.ts

alter table public.estanco_productos add column if not exists tienda text not null default 'estanco'
	check (tienda in ('estanco', 'libreria', 'farmacia'));

insert into public.estanco_productos (slug, tienda, precio) values
	('lost-mary-uva', 'estanco', 10.75),
	('lost-mary-manzana', 'estanco', 10.75),
	('lost-mary-cereza', 'estanco', 12.50),
	('vuse-go-arandano', 'estanco', 11.50),
	('vuse-go-sandia', 'estanco', 11.50),
	('veev-now-sandia', 'estanco', 11.50),
	('todos-feministas', 'libreria', 9.90),
	('feminismo-principiantes', 'libreria', 12.95),
	('feminismo-todo-el-mundo', 'libreria', 14.00),
	('una-habitacion-propia', 'libreria', 10.95),
	('el-segundo-sexo', 'libreria', 29.95),
	('mujeres-raza-y-clase', 'libreria', 23.00),
	('teoria-king-kong', 'libreria', 17.90),
	('hombres-explican-cosas', 'libreria', 16.00),
	('la-mujer-invisible', 'libreria', 22.50),
	('caliban-y-la-bruja', 'libreria', 25.00),
	('cuento-de-la-criada', 'libreria', 12.95),
	('control-nature-3', 'farmacia', 3.91),
	('control-nature-12', 'farmacia', 5.47),
	('control-nature-xl', 'farmacia', 5.76),
	('control-finissimo', 'farmacia', 12.81),
	('durex-natural', 'farmacia', 11.38),
	('durex-sensitivo', 'farmacia', 11.59),
	('durex-invisible', 'farmacia', 12.01),
	('durex-saboreame', 'farmacia', 12.51),
	('lubricante-nature', 'farmacia', 7.87)
on conflict (slug) do update set activo = true, tienda = excluded.tienda, precio = excluded.precio;

-- Sustituye toda la reserva del invitado por `cantidades` ({slug: n}, n de 0 a 2; {} = anularla) y devuelve el estado
-- nuevo, con `ahumado` y `cuenta_exacta` si acaba de ganarlos. Errores: 'sesion', 'cerrado', 'datos', 'cantidad' y 'producto'.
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

	-- 67,00 € justos entre las tres tiendas
	if (select sum(r.cantidad * p.precio) from public.estanco_reservas r join public.estanco_productos p on p.slug = r.producto
		where r.invitado_id = quien) = privado.cuenta_exacta() then
		exacta := privado.dar_pegatina(quien, 'cuenta-exacta');
	end if;

	-- La Ahumada, solo con algo del estanco
	if exists (select 1 from public.estanco_reservas r join public.estanco_productos p on p.slug = r.producto
		where r.invitado_id = quien and p.tienda = 'estanco') then
		nueva := privado.dar_acabado(quien, 'ahumado');
	else
		delete from public.invitado_acabados ia
		where ia.invitado_id = quien and ia.acabado = 'ahumado'
			and not exists (select 1 from public.invitados i where i.id = quien and i.rol = 'admin');
	end if;

	return privado.estado_estanco(quien) || jsonb_build_object('ahumado', nueva, 'cuenta_exacta', exacta);
end;
$$;

-- Una fila por invitado y producto, para exportar a CSV desde el SQL editor
create or replace view privado.v_estanco_pedido as
select i.numero, i.nombre, r.producto, r.cantidad, r.actualizada_en, p.tienda, p.precio
from public.estanco_reservas r
join public.invitados i on i.id = r.invitado_id
join public.estanco_productos p on p.slug = r.producto
where i.visible
order by p.tienda, r.producto, i.numero;
revoke all on privado.v_estanco_pedido from public, anon, authenticated;
