// Personalizar sin base de datos, para programar: ?personalizar=admin (como un admin, con todo) o ?personalizar=abierto
// (como un invitado cuando se abra: tiene unas cosas y otras no). Sin eso, cerrado. Se recuerda en la pestaña.
import { invitadoActual } from '../registro/sesion';
import { CLAVE_TRAJE, ropa, type Cosa, type Personalizar } from './secreto';

export async function personalizarDemo(): Promise<Personalizar | null> {
	const CLAVE = 'trio-probar-personalizar';
	const pide = new URLSearchParams(location.search).get('personalizar');
	if (pide) sessionStorage.setItem(CLAVE, pide);
	const como = sessionStorage.getItem(CLAVE);
	if (como !== 'admin' && como !== 'abierto') return null;
	const yo = invitadoActual()?.id;
	const puesto = JSON.parse(localStorage.getItem(CLAVE_TRAJE) ?? 'null')?.id as string | undefined;
	const admin = como === 'admin';
	const cosas: Cosa[] = [];
	if (!admin) {
		const { REVERSOS } = await import('./reversos');
		const ids = { enrique: (await ropa()).trajes, reverso: REVERSOS };
		for (const tipo of ['enrique', 'reverso'] as const) ids[tipo].forEach(({ id }, i) => cosas.push({ tipo, id, tengo: i % 3 === 0, toca: i % 7 !== 1, lleva: i % 5, meta: i % 3 === 1 ? 1 : 9 }));
	}
	return { ve: true, admin, abierto: !admin, trajes: { ...(yo && puesto ? { [yo]: puesto } : {}), pencho: 'crupier', juan: 'dj' }, cosas };
}
