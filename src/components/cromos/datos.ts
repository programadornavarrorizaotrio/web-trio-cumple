import trio from '../../data/trio.json';
import type { Album, Cromo } from './tipos';
import type { CartaElegida } from './tiposCarta';
import { campeonesMinijuegos } from './pegatinas';
import { conDuos, obtenerDuos } from './duos';
import { notasDelAlbum } from './gradeo';
import { demoAlbum, demoGuardarCarta, fotosDemo } from './demo';
import { hayBD, rpcConClave, usaBD } from '../../lib/rpc';
import { invitadoActual } from '../registro/sesion';
import { premioChibi } from '../personalizar/premioChibi';
import { personalizar, ropa } from '../personalizar/secreto';

/** URL pública de una foto del bucket `cromos` (la base de datos guarda solo la ruta). Las URL completas se dejan igual. */
export function urlFoto(ruta: string | null): string | null {
	if (!ruta) return null;
	if (/^(https?:|blob:|data:|\/)/.test(ruta)) return ruta;
	return `${import.meta.env.PUBLIC_SUPABASE_URL}/storage/v1/object/public/cromos/${encodeURIComponent(ruta)}`;
}

/** La foto del cromo lista para pintar: la subida por el invitado o, si no hay, la del trío (sus números, en trio.json) de src/assets */
export function conFoto(c: Cromo): Cromo {
	const foto = urlFoto(c.foto);
	if (foto || !c.especial) return { ...c, foto };
	const slug = trio.find((p) => p.numero === c.numero)?.slug;
	return { ...c, foto: (slug && fotosDemo()[slug]) || null };
}

/** La ropa que cada uno le ha puesto a Enrique. De momento solo la ven los admins (personalizar/secreto.ts): a los demás, nada. */
async function ropaDeEnrique(): Promise<(c: Cromo) => Cromo> {
	const p = await personalizar();
	const trajes = p && (await ropa().catch(() => null))?.trajes;
	return trajes ? (c) => ({ ...c, enrique: trajes.find((t) => t.id === p.trajes[c.id] && t.cara) ?? null }) : (c) => c;
}

// RPC `listar_cromos(clave)`, más las medallas de los campeones de los minijuegos, los dúos y las notas de las fundas. Sin registro en la base de datos, el álbum de ejemplo.
export async function obtenerAlbum(): Promise<Album> {
	if (!usaBD()) {
		const [album, duos, vestir, notas] = await Promise.all([demoAlbum(), obtenerDuos(), ropaDeEnrique(), notasDelAlbum()]);
		// De ejemplo: la carta propia con el chibi, si se está probando un premio ya dibujado
		const premio = hayBD ? null : await premioChibi();
		const chibi = (id: string) => (premio?.en_carta && id === invitadoActual()?.id ? premio.plaza : null);
		return { ...album, cromos: conDuos(album.cromos.map((c) => vestir({ ...c, nota: notas[c.id], chibi: chibi(c.id) })), duos) };
	}
	const [album, campeones, duos, vestir, notas] = await Promise.all([rpcConClave<Album>('listar_cromos'), campeonesMinijuegos(), obtenerDuos(), ropaDeEnrique(), notasDelAlbum()]);
	return { ...album, cromos: conDuos(album.cromos.map((c) => vestir({ ...conFoto(c), campeon: campeones[c.id], nota: notas[c.id] })), duos) };
}

/** RPC `guardar_carta(clave, carta)`: lo que ha cambiado de su carta (null: todo al azar). Devuelve su cromo. Error: 'carta'. */
export async function guardarCarta(carta: CartaElegida | null): Promise<CartaElegida | null> {
	if (!usaBD()) return demoGuardarCarta(carta);
	const cromo = await rpcConClave<Cromo>('guardar_carta', { carta });
	return cromo.carta ?? null;
}
