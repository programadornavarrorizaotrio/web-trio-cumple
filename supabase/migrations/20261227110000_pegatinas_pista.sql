-- Las pegatinas secretas que faltan se ven apagadas: el dibujo sirve de pista. Para eso las ocultas llevan también su
-- `id`. Lo demás, igual que en 20261226180000_premios_rango.sql. Error: 'sesion'.
-- Contrato con el navegador: `CasillaPegatina` en src/components/cromos/pegatinas.ts
create or replace function public.mis_pegatinas(clave text) returns jsonb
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
			case when ip.pegatina is null then jsonb_strip_nulls(jsonb_build_object('oculta', true, 'id', p.id, 'rango', p.rango))
			else jsonb_build_object('id', p.id, 'nueva', ip.vista_en is null, 'hueco', ip.hueco) end
			order by p.orden)
		from public.pegatinas p
		left join public.invitado_pegatinas ip on ip.pegatina = p.id and ip.invitado_id = quien
	);
end;
$$;
