// Regalos de Reyes: del 2 de enero (12:01, al acabar Año Nuevo) al 6 (8:00) cada invitado deja hasta 2 regalos al día a otros (un mensaje en un envoltorio,
// firmado o anónimo de «un paje-ro»; un regalo o carbón); el 6 a las 8 de la mañana se abren. Los cumpleañeros, sin límite y a varios o
// a todos a la vez. La base, en …_regalos_reyes.sql y …_regalos_2_por_dia.sql (las mismas fechas); la pantalla, en
// Regalos.astro. Sin base de datos (demo), lo que se regala se guarda en el navegador y hay dos regalos de ejemplo.
import { rpcConClave, usaBD } from '../../lib/rpc';
import { EXIGIR_REGISTRO } from '../registro/sesion';

export type Fase = 'antes' | 'enviar' | 'abrir';

const ENVIAR_DESDE = Date.parse('2027-01-02T12:01:00+01:00');
// A las 8 de la mañana, no a medianoche: que nadie los abra en primicia recargando a las 12
const ABRIR_DESDE = Date.parse('2027-01-06T08:00:00+01:00');
/** Hasta cuándo se ve el aviso en Inicio para volver a sus regalos */
const VER_HASTA = Date.parse('2027-01-14T00:00:00+01:00');

/** Cuántos puede dejar cada uno al día (cambia a medianoche, hora de Madrid) */
export const MAXIMO = 2;
const dia = (cuando: string | number) => new Date(cuando).toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });
/** Mañana aún se puede regalar (el 6 ya no: se abren a las 8) */
export const hayManana = () => dia(Date.now()) !== dia(ABRIR_DESDE);
export const MAX_LETRAS = 280;

/** Los envoltorios (los colores, en Regalos.astro: data-envoltorio) */
export const ENVOLTORIOS: Record<number, string> = {
	1: 'Rojo con lazo dorado',
	2: 'Verde con lazo rojo',
	3: 'Azul con estrellas',
	4: 'Morado con lunares',
	/** Solo el carbón de Enrique */
	5: 'Verde nenúfar',
};

