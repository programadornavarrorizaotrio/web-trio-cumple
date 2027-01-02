-- Contadores: se apunta lo que hace cada uno y que no quedaba en ningún sitio (caídas de Enrique, scratch, bailes del
-- trío, insultos a enriquIA, marcas de los minijuegos), para poder dar premios más adelante a quien ya lo haya hecho.
-- Las partidas, el casino y Tuenti ya estaban guardados: `privado.v_logros` lo junta todo, una fila por logro e invitado.
-- Para dar algo: select invitado_id from privado.v_logros where logro = 'partidas' and veces >= 1;
-- Contrato con el navegador: src/components/cromos/contadores.ts

create table if not exists public.contadores (
	invitado_id uuid not null references public.invitados (id) on delete cascade,
	cosa text not null,
	dia date not null,
	veces integer not null default 0 check (veces >= 0),
	-- La mejor marca del día, en lo que la tiene: caídas seguidas, segundos de scratch, torres pasadas…
	mejor integer check (mejor >= 0),
	ultima_en timestamptz not null default now(),
	primary key (invitado_id, cosa, dia)
);
alter table public.contadores enable row level security;
revoke all on public.contadores from anon, authenticated;

-- Lo que le dicen a enriquIA cuando la insultan o le hablan en inglés. El resto de la conversación no llega a la base.
create table if not exists public.enriquia_mensajes (
	id bigint generated always as identity primary key,
	invitado_id uuid not null references public.invitados (id) on delete cascade,
	tipo text not null check (tipo in ('insulto', 'ingles')),
	texto text not null check (length(texto) between 1 and 300),
	creado_en timestamptz not null default now()
);
create index if not exists enriquia_mensajes_invitado on public.enriquia_mensajes (invitado_id);
alter table public.enriquia_mensajes enable row level security;
revoke all on public.enriquia_mensajes from anon, authenticated;

-- Qué se puede apuntar desde el navegador y cuántas veces al día como mucho. Null: no existe.
create or replace function privado.contador_tope(cosa text) returns integer
language sql immutable
set search_path = ''
as $$
	select case
		when cosa in ('caida', 'scratch', 'baile', 'insulto', 'ingles') then 1000
		when cosa in ('marca-memory-cromos', 'marca-golpea-rana', 'marca-adivina-cromo', 'marca-conga-catan', 'marca-rana-voladora') then 50
	end
$$;

-- Apunta una vez más, con su marca si la tiene. El texto solo se guarda en los insultos y el inglés, y como mucho 100
-- al día de cada uno. Lo que no conoce lo ignora: una web más nueva que la base no da error.
-- Errores: 'sesion'.
drop function if exists public.contar(text, text, integer);
create or replace function public.contar(clave text, cosa text, marca integer default null, texto text default null) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	tope integer := privado.contador_tope(cosa);
	-- Sin marca, null (`greatest` se salta los null y daría 0)
	m integer := case when marca is not null then least(greatest(marca, 0), 100000) end;
	dicho text := left(trim(contar.texto), 300);
	van integer;
begin
	if tope is null then
		return;
	end if;
	insert into public.contadores as c (invitado_id, cosa, dia, veces, mejor)
	values (quien, contar.cosa, privado.hoy(), 1, m)
	on conflict on constraint contadores_pkey do update
	set veces = least(c.veces + 1, tope), mejor = greatest(c.mejor, excluded.mejor), ultima_en = now()
	returning c.veces into van;

	if contar.cosa in ('insulto', 'ingles') and dicho <> '' and van <= 100 then
		insert into public.enriquia_mensajes (invitado_id, tipo, texto) values (quien, contar.cosa, dicho);
	end if;
end;
$$;

-- Lo de antes de contar no se guardó. Lo que sí se sabe es un mínimo: 3 caídas quien tiene la carta Empapada y 6 quien
-- tiene la pegatina Pesado (los admins las tienen todas de regalo: no cuentan). Se apunta aparte y solo la primera vez.
insert into public.contadores (invitado_id, cosa, dia, veces)
select i.id, 'caida-antes', privado.hoy(),
	case when exists (select 1 from public.invitado_pegatinas p where p.invitado_id = i.id and p.pegatina = 'pesado') then 6 else 3 end
from public.invitados i
where i.rol <> 'admin'
	and (exists (select 1 from public.invitado_pegatinas p where p.invitado_id = i.id and p.pegatina = 'pesado')
		or exists (select 1 from public.invitado_acabados a where a.invitado_id = i.id and a.acabado = 'empapado'))
	and not exists (select 1 from public.contadores c where c.cosa in ('caida', 'caida-antes'))
on conflict do nothing;

-- Todo lo que se puede contar de cada uno. `veces`: cuántas; `mejor`: su mejor marca (null si no tiene).
create or replace view privado.v_logros as
select c.cosa as logro, c.invitado_id, sum(c.veces)::integer as veces, max(c.mejor) as mejor, max(c.ultima_en) as ultima
from public.contadores c group by 1, 2
-- Tuenti (lo que se borra deja de contar)
union all
select 'tuenti-mensajes', x.invitado_id, count(*)::integer, null, max(x.creada_en)
from (select e.invitado_id, e.creada_en from public.fiesta_estados e where e.visible
	union all select k.invitado_id, k.creada_en from public.fiesta_comentarios k where k.visible) x group by 2
