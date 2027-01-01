-- Dos cosas para los días de enero:
-- 1. Reyes: a quien abre un regalo se le pregunta qué le ha parecido, «6-7» (le ha gustado) o «No 6-7», y lo ve quien lo
--    dejó (también si fue anónimo: a quien lo recibió no se le dice de quién era). Se puede cambiar de idea.
-- 2. La Santa: se apunta quién le llena a Enrique la jarra entera de anís, y pasa a ser un logro más de los que puede pedir un
--    personalizable (20261231210000_personalizar.sql).
-- Contrato con el navegador: src/components/cromos/regalos.ts y src/components/cromos/santaEulalia.ts.

-- ───────────────────────── 6-7 o no 6-7 ─────────────────────────

-- true: 6-7; false: no 6-7; null: aún no ha dicho nada
alter table public.regalos add column gusta boolean;

-- Igual que en 20261231130000_regalos_2_por_dia.sql, con `gusta` en los enviados y en los recibidos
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
				'envoltorio', r.envoltorio, 'mensaje', r.mensaje, 'anonimo', r.anonimo, 'carbon', r.carbon, 'creado', r.creado_en, 'gusta', r.gusta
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
				'abierto', r.abierto_en is not null, 'gusta', r.gusta
			) order by r.creado_en)
			from public.regalos r join public.invitados i on i.id = r.de
			where r.para = quien
		), '[]'::jsonb) || coalesce((
			select jsonb_agg(privado.recibido_enrique(ce.invitado_id)) from public.carbon_enrique ce where ce.invitado_id = quien
		), '[]'::jsonb) end
	);
end;
$$;

-- Qué le ha parecido uno de los suyos, ya abierto. Errores: 'sesion', 'fecha', 'datos', 'no-existe'.
create function public.valorar_regalo(clave text, regalo bigint, gusta boolean) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if privado.regalos_fase() <> 'abrir' then
		raise exception 'fecha' using errcode = 'P0001';
	end if;
	if valorar_regalo.gusta is null then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	update public.regalos r set gusta = valorar_regalo.gusta
	where r.id = valorar_regalo.regalo and r.para = quien and r.abierto_en is not null;
	if not found then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
end;
$$;

-- ───────────────────────── La jarra de anís ─────────────────────────

alter table public.mantellinas add column anis_en timestamptz;

-- Igual que en 20261231210000_personalizar.sql, con el anís al final
create or replace view privado.v_personalizar as
select l.logro, l.invitado_id, l.veces, l.mejor from privado.v_logros l
union all
select 'pegatina:' || p.pegatina, p.invitado_id, 1, null from public.invitado_pegatinas p
union all
select 'carta:' || a.acabado, a.invitado_id, 1, null from public.invitado_acabados a
union all
select 'asiste', c.invitado_id, 1, null from public.confirmaciones c where c.asiste
union all
select 'antes-2027', i.id, 1, null from public.invitados i where i.registrado_en < '2027-01-01T00:00:00+01:00'
-- Días distintos en los que ha entrado, y las madrugadas (de 0 a 6)
union all
select 'dias', e.invitado_id, count(distinct (e.en at time zone 'Europe/Madrid')::date)::integer, null from public.entradas e group by 2
union all
select 'madrugadas', e.invitado_id, count(distinct (e.en at time zone 'Europe/Madrid')::date)::integer, null
from public.entradas e where extract(hour from e.en at time zone 'Europe/Madrid') < 6 group by 2
-- Días en los que ha entrado de 6:00 a 7:00 de la mañana (las 7:00 cuentan)
union all
select 'madrugones', e.invitado_id, count(distinct (e.en at time zone 'Europe/Madrid')::date)::integer, null
from public.entradas e
where (e.en at time zone 'Europe/Madrid')::time >= '06:00' and (e.en at time zone 'Europe/Madrid')::time < '07:01' group by 2
-- La racha de días seguidos más larga
union all
select 'dias-seguidos', r.invitado_id, max(r.n)::integer, null
from (
	select g.invitado_id, count(*) as n
	from (
		select d.invitado_id, d.dia - (row_number() over (partition by d.invitado_id order by d.dia))::integer as grupo
		from (select distinct e.invitado_id, (e.en at time zone 'Europe/Madrid')::date as dia from public.entradas e) d
	) g
	group by g.invitado_id, g.grupo
) r group by 2
union all
select 'veces-67', i.id, privado.veces_67(i.id), null from public.invitados i where i.registrado_en is not null
-- A cuántas personas distintas ha etiquetado o mencionado en Tuenti
union all
select 'tuenti-personas', t.de, count(distinct t.a)::integer, null
from (
	select e.puesta_por as de, e.invitado_id as a from public.fiesta_etiquetas e
	union all select m.puesta_por, m.invitado_id from public.fiesta_menciones m
) t where t.de is not null and t.a <> t.de group by 2
-- A cuántos juegos distintos de la liga ha jugado
union all
select 'juegos', m.invitado_id, count(distinct m.minijuego)::integer, null
from public.liga_movimientos m join public.minijuegos j on j.id = m.minijuego and j.disponible
where m.tipo in ('partida', 'casino') group by 2
-- La jarra entera de anís
union all
select 'anis', m.invitado_id, 1, null from public.mantellinas m where m.anis_en is not null;
revoke all on privado.v_personalizar from public, anon, authenticated;

