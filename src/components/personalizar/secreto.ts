// La ropa de Enrique y los reversos de la carta: MIENTRAS NO SE ABRAN SOLO LOS VEN LOS ADMINS. Lo decide la base de datos
// (RPC `personalizar`, ajustes `personalizar_abierto` y, para los reversos, `reversos_abiertos`): a los demás les contesta {ve: false} y aquí sale null, igual que si
// falla. Sin su permiso no se baja nada: ni los nombres, ni los dibujos, ni el código que los pinta (todo va con `import()`
// y en /personalizar/ropa.json). Al abrirlo en la base, cada uno ve lo suyo y lo que le falta sin publicar la web otra vez.
import { hayBD, rpcConClave, usaBD } from '../../lib/rpc';
import type { Ropa } from '../../pages/personalizar/ropa.json';

/** Dónde se guarda en el móvil el traje puesto (lo leen también el script pegado a la rana en Recorrido.astro y enriquIA) */
export const CLAVE_TRAJE = 'trio-enrique-traje';
/** Avisa a la página de que ha cambiado lo guardado */
export const CAMBIA_TRAJE = 'trio-traje';

/** Cómo va el que mira con una skin o un reverso. Los admins las tienen todas. */
export interface Cosa {
	tipo: 'enrique' | 'reverso';
	id: string;
	tengo: boolean;
	/** Es suya y aún no se le ha enseñado (desbloqueo.ts). Sin la migración …_desbloqueos.sql, no viene */
	nuevo?: boolean;
	/** Ya se puede conseguir */
	toca: boolean;
	lleva: number;
	meta: number;
}
export interface Personalizar {
	ve: true;
	admin: boolean;
	/** La ropa de Enrique la ve todo el mundo, y no solo los admins */
	abierto: boolean;
	/** Y los reversos también. Se abren aparte: mientras, a los invitados les sigue saliendo «???» */
	reversos?: boolean;
	/** El traje de cada invitado (por id); los que llevan el de siempre no están */
	trajes: Record<string, string>;
	cosas: Cosa[];
}

let pedido: Promise<Personalizar | null> | undefined;
/** Null si quien mira no lo puede ver. Se pide una vez por página. */
export const personalizar = () => (pedido ??= pedir().catch(() => null));

async function pedir(): Promise<Personalizar | null> {
	// Sin base de datos (solo al programar): con ?personalizar=admin o ?personalizar=abierto. En la web de verdad no existe
	if (!hayBD) return (await import('./demo')).personalizarDemo();
	if (!usaBD()) return null;
	const p = await rpcConClave<Personalizar | { ve: false }>('personalizar');
	if (p.ve) return p;
	try {
		localStorage.removeItem(CLAVE_TRAJE);
		document.dispatchEvent(new Event(CAMBIA_TRAJE));
	} catch {
		// Sin almacenamiento: no hay nada que quitar
	}
	return null;
}

let bajada: Promise<Ropa> | undefined;
/** Los trajes con sus imágenes. Solo se llama si `personalizar()` ha dicho que sí. */
export const ropa = () =>
	(bajada ??= fetch('/personalizar/ropa.json').then((r) => {
		if (!r.ok) throw new Error(`http-${r.status}`);
		return r.json() as Promise<Ropa>;
	}));

export const veReversos = (p: Personalizar | null) => Boolean(p && (p.admin || p.reversos));

export const loTiene = (p: Personalizar, tipo: Cosa['tipo'], id: string) => p.admin || Boolean(p.cosas.find((c) => c.tipo === tipo && c.id === id)?.tengo);

/** Lo que se dice de algo que aún no tiene. Cómo se consigue sigue siendo un secreto. */
export function loQueFalta(p: Personalizar, tipo: Cosa['tipo'], id: string) {
	const c = p.cosas.find((x) => x.tipo === tipo && x.id === id);
	if (!c?.toca) return 'Todavía no se puede conseguir.';
	return c.meta > 1 ? `Bloqueado. Llevas ${c.lleva} de ${c.meta}.` : 'Bloqueado. Aún no has dado con ello.';
}
