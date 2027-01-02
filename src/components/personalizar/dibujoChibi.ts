// Los chibis del premio los dibujan los organizadores y entran por el repo, para revisarlos en la preview de la PR:
// el PNG sin fondo en public/chibis/<plaza>.png y el número de la plaza en src/data/chibis.json.
import hechos from '../../data/chibis.json';
import { hayBD } from '../../lib/rpc';

// Sin base de datos, solo para programar: los del trío hacen de ganadores
const DEMO: Record<number, string> = { 1: 'pencho', 2: 'juan', 3: 'fran' };

/** La imagen del chibi de esa plaza, o null si aún no está dibujado */
export function dibujoChibi(plaza: number | null | undefined): string | null {
	if (!plaza) return null;
	if (!hayBD) return DEMO[plaza] ? `/modelos/${DEMO[plaza]}-poster.png` : null;
	return (hechos as number[]).includes(plaza) ? `/chibis/${plaza}.png` : null;
}
