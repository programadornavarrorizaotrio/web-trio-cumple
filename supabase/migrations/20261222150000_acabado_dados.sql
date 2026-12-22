-- La carta «Dados»: se gana al proponer un juego para la fiesta (como la «Vinilo» con las canciones). Al proponerlo,
-- el navegador llama a `premio_juego`, que solo da la carta si de verdad hay algún juego suyo. Es un easter egg (sin
-- rango), así que en la colección no se ve hasta conseguirlo, y no da LP. A los admins se lo da el disparador de
-- 20261219161525_acabados_admins.sql.
-- Contrato con el navegador: src/components/cromos/acabados.ts (premioJuego) y src/components/juegos/Juegos.astro

-- ───────────────────────── El acabado ─────────────────────────

insert into public.acabados (id, orden, rango) values ('dados', 11, null);

-- Quien ya había propuesto algún juego
insert into public.invitado_acabados (invitado_id, acabado)
select distinct j.invitado_id, 'dados' from public.juegos_propuestas j
on conflict do nothing;

-- ───────────────────────── RPC ─────────────────────────

-- Ha propuesto un juego. Devuelve si es la primera vez que gana la carta (false si no tiene ningún juego).
-- Error: 'sesion'.
create function public.premio_juego(clave text) returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if not exists (select 1 from public.juegos_propuestas j where j.invitado_id = quien) then
		return false;
	end if;
	return privado.dar_acabado(quien, 'dados');
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

-- Supabase da EXECUTE a anon en cada función nueva de `public`: se quita y se da explícitamente.
revoke all on function public.premio_juego(text) from public, anon, authenticated;
grant execute on function public.premio_juego(text) to anon, authenticated;
