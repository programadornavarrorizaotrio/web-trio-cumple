-- Pegatina Claude: también vale «Clodgi», que es como sale su cromo en Tuenti, y mencionarle o etiquetarle de verdad.
-- Antes solo contaban los textos con «claude» o «cloude», y las menciones a «@Clodgi» no entraban.
-- Las reglas, en 20261227115000_pegatina_claude.sql y 20261227120000_claude_una_vez.sql.

-- Si un texto o un nombre es Claude: Claude, Cloude, Clode, Clodgi… (Claudia no)
create function privado.es_claude(t text) returns boolean
language sql immutable
set search_path = ''
as $$ select coalesce(t, '') ~* 'cl[ao]u?d(e|gi)' $$;

-- Cuántas veces le ha nombrado: textos suyos que le nombran, más menciones y etiquetas a su cromo
create or replace function privado.veces_claude(quien uuid) returns integer
language sql stable
set search_path = ''
as $$
	select ((select count(*) from public.fiesta_estados e where e.invitado_id = quien and privado.es_claude(e.texto))
		+ (select count(*) from public.fiesta_comentarios c where c.invitado_id = quien and privado.es_claude(c.texto))
		+ (select count(*) from public.fiesta_fotos f where f.invitado_id = quien and privado.es_claude(f.descripcion))
		+ (select count(*) from (
				select m.invitado_id from public.fiesta_menciones m where m.puesta_por = quien
				union all
				select t.invitado_id from public.fiesta_etiquetas t where t.puesta_por = quien
			) x join public.invitados i on i.id = x.invitado_id
			where i.id <> quien and (privado.es_claude(i.nombre) or privado.es_claude(i.apodo))))::integer
$$;

-- Al publicar un estado, comentario o foto
create or replace function privado.pegatina_claude() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	if privado.es_claude(to_jsonb(new)::text) and privado.veces_claude(new.invitado_id) >= privado.claude_minimo() then
		perform privado.dar_pegatina(new.invitado_id, 'claude');
	end if;
	return null;
end;
$$;

-- Al mencionarle o etiquetarle: la pegatina es para quien la pone
create function privado.pegatina_claude_puesta() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	if new.puesta_por is not null and privado.veces_claude(new.puesta_por) >= privado.claude_minimo() then
		perform privado.dar_pegatina(new.puesta_por, 'claude');
	end if;
	return null;
end;
$$;

create trigger fiesta_menciones_claude
	after insert on public.fiesta_menciones
	for each row execute function privado.pegatina_claude_puesta();
create trigger fiesta_etiquetas_claude
	after insert on public.fiesta_etiquetas
	for each row execute function privado.pegatina_claude_puesta();

-- Los que ya le han nombrado
insert into public.invitado_pegatinas (invitado_id, pegatina)
select i.id, 'claude'
from public.invitados i
where privado.veces_claude(i.id) >= privado.claude_minimo()
on conflict do nothing;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function privado.es_claude(text), privado.pegatina_claude_puesta() from public, anon, authenticated;
