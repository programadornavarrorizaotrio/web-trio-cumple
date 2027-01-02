// «Enrique» en Personalizar: el armario. Se elige qué lleva puesto el Enrique que saluda en Inicio (Recorrido.astro) y el de la
// esquina de su carta (cromos/enriqueCarta.ts). Los que no tiene, en silueta. Los trajes vienen de /personalizar/ropa.json.
import { vaDisfrazado } from '../cromos/disfraz';
import { invitadoActual } from '../registro/sesion';
import type { TrajeWeb } from '../../pages/personalizar/ropa.json';
import { guardarTraje, ponerTraje, SIEMPRE } from './ponerTraje';
import { loQueFalta, loTiene, ropa, type Personalizar } from './secreto';

/** `gema`: el rombo de la página, que se copia. `puesto`: le ha cambiado la ropa (null: el de siempre) */
export async function montarArmario(caja: HTMLElement, gema: Element, p: Personalizar, puesto: (t: TrajeWeb | null) => void) {
	const { trajes } = await ropa();
	caja.innerHTML = `<section class="ar" aria-labelledby="ar-titulo">
		<div class="ar-probador">
			<div class="ar-escena cr-escena">
				<div class="ar-espejo">
					<i class="cr-foco" aria-hidden="true"></i>
					<i class="cr-disco ar-disco" aria-hidden="true"></i>
					<span class="ar-gema"></span>
					<img data-ar-grande alt="" class="ar-grande" />
					<i data-ar-humo class="ar-humo" aria-hidden="true"></i>
				</div>
				<div aria-live="polite">
					<p data-ar-nombre class="ar-nombre"></p>
					<p data-ar-frase class="ar-frase"></p>
				</div>
			</div>
			<div class="ar-acciones">
				<button type="button" data-ar-poner class="ar-poner cr-boton">Ponérselo</button>
				<a href="/" class="cr-boton azul">Verlo en Inicio</a>
			</div>
		</div>
		<div class="cr-panel">
			<div class="cr-cab"><h2 id="ar-titulo">El armario de Enrique</h2></div>
			<p class="ar-intro">Así te saluda en Inicio, así sale en la esquina de tu carta y así te contesta enriquIA. Se queda puesto hasta que lo cambies.${vaDisfrazado() ? ' <b>Estos días Enrique va disfrazado en Inicio y en enriquIA: lo que le pongas se verá ahí cuando acabe.</b>' : ''}</p>
			<ul class="ar-lista" aria-label="Trajes"></ul>
		</div>
	</section>`;
	const $ = <T extends HTMLElement = HTMLElement>(s: string) => caja.querySelector<T>(s)!;
	$('.ar-gema').append(gema.cloneNode(true));
	const poner = $<HTMLButtonElement>('[data-ar-poner]');
	const tranquilo = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const tiene = (t: TrajeWeb) => t.id === SIEMPRE || loTiene(p, 'enrique', t.id);

	// Manda lo de la base de datos: así se ve igual en todos sus móviles
	const suyo = p.trajes[invitadoActual()?.id ?? ''] ?? SIEMPRE;
	let lleva = trajes.find((t) => t.id === suyo) ?? trajes[0];
	let mirando = lleva;
	guardarTraje(lleva);

	const botones = trajes.map((t) => {
		const b = document.createElement('button');
		b.type = 'button';
		b.className = 'ar-traje cr-casilla';
		b.dataset.traje = t.id;
		b.innerHTML = '<img alt="" loading="lazy" decoding="async" width="200" height="281" /><span></span><em hidden>Puesto</em>';
		b.querySelector('img')!.src = t.mini;
		b.querySelector('span')!.textContent = t.nombre;
		if (!tiene(t)) {
			b.classList.add('pz-bloqueado');
			b.insertAdjacentHTML('beforeend', '<i class="pz-candado" role="img" aria-label="Bloqueado">🔒</i>');
		}
		b.addEventListener('click', () => {
			mirar(t);
			// En el móvil, con la lista bajada, que se vea cómo le queda
			$('.ar-escena').scrollIntoView({ block: 'nearest', behavior: tranquilo ? 'auto' : 'smooth' });
		});
		const li = document.createElement('li');
		li.append(b);
		$('.ar-lista').append(li);
		return { t, b };
	});

	function mirar(t: TrajeWeb) {
		mirando = t;
		for (const x of botones) {
			x.b.setAttribute('aria-pressed', String(x.t === t));
			x.b.querySelector('em')!.hidden = x.t !== lleva;
		}
		const suya = tiene(t);
		$<HTMLImageElement>('[data-ar-grande]').src = t.grande;
		$('[data-ar-grande]').classList.toggle('pz-silueta', !suya);
		$('[data-ar-nombre]').textContent = t.nombre;
		$('[data-ar-frase]').textContent = suya ? t.frase : loQueFalta(p, 'enrique', t.id);
		poner.disabled = t === lleva || !suya;
		poner.textContent = !suya ? 'Bloqueado' : t === lleva ? 'Lo lleva puesto' : 'Ponérselo';
	}
	poner.addEventListener('click', async () => {
		const t = mirando;
		poner.disabled = true;
		try {
			await ponerTraje(t);
		} catch {
			poner.disabled = false;
			poner.textContent = 'No se ha guardado. Prueba otra vez';
			return;
		}
		lleva = t;
		mirar(mirando);
		puesto(t.id === SIEMPRE ? null : t);
		if (tranquilo) return;
		$('[data-ar-humo]').animate(
			[
				{ opacity: 0, transform: 'scale(0.3) rotate(0)' },
				{ opacity: 1, transform: 'scale(1.15) rotate(25deg)', offset: 0.35 },
				{ opacity: 0, transform: 'scale(1.6) rotate(60deg)' },
			],
			{ duration: 900, easing: 'ease-out' },
		);
	});
	mirar(lleva);
}
