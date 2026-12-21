-- Cada invitado edita su carta desde Participantes: tipo, PS, habilidad, ataque, daño, debilidad… (la fase no:
-- siempre es «Básico»). Lo que no toque sale al azar (src/components/cromos/tiposCarta.ts). Se guarda tal cual en `invitados.carta`.
-- Es texto libre que ve todo el mundo: para quitarle a alguien lo que ha puesto,
--   update public.invitados set carta = null where nombre = '…';
-- Contrato con el navegador: `CartaElegida` en src/components/cromos/tiposCarta.ts y guardarCarta() en datos.ts

-- ───────────────────────── Tabla ─────────────────────────

-- Null: todo al azar
alter table public.invitados add column carta jsonb;

-- ───────────────────────── Funciones internas ─────────────────────────

-- Si la carta que manda el navegador es válida: solo los campos conocidos, con su tipo y sus límites
-- (los límites de texto son los que caben en la carta).
create function privado.carta_valida(c jsonb) returns boolean
language plpgsql immutable
set search_path = ''
as $$
declare
	tipos constant text[] := array['planta', 'fuego', 'agua', 'rayo', 'psiquico', 'lucha', 'oscuridad', 'metalico', 'dragon', 'incoloro'];
	textos constant jsonb := '{"habilidad": 24, "habilidadTexto": 130, "ataque": 22, "ilustrador": 30, "regla": 40, "reglaTexto": 110}';
	numeros constant jsonb := '{"ps": [10, 999], "dano": [0, 999], "retirada": [0, 4], "altura": [0, 9.99], "peso": [0, 999]}';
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
				or (clave in ('ps', 'dano', 'retirada') and (valor #>> '{}')::numeric <> trunc((valor #>> '{}')::numeric)) then
				return false;
			end if;
		elsif clave = 'tipo' then
			if jsonb_typeof(valor) <> 'string' or not (valor #>> '{}') = any (tipos) then
				return false;
			end if;
		elsif clave in ('debilidad', 'resistencia') then
			-- null: no tiene
			if jsonb_typeof(valor) <> 'null' and (jsonb_typeof(valor) <> 'string' or not (valor #>> '{}') = any (tipos)) then
				return false;
			end if;
		elsif clave = 'coste' then
			if jsonb_typeof(valor) <> 'array' or jsonb_array_length(valor) > 4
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

-- El cromo lleva también la carta elegida (la usan el álbum, el registro…)
create or replace function privado.cromo(i public.invitados) returns jsonb
language sql stable
set search_path = ''
as $$
	select jsonb_build_object(
		'id', i.id,
		'numero', i.numero,
		'nombre', i.nombre,
		'apodo', coalesce(i.apodo, i.nombre),
		'frase', i.frase,
		'foto', i.foto_path,
		'especial', i.especial,
		'acabado', (select ia.acabado from public.invitado_acabados ia where ia.invitado_id = i.id and ia.puesto),
		'carta', i.carta
	)
$$;

-- ───────────────────────── RPC de los invitados ─────────────────────────

-- Guarda su carta y devuelve su cromo. Null o {}: vuelve a salir todo al azar. Errores: 'sesion', 'carta'.
create function public.guardar_carta(clave text, carta jsonb) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	inv public.invitados;
begin
	if carta is not null and jsonb_typeof(carta) <> 'null' and not privado.carta_valida(carta) then
		raise exception 'carta' using errcode = 'P0001';
	end if;
	update public.invitados i
	set carta = case when guardar_carta.carta is null or jsonb_typeof(guardar_carta.carta) = 'null' or guardar_carta.carta = '{}' then null else guardar_carta.carta end
	where i.id = quien
	returning * into inv;
	return privado.cromo(inv);
end;
$$;

-- ───────────────────────── Permisos ─────────────────────────

-- Supabase da EXECUTE a anon en cada función nueva de `public`: se quita y se da explícitamente.
revoke all on function privado.carta_valida(jsonb) from public, anon, authenticated;
revoke all on function public.guardar_carta(text, jsonb) from public, anon, authenticated;
grant execute on function public.guardar_carta(text, jsonb) to anon, authenticated;
