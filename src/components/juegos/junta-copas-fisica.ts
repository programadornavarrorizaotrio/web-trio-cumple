// Junta las copas, sin nada de dibujo: así se puede simular fuera del navegador para calibrar la dificultad. Son círculos
// que caen, se apoyan y ruedan; dos iguales que se tocan se hacen uno mayor. Medidas en unidades del tablero.

export const ANCHO = 360;
export const ALTO = 480;
/** La cubitera por dentro */
export const IZQUIERDA = 20;
export const DERECHA = 340;
export const FONDO = 464;
/** Por encima de aquí no puede quedarse nada */
export const LINEA = 128;
/** Desde donde se suelta */
export const SUELTA = 84;

/** Radio de cada bebida, de la más pequeña a la mayor */
export const RADIOS = [14, 19, 25, 32, 40, 49, 59, 70, 82];
/** El hielo no se junta con nada: se derrite si se junta algo a su lado */
export const HIELO = -1;
const RADIO_HIELO = 17;
/** LP que da cada bebida al salir. La última es juntar dos de las mayores, que desaparecen */
export const VALE = [0, 0, 0, 0, 0, 1, 2, 4, 8, 15];

const GRAVEDAD = 1500;
const VUELTAS = 6; // repasos de los choques en cada paso
const RAPIDO = 900; // velocidad máxima: al juntarse, las de alrededor no salen disparadas
const ESPERA = 0.45; // entre una y la siguiente
const MARGEN = 1.3; // segundos que puede haber algo por encima de la línea
const PRIMER_HIELO = 22; // bebidas soltadas hasta el primer hielo; luego cada vez más seguidos
const PESOS = [5, 5, 3.5, 2]; // con qué frecuencia toca cada una de las cuatro primeras

export const radioDe = (nivel: number) => (nivel === HIELO ? RADIO_HIELO : RADIOS[nivel]);

export interface Bola {
	id: number;
	nivel: number;
	x: number;
	y: number;
	vx: number;
	vy: number;
	angulo: number;
	edad: number;
}

/** Lo que acaba de pasar, para el dibujo: lo recoge y vacía la lista */
export interface Suceso {
	que: 'junta' | 'derrite';
	nivel: number;
	x: number;
	y: number;
}

export interface Cubitera {
	bolas: Bola[];
	actual: number;
	siguiente: number;
	/** Segundos hasta poder soltar otra */
	espera: number;
	soltadas: number;
	proximoHielo: number;
	puntos: number;
	/** La mayor que se ha conseguido */
	mayor: number;
	/** Segundos que lleva algo por encima de la línea */
	fuera: number;
	sucesos: Suceso[];
	ids: number;
	azar: () => number;
	estado: 'jugando' | 'desbordada';
}

function sacar(c: Pick<Cubitera, 'azar'>): number {
	let bola = c.azar() * PESOS.reduce((a, b) => a + b, 0);
	return Math.max(0, PESOS.findIndex((p) => (bola -= p) < 0));
}

export function crearCubitera(azar: () => number = Math.random): Cubitera {
	return { bolas: [], actual: sacar({ azar }), siguiente: sacar({ azar }), espera: 0, soltadas: 0, proximoHielo: PRIMER_HIELO, puntos: 0, mayor: 0, fuera: 0, sucesos: [], ids: 0, azar, estado: 'jugando' };
}

/** Dónde caería de verdad lo que se suelte en `x`: dentro de la cubitera */
export const ajustar = (x: number, nivel: number) => Math.max(IZQUIERDA + radioDe(nivel), Math.min(DERECHA - radioDe(nivel), x));

export function soltar(c: Cubitera, x: number): boolean {
	if (c.estado !== 'jugando' || c.espera > 0) return false;
	c.bolas.push({ id: ++c.ids, nivel: c.actual, x: ajustar(x, c.actual), y: SUELTA, vx: 0, vy: 60, angulo: 0, edad: 0 });
	c.soltadas++;
	c.espera = ESPERA;
	c.actual = c.siguiente;
	if (c.soltadas + 1 >= c.proximoHielo) {
		c.siguiente = HIELO;
		c.proximoHielo = c.soltadas + 1 + Math.max(3, Math.round(9 - c.soltadas / 16));
	} else c.siguiente = sacar(c);
	return true;
}

