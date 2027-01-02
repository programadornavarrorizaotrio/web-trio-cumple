// El portero de la fiesta, sin nada de dibujo: quién llega, qué normas hay y cuánto se tarda en decidir. Así se puede
// simular fuera del navegador para calibrar la dificultad. Tiempos en segundos.

export const VIDAS = 3;

export type Camiseta = 'roja' | 'azul' | 'verde' | 'blanca';

export interface Persona {
	id: number;
	/** No entra nunca, digan lo que digan las normas */
	diablillo: boolean;
	/** Con corona se entra siempre, desde que sale esa norma */
	corona: boolean;
	gorra: boolean;
	gafas: boolean;
	bigote: boolean;
	regalo: boolean;
	globo: boolean;
	bebida: boolean;
	camiseta: Camiseta;
}

export interface Norma {
	/** Dos normas del mismo tema no están a la vez */
	tema: string;
	texto: string;
	icono: string;
	cumple(p: Persona): boolean;
	/** Qué se dice si se ha dejado pasar a quien no la cumple */
	pega: string;
}

export const NORMAS: Norma[] = [
	{ tema: 'gorra', texto: 'Sin gorra', icono: '🧢', cumple: (p) => !p.gorra, pega: 'Llevaba gorra' },
	{ tema: 'gorra', texto: 'Solo con gorra', icono: '🧢', cumple: (p) => p.gorra, pega: 'Iba sin gorra' },
	{ tema: 'gafas', texto: 'Sin gafas de sol', icono: '🕶️', cumple: (p) => !p.gafas, pega: 'Llevaba gafas' },
	{ tema: 'regalo', texto: 'Solo con regalo', icono: '🎁', cumple: (p) => p.regalo, pega: 'Venía sin regalo' },
	{ tema: 'globo', texto: 'Sin globos', icono: '🎈', cumple: (p) => !p.globo, pega: 'Traía un globo' },
	{ tema: 'bebida', texto: 'Sin bebida de fuera', icono: '🍺', cumple: (p) => !p.bebida, pega: 'Traía bebida' },
	{ tema: 'bigote', texto: 'Sin bigote', icono: '🥸', cumple: (p) => !p.bigote, pega: 'Tenía bigote' },
	{ tema: 'bigote', texto: 'Solo con bigote', icono: '🥸', cumple: (p) => p.bigote, pega: 'No tenía bigote' },
	{ tema: 'camiseta', texto: 'Nadie de rojo', icono: '🟥', cumple: (p) => p.camiseta !== 'roja', pega: 'Iba de rojo' },
	{ tema: 'camiseta', texto: 'Nadie de azul', icono: '🟦', cumple: (p) => p.camiseta !== 'azul', pega: 'Iba de azul' },
];

// Aciertos con los que entra la segunda norma, la tercera y la de la corona. Después, cada CAMBIO cambia una
const SEGUNDA = 4;
const TERCERA = 11;
const CORONA = 15;
const CAMBIO = 5;
const LEER = 2.4; // lo que se para todo para leer la norma nueva
const ENTRAR = 0.22; // lo que tarda en llegar el siguiente
const EXPLICAR = 1.3; // tras un fallo, para ver por qué

// No hay final: cada vez hay menos tiempo para decidir, hacia un límite al que no se llega nunca
const limite = (aciertos: number) => 0.55 + 3.25 * Math.exp(-aciertos / 11);

export interface Puerta {
	normas: Norma[];
	/** Ya vale la norma de la corona */
	conCorona: boolean;
	/** La que se acaba de poner, para resaltarla: su sitio en `normas`, o 'corona' */
	nueva: number | 'corona' | null;
	persona: Persona;
	/** Tiempo que queda para decidir, y el que había */
	queda: number;
	total: number;
	/** Segundos que falta por esperar: leer una norma, ver un fallo o que llegue el siguiente */
	pausa: number;
	/** Lo último que ha pasado, para el dibujo */
	ultima: { persona: Persona; dentro: boolean; bien: boolean; motivo: string } | null;
	aciertos: number;
	vidas: number;
	llegados: number;
	azar: () => number;
	estado: 'espera' | 'jugando' | 'cerrada';
}

