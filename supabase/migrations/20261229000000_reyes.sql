-- Día de Reyes (24 horas desde el 6 de enero de 2027 a las 8 de la mañana, cuando se abren los regalos de
-- …_regalos_reyes.sql): Enrique esconde los regalos de cada uno por la web (eso, en el navegador) y quien los abre
-- todos ese día se lleva la carta «Reyes» de los Reyes del trío (cuentan el carbón y el de Enrique). Sin regalos, sin
-- carta. Al llegar, el resumen de la noche: cuántos regalos y
-- carbones se han repartido en total (sin nombres: nada de spoilers). En hora de Madrid (la del servidor: cambiar
-- la del móvil no sirve). Contrato con el navegador: src/components/cromos/reyes.ts.

-- La carta: easter egg (sin rango). A los admins se la dan los disparadores de siempre.
insert into public.acabados (id, orden, rango) values ('reyes', 21, null);

-- Es el día de Reyes (del 6 a las 8:00 al 7 a las 8:00)
create function privado.es_reyes() returns boolean
language sql stable
set search_path = ''
as $$
	select now() >= timestamptz '2027-01-06 08:00 Europe/Madrid' and now() < timestamptz '2027-01-07 08:00 Europe/Madrid'
$$;

-- La carta «Reyes», ya vista (el navegador la enseña al momento), si le han dejado algo (regalo o carbón, también el de
-- Enrique) y ya lo ha abierto todo. Fuera del día de Reyes no da nada. Devuelve {carta (la tiene), nueva (se la acaban de dar)}. Error: 'sesion'.
create function public.premio_reyes(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	nueva boolean := false;
begin
	if privado.es_reyes()
		and (exists (select 1 from public.regalos r where r.para = quien)
			or exists (select 1 from public.carbon_enrique ce where ce.invitado_id = quien))
		and not exists (select 1 from public.regalos r where r.para = quien and r.abierto_en is null)
		and not exists (select 1 from public.carbon_enrique ce where ce.invitado_id = quien and ce.abierto_en is null) then
		nueva := privado.dar_acabado(quien, 'reyes');
		update public.invitado_acabados ia set visto_en = now() where ia.invitado_id = quien and ia.acabado = 'reyes' and ia.visto_en is null;
	end if;
	return jsonb_build_object(
		'carta', exists (select 1 from public.invitado_acabados ia where ia.invitado_id = quien and ia.acabado = 'reyes'),
		'nueva', nueva
	);
end;
$$;

-- El resumen de la noche (desde que se abren los regalos): cuántos regalos y carbones se han repartido en total
-- (los carbones de Enrique, también). Sin nombres. Devuelve {regalos, carbones}. Errores: 'sesion', 'fecha'.
create function public.resumen_reyes(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.invitado_de_clave(clave);
	if privado.regalos_fase() <> 'abrir' then
		raise exception 'fecha' using errcode = 'P0001';
	end if;
	return jsonb_build_object(
		'regalos', (select count(*) from public.regalos r where not r.carbon),
		'carbones', (select count(*) from public.regalos r where r.carbon) + (select count(*) from public.carbon_enrique)
	);
end;
$$;

-- Supabase da EXECUTE a anon en cada función nueva: se quita y se da explícitamente.
revoke all on function privado.es_reyes() from public, anon, authenticated;
revoke all on function public.premio_reyes(text), public.resumen_reyes(text) from public, anon, authenticated;
grant execute on function public.premio_reyes(text), public.resumen_reyes(text) to anon, authenticated;
