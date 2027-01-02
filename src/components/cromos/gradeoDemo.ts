// La carta gradeada sin base de datos, para programar: ?funda=admin (como un admin, antes de abrirla) o ?funda=abierto
// (como un invitado, ya abierta). Sin eso, cerrada. Se recuerda en la pestaña; la nota, en el navegador.
import type { MiGradeo } from './gradeo';
import type { Nota } from './funda';

const CLAVE = 'trio-demo-gradeo';
type Guardado = { nota: number; puesta: boolean } | null;
const leer = (): Guardado => JSON.parse(localStorage.getItem(CLAVE) ?? 'null');
const guardar = (d: Guardado) => localStorage.setItem(CLAVE, JSON.stringify(d));

function como() {
	const pide = new URLSearchParams(location.search).get('funda');
	if (pide) sessionStorage.setItem('trio-probar-funda', pide);
	const c = sessionStorage.getItem('trio-probar-funda');
	return c === 'admin' || c === 'abierto' ? c : null;
}

export async function estado(): Promise<MiGradeo | null> {
	const c = como();
	if (!c) return null;
	const [{ misAcabados }, { misPegatinas }, { ESCALA, notaDe }] = await Promise.all([import('./acabados'), import('./pegatinas'), import('./funda')]);
	const [{ casillas }, pegatinas] = await Promise.all([misAcabados(), misPegatinas()]);
	const piezas = casillas.filter((x) => !x.oculto && x.conseguido).length + pegatinas.filter((x) => !x.oculta).length;
	const d = leer();
	const admin = c === 'admin';
	return {
		ve: true,
		admin,
		abierto: !admin,
		nota: d && (admin ? 'juez' : d.nota),
		puesta: d?.puesta ?? false,
		piezas,
		faltan: !admin && d && d.nota < 10 ? Math.max(0, ESCALA[d.nota + 1] - piezas) : null,
		puede: !d || (!admin && notaDe(piezas) > d.nota),
		viajes: (await import('./viajeDemo')).estadoViajes(admin),
	};
}

export async function mandar(): Promise<MiGradeo> {
	const antes = await estado();
	if (!antes?.puede) throw new Error(antes ? 'sin-cambios' : 'cerrado');
	const { notaDe } = await import('./funda');
	guardar({ nota: notaDe(antes.piezas), puesta: true });
	return (await estado())!;
}

export function poner(puesta: boolean) {
	const d = leer();
	if (d) guardar({ ...d, puesta });
}

export function notas(quien: string): Record<string, Nota> {
	const c = como();
	if (!c) return {};
	const mia = leer();
	return {
		pencho: 'juez',
		// Antes de abrirla, solo la pueden haber mandado los admins
		...(c === 'abierto' && { d5: 2, d6: 5, d7: 8, d9: 10 }),
		...(mia?.puesta && { [quien === 'demo' ? 'd4' : quien]: c === 'admin' ? 'juez' : mia.nota }),
	};
}
