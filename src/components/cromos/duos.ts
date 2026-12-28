// Dúos: dos invitados que van juntos y se ve en sus cartas. Los ponen los organizadores en /admin o se
// lo piden entre ellos (pedirDuo.ts), y cualquiera de los dos lo puede quitar desde su carta.
// La base, en supabase/migrations/…_duos.sql y …_duos_peticiones.sql.
import { rpcConClave, usaBD } from '../../lib/rpc';
import { invitadoActual } from '../registro/sesion';
import { subirImagen } from '../registro/datos';
import { urlFoto } from './datos';
import { LIMITES_DUO, type DuoElegida } from './cartaDoble';
import type { Cromo } from './tipos';

/** Id de cada invitado → id de su dúo, en los dos sentidos */
export type Duos = Record<string, string>;

/** RPC `duos(clave)`. Si falla (o la base aún no los tiene), nadie: el álbum sale igual. */
export async function obtenerDuos(): Promise<Duos> {
	if (!usaBD()) return leerDemo().duos;
	return rpcConClave<Duos>('duos').catch(() => ({}));
}

/** RPC `quitar_duo(clave)`: el de quien llama */
export async function quitarDuo(): Promise<void> {
	if (usaBD()) return rpcConClave<void>('quitar_duo');
	const d = leerDemo();
	const yo = invitadoActual()?.id;
	guardarDemo({ ...d, duos: Object.fromEntries(Object.entries(d.duos).filter(([a, b]) => a !== yo && b !== yo)) });
}

/** Apunta en cada cromo su dúo, solo si los dos están en el álbum */
export function conDuos(cromos: Cromo[], duos: Duos): Cromo[] {
	const porId = new Map(cromos.map((c) => [c.id, c]));
	return cromos.map((c) => {
		const otro = porId.get(duos[c.id]);
		return { ...c, duo: otro ? { id: otro.id, apodo: otro.apodo } : null };
	});
}

// El estreno: la animación sale sola la primera vez que entra después de que le pongan ese dúo (en este móvil)
const CLAVE_ESTRENO = 'trio-duo-estrenado';
export function porEstrenar(yo: Cromo): boolean {
	try {
		if (!yo.duo) localStorage.removeItem(CLAVE_ESTRENO);
		return Boolean(yo.duo) && localStorage.getItem(CLAVE_ESTRENO) !== yo.duo!.id;
	} catch {
		return false; // sin almacenamiento saldría en cada visita
	}
}
export function duoEstrenado(yo: Cromo) {
	try {
		if (yo.duo) localStorage.setItem(CLAVE_ESTRENO, yo.duo.id);
	} catch {
		// Nada que hacer
	}
}

// ── Carta dúo personalizada (supabase/migrations/…_entradas_racha_y_premios.sql y …_carta_duo_propuestas.sql) ──
// Cualquiera de los dos propone cómo quiere que quede (foto de los dos, nombre, tipos, PS, habilidad, ataque y
// regla) y al otro le llega para aceptarlo o no. Hasta entonces, la de siempre (o la que tuvieran).
export interface CartaDuo {
	a: string;
	b: string;
	/** URL de la foto de los dos, o null: las dos fotos de siempre */
	foto: string | null;
	/** Nombre del dúo, o null: «Marta y Luis» */
	nombre: string | null;
	/** Lo demás que han cambiado */
	datos: DuoElegida;
}
/** Un cambio pendiente: la carta tal y como quedaría */
export interface Propuesta {
	/** Quién lo propone */
	de: string;
	foto: string | null;
	nombre: string | null;
	datos: DuoElegida;
	creada: string;
}
/** Lo que se propone: `foto`, una nueva ya recortada (null: se queda la de ahora); `sinFoto`, vuelven las dos */
export interface CambioDuo {
	foto: Blob | null;
	sinFoto: boolean;
	nombre: string;
	datos: DuoElegida;
}

/** Sin nada cambiado: la carta de siempre */
export const esOriginal = (c: Pick<CartaDuo, 'foto' | 'nombre' | 'datos'>) => !c.foto && !c.nombre && !Object.keys(c.datos ?? {}).length;

/** RPC `cartas_duo(clave)`: las que se han cambiado. Si falla (o la base aún no lo tiene), ninguna. */
export async function obtenerCartasDuo(): Promise<CartaDuo[]> {
	if (!usaBD()) return leerCartas().cartas;
	const cartas = await rpcConClave<CartaDuo[]>('cartas_duo').catch(() => []);
	return cartas.map((c) => ({ ...c, foto: urlFoto(c.foto), datos: c.datos ?? {} }));
}

