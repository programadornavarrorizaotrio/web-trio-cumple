-- Pegatina Claude: basta con nombrar a Claude una vez en Tuenti (antes, 20).
-- Las reglas, en 20261227110000_pegatina_claude.sql.
-- Contrato con el navegador: el texto de la pegatina en src/components/cromos/pegatinas.ts

create or replace function privado.claude_minimo() returns integer
language sql immutable
set search_path = ''
as $$ select 1 $$;

-- Los que ya le han nombrado (el disparador solo mira al publicar)
insert into public.invitado_pegatinas (invitado_id, pegatina)
select i.id, 'claude'
from public.invitados i
where privado.veces_claude(i.id) >= privado.claude_minimo()
on conflict do nothing;
