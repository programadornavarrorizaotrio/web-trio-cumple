-- Fotos de la fiesta (/fotos): cada invitado sube fotos con un pie y las ve todo el mundo en el muro.
-- Contrato con el navegador: src/components/fotos/datos.ts
--
-- La subida es la misma que la de la foto del cromo (20261120100000_fotos_cromo.sql), con su propio bucket,
-- reservas y límite, para que subir muchas fotos de la fiesta no gaste las de cromo:
--   1. `pedir_subida_fiesta(clave)` reserva una ruta aleatoria de un solo uso, válida 10 min.
--   2. El navegador sube la imagen (ya reducida en el móvil) a `fiesta/<ruta>`. La política de Storage solo deja
--      insertar en rutas reservadas, sin usar y sin caducar; el bucket solo acepta imágenes de hasta 2 MB.
--   3. `publicar_foto(clave, ruta, descripcion)` comprueba que el archivo está subido, gasta la reserva y la
--      pone en el muro.
-- Borrar una foto la oculta (`visible = false`): el archivo se queda en el bucket, igual que con los cromos.
-- Bucket público de lectura, con nombres aleatorios: la lista de fotos solo sale por `listar_fotos`, con sesión.
--
-- Plazo: ajuste `fotos_plazo` = {"desde": iso | null, "hasta": iso | null}. Sin ajuste o con los dos a null, abierto
-- siempre (de momento la web lo enseña siempre abierto). Para fijarlo, desde el panel:
--   insert into ajustes (clave, valor) values ('fotos_plazo', '{"desde": "2027-02-27T16:00:00+01:00", "hasta": "2027-03-07T23:59:00+01:00"}')
--   on conflict (clave) do update set valor = excluded.valor, updated_at = now();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fiesta', 'fiesta', true, 2097152, array['image/jpeg', 'image/webp'])
on conflict (id) do nothing;

-- ───────────────────────── Tablas ─────────────────────────

create table public.fiesta_fotos (
	id bigint generated always as identity primary key,
	invitado_id uuid not null references public.invitados (id) on delete cascade,
	-- Nombre del archivo en el bucket `fiesta`
	ruta text not null unique,
	descripcion text not null default '' check (length(descripcion) <= 140),
	-- Para ocultarla sin borrar el archivo (la borra su autor o un admin)
	visible boolean not null default true,
	creada_en timestamptz not null default now()
);
create index fiesta_fotos_muro_idx on public.fiesta_fotos (creada_en desc) where visible;

create table public.fiesta_subidas (
	ruta text primary key,
	invitado_id uuid not null references public.invitados (id) on delete cascade,
	creada_en timestamptz not null default now(),
	caduca_en timestamptz not null,
	usada_en timestamptz
);
create index fiesta_subidas_invitado_idx on public.fiesta_subidas (invitado_id, creada_en);

alter table public.fiesta_fotos enable row level security;
alter table public.fiesta_subidas enable row level security;

-- ───────────────────────── Funciones internas ─────────────────────────

-- Lanza 'cerrado' si hoy no se pueden subir fotos
create function privado.exigir_fotos_abiertas() returns void
language plpgsql stable
set search_path = ''
as $$
declare
	plazo jsonb := privado.ajuste('fotos_plazo');
begin
	if (plazo ->> 'desde') is not null and now() < (plazo ->> 'desde')::timestamptz
		or (plazo ->> 'hasta') is not null and now() > (plazo ->> 'hasta')::timestamptz then
		raise exception 'cerrado' using errcode = 'P0001';
	end if;
end;
$$;

-- Una foto tal y como la pinta el muro. `ruta` es el archivo en `fiesta`; `autor` es su cromo (nombre y foto
-- que el invitado puede cambiar). Las URL las construye el navegador.
create function privado.foto_fiesta(f public.fiesta_fotos) returns jsonb
language sql stable
set search_path = ''
as $$
	select jsonb_build_object(
		'id', f.id,
		'ruta', f.ruta,
		'descripcion', f.descripcion,
		'creada', f.creada_en,
		'autor', privado.cromo(i)
	)
	from public.invitados i
	where i.id = f.invitado_id
$$;