// En local y en las previews, `?regalos=enviar` o `?regalos=abrir` lo prueban cualquier día (se recuerda en la pestaña)
const PROBAR = 'trio-probar-regalos';
const PROBAR_CUMPLE = 'trio-probar-regalos-cumple';
const PROBAR_NADA = 'trio-probar-regalos-nada';
try {
	const params = new URLSearchParams(location.search);
	// `?reyes` (probar el día de Reyes, reyes.ts) los deja también en «abrir»
	const q = params.has('reyes') ? 'abrir' : params.get('regalos');
	if ((import.meta.env.DEV || !EXIGIR_REGISTRO) && (q === 'enviar' || q === 'abrir')) sessionStorage.setItem(PROBAR, q);
	// `?sinregalos`: en la demo, nadie te ha dejado nada (ni carta «Reyes»)
	if ((import.meta.env.DEV || !EXIGIR_REGISTRO) && params.has('sinregalos')) sessionStorage.setItem(PROBAR_NADA, '1');
	// `?cumple`: en la demo, como si fueras un cumpleañero (sin límite, a varios a la vez)
	if ((import.meta.env.DEV || !EXIGIR_REGISTRO) && params.has('cumple')) sessionStorage.setItem(PROBAR_CUMPLE, '1');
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
/** Hoy se ve: del 2 (12:01) al 6 (8:00) para regalar y unos días después de Reyes para abrir */
export const seVe = () => fase() === 'enviar' || (fase() === 'abrir' && (probando() !== null || Date.now() < VER_HASTA));

export interface Persona {
	nombre: string;
	apodo: string | null;
}
/** Lo que vota quien recibe un regalo: 6-7, meh o no 6-7 */
export type Voto = '67' | 'meh' | 'no';
export const PUNTOS: Record<Voto, number> = { '67': 67, meh: 33, no: 0 };
/** Cuándo se cierra la tabla y hay ganador (al acabar el día de Reyes) */
const CIERRE = Date.parse('2027-01-07T08:00:00+01:00');
export const tablaCerrada = () => Date.now() >= CIERRE;
export interface FilaTabla extends Persona {
	id: string;
	puesto: number;
	puntos: number;
	seis_siete: number;
	meh: number;
	no: number;
	yo: boolean;
}
export interface Tabla67 {
	cerrada: boolean;
	cierra: string;
	/** Los que se han votado ya (sin los anónimos, hasta que se cierre) */
	votos: number;
	/** Los puntos que tiene guardados de sus anónimos: se suman al cerrar */
	anonimos: number;
	/** Los 10 primeros y, si no está entre ellos, uno mismo */
	filas: FilaTabla[];
}
export interface Enviado {
	id: number;
	para: Persona & { id: string };
	envoltorio: number;
	mensaje: string;
	anonimo: boolean;
	/** Carbón en vez de regalo (va envuelto igual) */
	carbon: boolean;
	/** Los que se dejaron a la vez (un cumpleañero a varios) comparten la hora */
	creado: string;
	/** Lo que le ha parecido a quien lo recibió. Null: aún no lo ha dicho */
	voto?: Voto | null;
}
export interface Recibido {
	id: number;
	envoltorio: number;
	mensaje: string;
	carbon: boolean;
	/** El carbón de Enrique (id 0): por tirarlo del nenúfar mientras iba de paje */
	enrique?: boolean;
	/** Null: anónimo («un paje-ro») */
	de: Persona | null;
	abierto: boolean;
	/** Lo que le ha parecido. Null: aún no lo ha dicho (el de Enrique no se vota) */
	voto?: Voto | null;
}
export interface MisRegalos {
	fase: Fase;
	/** Cumpleañero: sin límite y a varios a la vez */
	sin_limite: boolean;
	/** Los que le quedan hoy. Null si no tiene límite */
	quedan: number | null;
	/** Ya puede ver la tabla y qué han votado a los suyos: cuando abre su primer regalo (o si no le han dejado ninguno) */
	tabla?: boolean;
	enviados: Enviado[];
	cuantos_recibidos: number;
	/** Solo desde Reyes */
	recibidos: Recibido[] | null;
}

// ── Escondidos ──
// Otro módulo puede esconder regalos (el día de Reyes, Enrique los reparte por la web: pajeEscondido.ts): dice dónde
// está cada uno sin abrir (en pantalla solo sale que está escondido, no dónde), o null si ya se puede abrir. Sin nadie
// que los esconda, todos se abren desde la lista.
type Escondite = (indice: number, todos: Recibido[]) => string | null;
let escondite: Escondite | null = null;
export function esconderRegalos(f: Escondite | null) {
	escondite = f;
}
/** Dónde está escondido el regalo `indice` de `todos` (null: se puede abrir) */
export const dondeEsta = (indice: number, todos: Recibido[]) => (todos[indice]?.abierto ? null : (escondite?.(indice, todos) ?? null));

// ── Sin base de datos ──
const CLAVE_DEMO = 'trio-demo-regalos';
interface Demo {
	enviados: Enviado[];
	abiertos: number[];
	votos?: Record<number, Voto>;
}
function leerDemo(): Demo {
	try {
		return { enviados: [], abiertos: [], ...JSON.parse(localStorage.getItem(CLAVE_DEMO) ?? '{}') };
	} catch {
		return { enviados: [], abiertos: [] };
	}
}
const guardarDemo = (d: Demo) => localStorage.setItem(CLAVE_DEMO, JSON.stringify(d));
const deHoy = (d: Demo) => d.enviados.filter((e) => dia(e.creado) === dia(Date.now())).length;
const CLAVE_DEMO_ENRIQUE = 'trio-demo-carbon-enrique';
const RECIBIDOS_DEMO: Omit<Recibido, 'abierto'>[] = [
	{ id: -1, envoltorio: 1, carbon: false, mensaje: '¡Feliz día de Reyes! Que este año te toquen más moscas que a Enrique. Nos vemos el 27 en la fiesta. 🎉', de: { nombre: 'Pencho', apodo: 'Pencho' } },
	{ id: -2, envoltorio: 4, carbon: false, mensaje: 'Has sido muy bueno este año… o eso dicen. Te dejo esto en vez de carbón. 👑', de: null },
	{ id: -3, envoltorio: 2, carbon: true, mensaje: 'Esto por lo del nenúfar. Tú sabrás lo que hiciste. 🪨', de: null },
];

/** El carbón de Enrique, tal y como sale entre los recibidos (en la base, privado.recibido_enrique) */
const CARBON_ENRIQUE: Omit<Recibido, 'abierto'> = {
	id: 0,
	envoltorio: 5,
	carbon: true,
	enrique: true,
	mensaje: 'Por tirarme del nenúfar con el traje de paje real. Mira cómo me lo has dejado. Esto va directo a la lista. 🪨🐸',
	de: { nombre: 'Enrique', apodo: 'Paje real' },
};
/** En la demo, los que le han dejado (ninguno con `?sinregalos`, salvo el de Enrique si lo ha tirado) */
export function recibidosDemo(): Omit<Recibido, 'abierto'>[] {
	let enrique = false;
	try {
		enrique = localStorage.getItem(CLAVE_DEMO_ENRIQUE) !== null;
		if (sessionStorage.getItem(PROBAR_NADA) === '1') return enrique ? [CARBON_ENRIQUE] : [];
	} catch {
		// Nada
	}
	return enrique ? [...RECIBIDOS_DEMO, CARBON_ENRIQUE] : RECIBIDOS_DEMO;
}
function cumpleDemo() {
	try {
		return sessionStorage.getItem(PROBAR_CUMPLE) === '1';
	} catch {
		return false;
	}
}

// ── RPC ──

/** RPC `mis_regalos(clave)`: los que ha dejado y los que le han dejado */
export async function misRegalos(): Promise<MisRegalos> {
	const f = fase();
	if (usaBD() && !probando()) return rpcConClave<MisRegalos>('mis_regalos');
	if (usaBD()) return { ...(await rpcConClave<MisRegalos>('mis_regalos')), fase: f };
	const d = leerDemo();
	const cumple = cumpleDemo();
	return {
		fase: f,
		sin_limite: cumple,
		quedan: cumple ? null : Math.max(0, MAXIMO - deHoy(d)),
		enviados: d.enviados,
		tabla: f === 'abrir' && (!recibidosDemo().length || recibidosDemo().some((r) => d.abiertos.includes(r.id))),
		cuantos_recibidos: recibidosDemo().length,
		recibidos: f === 'abrir' ? recibidosDemo().map((r) => ({ ...r, abierto: d.abiertos.includes(r.id), voto: d.votos?.[r.id] ?? null })) : null,
	};
}

/**
 * RPC `regalar(clave, para[], envoltorio, mensaje, anonimo, carbon)`: a una persona (o a varias, si es cumpleañero).
 * Devuelve si con este se ha llevado la pegatina «Rey Mago». Errores: 'fecha', 'para', 'texto', 'datos', 'limite', 'repetido'.
 */
export async function regalar(para: (Persona & { id: string })[], envoltorio: number, mensaje: string, anonimo: boolean, carbon: boolean): Promise<boolean> {
	if (usaBD())
		return (await rpcConClave<{ pegatina: boolean }>('regalar', { para: para.map((p) => p.id), envoltorio, mensaje, anonimo, carbon })).pegatina;
	const d = leerDemo();
	const cumple = cumpleDemo();
	if (!para.length || (!cumple && para.length !== 1)) throw new Error('para');
	if (!mensaje.trim() || mensaje.trim().length > MAX_LETRAS) throw new Error('texto');
	if (!cumple && deHoy(d) >= MAXIMO) throw new Error('limite');
	if (!cumple && d.enviados.some((e) => e.para.id === para[0].id)) throw new Error('repetido');
	const creado = new Date().toISOString();
	const nuevos = para.map((p, i) => ({ id: Date.now() + i, para: p, envoltorio, mensaje: mensaje.trim(), anonimo, carbon, creado }));
	guardarDemo({ ...d, enviados: [...d.enviados, ...nuevos] });
	return (await import('./pegatinas')).darDemo('rey-mago', true);
}

/** RPC `quitar_regalo(clave, regalos[])`: los que se dejaron juntos se quitan juntos. Errores: 'fecha', 'no-existe'. */
export async function quitarRegalo(ids: number[]) {
	if (usaBD()) return rpcConClave<void>('quitar_regalo', { regalos: ids });
	const d = leerDemo();
	guardarDemo({ ...d, enviados: d.enviados.filter((e) => !ids.includes(e.id)) });
}

/**
 * RPC `abrir_regalo(clave, regalo)`. Devuelve si se acaba de llevar la pegatina «Carbón de Enrique» (al abrir el 0).
 * Errores: 'fecha', 'no-existe'.
 */
export async function abrirRegalo(id: number): Promise<boolean> {
	if (usaBD()) return rpcConClave<boolean>('abrir_regalo', { regalo: id });
	const d = leerDemo();
	guardarDemo({ ...d, abiertos: [...new Set([...d.abiertos, id])] });
	return id === 0 && (await import('./pegatinas')).darDemo('carbon-enrique', true);
}

/**
 * RPC `valorar_regalo(clave, regalo, voto)`. Lo ve quien lo dejó y suma en la tabla. Errores: 'fecha', 'no-existe' (o sin
 * abrir), 'cerrada' (la tabla ya se cerró y ese voto contó).
 */
export async function valorarRegalo(id: number, voto: Voto) {
	if (usaBD()) return rpcConClave<void>('valorar_regalo', { regalo: id, voto });
	const d = leerDemo();
	guardarDemo({ ...d, votos: { ...d.votos, [id]: voto } });
}

/** RPC `tabla_67(clave)`: quién se lleva más puntos con sus regalos */
export async function tabla67(): Promise<Tabla67> {
	if (usaBD()) return rpcConClave<Tabla67>('tabla_67');
	const cerrada = tablaCerrada();
	const filas = [
		{ id: 'demo-1', nombre: 'Lucía Demo', apodo: 'Luci', seis_siete: 3, meh: 1, no: 0 },
		{ id: 'demo-2', nombre: 'Marcos Demo', apodo: null, seis_siete: 2, meh: 2, no: 1 },
		{ id: 'demo-3', nombre: 'Irene Demo', apodo: null, seis_siete: 1, meh: 0, no: 2 },
	].map((f, i) => ({ ...f, puesto: i + 1, puntos: f.seis_siete * PUNTOS['67'] + f.meh * PUNTOS.meh, yo: false }));
	return { cerrada, cierra: new Date(CIERRE).toISOString(), votos: 12, anonimos: 0, filas };
}

/**
 * RPC `dejar_carbon_enrique(clave)`: lo ha tirado del nenúfar mientras iba de paje (las fechas las comprueba la base).
 * Devuelve si se lo acaba de dejar (uno por persona).
 */
export async function dejarCarbonEnrique(): Promise<boolean> {
	if (usaBD()) return rpcConClave<boolean>('dejar_carbon_enrique');
	try {
		if (localStorage.getItem(CLAVE_DEMO_ENRIQUE) !== null) return false;
		localStorage.setItem(CLAVE_DEMO_ENRIQUE, '1');
		return true;
	} catch {
		return false;
	}
}

/** Lo que se le dice si algo falla */
export function mensajeError(e: unknown): string {
	const codigo = e instanceof Error ? e.message : '';
	return (
		{
			fecha: 'Los regalos se dejan hasta el 6 de enero a las 8 de la mañana, y a esa hora se abren.',
			para: 'Elige a quién se lo dejas (a ti mismo no vale).',
			texto: `Escribe un mensaje (como mucho ${MAX_LETRAS} letras).`,
			limite: `Ya has dejado tus ${MAXIMO} regalos de hoy. Si quieres cambiar uno, quita antes otro de los de hoy.`,
			repetido: 'A esa persona ya le has dejado un regalo.',
			'sin-abrir': 'Abre antes tu primer regalo.',
			cerrada: 'La tabla ya está cerrada: lo que votaste se queda como está.',
			'no-existe': 'Ese regalo ya no está.',
			sesion: 'Tu sesión ha caducado: vuelve a entrar.',
		}[codigo] ?? 'No se ha podido. Prueba otra vez en un momento.'
	);
}
