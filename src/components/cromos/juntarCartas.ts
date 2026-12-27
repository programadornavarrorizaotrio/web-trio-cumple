// La animación del dúo: las dos cartas entran desde los lados, cogen carrerilla, chocan y sale la carta doble.
// El marcado, en JuntarCartas.astro. Tocar la pantalla la salta; con las animaciones reducidas, sale ya hecha.
import { descargarElemento } from './capturar';
import { datosDoble, enOrden, pintarDoble } from './cartaDoble';
import { errorCartaDuo, guardarCartaDuo, type CartaDuo } from './duos';
import { abrirImagen, recortarFoto } from './foto';
import { cartaAPng } from './descargar';
import { pintarCromo } from './pintar';
import type { Cromo } from './tipos';

const CORAZON = '<svg viewBox="0 0 24 24"><path d="M12 21 3.6 12.6a5.4 5.4 0 0 1 7.6-7.6l.8.8.8-.8a5.4 5.4 0 0 1 7.6 7.6z"/></svg>';
const COLORES = ['#ff5c7a', '#ffe08a', '#ff9fb4', '#fff'];

// El hueco de la foto en la carta doble (CartaDoble.astro): la cara deja 3 % a los lados y 2,2 % + 2,6 % arriba y
// abajo, y la foto ocupa el 66 % de alto de la cara. La foto de los dos se recorta a esa forma, por el centro.
const ASPECTO_FOTO = 0.94 / (0.66 * (1 - 0.022 - 0.026) * (88 / 63));

async function recortarParaDuo(archivo: File): Promise<Blob> {
	const imagen = await abrirImagen(archivo);
	const { width: w, height: h } = imagen;
	const ancho = Math.min(w, h * ASPECTO_FOTO);
	const alto = ancho / ASPECTO_FOTO;
	try {
		return await recortarFoto(imagen, { x: (w - ancho) / 2, y: (h - alto) / 2, ancho, alto }, 900);
	} finally {
		imagen.close();
	}
}

interface OpcionesJuntar {
	total: number;
	/** Lo que pone arriba al terminar */
	titulo?: string;
	/** Lo que el dúo ha cambiado de su carta */
	personal?: CartaDuo | null;
	/** Si quien mira es uno de los dos: puede personalizarla */
	editable?: boolean;
	/** Después de guardar (o de volver a la de siempre: null) */
	alGuardar?: (carta: CartaDuo | null) => void;
}

/** Enseña cómo se juntan. Se resuelve al cerrar. */
export function juntarCartas(uno: Cromo, otro: Cromo, { total, titulo = '', personal = null, editable = false, alGuardar }: OpcionesJuntar): Promise<void> {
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
	pintarDoble(carta, a, b, total, personal);
	$('cerrar').focus({ preventScroll: true });
	const personalizar = $<HTMLButtonElement>('personalizar');
	const editor = $<HTMLFormElement>('editor');
	const marco = $('marco');
	personalizar.hidden = !editable;
	editor.hidden = true;
	marco.removeAttribute('data-editando');
	$('botones').hidden = false;

	if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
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
		for (const el of [$('titulo'), $('botones'), personalizar])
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
		// ── Personalizar: lo que se cambia se ve ya en la carta; hasta «Guardar» no se sube nada ──
		const archivo = $<HTMLInputElement>('foto');
		const nombre = $<HTMLInputElement>('nombre');
		const textoFoto = $('foto-texto');
		const original = $<HTMLButtonElement>('original');
		const guardar = $<HTMLButtonElement>('guardar');
		let nuevaFoto: Blob | null = null;
		let urlNueva: string | null = null;
		let sinFoto = false;
		const fotoAhora = () => (sinFoto ? null : (urlNueva ?? personal?.foto ?? null));
		const previa = () => pintarDoble(carta, a, b, total, { foto: fotoAhora(), nombre: nombre.value.trim() || null });
		const soltarUrl = () => {
			if (urlNueva) URL.revokeObjectURL(urlNueva);
			urlNueva = null;
		};
		function editar(si: boolean) {
			editor.hidden = !si;
			$('botones').hidden = si;
			personalizar.hidden = si || !editable;
			marco.toggleAttribute('data-editando', si);
			error.textContent = '';
			if (si) {
				nuevaFoto = null;
				soltarUrl();
				sinFoto = false;
				archivo.value = '';
				nombre.value = personal?.nombre ?? '';
				nombre.placeholder = datosDoble(a, b).nombre.join(' ');
				textoFoto.textContent = personal?.foto ? 'Cambiar la foto de los dos' : 'Poner una foto de los dos';
				original.hidden = !personal;
			} else {
				soltarUrl();
				pintarDoble(carta, a, b, total, personal);
			}
		}
		personalizar.addEventListener('click', () => editar(true), { signal });
		$('cancelar').addEventListener('click', () => editar(false), { signal });
		nombre.addEventListener('input', previa, { signal });
		archivo.addEventListener(
			'change',
			async () => {
				const elegido = archivo.files?.[0];
				if (!elegido) return;
				error.textContent = '';
				try {
					nuevaFoto = await recortarParaDuo(elegido);
					soltarUrl();
					urlNueva = URL.createObjectURL(nuevaFoto);
					sinFoto = false;
					textoFoto.textContent = 'Cambiar la foto de los dos';
					previa();
				} catch (e) {
					error.textContent = errorCartaDuo(e);
				}
			},
			{ signal },
		);
		async function enviar(datos: Parameters<typeof guardarCartaDuo>[0]) {
			guardar.disabled = original.disabled = true;
			error.textContent = '';
			try {
				personal = await guardarCartaDuo(datos);
				alGuardar?.(personal);
				editar(false);
				error.textContent = personal ? '¡Guardada! Así la verá todo el mundo.' : 'Vuelve a ser la de siempre.';
			} catch (e) {
				error.textContent = errorCartaDuo(e);
			} finally {
				guardar.disabled = original.disabled = false;
			}
		}
		editor.addEventListener(
			'submit',
			(ev) => {
				ev.preventDefault();
				void enviar({ foto: nuevaFoto, nombre: nombre.value });
			},
			{ signal },
		);
		original.addEventListener('click', () => void enviar({ foto: null, nombre: '', sinFoto: true }), { signal });

		dialogo.addEventListener(
			'close',
			() => {
				ac.abort();
				dialogo.getAnimations({ subtree: true }).forEach((an) => !(an instanceof CSSAnimation) && an.cancel());
				corazones.replaceChildren();
				if (urlNueva) URL.revokeObjectURL(urlNueva);
				resolver();
			},
			{ once: true },
		);
	});
}
