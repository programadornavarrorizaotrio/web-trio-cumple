// La barra de Tira la caña, sin nada de dibujo: así se puede simular fuera del navegador para calibrar la dificultad.
// Medidas en unidades del tablero, tiempos en segundos.

export const ANCHO = 360;
export const ALTO = 480;
export const CARRILES = 4;
/** Por donde entran los clientes y hasta donde llegan */
export const PUERTA = 34;
export const BARRA = 366;
/** Donde están los vasos, debajo de cada grifo */
export const GRIFOS = 414;
export const VIDAS = 3;

const LLENAR = 0.42; // lo que tarda en llenarse un vaso
const AGUANTE = 0.36; // lo que aguanta lleno antes de derramarse
const SECAR = 0.35; // tras derramarse, lo que tarda en haber otro vaso
const DESLIZAR = 620; // lo que corre una caña por la barra
const SEPARACION = 44; // entre dos clientes del mismo carril
const EMPUJON = 46; // lo que retrocede quien ha bebido pero quiere más
const RESPIRO = 80; // lo que retroceden todos cuando se pierde una vida
const RETROCEDER = 240;
const TRAGO = 0.35; // lo que se queda parado bebiendo

/** Cuando el nivel del vaso llega aquí, se derrama (1 es lleno) */
export const REBOSA = 1 + AGUANTE / LLENAR;

// No hay final: con cada cliente servido vienen más y más deprisa, hacia un límite al que no se llega nunca.
const curva = (alEmpezar: number, alFinal: number, ritmo: number) => (servidos: number) => alFinal + (alEmpezar - alFinal) * Math.exp(-servidos / ritmo);
const velocidad = curva(42, 170, 20);
const intervalo = curva(1.4, 0.3, 10);

export type Tipo = 'normal' | 'sediento' | 'prisa' | 'diablillo' | 'ronda';

// Cada tipo, a partir de cuántos servidos sale y con qué frecuencia. «ronda» va aparte: uno de cada CADA_RONDA
const TIPOS: { tipo: Tipo; desde: number; peso: number }[] = [
	{ tipo: 'normal', desde: 0, peso: 10 },
	{ tipo: 'sediento', desde: 4, peso: 4 },
	{ tipo: 'prisa', desde: 8, peso: 3 },
	{ tipo: 'diablillo', desde: 11, peso: 3 },
];
const CADA_RONDA = 16;
const PASO: Record<Tipo, number> = { normal: 1, sediento: 0.8, prisa: 1.7, diablillo: 1.35, ronda: 1.2 };

export interface Cliente {
	id: number;
	carril: number;
	y: number;
	tipo: Tipo;
	/** Cañas que le faltan */
	pide: number;
	/** Lo que le queda por retroceder */
	atras: number;
	/** Segundos que sigue parado bebiendo */
	bebiendo: number;
}

/** Lo que acaba de pasar, para el dibujo: lo recoge y vacía la lista */
export interface Suceso {
	que: 'servido' | 'trago' | 'ronda' | 'roto' | 'harto' | 'diablillo' | 'derrame' | 'tirada';
	carril: number;
	y: number;
	tipo?: Tipo;
}

export interface Bar {
	clientes: Cliente[];
	canas: { carril: number; y: number }[];
	/** Cómo de lleno está el vaso de cada grifo. Si se suelta antes de tiempo, se queda a medias */
	vasos: number[];
	/** Segundos que faltan para que haya vaso */
	secando: number[];
	/** El grifo abierto */
	abierto: number | null;
	servidos: number;
	vidas: number;
	/** Segundos para el siguiente cliente */
	proximo: number;
	llegados: number;
	sucesos: Suceso[];
	azar: () => number;
	estado: 'espera' | 'jugando' | 'cerrado';
}

export const crearBar = (azar: () => number = Math.random): Bar => ({
	clientes: [],
	canas: [],
	vasos: Array(CARRILES).fill(0),
	secando: Array(CARRILES).fill(0),
	abierto: null,
	servidos: 0,
	vidas: VIDAS,
	proximo: 0.3,
	llegados: 0,
	sucesos: [],
	azar,
	estado: 'espera',
});

export function abrir(bar: Bar, carril: number) {
	if (bar.estado === 'cerrado') return;
	bar.estado = 'jugando';
	bar.abierto = carril;
}

/** Cierra el grifo. Si el vaso está lleno, sale deslizando por la barra */
export function cerrar(bar: Bar) {
	const carril = bar.abierto;
	bar.abierto = null;
	if (carril === null || bar.estado !== 'jugando' || bar.vasos[carril] < 1) return;
	bar.vasos[carril] = 0;
	bar.canas.push({ carril, y: GRIFOS });
	bar.sucesos.push({ que: 'tirada', carril, y: GRIFOS });
}

function perderVida(bar: Bar, suceso: Suceso) {
	bar.sucesos.push(suceso);
	bar.vidas--;
	if (bar.vidas <= 0) {
		bar.estado = 'cerrado';
		bar.abierto = null;
		return;
	}
	for (const c of bar.clientes) c.atras = Math.max(c.atras, RESPIRO);
}

