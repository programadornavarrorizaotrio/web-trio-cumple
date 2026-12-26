-- Pegatinas del cromo: premios pequeños de los easter eggs. Cada invitado las colecciona y pega hasta tres en su
-- carta (tres huecos fijos), encima de la versión que lleve (acabados). No cuestan ni dan LP, y no se pierden.
--
-- Una pegatina nueva = una fila en `pegatinas`, su dibujo y su texto en la web. `la_da`:
--   · 'navegador': el secreto lo cuenta la web y lo pide con `ganar_pegatina` (como el del nenúfar).
--   · 'servidor': solo la da la base (la hora, los dados, el casino); el navegador no puede pedirla.
-- Contrato con el navegador: src/components/cromos/pegatinas.ts

-- ───────────────────────── Tablas ─────────────────────────

create table public.pegatinas (
	id text primary key,
	orden integer not null unique,
	la_da text not null check (la_da in ('navegador', 'servidor'))
);

create table public.invitado_pegatinas (
	invitado_id uuid not null references public.invitados (id) on delete cascade,
	pegatina text not null references public.pegatinas (id) on delete cascade,
	conseguida_en timestamptz not null default now(),
	-- Cuándo se le enseñó como nueva en «Tu carta». Null: todavía no la ha visto.
	vista_en timestamptz,
	-- En qué sitio de la carta está pegada. Null: guardada.
	hueco smallint check (hueco between 1 and 3),
	primary key (invitado_id, pegatina),
	unique (invitado_id, hueco)
);

alter table public.pegatinas enable row level security;
alter table public.invitado_pegatinas enable row level security;

-- ───────────────────────── Funciones internas ─────────────────────────

-- Da una pegatina. Devuelve si es la primera vez.
create function privado.dar_pegatina(quien uuid, cual text) returns boolean
language plpgsql
set search_path = ''
as $$
begin
	insert into public.invitado_pegatinas (invitado_id, pegatina) values (quien, cual) on conflict do nothing;
	return found;
end;
$$;

-- Arruinado: una apuesta del casino que le deja sin un solo LP
create function privado.pegatina_arruinado() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	if privado.puntos(new.invitado_id) = 0 then
		perform privado.dar_pegatina(new.invitado_id, 'arruinado');
	end if;
	return null;
end;
$$;

create trigger liga_movimientos_arruinado
	after insert on public.liga_movimientos
	for each row when (new.tipo = 'casino' and new.puntos < 0)
	execute function privado.pegatina_arruinado();

-- Diablillo: el 7 en dos tiradas seguidas (aunque sean de días distintos)
create function privado.pegatina_diablillo() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	if (select t.resultado from public.liga_tiradas t
		where t.invitado_id = new.invitado_id and t.id < new.id
		order by t.id desc limit 1) = 'diablo' then
		perform privado.dar_pegatina(new.invitado_id, 'diablillo');
	end if;
	return null;
end;
$$;

create trigger liga_tiradas_diablillo
	after insert on public.liga_tiradas
	for each row when (new.resultado = 'diablo')
	execute function privado.pegatina_diablillo();

-- Los admins las tienen todas, como los acabados (20261219161525_acabados_admins.sql)
create function privado.pegatinas_de_admins() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	if tg_table_name = 'invitados' then
		insert into public.invitado_pegatinas (invitado_id, pegatina)
		select new.id, p.id from public.pegatinas p
		on conflict do nothing;
	else
		insert into public.invitado_pegatinas (invitado_id, pegatina)
		select i.id, new.id from public.invitados i where i.rol = 'admin'
		on conflict do nothing;
	end if;
	return null;
end;
$$;

create trigger invitados_pegatinas_admin
	after insert or update of rol on public.invitados
	for each row when (new.rol = 'admin')
	execute function privado.pegatinas_de_admins();

create trigger pegatinas_para_admins
	after insert on public.pegatinas
	for each row execute function privado.pegatinas_de_admins();

-- El cromo lleva también sus pegatinas: siempre tres sitios, con null en los vacíos
create or replace function privado.cromo(i public.invitados) returns jsonb
language sql stable
set search_path = ''
as $$
	select jsonb_build_object(
		'id', i.id,
		'numero', i.numero,
		'nombre', i.nombre,
		'apodo', coalesce(i.apodo, i.nombre),
		'frase', i.frase,
		'foto', i.foto_path,
		'especial', i.especial or exists (select 1 from public.registro_67 r where r.invitado_id = i.id),
		'acabado', (select ia.acabado from public.invitado_acabados ia where ia.invitado_id = i.id and ia.puesto),
		'carta', i.carta,
		'pegatinas', (select jsonb_agg(ip.pegatina order by h.hueco)
			from generate_series(1, 3) as h (hueco)
			left join public.invitado_pegatinas ip on ip.invitado_id = i.id and ip.hueco = h.hueco)
	)