/** Por qué no puede entrar, o null si puede */
export function pegaDe(p: Persona, normas: Norma[], conCorona: boolean): string | null {
	if (p.diablillo) return '¡Era el diablillo!';
	if (p.corona && conCorona) return null;
	return normas.find((n) => !n.cumple(p))?.pega ?? null;
}

function persona(f: Omit<Puerta, 'persona'>): Persona {
	const { azar } = f;
	const id = ++f.llegados;
	const si = (p: number) => azar() < p;
	const inventar = (): Persona => ({
		id,
		diablillo: f.aciertos >= 6 && si(0.09),
		corona: f.conCorona && si(0.16),
		gorra: si(0.4),
		gafas: si(0.4),
		bigote: si(0.4),
		regalo: si(0.5),
		globo: si(0.35),
		bebida: si(0.35),
		camiseta: (['roja', 'azul', 'verde', 'blanca'] as const)[Math.floor(azar() * 4)],
	});
	// Mitad y mitad: que no valga contestar siempre lo mismo
	const entra = si(0.5);
	let p = inventar();
	for (let i = 0; i < 60 && (pegaDe(p, f.normas, f.conCorona) === null) !== entra; i++) p = inventar();
	// La corona no es de adorno: a veces la lleva quien sin ella no entraría
	return p;
}

function otraNorma(f: Omit<Puerta, 'persona'>, sitio: number) {
	const posibles = NORMAS.filter((n) => !f.normas.includes(n) && !f.normas.some((m, i) => i !== sitio && m.tema === n.tema));
	f.normas[sitio] = posibles[Math.floor(f.azar() * posibles.length)];
	f.nueva = sitio;
}

export function crearPuerta(azar: () => number = Math.random): Puerta {
	const f: Omit<Puerta, 'persona'> = { normas: [], conCorona: false, nueva: null, queda: limite(0), total: limite(0), pausa: 0, ultima: null, aciertos: 0, vidas: VIDAS, llegados: 0, azar, estado: 'espera' };
	otraNorma(f, 0);
	return Object.assign(f, { persona: persona(f) });
}

export function empezar(f: Puerta) {
	if (f.estado !== 'espera') return;
	f.estado = 'jugando';
	f.nueva = null;
}

function siguiente(f: Puerta, bien: boolean) {
	f.pausa = bien ? ENTRAR : EXPLICAR;
	f.nueva = null;
	if (bien) {
		const n = f.aciertos;
		if (n === SEGUNDA) otraNorma(f, 1);
		else if (n === TERCERA) otraNorma(f, 2);
		else if (n === CORONA) {
			f.conCorona = true;
			f.nueva = 'corona';
		} else if (n > CORONA && (n - CORONA) % CAMBIO === 0) otraNorma(f, Math.floor(f.azar() * f.normas.length));
		if (f.nueva !== null) f.pausa = LEER;
	}
	f.persona = persona(f);
	f.queda = f.total = limite(f.aciertos);
}

/** `dentro`: se le deja pasar. Null: se ha acabado el tiempo sin decidir */
export function decidir(f: Puerta, dentro: boolean | null) {
	if (f.estado !== 'jugando' || f.pausa > 0) return;
	const pega = pegaDe(f.persona, f.normas, f.conCorona);
	const bien = dentro !== null && dentro === (pega === null);
	f.ultima = { persona: f.persona, dentro: dentro ?? false, bien, motivo: bien ? '' : dentro === null ? '¡Muy lento!' : (pega ?? '¡Podía entrar!') };
	if (bien) f.aciertos++;
	else if (--f.vidas <= 0) {
		f.estado = 'cerrada';
		return;
	}
	siguiente(f, bien);
}

export function avanzar(f: Puerta, dt: number) {
	if (f.estado !== 'jugando') return;
	if (f.pausa > 0) {
		f.pausa -= dt;
		return;
	}
	f.queda -= dt;
	if (f.queda <= 0) decidir(f, null);
}
