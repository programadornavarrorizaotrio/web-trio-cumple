-- Día de Reyes (6 de enero de 2027): además de abrir los regalos (…_regalos_reyes.sql), cada invitado corta una vez su
-- porción del roscón. O le sale la figurita (pegatina «Figurita») o el haba (pegatina «Haba»: paga el roscón), y con
-- cualquiera de las dos, la carta «Reyes». Solo ese día, en hora de Madrid (la del servidor: cambiar la del móvil no
-- sirve). Contrato con el navegador: src/components/cromos/reyes.ts y src/components/admin/datos.ts (roscon).

create table public.roscon (
	invitado_id uuid primary key references public.invitados (id) on delete cascade,
	premio text not null check (premio in ('figurita', 'haba')),
	en timestamptz not null default now()
);
alter table public.roscon enable row level security;
revoke all on public.roscon from anon, authenticated;

-- La carta y las pegatinas de Reyes: easter eggs (sin rango). A los admins se las dan los disparadores de siempre.
insert into public.acabados (id, orden, rango) values ('reyes', 21, null);
insert into public.pegatinas (id, orden, la_da) values ('figurita', 26, 'servidor'), ('haba', 27, 'servidor');

-- Hoy es el día de Reyes
create function privado.es_reyes() returns boolean
language sql stable
set search_path = ''
as $$
	select now() >= timestamptz '2027-01-06 00:00 Europe/Madrid' and now() < timestamptz '2027-01-07 00:00 Europe/Madrid'
$$;

-- Lo que le salió en el roscón: {premio: 'figurita' | 'haba' | null}. Error: 'sesion'.
create function public.mi_roscon(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	return jsonb_build_object('premio', (select r.premio from public.roscon r where r.invitado_id = quien));
end;
$$;

-- Corta su porción (una vez). Una de cada cuatro lleva el haba; el resto, la figurita. Con la porción, su pegatina y
-- la carta «Reyes», ya vistas (el navegador las enseña al momento). Si ya la había cortado, devuelve la misma.
-- Devuelve {premio, nuevo}. Errores: 'sesion', 'fecha'.
create function public.cortar_roscon(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	ya text;
	premio text;
begin
	select r.premio into ya from public.roscon r where r.invitado_id = quien;
	if ya is not null then
		return jsonb_build_object('premio', ya, 'nuevo', false);
	end if;
	if not privado.es_reyes() then
		raise exception 'fecha' using errcode = 'P0001';
	end if;
	premio := case when random() < 0.25 then 'haba' else 'figurita' end;
	insert into public.roscon (invitado_id, premio) values (quien, premio) on conflict (invitado_id) do nothing;
	-- Si a la vez se ha cortado otra (dos pestañas), vale la primera
	select r.premio into premio from public.roscon r where r.invitado_id = quien;
	perform privado.dar_pegatina(quien, premio);
	perform privado.dar_acabado(quien, 'reyes');
	update public.invitado_pegatinas ip set vista_en = now() where ip.invitado_id = quien and ip.pegatina = premio and ip.vista_en is null;
	update public.invitado_acabados ia set visto_en = now() where ia.invitado_id = quien and ia.acabado = 'reyes' and ia.visto_en is null;
	return jsonb_build_object('premio', premio, 'nuevo', true);
end;
$$;

-- Admin: a quién le ha salido qué, los últimos arriba. [{nombre, apodo, premio, en}]. Errores: 'sesion', 'no-admin'.
create function public.admin_roscon(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	return coalesce((
		select jsonb_agg(jsonb_build_object('nombre', i.nombre, 'apodo', i.apodo, 'premio', r.premio, 'en', r.en) order by r.en desc)
		from public.roscon r join public.invitados i on i.id = r.invitado_id
	), '[]'::jsonb);
end;
$$;

-- Supabase da EXECUTE a anon en cada función nueva: se quita y se da explícitamente.
revoke all on function privado.es_reyes() from public, anon, authenticated;
revoke all on function public.mi_roscon(text), public.cortar_roscon(text), public.admin_roscon(text) from public, anon, authenticated;
grant execute on function public.mi_roscon(text), public.cortar_roscon(text), public.admin_roscon(text) to anon, authenticated;
