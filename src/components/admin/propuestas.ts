// Lógica de "Propuestas" del admin (el marcado está en AdminPropuestas.astro).
import * as admin from './datos';
import type { CancionAdmin, JuegoAdmin } from './datos';
import { textoJugadores, textoLugar } from '../juegos/datos';
import { obtenerInvitacion } from '../spotify/datos';
import fiesta from '../../data/fiesta.json';

interface Ayudas {
	/** Ejecuta algo con el botón bloqueado y avisa del resultado */
	accion: (boton: HTMLButtonElement | null, hacer: () => Promise<string | void>) => Promise<void>;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase = '', texto?: string) {
	const e = document.createElement(tag);
	if (clase) e.className = clase;
	if (texto !== undefined) e.textContent = texto;
	return e;
}

const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });

function boton(texto: string, etiqueta: string) {
	const b = el('button', 'shrink-0 rounded-full border-2 border-granate/20 px-3 py-2 text-xs font-bold text-granate active:bg-amarillo-claro disabled:opacity-40', texto);
	b.type = 'button';
	b.setAttribute('aria-label', etiqueta);
	return b;
}

const vacia = (texto: string) => el('li', 'rounded-lg bg-crema-oscuro p-4 text-center text-sm text-tinta-suave', texto);

export function montarPropuestas(raiz: HTMLElement, { accion }: Ayudas) {
	const $ = <T extends HTMLElement = HTMLElement>(sel: string) => raiz.querySelector<T>(sel)!;

	function cancion(c: CancionAdmin) {
		const li = el('li', `flex items-center gap-3 rounded-lg bg-white p-3 shadow-chapa ${c.anadida ? 'opacity-60' : ''}`);
		const caja = el('div', 'min-w-0 flex-1');
		caja.append(
			el('p', 'font-bold break-words', `${c.anadida ? '✓ ' : ''}${c.titulo}`),
			el('p', 'text-sm break-words', c.artista),
			el('p', 'mt-0.5 text-xs text-tinta-suave', `${c.autor} · ${fecha(c.creadoEn)}`),
		);
		const b = boton(c.anadida ? 'Desmarcar' : 'Ya está', `${c.anadida ? 'Desmarcar' : 'Marcar como metida en la lista'}: ${c.titulo}`);
		b.addEventListener('click', () =>
			accion(b, async () => {
				await admin.cancionAnadida(c.id, !c.anadida);
				await pintar();
				return c.anadida ? 'Desmarcada' : 'Marcada como metida en la lista';
			}),
		);
		li.append(caja, b);
		return li;
	}

	function juego(j: JuegoAdmin) {
		const li = el('li', `flex items-start gap-3 rounded-lg bg-white p-3 shadow-chapa ${j.visible ? '' : 'opacity-60'}`);
		const caja = el('div', 'min-w-0 flex-1');
		caja.append(
			el('p', 'font-bold break-words', j.visible ? j.titulo : `${j.titulo} (oculto)`),
			el('p', 'mt-0.5 text-xs text-tinta-suave', `👥 ${textoJugadores(j)} · ${textoLugar[j.lugar]}`),
			el('p', 'mt-1 whitespace-pre-line text-sm break-words text-tinta-suave', j.reglas),
			el('p', 'mt-1 text-xs text-tinta-suave', `${j.autor} · ${fecha(j.creadoEn)}`),
		);
		const b = boton(j.visible ? 'Ocultar' : 'Enseñar', `${j.visible ? 'Ocultar' : 'Volver a enseñar'}: ${j.titulo}`);
		b.addEventListener('click', () => {
			if (j.visible && !confirm(`¿Ocultar «${j.titulo}»? Dejará de salir en Juegos.`)) return;
			void accion(b, async () => {
				await admin.juegoVisible(j.id, !j.visible);
				await pintar();
				return j.visible ? 'Oculto' : 'Vuelve a salir';
			});
		});
		li.append(caja, b);
		return li;
	}

	// Enlace de invitar a la lista: el guardado, o el de la web si no hay
	const formInvitacion = $<HTMLFormElement>('[data-form-invitacion]');
	const enlace = formInvitacion.elements.namedItem('enlace') as HTMLInputElement;
	formInvitacion.addEventListener('submit', (ev) => {
		ev.preventDefault();
		void accion((ev as SubmitEvent).submitter as HTMLButtonElement, async () => {
			await admin.guardarInvitacionSpotify(enlace.value.trim());
			enlace.value = (await obtenerInvitacion()) ?? fiesta.spotify.invitacion ?? '';
			return 'Guardado: ya sale en Canciones';
		});
	});

	async function pintar() {
		const [{ canciones, juegos }, invitacion] = await Promise.all([admin.propuestas(), obtenerInvitacion().catch(() => null)]);
		if (document.activeElement !== enlace) enlace.value = invitacion ?? fiesta.spotify.invitacion ?? '';
		const pendientes = canciones.filter((c) => !c.anadida).length;
		$('[data-cuenta-canciones]').textContent = canciones.length ? `(${pendientes} por meter de ${canciones.length})` : '';
		$('[data-cuenta-juegos]').textContent = juegos.length ? `(${juegos.length})` : '';
		$('[data-lista-canciones]').replaceChildren(...(canciones.length ? canciones.map(cancion) : [vacia('Nadie ha propuesto canciones todavía.')]));
		$('[data-lista-juegos]').replaceChildren(...(juegos.length ? juegos.map(juego) : [vacia('Nadie ha propuesto juegos todavía.')]));
	}

	return { pintar };
}
