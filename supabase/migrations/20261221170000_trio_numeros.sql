-- El trío deja de ser los cromos 1, 2 y 3: Pencho es el 1, Juan el 67 y Fran el 73 (como en src/data/trio.json).
-- El resto de invitados va con números al azar.

-- Cuál de los tres es ese invitado, por su número de cromo. Null si no es del trío.
create or replace function privado.persona_del_trio(quien uuid) returns text
language sql stable
set search_path = ''
as $$
	select case i.numero when 1 then 'pencho' when 67 then 'juan' when 73 then 'fran' end
	from public.invitados i
	where i.id = quien and i.especial
$$;
