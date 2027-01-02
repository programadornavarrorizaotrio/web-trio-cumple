// Al ganar una skin de Enrique o un reverso: a pantalla completa, primero la silueta (o la carta con un «?»), que tiembla, y
// luego el fogonazo y lo que era. Tocando se salta. Con varias, una detrás de otra. CARGARLO SOLO CON `import()` y si
// `personalizar()` dice que sí (secreto.ts).
import './crear.css';
import './desbloqueo.css';
import { invitadoActual } from '../registro/sesion';
import { rpcConClave, usaBD } from '../../lib/rpc';
import { ponerTraje } from './ponerTraje';
import { guardarReverso, imagenReverso, REVERSOS } from './reversos';
import { ropa, type Cosa, type Personalizar } from './secreto';

type Cual = Pick<Cosa, 'tipo' | 'id'>;
const TEMBLOR = 1900;

/** Si tiene algo nuevo, se lo enseña, y al terminar ya lo lleva puesto en `p` si ha querido. Espera a que no haya otro diálogo */
export async function ensenarNuevas(p: Personalizar) {
	const nuevas = p.cosas.filter((c) => c.tengo && c.nuevo);
	if (!nuevas.length) return;
	while (document.querySelector('dialog[open]')) await new Promise((ok) => setTimeout(ok, 800));
	for (const c of nuevas) c.nuevo = false;
	await desbloquear(nuevas, {
		puesto: (c) => {
			const yo = invitadoActual()?.id;
			if (c.tipo === 'enrique' && yo) p.trajes[yo] = c.id;
		},
	});
	// Al terminar y no antes: si cierra la web a la mitad, vuelven a salir
	if (usaBD()) void rpcConClave<void>('desbloqueos_vistos').catch(() => {});
}

