-- Premio para quien se registre en el puesto 67 (six seven): el acabado de carta «Registro 67», que solo tiene esa
-- persona (y los admins, que tienen todos: 20261219161525_acabados_admins.sql), y una celebración en /registro.
--
-- Cuenta a los invitados visibles con `registrado_en`: el que al registrarse hace que sean 67 (o más, si no hubo
-- ganador antes) se lo lleva. Solo hay un ganador, guardado en `registro_67`, aunque luego alguien se vuelva a
-- registrar tras un «Nuevo móvil». Si cuando se aplica esto ya hay 67 o más registrados, gana el 67.º por fecha.
--
-- Contrato con el navegador: src/components/cromos/acabados.ts (premio67) y src/components/registro/Registro.astro

insert into public.acabados (id, orden, rango) values ('registro67', 9, null);

-- Una sola fila: quién fue el 67
create table public.registro_67 (
	unico boolean primary key default true check (unico),
	invitado_id uuid not null references public.invitados (id) on delete cascade,
	creado_en timestamptz not null default now()
);
alter table public.registro_67 enable row level security;
-- Sin políticas: el navegador no lee la tabla, solo la RPC premio_67

create function privado.premio_registro_67() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	-- De uno en uno: dos registros a la vez no pueden ser los dos el 67
	perform pg_advisory_xact_lock(6767);
	if exists (select 1 from public.registro_67) then
		return null;
	end if;
	if (select count(*) from public.invitados i where i.visible and i.registrado_en is not null) >= 67 then
		insert into public.registro_67 (invitado_id) values (new.id);
		perform privado.dar_acabado(new.id, 'registro67');
	end if;
	return null;
end;
$$;

create trigger invitados_registro_67
	after update of registrado_en on public.invitados
	for each row when (old.registrado_en is null and new.registrado_en is not null and new.visible)
	execute function privado.premio_registro_67();

-- Si ya se ha pasado de 67, el ganador es el 67.º por orden de registro
with ganador as (
	select i.id from public.invitados i
	where i.visible and i.registrado_en is not null
	order by i.registrado_en, i.numero
	offset 66 limit 1
)
insert into public.registro_67 (invitado_id) select id from ganador;
select privado.dar_acabado(r.invitado_id, 'registro67') from public.registro_67 r;

-- ¿Soy yo el 67? (para la celebración al registrarse)
create function public.premio_67(clave text) returns boolean
language sql security definer
set search_path = ''
as $$
	select exists (select 1 from public.registro_67 r where r.invitado_id = privado.invitado_de_clave(premio_67.clave));
$$;

revoke execute on function public.premio_67(text) from public, anon, authenticated;
grant execute on function public.premio_67(text) to anon, authenticated;
