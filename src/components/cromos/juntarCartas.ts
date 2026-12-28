// La animación del dúo: las dos cartas entran desde los lados, cogen carrerilla, chocan y sale la carta doble.
// El marcado, en JuntarCartas.astro. Tocar la pantalla la salta; con las animaciones reducidas, sale ya hecha.
import { descargarElemento } from './capturar';
import { enOrden, pintarDoble } from './cartaDoble';
import type { CartaDuo } from './duos';
import { cartaAPng } from './descargar';
import { pintarCromo } from './pintar';
import type { Cromo } from './tipos';

const CORAZON = '<svg viewBox="0 0 24 24"><path d="M12 21 3.6 12.6a5.4 5.4 0 0 1 7.6-7.6l.8.8.8-.8a5.4 5.4 0 0 1 7.6 7.6z"/></svg>';
const COLORES = ['#ff5c7a', '#ffe08a', '#ff9fb4', '#fff'];

/** Lo que se ve debajo de la carta: cómo es ahora, un aviso y los botones (editar, revisar un cambio…) */
export interface ControlDuo {
	personal: CartaDuo | null;
	nota: string;
	acciones: AccionDuo[];
}
export interface AccionDuo {
	texto: string;
	/** Un enlace (para lo secundario, como «Retirar») en vez de un botón */
	enlace?: boolean;
	/** Lo hace y devuelve cómo queda todo (o null: igual que antes) */
	hacer: () => Promise<ControlDuo | null>;
}

interface OpcionesJuntar {
	total: number;
	/** Lo que pone arriba al terminar */
	titulo?: string;
	/** La carta tal cual, sin el choque (desde el álbum de dúos) */
	directo?: boolean;
	control?: ControlDuo;
}

