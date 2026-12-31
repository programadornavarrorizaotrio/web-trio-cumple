// Rellena «Reverso» (Reversos.astro): al tocar uno se queda puesto.
import { guardarReverso, REVERSOS, reversoPuesto } from './reversos';

/** `puesto`: ha cambiado el reverso de la carta */
export function montarReversos(puesto: (r: (typeof REVERSOS)[number]) => void) {
	const raiz = document.querySelector<HTMLElement>('[data-reversos]');
	if (!raiz) return;
	const botones = [...raiz.querySelectorAll<HTMLButtonElement>('[data-rv]')];
	const pintar = (r: (typeof REVERSOS)[number]) => {
		for (const b of botones) b.setAttribute('aria-pressed', String(b.dataset.rv === r.id));
		raiz.querySelector('[data-rv-frase]')!.textContent = r.frase;
		puesto(r);
	};
	for (const b of botones)
		b.addEventListener('click', () => {
			const r = REVERSOS.find((x) => x.id === b.dataset.rv)!;
			guardarReverso(r.id);
			pintar(r);
		});
	pintar(reversoPuesto());
}
