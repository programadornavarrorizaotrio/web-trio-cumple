import type { Cromo } from '../cromos/tipos';
import { demoBuscar, demoRegistrar } from '../cromos/demo';
import { hayBD, rpc, rpcConClave, usaBD } from '../../lib/rpc';

// Contrato con la base de datos (tareas de B). Si cambia algo aquí, avisar a quien lleve `supabase/`.

/** Fila de la RPC `buscar_invitados(texto)`: nunca devuelve fotos ni datos del cromo */
export interface Coincidencia {
	id: string;
	nombre: string;
	registrado: boolean;
}

/** Parámetros de la RPC `registrar(invitado_id, ...)`. La asistencia ya no se pide al registrarse (se confirma
 *  después en la portada), pero `registrar` la sigue aceptando. */
export interface DatosRegistro {
	apodo: string;
	frase: string | null;
	asiste?: boolean;
	acompanantes?: number;
	alergias?: string | null;
}

/** Respuesta de `registrar`: la clave de sesión y el cromo ya activado */
export interface Registro {
	clave: string;
	cromo: Cromo;
}

// PIN común de la fiesta (va en el mensaje de WhatsApp). Con base de datos lo valida el servidor (su hash está
// en `ajustes`); este solo vale para los datos de ejemplo, sin Supabase configurado.
export const PIN_DEMO = '1234';

// RPC `comprobar_pin(pin)`
export async function comprobarPin(pin: string): Promise<boolean> {
	if (hayBD) return rpc<boolean>('comprobar_pin', { pin: pin.trim() });
	return pin.trim() === PIN_DEMO;
}

// RPC `buscar_invitados(pin, texto)`. Sin PIN válido o con menos de 2 letras no devuelve nada.
export async function buscarInvitados(pin: string, texto: string): Promise<Coincidencia[]> {
	if (texto.trim().length < 2) return [];
	if (hayBD) return rpc<Coincidencia[]>('buscar_invitados', { pin: pin.trim(), texto: texto.trim() });
	if (!(await comprobarPin(pin))) return [];
	return demoBuscar(texto);
}

// RPC `registrar(pin, invitado_id, ...)`: guarda el cromo y la asistencia y devuelve la clave de sesión.
// Errores: 'pin', 'no-existe', 'ya-registrado', 'datos'.
export async function registrar(pin: string, id: string, datos: DatosRegistro): Promise<Registro> {
	if (hayBD) {
		return rpc<Registro>('registrar', {
			pin: pin.trim(),
			invitado_id: id,
			apodo: datos.apodo,
			frase: datos.frase,
			// Solo si se ha preguntado: sin ella, `registrar` no toca la asistencia
			...(datos.asiste === undefined ? {} : { asiste: datos.asiste, acompanantes: datos.acompanantes ?? 0, alergias: datos.alergias ?? null }),
		});
	}
	if (!(await comprobarPin(pin))) throw new Error('pin');
	return demoRegistrar(id, { apodo: datos.apodo, frase: datos.frase, asiste: datos.asiste });
}

// ───────────── Entrar en otro dispositivo ─────────────

/** Lo que devuelve `entrar_con_codigo`: una sesión nueva para este dispositivo */
export interface Entrada {
	clave: string;
	id: string;
	nombre: string;
}

/**
 * RPC `crear_codigo_acceso(clave)`: desde un dispositivo donde ya está dentro, un código de un solo uso
 * (10 minutos) para entrar en otro. Errores: 'sesion', 'demasiados'.
 */
export const crearCodigoAcceso = () => rpcConClave<{ codigo: string; caducaEn: string }>('crear_codigo_acceso');

/** RPC `entrar_con_codigo(pin, codigo)`. Errores: 'pin', 'codigo' (no existe, ya usado o caducado). */
export async function entrarConCodigo(pin: string, codigo: string): Promise<Entrada> {
	if (!hayBD) throw new Error('codigo');
	return rpc<Entrada>('entrar_con_codigo', { pin: pin.trim(), codigo });
}

// ───────────── Contraseña ─────────────

/** Lo mismo que comprueba `privado.contrasena_valida`: de 4 caracteres a 72 bytes */
export const MIN_CONTRASENA = 4;
export const contrasenaValida = (c: string) => c.length >= MIN_CONTRASENA && new TextEncoder().encode(c).length <= 72;

/**
 * RPC `entrar_con_contrasena(pin, invitado_id, contrasena)`: abre sesión en este dispositivo sin cerrar las otras.
 * Errores: 'pin', 'no-existe', 'contrasena' (equivocada), 'demasiados' (5 fallos en 15 min), 'sin-contrasena'.
 */
export async function entrarConContrasena(pin: string, id: string, contrasena: string): Promise<Entrada> {
	if (!hayBD) throw new Error('sin-contrasena');
	// La equivocada llega como {error} y no como excepción: así el servidor puede apuntar el fallo
	const r = await rpc<Entrada | { error: string }>('entrar_con_contrasena', { pin: pin.trim(), invitado_id: id, contrasena });
	if ('error' in r) throw new Error(r.error);
	return r;
}

/** RPC `poner_contrasena(clave, contrasena)`: la elige o la cambia el invitado de la sesión. Errores: 'sesion', 'datos'. */
export async function ponerContrasena(contrasena: string): Promise<void> {
	if (!usaBD()) return;
	await rpcConClave<void>('poner_contrasena', { contrasena });
}

/** RPC `tengo_contrasena(clave)`. Sin base de datos dice que sí, para no pedir nada en los datos de ejemplo. */
export async function tengoContrasena(): Promise<boolean> {
	if (!usaBD()) return true;
	return rpcConClave<boolean>('tengo_contrasena');
}

// ───────────── Foto del cromo ─────────────

/**
 * Pide una reserva (`pedir_subida_foto`) y sube el archivo a Storage a esa ruta, que devuelve. Falta confirmarla
 * con la RPC que la use. Errores: 'sesion', 'demasiados', 'foto' (no se pudo subir).
 */
export async function subirImagen(blob: Blob): Promise<string> {
	const { ruta } = await rpcConClave<{ ruta: string }>('pedir_subida_foto');
	const { supabase } = await import('../../lib/supabase');
	const { error } = await supabase.storage.from('cromos').upload(ruta, blob, { contentType: blob.type, upsert: false });
	if (error) throw new Error('foto');
	return ruta;
}

/** RPC `puede_cambiar_foto(clave)`: las cartas ex siempre; el resto, si se lo han activado en /admin. */
export const puedeCambiarFoto = () => rpcConClave<boolean>('puede_cambiar_foto');

/** Sube la foto del cromo del invitado con sesión y la confirma (`guardar_foto`). Devuelve el cromo con la foto ya puesta.
 *  Error además de los de `subirImagen`: 'sin-permiso'. */
export async function subirFoto(blob: Blob): Promise<Cromo> {
	return rpcConClave<Cromo>('guardar_foto', { ruta: await subirImagen(blob) });
}
