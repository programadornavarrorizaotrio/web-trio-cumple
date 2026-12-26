-- Recuerdos: los datos de cada edición pasan de «cifra + qué es» ({"valor": "43", "texto": "invitados"}) a texto
-- libre: hasta 4 frases de hasta 80 letras (["Se rompió la mesa de ping-pong", …]).
-- La RPC sigue aceptando el formato de antes ({valor, texto} se junta en una frase) para que la web vieja no
-- falle mientras se despliega la nueva.
-- Contrato con el navegador: src/components/fotos/recuerdos.ts y src/components/admin/datos.ts

-- ───────────────────────── Datos que ya había ─────────────────────────

update public.recuerdos_ediciones r
set datos = coalesce((
	select jsonb_agg(
		case jsonb_typeof(x.e)
			when 'string' then x.e
			else to_jsonb(trim(concat_ws(' ', nullif(trim(x.e ->> 'valor'), ''), nullif(trim(x.e ->> 'texto'), ''))))
		end
		order by x.n
	)
	from jsonb_array_elements(r.datos) with ordinality as x(e, n)
), '[]'::jsonb)
where exists (select 1 from jsonb_array_elements(r.datos) as x(e) where jsonb_typeof(x.e) <> 'string');

-- ───────────────────────── RPC de admin ─────────────────────────

-- Guarda los textos de una edición (todos a la vez). `datos`: hasta 4 frases; las vacías se descartan.
-- Devuelve la edición guardada. Errores: 'sesion', 'no-admin', 'datos'.
create or replace function public.admin_guardar_recuerdo(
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
	-- Frases recortadas y en el orden en que llegan; un {valor, texto} de la web de antes se junta en una
	select coalesce(jsonb_agg(to_jsonb(d.frase) order by d.n), '[]'::jsonb)
	into lista
	from (
		select x.n, trim(case jsonb_typeof(x.e)
			when 'string' then x.e #>> '{}'
			when 'object' then concat_ws(' ', nullif(trim(x.e ->> 'valor'), ''), nullif(trim(x.e ->> 'texto'), ''))
			else ''
		end) as frase
		from jsonb_array_elements(admin_guardar_recuerdo.datos) with ordinality as x(e, n)
	) d
	where d.frase <> '';

	if coalesce(admin_guardar_recuerdo.edicion, 0) not between 1 and 50
		or length(fecha_limpia) > 40
		or length(lugar_limpio) > 60
		or length(lema_limpio) > 80
		or jsonb_array_length(lista) > 4
		or exists (select 1 from jsonb_array_elements_text(lista) as x(f) where length(x.f) > 80) then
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

-- create or replace conserva los permisos, pero por si acaso
revoke all on function public.admin_guardar_recuerdo(text, integer, text, text, text, jsonb) from public;
grant execute on function public.admin_guardar_recuerdo(text, integer, text, text, text, jsonb) to anon, authenticated;

comment on column public.recuerdos_ediciones.datos is 'Hasta 4 frases libres: ["Se rompió la mesa de ping-pong", …]';
