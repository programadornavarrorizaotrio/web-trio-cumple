// La física de La rana cruza la calle, sin nada de dibujo: así se puede simular fuera del navegador para calibrar la
// dificultad. Medidas en unidades del tablero (una fila mide CELDA), tiempos en segundos.

export const CELDA = 40;
export const ANCHO = CELDA * 9;
/** Carriles (calles y río) hasta la fiesta */
export const META = 15;
/** Sin avanzar este tiempo, el diablillo alcanza a la rana */
export const PACIENCIA = 7;

const SALTO = 0.11; // lo que dura un salto
const ATRAS = 2; // filas que puede volver atrás: las que se ven
const RADIO = 11; // medio ancho de la rana al chocar: menos que el dibujo, para que los roces no maten
const FUERA = 112; // lo que siguen los coches fuera de la pantalla antes de volver por el otro lado: más que el más largo
const VUELTA = ANCHO + FUERA * 2;

export type Clase = 'patinete' | 'coche' | 'camion' | 'barriles';

export interface Cosa {
	/** Borde izquierdo */
	x: number;
	largo: number;
	color: number;
}

export interface Fila {
	tipo: 'hierba' | 'calle' | 'rio' | 'meta';
	clase?: Clase;
	/** Hacia la derecha, positiva */
	velocidad: number;
	cosas: Cosa[];
}

export interface Cruce {
	filas: Fila[];
	/** Centro de la rana */
	x: number;
	fila: number;
	/** El salto que está dando, si está en el aire */
	salto: { deX: number; deFila: number; aX: number; aFila: number; t: number } | null;
	/** El salto pedido mientras estaba en el aire: se da al caer */
	pedido: [number, number] | null;
	/** La fila más lejana a la que ha llegado */
	lejos: number;
	/** Carriles cruzados */
	cruzados: number;
	/** Segundos sin llegar a una fila nueva */
	quieta: number;
	estado: 'espera' | 'cruzando' | 'atropello' | 'agua' | 'diablillo' | 'meta';
}

// Los tramos hasta la fiesta, con una franja de hierba entre uno y otro. Suman META carriles
const TRAMOS: { tipo: 'calle' | 'rio'; carriles: number }[] = [
	{ tipo: 'calle', carriles: 2 },
	{ tipo: 'calle', carriles: 2 },
	{ tipo: 'rio', carriles: 2 },
	{ tipo: 'calle', carriles: 3 },
	{ tipo: 'rio', carriles: 2 },
	{ tipo: 'calle', carriles: 4 },
];

// Cuántos van en cada vuelta, su largo, el hueco mínimo entre ellos y su velocidad del primer carril al último
const CLASES: Record<Clase, { cuantos: number; largo: number; hueco: number; velocidad: readonly [number, number] }> = {
	patinete: { cuantos: 3, largo: 30, hueco: 110, velocidad: [70, 140] },
	coche: { cuantos: 3, largo: 60, hueco: 105, velocidad: [48, 105] },
	camion: { cuantos: 2, largo: 104, hueco: 130, velocidad: [40, 88] },
	barriles: { cuantos: 3, largo: 108, hueco: 44, velocidad: [32, 62] },
};

function crearFila(tipo: 'calle' | 'rio', clase: Clase, carril: number, sentido: number, azar: () => number): Fila {
	const c = CLASES[clase];
	const progreso = carril / (META - 1);
	const rapidez = (c.velocidad[0] + (c.velocidad[1] - c.velocidad[0]) * progreso) * (0.88 + azar() * 0.24);
	// Lo que sobra de la vuelta se reparte al azar entre los huecos
	const sobra = VUELTA - c.cuantos * (c.largo + c.hueco);
	const partes = Array.from({ length: c.cuantos }, () => azar() + 0.2);
	const total = partes.reduce((a, b) => a + b, 0);
	let x = azar() * VUELTA;
	const cosas = partes.map((parte) => {
		const cosa = { x: (x % VUELTA) - FUERA, largo: c.largo, color: Math.floor(azar() * 5) };
		x += c.largo + c.hueco + (sobra * parte) / total;
		return cosa;
	});
	return { tipo, clase, velocidad: rapidez * sentido, cosas };
}

