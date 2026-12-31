// Pegatinas del cromo: premios pequeños de los easter eggs y de algunos rangos de la liga (regalosRango.ts). Cada invitado pega hasta tres en su carta, encima de la
// versión que lleve (acabados.ts). La base, en supabase/migrations/…_pegatinas.sql.
// Una nueva = una fila en la tabla `pegatinas`, su texto aquí y su dibujo en pegatinasDibujos.ts.
import { rpcConClave, usaBD } from '../../lib/rpc';
import { DIBUJOS, medalla } from './pegatinasDibujos';
import type { Cromo } from './tipos';
import { REGALOS_RANGO, pegatinaDeRango } from './regalosRango';
import './pegatinas.css';

export type PegatinaId = 'buho' | 'rayado' | 'arruinado' | 'diablillo' | 'pesado' | 'fisgon' | 'nostalgico' | 'minion' | 'primera-sangre' | 'pentakill' | 'tryhard' | 'toca-cesped' | 'paparazzi' | 'claude' | 'buzon' | 'nuevo-look' | 'six-seven' | 'racha' | 'cuenta-exacta' | 'coreografia' | 'enganchado' | 'pareja-diseno' | 'inocente' | 'doce-moscas' | 'semana-grande' | 'rey-mago' | 'carbon-enrique' | 'romero';
/** Los tres sitios de la carta, en orden; null: vacío */
export type Huecos = (PegatinaId | null)[];

export const PEGATINAS: Record<PegatinaId, { titulo: string; logro: string }> = {
	buho: { titulo: 'Búho', logro: 'Por mirar tu carta entre las 4 y las 6 de la mañana. Vete a dormir.' },
	rayado: { titulo: 'Disco rayado', logro: 'Por hacer scratch con el tocadiscos. Ese vinilo costó dinero.' },
	arruinado: { titulo: 'Arruinado', logro: 'Por perder hasta el último LP en el casino. La banca te da las gracias.' },
	diablillo: { titulo: 'Diablillo', logro: 'Por sacar el 7 en dos tiradas seguidas. Lo tuyo es un don.' },
	pesado: { titulo: 'Pesado', logro: 'Por tirar a la rana al agua seis veces seguidas. Ya ha llamado a su abogado.' },
	fisgon: { titulo: 'Fisgón', logro: 'Por mirar la carta de todo el mundo, una por una.' },
	nostalgico: { titulo: 'Nostálgico', logro: 'Por ver todas las fotos de las ediciones anteriores. Qué jóvenes éramos.' },
	minion: { titulo: 'Minion', logro: 'Por llegar a Bronce en la liga. Por algo se empieza.' },
	'primera-sangre': { titulo: 'Primera sangre', logro: 'Por llegar a Plata en la liga. Ya te temen.' },
	pentakill: { titulo: 'Pentakill', logro: 'Por llegar a Platino en la liga. Cinco de cinco.' },
	tryhard: { titulo: 'Tryhard', logro: 'Por llegar a Esmeralda en la liga. Se te nota el sudor.' },
	'toca-cesped': { titulo: 'Toca césped', logro: 'Por llegar a Maestro en la liga. Sal a la calle un rato.' },
	paparazzi: { titulo: 'Paparazzi', logro: 'Por etiquetar o mencionar a 3 personas distintas en Tuenti. Nadie está a salvo.' },
	claude: { titulo: 'Claude', logro: 'Por nombrar o mencionar a Claude en Tuenti. Te lo agradece.' },
	buzon: { titulo: 'Buzón', logro: 'Por dejarle una sugerencia a enriquIA. Los organizadores te leen (a veces).' },
	'nuevo-look': { titulo: 'Nuevo look', logro: 'Por cambiar la foto de tu carta. Con permiso de los organizadores, que esto no es Instagram.' },
	'six-seven': { titulo: 'Six seven', logro: 'Por poner 67 sesenta y siete veces en Tuenti. 🫴🫴 Ya no tiene gracia. Bueno, sí.' },
	racha: { titulo: 'Racha', logro: 'Por entrar 7 días seguidos en la web. Que no se te apague la llama.' },
	'cuenta-exacta': { titulo: 'Cuenta exacta', logro: 'Por hacer una reserva en el estanco de 67,00 € justos. Ni un céntimo más.' },
	coreografia: { titulo: 'Trío bailón', logro: 'Por hacer bailar a los tres cumpleañeros a la vez. Nadie sabe quién lleva a quién.' },
	'pareja-diseno': { titulo: 'Pareja de diseño', logro: 'Por cambiar vuestra carta dúo y que los dos estuvierais de acuerdo. Eso sí que tiene mérito.' },
	enganchado: { titulo: 'Enganchado', logro: 'Por entrar en la web más de 10 veces en un mismo día. ¿Tú no tienes vida?' },
	inocente: { titulo: 'Inocente', logro: 'Por caer en las ocho inocentadas del día de los Inocentes. Llevas el monigote pegado en la espalda.' },
	'doce-moscas': { titulo: 'Mosca fiestera', logro: 'Por encontrar las 12 moscas de Año Nuevo. Esta se ha librado de Enrique y se ha ido de fiesta.' },
	'semana-grande': { titulo: 'Semana grande', logro: 'Por entrar en la web los 7 primeros días del año, sin faltar ni uno. 7 de 7.' },
	'rey-mago': { titulo: 'Rey Mago', logro: 'Por dejarle un regalo de Reyes a otro invitado. Sin camello, pero con detalle.' },
	'carbon-enrique': { titulo: 'Carbón de Enrique', logro: 'Por tirar a Enrique del nenúfar cuando iba de paje real. Te dejó carbón. Mojado. 🪨🐸' },
	romero: { titulo: 'Romero', logro: 'Por subir a La Santa el 7 de enero: 7 km de romería detrás de Enrique (vestido de Santa Eulalia, nadie se lo pidió).' },
};

