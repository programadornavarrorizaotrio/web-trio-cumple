-- Pegatina Paparazzi: por etiquetar en las fotos de Tuenti a 10 personas distintas (sin contarse a uno mismo).
-- La da la base al etiquetar (`etiquetar` inserta en `fiesta_etiquetas`): el navegador no puede pedirla.
-- Cuentan las etiquetas que siguen puestas: quitar y volver a poner a la misma persona no suma.
-- Contrato con el navegador: src/components/cromos/pegatinas.ts (PEGATINAS) y pegatinasDibujos.ts

-- Cuántas personas distintas hay que etiquetar
create function privado.paparazzi_minimo() returns integer
language sql immutable
set search_path = ''
as $$ select 10 $$;

create function privado.pegatina_paparazzi() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	if new.puesta_por is not null and new.invitado_id <> new.puesta_por
		and (select count(distinct t.invitado_id) from public.fiesta_etiquetas t
			where t.puesta_por = new.puesta_por and t.invitado_id <> new.puesta_por) >= privado.paparazzi_minimo() then
		perform privado.dar_pegatina(new.puesta_por, 'paparazzi');
	end if;
	return null;
end;
$$;

create trigger fiesta_etiquetas_paparazzi
	after insert on public.fiesta_etiquetas
	for each row execute function privado.pegatina_paparazzi();

-- (después de los disparadores de pegatinas: así los admins la reciben)
insert into public.pegatinas (id, orden, la_da) values ('paparazzi', 13, 'servidor');

-- Los que ya han etiquetado a bastante gente antes de que existiera
insert into public.invitado_pegatinas (invitado_id, pegatina)
select t.puesta_por, 'paparazzi'
from public.fiesta_etiquetas t
where t.puesta_por is not null and t.invitado_id <> t.puesta_por
group by t.puesta_por
having count(distinct t.invitado_id) >= privado.paparazzi_minimo()
on conflict do nothing;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function privado.paparazzi_minimo(), privado.pegatina_paparazzi() from public, anon, authenticated;