/** La de esos dos, si la han cambiado */
export const cartaDe = (cartas: CartaDuo[], uno: string, otro: string) =>
	cartas.find((c) => (c.a === uno && c.b === otro) || (c.a === otro && c.b === uno)) ?? null;

/** RPC `propuesta_carta_duo(clave)`: la pendiente del dúo de quien mira, o null (también si falla) */
export async function obtenerPropuesta(): Promise<Propuesta | null> {
	if (!usaBD()) return leerCartas().propuesta;
	const p = await rpcConClave<Propuesta | null>('propuesta_carta_duo').catch(() => null);
	return p && { ...p, foto: urlFoto(p.foto), datos: p.datos ?? {} };
}

/** RPC `proponer_carta_duo`. Errores: 'sesion', 'sin-duo', 'responde-antes', 'foto', 'foto-tipo', 'datos', 'demasiados'. */
export async function proponerCartaDuo({ foto, sinFoto, nombre, datos }: CambioDuo): Promise<Propuesta> {
	if (usaBD()) {
		const ruta = foto ? await subirImagen(foto) : null;
		const p = await rpcConClave<Propuesta>('proponer_carta_duo', { ruta, nombre, datos, sin_foto: sinFoto });
		return { ...p, foto: urlFoto(p.foto) };
	}
	// Sin base de datos: la foto va dentro del navegador (es pequeña: ya viene recortada) y nadie contesta
	const yo = invitadoActual()?.id ?? '';
	const otro = leerDemo().duos[yo];
	if (!otro) throw new Error('sin-duo');
	const d = leerCartas();
	if (d.propuesta && d.propuesta.de !== yo) throw new Error('responde-antes');
	const ahora = cartaDe(d.cartas, yo, otro);
	const dataUrl = foto
		? await new Promise<string>((ok) => {
				const lector = new FileReader();
				lector.onload = () => ok(String(lector.result));
				lector.readAsDataURL(foto);
			})
		: null;
	const propuesta: Propuesta = {
		de: yo,
		foto: sinFoto ? null : (dataUrl ?? ahora?.foto ?? null),
		nombre: nombre.trim().replace(/\s+/g, ' ').slice(0, LIMITES_DUO.nombre) || null,
		datos,
		creada: new Date().toISOString(),
	};
	guardarCartas({ ...d, propuesta });
	return propuesta;
}

/** RPC `retirar_carta_duo(clave)`: la que haya propuesto */
export async function retirarCartaDuo(): Promise<void> {
	if (usaBD()) return rpcConClave<void>('retirar_carta_duo');
	guardarCartas({ ...leerCartas(), propuesta: null });
}

/**
 * RPC `responder_carta_duo(clave, acepta)`: la del otro. Devuelve cómo queda la carta (null: la de siempre) y si
 * quien responde acaba de ganar la pegatina «Pareja de diseño». Errores: 'sesion', 'sin-propuesta'.
 */
export async function responderCartaDuo(acepta: boolean): Promise<{ carta: CartaDuo | null; pegatina: boolean }> {
	if (usaBD()) {
		const r = await rpcConClave<{ carta: CartaDuo | null; pegatina: boolean }>('responder_carta_duo', { acepta });
		return { ...r, carta: r.carta && { ...r.carta, foto: urlFoto(r.carta.foto), datos: r.carta.datos ?? {} } };
	}
	const d = leerCartas();
	const p = d.propuesta;
	if (!p) throw new Error('sin-propuesta');
	const yo = invitadoActual()?.id ?? '';
	const [a, b] = [yo, p.de].sort();
	const ahora = cartaDe(d.cartas, a, b);
	const resto = d.cartas.filter((c) => c !== ahora);
	if (!acepta) {
		guardarCartas({ ...d, propuesta: null });
		return { carta: ahora, pegatina: false };
	}
	const carta: CartaDuo = { a, b, foto: p.foto, nombre: p.nombre, datos: p.datos };
	const queda = esOriginal(carta) ? null : carta;
	guardarCartas({ cartas: queda ? [...resto, queda] : resto, propuesta: null });
	const pegatina = Boolean(queda) && (await import('./pegatinas')).darDemo('pareja-diseno');
	return { carta: queda, pegatina };
}

/** Mensaje para los errores al proponer o responder */
export function errorCartaDuo(e: unknown): string {
	const mensajes: Record<string, string> = {
		'sin-duo': 'Ya no hacéis dúo. Vuelve a cargar la página.',
		'responde-antes': 'Tu dúo te ha propuesto un cambio: respóndele antes de proponer otro.',
		'sin-propuesta': 'Ese cambio ya no está: lo han retirado o ya se ha contestado. Vuelve a cargar la página.',
		foto: 'No se ha podido subir la foto. Prueba con otra.',
		'foto-tipo': 'Esa imagen no se puede abrir. Prueba con otra.',
		demasiados: 'Has subido muchas fotos seguidas. Espera un rato.',
		datos: 'Algo no cabe en la carta. Revisa los textos y los números.',
	};
	return mensajes[e instanceof Error ? e.message : ''] ?? 'No se ha podido hacer. Comprueba la conexión y vuelve a probar.';
}

