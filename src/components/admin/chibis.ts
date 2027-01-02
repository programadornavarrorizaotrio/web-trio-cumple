// Lógica de "Premio chibi" del admin (el marcado está en AdminChibis.astro).
import * as admin from './datos';
import type { GanadorChibi, ProgresoChibi } from './datos';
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

/** Cuántos salen de primeras: con más de cien invitados, la lista entera es larguísima */
const PRIMEROS = 15;
const sinAcentos = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

function fila(g: ProgresoChibi['gente'][number], puesto: number, meta: number) {
	const li = el('li', 'rounded-lg bg-white px-3 py-2.5 shadow-chapa');
	const arriba = el('div', 'flex items-baseline gap-2');
	const quien = g.apodo && g.apodo !== g.nombre ? `${g.nombre} (${g.apodo})` : g.nombre;
	const faltan = Math.max(0, meta - g.llevo);
	arriba.append(
		el('span', 'w-7 shrink-0 text-sm font-bold text-tinta-suave', `${puesto}.`),
		el('span', 'min-w-0 flex-1 break-words text-sm font-bold', quien),
		el('span', 'shrink-0 text-sm font-black text-granate', `${g.llevo} de ${meta}`),
	);
	const barra = el('div', 'mt-1.5 h-2 overflow-hidden rounded-full bg-crema-oscuro');
	const lleno = el('i', 'block h-full rounded-full bg-granate');
	lleno.style.width = `${Math.min(100, (g.llevo / meta) * 100)}%`;
	barra.append(lleno);
	li.append(arriba, barra, el('p', 'mt-1 text-xs text-tinta-suave', g.plaza ? `🎉 Tiene la plaza ${g.plaza}` : faltan ? `Le ${faltan === 1 ? 'falta 1' : `faltan ${faltan}`}` : 'Ha llegado, sin plaza'));
	return li;
}

export function montarChibis(raiz: HTMLElement) {
	const lista = raiz.querySelector<HTMLElement>('[data-lista-chibis]')!;
	const cuenta = raiz.querySelector<HTMLElement>('[data-cuenta-chibis]')!;

	const caja = raiz.querySelector<HTMLElement>('[data-progreso-chibis]')!;
	const buscar = caja.querySelector<HTMLInputElement>('[data-progreso-buscar]')!;
	const todosBoton = caja.querySelector<HTMLButtonElement>('[data-progreso-todos]')!;
	let progreso: ProgresoChibi | null = null;
	let enteros = false;
	function pintarProgreso() {
		if (!progreso) return;
		const { meta, gente } = progreso;
		const q = sinAcentos(buscar.value.trim());
		const salen = gente.map((g, i) => ({ g, puesto: i + 1 })).filter(({ g }) => !q || sinAcentos(`${g.nombre} ${g.apodo ?? ''}`).includes(q));
		const corta = !enteros && !q && salen.length > PRIMEROS;
		caja.querySelector('[data-progreso-meta]')!.textContent = `(meta: ${meta})`;
		caja.querySelector('[data-progreso-lista]')!.replaceChildren(
			...(salen.length
				? (corta ? salen.slice(0, PRIMEROS) : salen).map(({ g, puesto }) => fila(g, puesto, meta))
				: [el('li', 'rounded-lg bg-crema-oscuro p-4 text-center text-sm text-tinta-suave', 'No sale nadie con ese nombre.')]),
		);
		todosBoton.hidden = !corta;
		todosBoton.textContent = `Ver a los ${salen.length}`;
		caja.hidden = false;
	}
	buscar.addEventListener('input', pintarProgreso);
	todosBoton.addEventListener('click', () => {
		enteros = true;
		pintarProgreso();
	});

	async function pintar() {
		// Por su cuenta: si la base aún no lo tiene, los ganadores salen igual
		admin.chibisProgreso().then(
			(p) => {
				progreso = p;
				pintarProgreso();
			},
			() => {},
		);
		const todos = await admin.chibis();
		cuenta.textContent = `(${todos.length} de 10)`;
		lista.replaceChildren(
			...(todos.length ? todos.map(ganador) : [el('li', 'rounded-lg bg-crema-oscuro p-4 text-center text-sm text-tinta-suave', 'Aún no lo ha ganado nadie.')]),
		);
	}

	return { pintar };
}