/** Una casilla de la colección: o la tiene, o es un secreto sin descubrir (se ve el dibujo, de pista), o (con `rango`) se gana en ese rango */
export type CasillaPegatina = { oculta: true; id?: PegatinaId; rango?: string } | { oculta?: undefined; id: PegatinaId; nueva: boolean; hueco: 1 | 2 | 3 | null };

/** El dibujo. Va como <svg> dentro de la página (no como imagen): así sale también en la carta descargada en el iPhone. */
export function dibujoPegatina(id: PegatinaId) {
	const span = document.createElement('span');
	span.className = 'pegatina';
	span.dataset.pegatina = id;
	span.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">${DIBUJOS[id]}</svg>`;
	return span;
}

/** La medalla de campeón. `juegos`: los minijuegos en los que va primero; se dibuja el primero de la lista. */
export function dibujoMedalla(juegos: string[]) {
	const span = document.createElement('span');
	span.className = 'pegatina pegatina-campeon';
	span.innerHTML = `<svg viewBox="0 -14 100 114" aria-hidden="true">${medalla(juegos[0], juegos.length)}</svg>`;
	return span;
}

/** Pone en una carta (grande o pequeña) las pegatinas que lleva y, si va primero en algún minijuego, la medalla.
 *  Las que esta versión de la web no conozca, se saltan. */
export function pintarPegatinas(carta: HTMLElement, { pegatinas: huecos, campeon }: Pick<Cromo, 'pegatinas' | 'campeon'>) {
	carta.querySelector(':scope > .pegatinas')?.remove();
	const puestas = (huecos ?? []).flatMap((id, i) => {
		if (!id || !(id in DIBUJOS)) return [];
		const p = dibujoPegatina(id);
		p.dataset.hueco = String(i + 1);
		return [p];
	});
	if (campeon?.length) puestas.unshift(dibujoMedalla(campeon));
	if (!puestas.length) return;
	const capa = document.createElement('span');
	capa.className = 'pegatinas';
	capa.append(...puestas);
	carta.append(capa);
}

// ── Sin base de datos: se guarda en el navegador ──
const CLAVE_DEMO = 'trio-demo-pegatinas';
type Demo = Partial<Record<PegatinaId, { vista: boolean; hueco: 1 | 2 | 3 | null }>>;
function leerDemo(): Demo {
	try {
		return JSON.parse(localStorage.getItem(CLAVE_DEMO) ?? '{}');
	} catch {
		return {};
	}
}
const guardarDemo = (d: Demo) => localStorage.setItem(CLAVE_DEMO, JSON.stringify(d));
export function darDemo(id: PegatinaId, vista = false) {
	const d = leerDemo();
	if (d[id]) return false;
	guardarDemo({ ...d, [id]: { vista, hueco: null } });
	return true;
}
/** Las que lleva puestas el invitado de ejemplo */
export function pegatinasDemo(): Huecos {
	const d = leerDemo();
	return [1, 2, 3].map((h) => (Object.keys(d) as PegatinaId[]).find((id) => d[id]!.hueco === h) ?? null);
}

