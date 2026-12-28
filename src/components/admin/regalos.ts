// Lógica de «Regalos de Reyes» del admin (el marcado está en AdminRegalos.astro).
import * as admin from './datos';
import type { RegaloAdmin } from './datos';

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
const nombre = (p: { nombre: string; apodo: string | null }) => (p.apodo && p.apodo !== p.nombre ? `${p.nombre} (${p.apodo})` : p.nombre);
const BOTON = 'shrink-0 rounded-full border-2 border-granate/20 px-3 py-2 text-xs font-bold text-granate active:bg-amarillo-claro disabled:opacity-40';

export function montarRegalosAdmin(raiz: HTMLElement, { accion }: Ayudas) {
	const lista = raiz.querySelector<HTMLElement>('[data-lista-regalos]')!;
	const cuenta = raiz.querySelector<HTMLElement>('[data-cuenta-regalos]')!;
	const listaRoscon = raiz.querySelector<HTMLElement>('[data-lista-roscon]')!;
	const cuentaRoscon = raiz.querySelector<HTMLElement>('[data-cuenta-roscon]')!;

	function regalo(r: RegaloAdmin) {
		const li = el('li', 'rounded-lg bg-white p-3 shadow-chapa');
		li.append(
			el('p', 'text-sm font-bold text-granate', `🎁 ${nombre(r.de)} → ${nombre(r.para)}${r.anonimo ? ' · 👑 anónimo' : ''}`),
			el('p', 'mt-1 whitespace-pre-line break-words', r.mensaje),
		);
		const pie = el('div', 'mt-2 flex items-center gap-2');
		pie.append(el('p', 'min-w-0 flex-1 text-xs text-tinta-suave', `${fecha(r.creado)}${r.abierto ? ` · abierto ${fecha(r.abierto)}` : ''}`));
		const borrar = el('button', BOTON, 'Borrar');
		borrar.type = 'button';
		borrar.addEventListener('click', () => {
			if (!confirm(`¿Borrar el regalo de ${nombre(r.de)} a ${nombre(r.para)}? No se puede deshacer.`)) return;
			void accion(borrar, async () => {
				await admin.borrarRegalo(r.id);
				await pintar();
				return 'Borrado';
			});
		});
		pie.append(borrar);
		li.append(pie);
		return li;
	}

	async function pintarRoscon() {
		const todos = await admin.roscon();
		const habas = todos.filter((r) => r.premio === 'haba').length;
		cuentaRoscon.textContent = todos.length ? `(${todos.length} porciones · ${habas} ${habas === 1 ? 'haba' : 'habas'})` : '';
		listaRoscon.replaceChildren(
			...(todos.length
				? todos.map((r) => {
						const li = el('li', 'flex items-center gap-2 py-2 text-sm');
						li.append(
							el('span', 'min-w-0 flex-1 font-bold', `${r.premio === 'haba' ? '🫘' : '👑'} ${nombre(r)}`),
							el('span', 'shrink-0 text-xs text-tinta-suave', `${r.premio === 'haba' ? 'Haba' : 'Figurita'} · ${fecha(r.en)}`),
						);
						return li;
					})
				: [el('li', 'py-4 text-center text-sm text-tinta-suave', 'Aún no ha cortado nadie.')]),
		);
	}

	async function pintar() {
		void pintarRoscon().catch(() => listaRoscon.replaceChildren(el('li', 'py-4 text-center text-sm text-tinta-suave', 'El roscón aún no está en la base.')));
		const todos = await admin.regalos();
		const quienes = new Set(todos.map((r) => r.de.nombre)).size;
		cuenta.textContent = todos.length ? `(${todos.length} de ${quienes} ${quienes === 1 ? 'persona' : 'personas'})` : '';
		lista.replaceChildren(
			...(todos.length ? todos.map(regalo) : [el('li', 'rounded-lg bg-crema-oscuro p-4 text-center text-sm text-tinta-suave', 'Aún no ha regalado nadie.')]),
		);
	}

	return { pintar };
}
