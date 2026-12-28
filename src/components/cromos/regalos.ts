// Regalos de Reyes: del 2 al 5 de enero cada invitado deja hasta 3 regalos a otros (un mensaje en un envoltorio,
// firmado o anónimo); el 6 se abren. La base, en …_regalos_reyes.sql (las mismas fechas); la pantalla, en
// Regalos.astro. Sin base de datos (demo), lo que se regala se guarda en el navegador y hay dos regalos de ejemplo.
import { rpcConClave, usaBD } from '../../lib/rpc';
import { EXIGIR_REGISTRO } from '../registro/sesion';

export type Fase = 'antes' | 'enviar' | 'abrir';

const ENVIAR_DESDE = Date.parse('2027-01-02T00:00:00+01:00');
const ABRIR_DESDE = Date.parse('2027-01-06T00:00:00+01:00');
/** Hasta cuándo se ve el aviso en Inicio para volver a sus regalos */
const VER_HASTA = Date.parse('2027-01-14T00:00:00+01:00');

/** Cuántos puede dejar cada uno */
export const MAXIMO = 3;
export const MAX_LETRAS = 280;

/** Los envoltorios (los colores, en Regalos.astro: data-envoltorio) */
export const ENVOLTORIOS: Record<number, string> = {
	1: 'Rojo con lazo dorado',
	2: 'Verde con lazo rojo',
	3: 'Azul con estrellas',
	4: 'Morado con lunares',
};

// En local y en las previews, `?regalos=enviar` o `?regalos=abrir` lo prueban cualquier día (se recuerda en la pestaña)
const PROBAR = 'trio-probar-regalos';
try {
	const params = new URLSearchParams(location.search);
	// `?reyes` (probar el día de Reyes, reyes.ts) los deja también en «abrir»
	const q = params.has('reyes') ? 'abrir' : params.get('regalos');
	if ((import.meta.env.DEV || !EXIGIR_REGISTRO) && (q === 'enviar' || q === 'abrir')) sessionStorage.setItem(PROBAR, q);
} catch {
	// Sin almacenamiento: solo en sus fechas
}
function probando(): Fase | null {
	try {
		return sessionStorage.getItem(PROBAR) as Fase | null;
	} catch {
		return null;
	}
}

/** En qué momento estamos (en el navegador: la base lo vuelve a comprobar) */
export function fase(): Fase {
	const p = probando();
	if (p) return p;
	const ahora = Date.now();
	return ahora < ENVIAR_DESDE ? 'antes' : ahora < ABRIR_DESDE ? 'enviar' : 'abrir';
}
/** Hoy se ve: del 2 al 5 para regalar y unos días después de Reyes para abrir */
export const seVe = () => fase() === 'enviar' || (fase() === 'abrir' && (probando() !== null || Date.now() < VER_HASTA));

export interface Persona {
	nombre: string;
	apodo: string | null;
}
export interface Enviado {
	id: number;
	para: Persona & { id: string };
	envoltorio: number;
	mensaje: string;
	anonimo: boolean;
}
export interface Recibido {
	id: number;
	envoltorio: number;
	mensaje: string;
	/** Null: anónimo («un Rey Mago») */
	de: Persona | null;
	abierto: boolean;
}
export interface MisRegalos {
	fase: Fase;
	quedan: number;
	enviados: Enviado[];
	cuantos_recibidos: number;
	/** Solo desde Reyes */
	recibidos: Recibido[] | null;
}

// ── Sin base de datos ──
const CLAVE_DEMO = 'trio-demo-regalos';
interface Demo {
	enviados: Enviado[];
	abiertos: number[];
}
function leerDemo(): Demo {
	try {
		return { enviados: [], abiertos: [], ...JSON.parse(localStorage.getItem(CLAVE_DEMO) ?? '{}') };
	} catch {
		return { enviados: [], abiertos: [] };
	}
}
const guardarDemo = (d: Demo) => localStorage.setItem(CLAVE_DEMO, JSON.stringify(d));
const RECIBIDOS_DEMO: Omit<Recibido, 'abierto'>[] = [
	{ id: -1, envoltorio: 1, mensaje: '¡Feliz día de Reyes! Que este año te toquen más moscas que a Enrique. Nos vemos el 27 en la fiesta. 🎉', de: { nombre: 'Pencho', apodo: 'Pencho' } },
	{ id: -2, envoltorio: 4, mensaje: 'Has sido muy bueno este año… o eso dicen. Te dejo esto en vez de carbón. 👑', de: null },
];

