// Mandar la carta a gradear: la nota de cada uno (0–10) y si lleva puesta la funda. La base (…_gradeo.sql) cuenta las
// piezas, pone la nota y decide quién lo ve: MIENTRAS NO SE ABRA (ajuste `funda_abierta`) SOLO LOS ADMINS. A los demás les
// contesta {ve: false} y aquí sale null, igual que si falla. El aspecto, los textos y los dibujos (funda.ts, gradeoPanel.ts,
// avisosGradeo.ts) se cargan con `import()`, solo para quien lo puede ver.
import { hayBD, rpcConClave, usaBD } from '../../lib/rpc';
import { leerSesion } from '../registro/sesion';
import type { Nota } from './funda';
import { LLEGADA, leerViaje, sincronizar, type Viajes } from './viaje';

export interface MiGradeo {
	ve: true;
	admin: boolean;
	/** Lo ve todo el mundo, y no solo los admins */
	abierto: boolean;
	/** Null: todavía no la ha mandado */
	nota: Nota | null;
	/** Si se ve la funda (se la puede quitar sin perder la nota) */
	puesta: boolean;
	/** Versiones de carta y pegatinas que tiene */
	piezas: number;
	/** Las que le faltan para la siguiente nota. Null: no hay siguiente, o aún no tiene nota */
	faltan: number | null;
	/** Mandarla ahora serviría de algo: es la primera vez o le subiría la nota */
	puede: boolean;
	/** Sus viajes en el tiempo (viaje.ts). Null si no los puede ver; sin la migración …_viajes.sql, no viene */
	viajes?: Viajes | null;
}

/** Cambia si tiene algo que mandar (`detail`: boolean). Lo escucha el punto del menú (avisosGradeo.ts) */
export const EVENTO_GRADEO = 'trio-gradeo';

// Cómo va la suya (o que no lo puede ver), recordado unos minutos: el menú lo mira en todas las páginas
const CLAVE_ESTADO = 'trio-gradeo-estado';
const CADUCA = 5 * 60_000;
const quien = () => leerSesion()?.id ?? 'demo';
function recordar(g: MiGradeo | null) {
	try {
		sessionStorage.setItem(CLAVE_ESTADO, JSON.stringify({ quien: quien(), cuando: Date.now(), g }));
	} catch {
		// Sin almacenamiento: se preguntará en cada página
	}
	window.dispatchEvent(new CustomEvent(EVENTO_GRADEO, { detail: Boolean(g?.puede) }));
	return g;
}

// Sin base de datos (solo al programar): con ?funda=admin o ?funda=abierto. En la web de verdad no existe
const demo = () => import('./gradeoDemo');

let pedido: Promise<MiGradeo | null> | undefined;
/** RPC `mi_gradeo(clave)`: cómo va la suya. Null si no lo puede ver. Si lo piden varios a la vez, va una sola vez. */
export const miGradeo = () => (pedido ??= pedir().then(recordar).finally(() => (pedido = undefined)));
async function pedir(): Promise<MiGradeo | null> {
	if (!hayBD) return (await demo()).estado();
	if (!usaBD()) return null;
	const g = await rpcConClave<MiGradeo | { ve: false }>('mi_gradeo');
	// Empezó o acabó un viaje en otro móvil: la página tiene que estar como toca
	if (sincronizar((g.ve && g.viajes?.actual) || null)) location.reload();
	return g.ve ? g : null;
}

/** Lo mismo, pero vale lo de hace unos minutos. Nunca falla: sin conexión, null. */
export async function estadoGradeo(): Promise<MiGradeo | null> {
	try {
		const r = JSON.parse(sessionStorage.getItem(CLAVE_ESTADO) ?? 'null');
		// Sin base de datos no se recuerda: así `?funda=` cambia al momento
		if (hayBD && r?.quien === quien() && Date.now() - r.cuando < CADUCA) return r.g;
	} catch {
		// Se pregunta
	}
	return miGradeo().catch(() => recordar(null));
}

/** Los avisos de todas las páginas (Nav.astro), si los puede ver */
export async function avisosGradeo() {
	// De viaje en el tiempo: el marcador, lo escondido y el final. Y al llegar, también de vuelta, la máquina
	try {
		if (sessionStorage.getItem(LLEGADA)) void import('../personalizar/maquinaTiempo').then((m) => m.aterrizar()).catch(() => {});
	} catch {
		// Sin almacenamiento no hay aterrizaje
	}
	if (leerViaje() && !location.pathname.startsWith('/admin')) void import('../personalizar/viajeEnCurso').then((m) => m.montar()).catch(() => {});
	const g = await estadoGradeo();
	if (g) (await import('../personalizar/avisosGradeo')).avisar(g);
}

/** RPC `mandar_a_gradear(clave)`: le pone nota y funda. Devuelve cómo queda. Errores: 'sin-cambios', 'cerrado'. */
export async function mandarAGradear(): Promise<MiGradeo> {
	const g = hayBD ? await rpcConClave<MiGradeo>('mandar_a_gradear') : await (await demo()).mandar();
	recordar(g);
	return g;
}

/** RPC `poner_funda(clave, puesta)`: ponérsela o quitársela. Error: 'cerrado'. */
export async function ponerFunda(puesta: boolean): Promise<void> {
	return hayBD ? rpcConClave<void>('poner_funda', { puesta }) : (await demo()).poner(puesta);
}

/** RPC `gradeos(clave)`: la nota de cada uno que lleva funda, por id. Si no lo puede ver o falla, nadie: el álbum sale igual. */
export async function notasDelAlbum(): Promise<Record<string, Nota>> {
	if (!hayBD) return (await demo()).notas(quien());
	return usaBD() ? rpcConClave<Record<string, Nota>>('gradeos').catch(() => ({})) : {};
}
