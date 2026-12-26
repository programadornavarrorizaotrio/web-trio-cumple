-- Tres cartas más, todas easter eggs (sin rango: en la colección no se ven hasta conseguirlas, y no dan LP). A los
-- admins se las da el disparador de 20261219161525_acabados_admins.sql.
--   · «Flash»: por subir una foto a Tuenti (/fotos). La base comprueba que hay alguna foto suya.
--   · «Ludópata»: por jugar al menos una vez a cada minijuego disponible de la liga. La base lo comprueba con
--     liga_movimientos (las partidas y las apuestas del casino).
--   · «Cotilla»: por preguntarle a enriquIA por los tres cumpleañeros. Lo cuenta el navegador, como la «Vomitada».
-- Contrato con el navegador: src/components/cromos/acabados.ts (premioFoto, premioLudopata, cotillear),
-- src/components/fotos/Fotos.astro, src/components/juegos/partida.ts y src/components/enriquia/EnriquIA.astro

-- ───────────────────────── Los acabados ─────────────────────────

insert into public.acabados (id, orden, rango) values
	('flash', 12, null),
	('ludopata', 13, null),
	('cotilla', 14, null);

-- ───────────────────────── Funciones internas ─────────────────────────

-- Si ha jugado al menos una vez a cada minijuego disponible
create function privado.jugado_a_todo(quien uuid) returns boolean
language sql stable
set search_path = ''
as $$
	select not exists (
		select 1 from public.minijuegos m
		where m.disponible
			and not exists (
				select 1 from public.liga_movimientos lm
				where lm.invitado_id = quien and lm.minijuego = m.id and lm.tipo in ('partida', 'casino')
			)
	);
$$;

-- ───────────────────────── Quien ya lo había hecho ─────────────────────────

insert into public.invitado_acabados (invitado_id, acabado)
select distinct f.invitado_id, 'flash' from public.fiesta_fotos f
on conflict do nothing;

insert into public.invitado_acabados (invitado_id, acabado)
select i.id, 'ludopata' from public.invitados i where privado.jugado_a_todo(i.id)
	and exists (select 1 from public.liga_movimientos lm where lm.invitado_id = i.id)
on conflict do nothing;

-- ───────────────────────── RPC ─────────────────────────

-- Ha subido una foto. Devuelve si es la primera vez que gana la carta (false si no tiene ninguna). Error: 'sesion'.
create function public.premio_foto(clave text) returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if not exists (select 1 from public.fiesta_fotos f where f.invitado_id = quien) then
		return false;
	end if;
	return privado.dar_acabado(quien, 'flash');
end;
$$;

-- Tras cada partida. Devuelve si es la primera vez que gana la carta (false si aún le falta algún juego).
-- Error: 'sesion'.
create function public.premio_ludopata(clave text) returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if not privado.jugado_a_todo(quien) then
		return false;
	end if;
	return privado.dar_acabado(quien, 'ludopata');
end;
$$;

-- Ha preguntado por los tres cumpleañeros. Devuelve si es la primera vez. Error: 'sesion'.
create function public.cotillear(clave text) returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
	return privado.dar_acabado(privado.invitado_de_clave(clave), 'cotilla');
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function privado.jugado_a_todo(uuid) from public, anon, authenticated;
-- Supabase da EXECUTE a anon en cada función nueva de `public`: se quita y se da explícitamente.
revoke all on function public.premio_foto(text), public.premio_ludopata(text), public.cotillear(text) from public, anon, authenticated;
grant execute on function public.premio_foto(text), public.premio_ludopata(text), public.cotillear(text) to anon, authenticated;
