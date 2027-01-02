// La física de La rana cruza la calle, sin nada de dibujo: así se puede simular fuera del navegador para calibrar la
// dificultad. Medidas en unidades del tablero (una fila mide CELDA), tiempos en segundos.

export const CELDA = 40;
export const ANCHO = CELDA * 9;
/** Filas que se ven */
export const VISTAS = 12;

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
	tipo: 'hierba' | 'calle' | 'rio';
	/** Carriles (calles y río) que hay antes de esta fila */
	antes: number;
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
	/** Hacia dónde va el último carril puesto: se alternan */
	sentido: number;
	tramos: number;
	azar: () => number;
	estado: 'espera' | 'cruzando' | 'atropello' | 'agua' | 'diablillo';
}

// No hay meta: cada carril es algo más difícil que el anterior. Va de `al empezar` hacia `al final` sin llegar nunca; a
// los `ritmo` carriles lleva hechos dos tercios del camino.
const curva = (alEmpezar: number, alFinal: number, ritmo: number) => (carril: number) => alFinal + (alEmpezar - alFinal) * Math.exp(-carril / ritmo);

/** Segundos sin avanzar hasta que el diablillo alcanza a la rana */
export const paciencia = curva(7, 4, 60);
/** Carriles de un tramo de calle y de río, hasta la siguiente franja de hierba */
const calles = curva(2, 5, 50);
const rios = curva(1.6, 3.5, 60);
/** Probabilidad de que un carril lleve un vehículo más, o unos barriles menos */
const apretado = curva(0, 0.85, 50);

// Cuántos van en cada vuelta (y en los carriles apretados), su largo, el hueco mínimo entre ellos y su velocidad
const CLASES: Record<Clase, { cuantos: number; apretados: number; largo: number; hueco: number; velocidad: (carril: number) => number }> = {
	patinete: { cuantos: 3, apretados: 5, largo: 30, hueco: 80, velocidad: curva(68, 215, 45) },
	coche: { cuantos: 3, apretados: 4, largo: 60, hueco: 80, velocidad: curva(46, 165, 45) },
	camion: { cuantos: 2, apretados: 3, largo: 104, hueco: 86, velocidad: curva(40, 135, 45) },
	barriles: { cuantos: 3, apretados: 3, largo: 108, hueco: 60, velocidad: curva(32, 90, 50) },
};
/** Lo que mide un barril: en los carriles apretados van de dos en dos en vez de tres */
export const BARRIL = 36;

function crearFila(tipo: 'calle' | 'rio', clase: Clase, carril: number, sentido: number, azar: () => number): Fila {
	const c = CLASES[clase];
	const esApretado = azar() < apretado(carril);
	const cuantos = esApretado ? c.apretados : c.cuantos;
	const largo = clase === 'barriles' && esApretado ? BARRIL * 2 : c.largo;
	const rapidez = c.velocidad(carril) * (0.85 + azar() * 0.3);
	// Lo que sobra de la vuelta se reparte al azar entre los huecos
	const sobra = VUELTA - cuantos * (largo + c.hueco);
	const partes = Array.from({ length: cuantos }, () => azar() + 0.2);
	const total = partes.reduce((a, b) => a + b, 0);
	let x = azar() * VUELTA;
	const cosas = partes.map((parte) => {
		const cosa = { x: (x % VUELTA) - FUERA, largo, color: Math.floor(azar() * 5) };
		x += largo + c.hueco + (sobra * parte) / total;
		return cosa;
	});
	return { tipo, antes: carril, clase, velocidad: rapidez * sentido, cosas };
}

/** Pone tramos por delante, con una franja de hierba entre uno y otro, hasta pasar de lo que se ve */
function ponerFilas(c: Cruce) {
	const { azar } = c;
	while (c.filas.length < c.lejos + VISTAS + 2) {
		const ultima = c.filas[c.filas.length - 1];
		let carril = ultima.antes;
		// Se empieza con dos calles; después, un río cada tres tramos más o menos, y nunca dos seguidos
		const rio = c.tramos > 1 && c.filas[c.filas.length - 2]?.tipo !== 'rio' && azar() < 0.45;
		const carriles = Math.max(1, Math.round((rio ? rios : calles)(carril) + azar() - 0.5));
		for (let i = 0; i < carriles; i++) {
			const suerte = azar();
			const clase: Clase = rio ? 'barriles' : suerte < 0.55 ? 'coche' : suerte < 0.78 ? 'camion' : 'patinete';
			c.filas.push(crearFila(rio ? 'rio' : 'calle', clase, carril++, c.sentido, azar));
			c.sentido = -c.sentido;
		}
		c.filas.push({ tipo: 'hierba', antes: carril, velocidad: 0, cosas: [] });
		c.tramos++;
	}
}

export function crearCruce(azar: () => number = Math.random): Cruce {
	const cruce: Cruce = {
		filas: [{ tipo: 'hierba', antes: 0, velocidad: 0, cosas: [] }],
		x: ANCHO / 2, fila: 0, salto: null, pedido: null, lejos: 0, cruzados: 0, quieta: 0,
		sentido: azar() < 0.5 ? 1 : -1, tramos: 0, azar, estado: 'espera',
	};
	ponerFilas(cruce);
	return cruce;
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
	// Solo las que se ven
	for (const fila of c.filas.slice(Math.max(0, c.lejos - ATRAS - 1))) {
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
		c.cruzados = c.filas[c.lejos].antes;
		ponerFilas(c);
	}

	const fila = c.filas[c.fila];
	if (fila.tipo === 'calle' && tocado(c, fila, RADIO)) c.estado = 'atropello';
	else if (fila.tipo === 'rio' && !c.salto) {
		// Con medio cuerpo en los barriles basta. Si no salta a tiempo, la corriente se la lleva
		if (tocado(c, fila, 4)) c.x += fila.velocidad * dt;
		else c.estado = 'agua';
		if (c.x < 0 || c.x > ANCHO) c.estado = 'agua';
	}
	if (c.estado === 'cruzando' && c.quieta >= paciencia(c.cruzados)) c.estado = 'diablillo';

	if (c.estado === 'cruzando' && !c.salto && c.pedido) {
		const [lados, filas] = c.pedido;
		c.pedido = null;
		saltar(c, lados, filas);
	}
}
