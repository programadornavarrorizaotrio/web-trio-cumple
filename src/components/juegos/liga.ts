// La liga del Trío: equipos, puntos, rangos, ranking y premios.
//
// Contrato con la base de datos. Cada función llama a su RPC (supabase/migrations/…_liga.sql) cuando el
// invitado está registrado en la base de datos (`usaBD()`); si no, sigue con los datos simulados en el
// navegador (localStorage), que sirven para probar la web sin Supabase. Los dados, la ruleta y las cartas
// los decide el SERVIDOR; el navegador solo manda los puntos de los minijuegos de habilidad, con tope.
// El modo prueba (`?probar=si`) nunca toca la liga, tampoco con base de datos.
import fiesta from '../../data/fiesta.json';
import trio from '../../data/trio.json';
import { EXIGIR_REGISTRO, invitadoActual } from '../registro/sesion';
import { rpcConClave, usaBD } from '../../lib/rpc';
import { ABREN } from './apertura';

// ───────────────────────── Equipos ─────────────────────────

export type EquipoId = 'pencho' | 'fran' | 'juan';

export interface Equipo {
	id: EquipoId;
	nombre: string;
	lema: string;
	poster: string;
	/** Color del equipo en marcadores y barras */
	color: string;
	/** Su campeón del LoL: sale en la selección de equipo (las imágenes, en lol/imagenes.ts) */
	campeon: Campeon;
}

export interface Campeon {
	nombre: string;
	/** Título oficial del campeón */
	titulo: string;
	/** Nombre de sus archivos en lol/ (`<clave>-splash.jpg`, `<clave>-icono.png`) */
	clave: string;
	/** Dónde está el campeón en el splash (object-position), para que no se corte al recortarlo en vertical */
	foco: string;
}

const COLORES: Record<EquipoId, string> = { pencho: '#f0bc44', fran: '#6fa43a', juan: '#4a7fc1' };

const CAMPEONES: Record<EquipoId, Campeon> = {
	pencho: { nombre: 'Ezreal', titulo: 'El Explorador Prodigio', clave: 'ezreal', foco: '70% 25%' },
	fran: { nombre: "K'Sante", titulo: 'El Orgullo de Nazumah', clave: 'ksante', foco: '38% 20%' },
	juan: { nombre: 'Gragas', titulo: 'El Alborotador', clave: 'gragas', foco: '84% 30%' },
};

export const EQUIPOS: Equipo[] = trio.map((t) => ({
	id: t.slug as EquipoId,
	nombre: t.nombre,
	lema: t.lema,
	poster: t.poster,
	color: COLORES[t.slug as EquipoId],
	campeon: CAMPEONES[t.slug as EquipoId],
}));

export const equipoPorId = (id: EquipoId) => EQUIPOS.find((e) => e.id === id)!;

// ───────────────────────── Configuración ─────────────────────────
// Valores del sistema de puntos. TODO(admin): los editarán los organizadores; hoy son fijos.

export const CONFIG = {
	/** Tiradas de dados al día: el número que sale decide a qué juego toca jugar */
	tiradasEntreSemana: 1,
	tiradasFinDeSemana: 2,
	/** El día que abre la liga, para que prueben tres juegos. Ese día no sale el diablillo */
	tiradasEstreno: 3,
	/** Puntos que quita el diablillo (el 7 de los dados; en la ruleta el 67 es la casilla de la banca) */
	penalizacionDiablo: 10,
	/** Casino (ruleta y blackjack): las fichas que se pueden apostar y lo máximo por apuesta inicial */
	fichasCasino: [2, 5, 10],
	apuestaMaximaCasino: 10,
	/** A un número de la ruleta (paga 35 a 1): poco, para que un solo acierto no decida la liga */
	apuestaMaximaNumero: 1,
	/** Mesa VIP: desde este rango, y mientras se conserven sus LP, se puede apostar más fuerte */
	rangoVip: 'Gran Maestro',
	fichasVip: [50, 100],
	apuestaMaximaVip: 100,
	/** Veces que se puede repetir una partida que se quedó a medias (al recargar la página) */
	reintentosPartida: 1,
};

// ───────────────────────── Rangos ─────────────────────────
// Los diez del LoL, del Hierro al Challenger. Gran Maestro es la meta de quien juega casi todos los días (1 juego
// al día y 2 en fin de semana). A Challenger no se llega sin el casino: haría falta sacar más de 30 de media
// en las 75 tiradas, y solo los juegos sin tope pasan de ahí. Los mismos valores están en la tabla `rangos`.
// TODO(admin): editables.

export type Emblema = 'iron' | 'bronze' | 'silver' | 'gold' | 'platinum' | 'emerald' | 'diamond' | 'master' | 'grandmaster' | 'challenger';

export interface Rango {
	nombre: string;
	desde: number;
	/** Emblema del rango (lol/emblema-<emblema>.png) */
	emblema: Emblema;
}

export const RANGOS: Rango[] = [
	{ nombre: 'Hierro', desde: 0, emblema: 'iron' },
	{ nombre: 'Bronce', desde: 30, emblema: 'bronze' },
	{ nombre: 'Plata', desde: 80, emblema: 'silver' },
	{ nombre: 'Oro', desde: 150, emblema: 'gold' },
	{ nombre: 'Platino', desde: 240, emblema: 'platinum' },
	{ nombre: 'Esmeralda', desde: 350, emblema: 'emerald' },
	{ nombre: 'Diamante', desde: 470, emblema: 'diamond' },
	{ nombre: 'Maestro', desde: 700, emblema: 'master' },
	{ nombre: 'Gran Maestro', desde: 950, emblema: 'grandmaster' },
	{ nombre: 'Challenger', desde: 2500, emblema: 'challenger' },
];

export function rangoDe(puntos: number): { actual: Rango; siguiente: Rango | null } {
	let i = 0;
	while (i + 1 < RANGOS.length && puntos >= RANGOS[i + 1].desde) i++;
	return { actual: RANGOS[i], siguiente: RANGOS[i + 1] ?? null };
}

/** Si con esos puntos se entra en la mesa VIP del casino */
export const esVip = (puntos: number) => puntos >= RANGOS.find((r) => r.nombre === CONFIG.rangoVip)!.desde;

// ───────────────────────── Minijuegos ─────────────────────────

export type MinijuegoId = 'memory-cromos' | 'golpea-rana' | 'ruleta-casino' | 'blackjack' | 'tragaperras' | 'adivina-cromo' | 'conga-catan' | 'wordle-trio' | 'rana-voladora' | 'rana-calle' | 'tira-cana' | 'torre-cajas' | 'portero' | 'junta-copas' | 'esquiva-q';