/** Enseña cómo se juntan. Se resuelve al cerrar. */
export function juntarCartas(uno: Cromo, otro: Cromo, { total, titulo = '', directo = false, control = { personal: null, nota: '', acciones: [] } }: OpcionesJuntar): Promise<void> {
	const dialogo = document.querySelector<HTMLDialogElement>('[data-juntar]')!;
	const $ = <T extends HTMLElement = HTMLElement>(nombre: string) => dialogo.querySelector<T>(`[data-j-${nombre}]`)!;
	if (dialogo.open) return Promise.resolve();
	const [a, b] = enOrden(uno, otro);
	const doble = $('doble');
	const carta = doble.querySelector<HTMLElement>('[data-doble]')!;
	const corazones = $('corazones');
	const descargar = $<HTMLButtonElement>('descargar');
	const error = $('error');
	const animaciones: Animation[] = [];

	/** Anima y se queda como acaba, hasta que se cierre el diálogo */
	const animar = (el: Element, pasos: Keyframe[], opciones: KeyframeAnimationOptions) => {
		const anim = el.animate(pasos, { fill: 'both', ...opciones });
		animaciones.push(anim);
		return anim;
	};

	dialogo.showModal();
	$('titulo').textContent = titulo;
	error.textContent = '';
	pintarCromo($('a').querySelector<HTMLElement>('[data-cromo]')!, a, total, { animar: false });
	pintarCromo($('b').querySelector<HTMLElement>('[data-cromo]')!, b, total, { animar: false });
	$('cerrar').focus({ preventScroll: true });
	const nota = $('nota');
	const acciones = $('acciones');
	/** Pinta la carta, el aviso y los botones de cómo está ahora */
	function mostrar(c: ControlDuo) {
		control = c;
		pintarDoble(carta, a, b, total, c.personal);
		nota.textContent = c.nota;
		nota.hidden = !c.nota;
		acciones.replaceChildren(
			...c.acciones.map((accion) => {
				const boton = document.createElement('button');
				boton.type = 'button';
				boton.className = accion.enlace ? 'enlace' : 'accion';
				boton.textContent = accion.texto;
				boton.addEventListener('click', async () => {
					acciones.querySelectorAll('button').forEach((x) => (x.disabled = true));
					error.textContent = '';
					try {
						const nuevo = await accion.hacer();
						if (nuevo) mostrar(nuevo);
					} catch {
						error.textContent = 'No se ha podido hacer. Comprueba la conexión y vuelve a probar.';
					} finally {
						acciones.querySelectorAll('button').forEach((x) => (x.disabled = false));
					}
				});
				return boton;
			}),
		);
		acciones.hidden = !c.acciones.length;
	}
	mostrar(control);

	if (!directo && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
		// Tiempos en ms desde el principio
		const CHOQUE = 1750;
		const suelta = (el: HTMLElement, lado: 1 | -1) =>
			animar(
				el,
				[
					{ transform: `translateX(${lado * 160}%) rotate(${lado * 35}deg)`, opacity: 1, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1.1)' },
					{ transform: `translateX(0) rotate(${lado * 5}deg)`, opacity: 1, offset: 0.42, easing: 'ease-in-out' },
					{ transform: `translateX(${lado * 4}%) rotate(${lado * 7}deg)`, opacity: 1, offset: 0.62, easing: 'ease-in-out' },
					// Carrerilla hacia fuera y choque
					{ transform: `translateX(${lado * 26}%) rotate(${lado * 14}deg) scale(1.04)`, opacity: 1, offset: 0.86, easing: 'cubic-bezier(0.7, 0, 1, 0.6)' },
					{ transform: `translateX(${lado * -44}%) rotate(${lado * -3}deg) scale(1.08)`, opacity: 1, offset: 0.999 },
					{ transform: `translateX(${lado * -44}%) rotate(0deg)`, opacity: 0 },
				],
				{ duration: CHOQUE },
			);
		suelta($('a'), -1);
		suelta($('b'), 1);
		animar($('destello'), [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 0 }], { duration: 750, delay: CHOQUE - 60, easing: 'ease-out' });
		animar($('onda'), [{ transform: 'scale(0.2)', opacity: 1 }, { transform: 'scale(5)', opacity: 0 }], { duration: 900, delay: CHOQUE, easing: 'ease-out', fill: 'none' });
		animar(
			doble,
			[
				{ transform: 'perspective(900px) scale(0.35) rotateY(-200deg)', opacity: 0 },
				{ transform: 'perspective(900px) scale(0.6) rotateY(-120deg)', opacity: 1, offset: 0.2 },
				{ transform: 'perspective(900px) scale(1.07) rotateY(12deg)', opacity: 1, offset: 0.75 },
				{ transform: 'none', opacity: 1 },
			],
			{ duration: 1000, delay: CHOQUE, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
		);
		animar($('fondo'), [{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: CHOQUE });
		$('fondo').animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 60000, iterations: Infinity });
		for (const el of [$('titulo'), $('botones'), nota, acciones])
			animar(el, [{ opacity: 0, transform: 'translateY(0.75rem)' }, { opacity: 1, transform: 'none' }], { duration: 400, delay: CHOQUE + 800, easing: 'ease-out' });

		corazones.innerHTML = CORAZON.repeat(22);
		[...corazones.children].forEach((c, i) => {
			(c as SVGElement).style.fill = COLORES[i % COLORES.length];
			const angulo = (i / 22) * Math.PI * 2 + Math.random() * 0.3;
			const lejos = 120 + Math.random() * 150;
			const x = Math.cos(angulo) * lejos;
			const y = Math.sin(angulo) * lejos;
			const tam = 0.6 + Math.random() * 0.9;
			animar(
				c,
				[
					{ transform: 'translate(0, 0) scale(0)', opacity: 1 },
					{ transform: `translate(${x}px, ${y}px) scale(${tam}) rotate(${Math.random() * 60 - 30}deg)`, opacity: 1, offset: 0.45 },
					// Y caen flotando
					{ transform: `translate(${x * 1.15}px, ${y + 130}px) scale(${tam * 0.7}) rotate(${Math.random() * 120 - 60}deg)`, opacity: 0 },
				],
				{ duration: 1500 + Math.random() * 900, delay: CHOQUE, easing: 'cubic-bezier(0.15, 0.7, 0.4, 1)' },
			);
		});
		// El golpe se nota (donde el móvil vibra)
		const golpe = setTimeout(() => navigator.vibrate?.([60, 40, 120]), CHOQUE);
		dialogo.addEventListener('close', () => clearTimeout(golpe), { once: true });
	}

	return new Promise((resolver) => {
		const ac = new AbortController();
		const { signal } = ac;
		$('cerrar').addEventListener('click', () => dialogo.close(), { signal });
		// Mientras se juntan, un toque la termina. Los botones aún no se ven: ese toque no los pulsa.
		dialogo.addEventListener(
			'click',
			(ev) => {
				const enMarcha = animaciones.filter((an) => an.playState === 'running');
				if (!enMarcha.length || (ev.detail === 0 && ev.target !== dialogo)) return;
				if (getComputedStyle($('botones')).opacity !== '1') ev.stopPropagation();
				enMarcha.forEach((an) => an.finish());
			},
			{ signal, capture: true },
		);
		descargar.addEventListener(
			'click',
			async () => {
				const texto = descargar.innerHTML;
				descargar.disabled = true;
				descargar.textContent = 'Preparando…';
				error.textContent = '';
				try {
					await descargarElemento(carta, {
						archivo: `duo-${a.numero}-${b.numero}.png`,
						ancho: '27rem',
						// Sin foto, la librería intentaría incrustar una imagen vacía y fallaría entera
						ajustar: (copia) => copia.querySelectorAll('[data-c-foto][hidden]').forEach((img) => img.remove()),
						aPng: cartaAPng,
					});
				} catch {
					error.textContent = 'No se ha podido crear la imagen. Haz una captura de pantalla.';
				} finally {
					descargar.disabled = false;
					descargar.innerHTML = texto;
				}
			},
			{ signal },
		);
		dialogo.addEventListener(
			'close',
			() => {
				ac.abort();
				dialogo.getAnimations({ subtree: true }).forEach((an) => !(an instanceof CSSAnimation) && an.cancel());
				corazones.replaceChildren();
				acciones.replaceChildren();
				resolver();
			},
			{ once: true },
		);
	});
}