-- La usa la política de Storage con el rol del navegador (anon): por eso está en `public`. Solo responde sí/no
-- para una ruta concreta, que es aleatoria e imposible de adivinar.
create function public.foto_fiesta_permitida(ruta text) returns boolean
language sql stable security definer
set search_path = ''
as $$
	select exists (
		select 1 from public.fiesta_subidas s
		where s.ruta = foto_fiesta_permitida.ruta and s.usada_en is null and s.caduca_en > now()
	)
$$;

create policy "Subir fotos de la fiesta con una reserva" on storage.objects
for insert to anon, authenticated
with check (bucket_id = 'fiesta' and public.foto_fiesta_permitida(name));

-- ───────────────────────── RPC ─────────────────────────

-- Devuelve {ruta}. Máximo 60 por hora. Errores: 'sesion', 'cerrado', 'demasiados'.
create function public.pedir_subida_fiesta(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	ruta text := encode(extensions.gen_random_bytes(16), 'hex') || '.jpg';
begin
	perform privado.exigir_fotos_abiertas();
	if (select count(*) from public.fiesta_subidas s where s.invitado_id = quien and s.creada_en > now() - interval '1 hour') >= 60 then
		raise exception 'demasiados' using errcode = 'P0001';
	end if;
	insert into public.fiesta_subidas (ruta, invitado_id, caduca_en) values (ruta, quien, now() + interval '10 minutes');
	return jsonb_build_object('ruta', ruta);
end;
$$;

-- Pone en el muro una foto ya subida y la devuelve. Errores: 'sesion', 'cerrado', 'datos' (descripción de más
-- de 140), 'foto' (la ruta no es suya, ya se usó, caducó o el archivo no llegó a subirse).
create function public.publicar_foto(clave text, ruta text, descripcion text default '') returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	texto text := trim(coalesce(publicar_foto.descripcion, ''));
	f public.fiesta_fotos;
begin
	perform privado.exigir_fotos_abiertas();
	if length(texto) > 140 then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	update public.fiesta_subidas s set usada_en = now()
	where s.ruta = publicar_foto.ruta and s.invitado_id = quien and s.usada_en is null
		and exists (select 1 from storage.objects o where o.bucket_id = 'fiesta' and o.name = publicar_foto.ruta);
	if not found then
		raise exception 'foto' using errcode = 'P0001';
	end if;
	insert into public.fiesta_fotos (invitado_id, ruta, descripcion) values (quien, publicar_foto.ruta, texto)
	returning * into f;
	return privado.foto_fiesta(f);
end;
$$;

-- Las fotos visibles, de la más nueva a la más antigua. Errores: 'sesion'.
create function public.listar_fotos(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.invitado_de_clave(clave);
	return coalesce((
		select jsonb_agg(privado.foto_fiesta(f) order by f.creada_en desc, f.id desc)
		from public.fiesta_fotos f
		join public.invitados i on i.id = f.invitado_id
		where f.visible and i.visible
	), '[]'::jsonb);
end;
$$;

-- Oculta una foto: solo su autor o un admin (queda apuntado). Errores: 'sesion', 'no-existe', 'no-es-tuya'.
create function public.borrar_foto(clave text, id bigint) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	f public.fiesta_fotos;
begin
	select * into f from public.fiesta_fotos x where x.id = borrar_foto.id and x.visible;
	if not found then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
	if f.invitado_id <> quien then
		if not privado.es_admin(quien) then
			raise exception 'no-es-tuya' using errcode = 'P0001';
		end if;
		perform privado.apuntar(quien, 'borrar-foto-fiesta', jsonb_build_object('foto', f.id, 'autor', f.invitado_id, 'ruta', f.ruta));
	end if;
	update public.fiesta_fotos x set visible = false where x.id = f.id;
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

-- Supabase da EXECUTE a anon en cada función nueva de `public`: se quita y se da explícitamente.
revoke all on all tables in schema public from anon, authenticated;
revoke all on function privado.exigir_fotos_abiertas(), privado.foto_fiesta(public.fiesta_fotos) from public, anon, authenticated;
revoke all on function
	public.foto_fiesta_permitida(text),
	public.pedir_subida_fiesta(text),
	public.publicar_foto(text, text, text),
	public.listar_fotos(text),
	public.borrar_foto(text, bigint)
from public, anon, authenticated;
grant execute on function
	public.foto_fiesta_permitida(text),
	public.pedir_subida_fiesta(text),
	public.publicar_foto(text, text, text),
	public.listar_fotos(text),
	public.borrar_foto(text, bigint)
to anon, authenticated;