export interface Minijuego {
	id: MinijuegoId;
	titulo: string;
	descripcion: string;
	/** Máximo de puntos por partida (0 en los de casino, donde se apuestan los puntos propios) */
	maxPuntos: number;
	/**
	 * Partida sin final, 1 LP por obstáculo y cada uno más difícil. `maxPuntos` no es una meta: está muy por encima de lo
	 * que se puede sacar, para que nadie mande al servidor una cifra inventada.
	 */
	sinTope?: boolean;
	/** Recurso de Catan que da el hexágono en el tablero */
	recurso: string;
	/** Juego de casino: sin tirada ni ficha, se puede jugar siempre y se apuestan puntos propios (ver `girarRuleta` y `repartirBlackjack`) */
	libre?: boolean;
	/** Lo corrige y lo puntúa el servidor, que guarda la partida a medias: no pasa por `empezarPartida` ni `registrarPartida` */
	servidor?: boolean;
	/** Si ya se puede jugar. Los que no, no entran en el reparto de números */
	disponible: boolean;
}

/**
 * El número que tiene hoy cada juego: si la tirada lo saca, toca jugar a ese. Están todos todos los días y lo que cambia
 * es el número; lo decide el servidor (tabla `liga_fichas`). Si dos juegos comparten número, al salir se sortea entre
 * ellos. Para añadir un juego basta con ponerlo aquí abajo, en partida.ts y en la tabla `minijuegos`.
 */
export type Fichas = Partial<Record<MinijuegoId, number[]>>;

export const MINIJUEGOS: Minijuego[] = [
	{ id: 'memory-cromos', titulo: 'Memory de cromos', descripcion: 'Encuentra las parejas de caras.', maxPuntos: 30, recurso: 'Papel', disponible: true },
	{ id: 'golpea-rana', titulo: 'Golpea la rana', descripcion: 'La rana asoma por los agujeros: tócala antes de que se esconda.', maxPuntos: 30, recurso: 'Filtros', disponible: true },
	{ id: 'ruleta-casino', titulo: 'Ruleta de casino', descripcion: 'Apuesta LP a colores, pares o números, a varias cosas a la vez si quieres, y gira. Si sale el 67, la banca se lo queda todo.', maxPuntos: 0, recurso: 'Casino', libre: true, disponible: true },
	{ id: 'blackjack', titulo: 'Blackjack', descripcion: 'Apuesta LP y acércate a 21 sin pasarte, más que la banca.', maxPuntos: 0, recurso: 'Casino', libre: true, disponible: true },
	{ id: 'tragaperras', titulo: 'Tragaperras', descripcion: 'Tres rodillos: si salen tres iguales, premio. El gordo es el triple 67.', maxPuntos: 0, recurso: 'Casino', libre: true, disponible: true },
	{ id: 'adivina-cromo', titulo: 'Adivina el cromo', descripcion: 'Una foto muy difuminada que se va aclarando: acierta quién es.', maxPuntos: 30, recurso: 'Tabaco', disponible: true },
	{ id: 'conga-catan', titulo: 'La conga de Catan', descripcion: 'Guía a la rana: cada cosa que comes suma a un invitado a la conga. Esquiva a los diablillos.', maxPuntos: 100, sinTope: true, recurso: 'Cebada', disponible: true },
	{ id: 'wordle-trio', titulo: 'Wordle del trío', descripcion: 'Adivina la palabra del día en pocos intentos.', maxPuntos: 30, recurso: 'Cerveza', servidor: true, disponible: true },
	{ id: 'rana-voladora', titulo: 'La rana voladora', descripcion: 'Aletea para colar a la rana por los huecos de las torres, cada vez más difíciles.', maxPuntos: 100, sinTope: true, recurso: 'Mineral', disponible: true },
	{ id: 'rana-calle', titulo: 'La rana cruza la calle', descripcion: 'Salta entre coches y barriles, cada vez con más tráfico.', maxPuntos: 100, sinTope: true, recurso: 'Ladrillo', disponible: true },
	{ id: 'tira-cana', titulo: 'Tira la caña', descripcion: 'El bar se llena: sirve una caña a cada cliente antes de que se canse.', maxPuntos: 100, sinTope: true, recurso: 'Trigo', disponible: true },
	{ id: 'torre-cajas', titulo: 'La torre de cajas', descripcion: 'Apila cajas de tabaco y de cerveza, cada vez más deprisa.', maxPuntos: 100, sinTope: true, recurso: 'Cartón', disponible: true },
	{ id: 'portero', titulo: 'El portero de la fiesta', descripcion: 'Decide quién pasa y quién no, con normas que cambian y cada vez menos tiempo.', maxPuntos: 100, sinTope: true, recurso: 'Lana', disponible: true },
	{ id: 'junta-copas', titulo: 'Junta las copas', descripcion: 'Junta bebidas iguales para hacerlas mayores, sin desbordar la cubitera.', maxPuntos: 100, sinTope: true, recurso: 'Hielo', disponible: true },
	{ id: 'esquiva-q', titulo: 'Esquiva la Q', descripcion: 'Coge monedas esquivando ganchos, flechas, bombas y rayos.', maxPuntos: 100, sinTope: true, recurso: 'Madera', disponible: true },
];

/** Del que más sale al que menos. Si hay más juegos que números, se vuelve a empezar: se comparten los que más salen */
const NUMEROS = [6, 8, 5, 9, 4, 10, 3, 11, 2, 12];

/** Los números de antes de que cambiaran cada día. TODO: quitarlo cuando las dos bases devuelvan `fichasHoy` */
const FICHAS_SIN_ROTACION: Fichas = {
	'golpea-rana': [6],
	'memory-cromos': [8],
	'conga-catan': [2, 5],
	'wordle-trio': [3, 10],
	'adivina-cromo': [9, 12],
	'rana-voladora': [4, 11],
};

/** El reparto de hoy con los datos simulados: un orden al azar, pero el mismo durante todo el día */
function fichasLocales(): Fichas {
	const azar = (texto: string) => [...texto].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
	const delDia = MINIJUEGOS.filter((m) => m.disponible && !m.libre)
		.map((m) => ({ id: m.id, orden: azar(`${hoy()} ${m.id} ${hoy()}`) }))
		.sort((a, b) => a.orden - b.orden);
	return Object.fromEntries(delDia.map(({ id }, i) => [id, [NUMEROS[i % NUMEROS.length]]]));
}

// ───────────────────────── Estado simulado ─────────────────────────

const CLAVE_DEMO = 'trio-demo-liga';

interface DiaLocal {
	/** Tiradas de dados gastadas ese día */
	tiradas: number;
	/** Juegos que le han tocado ese día (jugados o no) */
	asignados: MinijuegoId[];
	/** Veces que le ha salido el diablillo ese día */
	diablos?: number;
	/** Veces que ha empezado cada juego ese día */
	empezados?: Partial<Record<MinijuegoId, number>>;
}

interface Local {
	equipo: EquipoId | null;
	/** Puntos propios por día (YYYY-MM-DD en Madrid) y minijuego. La clave `diablo` guarda lo que le quitó el 7 y `casino` el neto del casino */
	partidas: Record<string, Record<string, number>>;
	dias: Record<string, DiaLocal>;
}

