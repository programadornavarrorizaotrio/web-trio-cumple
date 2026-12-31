-- Regalos de Reyes: 2 por persona y día, en vez de 3 en total. El día cambia a medianoche, hora de Madrid (la mañana
-- del 6, hasta las 8:00, cuenta como un día más). Quitar uno de hoy deja hueco para otro; quitar uno de otro día, no.
-- Lo demás, igual que en 20261228235000_regalos_reyes.sql: uno por persona, y los cumpleañeros, sin límite.
-- Contrato con el navegador: src/components/cromos/regalos.ts (MAXIMO).

-- Los que ha dejado hoy
create function privado.regalos_de_hoy(quien uuid) returns integer
language sql stable
set search_path = ''
as $$
	select count(*)::integer from public.regalos r
	where r.de = quien and (r.creado_en at time zone 'Europe/Madrid')::date = privado.hoy()
$$;
revoke all on function privado.regalos_de_hoy(uuid) from public, anon, authenticated;

-- Igual, pero `quedan` son los que le quedan hoy
create or replace function public.mis_regalos(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	fase text := privado.regalos_fase();
	cumple boolean := privado.es_admin(quien);
begin
	return jsonb_build_object(
		'fase', fase,
		'sin_limite', cumple,
		'quedan', case when not cumple then greatest(0, 2 - privado.regalos_de_hoy(quien)) end,
		'enviados', coalesce((
			select jsonb_agg(jsonb_build_object(
				'id', r.id, 'para', jsonb_build_object('id', i.id, 'nombre', i.nombre, 'apodo', i.apodo),
				'envoltorio', r.envoltorio, 'mensaje', r.mensaje, 'anonimo', r.anonimo, 'carbon', r.carbon, 'creado', r.creado_en
			) order by r.creado_en, r.id)
			from public.regalos r join public.invitados i on i.id = r.para
			where r.de = quien
		), '[]'::jsonb),
		'cuantos_recibidos', (select count(*) from public.regalos r where r.para = quien)
			+ (select count(*) from public.carbon_enrique ce where ce.invitado_id = quien),
		'recibidos', case when fase = 'abrir' then coalesce((
			select jsonb_agg(jsonb_build_object(
				'id', r.id, 'envoltorio', r.envoltorio, 'mensaje', r.mensaje, 'carbon', r.carbon,
				'de', case when r.anonimo then null else jsonb_build_object('nombre', i.nombre, 'apodo', i.apodo) end,
				'abierto', r.abierto_en is not null
			) order by r.creado_en)
			from public.regalos r join public.invitados i on i.id = r.de
			where r.para = quien
		), '[]'::jsonb) || coalesce((
			select jsonb_agg(privado.recibido_enrique(ce.invitado_id)) from public.carbon_enrique ce where ce.invitado_id = quien
		), '[]'::jsonb) end
	);
end;
$$;

-- Igual, pero 'limite' es haber dejado ya 2 hoy
create or replace function public.regalar(clave text, para uuid[], envoltorio integer, mensaje text, anonimo boolean, carbon boolean) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	cumple boolean := privado.es_admin(quien);
	destinos uuid[] := (select array_agg(distinct d) from unnest(regalar.para) d where d is not null);
	cuantos integer;
	pegatina boolean := false;
begin
	if privado.regalos_fase() <> 'enviar' then
		raise exception 'fecha' using errcode = 'P0001';
	end if;
	if destinos is null or quien = any (destinos) or (not cumple and cardinality(destinos) <> 1)
		or (select count(*) from public.invitados i where i.id = any (destinos) and i.visible) <> cardinality(destinos) then
		raise exception 'para' using errcode = 'P0001';
	end if;
	if regalar.mensaje is null or length(trim(regalar.mensaje)) not between 1 and 280 then
		raise exception 'texto' using errcode = 'P0001';
	end if;
	if regalar.envoltorio is null or regalar.envoltorio not between 1 and 4 then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	if not cumple then
		-- Uno a uno: que dos regalos a la vez no se salten el límite
		perform 1 from public.invitados i where i.id = quien for update;
		if privado.regalos_de_hoy(quien) >= 2 then
			raise exception 'limite' using errcode = 'P0001';
		end if;
		if exists (select 1 from public.regalos r where r.de = quien and r.para = any (destinos)) then
			raise exception 'repetido' using errcode = 'P0001';
		end if;
	end if;
	insert into public.regalos (de, para, envoltorio, mensaje, anonimo, carbon)
	select quien, d, regalar.envoltorio, trim(regalar.mensaje), coalesce(regalar.anonimo, false), coalesce(regalar.carbon, false)
	from unnest(destinos) d;
	get diagnostics cuantos = row_count;
	if privado.dar_pegatina(quien, 'rey-mago') then
		update public.invitado_pegatinas ip set vista_en = now() where ip.invitado_id = quien and ip.pegatina = 'rey-mago';
		pegatina := true;
	end if;
	return jsonb_build_object('cuantos', cuantos, 'pegatina', pegatina);
end;
$$;
