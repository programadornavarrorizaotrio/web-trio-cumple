// Apunta en la base lo que hace cada uno y que no queda guardado en otro sitio, para poder dar premios más adelante a
// quien ya lo haya hecho. Cuántas veces, la mejor marca y, solo si insulta a enriquIA o le habla en inglés, qué le ha dicho. Se ven en /admin → Contadores.
// La base, en supabase/migrations/…_contadores.sql (lo que no conozca, lo ignora).
import { rpcConClave, usaBD } from '../../lib/rpc';

export type Cosa =
	/** Tirar a Enrique al agua. Marca: caídas seguidas en la misma visita */
	| 'caida'
	/** Scratch en el tocadiscos. Marca: segundos sin parar */
	| 'scratch'
	/** Hacer bailar al trío */
	| 'baile'
	/** Brindar con Enrique en Año Nuevo. Marca: los que lleva en total en ese móvil (`veces` aquí no dice nada) */
	| 'brindis'
	/** Insultar a enriquIA (deteccion.ts) */
	| 'insulto'
	/** Hablarle en inglés */
	| 'ingles'
	/** Una partida. Marca: lo que mide cada juego, sin el tope de LP (torres, ranas, conga…) */
	| `marca-${string}`;

/** No espera ni avisa: sin conexión, sin registrar o sin base de datos no se apunta y ya está. */
export function contar(cosa: Cosa, marca?: number, texto?: string) {
	if (!usaBD()) return;
	void rpcConClave<void>('contar', { cosa, ...(marca !== undefined && { marca: Math.round(marca) }), ...(texto && { texto: texto.slice(0, 300) }) }).catch(() => {});
}