function leerLocal(): Local {
	try {
		return { equipo: null, partidas: {}, dias: {}, ...JSON.parse(localStorage.getItem(CLAVE_DEMO) ?? '{}') };
	} catch {
		return { equipo: null, partidas: {}, dias: {} };
	}
}

function guardarLocal(l: Local) {
	localStorage.setItem(CLAVE_DEMO, JSON.stringify(l));
}

/** Día de hoy en Madrid, para el límite de una partida diaria por minijuego. */
export function hoy(): string {
	return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());
}

const CLAVE_PRUEBA = 'trio-modo-prueba';

/**
 * Los interruptores de prueba de la URL (`?probar`, `?finde`, `?liga`) solo funcionan en local y en las previews,
 * como `?estanco=cerrado` o `?fiesta=hoy`: en producción (registro obligatorio) se ignoran.
 */
const PRUEBAS = import.meta.env.DEV || !EXIGIR_REGISTRO;
const parametro = (nombre: string) => (PRUEBAS ? new URLSearchParams(location.search).get(nombre) : null);

/**
 * Modo prueba para los desarrolladores: `?probar=si` lo activa (y se recuerda en el navegador) y `?probar=no`
 * lo desactiva. Dentro se puede jugar a cualquier juego disponible sin tirar los dados y las veces que se
 * quiera, pero NO suma puntos ni toca la liga.
 */
export function modoPrueba(): boolean {
	if (!PRUEBAS) return false;
	try {
		const param = parametro('probar');
		if (param === 'si') localStorage.setItem(CLAVE_PRUEBA, '1');
		if (param === 'no') localStorage.removeItem(CLAVE_PRUEBA);
		return localStorage.getItem(CLAVE_PRUEBA) === '1';
	} catch {
		return false;
	}
}

export function salirModoPrueba() {
	try {
		localStorage.removeItem(CLAVE_PRUEBA);
	} catch {
		// sin almacenamiento: nada que borrar
	}
}

/**
 * Para los desarrolladores (botón "Cambiar equipo" del modo prueba): olvida el equipo elegido, sin tocar los
 * puntos, para volver a pasar por la selección de campeón. Solo con los datos simulados: en la base de datos
 * el equipo es para siempre (habría que borrarlo desde el panel de Supabase).
 */
export const puedeOlvidarEquipo = () => !usaBD();

export function olvidarEquipo() {
	if (!puedeOlvidarEquipo()) return;
	try {
		guardarLocal({ ...leerLocal(), equipo: null });
	} catch {
		// sin almacenamiento: no había equipo guardado
	}
}

/** Fin de semana en Madrid (en pruebas se fuerza con `?finde=si`). */
export function esFinDeSemana(): boolean {
	if (parametro('finde') === 'si') return true;
	const dia = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Madrid', weekday: 'short' }).format(new Date());
	return dia === 'Sat' || dia === 'Sun';
}

/** El día que abre la liga (ABREN lleva la hora de Madrid) */
const esEstreno = () => hoy() === ABREN.slice(0, 10);

function tiradasDelDia(): number {
	if (esEstreno()) return CONFIG.tiradasEstreno;
	return esFinDeSemana() ? CONFIG.tiradasFinDeSemana : CONFIG.tiradasEntreSemana;
}

/** Puntos totales: nunca por debajo de 0, aunque el diablillo haya quitado de más. */
const puntosPropios = (l: Local) =>
	Math.max(0, Object.values(l.partidas).reduce((suma, dia) => suma + Object.values(dia).reduce((s, p) => s + p, 0), 0));

// Resto de invitados de ejemplo para que el ranking tenga vida.
const EJEMPLO: { id: string; nombre: string; equipo: EquipoId; puntos: number }[] = [
	{ id: 'e1', nombre: 'Sergio Gil', equipo: 'juan', puntos: 206 },
	{ id: 'e2', nombre: 'Lucía Martín', equipo: 'fran', puntos: 182 },
	{ id: 'e3', nombre: 'Carlos Ruiz', equipo: 'pencho', puntos: 149 },
	{ id: 'e4', nombre: 'Paula Sanz', equipo: 'pencho', puntos: 120 },
	{ id: 'e5', nombre: 'Álvaro Díaz', equipo: 'fran', puntos: 85 },
	{ id: 'e6', nombre: 'Irene Vega', equipo: 'juan', puntos: 48 },
	{ id: 'e7', nombre: 'Hugo Prieto', equipo: 'fran', puntos: 19 },
];

// ───────────────────────── API ─────────────────────────

export interface EstadoLiga {
	/** Null hasta que elige equipo */
	equipo: EquipoId | null;
	puntos: number;
	rango: Rango;
	siguienteRango: Rango | null;
	/** Minijuegos ya jugados hoy */
	jugadosHoy: MinijuegoId[];
	/** Juegos que le han tocado hoy con la tirada de dados (jugados o no) */
	asignadosHoy: MinijuegoId[];
	/** Los juegos que salen hoy, con sus números */
	fichasHoy: Fichas;
	/** Veces que le ha salido el diablillo hoy */
	diablosHoy: number;
	tiradasHoy: number;
	tiradasMax: number;
	/** Puesto individual (1 = primero). Null si es organizador: no entran en el ranking */
	puesto: number | null;
}

export interface FilaRanking {
	id: string;
	nombre: string;
	equipo: EquipoId;
	puntos: number;
	rango: string;
	yo: boolean;
}

function filas(): FilaRanking[] {
	const yo = invitadoActual();
	const l = leerLocal();
	const todas = EJEMPLO.map((e) => ({ ...e, yo: false }));
	if (yo && l.equipo) todas.push({ id: yo.id, nombre: yo.nombre, equipo: l.equipo, puntos: puntosPropios(l), yo: true });
	return todas
		.sort((a, b) => b.puntos - a.puntos)
		.map((f) => ({ ...f, rango: rangoDe(f.puntos).actual.nombre }));
}

// RPC `estado_liga(clave)`
export async function estadoLiga(): Promise<EstadoLiga> {
	if (usaBD()) return { fichasHoy: FICHAS_SIN_ROTACION, ...(await rpcConClave<Omit<EstadoLiga, 'fichasHoy'> & { fichasHoy?: Fichas }>('estado_liga')) };
	const l = leerLocal();
	const puntos = puntosPropios(l);
	const { actual, siguiente } = rangoDe(puntos);
	const puesto = filas().findIndex((f) => f.yo) + 1;
	return {
		equipo: l.equipo,
		puntos,
		rango: actual,
		siguienteRango: siguiente,
		jugadosHoy: Object.keys(l.partidas[hoy()] ?? {}).filter((k) => MINIJUEGOS.some((m) => m.id === k)) as MinijuegoId[],
		asignadosHoy: l.dias[hoy()]?.asignados ?? [],
		fichasHoy: fichasLocales(),
		diablosHoy: l.dias[hoy()]?.diablos ?? 0,
		tiradasHoy: l.dias[hoy()]?.tiradas ?? 0,
		tiradasMax: tiradasDelDia(),
		puesto: puesto || filas().length + 1,
	};
}

