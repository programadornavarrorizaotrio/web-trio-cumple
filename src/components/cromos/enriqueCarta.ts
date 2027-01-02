// En la esquina de abajo a la derecha de la carta, la cara de Enrique con la ropa que le ha puesto su dueño (se elige en
// Personalizar). Con el de siempre no sale nada, y tampoco si quien mira no lo puede ver (personalizar/secreto.ts): entonces
// el cromo llega sin `enrique`. El sitio, en enriqueCarta.css.
import type { Cromo } from './tipos';

export function pintarEnrique(carta: HTMLElement, { enrique }: Pick<Cromo, 'enrique'>) {
	carta.querySelector(':scope > .enrique-carta')?.remove();
	carta.classList.toggle('con-enrique', Boolean(enrique?.cara));
	if (!enrique?.cara) return;
	const cara = document.createElement('span');
	cara.className = 'enrique-carta';
	cara.style.backgroundImage = `url("${enrique.cara}")`;
	cara.setAttribute('aria-hidden', 'true');
	carta.append(cara);
}
