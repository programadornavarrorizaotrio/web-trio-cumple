-- «Semana grande»: el día 1 cuenta desde el 31 de diciembre a las 22:00, cuando empieza Año Nuevo en la web, hasta las 23:59
-- del 1 de enero (26 horas). El resto de los días, como estaban. Sustituye a la de 20261228233000_retos_ano_nuevo.sql.
create or replace function public.semana_grande(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	-- Hora de Madrid
	desde constant timestamp := '2026-12-31 22:00';
	ahora constant timestamp := now() at time zone 'Europe/Madrid';
	dias jsonb;
	nueva boolean := false;
begin
	-- Quien ya estaba dentro a las 22:00 no apunta otra entrada hasta pasados unos minutos (apuntar_entrada): se le apunta aquí
	if ahora >= desde and ahora < '2027-01-02' and not exists (
		select 1 from public.entradas e where e.invitado_id = quien and (e.en at time zone 'Europe/Madrid') >= desde
	) then
		insert into public.entradas (invitado_id) values (quien);
	end if;
	select coalesce(jsonb_agg(s.dia order by s.dia), '[]'::jsonb) into dias
	from (
		select distinct greatest((e.en at time zone 'Europe/Madrid')::date - date '2026-12-31', 1) as dia
		from public.entradas e
		where e.invitado_id = quien
			and (e.en at time zone 'Europe/Madrid') >= desde and (e.en at time zone 'Europe/Madrid') < '2027-01-08'
	) s;
	if jsonb_array_length(dias) = 7 and privado.dar_pegatina(quien, 'semana-grande') then
		nueva := true;
		update public.invitado_pegatinas ip set vista_en = now()
		where ip.invitado_id = quien and ip.pegatina = 'semana-grande' and ip.vista_en is null;
	end if;
	return jsonb_build_object('dias', dias, 'pegatina', nueva);
end;
$$;