/** La animación. `ensayo`: solo para verla, sin ponerse nada (los admins). Termina al cerrar. */
export async function desbloquear(cosas: Cual[], { ensayo = false, puesto }: { ensayo?: boolean; puesto?: (c: Cual) => void } = {}) {
	const trajes = cosas.some((c) => c.tipo === 'enrique') ? (await ropa()).trajes : [];
	const lista = cosas.flatMap((c) => {
		if (c.tipo === 'enrique') {
			const t = trajes.find((x) => x.id === c.id);
			return t ? [{ c, src: t.grande, nombre: t.nombre, frase: t.frase, poner: () => ponerTraje(t) }] : [];
		}
		const r = REVERSOS.find((x) => x.id === c.id);
		const src = r && imagenReverso(r);
		return src ? [{ c, src, nombre: r.nombre, frase: r.frase, poner: async () => guardarReverso(r.id) }] : [];
	});
	if (!lista.length) return;

	const d = document.createElement('dialog');
	d.className = 'db';
	d.setAttribute('aria-labelledby', 'db-nombre');
	d.innerHTML = `
		<div class="db-arriba"><p class="db-cuenta"></p><button type="button" class="db-saltar">Saltar todo</button></div>
		<div class="db-escena" tabindex="-1" autofocus>
			<i class="db-rayos" aria-hidden="true"></i><i class="cr-foco" aria-hidden="true"></i><i class="cr-disco" aria-hidden="true"></i>
			<div class="db-cosa"><img alt="" /><span class="db-tapada" aria-hidden="true">?</span><i class="db-brillo" aria-hidden="true"></i></div>
			<i class="db-destello" aria-hidden="true"></i>
		</div>
		<div class="db-pie">
			<p class="db-ante"></p>
			<h2 id="db-nombre"></h2>
			<p class="db-frase"></p>
			<div class="db-botones">
				<button type="button" data-db-poner class="cr-boton"></button>
				<button type="button" data-db-sigue class="cr-boton azul"></button>
			</div>
		</div>`;
	document.body.append(d);
	const $ = <T extends HTMLElement = HTMLElement>(s: string) => d.querySelector<T>(s)!;
	const img = $<HTMLImageElement>('.db-cosa img');
	const poner = $<HTMLButtonElement>('[data-db-poner]');
	const sigue = $<HTMLButtonElement>('[data-db-sigue]');
	const tranquilo = matchMedia('(prefers-reduced-motion: reduce)').matches;
	let n = 0;
	let reloj = 0;

	async function ensenar() {
		const x = lista[n];
		d.classList.remove('abierta');
		d.dataset.tipo = x.c.tipo;
		$('.db-cuenta').textContent = lista.length > 1 ? `${n + 1} de ${lista.length}` : '';
		$('.db-ante').textContent = x.c.tipo === 'enrique' ? 'Nueva skin de Enrique' : 'Nuevo reverso para tu carta';
		$('#db-nombre').textContent = '???';
		$('.db-frase').textContent = '';
		poner.disabled = false;
		poner.hidden = ensayo;
		poner.textContent = x.c.tipo === 'enrique' ? 'Ponérselo' : 'Ponérmelo';
		sigue.textContent = n < lista.length - 1 ? 'Siguiente' : ensayo ? 'Cerrar' : 'Ahora no';
		img.src = x.src;
		// Que no salte el fogonazo sin la imagen
		await img.decode().catch(() => {});
		// Si le ha salido otro aviso por encima (una carta nueva…), cuando lo cierre
		while (document.querySelector('dialog[open]:not(.db)')) await new Promise((ok) => setTimeout(ok, 400));
		if (!d.open) return;
		// Vuelve a empezar la animación
		const cosa = $('.db-cosa');
		cosa.classList.remove('espera');
		void cosa.offsetWidth;
		cosa.classList.add('espera');
		reloj = window.setTimeout(abrir, tranquilo ? 0 : TEMBLOR);
	}
	function abrir() {
		clearTimeout(reloj);
		if (d.classList.contains('abierta') || !d.open) return;
		const x = lista[n];
		d.classList.add('abierta');
		$('#db-nombre').textContent = x.nombre;
		$('.db-frase').textContent = x.frase;
		navigator.vibrate?.([40, 50, 180]);
		if (tranquilo) return;
		const colores = ['#b9f78a', '#6fe01f', '#ffe08a', '#a9c7fa', '#fff'];
		for (let i = 0; i < 34; i++) {
			const c = document.createElement('i');
			c.className = 'db-confeti';
			c.style.background = colores[i % colores.length];
			$('.db-escena').append(c);
			const a = Math.random() * Math.PI * 2;
			const lejos = 90 + Math.random() * 130;
			c.animate(
				[
					{ transform: 'translate(0, 0) rotate(0)', opacity: 1 },
					{ transform: `translate(${Math.cos(a) * lejos}px, ${Math.sin(a) * lejos - 50}px) rotate(${Math.random() * 500}deg)`, opacity: 1, offset: 0.55 },
					{ transform: `translate(${Math.cos(a) * lejos * 1.15}px, ${Math.sin(a) * lejos + 130}px) rotate(${Math.random() * 900}deg)`, opacity: 0 },
				],
				{ duration: 1300 + Math.random() * 700, easing: 'cubic-bezier(0.15, 0.8, 0.5, 1)', fill: 'both' },
			).onfinish = () => c.remove();
		}
	}

	$('.db-escena').addEventListener('click', abrir);
	$('.db-saltar').hidden = lista.length < 2;
	$('.db-saltar').addEventListener('click', () => d.close());
	sigue.addEventListener('click', () => {
		if (++n >= lista.length) return d.close();
		void ensenar();
	});
	poner.addEventListener('click', async () => {
		const x = lista[n];
		poner.disabled = true;
		try {
			await x.poner();
			puesto?.(x.c);
			poner.textContent = x.c.tipo === 'enrique' ? 'Lo lleva puesto' : 'Puesto';
			sigue.textContent = n < lista.length - 1 ? 'Siguiente' : 'Cerrar';
			sigue.focus();
		} catch {
			poner.disabled = false;
			poner.textContent = 'Prueba otra vez';
		}
	});
	d.showModal();
	void ensenar();
	await new Promise<void>((ok) => d.addEventListener('close', () => ok(), { once: true }));
	clearTimeout(reloj);
	d.remove();
}