// Sin base de datos: las cartas cambiadas y la propuesta pendiente, en este navegador
const CLAVE_CARTAS_DEMO = 'trio-demo-cartas-duo-v2';
interface DemoCartas {
	cartas: CartaDuo[];
	propuesta: Propuesta | null;
}
function leerCartas(): DemoCartas {
	try {
		return { cartas: [], propuesta: null, ...JSON.parse(localStorage.getItem(CLAVE_CARTAS_DEMO) ?? '{}') };
	} catch {
		return { cartas: [], propuesta: null };
	}
}
const guardarCartas = (d: DemoCartas) => localStorage.setItem(CLAVE_CARTAS_DEMO, JSON.stringify(d));

// ── Peticiones (supabase/migrations/…_duos_peticiones.sql) ──
export interface Peticiones {
	/** A quién se lo ha pedido y aún no ha respondido */
	enviada: string | null;
	/** Quiénes se lo han pedido, por orden */
	recibidas: string[];
}

/** RPC `mis_peticiones_duo(clave)`. Null si falla o la base aún no las tiene: entonces no se ofrece pedirlo. */
export async function misPeticiones(): Promise<Peticiones | null> {
	if (!usaBD()) return leerDemo().peticiones;
	return rpcConClave<Peticiones>('mis_peticiones_duo').catch(() => null);
}

/** RPC `pedir_duo(clave, para)`. Devuelve true si ya quedan hechos, porque el otro se lo había pedido antes. */
export async function pedirDuo(para: string): Promise<boolean> {
	if (usaBD()) return rpcConClave<boolean>('pedir_duo', { para });
	const d = leerDemo();
	if (d.peticiones.recibidas.includes(para)) {
		await responderDuo(para, true);
		return true;
	}
	guardarDemo({ ...d, peticiones: { ...d.peticiones, enviada: para } });
	return false;
}

/** RPC `retirar_peticion_duo(clave)`: la que tenga pendiente */
export async function retirarPeticion(): Promise<void> {
	if (usaBD()) return rpcConClave<void>('retirar_peticion_duo');
	const d = leerDemo();
	guardarDemo({ ...d, peticiones: { ...d.peticiones, enviada: null } });
}

/** RPC `responder_duo(clave, de, acepta)` */
export async function responderDuo(de: string, acepta: boolean): Promise<void> {
	if (usaBD()) return rpcConClave<void>('responder_duo', { de, acepta });
	const d = leerDemo();
	const yo = invitadoActual()?.id;
	if (acepta && yo) guardarDemo({ duos: { ...d.duos, [yo]: de, [de]: yo }, peticiones: { enviada: null, recibidas: [] } });
	else guardarDemo({ ...d, peticiones: { ...d.peticiones, recibidas: d.peticiones.recibidas.filter((id) => id !== de) } });
}

/** Mensaje para los errores de las peticiones */
export function errorDuo(e: unknown): string {
	const mensajes: Record<string, string> = {
		'ya-tienes-duo': 'Ya haces dúo con alguien. Vuelve a cargar la página para verlo.',
		'duo-ocupado': 'Esa persona ya hace dúo con otra.',
		'no-existe': 'Esa persona no está en el álbum ahora mismo.',
		'no-se-puede': 'A esta persona no se lo puedes volver a pedir. Si quiere, te lo puede pedir ella.',
	};
	return mensajes[e instanceof Error ? e.message : ''] ?? 'No se ha podido hacer. Comprueba la conexión y vuelve a probar.';
}

// Sin base de datos: Marta y Álvaro ya hacen dúo, y Dani se lo ha pedido a quien mira. Se guarda en este navegador.
const CLAVE_DEMO = 'trio-demo-duos';
interface Demo {
	duos: Duos;
	peticiones: Peticiones;
}
function leerDemo(): Demo {
	const deSerie: Demo = { duos: { d4: 'd5', d5: 'd4' }, peticiones: { enviada: null, recibidas: ['d9'] } };
	try {
		return JSON.parse(localStorage.getItem(CLAVE_DEMO) ?? 'null') ?? deSerie;
	} catch {
		return deSerie;
	}
}
const guardarDemo = (d: Demo) => localStorage.setItem(CLAVE_DEMO, JSON.stringify(d));
