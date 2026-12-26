-- Peticiones de dúo: un invitado se lo pide a otro y, si acepta, hacen dúo (…_duos.sql).
--   · Una petición pendiente por persona: pedírselo a otro retira la anterior.
--   · Si dice que no, a quien lo pidió no se le dice nada: su petición desaparece. No se la puede repetir, pero al
--     revés sí se puede pedir.
--   · Los organizadores siguen poniéndolos y quitándolos en /admin sin pasar por aquí.
-- Contrato con el navegador: src/components/cromos/duos.ts

create table public.duos_peticiones (
	de uuid not null references public.invitados (id) on delete cascade,
	para uuid not null references public.invitados (id) on delete cascade,
	creada_en timestamptz not null default now(),
	-- Null: pendiente de responder
	rechazada_en timestamptz,
	primary key (de, para),
	check (de <> para)
);
create unique index duos_peticiones_una_pendiente on public.duos_peticiones (de) where rechazada_en is null;
create index duos_peticiones_para on public.duos_peticiones (para) where rechazada_en is null;

alter table public.duos_peticiones enable row level security;
revoke all on public.duos_peticiones from anon, authenticated;

-- Al hacer dúo, por donde sea, sobran las peticiones pendientes de esa persona (enviadas y recibidas)
create function privado.duo_sin_peticiones() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	delete from public.duos_peticiones p
	where (p.rechazada_en is null and new.invitado_id in (p.de, p.para))
		or (p.de = new.invitado_id and p.para = new.con);
	return null;
end;
$$;
create trigger duo_sin_peticiones after insert on public.duos
for each row execute function privado.duo_sin_peticiones();

-- Junta a dos que están de acuerdo. Errores: 'ya-tienes-duo', 'duo-ocupado'. Llamar con el cerrojo de los dúos puesto.
create function privado.hacer_duo(quien uuid, otro uuid) returns void
language plpgsql
set search_path = ''
as $$
begin
	if exists (select 1 from public.duos d where d.invitado_id = quien) then
		raise exception 'ya-tienes-duo' using errcode = 'P0001';
	end if;
	if exists (select 1 from public.duos d where d.invitado_id = otro) then
		raise exception 'duo-ocupado' using errcode = 'P0001';
	end if;
	insert into public.duos (invitado_id, con) values (quien, otro), (otro, quien);
	delete from public.duos_quitados q where q.a = least(quien, otro) and q.b = greatest(quien, otro);
end;
$$;

-- {enviada: id o null, recibidas: [ids]}, solo las pendientes. Error: 'sesion'.
create function public.mis_peticiones_duo(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	return jsonb_build_object(
		'enviada', (select p.para from public.duos_peticiones p where p.de = quien and p.rechazada_en is null),
		'recibidas', coalesce((
			select jsonb_agg(p.de order by p.creada_en)
			from public.duos_peticiones p
			join public.invitados i on i.id = p.de and i.visible
			where p.para = quien and p.rechazada_en is null
		), '[]'::jsonb)
	);
end;
$$;

-- Le pide a otro hacer dúo. Si ese otro ya se lo había pedido, quedan hechos y devuelve true.
-- Errores: 'sesion', 'datos' (a sí mismo), 'no-existe' (oculto o sin registrar), 'ya-tienes-duo', 'duo-ocupado' y
-- 'no-se-puede' (ya le dijo que no).
create function public.pedir_duo(clave text, para uuid) returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	otro uuid := pedir_duo.para;
begin
	if otro is null or otro = quien then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	perform pg_advisory_xact_lock(hashtext('duos'));
	if not exists (select 1 from public.invitados i where i.id = otro and i.visible and i.registrado_en is not null) then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
	if exists (select 1 from public.duos d where d.invitado_id = quien) then
		raise exception 'ya-tienes-duo' using errcode = 'P0001';
	end if;
	if exists (select 1 from public.duos d where d.invitado_id = otro) then
		raise exception 'duo-ocupado' using errcode = 'P0001';
	end if;
	if exists (select 1 from public.duos_peticiones p where p.de = otro and p.para = quien and p.rechazada_en is null) then
		perform privado.hacer_duo(quien, otro);
		return true;
	end if;
	if exists (select 1 from public.duos_peticiones p where p.de = quien and p.para = otro and p.rechazada_en is not null) then
		raise exception 'no-se-puede' using errcode = 'P0001';
	end if;
	delete from public.duos_peticiones p where p.de = quien and p.rechazada_en is null;
	insert into public.duos_peticiones (de, para) values (quien, otro);
	return false;
end;
$$;

-- Retira la petición pendiente de quien llama. Si no hay, no hace nada. Error: 'sesion'.
create function public.retirar_peticion_duo(clave text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	delete from public.duos_peticiones p where p.de = quien and p.rechazada_en is null;
end;
$$;

-- Acepta o rechaza la petición de alguien. Errores: 'sesion', 'datos', 'no-existe' (ya la retiró), 'ya-tienes-duo', 'duo-ocupado'.
create function public.responder_duo(clave text, de uuid, acepta boolean) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	otro uuid := responder_duo.de;
begin
	if acepta is null then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	perform pg_advisory_xact_lock(hashtext('duos'));
	if not exists (select 1 from public.duos_peticiones p where p.de = otro and p.para = quien and p.rechazada_en is null) then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
	if acepta then
		perform privado.hacer_duo(quien, otro);
	else
		update public.duos_peticiones p set rechazada_en = now() where p.de = otro and p.para = quien;
	end if;
end;
$$;

revoke all on function privado.duo_sin_peticiones(), privado.hacer_duo(uuid, uuid) from public, anon, authenticated;
revoke all on function
	public.mis_peticiones_duo(text),
	public.pedir_duo(text, uuid),
	public.retirar_peticion_duo(text),
	public.responder_duo(text, uuid, boolean)
from public, anon, authenticated;
grant execute on function
	public.mis_peticiones_duo(text),
	public.pedir_duo(text, uuid),
	public.retirar_peticion_duo(text),
	public.responder_duo(text, uuid, boolean)
to anon, authenticated;
