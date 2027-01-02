// Día de Reyes (24 horas desde el 6 de enero de 2027 a las 8 de la mañana, cuando se abren los regalos): la llegada
// de los Reyes del trío (Reyes.astro, la primera vez que se entra ese día; al final, la carta «Reyes» si le han dejado
// algo, y luego se abren los regalos de Regalos.astro). La base, en …_reyes.sql (las mismas
// fechas). Sin base de datos (demo), la carta se guarda en el navegador.
import { rpcConClave, usaBD } from '../../lib/rpc';
import { EXIGIR_REGISTRO } from '../registro/sesion';

const DESDE = Date.parse('2027-01-06T08:00:00+01:00');
const HASTA = Date.parse('2027-01-07T08:00:00+01:00');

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

/** Es el día de Reyes (del 6 a las 8:00 al 7 a las 8:00) */
export function esReyes(): boolean {
	if (probando()) return true;
	const ahora = Date.now();
	return ahora >= DESDE && ahora < HASTA;
}

// Enrique va de paje real (en enriquIA) mientras dura lo de Reyes: desde que acaba Año Nuevo (2 de enero, 12:01)
// hasta que acaba el día de Reyes. En local y en las previews, también con `?reyes` o `?regalos=…`.
export const PAJE_DESDE = Date.parse('2027-01-02T12:01:00+01:00');
export const PAJE_HASTA = HASTA;
/** Enrique va de paje real */
export function esPaje(): boolean {
	if (probando()) return true;
	try {
		// `?regalos=…` lo apunta regalos.ts, que puede cargar después: se mira también en la dirección
		const q = new URLSearchParams(location.search).get('regalos');
		if (sessionStorage.getItem('trio-probar-regalos') || ((import.meta.env.DEV || !EXIGIR_REGISTRO) && (q === 'enviar' || q === 'abrir'))) return true;
	} catch {
		// Nada
	}
	const ahora = Date.now();
	return ahora >= PAJE_DESDE && ahora < HASTA;
}

/**
 * En qué momento del paje estamos: 'recuperado' (el 2 de enero: se acaba de recuperar de la resaca de Año Nuevo),
 * 'paje' (del 3 al 6 a las 8:00), 'reyes' (las 24 horas siguientes) o null (el resto del año). Para probarlo, `?paje=recuperado`.
 */
export type DiaPaje = 'recuperado' | 'paje' | 'reyes';
const RECUPERADO_HASTA = Date.parse('2027-01-03T00:00:00+01:00');
const PROBAR_PAJE = 'trio-probar-paje';
try {
	if ((import.meta.env.DEV || !EXIGIR_REGISTRO) && new URLSearchParams(location.search).get('paje') === 'recuperado') sessionStorage.setItem(PROBAR_PAJE, 'recuperado');
} catch {
	// Nada
}
export function diaPaje(): DiaPaje | null {
	if (!esPaje()) return null;
	if (esReyes()) return 'reyes';
	const ahora = Date.now();
	if (ahora >= PAJE_DESDE && ahora < HASTA) return ahora < RECUPERADO_HASTA ? 'recuperado' : 'paje';
	// Probando, fuera de fechas: de paje (o recién recuperado, si se pide)
	try {
		return sessionStorage.getItem(PROBAR_PAJE) === 'recuperado' ? 'recuperado' : 'paje';
	} catch {
		return 'paje';
	}
}

/** Lo que dice Enrique de paje en Inicio (una al azar) */
export const FRASES_PAJE: Record<DiaPaje, string[]> = {
	recuperado: [
		'Ya me he recuperado de la resaca de Año Nuevo. Más o menos. 🥴 Ahora soy paje real: hasta el 5, deja regalos.',
		'Doce moscas y medio cava… Ya estoy bien, ya. Bueno, casi. Y ahora los Reyes me han hecho su paje.',
		'Resaca superada. 💪 Nuevo trabajo: paje real. Con lista de quién se ha portado mal y todo. 📜',
	],
	paje: [
		'Soy paje real. Tengo la lista de los buenos… y un saco de carbón para los demás.',
		'Deja tus regalos antes del día 6. Los Reyes del trío no esperan a nadie.',
		'¿Te has portado bien este año? Yo lo tengo todo apuntado. 📜',
	],
	reyes: [
		'¡Han pasado los Reyes! Abre tus regalos, anda.',
		'Penchor, Gasjuan y Baltafran ya se han ido. Yo me quedo a repartir el carbón. 🪨',
	],
};

