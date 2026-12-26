-- Aviso en Tuenti: «🔔 Marta te ha mencionado». Arriba del perfil salen las menciones sin ver; al tocar una se va a
-- ese estado o a esa foto, y deja de salir. Va sobre 20261226230000_menciones.sql.
-- Contrato con el navegador: src/components/fotos/datos.ts (misMenciones, mencionesVistas)

-- Cuándo la vio la persona mencionada. Null: todavía no.
alter table public.fiesta_menciones add column vista_en timestamptz;
create index fiesta_menciones_sin_ver_idx on public.fiesta_menciones (invitado_id) where vista_en is null;

-- Sus menciones sin ver, de la más nueva a la más antigua (las 20 últimas): quién, qué escribió y dónde. Solo las de
-- estados y comentarios que siguen a la vista, y no las suyas propias.
-- `estado`: el estado donde está (el propio, o el del comentario); `foto`: si es un comentario en una foto.
-- Error: 'sesion'.
create function public.mis_menciones(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	return coalesce((
		select jsonb_agg(jsonb_build_object(
			'id', x.id,
			'autor', privado.cromo(a),
			'texto', x.texto,
			'estado', x.estado,
			'foto', x.foto,
			'creada', x.creada_en
		) order by x.creada_en desc, x.id desc)
		from (
			select m.id, m.puesta_por, m.creada_en,
				coalesce(e.texto, c.texto) as texto,
				coalesce(m.estado_id, c.estado_id) as estado,
				c.foto_id as foto
			from public.fiesta_menciones m
			left join public.fiesta_estados e on e.id = m.estado_id
			left join public.fiesta_comentarios c on c.id = m.comentario_id
			left join public.fiesta_estados ce on ce.id = c.estado_id
			left join public.fiesta_fotos cf on cf.id = c.foto_id
			where m.invitado_id = quien and m.vista_en is null and m.puesta_por <> quien
				and (e.visible or (c.visible and (ce.visible or cf.visible)))
			order by m.creada_en desc, m.id desc
			limit 20
		) x
		join public.invitados a on a.id = x.puesta_por and a.visible
	), '[]'::jsonb);
end;
$$;

-- Ya las ha visto: las de `ids` o, sin ids, todas las suyas. Error: 'sesion'.
create function public.menciones_vistas(clave text, ids bigint[] default null) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	update public.fiesta_menciones m set vista_en = now()
	where m.invitado_id = quien and m.vista_en is null
		and (menciones_vistas.ids is null or m.id = any (menciones_vistas.ids));
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on function public.mis_menciones(text), public.menciones_vistas(text, bigint[]) from public, anon, authenticated;
grant execute on function public.mis_menciones(text), public.menciones_vistas(text, bigint[]) to anon, authenticated;
