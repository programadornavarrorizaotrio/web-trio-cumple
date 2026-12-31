-- Las palabras del Wordle del trío pasan de 4–8 a 4–10 letras.

alter table public.wordle_palabras drop constraint wordle_palabras_palabra_check;
alter table public.wordle_palabras add constraint wordle_palabras_palabra_check check (palabra ~ '^[A-ZÑ]{4,10}$');

-- Igual que en 20261118220000_admin.sql, con el nuevo tope. Errores: 'datos' (alguna no es de 4 a 10 letras).
create or replace function public.admin_anadir_wordle(clave text, palabras text[]) returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
	admin uuid := privado.admin_de_clave(clave);
	limpias text[];
	n integer;
	siguiente integer;
begin
	select array_agg(distinct upper(translate(trim(p), 'áéíóúüÁÉÍÓÚÜ', 'aeiouuAEIOUU')))
	into limpias
	from unnest(palabras) p
	where length(trim(p)) > 0;
	if limpias is null or exists (select 1 from unnest(limpias) p where p !~ '^[A-ZÑ]{4,10}$') then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	select coalesce(max(orden), 0) into siguiente from public.wordle_palabras;
	insert into public.wordle_palabras (palabra, orden)
	select p, siguiente + row_number() over (order by p) from unnest(limpias) p
	on conflict (palabra) do nothing;
	get diagnostics n = row_count;
	perform privado.apuntar(admin, 'anadir-wordle', jsonb_build_object('cuantas', n));
	return n;
end;
$$;
