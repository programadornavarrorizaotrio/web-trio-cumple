// Retos de los días especiales: cosas escondidas por la web que solo cuentan un día (como las inocentadas, pero para
// todos los que vengan). Cada reto tiene sus fechas, sus piezas y su premio, igual que en la base (privado.reto en
// …_retos_ano_nuevo.sql): un reto nuevo se añade en los dos sitios. Aquí solo se cuenta; cómo se juega cada uno va
// en su archivo (anoNuevo.ts).
import { rpcConClave, usaBD } from '../../lib/rpc';
import { EXIGIR_REGISTRO, leerSesion } from '../registro/sesion';
import type { AcabadoId } from './acabados';
import type { PegatinaId } from './pegatinas';
import { pillarEnViaje, viajando, type EventoViaje } from './viaje';

export type RetoId = 'moscas' | 'brindis';

interface Reto {
	/** Desde y hasta cuándo cuenta (hora de Madrid) */
	desde: string;
	hasta: string;
	piezas: readonly string[];
	/** El premio por completarlo: una pegatina, una carta o las dos */
	pegatina: PegatinaId | null;
	acabado: AcabadoId | null;
	/** Viajando a este evento también cuenta (viaje.ts) */
	evento: EventoViaje;
	/** `?<probar>` lo activa cualquier día en local y en las previews */
	probar: string;
}

export const RETOS: Record<RetoId, Reto> = {
	// Año Nuevo: 12 moscas escondidas por la web (dónde, en anoNuevo.ts)
	moscas: {
		desde: '2026-12-31T22:00:00+01:00',
		hasta: '2027-01-02T12:00:00+01:00',
		piezas: ['inicio-1', 'inicio-2', 'inicio-3', 'participantes-1', 'participantes-2', 'estanco-1', 'estanco-2', 'canciones-1', 'canciones-2', 'juegos-1', 'fotos-1', 'fotos-2'],
		pegatina: 'doce-moscas',
		acabado: null,
		evento: 'ano-nuevo',
		probar: 'anonuevo',
	},
	// Año Nuevo: brindar 67 veces con Enrique en Inicio (se cuenta en el móvil; al llegar a 67 se apunta la única pieza)
	brindis: {
		desde: '2026-12-31T22:00:00+01:00',
		hasta: '2027-01-02T12:00:00+01:00',
		piezas: ['67'],
		pegatina: null,
		acabado: 'ano-nuevo',
		evento: 'ano-nuevo',
		probar: 'anonuevo',
	},
};

const claveProbar = (reto: RetoId) => `trio-probar-${RETOS[reto].probar}`;
try {
	if (import.meta.env.DEV || !EXIGIR_REGISTRO) {
		const q = new URLSearchParams(location.search);
		for (const id of Object.keys(RETOS) as RetoId[]) if (q.has(RETOS[id].probar)) sessionStorage.setItem(claveProbar(id), '1');
	}
} catch {
	// Sin almacenamiento: solo en su día
}

/** El reto cuenta ahora */
export function activo(reto: RetoId): boolean {
	if (viajando(RETOS[reto].evento)) return true;
	try {
		if (sessionStorage.getItem(claveProbar(reto)) === '1') return true;
	} catch {
		// Nada
	}
	const ahora = Date.now();
	return ahora >= Date.parse(RETOS[reto].desde) && ahora < Date.parse(RETOS[reto].hasta);
}

// Las que ya tiene, en este móvil (la base es la que manda; esto evita repetirlas al volver a entrar)
const clave = (reto: RetoId) => `trio-reto-${reto}:${leerSesion()?.id ?? 'demo'}`;
export function hechas(reto: RetoId): string[] {
	const viaje = viajando(RETOS[reto].evento);
	if (viaje) return viaje.hechas[reto] ?? [];
	try {
		return JSON.parse(localStorage.getItem(clave(reto)) ?? '[]');
	} catch {
		return [];
	}
}
function guardar(reto: RetoId, lista: string[]) {
	try {
		localStorage.setItem(clave(reto), JSON.stringify(lista));
	} catch {
		// Nada
	}
}

/** Hoy cuenta y aún no tiene esta pieza */
export const pendiente = (reto: RetoId, pieza: string) => activo(reto) && !hechas(reto).includes(pieza);

/** Las tiene todas */
export const completo = (reto: RetoId, lista = hechas(reto)) => RETOS[reto].piezas.every((p) => lista.includes(p));

/**
 * Ha encontrado una pieza: se apunta (en la base y en el móvil). Devuelve las que lleva y si con esta se ha llevado
 * el premio por primera vez (sin base de datos, se le da en el móvil).
 */
export async function pillar(reto: RetoId, pieza: string): Promise<{ hechas: string[]; premio: boolean }> {
	if (viajando(RETOS[reto].evento)) return pillarEnViaje(reto, pieza).catch(() => ({ hechas: hechas(reto), premio: false })); // al recargar, vuelve a estar
	let lista = [...new Set([...hechas(reto), pieza])];
	let premio = false;
	try {
		if (usaBD()) {
			const r = await rpcConClave<{ hechas: string[]; premio: boolean }>('pillar_reto', { reto, pieza });
			lista = [...new Set([...r.hechas, pieza])];
			premio = r.premio;
		} else if (completo(reto, lista)) {
			const [pegatinas, acabados] = await Promise.all([import('./pegatinas'), import('./acabados')]);
			const { pegatina: p, acabado: a } = RETOS[reto];
			const pegatina = p ? pegatinas.darDemo(p, true) : false;
			const carta = a ? acabados.darDemo(a, true) : false;
			premio = pegatina || carta;
		}
	} catch {
		// Sin conexión: se queda apuntada en el móvil
	}
	guardar(reto, lista);
	return { hechas: lista, premio };
}