union all
select 'tuenti-fotos', f.invitado_id, count(*)::integer, null, max(f.creada_en) from public.fiesta_fotos f where f.visible group by 2
union all
select 'tuenti-etiquetas', t.puesta_por, count(*)::integer, null, max(t.creada_en) from public.fiesta_etiquetas t where t.puesta_por is not null group by 2
union all
select 'tuenti-menciones', m.puesta_por, count(*)::integer, null, max(m.creada_en) from public.fiesta_menciones m where m.puesta_por is not null group by 2
-- Minijuegos de la liga: partidas, y las que llegan al máximo de LP
union all
select 'partidas', m.invitado_id, count(*)::integer, max(m.puntos), max(m.created_at) from public.liga_movimientos m where m.tipo = 'partida' group by 2
union all
select 'perfecta-' || m.minijuego, m.invitado_id, count(*)::integer, null, max(m.created_at)
from public.liga_movimientos m join public.minijuegos j on j.id = m.minijuego
where m.tipo = 'partida' and j.max_puntos > 0 and m.puntos >= j.max_puntos group by 1, 2
union all
select 'wordle-acertados', m.invitado_id, count(*)::integer, null, max(m.created_at)
from public.liga_movimientos m where m.tipo = 'partida' and m.minijuego = 'wordle-trio' and m.puntos > 0 group by 2
union all
select 'diablillo', t.invitado_id, count(*)::integer, null, max(t.created_at) from public.liga_tiradas t where t.resultado = 'diablo' group by 2
-- Casino
union all
select 'blackjack', c.invitado_id, count(*)::integer, null, max(c.created_at) from public.casino_manos c where c.estado = 'terminada' group by 2
union all
select 'veintiuno', c.invitado_id, count(*)::integer, null, max(c.terminada_en)
from public.casino_manos c where c.estado = 'terminada' and privado.valor_mano(c.jugador) = 21 group by 2
union all
select 'ruleta', m.invitado_id, count(*)::integer, null, max(m.created_at) from public.liga_movimientos m where m.tipo = 'casino' and m.minijuego = 'ruleta-casino' group by 2
union all
select 'ruleta-pleno', m.invitado_id, count(*)::integer, null, max(m.created_at)
from public.liga_movimientos m where m.tipo = 'casino' and m.minijuego = 'ruleta-casino' and m.detalle ->> 'apuesta' = 'numero' and m.puntos > 0 group by 2
union all
select 'tragaperras', m.invitado_id, count(*)::integer, null, max(m.created_at) from public.liga_movimientos m where m.tipo = 'casino' and m.minijuego = 'tragaperras' group by 2
union all
select 'tragaperras-premio', m.invitado_id, count(*)::integer, null, max(m.created_at)
from public.liga_movimientos m where m.tipo = 'casino' and m.minijuego = 'tragaperras' and m.puntos > 0 group by 2
-- Lo demás
union all
select 'canciones', c.invitado_id, count(*)::integer, null, max(c.created_at) from public.canciones_propuestas c group by 2
union all
select 'sugerencias', s.invitado_id, count(*)::integer, null, max(s.creada_en) from public.sugerencias s group by 2
union all
select 'regalos', r.de, count(*)::integer, null, max(r.creado_en) from public.regalos r group by 2;

-- Para /admin → Contadores: {desde, logros: {<logro>: [{id, nombre, apodo, admin, veces, mejor, ultima}]}}, de más a menos.
-- y mensajes: {insulto | ingles: [{id, texto, en}]}, los 500 últimos de cada, del más nuevo al más viejo (id: el invitado).
-- `desde`: cuándo se empezó a contar lo nuevo (null: aún nada). Errores: 'sesion', 'no-admin'.
create or replace function public.admin_contadores(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.admin_de_clave(clave);
	return jsonb_build_object(
		'desde', (select min(c.dia) from public.contadores c),
		'logros', coalesce((
			select jsonb_object_agg(x.logro, x.gente) from (
				select v.logro, jsonb_agg(jsonb_build_object(
					'id', i.id, 'nombre', i.nombre, 'apodo', i.apodo, 'admin', i.rol = 'admin',
					'veces', v.veces, 'mejor', v.mejor, 'ultima', v.ultima
				) order by v.veces desc, i.nombre) as gente
				from privado.v_logros v
				join public.invitados i on i.id = v.invitado_id
				group by v.logro
			) x
		), '{}'::jsonb),
		'mensajes', coalesce((
			select jsonb_object_agg(t.tipo, t.lista) from (
				select m.tipo, jsonb_agg(jsonb_build_object('id', m.invitado_id, 'texto', m.texto, 'en', m.creado_en) order by m.id desc) as lista
				from (select e.*, row_number() over (partition by e.tipo order by e.id desc) as n from public.enriquia_mensajes e) m
				where m.n <= 500
				group by m.tipo
			) t
		), '{}'::jsonb)
	);
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

revoke all on privado.v_logros from public, anon, authenticated;
revoke all on function privado.contador_tope(text) from public, anon, authenticated;
revoke all on function public.contar(text, text, integer, text), public.admin_contadores(text) from public, anon, authenticated;
grant execute on function public.contar(text, text, integer, text), public.admin_contadores(text) to anon, authenticated;
