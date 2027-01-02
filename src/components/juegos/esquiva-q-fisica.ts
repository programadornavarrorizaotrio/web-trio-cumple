// Esquiva la Q, sin nada de dibujo: así se puede simular fuera del navegador para calibrar la dificultad.
// Medidas en unidades del tablero, tiempos en segundos.

export const ANCHO = 360;
export const ALTO = 480;
export const VIDAS = 3;
/** Lo que mide la rana para los golpes: algo menos que su dibujo */
export const RADIO = 11;
export const RADIO_MONEDA = 13;

const BORDE = 18; // lo que no puede acercarse la rana al borde
const INTOCABLE = 1.4; // tras un golpe
const OTRA = 0.7; // de una moneda a la siguiente

export type Clase = 'gancho' | 'flecha' | 'bomba' | 'rayo' | 'abanico' | 'pelota';

// Lo que hace cada ataque y desde qué nivel sale. `v`: velocidad; `r`: radio (o medio ancho del rayo); `dura`: los que se quedan
const CLASES: Record<Clase, { desde: number; peso: number; r: number; v: number; dura: number }> = {
	bomba: { desde: 0, peso: 4, r: 54, v: 0, dura: 0.2 },
	gancho: { desde: 0, peso: 4, r: 13, v: 640, dura: 0 },
	flecha: { desde: 4, peso: 3, r: 22, v: 340, dura: 0 },
	abanico: { desde: 8, peso: 3, r: 8, v: 230, dura: 0 },
	rayo: { desde: 12, peso: 3, r: 19, v: 0, dura: 0.28 },
	pelota: { desde: 17, peso: 1.6, r: 14, v: 185, dura: 6 },
};
const PELOTAS = 2; // a la vez, como mucho

// No hay final: con cada moneda (y con el tiempo, para que no valga esperar) hay más ataques y avisan menos
const curva = (alEmpezar: number, alFinal: number, ritmo: number) => (nivel: number) => alFinal + (alEmpezar - alFinal) * Math.exp(-nivel / ritmo);
const intervalo = curva(1.25, 0.2, 9);
const aviso = curva(1, 0.4, 13);
const SEGUNDOS_POR_NIVEL = 2.4;

export interface Ataque {
	id: number;
	clase: Clase;
	x: number;
	y: number;
	/** Hacia dónde va */
	dx: number;
	dy: number;
	r: number;
	v: number;
	/** Segundos que falta para que salga, y los que avisa en total */
	aviso: number;
	avisaba: number;
	/** Segundos que lleva fuera */
	edad: number;
}

export interface Suceso {
	que: 'moneda' | 'golpe' | 'explota';
	x: number;
	y: number;
}

export interface Arena {
	x: number;
	y: number;
	/** Null: está a punto de salir otra */
	moneda: { x: number; y: number } | null;
	/** Segundos para que salga */
	sinMoneda: number;
	ataques: Ataque[];
	monedas: number;
	tiempo: number;
	vidas: number;
	intocable: number;
	proximo: number;
	ids: number;
	sucesos: Suceso[];
	azar: () => number;
	estado: 'espera' | 'jugando' | 'fin';
}

const nuevaMoneda = (azar: () => number, x: number, y: number) => {
	let m = { x: 0, y: 0 };
	do m = { x: 34 + azar() * (ANCHO - 68), y: 34 + azar() * (ALTO - 68) };
	while (Math.hypot(m.x - x, m.y - y) < 120);
	return m;
};

export const crearArena = (azar: () => number = Math.random): Arena => ({
	x: ANCHO / 2,
	y: ALTO / 2,
	moneda: nuevaMoneda(azar, ANCHO / 2, ALTO / 2),
	sinMoneda: 0,
	ataques: [],
	monedas: 0,
	tiempo: 0,
	vidas: VIDAS,
	intocable: 0,
	proximo: 0.8,
	ids: 0,
	sucesos: [],
	azar,
	estado: 'espera',
});

export function mover(a: Arena, x: number, y: number) {
	if (a.estado === 'fin') return;
	a.estado = 'jugando';
	a.x = Math.max(BORDE, Math.min(ANCHO - BORDE, x));
	a.y = Math.max(BORDE, Math.min(ALTO - BORDE, y));
}

const nivelDe = (a: Arena) => Math.max(a.monedas, a.tiempo / SEGUNDOS_POR_NIVEL);

