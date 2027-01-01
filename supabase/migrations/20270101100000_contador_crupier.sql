-- Contadores nuevos del casino: cuántas veces ha hecho blackjack el crupier, cuántas ha salido el 67 en la ruleta y cuántas
-- el premio gordo de la tragaperras. Salen de las jugadas ya guardadas, así que cuentan también las de antes. Es la vista de
-- 20261231200000_contador_ruinas.sql con los bloques 'crupier-blackjack', 'ruleta-67' y 'tragaperras-gordo' añadidos.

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
-- Las veces que el crupier le ha sacado blackjack (21 con dos cartas), también si él tenía otro
union all
select 'crupier-blackjack', c.invitado_id, count(*)::integer, null, max(c.terminada_en)
from public.casino_manos c where c.estado = 'terminada' and privado.es_blackjack(c.banca) group by 2
union all
select 'ruleta', m.invitado_id, count(*)::integer, null, max(m.created_at) from public.liga_movimientos m where m.tipo = 'casino' and m.minijuego = 'ruleta-casino' group by 2
union all
select 'ruleta-pleno', m.invitado_id, count(*)::integer, null, max(m.created_at)
from public.liga_movimientos m where m.tipo = 'casino' and m.minijuego = 'ruleta-casino' and m.detalle ->> 'apuesta' = 'numero' and m.puntos > 0 group by 2
-- Las veces que ha salido el 67 (la casilla de la banca), apostara a lo que apostara
union all
select 'ruleta-67', m.invitado_id, count(*)::integer, null, max(m.created_at)
from public.liga_movimientos m where m.tipo = 'casino' and m.minijuego = 'ruleta-casino' and m.detalle ->> 'casilla' = '67' group by 2
union all
select 'tragaperras', m.invitado_id, count(*)::integer, null, max(m.created_at) from public.liga_movimientos m where m.tipo = 'casino' and m.minijuego = 'tragaperras' group by 2
union all
select 'tragaperras-premio', m.invitado_id, count(*)::integer, null, max(m.created_at)
from public.liga_movimientos m where m.tipo = 'casino' and m.minijuego = 'tragaperras' and m.puntos > 0 group by 2
-- El premio gordo: los tres 67 (`mejor`: lo más que ha ganado con uno)
union all
select 'tragaperras-gordo', m.invitado_id, count(*)::integer, max(m.puntos), max(m.created_at)
from public.liga_movimientos m where m.tipo = 'casino' and m.minijuego = 'tragaperras' and m.detalle -> 'rodillos' = '["67", "67", "67"]'::jsonb group by 2
-- Arruinarse: perder en el casino y quedarse a cero (`mejor`: los LP que se fueron en esa última apuesta). En el blackjack
-- la apuesta se descuenta al repartir, así que solo cuenta si la mano acabó perdida.
union all
select 'ruina', r.invitado_id, count(*)::integer, max(-r.puntos), max(coalesce(c.terminada_en, r.created_at))
from (
	select m.*, sum(m.puntos) over (partition by m.invitado_id order by m.id) as quedan
	from public.liga_movimientos m
) r
left join public.casino_manos c on r.minijuego = 'blackjack' and c.id::text = r.detalle ->> 'mano'
where r.tipo = 'casino' and r.puntos < 0 and r.quedan <= 0 and (r.minijuego <> 'blackjack' or c.neto < 0)
group by 2
-- Lo demás
union all
select 'canciones', c.invitado_id, count(*)::integer, null, max(c.created_at) from public.canciones_propuestas c group by 2
union all
select 'sugerencias', s.invitado_id, count(*)::integer, null, max(s.creada_en) from public.sugerencias s group by 2
union all
select 'regalos', r.de, count(*)::integer, null, max(r.creado_en) from public.regalos r group by 2;

revoke all on privado.v_logros from public, anon, authenticated;