// ── RPC ──

/** RPC `mis_pegatinas(clave)`: la colección, en orden. Si es de madrugada, de paso da la del búho. */
export async function misPegatinas(): Promise<CasillaPegatina[]> {
	// Las que esta versión de la web no conoce (una nueva que aún no ha llegado, o una que se quitó) se saltan:
	// si no, el panel de pegatinas no se podría pintar
	if (usaBD()) return (await rpcConClave<CasillaPegatina[]>('mis_pegatinas')).filter((c) => !c.id || c.id in PEGATINAS);
	if ([4, 5].includes(new Date().getHours())) darDemo('buho');
	const d = leerDemo();
	const rangoDe = (id: PegatinaId) => Object.keys(REGALOS_RANGO).find((r) => pegatinaDeRango(r) === id);
	return (Object.keys(PEGATINAS) as PegatinaId[]).map((id) => (d[id] ? { id, nueva: !d[id].vista, hueco: d[id].hueco } : { oculta: true, id, ...(rangoDe(id) && { rango: rangoDe(id) }) }));
}

/**
 * RPC `campeones_minijuegos(clave)`: quién va primero en cada minijuego, por id de invitado (delante, el juego en el que
 * más LP ha sacado). Si falla, nadie: el álbum sale igual, sin medallas. Sin base de datos, nadie tampoco.
 */
export async function campeonesMinijuegos(): Promise<Record<string, string[]>> {
	if (!usaBD()) return {};
	return rpcConClave<Record<string, string[]>>('campeones_minijuegos').catch(() => ({}));
}

/** RPC `pegatinas_vistas(clave)`: ya se le han enseñado las nuevas */
export async function pegatinasVistas(): Promise<void> {
	if (usaBD()) return rpcConClave<void>('pegatinas_vistas');
	const d = leerDemo();
	for (const p of Object.values(d)) p.vista = true;
	guardarDemo(d);
}

/** RPC `poner_pegatina(clave, pegatina, hueco)`: la pega en ese sitio (y guarda la que hubiera); con null, la despega */
export async function ponerPegatina(pegatina: PegatinaId, hueco: 1 | 2 | 3 | null): Promise<void> {
	if (usaBD()) return rpcConClave<void>('poner_pegatina', { pegatina, hueco });
	const d = leerDemo();
	if (hueco) for (const p of Object.values(d)) if (p.hueco === hueco) p.hueco = null;
	if (d[pegatina]) d[pegatina].hueco = hueco;
	guardarDemo(d);
}

/**
 * RPC `ganar_pegatina(clave, pegatina)`: ha encontrado un secreto de los que cuenta la web. Devuelve si es la primera
 * vez, y entonces hay que enseñársela (mostrarPegatinaNueva): no vuelve a salir como nueva. Sin conexión o sin registrar devuelve false: el secreto se queda en la broma.
 */
export async function ganarPegatina(pegatina: 'rayado' | 'pesado' | 'fisgon' | 'nostalgico' | 'coreografia'): Promise<boolean> {
	try {
		return usaBD() ? await rpcConClave<boolean>('ganar_pegatina', { pegatina }) : darDemo(pegatina, true);
	} catch {
		return false;
	}
}

/**
 * Lleva la cuenta de lo ya visto en este móvil (cartas abiertas, fotos…). `ver(id)` apunta uno; devuelve true
 * cuando ya están todos los de `todos`.
 */
export function contarVistos(clave: string, todos: () => string[]) {
	const vistos = new Set<string>();
	try {
		for (const id of JSON.parse(localStorage.getItem(clave) ?? '[]')) vistos.add(id);
	} catch {
		// sin almacenamiento: cuenta solo lo de esta visita
	}
	return (id: string) => {
		if (!vistos.has(id)) {
			vistos.add(id);
			try {
				localStorage.setItem(clave, JSON.stringify([...vistos]));
			} catch {
				// igual
			}
		}
		const lista = todos();
		return lista.length > 0 && lista.every((x) => vistos.has(x));
	};
}
