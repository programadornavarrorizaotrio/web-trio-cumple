-- «Calendario» del admin: qué se va a lanzar en la web cada día. Solo lo ven los organizadores y solo es para
-- planificar: apuntar algo aquí no lo publica ni lo programa.
-- Contrato con el navegador: src/components/admin/datos.ts (lanzamientos).

create table public.lanzamientos (
	id bigint generated always as identity primary key,
	dia date not null,
	-- Hora de Madrid. Null: sin hora decidida.
	hora time,
	titulo text not null check (length(trim(titulo)) between 1 and 80),
	detalle text check (length(detalle) <= 500),
	-- Quién lo apuntó
	invitado_id uuid references public.invitados (id) on delete set null,
	creado_en timestamptz not null default now(),
	-- Cuándo se dio por lanzado. Null: pendiente.
	lanzado_en timestamptz
);
create index lanzamientos_dia on public.lanzamientos (dia);
alter table public.lanzamientos enable row level security;
revoke all on public.lanzamientos from anon, authenticated;

-- Todos, por día; dentro del día, primero los que tienen hora
-- [{id, dia: 'YYYY-MM-DD', hora: 'HH:MM' | null, titulo, detalle, autor, mio, lanzado}]
create function public.admin_lanzamientos(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	admin uuid := privado.admin_de_clave(clave);
begin
	return coalesce((
		select jsonb_agg(jsonb_build_object(
			'id', l.id, 'dia', l.dia, 'hora', to_char(l.hora, 'HH24:MI'), 'titulo', l.titulo, 'detalle', l.detalle,
			'autor', coalesce(i.apodo, i.nombre), 'mio', l.invitado_id is not distinct from admin,
			'lanzado', l.lanzado_en is not null
		) order by l.dia, l.hora nulls last, l.id)
		from public.lanzamientos l
		left join public.invitados i on i.id = l.invitado_id
	), '[]'::jsonb);
end;
$$;

-- Apunta uno nuevo (lanzamiento null) o cambia uno que ya está. Errores: 'datos', 'no-existe'.
create function public.admin_guardar_lanzamiento(clave text, lanzamiento bigint, dia date, hora time, titulo text, detalle text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	admin uuid := privado.admin_de_clave(clave);
	v_titulo text := trim(coalesce(admin_guardar_lanzamiento.titulo, ''));
	v_detalle text := nullif(trim(coalesce(admin_guardar_lanzamiento.detalle, '')), '');
begin
	if admin_guardar_lanzamiento.dia is null or length(v_titulo) not between 1 and 80 or length(v_detalle) > 500 then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	if admin_guardar_lanzamiento.lanzamiento is null then
		insert into public.lanzamientos (dia, hora, titulo, detalle, invitado_id)
		values (admin_guardar_lanzamiento.dia, admin_guardar_lanzamiento.hora, v_titulo, v_detalle, admin);
		return;
	end if;
	update public.lanzamientos l
	set dia = admin_guardar_lanzamiento.dia, hora = admin_guardar_lanzamiento.hora, titulo = v_titulo, detalle = v_detalle
	where l.id = admin_guardar_lanzamiento.lanzamiento;
	if not found then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
end;
$$;

-- Lo da por lanzado (o lo vuelve a dejar pendiente). Error: 'no-existe'.
create function public.admin_lanzamiento_lanzado(clave text, lanzamiento bigint, lanzado boolean) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	update public.lanzamientos l
	set lanzado_en = case when admin_lanzamiento_lanzado.lanzado then coalesce(l.lanzado_en, now()) end
	where l.id = admin_lanzamiento_lanzado.lanzamiento;
	if not found then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
end;
$$;

-- Lo borra. Error: 'no-existe'.
create function public.admin_borrar_lanzamiento(clave text, lanzamiento bigint) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	admin uuid := privado.admin_de_clave(clave);
	borrado public.lanzamientos;
begin
	delete from public.lanzamientos l where l.id = admin_borrar_lanzamiento.lanzamiento returning l.* into borrado;
	if not found then
		raise exception 'no-existe' using errcode = 'P0001';
	end if;
	perform privado.apuntar(admin, 'lanzamiento-borrado', jsonb_build_object('id', borrado.id, 'dia', borrado.dia, 'titulo', borrado.titulo));
end;
$$;

revoke all on function
	public.admin_lanzamientos(text), public.admin_guardar_lanzamiento(text, bigint, date, time, text, text),
	public.admin_lanzamiento_lanzado(text, bigint, boolean), public.admin_borrar_lanzamiento(text, bigint)
	from public, anon, authenticated;
grant execute on function
	public.admin_lanzamientos(text), public.admin_guardar_lanzamiento(text, bigint, date, time, text, text),
	public.admin_lanzamiento_lanzado(text, bigint, boolean), public.admin_borrar_lanzamiento(text, bigint)
	to anon, authenticated;
