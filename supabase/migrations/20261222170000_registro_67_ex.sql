-- Más premio para el registro número 67 (20261222110000_registro_67.sql):
--   · Su cromo pasa a ser «ex», como el de los cumpleañeros: el cromo que ve el navegador lleva `especial` a true, y
--     con eso la carta sale con la marca ex, sus estadísticas y su recuadro de regla, y puede cambiar la foto desde
--     Participantes. La columna `invitados.especial` no se toca: para todo lo demás (confirmados, cartel, fichas del
--     trío…) sigue siendo un invitado normal.
--   · Aviso para todos: `el_67` dice quién es, para que a cada invitado le salga una vez «¡Ya tenemos al registro
--     número 67!» con su nombre y su foto.
-- Contrato con el navegador: src/components/cromos/Aviso67.astro y src/components/cromos/Cromos.astro (cambiar foto)

create or replace function privado.cromo(i public.invitados) returns jsonb
language sql stable
set search_path = ''
as $$
	select jsonb_build_object(
		'id', i.id,
		'numero', i.numero,
		'nombre', i.nombre,
		'apodo', coalesce(i.apodo, i.nombre),
		'frase', i.frase,
		'foto', i.foto_path,
		'especial', i.especial or exists (select 1 from public.registro_67 r where r.invitado_id = i.id),
		'acabado', (select ia.acabado from public.invitado_acabados ia where ia.invitado_id = i.id and ia.puesto),
		'carta', i.carta
	)
$$;

-- Quién es el 67 (null si todavía no ha llegado). Errores: 'sesion'.
create function public.el_67(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.invitado_de_clave(clave);
	return (
		select jsonb_build_object('id', i.id, 'nombre', i.nombre, 'apodo', i.apodo, 'foto', i.foto_path)
		from public.registro_67 r
		join public.invitados i on i.id = r.invitado_id
		where i.visible
	);
end;
$$;

revoke all on function public.el_67(text) from public, anon, authenticated;
grant execute on function public.el_67(text) to anon, authenticated;
