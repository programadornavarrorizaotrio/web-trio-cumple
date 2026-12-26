-- Pegatina Claude: por nombrar a Claude 20 veces en Tuenti (estados, comentarios y pies de foto; vale «@Claude»).
-- Claude no es un invitado, así que no hay mención de verdad: cuenta cada texto que diga «claude» (o «cloude»), sin mirar mayúsculas.
-- La da la base al publicar: el navegador no puede pedirla. Cuentan también los textos ya borrados.
-- Contrato con el navegador: src/components/cromos/pegatinas.ts (PEGATINAS) y pegatinasDibujos.ts

-- Cuántas veces hay que nombrarle
create function privado.claude_minimo() returns integer
language sql immutable
set search_path = ''
as $$ select 20 $$;

-- Cuántos textos suyos nombran a Claude
create function privado.veces_claude(quien uuid) returns integer
language sql stable
set search_path = ''
as $$
	select ((select count(*) from public.fiesta_estados e where e.invitado_id = quien and e.texto ~* 'cl[ao]ude')
		+ (select count(*) from public.fiesta_comentarios c where c.invitado_id = quien and c.texto ~* 'cl[ao]ude')
		+ (select count(*) from public.fiesta_fotos f where f.invitado_id = quien and f.descripcion ~* 'cl[ao]ude'))::integer
$$;

-- Vale para las tres tablas: todas tienen `invitado_id`, y el texto se mira entero (texto o descripcion)
create function privado.pegatina_claude() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	if to_jsonb(new)::text ~* 'cl[ao]ude' and privado.veces_claude(new.invitado_id) >= privado.claude_minimo() then
		perform privado.dar_pegatina(new.invitado_id, 'claude');
	end if;
	return null;
end;
$$;

create trigger fiesta_estados_claude
	after insert on public.fiesta_estados
	for each row execute function privado.pegatina_claude();
create trigger fiesta_comentarios_claude
	after insert on public.fiesta_comentarios
	for each row execute function privado.pegatina_claude();
create trigger fiesta_fotos_claude
	after insert or update of descripcion on public.fiesta_fotos
	for each row execute function privado.pegatina_claude();

-- (después de los disparadores de pegatinas: así los admins la reciben)
insert into public.pegatinas (id, orden, la_da) values ('claude', 14, 'servidor');

-- Los que ya le han nombrado bastante antes de que existiera
insert into public.invitado_pegatinas (invitado_id, pegatina)
select i.id, 'claude'
from public.invitados i
where privado.veces_claude(i.id) >= privado.claude_minimo()
on conflict do nothing;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function privado.claude_minimo(), privado.veces_claude(uuid), privado.pegatina_claude() from public, anon, authenticated;
