-- El cartel de /canciones muestra el apodo de cada confirmado en vez de su nombre (si no tiene apodo, el nombre).
-- Ordenado por lo que se ve en el cartel. Contrato con el navegador: src/components/spotify/datos.ts

create or replace function public.listar_confirmados(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.invitado_de_clave(clave);
	return coalesce((
		select jsonb_agg(m.mote order by m.mote)
		from (
			select coalesce(nullif(trim(i.apodo), ''), i.nombre) as mote
			from public.invitados i
			join public.confirmaciones c on c.invitado_id = i.id
			where i.visible and not i.especial and c.asiste
		) m
	), '[]'::jsonb);
end;
$$;

-- `create or replace` conserva los permisos, pero se dejan explícitos como en la migración original.
revoke all on function public.listar_confirmados(text) from public, anon, authenticated;
grant execute on function public.listar_confirmados(text) to anon, authenticated;