function entrar(bar: Bar) {
	const libres = [...Array(CARRILES).keys()].filter((k) => !bar.clientes.some((c) => c.carril === k && c.y < PUERTA + SEPARACION));
	if (!libres.length) return;
	bar.llegados++;
	let tipo: Tipo = 'ronda';
	if (bar.llegados % CADA_RONDA) {
		const posibles = TIPOS.filter((t) => bar.servidos >= t.desde);
		let bola = bar.azar() * posibles.reduce((n, t) => n + t.peso, 0);
		tipo = (posibles.find((t) => (bola -= t.peso) < 0) ?? posibles[0]).tipo;
	}
	bar.clientes.push({ id: bar.llegados, carril: libres[Math.floor(bar.azar() * libres.length)], y: PUERTA, tipo, pide: tipo === 'sediento' ? 2 : 1, atras: 0, bebiendo: 0 });
}

function servir(bar: Bar, c: Cliente) {
	const { carril, y, tipo } = c;
	const irse = (quien: Cliente) => {
		bar.clientes.splice(bar.clientes.indexOf(quien), 1);
		bar.servidos++;
		bar.sucesos.push({ que: 'servido', carril: quien.carril, y: quien.y, tipo: quien.tipo });
	};
	if (tipo === 'diablillo') {
		bar.clientes.splice(bar.clientes.indexOf(c), 1);
		return perderVida(bar, { que: 'diablillo', carril, y });
	}
	if (tipo === 'ronda') {
		// Invita a todos: los que están en el bar quedan servidos, y los diablillos se van
		bar.sucesos.push({ que: 'ronda', carril, y });
		for (const otro of [...bar.clientes]) if (otro.tipo !== 'diablillo') irse(otro);
		bar.clientes = [];
		bar.canas = []; // las que iban de camino ya no tienen a quién llegar: no cuentan como rotas
		bar.abierto = null; // ni se sigue llenando la que tenga el dedo encima: se queda en el grifo para el siguiente
		return;
	}
	if (--c.pide > 0) {
		c.atras = EMPUJON;
		c.bebiendo = TRAGO;
		bar.sucesos.push({ que: 'trago', carril, y });
		return;
	}
	irse(c);
}

export function avanzar(bar: Bar, dt: number) {
	if (bar.estado !== 'jugando') return;

	// Los grifos
	for (let k = 0; k < CARRILES; k++) bar.secando[k] = Math.max(0, bar.secando[k] - dt);
	const k = bar.abierto;
	if (k !== null && !bar.secando[k]) {
		bar.vasos[k] += dt / LLENAR;
		if (bar.vasos[k] >= REBOSA) {
			bar.vasos[k] = 0;
			bar.secando[k] = SECAR;
			bar.sucesos.push({ que: 'derrame', carril: k, y: GRIFOS });
		}
	}

	// Los clientes
	bar.proximo -= dt;
	if (bar.proximo <= 0) {
		entrar(bar);
		bar.proximo = intervalo(bar.servidos) * (0.75 + bar.azar() * 0.5);
	}
	const v = velocidad(bar.servidos);
	for (const c of bar.clientes) {
		if (c.atras > 0) {
			const paso = Math.min(c.atras, RETROCEDER * dt);
			c.atras -= paso;
			c.y = Math.max(PUERTA, c.y - paso);
		} else if (c.bebiendo > 0) c.bebiendo -= dt;
		else c.y += v * PASO[c.tipo] * dt;
	}
	// Nadie adelanta a nadie: el de delante manda
	for (let carril = 0; carril < CARRILES; carril++) {
		const cola = bar.clientes.filter((c) => c.carril === carril).sort((a, b) => b.y - a.y || a.id - b.id);
		for (let i = 1; i < cola.length; i++) cola[i].y = Math.min(cola[i].y, cola[i - 1].y - SEPARACION);
	}

	// Las cañas
	for (const cana of [...bar.canas]) {
		if (!bar.canas.includes(cana)) continue; // se la ha llevado la ronda
		cana.y -= DESLIZAR * dt;
		const quien = bar.clientes.filter((c) => c.carril === cana.carril && c.y + 14 >= cana.y).sort((a, b) => b.y - a.y)[0];
		if (quien) {
			bar.canas.splice(bar.canas.indexOf(cana), 1);
			servir(bar, quien);
		} else if (cana.y < PUERTA - 20) {
			bar.canas.splice(bar.canas.indexOf(cana), 1);
			perderVida(bar, { que: 'roto', carril: cana.carril, y: PUERTA });
		}
		if (bar.vidas <= 0) return;
	}

	// Los que se cansan de esperar. El diablillo, si nadie le sirve, se va sin hacer nada
	for (const c of [...bar.clientes]) {
		if (c.y < BARRA) continue;
		bar.clientes.splice(bar.clientes.indexOf(c), 1);
		if (c.tipo === 'diablillo') continue;
		perderVida(bar, { que: 'harto', carril: c.carril, y: c.y, tipo: c.tipo });
		if (bar.vidas <= 0) return;
	}
}
