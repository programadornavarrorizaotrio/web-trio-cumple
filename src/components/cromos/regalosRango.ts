// Lo que da cada rango de la liga para la carta: una versión (acabados.ts) o una pegatina (pegatinas.ts).
// La misma lista está en la base (columna `rango` de `acabados` y de `pegatinas`), que es quien las da.
import type { AcabadoId } from './acabados';
import type { PegatinaId } from './pegatinas';

export type Regalo = { carta: AcabadoId } | { pegatina: PegatinaId };

export const REGALOS_RANGO: Record<string, Regalo> = {
	Bronce: { pegatina: 'minion' },
	Plata: { pegatina: 'primera-sangre' },
	Oro: { carta: 'dorado' },
	Platino: { pegatina: 'pentakill' },
	Esmeralda: { pegatina: 'tryhard' },
	Diamante: { carta: 'holo' },
	Maestro: { pegatina: 'toca-cesped' },
	'Gran Maestro': { carta: 'arcoiris' },
	Challenger: { carta: 'challenger' },
};

/** La pegatina que da un rango, o null */
export function pegatinaDeRango(rango: string | undefined): PegatinaId | null {
	const r = rango ? REGALOS_RANGO[rango] : undefined;
	return r && 'pegatina' in r ? r.pegatina : null;
}
