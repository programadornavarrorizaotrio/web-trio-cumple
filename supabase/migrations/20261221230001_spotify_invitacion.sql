-- El enlace de «Invitar colaboradores» de la lista de Spotify (botón «Añadir en Spotify» de /canciones). Spotify
-- lo caduca a la semana, así que se cambia en /admin → Propuestas en vez de en src/data/fiesta.json.
-- Se guarda en `ajustes` ('spotify_invitacion'); sin él, la web usa el de fiesta.json.
-- Contrato con el navegador: src/components/spotify/datos.ts y src/components/admin/datos.ts

-- El de ahora, para que la web no se quede sin él al desplegar
insert into public.ajustes (clave, valor, descripcion)
values (
	'spotify_invitacion',
	to_jsonb('https://open.spotify.com/playlist/2buvjzzQuqKu8ypq64ai3M?si=mR1pt3pcScKA-XeOL_y-Fw&utm_source=copy-link&pt=f8110d9ef86ad28e502b02f0282269c6&pi=6k8y0Ws6T3Wfk&sci=spotify%3Acard-config%3A72YR3RcVs6NtuazyH8MShP'::text),
	'Enlace de «Invitar colaboradores» de la lista de Spotify (caduca a la semana)'
)
on conflict on constraint ajustes_pkey do nothing;

-- ───────────────────────── RPC de los invitados ─────────────────────────

-- El enlace guardado, o null si no hay (entonces vale el de la web). Error: 'sesion'.
create function public.spotify_invitacion(clave text) returns text
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.invitado_de_clave(clave);
	return privado.ajuste('spotify_invitacion') #>> '{}';
end;
$$;

-- ───────────────────────── RPC de admin ─────────────────────────

-- Guarda el enlace (vacío: lo quita y vuelve el de la web). Tiene que ser de open.spotify.com o spotify.link.
-- Errores: 'sesion', 'no-admin', 'datos'.
create function public.admin_guardar_spotify_invitacion(clave text, enlace text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	admin uuid := privado.admin_de_clave(clave);
	limpio text := trim(coalesce(admin_guardar_spotify_invitacion.enlace, ''));
begin
	if limpio <> '' and (
		length(limpio) > 500
		or limpio !~ '^https://(open\.spotify\.com|spotify\.link)/\S+$'
	) then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	delete from public.ajustes a where a.clave = 'spotify_invitacion';
	if limpio <> '' then
		insert into public.ajustes (clave, valor, descripcion)
		values ('spotify_invitacion', to_jsonb(limpio), 'Enlace de «Invitar colaboradores» de la lista de Spotify (caduca a la semana)');
	end if;
	perform privado.apuntar(admin, 'spotify-invitacion', jsonb_build_object('enlace', limpio));
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function
	public.spotify_invitacion(text),
	public.admin_guardar_spotify_invitacion(text, text)
from public;
grant execute on function
	public.spotify_invitacion(text),
	public.admin_guardar_spotify_invitacion(text, text)
to anon, authenticated;