// RPC `elegir_equipo(clave, equipo)`. Solo se puede una vez: falla con 'ya-elegido'.
export async function elegirEquipo(equipo: EquipoId): Promise<void> {
	if (usaBD()) return rpcConClave<void>('elegir_equipo', { equipo });
	const l = leerLocal();
	if (l.equipo) throw new Error('ya-elegido');
	guardarLocal({ ...l, equipo });
}

// RPC `ranking_liga(clave, limite)`: individual, ordenado por puntos.
export async function ranking(limite = 20): Promise<FilaRanking[]> {
	if (usaBD()) return (await rpcConClave<FilaRanking[] | null>('ranking_liga', { limite })) ?? [];
	return filas().slice(0, limite);
}

export interface MarcadorEquipo {
	equipo: Equipo;
	/** Media de los que han jugado alguna partida, con un decimal como mucho */
	puntos: number;
	/** Sin los organizadores: se pueden dar fichas, así que no cuentan para su equipo */
	miembros: number;
	/** Los que han jugado alguna partida: los que cuentan para la media */
	activos: number;
}

// RPC `marcador_equipos(clave)`: media de puntos de cada equipo (los equipos no tienen la misma gente).
export async function marcadorEquipos(): Promise<MarcadorEquipo[]> {
	if (usaBD()) {
		const filas = (await rpcConClave<(Omit<MarcadorEquipo, 'equipo'> & { equipo: EquipoId })[] | null>('marcador_equipos')) ?? [];
		return filas.map((f) => ({ ...f, equipo: equipoPorId(f.equipo) })).sort((a, b) => b.puntos - a.puntos);
	}
	return marcadorLocal(filas());
}

function marcadorLocal(todas: FilaRanking[]): MarcadorEquipo[] {
	const heJugado = Object.values(leerLocal().partidas).some((dia) => MINIJUEGOS.some((m) => !m.libre && dia[m.id] !== undefined));
	return EQUIPOS.map((equipo) => {
		const suyas = todas.filter((f) => f.equipo === equipo.id);
		const activas = suyas.filter((f) => !f.yo || heJugado);
		const media = activas.length ? activas.reduce((s, f) => s + f.puntos, 0) / activas.length : 0;
		return { equipo, puntos: Math.round(media * 10) / 10, miembros: suyas.length, activos: activas.length };
	}).sort((a, b) => b.puntos - a.puntos);
}

export interface MejoresMinijuego {
	minijuego: MinijuegoId;
	/** Hasta tres, del mejor al peor. `puntos`: lo sacado en ese juego en toda la liga (en el casino, el neto) */
	mejores: { nombre: string; equipo: EquipoId; puntos: number; yo: boolean }[];
}

// RPC `mejores_minijuegos(clave)`: los tres que más LP han sacado en cada juego.
export async function mejoresMinijuegos(): Promise<MejoresMinijuego[]> {
	if (usaBD()) return (await rpcConClave<MejoresMinijuego[] | null>('mejores_minijuegos')) ?? [];
	const l = leerLocal();
	const yo = invitadoActual();
	return MINIJUEGOS.filter((m) => m.disponible).map((m, i) => {
		// De ejemplo, a cada juego le toca una parte distinta de los puntos de cada uno
		const mejores = EJEMPLO.map((e, k) => ({ nombre: e.nombre, equipo: e.equipo, puntos: Math.round((e.puntos * (1 + ((i * 3 + k * 5) % 7))) / 20), yo: false }));
		// El casino simulado no distingue entre sus juegos: ahí lo propio no sale
		const mios = Object.values(l.partidas).reduce((s, dia) => s + (dia[m.id] ?? 0), 0);
		if (yo && l.equipo) mejores.push({ nombre: yo.nombre, equipo: l.equipo, puntos: mios, yo: true });
		return { minijuego: m.id, mejores: mejores.filter((x) => x.puntos > 0).sort((a, b) => b.puntos - a.puntos).slice(0, 3) };
	});
}

export interface Tirada {
	a: number;
	b: number;
	suma: number;
}

export type ResultadoTirada =
	| { tipo: 'juego'; juego: MinijuegoId; tiradas: Tirada[] }
	| { tipo: 'diablo'; perdidos: number; tiradas: Tirada[] };

const dado6 = () => 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 6);

/**
 * RPC `tirar_dados(clave)`. Tira el SERVIDOR (si lo hace el navegador se podría elegir el resultado)
 * y devuelve todas las tiradas hasta dar con algo: el 7 es el diablillo (quita CONFIG.penalizacionDiablo,
 * sin bajar de 0) y cualquier otro número es el del juego que lo tiene hoy (`fichasHoy`), si no le ha tocado ya. Si lo
 * tienen dos, uno al azar.
 * Si sale un número sin juego se vuelve a tirar sin gastar la tirada del día. En la primera tirada de cada uno, y el día del estreno, el 7 no sale. Debe fallar con 'sin-equipo' y 'sin-tiradas'.
 */
export async function tirarDados(): Promise<ResultadoTirada> {
	if (usaBD()) return rpcConClave<ResultadoTirada>('tirar_dados');
	const l = leerLocal();
	if (!l.equipo) throw new Error('sin-equipo');
	const dia = (l.dias[hoy()] ??= { tiradas: 0, asignados: [] });
	if (dia.tiradas >= tiradasDelDia()) throw new Error('sin-tiradas');

	const sinDiablillo = esEstreno() || !Object.values(l.dias).some((d) => d.tiradas > 0);
	const fichas = fichasLocales();
	const tiradas: Tirada[] = [];
	for (let i = 0; i < 200; i++) {
		const a = dado6();
		const b = dado6();
		const suma = a + b;
		if (sinDiablillo && suma === 7) continue;
		tiradas.push({ a, b, suma });
		if (suma === 7) {
			const perdidos = Math.min(CONFIG.penalizacionDiablo, puntosPropios(l));
			const partidas = (l.partidas[hoy()] ??= {});
			partidas.diablo = (partidas.diablo ?? 0) - perdidos;
			dia.tiradas++;
			dia.diablos = (dia.diablos ?? 0) + 1;
			guardarLocal(l);
			return { tipo: 'diablo', perdidos, tiradas };
		}
		const posibles = MINIJUEGOS.filter((m) => fichas[m.id]?.includes(suma) && !dia.asignados.includes(m.id));
		const juego = posibles[Math.floor(Math.random() * posibles.length)];
		if (juego) {
			dia.asignados.push(juego.id);
			dia.tiradas++;
			guardarLocal(l);
			return { tipo: 'juego', juego: juego.id, tiradas };
		}
	}
	throw new Error('sin-juegos');
}

