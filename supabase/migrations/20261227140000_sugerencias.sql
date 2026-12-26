-- Buzón de sugerencias: cualquier invitado registrado escribe una idea o una queja desde enriquIA (el chat de la
-- rana) y los organizadores las leen en /admin, en Inicio → Sugerencias. La primera le da la pegatina «Buzón».
-- Contrato con el navegador: src/components/common/sugerencias.ts y src/components/admin/sugerencias.ts

create table public.sugerencias (
	id bigint generated always as identity primary key,
	invitado_id uuid not null references public.invitados (id) on delete cascade,
	texto text not null check (length(trim(texto)) between 1 and 500),
	creada_en timestamptz not null default now(),
	-- Cuándo la marcó un admin como leída. Null: sin leer.
	leida_en timestamptz
);
create index sugerencias_invitado_idx on public.sugerencias (invitado_id, creada_en);
alter table public.sugerencias enable row level security;

-- Pegatina «Buzón»: por la primera sugerencia (después de los disparadores de pegatinas: así los admins la reciben)
insert into public.pegatinas (id, orden, la_da) values ('buzon', 15, 'servidor');

-- ───────────────────────── RPC del invitado ─────────────────────────

-- Manda una sugerencia. Devuelve true si es la primera (y entonces le da la pegatina «Buzón»). Máximo 10 por hora.
-- Errores: 'sesion', 'datos' (vacía o de más de 500), 'demasiados'.
create function public.enviar_sugerencia(clave text, texto text) returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	t text := trim(coalesce(enviar_sugerencia.texto, ''));
begin
	if length(t) not between 1 and 500 then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	if (select count(*) from public.sugerencias s where s.invitado_id = quien and s.creada_en > now() - interval '1 hour') >= 10 then
		raise exception 'demasiados' using errcode = 'P0001';
	end if;
	insert into public.sugerencias (invitado_id, texto) values (quien, t);
	return privado.dar_pegatina(quien, 'buzon');
end;
$$;

-- ───────────────────────── RPC de admin ─────────────────────────

-- Todas, primero las sin leer y de la más nueva a la más antigua. Errores: 'sesion', 'no-admin'.
create function public.admin_sugerencias(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	return coalesce((
		select jsonb_agg(jsonb_build_object(
			'id', s.id, 'texto', s.texto, 'autor', i.nombre, 'apodo', i.apodo,
			'creada', s.creada_en, 'leida', s.leida_en is not null
		) order by s.leida_en is not null, s.id desc)
		from public.sugerencias s
		join public.invitados i on i.id = s.invitado_id
	), '[]'::jsonb);
end;
$$;

-- Marca (o desmarca) una como leída. Error: 'no-existe'.
create function public.admin_sugerencia_leida(clave text, sugerencia bigint, leida boolean) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	admin uuid := privado.admin_de_clave(clave);
begin
	update public.sugerencias s
	set leida_en = case when admin_sugerencia_leida.leida then coalesce(s.leida_en, now()) end
	where s.id = admin_sugerencia_leida.sugerencia;
	if not found then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
	perform privado.apuntar(admin, 'sugerencia-leida', jsonb_build_object('id', admin_sugerencia_leida.sugerencia, 'leida', admin_sugerencia_leida.leida));
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on public.sugerencias from anon, authenticated;
revoke all on function public.enviar_sugerencia(text, text), public.admin_sugerencias(text), public.admin_sugerencia_leida(text, bigint, boolean)
	from public, anon, authenticated;
grant execute on function public.enviar_sugerencia(text, text), public.admin_sugerencias(text), public.admin_sugerencia_leida(text, bigint, boolean)
	to anon, authenticated;