export function crearCruce(azar: () => number = Math.random): Cruce {
	const filas: Fila[] = [{ tipo: 'hierba', velocidad: 0, cosas: [] }];
	let carril = 0;
	let sentido = azar() < 0.5 ? 1 : -1;
	for (const tramo of TRAMOS) {
		for (let i = 0; i < tramo.carriles; i++) {
			const suerte = azar();
			const clase: Clase = tramo.tipo === 'rio' ? 'barriles' : suerte < 0.55 ? 'coche' : suerte < 0.8 ? 'camion' : 'patinete';
			filas.push(crearFila(tramo.tipo, clase, carril++, sentido, azar));
			sentido = -sentido;
		}
		filas.push({ tipo: carril === META ? 'meta' : 'hierba', velocidad: 0, cosas: [] });
	}
	return { filas, x: ANCHO / 2, fila: 0, salto: null, pedido: null, lejos: 0, cruzados: 0, quieta: 0, estado: 'espera' };
}

/** Salta una casilla: `filas` 1 es adelante y -1, atrás; `lados` 1 es a la derecha */
export function saltar(c: Cruce, lados: number, filas: number) {
	if (c.estado === 'espera') c.estado = 'cruzando';
	if (c.estado !== 'cruzando') return;
	if (c.salto) {
		c.pedido = [lados, filas];
		return;
	}
	const aX = Math.max(CELDA / 2, Math.min(ANCHO - CELDA / 2, c.x + lados * CELDA));
	const aFila = Math.max(0, c.lejos - ATRAS, c.fila + filas);
	// Contra el borde no hay salto
	if (aFila === c.fila && Math.abs(aX - c.x) < 4) return;
	c.salto = { deX: c.x, deFila: c.fila, aX, aFila, t: 0 };
}

/** Lo que tiene encima la rana (un coche) o debajo (unos barriles) en su fila */
const tocado = (c: Cruce, fila: Fila, margen: number) => fila.cosas.find((o) => c.x + margen > o.x && c.x - margen < o.x + o.largo);

/** Avanza `dt` segundos (pasos pequeños: 1/120). Los coches se mueven también antes de empezar */
export function avanzar(c: Cruce, dt: number) {
	for (const fila of c.filas) {
		for (const o of fila.cosas) {
			o.x += fila.velocidad * dt;
			if (fila.velocidad > 0 && o.x > ANCHO + FUERA) o.x -= VUELTA;
			else if (fila.velocidad < 0 && o.x + VUELTA < ANCHO + FUERA) o.x += VUELTA;
		}
	}
	if (c.estado !== 'cruzando') return;

	if (c.salto) {
		const s = c.salto;
		s.t = Math.min(1, s.t + dt / SALTO);
		c.x = s.deX + (s.aX - s.deX) * s.t;
		// A mitad del salto ya está en la otra fila
		c.fila = s.t < 0.5 ? s.deFila : s.aFila;
		if (s.t >= 1) c.salto = null;
	}
	c.quieta += dt;
	if (c.fila > c.lejos) {
		c.lejos = c.fila;
		c.quieta = 0;
		// Un carril está cruzado cuando la rana pasa al siguiente
		c.cruzados = c.filas.slice(0, c.lejos).filter((f) => f.tipo === 'calle' || f.tipo === 'rio').length;
	}

	const fila = c.filas[c.fila];
	if (fila.tipo === 'calle' && tocado(c, fila, RADIO)) c.estado = 'atropello';
	else if (fila.tipo === 'rio' && !c.salto) {
		// Con medio cuerpo en los barriles basta. Si no salta a tiempo, la corriente se la lleva
		if (tocado(c, fila, 4)) c.x += fila.velocidad * dt;
		else c.estado = 'agua';
		if (c.x < 0 || c.x > ANCHO) c.estado = 'agua';
	} else if (fila.tipo === 'meta') c.estado = 'meta';
	if (c.estado === 'cruzando' && c.quieta >= PACIENCIA) c.estado = 'diablillo';

	if (c.estado === 'cruzando' && !c.salto && c.pedido) {
		const [lados, filas] = c.pedido;
		c.pedido = null;
		saltar(c, lados, filas);
	}
}