/**
 * RPC `empezar_partida(clave, minijuego)`: se llama al pulsar Jugar. Cuenta las veces que se ha empezado la partida
 * de hoy, para que recargando la página no se pueda repetir hasta que salga bien. Si ya no se puede (`puede: false`),
 * queda apuntada con 0. Falla con 'sin-equipo', 'no-asignado', 'ya-jugado', 'liga-sin-abrir' y 'liga-cerrada'.
 */
export async function empezarPartida(minijuego: MinijuegoId): Promise<{ puede: boolean; reintentos: number }> {
	if (modoPrueba()) return { puede: true, reintentos: CONFIG.reintentosPartida };
	if (usaBD()) return rpcConClave('empezar_partida', { minijuego });
	const l = leerLocal();
	const dia = l.dias[hoy()];
	if (!dia?.asignados.includes(minijuego)) throw new Error('no-asignado');
	const partidas = (l.partidas[hoy()] ??= {});
	if (partidas[minijuego] !== undefined) throw new Error('ya-jugado');
	const van = dia.empezados?.[minijuego] ?? 0;
	const puede = van <= CONFIG.reintentosPartida;
	if (puede) dia.empezados = { ...dia.empezados, [minijuego]: van + 1 };
	else partidas[minijuego] = 0;
	guardarLocal(l);
	return { puede, reintentos: Math.max(0, CONFIG.reintentosPartida - van) };
}

/**
 * RPC `registrar_partida(clave, minijuego, puntos)`. El navegador manda los puntos que calcula el minijuego y el
 * servidor los acota al máximo del juego. Falla con 'sin-equipo', con 'no-asignado' si hoy no le ha tocado ese
 * juego con los dados, con 'ya-jugado' si ya lo jugó hoy y con 'liga-cerrada'.
 * El Wordle no pasa por aquí: lo corrige y lo apunta el servidor (ver wordle-trio.ts).
 * TODO: que el servidor corrija también adivina el cromo.
 */
export async function registrarPartida(minijuego: MinijuegoId, puntos: number): Promise<{ puntos: number; rango: Rango; subeDeRango: boolean }> {
	if (modoPrueba()) {
		// Modo prueba: se juega sin tocar la liga
		const tope = MINIJUEGOS.find((m) => m.id === minijuego)!.maxPuntos;
		return { puntos: Math.min(tope, Math.round(puntos)), rango: rangoDe(puntosPropios(leerLocal())).actual, subeDeRango: false };
	}
	if (usaBD()) return rpcConClave('registrar_partida', { minijuego, puntos: Math.round(puntos) });
	const l = leerLocal();
	if (!l.equipo) throw new Error('sin-equipo');
	if (!l.dias[hoy()]?.asignados.includes(minijuego)) throw new Error('no-asignado');
	const dia = (l.partidas[hoy()] ??= {});
	if (dia[minijuego] !== undefined) throw new Error('ya-jugado');
	const max = MINIJUEGOS.find((m) => m.id === minijuego)!.maxPuntos;
	const antes = rangoDe(puntosPropios(l)).actual;
	let valor = Math.min(max, Math.round(puntos));
	// Lo que se quita no puede pasar de la penalización ni de lo que ya tiene
	if (valor < 0) valor = -Math.min(-valor, CONFIG.penalizacionDiablo, puntosPropios(l));
	dia[minijuego] = valor;
	guardarLocal(l);
	const despues = rangoDe(puntosPropios(l)).actual;
	return { puntos: valor, rango: despues, subeDeRango: despues.nombre !== antes.nombre };
}

// ───────────────────────── Casino ─────────────────────────
// La ruleta y el blackjack no tienen tirada ni límite diario: se puede jugar siempre, pero apostando puntos
// PROPIOS. Como la banca gana de media, no se pueden "fabricar" puntos jugando sin parar.

export type CasinoId = 'ruleta-casino' | 'blackjack' | 'tragaperras';

/** Banca virtual del modo prueba: se juega con ella y no se toca la liga. Con `?vip=si`, la justa para ver la mesa VIP */
const bancaInicial = () => (parametro('vip') === 'si' ? 1000 : 100);
let bancaPrueba: number | null = null;
const verBancaPrueba = () => (bancaPrueba ??= bancaInicial());

/** Mueve los puntos del casino simulado: la banca virtual en modo prueba, o la liga guardada en el navegador */
function moverLocal(puntos: number): number {
	if (modoPrueba()) {
		bancaPrueba = Math.max(0, verBancaPrueba() + puntos);
		return bancaPrueba;
	}
	const l = leerLocal();
	const dia = (l.partidas[hoy()] ??= {});
	dia.casino = (dia.casino ?? 0) + puntos;
	guardarLocal(l);
	return puntosPropios(l);
}

const puntosLocales = () => (modoPrueba() ? verBancaPrueba() : puntosPropios(leerLocal()));

/** Lo mismo que comprueba el servidor antes de cada apuesta */
function validarLocal(cantidad: number) {
	if (!modoPrueba() && !leerLocal().equipo) throw new Error('sin-equipo');
	if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > (esVip(puntosLocales()) ? CONFIG.apuestaMaximaVip : CONFIG.apuestaMaximaCasino)) throw new Error('apuesta-invalida');
	if (cantidad > puntosLocales()) throw new Error('sin-puntos');
}

/** Con base de datos y fuera del modo prueba, el casino lo lleva el servidor */
const casinoEnBD = () => usaBD() && !modoPrueba();

/** RPC `banca_casino(clave)`: los puntos que se pueden apostar (= los puntos de la liga). */
export async function bancaCasino(): Promise<{ puntos: number; prueba: boolean }> {
	if (modoPrueba()) return { puntos: verBancaPrueba(), prueba: true };
	if (usaBD()) return { ...(await rpcConClave<{ puntos: number }>('banca_casino')), prueba: false };
	return { puntos: puntosPropios(leerLocal()), prueba: false };
}

// ── Ruleta ──

export type ApuestaRuleta = 'rojo' | 'negro' | 'par' | 'impar' | 'd1' | 'd2' | 'd3' | 'numero';

/** Una de las apuestas de un giro. `numero`, solo en las de tipo 'numero' */
export interface ApuestaHecha {
	apuesta: ApuestaRuleta;
	numero: number | null;
	cantidad: number;
}

export interface GiroRuleta {
	casilla: number;
	/** Ha acertado alguna apuesta (aunque entre todas haya perdido) */
	gana: boolean;
	/** Lo ganado (positivo) o perdido (negativo) en este giro, entre todas las apuestas */
	neto: number;
	/** Puntos tras el giro */
	puntos: number;
}

const ROJOS_RULETA = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const PAGO_RULETA: Record<ApuestaRuleta, number> = { rojo: 1, negro: 1, par: 1, impar: 1, d1: 2, d2: 2, d3: 2, numero: 35 };

