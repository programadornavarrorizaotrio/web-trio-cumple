// «Esto no desbloquea nada. ¿O sí?»: una carta que no se deja ver, con luz por detrás, para ir abriendo boca. La base ya se
// queda con lo que ha hecho. Se crea al vuelo, así que vale en cualquier página.
import './nadaNuevo.css';

/** Termina cuando se cierra. */
export function mostrarNada() {
	const d = document.createElement('dialog');
	d.className = 'nada m-auto';
	d.setAttribute('aria-labelledby', 'nada-titulo');
	d.innerHTML = `
		<p class="nada-ante">Has desbloqueado…</p>
		<div class="nada-escena" aria-hidden="true"><i class="nada-luz"></i><span class="nada-carta"><b>?</b></span></div>
		<h2 id="nada-titulo"><span class="nada-no">¡Nada!</span><span class="nada-si">¿O sí?</span></h2>
		<p class="nada-texto">Una jarra entera de anís no desbloquea nada. Aquí no ha pasado nada. Y si ha pasado, ya te enterarás. 🤫</p>
		<button type="button" class="nada-boton">Yo no he visto nada</button>`;
	d.querySelector('button')!.addEventListener('click', () => d.close());
	d.addEventListener('click', (e) => e.target === d && d.close());
	document.body.append(d);
	d.showModal();
	// El empujón, cuando la carta se mueve
	setTimeout(() => d.open && navigator.vibrate?.([30, 90, 30, 90, 160]), 1700);
	return new Promise<void>((ok) =>
		d.addEventListener('close', () => {
			d.remove();
			ok();
		}),
	);
}
