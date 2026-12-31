// Contrato con la base de datos: supabase/migrations/…_estanco_reservas.sql y …_estanco_humo.sql. Los slugs tienen
// que estar en `estanco_productos` (los de las tres tiendas del mall: ../mall/catalogo.ts, y …_mall.sql) y la cantidad va de 0 a MAX_POR_PRODUCTO.
// Sin base de datos (o sin sesión), todo se guarda en el navegador con contadores de ejemplo.
import { rpcConClave, usaBD } from '../../lib/rpc';
import { darDemo, quitarDemo } from '../cromos/acabados';
import { PORSLUG, PRODUCTOS } from '../mall/catalogo';

export const MAX_POR_PRODUCTO = 2;
/** Lo que tiene que sumar la reserva para la pegatina «Cuenta exacta» (privado.cuenta_exacta en la base) */
export const CUENTA_EXACTA = 67;

/** slug → unidades */
export type Cantidades = Record<string, number>;

export interface EstadoEstanco {
	/** Lo que ha reservado el invitado actual */
	mias: Cantidades;
	/** Unidades reservadas entre todos los invitados (incluidas las mías) */
	totales: Cantidades;
	/** Solo al confirmar: acaba de ganar la carta Ahumada (la primera vez que reserva algo del estanco) */
	ahumado?: boolean;
	/** Solo al confirmar: acaba de ganar la pegatina «Cuenta exacta» (una reserva de 67,00 € justos) */
	cuenta_exacta?: boolean;
}

// Reservas de "los demás" para que el mockup tenga contadores
const TOTALES_DEMO: Cantidades = {
	'marlboro-gold': 9,
	'fortuna-go-50': 7,
	'camel-blue': 5,
	'ducados-rubio-liar': 4,
	'nobel-super-slims': 3,
	'lucky-strike': 2,
	'toscanello-giallo': 2,
	'corset-lilas': 1,
	'vuse-go-arandano': 3,
	'una-habitacion-propia': 4,
	'hombres-explican-cosas': 3,
	'control-nature-12': 6,
};
const CLAVE_DEMO = 'trio-demo-estanco-v3';

function misDemo(): Cantidades {
	try {
		return JSON.parse(localStorage.getItem(CLAVE_DEMO) ?? '{}');
	} catch {
		return {};
	}
}

function estadoDemo(mias: Cantidades): EstadoEstanco {
	const totales = { ...TOTALES_DEMO };
	for (const [slug, n] of Object.entries(mias)) totales[slug] = (totales[slug] ?? 0) + n;
	return { mias, totales };
}

/** RPC `estado_estanco(clave)`: mi reserva y los totales de todos */
export async function estadoEstanco(): Promise<EstadoEstanco> {
	if (usaBD()) return rpcConClave<EstadoEstanco>('estado_estanco');
	return estadoDemo(misDemo());
}

/** RPC `confirmar_reserva(clave, cantidades)`: sustituye TODA la reserva del invitado por el carrito que manda
 *  (vacío = anularla). Reservar algo del estanco da la carta Ahumada; quitarlo todo, la quita.
 *  Errores: 'sesion', 'cerrado', 'datos', 'cantidad' y 'producto' (no existe o ya no se vende). */
export async function confirmarReserva(carrito: Cantidades): Promise<EstadoEstanco> {
	const mias: Cantidades = {};
	for (const [slug, n] of Object.entries(carrito)) {
		if (!Number.isInteger(n) || n < 0 || n > MAX_POR_PRODUCTO) throw new Error('cantidad');
		if (n) mias[slug] = n;
	}
	if (usaBD()) return rpcConClave<EstadoEstanco>('confirmar_reserva', { cantidades: mias });
	localStorage.setItem(CLAVE_DEMO, JSON.stringify(mias));
	const hay = Object.keys(mias).some((slug) => PORSLUG.get(slug)?.tienda === 'estanco');
	if (!hay) quitarDemo('ahumado');
	// La pegatina «Cuenta exacta»: en céntimos, para que 0,1 + 0,2 no estropee la cuenta
	const precio = new Map(PRODUCTOS.map((p) => [p.slug, Math.round(p.precio * 100)]));
	const exacta = Object.entries(mias).reduce((s, [slug, n]) => s + (precio.get(slug) ?? 0) * n, 0) === CUENTA_EXACTA * 100;
	// Solo entonces se cargan las pegatinas (llevan sus dibujos)
	const cuentaExacta = exacta && (await import('../cromos/pegatinas')).darDemo('cuenta-exacta', true);
	return { ...estadoDemo(mias), ahumado: hay && darDemo('ahumado'), cuenta_exacta: cuentaExacta };
}

export const euros = (n: number) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n);
