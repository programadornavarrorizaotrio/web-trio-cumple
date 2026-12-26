-- Permiso para cambiar la foto del cromo después del registro, invitado a invitado, desde su ficha en /admin.
--   · Las cartas ex (los cumpleañeros y el registro 67) pueden siempre, como hasta ahora.
--   · `guardar_foto` también lo comprueba: el resto solo la pone al registrarse (o si no tiene ninguna).
-- Contrato con el navegador: src/components/admin/datos.ts y src/components/cromos/Cromos.astro

alter table public.invitados add column puede_cambiar_foto boolean not null default false;

create function privado.puede_cambiar_foto(quien uuid) returns boolean
language sql stable
set search_path = ''
as $$
	select exists (
		select 1 from public.invitados i
		where i.id = quien
			and (i.puede_cambiar_foto or i.especial or exists (select 1 from public.registro_67 r where r.invitado_id = i.id))
	)
$$;
revoke all on function privado.puede_cambiar_foto(uuid) from public, anon, authenticated;

-- ¿Le sale el botón «Cambiar mi foto»? Errores: 'sesion'.
create function public.puede_cambiar_foto(clave text) returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
	return privado.puede_cambiar_foto(privado.invitado_de_clave(clave));
end;
$$;

-- Admin: dar o quitar el permiso. Errores: 'sesion', 'no-admin', 'datos', 'no-existe'.
create function public.admin_permitir_foto(clave text, invitado_id uuid, permitir boolean) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	admin uuid := privado.admin_de_clave(clave);
begin
	if permitir is null then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	update public.invitados i set puede_cambiar_foto = permitir where i.id = admin_permitir_foto.invitado_id;
	if not found then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
	perform privado.apuntar(admin, 'permitir-foto', jsonb_build_object('invitado', invitado_id, 'permitir', permitir));
end;
$$;

-- Igual que antes, más el permiso. Sin él solo vale durante la hora siguiente a registrarse (también al volver a
-- registrarse en un móvil nuevo) o si su cromo no tiene foto.
-- Errores: 'sesion', 'sin-permiso', 'foto' (la ruta no es suya, ya se usó, caducó o el archivo no llegó a subirse).
create or replace function public.guardar_foto(clave text, ruta text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	inv public.invitados;
begin
	if not privado.puede_cambiar_foto(quien) and not exists (
		select 1 from public.invitados i
		where i.id = quien and (i.foto_path is null or i.registrado_en > now() - interval '1 hour')
	) then
		raise exception 'sin-permiso' using errcode = 'P0001';
	end if;
	update public.fotos_subidas f set usada_en = now()
	where f.ruta = guardar_foto.ruta and f.invitado_id = quien and f.usada_en is null
		and exists (select 1 from storage.objects o where o.bucket_id = 'cromos' and o.name = guardar_foto.ruta);
	if not found then
		raise exception 'foto' using errcode = 'P0001';
	end if;
	update public.invitados i set foto_path = guardar_foto.ruta where i.id = quien returning * into inv;
	return privado.cromo(inv);
end;
$$;

-- La lista del admin pasa a llevar el permiso
create or replace function public.admin_invitados(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	return coalesce((
		select jsonb_agg(jsonb_build_object(
			'id', i.id, 'numero', i.numero, 'nombre', i.nombre, 'apodo', i.apodo, 'frase', i.frase,
			'foto', i.foto_path, 'puedeCambiarFoto', i.puede_cambiar_foto,
			'rol', i.rol, 'especial', i.especial, 'visible', i.visible,
			'registrado', i.registrado_en is not null,
			'asiste', c.asiste, 'acompanantes', c.acompanantes, 'alergias', c.alergias,
			'equipo', j.equipo, 'puntos', case when j.invitado_id is null then null else privado.puntos(i.id) end
		) order by i.numero)
		from public.invitados i
		left join public.confirmaciones c on c.invitado_id = i.id
		left join public.liga_jugadores j on j.invitado_id = i.id
	), '[]'::jsonb);
end;
$$;

revoke all on function
	public.puede_cambiar_foto(text),
	public.admin_permitir_foto(text, uuid, boolean)
from public, anon, authenticated;
grant execute on function
	public.puede_cambiar_foto(text),
	public.admin_permitir_foto(text, uuid, boolean)
to anon, authenticated;
