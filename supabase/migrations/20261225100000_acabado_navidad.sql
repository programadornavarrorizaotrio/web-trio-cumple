-- La carta «Navidad»: regalo para todos los que entran en la web el 25 de diciembre de 2026. Es un easter egg (sin
-- rango): en la colección no se ve hasta conseguirla, y no da LP. A los admins se la da el disparador de
-- 20261219161525_acabados_admins.sql.
-- Contrato con el navegador: src/components/cromos/acabados.ts (premioNavidad) y src/components/cromos/Navidad.astro

insert into public.acabados (id, orden, rango) values ('navidad', 15, null);

-- Los que ya han entrado hoy antes de que esto estuviera subido (cada RPC con clave apunta `usada_en`)
select privado.dar_acabado(s.invitado_id, 'navidad')
from (
	select distinct s.invitado_id
	from public.sesiones s
	join public.invitados i on i.id = s.invitado_id
	where i.visible and (s.usada_en at time zone 'Europe/Madrid')::date = date '2026-12-25'
) s;

-- Al entrar en cualquier página. Solo el 25 de diciembre de 2026 (hora de Madrid, la del servidor: cambiar la hora
-- del móvil no sirve). Devuelve si es la primera vez que gana la carta. Error: 'sesion'.
create function public.premio_navidad(clave text) returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if (now() at time zone 'Europe/Madrid')::date <> date '2026-12-25' then
		return false;
	end if;
	return privado.dar_acabado(quien, 'navidad');
end;
$$;

-- Supabase da EXECUTE a anon en cada función nueva de `public`: se quita y se da explícitamente.
revoke all on function public.premio_navidad(text) from public, anon, authenticated;
grant execute on function public.premio_navidad(text) to anon, authenticated;
