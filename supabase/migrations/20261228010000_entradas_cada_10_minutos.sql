-- Entradas a la web: una entrada nueva cuenta si han pasado 10 minutos desde la anterior (antes, 30).
-- Volver desde WhatsApp al rato ya es otra visita. Recargar o cambiar de página sigue sin contar.
-- Con esto, la pegatina «Enganchado» (11 entradas en un día) pide más de hora y media volviendo a la web.
-- Va con src/components/cromos/racha.ts (ENTRE_ENTRADAS), que espera lo mismo antes de preguntar.

create or replace function privado.minutos_entre_entradas() returns integer
language sql immutable
set search_path = ''
as $$ select 10 $$;

revoke all on function privado.minutos_entre_entradas() from public, anon, authenticated;
