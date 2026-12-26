import { obtenerAlbum } from '../cromos/datos';
import { rpcConClave, usaBD } from '../../lib/rpc';

// Propuestas de canciones para quien no usa Spotify (supabase/migrations/…_propuestas.sql): RPC
// `mis_canciones(clave)` y `proponer_cancion(clave, titulo, artista)`. El límite lo comprueba también el servidor
// (privado.max_canciones). Sin registro en la base de datos, se guardan en este navegador.
export const MAX_CANCIONES = 4;

export interface Cancion {
	titulo: string;
	artista: string;
	/** Un organizador ya la ha metido en la lista de Spotify */
	anadida?: boolean;
}

const CLAVE_DEMO = 'trio-demo-canciones';

function leerDemo(): Cancion[] {
	try {
		return JSON.parse(localStorage.getItem(CLAVE_DEMO) ?? '[]');
	} catch {
		return [];
	}
}

export async function misCanciones(): Promise<Cancion[]> {
	if (usaBD()) return rpcConClave<Cancion[]>('mis_canciones');
	return leerDemo();
}

/** Devuelve todas sus canciones. Errores: 'limite', 'datos', 'sesion'. */
export async function proponerCancion(cancion: Cancion): Promise<Cancion[]> {
	if (usaBD()) return rpcConClave<Cancion[]>('proponer_cancion', { titulo: cancion.titulo, artista: cancion.artista });
	const lista = leerDemo();
	if (lista.length >= MAX_CANCIONES) throw new Error('limite');
	const nueva = [...lista, cancion];
	localStorage.setItem(CLAVE_DEMO, JSON.stringify(nueva));
	return nueva;
}

// Enlace de «Invitar colaboradores» de la lista (supabase/migrations/…_spotify_invitacion.sql): RPC
// `spotify_invitacion(clave)`. Se cambia en /admin → Propuestas porque Spotify lo caduca a la semana.
// null: no hay ninguno guardado (vale el de src/data/fiesta.json). Sin base de datos, también null.
export async function obtenerInvitacion(): Promise<string | null> {
	if (!usaBD()) return null;
	return rpcConClave<string | null>('spotify_invitacion');
}

// Apodos (o el nombre, si no tienen) de los invitados que han confirmado que vienen, sin los tres
// cumpleañeros (salen con su foto). RPC `listar_confirmados(clave)`. Sin registro en la base de datos, los confirmados del álbum de ejemplo.
export async function obtenerConfirmados(): Promise<string[]> {
	if (usaBD()) return rpcConClave<string[]>('listar_confirmados');
	const { cromos } = await obtenerAlbum();
	return cromos.filter((c) => !c.especial).map((c) => c.apodo || c.nombre);
}
