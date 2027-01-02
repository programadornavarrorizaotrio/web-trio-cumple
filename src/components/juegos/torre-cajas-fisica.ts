// La física de La torre de cajas, sin nada de dibujo: así se puede simular fuera del navegador para calibrar la
// dificultad. Medidas en unidades del tablero, tiempos en segundos.

export const ANCHO = 360;
export const ALTO_CAJA = 30;
/** Ancho de la primera caja: las demás nunca son más anchas */
export const BASE = 150;

const RECORRIDO = 150; // lo que se aleja la caja del centro, a cada lado
const CAIDA = 0.12; // lo que tarda en caer
const ESPERA = 0.2; // al salir una caja nueva no se hace caso a los toques, para no soltarla sin querer
const PERFECTA = 3.5; // si se queda a menos de esto, encaja entera
const SEGUIDAS = 3; // con estas perfectas seguidas, y en cada una más, la caja crece
const CRECE = 8;
const MINIMO = 4; // si se apoya menos que esto, se cae entera

// No hay final: cada caja va más deprisa que la anterior. De 180 hacia 620, sin llegar nunca; a las 18 cajas lleva hechos
// dos tercios del camino. Además, cada vez son más estrechas.
const velocidad = (caja: number) => 620 - 440 * Math.exp(-caja / 18);

export type Carga = 'tabaco' | 'cerveza';

export interface Caja {
	/** Borde izquierdo */
	x: number;
	ancho: number;
	carga: Carga;
	/** La caja entera de la que es un trozo: el dibujo se corta, no se encoge */
	enteraX: number;
	enteraAncho: number;
}

/** Lo que sobresalía, cayendo. `y` se cuenta hacia abajo desde su piso */
export interface Trozo extends Caja {
	piso: number;
	y: number;
	vx: number;
	vy: number;
	giro: number;
}

export interface Torre {
	/** De abajo arriba; la primera es la base y no cuenta */
	cajas: Caja[];
	/** La que va y viene, colgada de la grúa */
	colgada: Caja & { velocidad: number; edad: number };
	/** Segundos desde que se ha soltado, o null si sigue colgada */
	cayendo: number | null;
	trozos: Trozo[];
	/** Perfectas seguidas */
	seguidas: number;
	/** Cómo ha caído la última, para el cartelito */
	ultima: 'perfecta' | 'crece' | 'cortada' | null;
	colocadas: number;
	azar: () => number;
	estado: 'espera' | 'jugando' | 'caida';
}

const entera = (x: number, ancho: number, carga: Carga): Caja => ({ x, ancho, carga, enteraX: x, enteraAncho: ancho });

function colgar(ancho: number, n: number, azar: () => number): Torre['colgada'] {
	// Una por cada lado, y con algo de azar en la velocidad para que no valga con llevar el ritmo
	const sentido = n % 2 ? -1 : 1;
	const caja = entera(ANCHO / 2 - sentido * RECORRIDO - ancho / 2, ancho, n % 2 ? 'tabaco' : 'cerveza');
	return { ...caja, velocidad: sentido * velocidad(n) * (0.88 + azar() * 0.24), edad: 0 };
}

export function crearTorre(azar: () => number = Math.random): Torre {
	return {
		cajas: [entera((ANCHO - BASE) / 2, BASE, 'tabaco')],
		colgada: colgar(BASE, 0, azar),
		cayendo: null, trozos: [], seguidas: 0, ultima: null, colocadas: 0, azar, estado: 'espera',
	};
}

export function soltar(t: Torre) {
	if (t.estado === 'espera') t.estado = 'jugando';
	if (t.estado === 'jugando' && t.cayendo === null && t.colgada.edad >= ESPERA) t.cayendo = 0;
}

function tirarTrozo(t: Torre, trozo: Caja, lado: number) {
	t.trozos.push({ ...trozo, piso: t.cajas.length, y: 0, vx: lado * (40 + t.azar() * 50), vy: -40, giro: lado * (1 + t.azar() * 2) });
}

/** La caja llega a la torre: se corta lo que sobresale */
function apoyar(t: Torre) {
	const debajo = t.cajas[t.cajas.length - 1];
	const { velocidad: _v, edad: _e, ...caja } = t.colgada;
	const desvio = caja.x - debajo.x;
	t.cayendo = null;
	if (Math.abs(desvio) <= PERFECTA) {
		t.seguidas++;
		const crece = t.seguidas >= SEGUIDAS && debajo.ancho < BASE;
		const ancho = crece ? Math.min(BASE, debajo.ancho + CRECE) : debajo.ancho;
		t.cajas.push(entera(debajo.x - (ancho - debajo.ancho) / 2, ancho, caja.carga));
		t.ultima = crece ? 'crece' : 'perfecta';
	} else {
		t.seguidas = 0;
		t.ultima = 'cortada';
		const lado = Math.sign(desvio);
		const apoyo = caja.ancho - Math.abs(desvio);
		if (apoyo < MINIMO) {
			tirarTrozo(t, caja, lado);
			t.estado = 'caida';
			return;
		}
		const x = Math.max(caja.x, debajo.x);
		tirarTrozo(t, { ...caja, x: lado > 0 ? x + apoyo : caja.x, ancho: caja.ancho - apoyo }, lado);
		t.cajas.push({ ...caja, x, ancho: apoyo });
	}
	t.colocadas++;
	t.colgada = colgar(t.cajas[t.cajas.length - 1].ancho, t.colocadas, t.azar);
}

/** Avanza `dt` segundos (pasos pequeños: 1/120) */
export function avanzar(t: Torre, dt: number) {
	for (const z of t.trozos) {
		z.vy += 1100 * dt;
		z.y += z.vy * dt;
		z.x += z.vx * dt;
		z.enteraX += z.vx * dt;
	}
	t.trozos = t.trozos.filter((z) => z.y < 700);
	if (t.estado === 'caida') return;
	if (t.cayendo !== null) {
		t.cayendo += dt;
		if (t.cayendo >= CAIDA) apoyar(t);
		return;
	}
	const c = t.colgada;
	c.edad += dt;
	c.x += c.velocidad * dt;
	const centro = c.x + c.ancho / 2 - ANCHO / 2;
	if (Math.abs(centro) > RECORRIDO && Math.sign(centro) === Math.sign(c.velocidad)) {
		c.velocidad = -c.velocidad;
		c.x = ANCHO / 2 + Math.sign(centro) * RECORRIDO - c.ancho / 2;
	}
	c.enteraX = c.x;
}

/** De 0 a 1, por dónde va la caída de la caja que se ha soltado */
export const caido = (t: Torre) => (t.cayendo === null ? 0 : Math.min(1, t.cayendo / CAIDA) ** 2);
