// Día de Reyes (6 de enero de 2027): la llegada de los Reyes del trío (Reyes.astro, la primera vez que se entra ese
// día; luego se abren los regalos de Regalos.astro) y el roscón de Inicio: cada uno corta una porción y le sale la
// figurita o el haba (pegatina) y, con cualquiera, la carta «Reyes». La base, en …_reyes.sql (las mismas fechas).
// Sin base de datos (demo), lo que sale se guarda en el navegador.
import { rpcConClave, usaBD } from '../../lib/rpc';
import { EXIGIR_REGISTRO, leerSesion } from '../registro/sesion';

const DESDE = Date.parse('2027-01-06T00:00:00+01:00');
const HASTA = Date.parse('2027-01-07T00:00:00+01:00');

// En local y en las previews, `?reyes` lo activa cualquier día (se recuerda en la pestaña; también abre los regalos)
const PROBAR = 'trio-probar-reyes';
try {
	if ((import.meta.env.DEV || !EXIGIR_REGISTRO) && new URLSearchParams(location.search).has('reyes')) sessionStorage.setItem(PROBAR, '1');
} catch {
	// Sin almacenamiento: solo el día 6
}
function probando() {
	try {
		return sessionStorage.getItem(PROBAR) === '1';
	} catch {
		return false;
	}
}

/** Hoy es el día de Reyes */
export function esReyes(): boolean {
	if (probando()) return true;
	const ahora = Date.now();
	return ahora >= DESDE && ahora < HASTA;
}

export type Premio = 'figurita' | 'haba';

// ── Sin base de datos ──
const claveDemo = () => `trio-demo-roscon:${leerSesion()?.id ?? 'demo'}`;
function leerDemo(): Premio | null {
	try {
		return localStorage.getItem(claveDemo()) as Premio | null;
	} catch {
		return null;
	}
}

// ── RPC ──

/** RPC `mi_roscon(clave)`: lo que le salió (null si aún no ha cortado) */
export async function miRoscon(): Promise<Premio | null> {
	if (usaBD()) return (await rpcConClave<{ premio: Premio | null }>('mi_roscon')).premio;
	return leerDemo();
}

/**
 * RPC `cortar_roscon(clave)`: corta su porción (una vez). Devuelve lo que sale y si es nuevo (con la pegatina y la
 * carta «Reyes», ya vistas). Error: 'fecha'.
 */
export async function cortarRoscon(): Promise<{ premio: Premio; nuevo: boolean }> {
	if (usaBD()) return rpcConClave<{ premio: Premio; nuevo: boolean }>('cortar_roscon');
	const ya = leerDemo();
	if (ya) return { premio: ya, nuevo: false };
	if (!esReyes()) throw new Error('fecha');
	const premio: Premio = Math.random() < 0.25 ? 'haba' : 'figurita';
	localStorage.setItem(claveDemo(), premio);
	const [{ darDemo: pegatina }, { darDemo: acabado }] = await Promise.all([import('./pegatinas'), import('./acabados')]);
	pegatina(premio, true);
	acabado('reyes');
	return { premio, nuevo: true };
}
