// Llamadas a las RPC de Supabase. El navegador nunca toca tablas: solo estas funciones, que validan
// el PIN o la clave de sesión en el servidor (ver supabase/migrations/).
import { borrarSesion, leerSesion } from '../components/registro/sesion';

/** Hay base de datos configurada (PUBLIC_SUPABASE_URL y PUBLIC_SUPABASE_ANON_KEY). Sin ella, la web usa los datos de ejemplo. */
export const hayBD = Boolean(import.meta.env.PUBLIC_SUPABASE_URL && import.meta.env.PUBLIC_SUPABASE_ANON_KEY);

/**
 * La clave de sesión si el invitado se ha registrado de verdad en la base de datos. Null si no hay BD, si no
 * se ha registrado o si su sesión es de los datos de ejemplo (las claves `demo…`): entonces se sigue con lo simulado.
 */
export function claveBD(): string | null {
	if (!hayBD) return null;
	const clave = leerSesion()?.clave;
	return clave && !clave.startsWith('demo') ? clave : null;
}

/** Hay que usar la base de datos para lo personal (álbum, asistencia, liga) */
export const usaBD = () => claveBD() !== null;

/**
 * Llama a una RPC. Los errores de negocio llegan como el código que lanza la función (`'sin-puntos'`,
 * `'ya-registrado'`…) en `Error.message`, igual que en los datos simulados.
 */
export function rpc<T>(funcion: string, args: Record<string, unknown> = {}): Promise<T> {
	// Las de solo leer que piden a la vez varias partes de la página (menú, página, avisos…) van una sola vez
	if (!SOLO_LEEN.has(funcion)) return llamar<T>(funcion, args);
	const clave = `${funcion} ${JSON.stringify(args)}`;
	let pendiente = enCurso.get(clave);
	if (!pendiente) {
		pendiente = llamar(funcion, args).finally(() => enCurso.delete(clave));
		enCurso.set(clave, pendiente);
	}
	// Cada uno su copia: si una parte de la página la cambia, a la otra no le afecta
	return pendiente.then((data) => structuredClone(data) as T);
}

const SOLO_LEEN = new Set(['get_invitado', 'listar_cromos', 'estado_liga', 'campeones_minijuegos', 'duos', 'tengo_contrasena', 'estado_estanco']);
const enCurso = new Map<string, Promise<unknown>>();

/**
 * La llamada en sí, con fetch y sin la librería de Supabase (son ~200 KB que había que bajar antes de la primera
 * llamada de cada página). Lo mismo que hace `supabase.rpc`: la clave anon en `apikey` y de Bearer.
 */
async function llamar<T>(funcion: string, args: Record<string, unknown>): Promise<T> {
	const anon = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;
	const res = await fetch(`${import.meta.env.PUBLIC_SUPABASE_URL}/rest/v1/rpc/${funcion}`, {
		method: 'POST',
		headers: { apikey: anon, Authorization: `Bearer ${anon}`, 'Content-Type': 'application/json' },
		body: JSON.stringify(args),
	});
	const texto = await res.text();
	let data: unknown = null;
	try {
		data = texto ? JSON.parse(texto) : null;
	} catch {
		if (res.ok) throw new Error('respuesta-rara');
	}
	// PostgREST: { code, message, details, hint }; en `message`, lo que lanza la función ('sesion', 'sin-puntos'…)
	if (!res.ok) throw new Error((data as { message?: string } | null)?.message ?? `http-${res.status}`);
	return data as T;
}

/**
 * La base de datos ya no acepta la clave: la revocaron desde /admin («Nuevo móvil») o el invitado se volvió a
 * registrar en otro dispositivo. Se olvida y se va a /registro, como promete `privado.invitado_de_clave`;
 * si no, cada página se queda fallando con 'sesion' y el invitado no puede volver a entrar.
 */
function olvidarClave(clave: string) {
	// Varias RPC de la misma página fallan a la vez: solo actúa la primera
	if (leerSesion()?.clave !== clave) return;
	borrarSesion();
	if (!location.pathname.startsWith('/registro')) location.replace('/registro');
}

/** RPC de las que necesitan sesión: le añade la clave. Falla con 'sesion' si no la hay o si ya no vale. */
export async function rpcConClave<T>(funcion: string, args: Record<string, unknown> = {}): Promise<T> {
	const adelantada = Object.keys(args).length === 0 ? precargadas.get(funcion) : undefined;
	if (adelantada) {
		precargadas.delete(funcion);
		return adelantada as Promise<T>;
	}
	const clave = claveBD();
	if (!clave) throw new Error('sesion');
	try {
		return await rpc<T>(funcion, { clave, ...args });
	} catch (e) {
		if (e instanceof Error && e.message === 'sesion') olvidarClave(clave);
		throw e;
	}
}

const precargadas = new Map<string, Promise<unknown>>();
/**
 * Pide ya unas RPC (con la clave y sin más argumentos) que la página va a pedir más tarde, cuando tenga otros datos:
 * así van a la vez en vez de una detrás de otra. La primera llamada igual se queda con la respuesta; si en 15 s
 * nadie la pide, se olvida y la siguiente va al servidor.
 */
export function precargar(...funciones: string[]) {
	if (!usaBD()) return;
	for (const funcion of funciones) {
		const p = rpcConClave(funcion);
		p.catch(() => {});
		precargadas.set(funcion, p);
		setTimeout(() => precargadas.get(funcion) === p && precargadas.delete(funcion), 15_000);
	}
}
