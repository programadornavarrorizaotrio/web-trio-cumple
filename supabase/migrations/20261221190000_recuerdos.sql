-- Recuerdos de las ediciones anteriores (/fotos): las fotos van en el repo (src/assets/recuerdos/<edición>/) y
-- los textos de cada edición (fecha, lugar, lema y datos curiosos) se editan en /admin.
-- Mientras una edición no se guarde, la web enseña la de src/data/recuerdos.json.
-- Contrato con el navegador: src/components/fotos/recuerdos.ts y src/components/admin/datos.ts

-- ───────────────────────── Tabla ─────────────────────────

create table public.recuerdos_ediciones (
	edicion smallint primary key check (edicion between 1 and 50),
	-- Vacío: no se enseña
	fecha text not null default '' check (length(fecha) <= 40),
	lugar text not null default '' check (length(lugar) <= 60),
	lema text not null default '' check (length(lema) <= 80),
	-- Datos curiosos: [{"valor": "43", "texto": "invitados"}, …], hasta 4
	datos jsonb not null default '[]'::jsonb check (jsonb_typeof(datos) = 'array' and jsonb_array_length(datos) <= 4),
	autor_id uuid references public.invitados (id) on delete set null,
	actualizada_en timestamptz not null default now()
);

alter table public.recuerdos_ediciones enable row level security;

-- ───────────────────────── Funciones internas ─────────────────────────

create function privado.recuerdo(r public.recuerdos_ediciones) returns jsonb
language sql stable
set search_path = ''
as $$
	select jsonb_build_object('edicion', r.edicion, 'fecha', r.fecha, 'lugar', r.lugar, 'lema', r.lema, 'datos', r.datos)
$$;

-- ───────────────────────── RPC de los invitados ─────────────────────────

-- Las ediciones que se han editado en /admin (de las demás vale la de la web). Error: 'sesion'.
create function public.recuerdos(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.invitado_de_clave(clave);
	return coalesce((select jsonb_agg(privado.recuerdo(r) order by r.edicion) from public.recuerdos_ediciones r), '[]'::jsonb);
end;
$$;

-- ───────────────────────── RPC de admin ─────────────────────────

-- Guarda los textos de una edición (todos a la vez). Los datos curiosos vacíos se descartan.
-- Devuelve la edición guardada. Errores: 'sesion', 'no-admin', 'datos'.
create function public.admin_guardar_recuerdo(
	clave text, edicion integer, fecha text, lugar text, lema text, datos jsonb default '[]'::jsonb
) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	admin uuid := privado.admin_de_clave(clave);
	fecha_limpia text := trim(coalesce(admin_guardar_recuerdo.fecha, ''));
	lugar_limpio text := trim(coalesce(admin_guardar_recuerdo.lugar, ''));
	lema_limpio text := trim(coalesce(admin_guardar_recuerdo.lema, ''));
	lista jsonb;
	guardada public.recuerdos_ediciones;
begin
	if coalesce(jsonb_typeof(admin_guardar_recuerdo.datos), '') <> 'array' then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	-- Solo {valor, texto} con texto en los dos, recortados y en el orden en que llegan
	select coalesce(jsonb_agg(jsonb_build_object('valor', d.valor, 'texto', d.texto) order by d.n), '[]'::jsonb)
	into lista
	from (
		select trim(coalesce(x.e ->> 'valor', '')) as valor, trim(coalesce(x.e ->> 'texto', '')) as texto, x.n
		from jsonb_array_elements(admin_guardar_recuerdo.datos) with ordinality as x(e, n)
	) d
	where d.valor <> '' or d.texto <> '';

	if coalesce(admin_guardar_recuerdo.edicion, 0) not between 1 and 50
		or length(fecha_limpia) > 40
		or length(lugar_limpio) > 60
		or length(lema_limpio) > 80
		or jsonb_array_length(lista) > 4
		or exists (
			select 1 from jsonb_array_elements(lista) as x(e)
			where x.e ->> 'valor' = '' or x.e ->> 'texto' = ''
				or length(x.e ->> 'valor') > 12 or length(x.e ->> 'texto') > 40
		) then
		raise exception 'datos' using errcode = 'P0001';
	end if;

	insert into public.recuerdos_ediciones as r (edicion, fecha, lugar, lema, datos, autor_id)
	values (admin_guardar_recuerdo.edicion, fecha_limpia, lugar_limpio, lema_limpio, lista, admin)
	on conflict on constraint recuerdos_ediciones_pkey do update set
		fecha = excluded.fecha,
		lugar = excluded.lugar,
		lema = excluded.lema,
		datos = excluded.datos,
		autor_id = excluded.autor_id,
		actualizada_en = now()
	returning r.* into guardada;

	perform privado.apuntar(admin, 'recuerdo-guardar', privado.recuerdo(guardada));
	return privado.recuerdo(guardada);
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on all tables in schema public from anon, authenticated;
revoke all on function privado.recuerdo(public.recuerdos_ediciones) from public, anon, authenticated;
revoke all on function
	public.recuerdos(text),
	public.admin_guardar_recuerdo(text, integer, text, text, text, jsonb)
from public;
grant execute on function
	public.recuerdos(text),
	public.admin_guardar_recuerdo(text, integer, text, text, text, jsonb)
to anon, authenticated;
