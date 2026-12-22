-- La carta «Vinilo»: se gana al meter una o más canciones en la lista de la fiesta. La web no ve lo que se añade
-- directamente en Spotify, así que vale con decirlo: en /canciones, tras abrir «Añadir en Spotify», sale el botón
-- «Ya he metido una», y también se gana al proponer una canción con el formulario. Las dos cosas llaman a la misma
-- RPC. Es un easter egg (sin rango), así que en la colección no se ve hasta conseguirlo, y no da LP. A los admins
-- se lo da el disparador de 20261219161525_acabados_admins.sql.
-- Contrato con el navegador: src/components/cromos/acabados.ts (meterEnLista) y src/components/spotify/Canciones.astro

-- ───────────────────────── El acabado ─────────────────────────

insert into public.acabados (id, orden, rango) values ('vinilo', 10, null);

-- Quien ya había propuesto alguna canción
insert into public.invitado_acabados (invitado_id, acabado)
select distinct c.invitado_id, 'vinilo' from public.canciones_propuestas c
on conflict do nothing;

-- ───────────────────────── RPC ─────────────────────────

-- Ha metido una canción en la lista (en Spotify o con el formulario). Devuelve si es la primera vez. Error: 'sesion'.
create function public.meter_en_lista(clave text) returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
	return privado.dar_acabado(privado.invitado_de_clave(clave), 'vinilo');
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

-- Supabase da EXECUTE a anon en cada función nueva de `public`: se quita y se da explícitamente.
revoke all on function public.meter_en_lista(text) from public, anon, authenticated;
grant execute on function public.meter_en_lista(text) to anon, authenticated;
