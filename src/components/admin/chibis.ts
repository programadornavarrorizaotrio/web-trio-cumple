// Lógica de "Premio chibi" del admin (el marcado está en AdminChibis.astro).
import * as admin from './datos';
import type { GanadorChibi } from './datos';
import { urlFoto } from '../cromos/datos';
import { dibujoChibi } from '../personalizar/dibujoChibi';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase = '', texto?: string) {
	const e = document.createElement(tag);
	if (clase) e.className = clase;
	if (texto !== undefined) e.textContent = texto;
	return e;
}

const fecha = (iso: string) => new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function ganador(g: GanadorChibi) {
	const li = el('li', 'flex items-center gap-3 rounded-lg bg-white p-3 shadow-chapa');
	li.append(el('span', 'w-6 shrink-0 text-center text-lg font-black text-granate', String(g.plaza)));
	const url = urlFoto(g.foto);
	if (url) {
		const a = el('a', 'shrink-0');
		a.href = url;
		a.target = '_blank';
		a.rel = 'noopener';
		const img = el('img', 'h-16 w-16 rounded-lg object-cover');
		img.src = url;
		img.alt = `Foto de ${g.nombre}`;
		a.append(img);
		li.append(a);
	} else li.append(el('span', 'grid h-16 w-16 shrink-0 place-items-center rounded-lg bg-crema-oscuro text-center text-xs text-tinta-suave', 'Sin foto'));
	const caja = el('div', 'min-w-0 flex-1');
	const quien = g.apodo && g.apodo !== g.nombre ? `${g.nombre} (${g.apodo})` : g.nombre;
	caja.append(el('p', 'break-words font-bold', quien), el('p', 'mt-1 text-xs text-tinta-suave', fecha(g.ganada)));
	li.append(caja);
	const dibujo = dibujoChibi(g.plaza);
	if (dibujo) {
		const img = el('img', 'h-16 w-12 shrink-0 object-contain');
		img.src = dibujo;
		img.alt = `Chibi de ${g.nombre}`;
		li.append(img);
	}
	return li;
}

export function montarChibis(raiz: HTMLElement) {
	const lista = raiz.querySelector<HTMLElement>('[data-lista-chibis]')!;
	const cuenta = raiz.querySelector<HTMLElement>('[data-cuenta-chibis]')!;

	async function pintar() {
		const todos = await admin.chibis();
		cuenta.textContent = `(${todos.length} de 10)`;
		lista.replaceChildren(
			...(todos.length ? todos.map(ganador) : [el('li', 'rounded-lg bg-crema-oscuro p-4 text-center text-sm text-tinta-suave', 'Aún no lo ha ganado nadie.')]),
		);
	}

	return { pintar };
}
