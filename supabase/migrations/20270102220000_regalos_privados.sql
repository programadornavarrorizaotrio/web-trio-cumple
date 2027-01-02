-- Los mensajes de los regalos son privados: el panel de /admin ya no los recibe. Solo los ve quien los recibe (al abrirlos) y
-- quien los escribió. Siguen saliendo quién manda cada uno (también los anónimos), para quién y si se ha abierto.
-- Igual que en 20261228235000_regalos_reyes.sql, sin `mensaje`.
create or replace function public.admin_regalos(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	return coalesce((
		select jsonb_agg(jsonb_build_object(
			'id', r.id,
			'de', jsonb_build_object('id', d.id, 'nombre', d.nombre, 'apodo', d.apodo),
			'para', jsonb_build_object('id', p.id, 'nombre', p.nombre, 'apodo', p.apodo),
			'envoltorio', r.envoltorio, 'anonimo', r.anonimo, 'carbon', r.carbon,
			'creado', r.creado_en, 'abierto', r.abierto_en
		) order by r.creado_en desc, r.id)
		from public.regalos r
		join public.invitados d on d.id = r.de
		join public.invitados p on p.id = r.para
	), '[]'::jsonb);
end;
$$;

revoke all on function public.admin_regalos(text) from public, anon, authenticated;
grant execute on function public.admin_regalos(text) to anon, authenticated;