// ── RPC ──

/** RPC `mis_regalos(clave)`: los que ha dejado y los que le han dejado */
export async function misRegalos(): Promise<MisRegalos> {
	const f = fase();
	if (usaBD() && !probando()) return rpcConClave<MisRegalos>('mis_regalos');
	if (usaBD()) return { ...(await rpcConClave<MisRegalos>('mis_regalos')), fase: f };
	const d = leerDemo();
	return {
		fase: f,
		quedan: Math.max(0, MAXIMO - d.enviados.length),
		enviados: d.enviados,
		cuantos_recibidos: RECIBIDOS_DEMO.length,
		recibidos: f === 'abrir' ? RECIBIDOS_DEMO.map((r) => ({ ...r, abierto: d.abiertos.includes(r.id) })) : null,
	};
}

/**
 * RPC `regalar(clave, para, envoltorio, mensaje, anonimo)`. Devuelve si con este se ha llevado la pegatina «Rey Mago».
 * Errores: 'fecha', 'para', 'texto', 'datos', 'limite', 'repetido'.
 */
export async function regalar(para: Persona & { id: string }, envoltorio: number, mensaje: string, anonimo: boolean): Promise<boolean> {
	if (usaBD()) return (await rpcConClave<{ pegatina: boolean }>('regalar', { para: para.id, envoltorio, mensaje, anonimo })).pegatina;
	const d = leerDemo();
	if (!mensaje.trim() || mensaje.trim().length > MAX_LETRAS) throw new Error('texto');
	if (d.enviados.length >= MAXIMO) throw new Error('limite');
	if (d.enviados.some((e) => e.para.id === para.id)) throw new Error('repetido');
	guardarDemo({ ...d, enviados: [...d.enviados, { id: Date.now(), para, envoltorio, mensaje: mensaje.trim(), anonimo }] });
	return (await import('./pegatinas')).darDemo('rey-mago', true);
}

/** RPC `quitar_regalo(clave, regalo)`. Errores: 'fecha', 'no-existe'. */
export async function quitarRegalo(id: number) {
	if (usaBD()) return rpcConClave<void>('quitar_regalo', { regalo: id });
	const d = leerDemo();
	guardarDemo({ ...d, enviados: d.enviados.filter((e) => e.id !== id) });
}

/** RPC `abrir_regalo(clave, regalo)`. Errores: 'fecha', 'no-existe'. */
export async function abrirRegalo(id: number) {
	if (usaBD()) return rpcConClave<void>('abrir_regalo', { regalo: id });
	const d = leerDemo();
	guardarDemo({ ...d, abiertos: [...new Set([...d.abiertos, id])] });
}

/** Lo que se le dice si algo falla */
export function mensajeError(e: unknown): string {
	const codigo = e instanceof Error ? e.message : '';
	return (
		{
			fecha: 'Los regalos se dejan del 2 al 5 de enero, y se abren el 6.',
			para: 'Elige a quién se lo dejas (a ti mismo no vale).',
			texto: `Escribe un mensaje (como mucho ${MAX_LETRAS} letras).`,
			limite: `Ya has dejado tus ${MAXIMO} regalos. Si quieres cambiar uno, quita otro antes.`,
			repetido: 'A esa persona ya le has dejado un regalo.',
			'no-existe': 'Ese regalo ya no está.',
			sesion: 'Tu sesión ha caducado: vuelve a entrar.',
		}[codigo] ?? 'No se ha podido. Prueba otra vez en un momento.'
	);
}
