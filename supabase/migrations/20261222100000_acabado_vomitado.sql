-- La carta «Vomitada»: se gana al poner a enriquIA en modo six seven (tres six seven seguidos en el chat). Es un
-- easter egg (sin rango), así que en la colección no se ve hasta conseguirlo. Lo cuenta el navegador, como el del
-- nenúfar, y no da LP. A los admins se lo da el disparador de 20261219161525_acabados_admins.sql.
-- Contrato con el navegador: src/components/cromos/acabados.ts (vomitarRana) y src/components/enriquia/EnriquIA.astro

-- ───────────────────────── El acabado ─────────────────────────

insert into public.acabados (id, orden, rango) values ('vomitado', 8, null);

-- ───────────────────────── RPC ─────────────────────────

-- Ha puesto a enriquIA en modo six seven. Devuelve si es la primera vez. Error: 'sesion'.
create function public.vomitar_rana(clave text) returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
	return privado.dar_acabado(privado.invitado_de_clave(clave), 'vomitado');
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

-- Supabase da EXECUTE a anon en cada función nueva de `public`: se quita y se da explícitamente.
revoke all on function public.vomitar_rana(text) from public, anon, authenticated;
grant execute on function public.vomitar_rana(text) to anon, authenticated;
