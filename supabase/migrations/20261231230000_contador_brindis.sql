-- Brindis de Año Nuevo: cuántos lleva cada uno con Enrique, para verlo en /admin → Skins. El navegador manda el total que
-- lleva en su móvil como marca del contador «brindis» (public.contar): lo que vale es `mejor`, no `veces`.
create or replace function privado.contador_tope(cosa text) returns integer
language sql immutable
set search_path = ''
as $$
	select case
		when cosa in ('caida', 'scratch', 'baile', 'insulto', 'ingles', 'brindis') then 1000
		when cosa in ('marca-memory-cromos', 'marca-golpea-rana', 'marca-adivina-cromo', 'marca-conga-catan', 'marca-rana-voladora') then 50
	end
$$;
revoke all on function privado.contador_tope(text) from public, anon, authenticated;