/** ¿Gana la apuesta si sale `n`? El 67 es la casilla de la banca (el 0 de la ruleta europea). */
export function ganaRuleta({ apuesta, numero }: ApuestaHecha, n: number): boolean {
	const banca = n === 67;
	switch (apuesta) {
		case 'rojo':
			return ROJOS_RULETA.has(n);
		case 'negro':
			return !banca && !ROJOS_RULETA.has(n);
		case 'par':
			return !banca && n % 2 === 0;
		case 'impar':
			return !banca && n % 2 === 1;
		case 'd1':
			return n >= 1 && n <= 12;
		case 'd2':
			return n >= 13 && n <= 24;
		case 'd3':
			return n >= 25 && n <= 36;
		case 'numero':
			return n === numero;
	}
}

/**
 * RPC `girar_ruleta_combinada(clave, apuestas)`: gira el SERVIDOR una vez para todas las apuestas y apunta el total.
 * El máximo es por apuesta. Falla con 'sin-equipo', 'apuesta-invalida', 'sin-puntos' y 'liga-cerrada'.
 */
export async function girarRuleta(apuestas: ApuestaHecha[]): Promise<GiroRuleta> {
	if (casinoEnBD()) return rpcConClave<GiroRuleta>('girar_ruleta_combinada', { apuestas });
	if (!apuestas.length) throw new Error('apuesta-invalida');
	for (const { apuesta, numero, cantidad } of apuestas) {
		validarLocal(cantidad);
		if (apuesta !== 'numero') continue;
		if (numero === null || !((numero >= 1 && numero <= 36) || numero === 67) || cantidad > CONFIG.apuestaMaximaNumero) throw new Error('apuesta-invalida');
	}
	if (apuestas.reduce((suma, a) => suma + a.cantidad, 0) > puntosLocales()) throw new Error('sin-puntos');
	const azar = crypto.getRandomValues(new Uint32Array(1))[0] % 37;
	const casilla = azar === 0 ? 67 : azar;
	const gana = apuestas.some((a) => ganaRuleta(a, casilla));
	const neto = apuestas.reduce((suma, a) => suma + (ganaRuleta(a, casilla) ? a.cantidad * PAGO_RULETA[a.apuesta] : -a.cantidad), 0);
	return { casilla, gana, neto, puntos: moverLocal(neto) };
}

// ── Tragaperras ──
// Tres rodillos independientes; solo hay premio con los tres iguales. `peso`: de 10 posiciones de cada rodillo,
// cuántas tiene el símbolo. `paga`: por cuánto multiplica lo apostado. Los mismos valores están en la función
// `girar_tragaperras` de la base de datos. En frío devuelve el 86 %.
// Máquina caliente: cada tirada desde el último triple 67 suma diez millonésimas a la probabilidad de sacarlo, hasta
// `CALOR_MAXIMO` (de 0,1 % a 0,3 %). En la base de datos la máquina es la misma para todos.

export type SimboloId = 'cerveza' | 'tabaco' | 'rana' | '67';

export const SIMBOLOS_TRAGAPERRAS: { id: SimboloId; peso: number; paga: number }[] = [
	{ id: 'cerveza', peso: 4, paga: 5 },
	{ id: 'tabaco', peso: 3, paga: 10 },
	{ id: 'rana', peso: 2, paga: 25 },
	{ id: '67', peso: 1, paga: 67 },
];

/** Fichas pequeñas también en la mesa VIP: el triple 67 paga mucho */
export const APUESTAS_TRAGAPERRAS = [1, 2, 5];

const CALOR_MAXIMO = 200;
/** Tiradas simuladas desde el último triple 67. Se enfría al recargar la página */
let calorLocal = 0;

export interface TiradaTragaperras {
	rodillos: [SimboloId, SimboloId, SimboloId];
	gana: boolean;
	/** Lo ganado (positivo) o perdido (negativo) en esta tirada */
	neto: number;
	/** Puntos tras la tirada */
	puntos: number;
	/** La máquina lleva mucho sin dar el triple 67 */
	caliente: boolean;
}

/**
 * RPC `girar_tragaperras(clave, cantidad)`: tira el SERVIDOR y apunta lo ganado o perdido.
 * Falla con 'sin-equipo', 'apuesta-invalida', 'sin-puntos' y 'liga-cerrada'.
 */
export async function girarTragaperras(cantidad: number): Promise<TiradaTragaperras> {
	if (casinoEnBD()) return rpcConClave<TiradaTragaperras>('girar_tragaperras', { cantidad });
	validarLocal(cantidad);
	if (!APUESTAS_TRAGAPERRAS.includes(cantidad)) throw new Error('apuesta-invalida');
	const tira = SIMBOLOS_TRAGAPERRAS.flatMap((s) => Array<SimboloId>(s.peso).fill(s.id));
	const uno = () => tira[crypto.getRandomValues(new Uint32Array(1))[0] % tira.length];
	const calor = Math.min(calorLocal, CALOR_MAXIMO);
	const extra = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000 < calor * 10;
	const rodillos: TiradaTragaperras['rodillos'] = extra ? ['67', '67', '67'] : [uno(), uno(), uno()];
	const gana = rodillos.every((r) => r === rodillos[0]);
	const neto = gana ? cantidad * (SIMBOLOS_TRAGAPERRAS.find((s) => s.id === rodillos[0])!.paga - 1) : -cantidad;
	const puntos = moverLocal(neto);
	const gordo = gana && rodillos[0] === '67';
	calorLocal = gordo ? 0 : calorLocal + 1;
	return { rodillos, gana, neto, puntos, caliente: !gordo && calor >= CALOR_MAXIMO / 2 };
}

// ── Blackjack ──
// Baraja infinita (cada carta al azar). Gana quien se acerque más a 21 sin pasarse; el blackjack paga 3 a 2,
// el empate devuelve la apuesta y la banca roba hasta 17. Con dos cartas del mismo número se puede separar una vez: dos
// manos con la misma apuesta cada una, sin doblar, donde el 21 paga 1 a 1; los ases separados reciben una sola carta. Mientras se juega, de la banca solo se ve la primera carta.

export interface Carta {
	rango: string;
	palo: string;
}

export interface ManoBlackjack {
	id: string;
	/** Lo que hay en juego (el doble si dobló o separó: la mitad en cada mano) */
	apuesta: number;
	jugador: Carta[];
	/** La segunda mano, si ha separado */
	jugador2?: Carta[] | null;
	/** La mano que se está jugando */
	activa?: 1 | 2;
	/** En juego, solo la primera carta; terminada, todas */
	banca: Carta[];
	estado: 'en-juego' | 'terminada';
	/** Lo ganado o perdido, cuando ha terminado */
	neto: number | null;
	puedeDoblar: boolean;
	puedeSeparar?: boolean;
	/** Puntos tras la jugada (lo apostado se descuenta al repartir) */
	puntos: number;
}

