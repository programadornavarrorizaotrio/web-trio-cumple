-- Carta dúo: sin foto de los dos, cada uno puede cuadrar la suya de siempre en su mitad (moverla y acercarla).
-- Va en `datos.encuadres`: [[x, y, zoom], [x, y, zoom]] (el de menor número delante), que se propone y se acepta como
-- lo demás (20261228140000_carta_duo_propuestas.sql). Aquí solo cambia la comprobación de `datos`.
-- Contrato con el navegador: src/components/cromos/cartaDoble.ts (EncuadreMitad) y editarDuo.ts.

create or replace function privado.carta_duo_valida(c jsonb) returns boolean
language plpgsql immutable
set search_path = ''
as $$
declare
	tipos constant text[] := array['planta', 'fuego', 'agua', 'rayo', 'psiquico', 'lucha', 'oscuridad', 'metalico', 'dragon', 'incoloro'];
	textos constant jsonb := '{"habilidad": 24, "habilidadTexto": 110, "ataque": 24, "ataqueTexto": 110, "regla": 30, "reglaTexto": 110}';
	numeros constant jsonb := '{"ps": [10, 999], "dano": [0, 999]}';
	clave text;
	valor jsonb;
begin
	if jsonb_typeof(c) <> 'object' then
		return false;
	end if;
	for clave, valor in select * from jsonb_each(c) loop
		if textos ? clave then
			if jsonb_typeof(valor) <> 'string' or length(trim(valor #>> '{}')) not between 1 and (textos ->> clave)::integer then
				return false;
			end if;
		elsif numeros ? clave then
			if jsonb_typeof(valor) <> 'number'
				or (valor #>> '{}')::numeric not between (numeros -> clave ->> 0)::numeric and (numeros -> clave ->> 1)::numeric
				or (valor #>> '{}')::numeric <> trunc((valor #>> '{}')::numeric) then
				return false;
			end if;
		elsif clave = 'encuadres' then
			-- [[x, y, zoom], [x, y, zoom]]: x e y de 0 a 100, zoom de 1 a 3
			if jsonb_typeof(valor) <> 'array' or jsonb_array_length(valor) <> 2
				or exists (
					select 1 from jsonb_array_elements(valor) e
					where jsonb_typeof(e) <> 'array' or jsonb_array_length(e) <> 3
						or exists (
							select 1 from jsonb_array_elements(e) with ordinality as n (v, i)
							where jsonb_typeof(v) <> 'number'
								or (n.i < 3 and (v #>> '{}')::numeric not between 0 and 100)
								or (n.i = 3 and (v #>> '{}')::numeric not between 1 and 3)
						)
				) then
				return false;
			end if;
		elsif clave = 'tipos' then
			if jsonb_typeof(valor) <> 'array' or jsonb_array_length(valor) <> 2
				or exists (select 1 from jsonb_array_elements(valor) e where jsonb_typeof(e) <> 'string' or not (e #>> '{}') = any (tipos)) then
				return false;
			end if;
		else
			return false;
		end if;
	end loop;
	return true;
end;
$$;

revoke all on function privado.carta_duo_valida(jsonb) from public, anon, authenticated;
