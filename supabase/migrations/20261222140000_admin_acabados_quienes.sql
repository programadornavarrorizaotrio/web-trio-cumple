-- /admin → Liga → «Quién tiene cada carta»: además de cuántos, quiénes tienen cada acabado (sin contar a los admins,
-- que los tienen todos). Por cada persona: si ya ha abierto el sobre y si lo lleva puesto en el álbum.
-- Contrato con el navegador: src/components/admin/datos.ts (AcabadosAdmin) y src/components/admin/Admin.astro

-- La palabra secreta (null si no hay) y, por acabado, cuántos y quiénes. Errores: 'sesion', 'no-admin'.
create or replace function public.admin_acabados(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	return jsonb_build_object(
		'palabra', privado.ajuste('palabra_secreta') #>> '{}',
		'conseguidos', (select jsonb_agg(jsonb_build_object(
			'id', a.id,
			'cuantos', coalesce(q.cuantos, 0),
			'quienes', coalesce(q.quienes, '[]'::jsonb)
		) order by a.orden)
		from public.acabados a
		left join lateral (
			select count(*) as cuantos,
				jsonb_agg(jsonb_build_object(
					'nombre', i.nombre,
					'apodo', i.apodo,
					'visto', ia.visto_en is not null,
					'puesto', ia.puesto,
					'en', ia.conseguido_en
				) order by ia.conseguido_en) as quienes
			from public.invitado_acabados ia
			join public.invitados i on i.id = ia.invitado_id
			where ia.acabado = a.id and i.rol <> 'admin'
		) q on true)
	);
end;
$$;

-- `create or replace` conserva los permisos, pero se dejan explícitos como en el resto
revoke all on function public.admin_acabados(text) from public, anon, authenticated;
grant execute on function public.admin_acabados(text) to anon, authenticated;
