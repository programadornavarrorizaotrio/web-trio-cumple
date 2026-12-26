// La física de la rana voladora, sin nada de dibujo: así se puede simular fuera del navegador para calibrar la
// dificultad. Medidas en unidades del tablero (ANCHO × ALTO), tiempos en segundos.

export const ANCHO = 360;
export const ALTO = 480;
export const SUELO = 36; // franja de hierba de abajo: tocarla es caerse
export const RANA_X = 96;
export const RADIO = 15; // algo menos que el dibujo, para que los roces no maten
export const ANCHO_TORRE = 56;
/** Torres hasta la meta */
export const META = 15;

const GRAVEDAD = 1350;
const SALTO = -395;
const CAIDA_MAXIMA = 520;
const SEPARACION = 220; // entre torre y torre
const PRIMERA = 420;
const MARGEN = 48; // lo mínimo de torre que asoma arriba y abajo
const SALTO_MAXIMO_HUECO = 130; // entre un hueco y el siguiente, para que siempre se llegue
// De la primera torre a la última
const HUECO = [210, 112] as const;
const VELOCIDAD = [105, 195] as const;

export interface Torre {
	x: number;
	/** Centro y alto del hueco */
	centro: number;
	hueco: number;
	pasada: boolean;
}

export interface Vuelo {
	y: number;
	v: number;
	torres: Torre[];
	pasadas: number;
	estado: 'volando' | 'caida' | 'meta';
}

const entre = ([a, b]: readonly [number, number], p: number) => a + (b - a) * Math.min(1, p);

export function crearVuelo(azar: () => number = Math.random): Vuelo {
	const torres: Torre[] = [];
	let anterior = (ALTO - SUELO) / 2;
	for (let i = 0; i < META; i++) {
		const hueco = entre(HUECO, i / (META - 1));
		const min = Math.max(MARGEN + hueco / 2, anterior - SALTO_MAXIMO_HUECO);
		const max = Math.min(ALTO - SUELO - MARGEN - hueco / 2, anterior + SALTO_MAXIMO_HUECO);
		anterior = min + azar() * (max - min);
		torres.push({ x: PRIMERA + i * SEPARACION, centro: anterior, hueco, pasada: false });
	}
	return { y: (ALTO - SUELO) / 2, v: 0, torres, pasadas: 0, estado: 'volando' };
}

export function saltar(vuelo: Vuelo) {
	if (vuelo.estado === 'volando') vuelo.v = SALTO;
}

/** ¿Toca la rana (un círculo) la torre, por arriba o por abajo del hueco? */
function choca(y: number, t: Torre): boolean {
	const dx = Math.max(t.x - RANA_X, 0, RANA_X - (t.x + ANCHO_TORRE));
	if (dx >= RADIO) return false;
	const alto = Math.sqrt(RADIO * RADIO - dx * dx);
	return y - alto < t.centro - t.hueco / 2 || y + alto > t.centro + t.hueco / 2;
}

/** Avanza `dt` segundos (pasos pequeños: 1/120) */
export function avanzar(vuelo: Vuelo, dt: number) {
	if (vuelo.estado !== 'volando') return;
	vuelo.v = Math.min(CAIDA_MAXIMA, vuelo.v + GRAVEDAD * dt);
	vuelo.y += vuelo.v * dt;
	// El techo solo frena
	if (vuelo.y < RADIO) {
		vuelo.y = RADIO;
		vuelo.v = Math.max(0, vuelo.v);
	}
	const avance = entre(VELOCIDAD, vuelo.pasadas / (META - 1)) * dt;
	for (const t of vuelo.torres) {
		t.x -= avance;
		if (!t.pasada && t.x + ANCHO_TORRE < RANA_X - RADIO) {
			t.pasada = true;
			vuelo.pasadas++;
		}
	}
	if (vuelo.y + RADIO >= ALTO - SUELO || vuelo.torres.some((t) => choca(vuelo.y, t))) vuelo.estado = 'caida';
	else if (vuelo.pasadas >= META) vuelo.estado = 'meta';
}
