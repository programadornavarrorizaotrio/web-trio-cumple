// Ver en grande el Enrique que lleva cada uno (el diálogo, en VerEnrique.astro). Sin `enrique` en el cromo (lleva el de
// siempre, o quien mira no lo puede ver) no hace nada.
import type { Cromo } from './tipos';

export function montarVerEnrique() {
	const dialogo = document.querySelector<HTMLDialogElement>('[data-ver-enrique]')!;
	const $ = <T extends HTMLElement>(s: string) => dialogo.querySelector<T>(s)!;
	dialogo.addEventListener('click', (ev) => {
		if (ev.target === dialogo) dialogo.close();
	});
	return ({ enrique: t, apodo }: Cromo, esMia: boolean) => {
		if (!t) return;
		$('[data-ve-de]').textContent = esMia ? 'Tu Enrique' : `El Enrique de ${apodo}`;
		$('[data-ve-nombre]').textContent = t.nombre;
		$('[data-ve-frase]').textContent = `«${t.frase}»`;
		const img = $<HTMLImageElement>('[data-ve-img]');
		img.src = t.grande;
		img.alt = t.alt;
		const cambiar = $('[data-ve-cambiar]');
		cambiar.textContent = 'Cambiarle la ropa';
		cambiar.hidden = !esMia;
		dialogo.showModal();
	};
}
