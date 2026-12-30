// Día de Reyes: Enrique, de paje, se queda con los regalos de cada uno y los esconde por la web. Un Enrique por regalo
// (como mucho uno por página: con más regalos, algún Enrique lleva varios en el saco), asomado por un borde de la
// página. Al tocarlo, sus regalos se pueden abrir (Regalos.astro); con todos abiertos, la carta «Reyes» (Reyes.astro).
// Lo encontrado se recuerda en el móvil; lo abierto, en la base (en otro móvil, lo ya abierto no hay que buscarlo).
// Pasado el día de Reyes, lo que quede se abre sin buscar.
import { leerSesion } from '../registro/sesion';
import { esconderRegalos, type Recibido } from './regalos';
import { esReyes } from './reyes';

export const PAGINAS = [
	{ ruta: '/', nombre: 'Inicio' },
	{ ruta: '/participantes', nombre: 'Participantes' },
	{ ruta: '/estanco', nombre: 'el Estanco' },
	{ ruta: '/canciones', nombre: 'Canciones' },
	{ ruta: '/juegos', nombre: 'Juegos' },
	{ ruta: '/fotos', nombre: 'Fotos' },
];

const yo = () => leerSesion()?.id ?? 'demo';
const clave = () => `trio-paje-encontrados:${yo()}`;

/** Los Enriques que ya ha encontrado (en este móvil) */
export function encontrados(): number[] {
	try {
		return JSON.parse(localStorage.getItem(clave()) ?? '[]');
	} catch {
		return [];
	}
}
export function apuntarEncontrado(k: number) {
	try {
		localStorage.setItem(clave(), JSON.stringify([...new Set([...encontrados(), k])]));
	} catch {
		// Sin almacenamiento: se abren igual hasta que recargue
	}
}

/** Cuántos Enriques: uno por regalo, como mucho uno por página */
export const cuantosEnriques = (regalos: number) => Math.min(regalos, PAGINAS.length);
/** Qué Enrique lleva el regalo `indice` */
export const enriqueDe = (indice: number, regalos: number) => indice % cuantosEnriques(regalos);
/** En qué página está el Enrique `k` (cada invitado los tiene en sitios distintos) */
export function paginaDe(k: number) {
	let h = 0;
	for (const c of yo()) h = (h * 31 + c.charCodeAt(0)) >>> 0;
	return PAGINAS[(k + h) % PAGINAS.length];
}

/** El día de Reyes, los regalos sin abrir los tiene Enrique hasta que lo encuentras */
export function esconder() {
	esconderRegalos((indice, todos: Recibido[]) => {
		if (!esReyes()) return null;
		const k = enriqueDe(indice, todos.length);
		return encontrados().includes(k) ? null : paginaDe(k).nombre;
	});
}
