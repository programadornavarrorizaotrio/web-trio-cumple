// Funda gradeada («PSA»: Perjudicados Sin Arreglo): la misma para todos, y mejora con la nota (0–10). La nota sale de
// cuántas piezas tiene cada uno entre versiones de carta (acabados.ts) y pegatinas (pegatinas.ts).
// Quién tiene qué nota, en gradeo.ts.

/** 0–10, o 'juez': los organizadores tienen todas las piezas de regalo, así que van fuera de concurso */
export type Nota = number | 'juez';

/** Piezas que hacen falta para cada nota, de la 0 a la 10. La que vale es la de la base (privado.escala_gradeo); esta es para
 *  los datos de ejemplo. Calibrada con el reparto real del 31-12-2026 (quien más tenía, 25 de 50). El 10 es el 90 % de todas las que haya: en la base sube solo al añadir coleccionables. */
export const ESCALA = [0, 1, 3, 6, 10, 15, 20, 25, 30, 36, 45];

/** Cómo es la funda. Los estilos, en funda.css */
type Nivel = 'bolsa' | 'rayada' | 'limpia' | 'plata' | 'oro' | 'gema' | 'juez';

interface Aspecto {
	nivel: Nivel;
	grado: string;
	/** Lo que dice Enrique al ponerla */
	veredicto: string;
}
export const NOTAS: Aspecto[] = [
	{ nivel: 'bolsa', grado: 'De bolsillo', veredicto: 'Esto ha pasado por la lavadora. Dos veces.' },
	{ nivel: 'rayada', grado: 'Perjudicada', veredicto: 'Le pongo un 1 porque el 0 me da pena.' },
	{ nivel: 'rayada', grado: 'Pisoteada', veredicto: 'Huele a cubata. No pregunto.' },
	{ nivel: 'rayada', grado: 'Tocada', veredicto: 'Las he visto peores. Pocas.' },
	{ nivel: 'limpia', grado: 'Pasable', veredicto: 'Si entrecierras los ojos, tiene un pase.' },
	{ nivel: 'limpia', grado: 'Resultona', veredicto: 'Un 5 raspado. Como tú en el instituto.' },
	{ nivel: 'limpia', grado: 'Se deja ver', veredicto: 'Oye, pues no está mal. No te vengas arriba.' },
	{ nivel: 'plata', grado: 'Casi nueva', veredicto: 'Me he puesto las gafas para mirarla otra vez.' },
	{ nivel: 'plata', grado: 'Fetén', veredicto: 'Con esto ya se puede presumir en el grupo.' },
	{ nivel: 'oro', grado: 'Mint', veredicto: 'Le falta un pelo. No te voy a decir cuál.' },
	{ nivel: 'gema', grado: 'Gem Mint', veredicto: 'Perfecta. Me jubilo. Apagad la luz al salir.' },
];

const JUEZ: Aspecto = { nivel: 'juez', grado: 'Fuera de concurso', veredicto: 'A ti no te puedo poner nota: me pagas tú. Juez y parte.' };
export const aspecto = (nota: Nota) => (nota === 'juez' ? JUEZ : NOTAS[nota]);
export const cifra = (nota: Nota) => (nota === 'juez' ? '★' : String(nota));

export function notaDe(piezas: number) {
	return ESCALA.findLastIndex((minimo) => piezas >= minimo);
}

/**
 * Pone la funda (Funda.astro) con su nota; con null, la quita y la carta se queda como si no hubiera nada alrededor.
 * `numero`: el del cromo, que hace de certificado. Sin funda en la página (apagada en secreto.ts), no hace nada.
 */
export function pintarFunda(funda: HTMLElement | null, nota: Nota | null | undefined, { apodo, numero }: { apodo: string; numero: number }) {
	if (!funda) return;
	if (nota === null || nota === undefined) {
		delete funda.dataset.nivel;
		return;
	}
	const { nivel, grado } = aspecto(nota);
	const pon = (dato: string, texto: string) => (funda.querySelector(`[data-f-${dato}]`)!.textContent = texto);
	funda.dataset.nivel = nivel;
	pon('apodo', apodo);
	pon('grado', grado);
	pon('nota', cifra(nota));
	pon('certificado', `2027${String(numero).padStart(4, '0')}`);
}

/** Una copia de `carta`, dentro de una copia de la funda si la lleva puesta (para verla en grande y para descargarla) */
export function copiarConFunda(funda: HTMLElement | null, carta: HTMLElement): HTMLElement {
	const copia = carta.cloneNode(true) as HTMLElement;
	if (!funda?.dataset.nivel) return copia;
	const fuera = funda.cloneNode(true) as HTMLElement;
	fuera.querySelector('.gr-hueco')!.replaceChildren(copia);
	return fuera;
}

/** La chapita con la nota, para la carta pequeña del álbum */
export function chapa(nota: Nota) {
	const s = document.createElement('span');
	s.className = 'gr-chapa';
	s.dataset.nivel = aspecto(nota).nivel;
	s.textContent = cifra(nota);
	s.setAttribute('aria-hidden', 'true');
	return s;
}
