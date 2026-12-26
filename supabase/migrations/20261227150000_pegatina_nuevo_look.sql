-- Pegatina «Nuevo look»: por cambiar la foto de tu carta. Solo pueden los que tienen permiso de los organizadores
-- (ficha del invitado en /admin → «Puede cambiar la foto») y las cartas ex: ver 20261226130000_permiso_cambiar_foto.sql.
-- Cuenta cambiarla, no ponerla la primera vez al registrarse. La da la base al guardar la foto (`guardar_foto`).
-- Contrato con el navegador: src/components/cromos/pegatinas.ts (PEGATINAS) y pegatinasDibujos.ts

create function privado.pegatina_nuevo_look() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	if old.foto_path is not null and new.foto_path is not null and new.foto_path is distinct from old.foto_path
		and privado.puede_cambiar_foto(new.id) then
		perform privado.dar_pegatina(new.id, 'nuevo-look');
	end if;
	return null;
end;
$$;

create trigger invitados_nuevo_look
	after update of foto_path on public.invitados
	for each row execute function privado.pegatina_nuevo_look();

-- (después de los disparadores de pegatinas: así los admins la reciben)
insert into public.pegatinas (id, orden, la_da) values ('nuevo-look', 16, 'servidor');

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function privado.pegatina_nuevo_look() from public, anon, authenticated;
