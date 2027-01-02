// La Subida a La Santa (7 de enero): cada año, Santa Eulalia vuelve de Totana a su santuario de Sierra Espuña, 7 km de
// romería. En la web, Enrique va de Santa Eulalia y cada uno sube andando (a golpe de paso) los 7 km, con una parranda
// sonando (parranda.ts). Al llegar arriba, la pegatina «Romero»; y arriba se hace la mantellina (agua, limón, miel y
// anís, muy fría): Enrique la prueba y le pone nota. Con 90 o más, la carta «La Santa». Las mejores, en un ranking.
// Lo pinta SantaEulalia.astro; la base, …_santa_eulalia.sql.
// Del 7 de enero a las 8:00 (la romería sale de la iglesia de Santiago a las 9) al 8 a las 8:00, hora de Madrid. En
// local y en las previews, `?santa` lo activa en la pestaña.
import { rpcConClave, usaBD } from '../../lib/rpc';
import { EXIGIR_REGISTRO, leerSesion } from '../registro/sesion';

export const KM = 7;
/** Pasos de abajo arriba: 67 × 2 (cada uno, unos 52 m) */
export const PASOS = 134;
/** Pasos que lleva haber llegado al kilómetro `km` (repartidos: unos kilómetros piden 19 y otros 20) */
const pasosHasta = (km: number) => Math.round((PASOS * km) / KM);
/** Pasos que pide el kilómetro que empieza en `km` */
export const pasosDelKm = (km: number) => pasosHasta(km + 1) - pasosHasta(km);
export const SUBIDA_DESDE = Date.parse('2027-01-07T08:00:00+01:00');
export const SUBIDA_HASTA = Date.parse('2027-01-08T08:00:00+01:00');
const PROBAR = 'trio-probar-santa';

try {
	if ((import.meta.env.DEV || !EXIGIR_REGISTRO) && new URLSearchParams(location.search).has('santa')) sessionStorage.setItem(PROBAR, '1');
} catch {
	// Sin almacenamiento: solo en su día
}

/** Hoy se sube a La Santa */
export function esSubida(): boolean {
	try {
		if (sessionStorage.getItem(PROBAR) === '1') return true;
	} catch {
		// Nada
	}
	const ahora = Date.now();
	return ahora >= SUBIDA_DESDE && ahora < SUBIDA_HASTA;
}

/** Lo que va pasando por el camino, al llegar a cada kilómetro (el 7, el santuario). `receta`: lo que le cuenta un romero de
 *  la mantellina; con las tres pistas se saca (BUENA, más abajo), pero sin decir las cantidades. */
export const HITOS: { emoji: string; texto: string; receta?: { quien: string; dice: string } }[] = [
	{ emoji: '⛪', texto: 'Salís de la iglesia de Santiago a las 9 de la mañana. La carretera de La Santa está cortada hasta la una: hoy se sube andando.' },
	{ emoji: '📅', texto: 'La Santa bajó a Totana el 8 de diciembre y ha pasado allí un mes. Hoy vuelve a su casa.', receta: { quien: '👵 Una romera', dice: 'La mantellina, la mitad agua. La otra mitad, arte.' } },
	{ emoji: '🎸', texto: 'La romería sube con guitarras y panderetas. Tú tienes un botón. Algo es algo.' },
	{ emoji: '📜', texto: 'Hay romerías a La Santa desde, por lo menos, 1606. Enrique no estuvo en la primera (que se sepa).', receta: { quien: '👴 Un abuelo', dice: 'La miel y el anís son gemelos: lo que le eches a uno, al otro.' } },
	{ emoji: '🌹', texto: 'Santa Eulalia de Mérida es la patrona de Totana. Las rosas rojas, la cruz y el libro son suyos. Hoy, la cara de rana es de Enrique.' },
	{ emoji: '🥾', texto: 'Se recomienda calzado cómodo. Enrique va descalzo: es una rana. Ya queda poco.', receta: { quien: '🎸 El de la guitarra', dice: 'El limón le gana a la miel. Pero por poco, que si no, pones cara de limón.' } },
	{ emoji: '🔥', texto: '¡Santuario de La Santa! Arriba esperan la misa, los fuegos de alegría, la comida en el campo y la mantellina.' },
];

// ── Entre todos ──
/** Primera parada: 67 km entre todos */
export const PARADA_KM = 67;
/** La meta del día, en pasos de todos (unas 51 personas que lleguen arriba) */
export const META_PASOS = 6767;
/** Los pasos que hay en los kilómetros de todos */
export const pasosDeTodos = (total: number) => Math.round((total * PASOS) / KM);
/** «6.767»: en español, los números de cuatro cifras salen sin punto si no se pide */
export const conPunto = (n: number) => n.toLocaleString('es-ES', { useGrouping: 'always' } as unknown as Intl.NumberFormatOptions);