function juntar(c: Cubitera, a: Bola, b: Bola) {
	const nivel = a.nivel + 1;
	const x = (a.x + b.x) / 2;
	const y = (a.y + b.y) / 2;
	const r = radioDe(Math.min(nivel, RADIOS.length - 1));
	c.bolas = c.bolas.filter((z) => z !== a && z !== b);
	// Dos de las mayores desaparecen: dejan sitio
	if (nivel < RADIOS.length) c.bolas.push({ id: ++c.ids, nivel, x, y, vx: (a.vx + b.vx) / 2, vy: (a.vy + b.vy) / 2, angulo: 0, edad: 1 });
	c.puntos += VALE[nivel];
	c.mayor = Math.max(c.mayor, Math.min(nivel, RADIOS.length - 1));
	c.sucesos.push({ que: 'junta', nivel, x, y });
	for (const h of c.bolas.filter((z) => z.nivel === HIELO && Math.hypot(z.x - x, z.y - y) < r + RADIO_HIELO + 7)) {
		c.bolas.splice(c.bolas.indexOf(h), 1);
		c.sucesos.push({ que: 'derrite', nivel: HIELO, x: h.x, y: h.y });
	}
}

export function avanzar(c: Cubitera, dt: number) {
	if (c.estado !== 'jugando') return;
	c.espera = Math.max(0, c.espera - dt);
	const antes = c.bolas.map((b) => {
		b.vy += GRAVEDAD * dt;
		const p = { x: b.x, y: b.y };
		b.x += b.vx * dt;
		b.y += b.vy * dt;
		b.edad += dt;
		return p;
	});
	const { bolas } = c;
	let pareja: [Bola, Bola] | null = null;
	for (let v = 0; v < VUELTAS; v++) {
		for (let i = 0; i < bolas.length; i++) {
			const a = bolas[i];
			const ra = radioDe(a.nivel);
			for (let j = i + 1; j < bolas.length; j++) {
				const b = bolas[j];
				const rb = radioDe(b.nivel);
				const dx = b.x - a.x;
				const dy = b.y - a.y;
				const d2 = dx * dx + dy * dy;
				if (d2 >= (ra + rb) ** 2) continue;
				if (!pareja && a.nivel === b.nivel && a.nivel !== HIELO) pareja = [a, b];
				const d = Math.sqrt(d2) || 0.01;
				const solape = (ra + rb - d) * 0.9;
				const pa = (rb * rb) / (ra * ra + rb * rb); // la pequeña se aparta más
				a.x -= (dx / d) * solape * pa;
				a.y -= (dy / d) * solape * pa;
				b.x += (dx / d) * solape * (1 - pa);
				b.y += (dy / d) * solape * (1 - pa);
			}
		}
		for (const b of bolas) {
			const r = radioDe(b.nivel);
			b.x = Math.max(IZQUIERDA + r, Math.min(DERECHA - r, b.x));
			b.y = Math.min(FONDO - r, b.y);
		}
	}
	let alta = false;
	bolas.forEach((b, i) => {
		// La velocidad es lo que se ha movido de verdad, con algo de roce
		b.vx = ((b.x - antes[i].x) / dt) * 0.985;
		b.vy = ((b.y - antes[i].y) / dt) * 0.995;
		const v = Math.hypot(b.vx, b.vy);
		if (v > RAPIDO) {
			b.vx *= RAPIDO / v;
			b.vy *= RAPIDO / v;
		}
		b.angulo += (b.vx * dt) / radioDe(b.nivel);
		if (b.edad > 0.9 && b.y - radioDe(b.nivel) < LINEA) alta = true;
	});
	// De una en una: así las cadenas se ven
	if (pareja) juntar(c, ...pareja);
	c.fuera = alta ? c.fuera + dt : Math.max(0, c.fuera - dt * 2);
	if (c.fuera >= MARGEN) c.estado = 'desbordada';
}

/** De 0 a 1: lo cerca que está de desbordarse */
export const apuro = (c: Cubitera) => Math.min(1, c.fuera / MARGEN);