-- Igual que en 20261230120000_santa_eulalia.sql, pero apunta la primera jarra entera de anís. Devuelve también `anis`:
-- si ha sido ahora.
create or replace function public.hacer_mantellina(clave text, agua integer, limon integer, miel integer, anis integer, hielo boolean) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	nota integer;
	mejor integer;
	premio boolean := false;
	borracho boolean := false;
begin
	if not privado.es_subida() then
		raise exception 'fecha' using errcode = 'P0001';
	end if;
	if coalesce((select s.km from public.subida_santa s where s.invitado_id = quien), 0) < 7 then
		raise exception 'abajo' using errcode = 'P0001';
	end if;
	if agua is null or limon is null or miel is null or anis is null or hielo is null
		or least(agua, limon, miel, anis) < 0 or agua + limon + miel + anis > 100 then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	nota := privado.nota_mantellina(agua, limon, miel, anis, hielo);
	insert into public.mantellinas (invitado_id, mejor, receta)
	values (quien, nota, jsonb_build_object('agua', agua, 'limon', limon, 'miel', miel, 'anis', anis, 'hielo', hielo))
	on conflict (invitado_id) do update
	set intentos = public.mantellinas.intentos + 1,
		mejor = greatest(public.mantellinas.mejor, excluded.mejor),
		receta = case when excluded.mejor > public.mantellinas.mejor then excluded.receta else public.mantellinas.receta end,
		en = case when excluded.mejor > public.mantellinas.mejor then now() else public.mantellinas.en end;
	select m.mejor into mejor from public.mantellinas m where m.invitado_id = quien;
	if nota >= 90 then
		premio := privado.dar_acabado(quien, 'la-santa');
		update public.invitado_acabados ia set visto_en = now() where ia.invitado_id = quien and ia.acabado = 'la-santa' and ia.visto_en is null;
	end if;
	if anis = 100 then
		update public.mantellinas m set anis_en = now() where m.invitado_id = quien and m.anis_en is null;
		borracho := found;
	end if;
	return jsonb_build_object('nota', nota, 'mejor', mejor, 'premio', premio, 'anis', borracho, 'ranking', privado.ranking_mantellinas());
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function public.mis_regalos(text), public.valorar_regalo(text, bigint, boolean), public.hacer_mantellina(text, integer, integer, integer, integer, boolean) from public, anon, authenticated;
grant execute on function public.mis_regalos(text), public.valorar_regalo(text, bigint, boolean), public.hacer_mantellina(text, integer, integer, integer, integer, boolean) to anon, authenticated;