export interface Subida {
	/** Kilómetros que lleva (0 a 7) */
	km: number;
	/** Entre todos los invitados */
	total: number;
	/** Cuántos han llegado arriba */
	arriba: number;
	/** Su mejor mantellina (0 a 100), o null si aún no ha hecho ninguna */
	mantellina: number | null;
	/** Las 5 mejores mantellinas del día */
	ranking: { nombre: string; apodo: string | null; nota: number }[];
}
export interface Paso extends Subida {
	/** Si con este kilómetro acaba de ganar la pegatina y la carta */
	premio: boolean;
}

// ── Sin base de datos: en el navegador, con unos romeros inventados para que el total no salga vacío ──
const claveDemo = () => `trio-demo-subida:${leerSesion()?.id ?? 'demo'}`;
const OTROS = { total: 96, arriba: 9 };
const RANKING_DEMO = [
	{ nombre: 'Lucía Martín', apodo: 'Doble Grado', nota: 94 },
	{ nombre: 'Dani Navarro', apodo: 'El Rubio', nota: 81 },
	{ nombre: 'Paula Romero', apodo: 'Paulita Power', nota: 67 },
	{ nombre: 'Álvaro Ruiz', apodo: 'El Gamba', nota: 23 },
];
const claveMantellinaDemo = () => `trio-demo-mantellina:${leerSesion()?.id ?? 'demo'}`;
function mantellinaDemo(): number | null {
	try {
		const v = localStorage.getItem(claveMantellinaDemo());
		return v === null ? null : Number(v);
	} catch {
		return null;
	}
}
function rankingDemo(mia: number | null) {
	const todos = mia === null ? [...RANKING_DEMO] : [...RANKING_DEMO, { nombre: 'Tú', apodo: null, nota: mia }];
	return todos.sort((a, b) => b.nota - a.nota).slice(0, 5);
}
function leerDemo(): number {
	try {
		return Number(localStorage.getItem(claveDemo()) ?? 0) || 0;
	} catch {
		return 0;
	}
}
const demo = (km: number): Subida => {
	const mia = mantellinaDemo();
	return { km, total: OTROS.total + km, arriba: OTROS.arriba + (km >= KM ? 1 : 0), mantellina: mia, ranking: rankingDemo(mia) };
};

/** RPC `estado_subida(clave)` */
export async function estadoSubida(): Promise<Subida> {
	if (usaBD()) return rpcConClave<Subida>('estado_subida');
	return demo(leerDemo());
}

/**
 * RPC `subir_km(clave, km)`: ha llegado al kilómetro `km` (el siguiente al que tenía). Con el 7, la pegatina «Romero». Errores: 'fecha' (fuera del día), 'datos' (no es el siguiente), 'deprisa' (menos de 2 s desde el anterior).
 */
export async function subirKm(km: number): Promise<Paso> {
	if (usaBD()) return rpcConClave<Paso>('subir_km', { km });
	const antes = leerDemo();
	if (km !== antes + 1 || km > KM) throw new Error('datos');
	localStorage.setItem(claveDemo(), String(km));
	let premio = false;
	if (km === KM) premio = (await import('./pegatinas')).darDemo('romero', true);
	return { ...demo(km), premio };
}

// ── Los pasos de dentro de cada kilómetro, en el móvil (lo que cuenta en la base son los kilómetros) ──
const clavePasos = () => `trio-subida-pasos:${leerSesion()?.id ?? 'demo'}`;
export function pasosGuardados(): number {
	try {
		return Number(localStorage.getItem(clavePasos()) ?? 0) || 0;
	} catch {
		return 0;
	}
}
export function guardarPasos(n: number) {
	try {
		localStorage.setItem(clavePasos(), String(n));
	} catch {
		// Nada
	}
}

