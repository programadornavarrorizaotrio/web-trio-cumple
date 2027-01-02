// Las medidas de Tira la caña, sin nada de dibujo: los vasos, cómo se llenan y cuánto vale cada caña. Así se puede
// simular fuera del navegador para calibrar la dificultad. Las alturas van de 0 (el fondo) a 1 (el borde).

export interface Vaso {
	nombre: string;
	/** Medio ancho a cada altura, del fondo al borde, en unidades del dibujo */
	perfil: number[];
	/** Alto en unidades del dibujo */
	alto: number;
	/** Cuánto sube la espuma después de cerrar el grifo */
	espuma: number;
	asa?: boolean;
	/** Copa con pie, de este alto */
	pie?: number;
}

export interface Ronda {
	vaso: Vaso;
	/** Dónde está la raya */
	raya: number;
	/** Con qué fuerza sale el grifo */
	caudal: number;
}

const CANA: Vaso = { nombre: 'Una caña', perfil: [34, 46], alto: 170, espuma: 0.05 };
const TUBO: Vaso = { nombre: 'Un tubo', perfil: [29, 31], alto: 230, espuma: 0.07 };
const COPA: Vaso = { nombre: 'Una copa', perfil: [16, 44, 56, 54, 44], alto: 150, espuma: 0.09, pie: 60 };
const JARRA: Vaso = { nombre: 'Una jarra', perfil: [58, 58], alto: 190, espuma: 0.06, asa: true };
const MACETA: Vaso = { nombre: 'Una maceta', perfil: [50, 82], alto: 210, espuma: 0.11 };

/** Cinco vasos, siempre en el mismo orden; cambian la raya y la fuerza del grifo, que va a más */
export const crearRondas = (azar: () => number = Math.random): Ronda[] =>
	[CANA, TUBO, COPA, JARRA, MACETA].map((vaso, i) => ({
		vaso,
		raya: 0.6 + azar() * 0.28,
		caudal: (34 + i * 7) * (0.85 + azar() * 0.3),
	}));

/** Medio ancho del vaso a una altura */
export function anchoEn(vaso: Vaso, altura: number): number {
	const p = Math.max(0, Math.min(1, altura)) * (vaso.perfil.length - 1);
	const i = Math.min(vaso.perfil.length - 2, Math.floor(p));
	return vaso.perfil[i] + (vaso.perfil[i + 1] - vaso.perfil[i]) * (p - i);
}

/** Lo que sube la cerveza en `dt` segundos: más deprisa donde el vaso es estrecho */
export const subida = ({ vaso, caudal }: Ronda, altura: number, dt: number) => ((caudal * 34) / (Math.max(24, anchoEn(vaso, altura)) * vaso.alto)) * 2.2 * dt;

export interface Nota {
	lp: number;
	texto: string;
	/** Clavada a la raya */
	perfecta?: boolean;
}

/** `final`: hasta dónde llega con la espuma ya subida */
export function puntuar(final: number, raya: number): Nota {
	if (final > 1) return { lp: 0, texto: '¡Se ha derramado!' };
	const error = Math.abs(final - raya);
	if (error <= 0.022) return { lp: 6, texto: '¡Perfecta!', perfecta: true };
	const lado = final > raya ? 'pasada' : 'corta';
	if (error <= 0.05) return { lp: 4, texto: `Casi: un pelo ${lado}` };
	if (error <= 0.09) return { lp: 2, texto: `Un poco ${lado}` };
	return { lp: 0, texto: final > raya ? 'Te has pasado' : 'Se queda corta' };
}
