// «Reverso» en Personalizar: al tocar uno se queda puesto y se ve en la carta de arriba. Los que no tiene, en silueta.
import { CLASICO, guardarReverso, imagenReverso, pintarReverso, REVERSOS, reversoPuesto, type Reverso } from './reversos';
import { loQueFalta, loTiene, type Personalizar } from './secreto';

/** `dorso`: el de la carta de arriba. `puesto`: ha cambiado */
export function montarReversos(caja: HTMLElement, dorso: HTMLElement, p: Personalizar, puesto: () => void) {
	caja.innerHTML = `<section class="cr-panel" aria-labelledby="reversos-titulo">
		<div class="cr-cab"><h2 id="reversos-titulo">El reverso</h2></div>
		<p data-rv-frase class="rv-frase" role="status"></p>
		<ul class="rv-lista" aria-label="Reversos"></ul>
	</section>`;
	const frase = caja.querySelector('[data-rv-frase]')!;
	const tiene = (r: Reverso) => r.id === CLASICO || loTiene(p, 'reverso', r.id);
	const botones = REVERSOS.map((r) => {
		const b = document.createElement('button');
		b.type = 'button';
		b.className = 'rv-uno cr-casilla';
		b.setAttribute('aria-pressed', 'false');
		const mini = document.createElement('span');
		mini.className = 'rv-mini';
		const src = imagenReverso(r);
		if (src) mini.append(Object.assign(new Image(), { src, alt: '' }));
		else mini.append(dorso.firstElementChild!.cloneNode(true));
		b.append(mini, r.nombre);
		if (!tiene(r)) {
			b.classList.add('pz-bloqueado');
			b.insertAdjacentHTML('beforeend', '<i class="pz-candado" role="img" aria-label="Bloqueado">🔒</i>');
		}
		b.addEventListener('click', () => {
			if (!tiene(r)) return void (frase.textContent = loQueFalta(p, 'reverso', r.id));
			guardarReverso(r.id);
			pintar(r);
			puesto();
		});
		const li = document.createElement('li');
		li.append(b);
		caja.querySelector('.rv-lista')!.append(li);
		return { r, b };
	});
	const pintar = (r: Reverso) => {
		for (const x of botones) x.b.setAttribute('aria-pressed', String(x.r === r));
		frase.textContent = r.frase;
		pintarReverso(dorso, r);
	};
	const suyo = reversoPuesto();
	pintar(tiene(suyo) ? suyo : REVERSOS[0]);
}
