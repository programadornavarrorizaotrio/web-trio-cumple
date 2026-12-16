import { rpcConClave, usaBD } from '../../lib/rpc';

// Juegos para la fiesta (supabase/migrations/…_propuestas.sql): RPC `listar_juegos(clave)` y
// `proponer_juego(clave, …)`. El límite lo comprueba también el servidor (privado.max_juegos). Sin registro en la
// base de datos, los propios se guardan en este navegador y se mezclan con unos de ejemplo.
export const MAX_JUEGOS = 3;

export type Lugar = 'dentro' | 'fuera' | 'igual';

export interface Juego {
	id: string;
	titulo: string;
	reglas: string;
	minJugadores: number;
	maxJugadores: number | null;
	lugar: Lugar;
	autor: string;
	/** Lo propuso el invitado actual */
	mio?: boolean;
}

const EJEMPLO: Juego[] = [
	{
		id: 'j1',
		titulo: 'Beer pong',
		reglas: 'Dos equipos, seis vasos por lado. Si la metes, el otro bebe y quita el vaso. Gana quien deje al rival sin vasos.',
		minJugadores: 4,
		maxJugadores: 4,
		lugar: 'fuera',
		autor: 'Sergio Gil',
	},
	{
		id: 'j2',
		titulo: 'Mímica por equipos',
		reglas: 'Cada equipo escribe títulos de películas. Uno los representa sin hablar y su equipo tiene un minuto para adivinarlo.',
		minJugadores: 6,
		maxJugadores: null,
		lugar: 'dentro',
		autor: 'Lucía Martín',
	},
	{
		id: 'j3',
		titulo: 'El rey de la pista',
		reglas: 'Suena una canción y todos bailan. Quien pare antes que la música queda eliminado. El último en pie elige la siguiente.',
		minJugadores: 5,
		maxJugadores: null,
		lugar: 'igual',
		autor: 'Pencho',
	},
];

const CLAVE_DEMO = 'trio-demo-juegos';

function propios(): Juego[] {
	try {
		return JSON.parse(localStorage.getItem(CLAVE_DEMO) ?? '[]');
	} catch {
		return [];
	}
}

/** Del más nuevo al más antiguo, con `mio` marcado */
export async function listarJuegos(): Promise<Juego[]> {
	if (usaBD()) return rpcConClave<Juego[]>('listar_juegos');
	return [...propios(), ...EJEMPLO];
}

/** Errores: 'limite', 'datos', 'sesion'. */
export async function proponerJuego(juego: Omit<Juego, 'id' | 'mio'>): Promise<Juego> {
	if (usaBD())
		return rpcConClave<Juego>('proponer_juego', {
			titulo: juego.titulo,
			reglas: juego.reglas,
			min_jugadores: juego.minJugadores,
			max_jugadores: juego.maxJugadores,
			lugar: juego.lugar,
		});
	const lista = propios();
	if (lista.length >= MAX_JUEGOS) throw new Error('limite');
	const nuevo = { ...juego, id: `local-${Date.now()}`, mio: true };
	localStorage.setItem(CLAVE_DEMO, JSON.stringify([nuevo, ...lista]));
	return nuevo;
}

export const textoLugar: Record<Lugar, string> = { dentro: '🏠 Dentro', fuera: '🌳 Fuera', igual: '🤷 Donde sea' };

export const textoJugadores = (j: Pick<Juego, 'minJugadores' | 'maxJugadores'>) =>
	j.maxJugadores === null
		? `${j.minJugadores}+ personas`
		: j.minJugadores === j.maxJugadores
			? `${j.minJugadores} personas`
			: `${j.minJugadores}–${j.maxJugadores} personas`;
