// Funda gradeada («PSA»: Perjudicados Sin Arreglo): la misma para todos, y mejora con la nota (0–10). La nota sale de
// cuántas piezas tiene cada uno entre versiones de carta (acabados.ts) y pegatinas (pegatinas.ts).
// Quién tiene qué nota, en gradeo.ts. Se carga con `import()`, solo para quien lo puede ver.
import estilos from './funda.css?inline';

ponerEstilos(estilos);

/** Los estilos van dentro del código (`?inline`): con un import normal, Astro los enlazaría en la página para todos */
export function ponerEstilos(css: string) {
	const estilo = document.createElement('style');
	estilo.textContent = css;
	document.head.append(estilo);
}

/** 0–10, o 'juez': los organizadores tienen todas las piezas de regalo, así que van fuera de concurso */
export type Nota = number | 'juez';

/** Piezas que hacen falta para cada nota, de la 0 a la 10. La que vale es la de la base (privado.escala_gradeo); esta es para
 *  los datos de ejemplo. Calibrada con el reparto real del 31-12-2026 (quien más tenía, 25 de 50). El 10 es el 80 % de todas las que haya: en la base sube solo al añadir coleccionables. */
export const ESCALA = [0, 1, 3, 6, 10, 15, 20, 25, 30, 36, 40];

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

function crear() {
	const funda = document.createElement('div');
	funda.className = 'gradeada';
	funda.dataset.funda = '';
	funda.innerHTML = `
		<div class="gr-caja">
			<div class="gr-etiqueta">
				<p class="gr-datos">
					<span>Trío Feliz 2027</span>
					<b data-f-apodo></b>
					<span>P.S.A. · Perjudicados Sin Arreglo</span>
					<span class="gr-certificado"><i class="gr-barras" aria-hidden="true"></i><span data-f-certificado></span></span>
				</p>
				<p class="gr-nota"><span data-f-grado></span><b data-f-nota></b></p>
			</div>
			<div class="gr-hueco"></div>
			<i class="gr-plastico" aria-hidden="true"></i>
		</div>`;
	return funda;
}

/**
 * Mete `carta` en su funda, con su nota. Sin nota, la funda se queda como si no estuviera (funda.css).
 * `numero`: el del cromo, que hace de certificado.
 */
export function pintarFunda(carta: HTMLElement, nota: Nota | null | undefined, { apodo, numero }: { apodo: string; numero: number }) {
	let funda = carta.closest<HTMLElement>('[data-funda]');
	if (nota === null || nota === undefined) {
		if (funda) delete funda.dataset.nivel;
		return;
	}
	if (!funda) {
		funda = crear();
		carta.before(funda);
		funda.querySelector('.gr-hueco')!.append(carta);
	}
	const { nivel, grado } = aspecto(nota);
	const pon = (dato: string, texto: string) => (funda.querySelector(`[data-f-${dato}]`)!.textContent = texto);
	funda.dataset.nivel = nivel;
	pon('apodo', apodo);
	pon('grado', grado);
	pon('nota', cifra(nota));
	pon('certificado', `2027${String(numero).padStart(4, '0')}`);
}

/** Una copia de `carta` dentro de una copia de su funda (para verla en grande y para descargarla). Null si no la lleva. */
export function enFunda(carta: HTMLElement): HTMLElement | null {
	const funda = carta.closest<HTMLElement>('[data-funda][data-nivel]');
	if (!funda) return null;
	const copia = carta.cloneNode(true) as HTMLElement;
	copia.classList.remove('entra');
	const fuera = funda.cloneNode(true) as HTMLElement;
	fuera.querySelector('.gr-hueco')!.replaceChildren(copia);
	return fuera;
}

/** El enlace «¿Y la tuya?» del álbum, escondido, delante de `antesDe` */
export function yLaTuya(antesDe: HTMLElement) {
	const a = document.createElement('a');
	a.href = '/personalizar#gradear';
	a.className = 'y-la-tuya';
	a.dataset.yLaTuya = '';
	a.hidden = true;
	a.textContent = '¿Y la tuya? Mándala a gradear →';
	antesDe.before(a);
	return a;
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