export type AccionBlackjack = 'pedir' | 'plantarse' | 'doblar' | 'separar';

export function valorMano(mano: Carta[]): number {
	let total = 0;
	let ases = 0;
	for (const { rango } of mano) {
		if (rango === 'A') {
			ases++;
			total += 11;
		} else {
			total += 'JQK'.includes(rango) || rango === '10' ? 10 : Number(rango);
		}
	}
	while (total > 21 && ases > 0) {
		total -= 10;
		ases--;
	}
	return total;
}

export const esBlackjack = (mano: Carta[]) => mano.length === 2 && valorMano(mano) === 21;

// Mano del blackjack simulado (sin base de datos o en modo prueba). Se pierde al recargar la página.
interface ManoLocal {
	id: string;
	apuesta: number;
	jugador: Carta[];
	jugador2: Carta[] | null;
	activa: 1 | 2;
	banca: Carta[];
	estado: 'en-juego' | 'terminada';
	neto: number | null;
	doblada: boolean;
}
let manoLocal: ManoLocal | null = null;

const azarCarta = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const cartaAlAzar = (): Carta => ({
	rango: ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][azarCarta(13)],
	palo: ['♠', '♥', '♦', '♣'][azarCarta(4)],
});

const sePuedeSeparar = (m: ManoLocal) => !m.doblada && !m.jugador2 && m.jugador.length === 2 && m.jugador[0].rango === m.jugador[1].rango;

function verManoLocal(m: ManoLocal, puntos: number): ManoBlackjack {
	return {
		id: m.id,
		apuesta: m.apuesta,
		jugador: [...m.jugador],
		jugador2: m.jugador2 && [...m.jugador2],
		activa: m.activa,
		banca: m.estado === 'terminada' ? [...m.banca] : m.banca.slice(0, 1),
		estado: m.estado,
		neto: m.neto,
		puedeDoblar: m.estado === 'en-juego' && !m.doblada && !m.jugador2 && m.jugador.length === 2,
		puedeSeparar: m.estado === 'en-juego' && sePuedeSeparar(m),
		puntos,
	};
}

/** Una mano contra la de la banca, sin contar blackjacks: 1 gana, 0 empata, -1 pierde */
export function compararManos(mano: Carta[], banca: Carta[]): 1 | 0 | -1 {
	const mia = valorMano(mano);
	const suya = valorMano(banca);
	if (mia > 21) return -1;
	if (suya > 21 || mia > suya) return 1;
	return mia < suya ? -1 : 0;
}

/** Las dos manos de una separada contra la misma banca, que solo roba si queda alguna viva */
function resolverSeparadaLocal(m: ManoLocal, segunda: Carta[]): number {
	const manos = [m.jugador, segunda];
	if (manos.some((x) => valorMano(x) <= 21)) while (valorMano(m.banca) < 17) m.banca.push(cartaAlAzar());
	const neto = manos.reduce((suma, x) => suma + compararManos(x, m.banca) * (m.apuesta / 2), 0);
	m.estado = 'terminada';
	m.neto = neto;
	manoLocal = null;
	return moverLocal(m.apuesta + neto);
}

/** Igual que `privado.avanzar_separada`: pasa a la segunda mano o, si ya no queda nada que jugar, resuelve */
function avanzarSeparadaLocal(m: ManoLocal): number {
	if (m.activa === 1) {
		m.activa = 2;
		if (valorMano(m.jugador2!) < 21) return puntosLocales();
	}
	return resolverLocal(m, false);
}

/** Igual que `privado.resolver_mano`: la banca roba hasta 17 y se devuelve lo apostado más la ganancia */
function resolverLocal(m: ManoLocal, pasado: boolean): number {
	if (m.jugador2) return resolverSeparadaLocal(m, m.jugador2);
	if (!pasado && !esBlackjack(m.jugador)) while (valorMano(m.banca) < 17) m.banca.push(cartaAlAzar());
	const mia = valorMano(m.jugador);
	const suya = valorMano(m.banca);
	let neto: number;
	if (pasado) neto = -m.apuesta;
	else if (esBlackjack(m.jugador) && esBlackjack(m.banca)) neto = 0;
	else if (esBlackjack(m.jugador)) neto = Math.floor(m.apuesta * 1.5);
	else if (esBlackjack(m.banca)) neto = -m.apuesta;
	else if (suya > 21 || mia > suya) neto = m.apuesta;
	else if (mia < suya) neto = -m.apuesta;
	else neto = 0;
	m.estado = 'terminada';
	m.neto = neto;
	manoLocal = null;
	return moverLocal(m.apuesta + neto);
}

/**
 * RPC `blackjack_repartir(clave, cantidad)`: reparte el SERVIDOR y descuenta la apuesta. Si hay blackjack la mano
 * ya viene terminada. Falla con 'sin-equipo', 'apuesta-invalida', 'sin-puntos', 'mano-abierta' y 'liga-cerrada'.
 */
export async function repartirBlackjack(cantidad: number): Promise<ManoBlackjack> {
	if (casinoEnBD()) return rpcConClave<ManoBlackjack>('blackjack_repartir', { cantidad });
	if (manoLocal) throw new Error('mano-abierta');
	validarLocal(cantidad);
	const m: ManoLocal = {
		id: String(Date.now()),
		apuesta: cantidad,
		jugador: [cartaAlAzar(), cartaAlAzar()],
		jugador2: null,
		activa: 1,
		banca: [cartaAlAzar(), cartaAlAzar()],
		estado: 'en-juego',
		neto: null,
		doblada: false,
	};
	manoLocal = m;
	let puntos = moverLocal(-cantidad);
	if (esBlackjack(m.jugador) || esBlackjack(m.banca)) puntos = resolverLocal(m, false);
	return verManoLocal(m, puntos);
}

/** RPC `blackjack_mano(clave)`: la mano que quedó a medias (si se cerró la página), o null. */
export async function manoBlackjackAbierta(): Promise<ManoBlackjack | null> {
	if (casinoEnBD()) return rpcConClave<ManoBlackjack | null>('blackjack_mano');
	return manoLocal ? verManoLocal(manoLocal, puntosLocales()) : null;
}

