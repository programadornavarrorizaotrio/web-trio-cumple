// Mandar la carta a gradear: la nota de cada uno (0–10) y si lleva puesta la funda. La base (…_gradeo.sql) cuenta las
// piezas y pone la nota; el aspecto de la funda, en funda.ts. Con ABIERTO.funda apagado, aquí no se llama a nada.
import { rpcConClave, usaBD } from '../../lib/rpc';
import { leerSesion } from '../registro/sesion';
import { ABIERTO } from '../personalizar/secreto';
import { ESCALA, notaDe, type Nota } from './funda';

export interface MiGradeo {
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
}

/** Cambia si tiene algo que mandar (`detail`: boolean). Lo escucha el punto del menú (Nav.astro) */
export const EVENTO_GRADEO = 'trio-gradeo';

// ── Sin base de datos: se guarda en el navegador ──
const CLAVE_DEMO = 'trio-demo-gradeo';
type Demo = { nota: number; puesta: boolean } | null;
function leerDemo(): Demo {
	try {
		return JSON.parse(localStorage.getItem(CLAVE_DEMO) ?? 'null');
	} catch {
		return null;
	}
}
const guardarDemo = (d: Demo) => localStorage.setItem(CLAVE_DEMO, JSON.stringify(d));
async function estadoDemo(): Promise<MiGradeo> {
	const [{ misAcabados }, { misPegatinas }] = await Promise.all([import('./acabados'), import('./pegatinas')]);
	const [{ casillas }, pegatinas] = await Promise.all([misAcabados(), misPegatinas()]);
	const piezas = casillas.filter((c) => !c.oculto && c.conseguido).length + pegatinas.filter((c) => !c.oculta).length;
	const d = leerDemo();
	return {
		nota: d?.nota ?? null,
		puesta: d?.puesta ?? false,
		piezas,
		faltan: d && d.nota < 10 ? Math.max(0, ESCALA[d.nota + 1] - piezas) : null,
		puede: !d || notaDe(piezas) > d.nota,
	};
}

// Si tiene algo que mandar, recordado unos minutos: el menú lo mira en todas las páginas
const CLAVE_AVISO = 'trio-gradeo-puede';
const CADUCA = 5 * 60_000;
const quien = () => leerSesion()?.id ?? 'demo';
function recordar(g: MiGradeo) {
	try {
		sessionStorage.setItem(CLAVE_AVISO, JSON.stringify({ quien: quien(), cuando: Date.now(), puede: g.puede }));
	} catch {
		// Sin almacenamiento: se preguntará en cada página
	}
	window.dispatchEvent(new CustomEvent(EVENTO_GRADEO, { detail: g.puede }));
	return g;
}

/** RPC `mi_gradeo(clave)`: cómo va la suya */
export async function miGradeo(): Promise<MiGradeo> {
	return recordar(usaBD() ? await rpcConClave<MiGradeo>('mi_gradeo') : await estadoDemo());
}

/** Si tiene algo que mandar. Nunca falla: sin conexión, que no. */
export async function tieneQueMandar(): Promise<boolean> {
	if (!ABIERTO.funda) return false;
	try {
		const r = JSON.parse(sessionStorage.getItem(CLAVE_AVISO) ?? 'null');
		if (r?.quien === quien() && Date.now() - r.cuando < CADUCA) return r.puede;
	} catch {
		// Se pregunta
	}
	return miGradeo().then((g) => g.puede, () => false);
}

/** RPC `mandar_a_gradear(clave)`: le pone nota y funda. Devuelve cómo queda. Error: 'sin-cambios'. */
export async function mandarAGradear(): Promise<MiGradeo> {
	if (usaBD()) return recordar(await rpcConClave<MiGradeo>('mandar_a_gradear'));
	const antes = await estadoDemo();
	if (!antes.puede) throw new Error('sin-cambios');
	guardarDemo({ nota: notaDe(antes.piezas), puesta: true });
	return miGradeo();
}

/** RPC `poner_funda(clave, puesta)`: ponérsela o quitársela */
export async function ponerFunda(puesta: boolean): Promise<void> {
	if (usaBD()) return rpcConClave<void>('poner_funda', { puesta });
	const d = leerDemo();
	if (d) guardarDemo({ ...d, puesta });
}

/** RPC `gradeos(clave)`: la nota de cada uno que lleva funda, por id. Si falla, nadie: el álbum sale igual, sin fundas. */
export async function notasDelAlbum(): Promise<Record<string, Nota>> {
	if (!ABIERTO.funda) return {};
	if (usaBD()) return rpcConClave<Record<string, Nota>>('gradeos').catch(() => ({}));
	const mia = leerDemo();
	return { pencho: 'juez', d5: 2, d6: 5, d7: 8, d9: 10, ...(mia?.puesta && { [quien() === 'demo' ? 'd4' : quien()]: mia.nota }) };
}
