// Dúos: dos invitados que van juntos y se ve en sus cartas. Los ponen los organizadores en /admin o se
// lo piden entre ellos (pedirDuo.ts), y cualquiera de los dos lo puede quitar desde su carta.
// La base, en supabase/migrations/…_duos.sql y …_duos_peticiones.sql.
import { rpcConClave, usaBD } from '../../lib/rpc';
import { invitadoActual } from '../registro/sesion';
import { subirImagen } from '../registro/datos';
import { urlFoto } from './datos';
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

// ── Carta dúo personalizada (supabase/migrations/…_entradas_racha_y_premios.sql) ──
// Cualquiera de los dos le pone una foto de los dos y, si quiere, un nombre. Sin cambiar, la de siempre.
export interface CartaDuo {
	a: string;
	b: string;
	/** URL de la foto de los dos, o null: las dos fotos de siempre */
	foto: string | null;
	/** Nombre del dúo, o null: «Marta y Luis» */
	nombre: string | null;
}
const CLAVE_CARTAS_DEMO = 'trio-demo-cartas-duo';
function cartasDemo(): CartaDuo[] {
	try {
		return JSON.parse(localStorage.getItem(CLAVE_CARTAS_DEMO) ?? '[]');
	} catch {
		return [];
	}
}

/** RPC `cartas_duo(clave)`: las que se han cambiado. Si falla (o la base aún no lo tiene), ninguna. */
export async function obtenerCartasDuo(): Promise<CartaDuo[]> {
	if (!usaBD()) return cartasDemo();
	const cartas = await rpcConClave<CartaDuo[]>('cartas_duo').catch(() => []);
	return cartas.map((c) => ({ ...c, foto: urlFoto(c.foto) }));
}

/** La de esos dos, si la han cambiado */
export const cartaDe = (cartas: CartaDuo[], uno: string, otro: string) =>
	cartas.find((c) => (c.a === uno && c.b === otro) || (c.a === otro && c.b === uno)) ?? null;

/**
 * RPC `guardar_carta_duo`: cambia la del dúo de quien llama. `foto`: una nueva ya recortada (null: se queda la que
 * hubiera); `sinFoto`: vuelven las dos. Devuelve cómo queda (null: la de siempre).
 * Errores: 'sesion', 'sin-duo', 'foto', 'datos', 'demasiados'.
 */
export async function guardarCartaDuo({ foto, nombre, sinFoto = false }: { foto: Blob | null; nombre: string; sinFoto?: boolean }): Promise<CartaDuo | null> {
	if (usaBD()) {
		const ruta = foto ? await subirImagen(foto) : null;
		const c = await rpcConClave<CartaDuo | null>('guardar_carta_duo', { ruta, nombre, sin_foto: sinFoto });
		return c && { ...c, foto: urlFoto(c.foto) };
	}
	// Sin base de datos, la foto va dentro del navegador (es pequeña: ya viene recortada)
	const yo = invitadoActual()?.id ?? '';
	const otro = leerDemo().duos[yo];
	if (!otro) throw new Error('sin-duo');
	const [a, b] = [yo, otro].sort();
	const antes = cartaDe(cartasDemo(), a, b);
	const dataUrl = foto ? await new Promise<string>((ok) => {
		const lector = new FileReader();
		lector.onload = () => ok(String(lector.result));
		lector.readAsDataURL(foto);
	}) : null;
	const limpio = nombre.trim().replace(/\s+/g, ' ').slice(0, 40) || null;
	const carta: CartaDuo = { a, b, foto: sinFoto ? null : (dataUrl ?? antes?.foto ?? null), nombre: limpio };
	const resto = cartasDemo().filter((c) => c !== antes && !(c.a === a && c.b === b));
	const queda = carta.foto || carta.nombre ? carta : null;
	localStorage.setItem(CLAVE_CARTAS_DEMO, JSON.stringify(queda ? [...resto, queda] : resto));
	return queda;
}

/** Mensaje para los errores al guardar la carta */
export function errorCartaDuo(e: unknown): string {
	const mensajes: Record<string, string> = {
		'sin-duo': 'Ya no hacéis dúo. Vuelve a cargar la página.',
		foto: 'No se ha podido subir la foto. Prueba con otra.',
		'foto-tipo': 'Esa imagen no se puede abrir. Prueba con otra.',
		demasiados: 'Has subido muchas fotos seguidas. Espera un rato.',
		datos: 'El nombre es demasiado largo (40 letras como mucho).',
	};
	return mensajes[e instanceof Error ? e.message : ''] ?? 'No se ha podido guardar. Comprueba la conexión y vuelve a probar.';
}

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