function lanzar(a: Arena) {
	const { azar } = a;
	const nivel = nivelDe(a);
	const posibles = (Object.keys(CLASES) as Clase[]).filter((c) => nivel >= CLASES[c].desde && (c !== 'pelota' || a.ataques.filter((t) => t.clase === 'pelota').length < PELOTAS));
	let bola = azar() * posibles.reduce((n, c) => n + CLASES[c].peso, 0);
	const clase = posibles.find((c) => (bola -= CLASES[c].peso) < 0) ?? posibles[0];
	const { r, v } = CLASES[clase];
	const avisa = aviso(nivel) * (clase === 'rayo' ? 1.15 : 1);
	const nuevo = (x: number, y: number, angulo: number) =>
		a.ataques.push({ id: ++a.ids, clase, x, y, dx: Math.cos(angulo), dy: Math.sin(angulo), r, v, aviso: avisa, avisaba: avisa, edad: 0 });

	if (clase === 'bomba') {
		// Una de cada dos, encima de la rana; las demás, por el camino de la moneda
		const p = azar() < 0.5 ? 0 : 0.35 + azar() * 0.65;
		const hacia = a.moneda ?? { x: azar() * ANCHO, y: azar() * ALTO };
		return nuevo(a.x + (hacia.x - a.x) * p, a.y + (hacia.y - a.y) * p, 0);
	}
	// Los demás salen de un borde, apuntando a donde está la rana o cerca
	const lado = Math.floor(azar() * 4);
	const x = lado === 0 ? 0 : lado === 1 ? ANCHO : azar() * ANCHO;
	const y = lado === 2 ? 0 : lado === 3 ? ALTO : azar() * ALTO;
	const angulo = Math.atan2(a.y - y, a.x - x) + (azar() - 0.5) * 0.16;
	if (clase === 'abanico') for (let i = -2; i <= 2; i++) nuevo(x, y, angulo + i * 0.3);
	else nuevo(x, y, angulo);
}

/** ¿Toca este ataque un punto, contando con el radio de la rana? */
export function toca(t: Ataque, x: number, y: number, radio = RADIO): boolean {
	if (t.aviso > 0) return false;
	const dx = x - t.x;
	const dy = y - t.y;
	if (t.clase === 'rayo') return Math.abs(dx * t.dy - dy * t.dx) < t.r + radio;
	return Math.hypot(dx, dy) < t.r + radio;
}

export function avanzar(a: Arena, dt: number) {
	if (a.estado !== 'jugando') return;
	a.tiempo += dt;
	a.intocable = Math.max(0, a.intocable - dt);

	a.proximo -= dt;
	if (a.proximo <= 0) {
		lanzar(a);
		a.proximo = intervalo(nivelDe(a)) * (0.7 + a.azar() * 0.6);
	}

	for (const t of a.ataques) {
		if (t.aviso > 0) {
			t.aviso -= dt;
			if (t.aviso <= 0 && t.clase === 'bomba') a.sucesos.push({ que: 'explota', x: t.x, y: t.y });
			continue;
		}
		t.edad += dt;
		t.x += t.dx * t.v * dt;
		t.y += t.dy * t.v * dt;
		if (t.clase === 'pelota') {
			if ((t.x < t.r && t.dx < 0) || (t.x > ANCHO - t.r && t.dx > 0)) t.dx *= -1;
			if ((t.y < t.r && t.dy < 0) || (t.y > ALTO - t.r && t.dy > 0)) t.dy *= -1;
		}
	}
	a.ataques = a.ataques.filter((t) => {
		if (t.aviso > 0) return true;
		const { dura } = CLASES[t.clase];
		if (dura) return t.edad < dura;
		return t.x > -40 && t.x < ANCHO + 40 && t.y > -40 && t.y < ALTO + 40;
	});

	if (!a.moneda) {
		a.sinMoneda -= dt;
		if (a.sinMoneda <= 0) a.moneda = nuevaMoneda(a.azar, a.x, a.y);
	} else if (Math.hypot(a.moneda.x - a.x, a.moneda.y - a.y) < RADIO_MONEDA + RADIO + 3) {
		a.monedas++;
		a.sucesos.push({ que: 'moneda', ...a.moneda });
		a.moneda = null;
		a.sinMoneda = OTRA;
	}
	if (!a.intocable && a.ataques.some((t) => toca(t, a.x, a.y))) {
		a.vidas--;
		a.intocable = INTOCABLE;
		a.sucesos.push({ que: 'golpe', x: a.x, y: a.y });
		if (a.vidas <= 0) a.estado = 'fin';
	}
}
