-- Los admins (los tres cumpleañeros) tienen todos los acabados del cromo desbloqueados: los de rango y los easter
-- eggs. Se les dan de verdad (filas en `invitado_acabados`), así que «Tu carta», el sobre de nuevos y «Llevar esta»
-- funcionan igual que para cualquiera. Quien pase a admin los recibe al momento, y un acabado nuevo se les da solo.
-- Si alguien deja de ser admin, conserva los que ya tenía (igual que quien baja de rango).
-- El recuento de /admin ("cuántos lo tienen") deja de contar a los admins: lo que interesa es cuántos invitados
-- lo han descubierto.

-- ───────────────────────── Dar los acabados ─────────────────────────

create function privado.acabados_de_admins() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	if tg_table_name = 'invitados' then
		-- Un admin nuevo (alta o cambio de rol): todos los acabados que haya
		insert into public.invitado_acabados (invitado_id, acabado)
		select new.id, a.id from public.acabados a
		on conflict do nothing;
	else
		-- Un acabado nuevo: para todos los admins
		insert into public.invitado_acabados (invitado_id, acabado)
		select i.id, new.id from public.invitados i where i.rol = 'admin'
		on conflict do nothing;
	end if;
	return null;
end;
$$;

create trigger invitados_acabados_admin
	after insert or update of rol on public.invitados
	for each row when (new.rol = 'admin')
	execute function privado.acabados_de_admins();

create trigger acabados_para_admins
	after insert on public.acabados
	for each row execute function privado.acabados_de_admins();

-- Los admins que ya hay
insert into public.invitado_acabados (invitado_id, acabado)
select i.id, a.id
from public.invitados i
cross join public.acabados a
where i.rol = 'admin'
on conflict do nothing;

-- ───────────────────────── Recuento de /admin sin los admins ─────────────────────────

-- La palabra secreta (null si no hay) y cuántos invitados (sin contar a los admins) tienen cada acabado.
-- Errores: 'sesion', 'no-admin'.
create or replace function public.admin_acabados(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	return jsonb_build_object(
		'palabra', privado.ajuste('palabra_secreta') #>> '{}',
		'conseguidos', (select jsonb_agg(jsonb_build_object('id', a.id,
			'cuantos', (select count(*) from public.invitado_acabados ia
				join public.invitados i on i.id = ia.invitado_id
				where ia.acabado = a.id and i.rol <> 'admin')) order by a.orden) from public.acabados a)
	);
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function privado.acabados_de_admins() from public, anon, authenticated;
