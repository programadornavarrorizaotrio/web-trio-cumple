// Viajes en el tiempo: durante 24 horas la web está como en un evento pasado, solo para quien viaja, para conseguir lo que
// se perdió. Se ganan con la nota de la carta gradeada y se empiezan en Personalizar (gradeoPanel.ts). La base manda
// (…_viajes.sql); aquí se guarda en el móvil en qué viaje está, para que cada evento sepa sin esperar que «hoy toca»: lo
// miran retos.ts y anoNuevo.ts (Año Nuevo), inocentadas.ts (Inocentes) y acabados.ts (Navidad).
// Lo que se ve (el marcador, el final y los regalos de Navidad) se carga con `import()`, solo de viaje: viajeEnCurso.ts.
import { hayBD, rpcConClave } from '../../lib/rpc';
import { leerSesion } from '../registro/sesion';

export type EventoViaje = 'navidad' | 'inocentes' | 'ano-nuevo';
/** Lo que hay que completar en cada uno; los mismos nombres que en privado.partes_viaje */
export type ParteViaje = 'regalos' | 'inocentes' | 'moscas' | 'brindis';

export interface Viaje {
	evento: EventoViaje;
	desde: string;
	hasta: string;
	/** Ya lo tiene todo: puede volver cuando quiera */
	completado: boolean;
	hechas: Partial<Record<ParteViaje, string[]>>;
}
export interface Viajes {
	/** Lo puede usar todo el mundo, y no solo los admins */
	abierto: boolean;
	quedan: number;
	actual: Viaje | null;
	/** `sello`: cuándo completó un viaje a ese día, si su entrada de recuerdo lleva el sello «Viajero en el tiempo» */
	eventos: { id: EventoViaje; estuvo: boolean; completo: boolean; sello: string | null }[];
}

/** Sale en cuanto cambia lo que lleva (viajeEnCurso.ts) */
export const EVENTO_VIAJE = 'trio-viaje';
/** En sessionStorage, el día al que está llegando: la página a la que va enseña el aterrizaje (maquinaTiempo.ts) */
export const LLEGADA = 'trio-viaje-llega';

const clave = () => `trio-viaje:${leerSesion()?.id ?? 'demo'}`;

/** El viaje guardado en este móvil, aunque ya se haya acabado el tiempo. Null: no está de viaje */
export function leerViaje(): Viaje | null {
	try {
		return JSON.parse(localStorage.getItem(clave()) ?? 'null');
	} catch {
		return null;
	}
}
function guardar(v: Viaje | null) {
	try {
		if (v) localStorage.setItem(clave(), JSON.stringify(v));
		else {
			localStorage.removeItem(clave());
			// La carta EX a medio descubrir (Inocentada.astro): si no, Participantes la seguiría enseñando
			localStorage.removeItem('trio-inocentada');
		}
	} catch {
		// Sin almacenamiento no hay viaje
	}
	document.dispatchEvent(new Event(EVENTO_VIAJE));
}

/** En qué evento está ahora mismo. Con `evento`, si es ese. */
export function viajando(evento?: EventoViaje): Viaje | null {
	const v = leerViaje();
	return v && Date.now() < Date.parse(v.hasta) && (!evento || v.evento === evento) ? v : null;
}

/** Lo que dice la base, al móvil (por si empezó el viaje en otro). Devuelve si ahora está en otro sitio que antes. */
export function sincronizar(v: Viaje | null): boolean {
	const antes = leerViaje();
	if (!v && antes && Date.now() >= Date.parse(antes.hasta)) return false; // Se le ha acabado: eso se lo cuenta viajeEnCurso.ts
	if (JSON.stringify(antes) === JSON.stringify(v)) return false;
	guardar(v);
	return antes?.evento !== v?.evento && Boolean(viajando()) === Boolean(v);
}

const demo = () => import('./viajeDemo');

/** RPC `viajar(clave, evento)`. Errores: 'sin-viajes', 'completo', 'ya-viajando', 'cerrado' */
export async function viajar(evento: EventoViaje): Promise<Viaje> {
	const v = hayBD ? await rpcConClave<Viaje>('viajar', { evento }) : (await demo()).viajar(evento);
	guardar(v);
	return v;
}

/**
 * RPC `pillar_en_viaje(clave, parte, pieza)`: ha encontrado una pieza. Devuelve las que lleva de esa parte y si con esta la
 * ha completado. Sin conexión, falla: aquí no vale apuntarlo solo en el móvil, porque no se llevaría el premio.
 */
export async function pillarEnViaje(parte: ParteViaje, pieza: string): Promise<{ hechas: string[]; premio: boolean }> {
	const { premio, ...v } = hayBD ? await rpcConClave<Viaje & { premio: boolean }>('pillar_en_viaje', { parte, pieza }) : await (await demo()).pillar(parte, pieza);
	guardar(v);
	return { hechas: v.hechas[parte] ?? [], premio };
}

/** RPC `volver_del_viaje(clave)`: al presente. Solo se borra del móvil si la base se ha enterado */
export async function volver() {
	if (hayBD) await rpcConClave<void>('volver_del_viaje');
	else (await demo()).volver();
	guardar(null);
}

/** Se ha acabado el tiempo y ya se le ha contado */
export const olvidar = () => guardar(null);
