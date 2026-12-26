// Dúos: dos invitados que van juntos y se ve en sus cartas. Los ponen los organizadores en /admin y cualquiera de
// los dos lo puede quitar desde su carta. La base, en supabase/migrations/…_duos.sql.
import { rpcConClave, usaBD } from '../../lib/rpc';
import type { Cromo } from './tipos';

/** Id de cada invitado → id de su dúo, en los dos sentidos */
export type Duos = Record<string, string>;

/** RPC `duos(clave)`. Si falla (o la base aún no los tiene), nadie: el álbum sale igual. */
export async function obtenerDuos(): Promise<Duos> {
	if (!usaBD()) return duosDemo();
	return rpcConClave<Duos>('duos').catch(() => ({}));
}

/** RPC `quitar_duo(clave)`: el de quien llama */
export async function quitarDuo(): Promise<void> {
	if (usaBD()) return rpcConClave<void>('quitar_duo');
	localStorage.setItem(CLAVE_DEMO, '1');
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

// Sin base de datos: Marta y Álvaro, hasta que uno lo quite en este navegador
const CLAVE_DEMO = 'trio-demo-duo-quitado';
const duosDemo = (): Duos => (localStorage.getItem(CLAVE_DEMO) ? {} : { d4: 'd5', d5: 'd4' });
