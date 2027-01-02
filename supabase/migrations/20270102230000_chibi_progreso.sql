-- Admin → Premio chibi: cómo va cada invitado, no solo los que ya tienen plaza. Cuenta lo mismo que el premio
-- (privado.chibi_piezas, en 20270102130000_premio_chibi.sql).
-- Contrato con el navegador: src/components/admin/datos.ts

-- {meta, gente: [{id, nombre, apodo, llevo, plaza (null si no tiene)}]}, de más a menos. Solo los registrados y sin los
-- organizadores, que no compiten. Errores: 'sesion', 'no-admin'.
create function public.admin_chibis_progreso(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	return jsonb_build_object('meta', privado.chibi_meta(), 'gente', coalesce((
		select jsonb_agg(jsonb_build_object(
			'id', i.id, 'nombre', i.nombre, 'apodo', i.apodo, 'llevo', coalesce(t.llevo, 0), 'plaza', g.plaza
		) order by coalesce(t.llevo, 0) desc, g.plaza, i.nombre)
		from public.invitados i
		left join (select c.invitado_id, count(*) as llevo from privado.chibi_piezas() c group by c.invitado_id) t on t.invitado_id = i.id
		left join public.chibi_ganadores g on g.invitado_id = i.id
		where i.visible and i.rol <> 'admin' and i.registrado_en is not null
	), '[]'::jsonb));
end;
$$;

revoke all on function public.admin_chibis_progreso(text) from public, anon, authenticated;
grant execute on function public.admin_chibis_progreso(text) to anon, authenticated;
