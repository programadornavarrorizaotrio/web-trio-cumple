// Lógica de "Ideas" del admin (el marcado está en AdminIdeas.astro).
import * as admin from './datos';
import type { IdeaAdmin } from './datos';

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

const fecha = (iso: string) => new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const BOTON = 'shrink-0 rounded-full border-2 border-granate/20 px-3 py-2 text-xs font-bold text-granate active:bg-amarillo-claro disabled:opacity-40';

export function montarIdeas(raiz: HTMLElement, { accion }: Ayudas) {
	const lista = raiz.querySelector<HTMLElement>('[data-lista-ideas]')!;
	const cuenta = raiz.querySelector<HTMLElement>('[data-cuenta-ideas]')!;
	const form = raiz.querySelector<HTMLFormElement>('[data-form-idea]')!;
	const texto = form.querySelector<HTMLTextAreaElement>('textarea')!;

	function idea(d: IdeaAdmin) {
		const li = el('li', `rounded-lg bg-white p-3 shadow-chapa ${d.hecha ? 'opacity-60' : ''}`);
		const cuerpo = el('p', `whitespace-pre-line break-words ${d.hecha ? 'line-through' : ''}`, d.texto);
		const quien = d.mia ? 'Tú' : d.apodo && d.apodo !== d.autor ? `${d.autor} (${d.apodo})` : d.autor;
		const pie = el('div', 'mt-2 flex items-center gap-2');
		pie.append(el('p', 'min-w-0 flex-1 text-xs text-tinta-suave', `${d.hecha ? '✓ ' : ''}${quien} · ${fecha(d.creada)}`));
		const hecha = el('button', BOTON, d.hecha ? 'Pendiente' : '✓ Hecha');
		hecha.type = 'button';
		hecha.setAttribute('aria-label', d.hecha ? 'Volver a dejarla pendiente' : 'Marcarla como hecha');
		hecha.addEventListener('click', () =>
			accion(hecha, async () => {
				await admin.ideaHecha(d.id, !d.hecha);
				await pintar();
				return d.hecha ? 'Otra vez pendiente' : 'Hecha';
			}),
		);
		const borrar = el('button', BOTON, 'Borrar');
		borrar.type = 'button';
		borrar.addEventListener('click', () => {
			if (!confirm('¿Borrar esta idea? No se puede deshacer.')) return;
			void accion(borrar, async () => {
				await admin.borrarIdea(d.id);
				await pintar();
				return 'Borrada';
			});
		});
		pie.append(hecha, borrar);
		li.append(cuerpo, pie);
		return li;
	}

	async function pintar() {
		const todas = await admin.ideas();
		const pendientes = todas.filter((d) => !d.hecha).length;
		cuenta.textContent = todas.length ? `(${pendientes} ${pendientes === 1 ? 'pendiente' : 'pendientes'} de ${todas.length})` : '';
		lista.replaceChildren(
			...(todas.length ? todas.map(idea) : [el('li', 'rounded-lg bg-crema-oscuro p-4 text-center text-sm text-tinta-suave', 'Aún no hay ninguna. Apunta la primera.')]),
		);
	}

	form.addEventListener('submit', (ev) => {
		ev.preventDefault();
		const boton = form.querySelector<HTMLButtonElement>('button[type="submit"]');
		void accion(boton, async () => {
			await admin.nuevaIdea(texto.value);
			texto.value = '';
			await pintar();
			return 'Apuntada';
		});
	});

	return { pintar };
}
