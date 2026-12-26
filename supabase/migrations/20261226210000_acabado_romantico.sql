-- La carta «Romántica»: para los dos de cada dúo (20261226190000_duos.sql), en cuanto un organizador los empareja.
-- Es un easter egg (sin rango): en la colección no se ve hasta conseguirla, y no da LP. Como todas las cartas, no se
-- pierde: si el dúo se deshace, la siguen teniendo. A los admins se la da el disparador de
-- 20261219161525_acabados_admins.sql.
-- Contrato con el navegador: src/components/cromos/acabados.ts (ACABADOS)

insert into public.acabados (id, orden, rango) values ('romantico', 17, null);

-- Cada dúo son dos filas (una por persona): así le llega a cada uno con la suya
create function privado.acabado_romantico() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	perform privado.dar_acabado(new.invitado_id, 'romantico');
	return null;
end;
$$;

create trigger duos_romantico
	after insert on public.duos
	for each row execute function privado.acabado_romantico();

-- Los que ya estaban emparejados
select privado.dar_acabado(d.invitado_id, 'romantico') from public.duos d;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function privado.acabado_romantico() from public, anon, authenticated;
