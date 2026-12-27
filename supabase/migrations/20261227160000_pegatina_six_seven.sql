-- Pegatina «Six seven»: por poner 67 sesenta y siete veces en Tuenti (estados, comentarios y pies de foto).
-- Cuenta cada 67 como el «Contador de 67» de la web (src/components/fotos/Fotos.astro, SIX_SEVEN): «67», «6 7»,
-- «6-7», «six seven», «seis siete»… Un «67 67 67» son tres. Cuentan también los textos ya borrados.
-- La da la base al publicar: el navegador no puede pedirla.
-- Contrato con el navegador: src/components/cromos/pegatinas.ts (PEGATINAS) y pegatinasDibujos.ts

create function privado.six_seven_minimo() returns integer
language sql immutable
set search_path = ''
as $$ select 67 $$;

-- Cuántos 67 hay en un texto
create function privado.cuantos_67(t text) returns integer
language sql immutable
set search_path = ''
as $$
	select count(*)::integer from regexp_matches(coalesce(t, ''), '(\y6\s*[-–y]?\s*7\y|six[\s-]*seve+n|seis[\s-]*siete)', 'gi')
$$;

-- Cuántos 67 lleva escritos en total
create function privado.veces_67(quien uuid) returns integer
language sql stable
set search_path = ''
as $$
	select (coalesce((select sum(privado.cuantos_67(e.texto)) from public.fiesta_estados e where e.invitado_id = quien), 0)
		+ coalesce((select sum(privado.cuantos_67(c.texto)) from public.fiesta_comentarios c where c.invitado_id = quien), 0)
		+ coalesce((select sum(privado.cuantos_67(f.descripcion)) from public.fiesta_fotos f where f.invitado_id = quien), 0))::integer
$$;

-- Vale para las tres tablas: todas tienen `invitado_id`, y el texto se mira entero (texto o descripcion)
create function privado.pegatina_six_seven() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	if privado.cuantos_67(to_jsonb(new) ->> 'texto') + privado.cuantos_67(to_jsonb(new) ->> 'descripcion') > 0
		and privado.veces_67(new.invitado_id) >= privado.six_seven_minimo() then
		perform privado.dar_pegatina(new.invitado_id, 'six-seven');
	end if;
	return null;
end;
$$;

create trigger fiesta_estados_six_seven
	after insert on public.fiesta_estados
	for each row execute function privado.pegatina_six_seven();
create trigger fiesta_comentarios_six_seven
	after insert on public.fiesta_comentarios
	for each row execute function privado.pegatina_six_seven();
create trigger fiesta_fotos_six_seven
	after insert or update of descripcion on public.fiesta_fotos
	for each row execute function privado.pegatina_six_seven();

-- (después de los disparadores de pegatinas: así los admins la reciben)
insert into public.pegatinas (id, orden, la_da) values ('six-seven', 17, 'servidor');

-- Los que ya llegan antes de que existiera
insert into public.invitado_pegatinas (invitado_id, pegatina)
select i.id, 'six-seven'
from public.invitados i
where privado.veces_67(i.id) >= privado.six_seven_minimo()
on conflict do nothing;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function privado.six_seven_minimo(), privado.cuantos_67(text), privado.veces_67(uuid), privado.pegatina_six_seven()
	from public, anon, authenticated;