/** RPC `blackjack_jugar(clave, accion)`. Falla con 'sin-mano', 'accion-invalida' y 'sin-puntos' (al doblar o separar). */
export async function jugarBlackjack(accion: AccionBlackjack): Promise<ManoBlackjack> {
	if (casinoEnBD()) return rpcConClave<ManoBlackjack>('blackjack_jugar', { accion });
	const m = manoLocal;
	if (!m) throw new Error('sin-mano');
	let puntos = puntosLocales();
	if (accion === 'pedir') {
		const mano = m.jugador2 && m.activa === 2 ? m.jugador2 : m.jugador;
		mano.push(cartaAlAzar());
		const total = valorMano(mano);
		if (total >= 21) puntos = m.jugador2 ? avanzarSeparadaLocal(m) : resolverLocal(m, total > 21);
	} else if (accion === 'plantarse') {
		puntos = m.jugador2 ? avanzarSeparadaLocal(m) : resolverLocal(m, false);
	} else if (accion === 'separar') {
		if (!sePuedeSeparar(m)) throw new Error('accion-invalida');
		if (m.apuesta > puntos) throw new Error('sin-puntos');
		puntos = moverLocal(-m.apuesta);
		m.apuesta *= 2;
		const [una, otra] = m.jugador;
		m.jugador = [una, cartaAlAzar()];
		m.jugador2 = [otra, cartaAlAzar()];
		if (una.rango === 'A') puntos = resolverLocal(m, false);
		else if (valorMano(m.jugador) === 21) puntos = avanzarSeparadaLocal(m);
	} else if (accion === 'doblar') {
		if (m.doblada || m.jugador2 || m.jugador.length !== 2) throw new Error('accion-invalida');
		if (m.apuesta > puntos) throw new Error('sin-puntos');
		moverLocal(-m.apuesta);
		m.apuesta *= 2;
		m.doblada = true;
		m.jugador.push(cartaAlAzar());
		puntos = resolverLocal(m, valorMano(m.jugador) > 21);
	} else {
		throw new Error('accion-invalida');
	}
	return verManoLocal(m, puntos);
}

// ───────────────────────── Premios ─────────────────────────
//
// Los premios y su texto son contenido EDITABLE: hoy son datos de relleno ("por anunciar"); cuando
// exista el admin de los organizadores saldrán de la base de datos (TODO(admin)).

/** Cierre de la liga: el comienzo de la fiesta. Hasta entonces, podio y equipo ganador están "en juego". */
const CIERRE_LIGA = new Date(fiesta.inicio).getTime();

/** En pruebas se puede forzar con `?liga=cerrada` o `?liga=abierta` (como `?estanco=cerrado`). */
export function ligaCerrada(): boolean {
	const forzado = parametro('liga');
	if (forzado === 'cerrada') return true;
	if (forzado === 'abierta') return false;
	return Date.now() >= CIERRE_LIGA;
}

export type Requisito =
	| { tipo: 'rango'; rango: string }
	| { tipo: 'podio'; desde?: number; hasta: number }
	| { tipo: 'equipo' };

export interface Premio {
	id: string;
	titulo: string;
	descripcion: string;
	requisito: Requisito;
}

export type EstadoPremio = 'conseguido' | 'bloqueado' | 'en-juego' | 'perdido';

export interface PremioEstado extends Premio {
	estado: EstadoPremio;
	/** Texto de progreso: "Te faltan 40 puntos para Plata", "Vas el 4º", etc. Null en el podio de un organizador: no entran en el ranking */
	detalle: string | null;
	/** Código para enseñar en la fiesta; solo si está conseguido */
	codigo: string | null;
	/** Ya se lo han dado en la fiesta */
	entregado: boolean;
}

const PREMIOS: Premio[] = [
	{ id: 'rango-challenger', titulo: 'Llegar a Challenger', descripcion: 'Premio por anunciar.', requisito: { tipo: 'rango', rango: 'Challenger' } },
	{ id: 'campeon', titulo: 'Campeón de la liga', descripcion: 'Premio por anunciar. Para el primero al cierre.', requisito: { tipo: 'podio', hasta: 1 } },
	{ id: 'podio', titulo: 'Podio de la liga', descripcion: 'Premio por anunciar. Para el segundo y el tercero al cierre.', requisito: { tipo: 'podio', desde: 2, hasta: 3 } },
	{ id: 'equipo', titulo: 'Equipo ganador', descripcion: 'Premio por anunciar. Para todo el equipo que gane.', requisito: { tipo: 'equipo' } },
];

const ordinal = (n: number) => `${n}º`;

/**
 * RPC `listar_premios(clave)`. El servidor decide el estado y genera el código (único por
 * invitado y premio, no adivinable: si lo calcula el navegador se podría inventar uno válido). Debe poder
 * marcarse como entregado desde el panel de Supabase / el admin, y no repetirse una vez entregado.
 * TODO(admin): la lista de premios y sus textos se editan desde el admin.
 */
export async function premios(): Promise<PremioEstado[]> {
	if (usaBD()) return (await rpcConClave<PremioEstado[] | null>('listar_premios')) ?? [];
	const l = leerLocal();
	const yo = invitadoActual();
	const cerrada = ligaCerrada();
	const todas = filas();
	const puesto = todas.findIndex((f) => f.yo) + 1;
	const puntos = puntosPropios(l);
	const mio = rangoDe(puntos).actual.nombre;
	const indiceRango = (nombre: string) => RANGOS.findIndex((r) => r.nombre === nombre);
	const lider = l.equipo ? marcadorLocal(todas)[0]?.equipo.id : null;
	const puestoEquipo = l.equipo ? marcadorLocal(todas).findIndex((m) => m.equipo.id === l.equipo) + 1 : 0;

	return PREMIOS.map((p) => {
		let estado: EstadoPremio = 'bloqueado';
		let detalle = '';
		const r = p.requisito;

		if (!l.equipo) {
			detalle = 'Elige un equipo para empezar a puntuar.';
		} else if (r.tipo === 'rango') {
			if (indiceRango(mio) >= indiceRango(r.rango)) {
				estado = 'conseguido';
				detalle = `Has llegado a ${r.rango}.`;
			} else {
				detalle = `Te faltan ${RANGOS[indiceRango(r.rango)].desde - puntos} LP para ${r.rango}.`;
			}
		} else if (r.tipo === 'podio') {
			if (!cerrada) {
				estado = 'en-juego';
				detalle = `Vas el ${ordinal(puesto)}. Se decide al cierre de la liga.`;
			} else if (puesto >= (r.desde ?? 1) && puesto <= r.hasta) {
				estado = 'conseguido';
				detalle = `Terminaste el ${ordinal(puesto)}.`;
			} else {
				estado = 'perdido';
				detalle = `Terminaste el ${ordinal(puesto)}.`;
			}
		} else {
			if (!cerrada) {
				estado = 'en-juego';
				detalle = `Tu equipo va el ${ordinal(puestoEquipo)}. Se decide al cierre de la liga.`;
			} else if (lider === l.equipo) {
				estado = 'conseguido';
				detalle = 'Tu equipo ha ganado la liga.';
			} else {
				estado = 'perdido';
				detalle = `Tu equipo terminó el ${ordinal(puestoEquipo)}.`;
			}
		}

		const codigo = estado === 'conseguido' && yo ? `${p.id.replace(/-/g, '').toUpperCase().slice(0, 8)}-${yo.id.toUpperCase()}` : null;
		return { ...p, estado, detalle, codigo, entregado: false };
	});
}

