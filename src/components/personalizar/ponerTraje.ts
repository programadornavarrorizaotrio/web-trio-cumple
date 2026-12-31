// Cambiar la ropa de Enrique: se guarda en la base de datos (es de donde sale la cara de la esquina de la carta) y en el
// móvil, con sus imágenes y su frase, para que Inicio y enriquIA lo pinten al momento. Solo lo carga quien puede verlo (secreto.ts).
import { rpcConClave, usaBD } from '../../lib/rpc';
import type { TrajeWeb } from '../../pages/personalizar/ropa.json';
import { CAMBIA_TRAJE, CLAVE_TRAJE } from './secreto';

/** El Enrique de toda la vida, sin traje */
export const SIEMPRE = 'siempre';

export function guardarTraje(t: TrajeWeb | undefined) {
	const lleva = t && t.id !== SIEMPRE ? t : null;
	try {
		if (lleva) localStorage.setItem(CLAVE_TRAJE, JSON.stringify({ id: lleva.id, src: lleva.src, srcset: lleva.srcset, alt: lleva.alt, frase: lleva.frase, cara: lleva.cara }));
		else localStorage.removeItem(CLAVE_TRAJE);
	} catch {
		// Sin almacenamiento: en Inicio saldrá el de siempre
	}
	document.dispatchEvent(new Event(CAMBIA_TRAJE));
}

/** RPC `poner_traje(clave, traje)` (null: el de siempre). Si falla, se queda como estaba. Errores: 'cerrado', 'bloqueado' */
export async function ponerTraje(t: TrajeWeb) {
	const traje = t.id === SIEMPRE ? null : t.id;
	if (usaBD()) await rpcConClave<void>('poner_traje', { traje });
	guardarTraje(t);
}
