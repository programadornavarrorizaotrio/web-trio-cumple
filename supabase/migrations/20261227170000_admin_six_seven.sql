-- Admin: cuántos 67 lleva cada uno en Tuenti (estados, comentarios y pies de foto, también los borrados), para
-- seguir la pegatina «Six seven» (67 sesenta y siete veces). Cuenta con privado.veces_67, de
-- 20261227160000_pegatina_six_seven.sql. Solo lee.
-- Contrato con el navegador: src/components/admin/datos.ts (SixSevenAdmin) y Admin.astro

-- De más a menos, solo los que llevan alguno. `tiene`: ya tiene la pegatina (los admins la tienen siempre).
-- Errores: 'sesion', 'no-admin'.
create function public.admin_six_seven(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	return coalesce((
		select jsonb_agg(jsonb_build_object(
			'id', x.id, 'nombre', x.nombre, 'apodo', x.apodo, 'veces', x.veces, 'admin', x.rol = 'admin',
			'tiene', exists (select 1 from public.invitado_pegatinas p where p.invitado_id = x.id and p.pegatina = 'six-seven')
		) order by x.veces desc, x.nombre)
		from (
			select i.id, i.nombre, i.apodo, i.rol, privado.veces_67(i.id) as veces
			from public.invitados i
		) x
		where x.veces > 0
	), '[]'::jsonb);
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function public.admin_six_seven(text) from public, anon, authenticated;
grant execute on function public.admin_six_seven(text) to anon, authenticated;
