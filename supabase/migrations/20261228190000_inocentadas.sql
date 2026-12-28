-- Día de los Inocentes (28 de diciembre de 2026). Hay ocho inocentadas escondidas por la web; quien las pilla todas
-- ese día se lleva la pegatina «Inocente» (el monigote de papel). Contrato con el navegador:
-- src/components/cromos/inocentadas.ts y src/components/cromos/acabados.ts (inocentada).
--
-- La primera: a todo el que entra en la web se le dice que le ha tocado «la carta EX» (Inocentada.astro). En
-- Participantes descubre que no existe: lo que se lleva es la versión «EX EX EX EX EX», puesta en su carta para que
-- todo el álbum vea que ha picado. Es un easter egg (sin rango): no se ve en la
-- colección hasta tenerla, y no da LP. A los admins se la da el disparador de 20261219161525_acabados_admins.sql.

insert into public.acabados (id, orden, rango) values ('ex', 19, null);

-- Al entrar en cualquier página. Solo el 28 de diciembre de 2026 (hora de Madrid, la del servidor: cambiar la hora
-- del móvil no sirve). Le da la versión, la marca como vista (la sorpresa la da la inocentada, no el sobre de
-- versiones nuevas) y se la pone. Devuelve si es la primera vez: a los admins, que ya la tienen sin ver, también.
-- Error: 'sesion'.
create function public.inocentada(clave text) returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
begin
	if (now() at time zone 'Europe/Madrid')::date <> date '2026-12-28' then
		return false;
	end if;
	perform privado.dar_acabado(quien, 'ex');
	update public.invitado_acabados ia set visto_en = now()
	where ia.invitado_id = quien and ia.acabado = 'ex' and ia.visto_en is null;
	if not found then
		return false;
	end if;
	update public.invitado_acabados ia set puesto = false where ia.invitado_id = quien and ia.puesto;
	update public.invitado_acabados ia set puesto = true where ia.invitado_id = quien and ia.acabado = 'ex';
	return true;
end;
$$;

-- Supabase da EXECUTE a anon en cada función nueva de `public`: se quita y se da explícitamente.
revoke all on function public.inocentada(text) from public, anon, authenticated;
grant execute on function public.inocentada(text) to anon, authenticated;

-- ───────────────────────── Las ocho inocentadas ─────────────────────────
-- ex: la carta EX · album: el álbum cabeza abajo · enriquia: enriquIA mentirosa · contador: la cuenta atrás loca ·
-- chibis: los del trío con los cuerpos cambiados · nenufar: la rana que hoy no se cae al agua · tuenti: el sorteo
-- de Clodgi · estanco: el paquete de 6.767 €. Las apunta el navegador al pillarlas.
create table public.inocentadas (
	invitado_id uuid not null references public.invitados (id) on delete cascade,
	cual text not null check (cual in ('ex', 'album', 'enriquia', 'contador', 'chibis', 'nenufar', 'tuenti', 'estanco')),
	en timestamptz not null default now(),
	primary key (invitado_id, cual)
);
alter table public.inocentadas enable row level security;
revoke all on public.inocentadas from anon, authenticated;

-- (después de los disparadores de pegatinas: así los admins la reciben)
insert into public.pegatinas (id, orden, la_da) values ('inocente', 23, 'servidor');

-- La inocentada de Tuenti: Clodgi (un invitado más) publica el sorteo. Si en esta base no está, no se publica nada.
-- Una sola vez: si ya lo ha publicado, no se repite.
insert into public.fiesta_estados (invitado_id, texto)
select i.id, '🎁 SORTEO: regalo una pegatina secreta a todo el que le dé a Me gusta o responda a este estado. Solo hoy. ¡Corred!'
from public.invitados i
where (i.nombre ~* 'clodgi' or i.apodo ~* 'clodgi')
	and not exists (select 1 from public.fiesta_estados e where e.texto like '🎁 SORTEO:%')
order by i.numero
limit 1;

-- Ha pillado una. Solo cuenta el 28 de diciembre de 2026 (hora de Madrid); otro día devuelve las que tiene.
-- Con las ocho, la pegatina «Inocente» (ya vista: el navegador la enseña al momento).
-- Devuelve {hechas: [cual…], total: 8, pegatina: si es nueva}. Errores: 'sesion', 'datos'.
create function public.pillar_inocentada(clave text, cual text) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
	quien uuid := privado.invitado_de_clave(clave);
	hechas text[];
	nueva boolean := false;
begin
	if pillar_inocentada.cual is null or pillar_inocentada.cual not in ('ex', 'album', 'enriquia', 'contador', 'chibis', 'nenufar', 'tuenti', 'estanco') then
		raise exception 'datos' using errcode = 'P0001';
	end if;
	if (now() at time zone 'Europe/Madrid')::date = date '2026-12-28' then
		insert into public.inocentadas (invitado_id, cual) values (quien, pillar_inocentada.cual) on conflict do nothing;
	end if;
	select coalesce(array_agg(i.cual order by i.en), '{}') into hechas from public.inocentadas i where i.invitado_id = quien;
	if cardinality(hechas) >= 8 and privado.dar_pegatina(quien, 'inocente') then
		update public.invitado_pegatinas ip set vista_en = now() where ip.invitado_id = quien and ip.pegatina = 'inocente';
		nueva := true;
	end if;
	return jsonb_build_object('hechas', to_jsonb(hechas), 'total', 8, 'pegatina', nueva);
end;
$$;

revoke all on function public.pillar_inocentada(text, text) from public, anon, authenticated;
grant execute on function public.pillar_inocentada(text, text) to anon, authenticated;
