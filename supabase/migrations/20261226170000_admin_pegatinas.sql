-- /admin → Liga: «Quién tiene cada pegatina», como «Quién tiene cada carta», y en las dos se puede elegir una persona
-- para ver todo lo que tiene. Para eso cada dueño lleva ahora su id (dos invitados pueden llamarse igual).
-- Contrato con el navegador: src/components/admin/datos.ts (AcabadosAdmin, PegatinasAdmin) y src/components/admin/Admin.astro

-- Igual que en 20261222140000_admin_acabados_quienes.sql, con el id de cada persona. Errores: 'sesion', 'no-admin'.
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
					'invitado', i.id,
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

-- Por pegatina, en el orden de la colección: cuántos y quiénes la tienen (sin contar a los admins, que las tienen
-- todas). Por cada persona: si ya se le ha enseñado y en qué sitio de la carta la lleva pegada (null: guardada).
-- La medalla del campeón no sale: no se guarda, va con el Ranking. Errores: 'sesion', 'no-admin'.
create function public.admin_pegatinas(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	return coalesce((select jsonb_agg(jsonb_build_object(
			'id', p.id,
			'cuantos', coalesce(q.cuantos, 0),
			'quienes', coalesce(q.quienes, '[]'::jsonb)
		) order by p.orden)
		from public.pegatinas p
		left join lateral (
			select count(*) as cuantos,
				jsonb_agg(jsonb_build_object(
					'invitado', i.id,
					'nombre', i.nombre,
					'apodo', i.apodo,
					'visto', ip.vista_en is not null,
					'hueco', ip.hueco,
					'en', ip.conseguida_en
				) order by ip.conseguida_en) as quienes
			from public.invitado_pegatinas ip
			join public.invitados i on i.id = ip.invitado_id
			where ip.pegatina = p.id and i.rol <> 'admin'
		) q on true
	), '[]'::jsonb);
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function public.admin_acabados(text), public.admin_pegatinas(text) from public, anon, authenticated;
grant execute on function public.admin_acabados(text), public.admin_pegatinas(text) to anon, authenticated;
