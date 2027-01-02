// Premio chibi: los primeros que junten bastantes cartas y pegatinas se llevan un chibi dibujado a mano. Las plazas las
// reparte la base de datos (…_premio_chibi.sql). Mientras esté cerrado, solo lo ven los admins.
import { hayBD, rpcConClave, usaBD } from '../../lib/rpc';

export interface PremioChibi {
	/** Ya se están repartiendo plazas (si no, quien lo ve es un admin, de prueba) */
	abierto: boolean;
	/** Los organizadores no compiten */
	admin: boolean;
	meta: number;
	llevo: number;
	plazas: number;
	quedan: number;
	/** La suya, si ya la ha ganado */
	plaza: number | null;
	/** La ha ganado y aún no se le ha enseñado */
	nueva: boolean;
	/** Su carta sale con el chibi */
	en_carta: boolean;
}

export interface Ganador {
	plaza: number;
	apodo: string;
}

/** RPC `chibis_ganadores(clave)`: por orden de llegada. Null si aún no lo puede ver. */
export async function chibisGanadores(): Promise<Ganador[] | null> {
	if (!hayBD) return demoGanadores();
	return usaBD() ? rpcConClave<Ganador[] | null>('chibis_ganadores').catch(() => null) : null;
}

/** RPC `poner_chibi(clave, puesto)` */
export async function ponerChibi(puesto: boolean): Promise<void> {
	if (usaBD()) await rpcConClave<void>('poner_chibi', { puesto });
}

/** Avisa a Personalizar para repintar la carta: el detalle es la plaza, o null si no lleva el chibi */
export const CAMBIA_CHIBI = 'trio-chibi';
/** Lo último avisado, por si la carta aún no estaba pintada. Sin avisar: undefined */
export let chibiPuesto: number | null | undefined;
export function avisarChibi(chibi: number | null) {
	chibiPuesto = chibi;
	document.dispatchEvent(new CustomEvent(CAMBIA_CHIBI, { detail: chibi }));
}

/** RPC `premio_chibi(clave)`: null si aún no lo puede ver (o si falla, o sin la migración: entonces no sale nada) */
export async function premioChibi(): Promise<PremioChibi | null> {
	if (!hayBD) return demo();
	if (!usaBD()) return null;
	return rpcConClave<PremioChibi | null>('premio_chibi').catch(() => null);
}

/** RPC `premio_chibi_visto(clave)`: ya ha visto que ha ganado */
export async function premioChibiVisto(): Promise<void> {
	if (usaBD()) await rpcConClave<void>('premio_chibi_visto').catch(() => {});
}

// Sin base de datos, solo para programar: ?chibi=progreso, ganado, dibujado, lleno o admin. Se recuerda en la pestaña.
function demo(): PremioChibi | null {
	const base = { abierto: true, admin: false, meta: 43, llevo: 30, plazas: 10, quedan: 7, plaza: null, nueva: false, en_carta: false };
	const pide = new URLSearchParams(location.search).get('chibi');
	if (pide) sessionStorage.setItem('trio-probar-chibi', pide);
	switch (sessionStorage.getItem('trio-probar-chibi')) {
		case 'progreso':
			return base;
		case 'ganado':
			return { ...base, llevo: 43, quedan: 6, plaza: 4, nueva: true, en_carta: true };
		case 'dibujado':
			return { ...base, llevo: 44, quedan: 6, plaza: 3, en_carta: true };
		case 'lleno':
			return { ...base, quedan: 0 };
		case 'admin':
			return { ...base, abierto: false, admin: true, llevo: 48, quedan: 10 };
		default:
			return null;
	}
}

function demoGanadores(): Ganador[] | null {
	if (!demo()) return null;
	return [1, 2, 3, 4].map((plaza) => ({ plaza, apodo: `Nombre ${plaza}` }));
}