$$;

-- ───────────────────────── Las primeras siete ─────────────────────────

-- (después de los disparadores: así los admins las reciben)
insert into public.pegatinas (id, orden, la_da) values
	-- Mirar su carta entre las 4 y las 6 de la mañana
	('buho', 1, 'servidor'),
	-- Hacer scratch con el disco de Canciones
	('rayado', 2, 'navegador'),
	('arruinado', 3, 'servidor'),
	('diablillo', 4, 'servidor'),
	-- Tirar a la rana del nenúfar seis veces seguidas
	('pesado', 5, 'navegador'),
	-- Abrir la carta de todos los del álbum
	('fisgon', 6, 'navegador'),
	-- Ver en grande todas las fotos de Recuerdos
	('nostalgico', 7, 'navegador');

-- ───────────────────────── RPC ─────────────────────────

-- Su colección, en orden; las que le faltan, solo como hueco y sin decir cuál es. `nueva`: aún no se le ha
-- enseñado. De paso, si son entre las 4 y las 6 de la mañana en Madrid, le da la del búho. Error: 'sesion'.
create function public.mis_pegatinas(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if extract(hour from now() at time zone 'Europe/Madrid') in (4, 5) then
		perform privado.dar_pegatina(quien, 'buho');
	end if;
	return (
		select jsonb_agg(
			case when ip.pegatina is null then jsonb_build_object('oculta', true)
			else jsonb_build_object('id', p.id, 'nueva', ip.vista_en is null, 'hueco', ip.hueco) end
			order by p.orden)
		from public.pegatinas p
		left join public.invitado_pegatinas ip on ip.pegatina = p.id and ip.invitado_id = quien
	);
end;
$$;

-- Ya se le han enseñado las nuevas. Error: 'sesion'.
create function public.pegatinas_vistas(clave text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	update public.invitado_pegatinas ip set vista_en = now() where ip.invitado_id = quien and ip.vista_en is null;
end;
$$;

-- Pega una de las suyas en un sitio de la carta (1 a 3) y guarda la que hubiera; con hueco null, la despega.
-- Errores: 'sesion', 'datos', 'no-conseguida'.
create function public.poner_pegatina(clave text, pegatina text, hueco integer default null) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if poner_pegatina.hueco not between 1 and 3 then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	-- Bloquea las suyas, para que dos toques rápidos no choquen
	perform 1 from public.invitado_pegatinas ip where ip.invitado_id = quien order by ip.pegatina for update;
	if not exists (select 1 from public.invitado_pegatinas ip
		where ip.invitado_id = quien and ip.pegatina = poner_pegatina.pegatina) then
		raise exception 'no-conseguida' using errcode = 'P0001';
	end if;
	update public.invitado_pegatinas ip set hueco = null
	where ip.invitado_id = quien and ip.hueco = poner_pegatina.hueco and ip.pegatina <> poner_pegatina.pegatina;
	update public.invitado_pegatinas ip set hueco = poner_pegatina.hueco
	where ip.invitado_id = quien and ip.pegatina = poner_pegatina.pegatina;
end;
$$;

-- Ha encontrado un secreto de los que cuenta la web. Devuelve si es la primera vez. Nace ya vista: la web se la
-- enseña en ese momento (las del servidor se ganan en silencio y se enseñan en el álbum).
-- Errores: 'sesion', 'datos' (no existe o solo la da el servidor).
create function public.ganar_pegatina(clave text, pegatina text) returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if not exists (select 1 from public.pegatinas p where p.id = ganar_pegatina.pegatina and p.la_da = 'navegador') then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	if not privado.dar_pegatina(quien, ganar_pegatina.pegatina) then
		return false;
	end if;
	update public.invitado_pegatinas ip set vista_en = now()
	where ip.invitado_id = quien and ip.pegatina = ganar_pegatina.pegatina;
	return true;
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on public.pegatinas, public.invitado_pegatinas from anon, authenticated;
revoke all on function
	privado.dar_pegatina(uuid, text),
	privado.pegatina_arruinado(),
	privado.pegatina_diablillo(),
	privado.pegatinas_de_admins()
from public, anon, authenticated;
revoke all on function
	public.mis_pegatinas(text),
	public.pegatinas_vistas(text),
	public.poner_pegatina(text, text, integer),
	public.ganar_pegatina(text, text)
from public, anon, authenticated;
grant execute on function
	public.mis_pegatinas(text),
	public.pegatinas_vistas(text),
	public.poner_pegatina(text, text, integer),
	public.ganar_pegatina(text, text)
to anon, authenticated;