/** En los días del paje, si tocas el nenúfar, te apunta en la lista del carbón (el primer aviso de cada ronda del
 * huevo de pascua de Inicio, Recorrido.astro) */
export const NENUFAR_PAJE = [
	'¡Eh! Que soy paje real. Te apunto, ¿eh? 📜',
	'Apuntado. En la lista del carbón. 🪨',
	'Otra más y te subrayo. Dos veces. 📝',
	'Ya van tres líneas con tu nombre. Penchor se va a enterar.',
	'Gasjuan ha visto la lista. No le ha gustado nada.',
	'Baltafran ya está llenando tu saco de carbón.',
	'Tienes carbón hasta el año 20267. Tú sabrás.',
];

/** Cuántas veces hay que tirarlo del nenúfar, en la misma visita (si recargas, se seca), para que deje su carbón */
export const CAIDAS_CARBON = 3;
/**
 * Lo que dice Enrique de paje al volver al nenúfar tras la caída número `caida` de esta visita. `carbon`: en la tercera,
 * si acaba de dejar su carbón ('nuevo') o ya lo había dejado otro día ('ya').
 */
export function vueltaPaje(caida: number, carbon: 'nuevo' | 'ya' | null, dia: DiaPaje): string {
	if (caida === 1) return '¡Me has empapado el traje de paje! 💧 Te aviso: como me tires otra vez, te apunto en la lista del carbón.';
	if (caida === 2) return '¡Estoy chorreando! 💦 Una más y te dejo carbón de verdad. Y date prisa: si recargas, me seco.';
	if (caida === CAIDAS_CARBON) {
		if (carbon === 'nuevo')
			return dia === 'reyes'
				? '¡Se acabó! Tres chapuzones con el traje de paje. Toma mi carbón: lo tienes en tus regalos. 🪨'
				: '¡Se acabó! Tres chapuzones con el traje de paje. Te he dejado mi carbón: lo verás el día de Reyes entre tus regalos. 🪨';
		if (carbon === 'ya') return 'Ya te dejé mi carbón. ¿Qué más quieres? Déjame secarme. 🫠';
	}
	return 'Sigo empapado. Y tú sigues en la lista. 📜';
}

/**
 * RPC `premio_reyes(clave)`: la carta «Reyes», ya vista, para los que el día de Reyes han abierto todos sus regalos
 * (los que Enrique les ha escondido por la web: pajeEscondido.ts). La fecha y los regalos los comprueba la base. `carta`: la tiene; `nueva`: se la acaban de dar.
 */
export interface PremioReyes {
	carta: boolean;
	nueva: boolean;
}
export async function premioReyes(): Promise<PremioReyes> {
	if (usaBD()) return rpcConClave<PremioReyes>('premio_reyes');
	const recibidos = (await (await import('./regalos')).misRegalos()).recibidos ?? [];
	if (!esReyes() || !recibidos.length || recibidos.some((r) => !r.abierto)) return { carta: false, nueva: false };
	return { carta: true, nueva: await (await import('./acabados')).darDemo('reyes') };
}

/** El resumen de la noche: solo los totales (sin nombres: nada de spoilers) */
export interface ResumenReyes {
	regalos: number;
	carbones: number;
}
/** RPC `resumen_reyes(clave)`. Error: 'fecha'. */
export async function resumenReyes(): Promise<ResumenReyes> {
	if (usaBD()) return rpcConClave<ResumenReyes>('resumen_reyes');
	return { regalos: 87, carbones: 23 };
}
