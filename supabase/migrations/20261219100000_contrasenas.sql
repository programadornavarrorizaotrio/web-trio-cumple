-- Contraseña de cada invitado, para entrar desde otro dispositivo sin pedir un código al primero.
-- Contrato con el navegador: src/components/registro/datos.ts
--
-- Cada nombre se sigue registrando una sola vez: sin eso, cualquiera con el PIN de la fiesta podría entrar como
-- otro. Hasta ahora, para abrir la web en otro móvil o navegador (el de WhatsApp y Chrome cuentan como dos) hacía
-- falta un código sacado desde donde ya se estaba dentro. Con la contraseña basta con escribirla en «Duplicado».
--
-- - La elige el invitado al registrarse (`poner_contrasena`, justo después de `registrar`); quien ya estaba
--   registrado la elige desde la web cuando entra (`tengo_contrasena` dice si le falta). Se puede cambiar.
-- - Solo se guarda su hash bcrypt (`extensions.crypt`), nunca el texto: mucha gente reutiliza contraseñas.
-- - `entrar_con_contrasena` abre una sesión nueva sin cerrar las otras, como `entrar_con_codigo`.
-- - Intentos: con 5 fallos en 15 minutos se bloquea ese invitado hasta que pasen. Todos tienen el PIN, así que
--   sin límite se podrían probar contraseñas de otro sin parar.
-- - «Nuevo móvil» en /admin (`admin_nuevo_movil`) también la borra: así se arregla una contraseña olvidada.
-- - El código de un solo uso (`entrar_con_codigo`) sigue valiendo para quien no tenga contraseña.

-- ───────────────────────── Tablas ─────────────────────────

-- 1:1 con `invitados` (ver «Pensado para crecer» en 20261118200000_invitados.sql)
create table public.contrasenas (
	invitado_id uuid primary key references public.invitados (id) on delete cascade,
	hash text not null,
	actualizada_en timestamptz not null default now()
);

-- Un registro por contraseña equivocada, para el límite de intentos
create table public.contrasena_fallos (
	id bigint generated always as identity primary key,
	invitado_id uuid not null references public.invitados (id) on delete cascade,
	en timestamptz not null default now()
);
create index contrasena_fallos_invitado_idx on public.contrasena_fallos (invitado_id, en);

alter table public.contrasenas enable row level security;
alter table public.contrasena_fallos enable row level security;

-- ───────────────────────── Funciones internas ─────────────────────────

-- De 4 a 72 bytes (bcrypt no mira más allá de 72). Sin más reglas: es para una fiesta.
create function privado.contrasena_valida(contrasena text) returns boolean
language sql immutable
set search_path = ''
as $$ select coalesce(length(contrasena) >= 4 and octet_length(contrasena) <= 72, false) $$;

-- ───────────────────────── RPC ─────────────────────────

-- Pone o cambia la contraseña del invitado de la sesión. Errores: 'sesion', 'datos' (menos de 4 caracteres o
-- más de 72 bytes).
create function public.poner_contrasena(clave text, contrasena text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if not privado.contrasena_valida(poner_contrasena.contrasena) then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	insert into public.contrasenas (invitado_id, hash)
	values (quien, extensions.crypt(poner_contrasena.contrasena, extensions.gen_salt('bf', 8)))
	on conflict (invitado_id) do update set hash = excluded.hash, actualizada_en = now();
	delete from public.contrasena_fallos f where f.invitado_id = quien;
end;
$$;

-- Si el invitado de la sesión ya tiene contraseña (si no, la web le pide que elija una). Errores: 'sesion'.
create function public.tengo_contrasena(clave text) returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
	return exists (select 1 from public.contrasenas c where c.invitado_id = privado.invitado_de_clave(clave));
end;
$$;

-- Entra con la contraseña en este dispositivo. Devuelve {clave, id, nombre} como `entrar_con_codigo`.
-- Errores lanzados: 'pin', 'no-existe' (no está registrado), 'demasiados' (5 fallos en 15 minutos),
-- 'sin-contrasena' (aún no ha elegido ninguna: que use un código).
-- La contraseña equivocada NO se lanza: devuelve {error: 'contrasena'}. Una excepción desharía también el
-- apunte del fallo y el límite de intentos no contaría nunca.
create function public.entrar_con_contrasena(pin text, invitado_id uuid, contrasena text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	inv public.invitados;
	guardado text;
	clave text;
begin
	if not privado.pin_valido(pin) then
		raise exception 'pin' using errcode = 'P0001';
	end if;
	select * into inv from public.invitados i
	where i.id = entrar_con_contrasena.invitado_id and i.visible and i.registrado_en is not null;
	if not found then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
	if (select count(*) from public.contrasena_fallos f where f.invitado_id = inv.id and f.en > now() - interval '15 minutes') >= 5 then
		raise exception 'demasiados' using errcode = 'P0001';
	end if;
	select c.hash into guardado from public.contrasenas c where c.invitado_id = inv.id;
	if guardado is null then
		raise exception 'sin-contrasena' using errcode = 'P0001';
	end if;
	if extensions.crypt(coalesce(entrar_con_contrasena.contrasena, ''), guardado) <> guardado then
		insert into public.contrasena_fallos (invitado_id) values (inv.id);
		return jsonb_build_object('error', 'contrasena');
	end if;

	delete from public.contrasena_fallos f where f.invitado_id = inv.id;
	clave := encode(extensions.gen_random_bytes(24), 'hex');
	insert into public.sesiones (invitado_id, hash) values (inv.id, privado.hash(clave));
	return jsonb_build_object('clave', clave, 'id', inv.id, 'nombre', inv.nombre);
end;
$$;

-- «Nuevo móvil» (de 20261118220000_admin.sql), que ahora también borra la contraseña: si la olvidó, se vuelve a
-- registrar y elige otra. Misma firma, así que se mantienen los permisos.
create or replace function public.admin_nuevo_movil(clave text, invitado_id uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	admin uuid := privado.admin_de_clave(clave);
begin
	update public.invitados i set registrado_en = null where i.id = admin_nuevo_movil.invitado_id;
	if not found then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
	update public.sesiones s set revocada_en = now() where s.invitado_id = admin_nuevo_movil.invitado_id and s.revocada_en is null;
	delete from public.contrasenas c where c.invitado_id = admin_nuevo_movil.invitado_id;
	delete from public.contrasena_fallos f where f.invitado_id = admin_nuevo_movil.invitado_id;
	perform privado.apuntar(admin, 'nuevo-movil', jsonb_build_object('id', invitado_id));
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

-- Supabase da EXECUTE a anon en cada función nueva de `public`: se quita y se da explícitamente.
revoke all on all tables in schema public from anon, authenticated;
revoke all on function privado.contrasena_valida(text) from public, anon, authenticated;
revoke all on function
	public.poner_contrasena(text, text),
	public.tengo_contrasena(text),
	public.entrar_con_contrasena(text, uuid, text)
from public, anon, authenticated;
grant execute on function
	public.poner_contrasena(text, text),
	public.tengo_contrasena(text),
	public.entrar_con_contrasena(text, uuid, text)
to anon, authenticated;