/** Una pandereta: un golpe de ruido agudo y unas sonajas */
let ac: AudioContext | null = null;
export function pandereta(fuerte = false) {
	try {
		ac ??= new AudioContext();
		const t = ac.currentTime;
		const largo = 0.18;
		const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * largo), ac.sampleRate);
		const datos = buf.getChannelData(0);
		for (let i = 0; i < datos.length; i++) datos[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / datos.length, 3);
		const ruido = ac.createBufferSource();
		ruido.buffer = buf;
		const filtro = ac.createBiquadFilter();
		filtro.type = 'bandpass';
		filtro.frequency.value = 6500 + Math.random() * 1500;
		filtro.Q.value = 1.2;
		const g = ac.createGain();
		g.gain.value = fuerte ? 0.5 : 0.28;
		ruido.connect(filtro).connect(g).connect(ac.destination);
		ruido.start(t);
		// El parche: un golpe grave y corto
		const osc = ac.createOscillator();
		osc.frequency.setValueAtTime(fuerte ? 180 : 220, t);
		osc.frequency.exponentialRampToValueAtTime(90, t + 0.08);
		const g2 = ac.createGain();
		g2.gain.setValueAtTime(fuerte ? 0.35 : 0.18, t);
		g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
		osc.connect(g2).connect(ac.destination);
		osc.start(t);
		osc.stop(t + 0.12);
	} catch {
		// Sin sonido
	}
}

// ── La mantellina: agua, limón, miel y anís, y muy fría (con hielo) ──
export type Ingrediente = 'agua' | 'limon' | 'miel' | 'anis';
export type Receta = Record<Ingrediente, number>;
/** La de la abuela, en % de la jarra (lo mismo en …_santa_eulalia.sql, privado.nota_mantellina) */
const BUENA: Receta = { agua: 50, limon: 20, miel: 15, anis: 15 };
/** Lo que cabe en la jarra, y lo mínimo para que cuente */
export const JARRA = 100;
export const MINIMO = 40;
export const NOTA_CARTA = 90;

/** Nota de 0 a 100: lo cerca que está de la buena (en proporción) y si lleva hielo */
export function notaMantellina(r: Receta, hielo: boolean): number {
	const total = r.agua + r.limon + r.miel + r.anis;
	if (total < MINIMO) return 0;
	const error = (Object.keys(BUENA) as Ingrediente[]).reduce((e, k) => e + Math.abs((r[k] * 100) / total - BUENA[k]), 0);
	return Math.max(0, Math.min(100, Math.round(100 - error * 1.25 - (hielo ? 0 : 10))));
}

/** Cuánto se aparta cada ingrediente de la buena, en puntos de la jarra (positivo: sobra) */
const desvio = (r: Receta, k: Ingrediente) => (r[k] * 100) / Math.max(1, r.agua + r.limon + r.miel + r.anis) - BUENA[k];
/** El ingrediente que más falta y cuánto (en puntos de la jarra) */
export function loQueFalta(r: Receta): { que: Ingrediente; cuanto: number } {
	const [que, d] = (Object.keys(BUENA) as Ingrediente[]).map((k) => [k, desvio(r, k)] as const).sort((a, b) => a[1] - b[1])[0];
	return { que, cuanto: Math.max(0, -d) };
}
/** Solo anís, hasta arriba. La primera vez no desbloquea nada. O sí (nadaNuevo.ts) */
export const soloAnis = (r: Receta) => r.anis === JARRA;

/** Lo que más se ha pasado (para la cara de Enrique): el ingrediente que más sobra, o null si va bien */
export function loQueSobra(r: Receta): Ingrediente | 'poca' | null {
	const total = r.agua + r.limon + r.miel + r.anis;
	if (total < MINIMO) return 'poca';
	let peor: Ingrediente | null = null;
	let mas = 6;
	for (const k of Object.keys(BUENA) as Ingrediente[]) {
		const sobra = desvio(r, k);
		if (sobra > mas) {
			mas = sobra;
			peor = k;
		}
	}
	return peor;
}

export interface Probada {
	nota: number;
	mejor: number;
	/** Si con esta acaba de ganar la carta «La Santa» */
	premio: boolean;
	/** Su primera jarra entera de anís */
	anis?: boolean;
	ranking: Subida['ranking'];
}

/**
 * RPC `hacer_mantellina(clave, agua, limon, miel, anis, hielo)`: la nota la pone la base. Solo arriba (7 km) y el día de
 * la Subida. Con 90 o más, la carta «La Santa». Errores: 'fecha', 'abajo' (no ha llegado arriba), 'datos'.
 */
export async function hacerMantellina(r: Receta, hielo: boolean): Promise<Probada> {
	if (usaBD()) return rpcConClave<Probada>('hacer_mantellina', { ...r, hielo });
	if (leerDemo() < KM) throw new Error('abajo');
	const nota = notaMantellina(r, hielo);
	const antes = mantellinaDemo();
	const mejor = Math.max(antes ?? 0, nota);
	localStorage.setItem(claveMantellinaDemo(), String(mejor));
	const premio = nota >= NOTA_CARTA && (await import('./acabados')).darDemo('la-santa');
	return { nota, mejor, premio, anis: soloAnis(r), ranking: rankingDemo(mejor) };
}
