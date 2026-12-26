-- El álbum se puede ver por orden de registro. `registro`: los ids de los del álbum, del primero que se registró al
-- último. Solo el orden: la fecha de cada uno no sale. Quien se vuelve a registrar porque cambió de móvil cuenta
-- desde esa vez.
-- Contrato con el navegador: `Album` en src/components/cromos/tipos.ts
create or replace function public.listar_cromos(clave text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
	perform privado.invitado_de_clave(clave);
	return jsonb_build_object(
		'cromos', coalesce((select jsonb_agg(privado.cromo(i) order by i.numero)
			from public.invitados i where i.visible and i.registrado_en is not null), '[]'::jsonb),
		'registro', coalesce((select jsonb_agg(i.id order by i.registrado_en, i.numero)
			from public.invitados i where i.visible and i.registrado_en is not null), '[]'::jsonb),
		'total', (select count(*) from public.invitados i where i.visible)
	);
end;
$$;
