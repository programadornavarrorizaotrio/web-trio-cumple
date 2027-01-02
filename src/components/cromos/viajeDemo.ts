// Los viajes en el tiempo sin base de datos, para programar (con ?funda=admin o ?funda=abierto: gradeoDemo.ts). Hace lo que
// …_viajes.sql, en el navegador.
import { darDemo as darCarta } from './acabados';
import { TODAS } from './inocentadas';
import { darDemo as darPegatina } from './pegatinas';
import { PIEZAS_REGALOS } from './regalosPerdidos';
import { RETOS } from './retos';
import type { EventoViaje, ParteViaje, Viaje, Viajes } from './viaje';

const CLAVE = 'trio-demo-viajes';
type Guardado = { gastados: number; actual: Viaje | null; sellos?: Partial<Record<EventoViaje, string>> };
const leer = (): Guardado => JSON.parse(localStorage.getItem(CLAVE) ?? '{"gastados":0,"actual":null}');
const guardar = (d: Guardado) => localStorage.setItem(CLAVE, JSON.stringify(d));

const PIEZAS: Record<ParteViaje, readonly string[]> = { regalos: PIEZAS_REGALOS, inocentes: TODAS, moscas: RETOS.moscas.piezas, brindis: RETOS.brindis.piezas };
const PARTES: Record<EventoViaje, ParteViaje[]> = { navidad: ['regalos'], inocentes: ['inocentes'], 'ano-nuevo': ['moscas', 'brindis'] };

const actual = () => {
	const v = leer().actual;
	return v && Date.now() < Date.parse(v.hasta) ? v : null;
};

export const estadoViajes = (admin: boolean): Viajes => ({
	abierto: !admin,
	quedan: admin ? 1 : Math.max(0, 2 - leer().gastados),
	actual: actual(),
	eventos: [
		{ id: 'navidad', estuvo: false },
		{ id: 'inocentes', estuvo: true },
		{ id: 'ano-nuevo', estuvo: true },
	].map((e) => {
		const id = e.id as EventoViaje;
		const sello = leer().sellos?.[id] ?? null;
		return { id, estuvo: e.estuvo, completo: !admin && Boolean(sello), sello: admin || !e.estuvo ? sello : null };
	}),
});

export function viajar(evento: EventoViaje): Viaje {
	const ahora = Date.now();
	const v: Viaje = {
		evento,
		desde: new Date(ahora).toISOString(),
		hasta: new Date(ahora + 24 * 3600_000).toISOString(),
		completado: false,
		hechas: Object.fromEntries(PARTES[evento].map((p) => [p, []])),
	};
	guardar({ ...leer(), gastados: leer().gastados + 1, actual: v });
	return v;
}

export async function pillar(parte: ParteViaje, pieza: string): Promise<Viaje & { premio: boolean }> {
	const v = actual();
	if (!v) throw new Error('sin-viaje');
	const antes = v.hechas[parte] ?? [];
	const lista = [...new Set([...antes, pieza])];
	v.hechas[parte] = lista;
	const completa = (p: ParteViaje) => PIEZAS[p].every((x) => v.hechas[p]?.includes(x));
	const premio = completa(parte) && !antes.includes(pieza);
	if (premio) {
		if (parte === 'regalos') darCarta('navidad', true);
		if (parte === 'brindis') darCarta('ano-nuevo', true);
		if (parte === 'moscas') darPegatina('doce-moscas', true);
		if (parte === 'inocentes') {
			darPegatina('inocente', true);
			darCarta('ex', true);
		}
	}
	v.completado = PARTES[v.evento].every(completa);
	const { sellos = {}, ...resto } = leer();
	if (v.completado) sellos[v.evento] ??= new Date().toISOString();
	guardar({ ...resto, sellos, actual: v });
	return { ...v, premio };
}

export const volver = () => guardar({ ...leer(), actual: null });
