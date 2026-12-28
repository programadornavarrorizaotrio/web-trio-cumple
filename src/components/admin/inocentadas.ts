// Skins del admin: cuántas inocentadas lleva cada invitado y cuáles le faltan (el marcado, en Admin.astro).
import * as admin from './datos';
import type { InocentadasAdmin } from './datos';
import { NOMBRES_INOCENTADAS, TODAS, type InocentadaId } from '../cromos/inocentadas';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase = '', texto?: string) {
	const e = document.createElement(tag);
	if (clase) e.className = clase;
	if (texto !== undefined) e.textContent = texto;
	return e;
}

const hora = (iso: string) => new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function montarInocentadasAdmin(raiz: HTMLElement) {
	const caja = raiz.querySelector<HTMLElement>('[data-inocentadas-admin]')!;
	const cabecera = caja.querySelector<HTMLElement>('[data-cabecera]')!;
	const lista = caja.querySelector<HTMLElement>('[data-inocentadas-lista]')!;
	const resto = caja.querySelector<HTMLElement>('[data-inocentadas-resto]')!;

	function fila(p: InocentadasAdmin) {
		const hechas = p.hechas.filter((c): c is InocentadaId => c in NOMBRES_INOCENTADAS);
		const faltan = TODAS.filter((c) => !hechas.includes(c));
		const li = el('li', 'py-3');
		const arriba = el('div', 'flex items-baseline gap-2');
		const nombre = p.apodo && p.apodo !== p.nombre ? `${p.nombre} (${p.apodo})` : p.nombre;
		arriba.append(
			el('p', 'min-w-0 flex-1 truncate font-bold', `${p.pegatina ? '🏅 ' : ''}${nombre}`),
			el('p', `shrink-0 text-sm font-black tabular-nums ${faltan.length ? 'text-granate' : 'text-[#2e7d5b]'}`, `${hechas.length}/${TODAS.length}`),
		);
		// Una casilla por inocentada: llena las que tiene
		const barra = el('div', 'mt-1.5 flex gap-1');
		for (const c of TODAS) {
			const tiene = hechas.includes(c);
			const casilla = el('span', `h-2 flex-1 rounded-full ${tiene ? 'bg-granate' : 'bg-crema-oscuro'}`);
			casilla.title = NOMBRES_INOCENTADAS[c];
			barra.append(casilla);
		}
		li.append(arriba, barra);
		li.append(
			el(
				'p',
				'mt-1.5 text-xs text-tinta-suave',
				faltan.length
					? `Le falta: ${faltan.map((c) => NOMBRES_INOCENTADAS[c]).join(' · ')}`
					: `Todas${p.ultima ? ` · la última, ${hora(p.ultima)}` : ''}${p.pegatina ? ' · tiene la pegatina' : ''}`,
			),
		);
		return li;
	}

	/** Si falla (la base aún no lo tiene), solo se queda sin este bloque: el resto de Skins sigue */
	async function pintar() {
		let todos: InocentadasAdmin[];
		try {
			todos = await admin.inocentadas();
		} catch (e) {
			cabecera.textContent = admin.mensajeError(e);
			return;
		}
		const empezados = todos.filter((p) => p.hechas.length > 0);
		const completos = empezados.filter((p) => p.hechas.length >= TODAS.length).length;
		cabecera.textContent = `${empezados.length} han caído en alguna · ${completos} en todas`;
		lista.replaceChildren(
			...(empezados.length ? empezados.map(fila) : [el('li', 'py-3 text-center text-sm text-tinta-suave', 'Aún no ha caído nadie.')]),
		);
		const nada = todos.filter((p) => p.hechas.length === 0);
		resto.hidden = nada.length === 0;
		resto.textContent = nada.length
			? `Sin ninguna (${nada.length}): ${nada.map((p) => (p.apodo && p.apodo !== p.nombre ? p.apodo : p.nombre)).join(', ')}.`
			: '';
	}

	return { pintar };
}
