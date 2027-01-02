// La física de la rana voladora, sin nada de dibujo: así se puede simular fuera del navegador para calibrar la
// dificultad. Medidas en unidades del tablero (ANCHO × ALTO), tiempos en segundos.

export const ANCHO = 360;
export const ALTO = 480;
export const SUELO = 36; // franja de hierba de abajo: tocarla es caerse
export const RANA_X = 96;
export const RADIO = 15; // algo menos que el dibujo, para que los roces no maten
export const ANCHO_TORRE = 56;

const GRAVEDAD = 1350;
const SALTO = -395;
const CAIDA_MAXIMA = 520;
const PRIMERA = 420;
const MARGEN = 48; // lo mínimo de torre que asoma arriba y abajo
const SALTO_MAXIMO_HUECO = 130; // entre un hueco y el siguiente, para que siempre se llegue

// No hay meta: cada torre es algo más difícil que la anterior. Va de `al empezar` hacia `al final` sin llegar nunca; a
// las `ritmo` torres lleva hechos dos tercios del camino.
const curva = (alEmpezar: number, alFinal: number, ritmo: number) => (torre: number) => alFinal + (alEmpezar - alFinal) * Math.exp(-torre / ritmo);
const hueco = curva(174, 94, 18);
const velocidad = curva(125, 270, 30);
const separacion = curva(215, 265, 30);
/** Desde esta torre, algunas suben y bajan: cada vez más, y cada vez más lejos */
const VAIVEN_DESDE = 10;
const conVaiven = curva(0.2, 0.75, 20);
const vaiven = curva(12, 42, 25);

export interface Torre {
	x: number;
	/** Centro y alto del hueco */
	centro: number;
	hueco: number;
	pasada: boolean;
	/** Las que se mueven: el centro va y viene `lejos` a cada lado de `base` */
	base: number;
	lejos: number;
	fase: number;
}

export interface Vuelo {
	y: number;
	v: number;
	torres: Torre[];
	pasadas: number;
	/** Cuántas se han puesto ya, contando las que han salido por la izquierda */
	puestas: number;
	reloj: number;
	azar: () => number;
	estado: 'volando' | 'caida';
}

/** Pone torres por la derecha hasta que no quepan más a la vista */
function ponerTorres(vuelo: Vuelo) {
	const { torres, azar } = vuelo;
	for (let ultima = torres.at(-1); !ultima || ultima.x < ANCHO * 1.5; ultima = torres.at(-1)) {
		const n = vuelo.puestas++;
		const alto = hueco(n);
		const lejos = n >= VAIVEN_DESDE && azar() < conVaiven(n - VAIVEN_DESDE) ? vaiven(n - VAIVEN_DESDE) : 0;
		const anterior = ultima?.base ?? (ALTO - SUELO) / 2;
		// Las que se mueven dejan sitio para moverse, y cerca de la anterior para que siempre se llegue
		const salto = SALTO_MAXIMO_HUECO - lejos - (ultima?.lejos ?? 0) / 2;
		const min = Math.max(MARGEN + alto / 2 + lejos, anterior - salto);
		const max = Math.min(ALTO - SUELO - MARGEN - alto / 2 - lejos, anterior + salto);
		const base = Math.min(max, min + azar() * Math.max(0, max - min));
		torres.push({ x: ultima ? ultima.x + separacion(n) : PRIMERA, centro: base, hueco: alto, pasada: false, base, lejos, fase: azar() * Math.PI * 2 });
	}
}

export function crearVuelo(azar: () => number = Math.random): Vuelo {
	const vuelo: Vuelo = { y: (ALTO - SUELO) / 2, v: 0, torres: [], pasadas: 0, puestas: 0, reloj: 0, azar, estado: 'volando' };
	ponerTorres(vuelo);
	return vuelo;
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
	const avance = velocidad(vuelo.pasadas) * dt;
	vuelo.reloj += dt;
	for (const t of vuelo.torres) {
		t.x -= avance;
		if (t.lejos) t.centro = t.base + t.lejos * Math.sin(vuelo.reloj * 1.9 + t.fase);
		if (!t.pasada && t.x + ANCHO_TORRE < RANA_X - RADIO) {
			t.pasada = true;
			vuelo.pasadas++;
		}
	}
	if (vuelo.torres[0].x < -ANCHO_TORRE * 2) vuelo.torres.shift();
	ponerTorres(vuelo);
	if (vuelo.y + RADIO >= ALTO - SUELO || vuelo.torres.some((t) => choca(vuelo.y, t))) vuelo.estado = 'caida';
}
