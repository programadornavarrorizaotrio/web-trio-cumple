// Skins del admin: cómo va cada invitado en un reto de un día especial (las 12 moscas de Año Nuevo…) y qué le falta.
// El marcado, en Admin.astro (<details data-reto-admin="<reto>">).
import * as admin from './datos';
import type { RetoAdmin } from './datos';
import { RETOS, type RetoId } from '../cromos/retos';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase = '', texto?: string) {
	const e = document.createElement(tag);
	if (clase) e.className = clase;
	if (texto !== undefined) e.textContent = texto;
	return e;
}

const hora = (iso: string) => new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Lo que le falta, agrupado: «estanco-1, estanco-2, fotos-1» → «Estanco ×2 · Fotos» */
function agrupar(piezas: string[]) {
	const por = new Map<string, number>();
	for (const p of piezas) {
		const grupo = p.replace(/-\d+$/, '');
		por.set(grupo, (por.get(grupo) ?? 0) + 1);
	}
	return [...por].map(([g, n]) => `${mayuscula(g)}${n > 1 ? ` ×${n}` : ''}`).join(' · ');
}

export function montarRetoAdmin(raiz: HTMLElement, reto: RetoId) {
	const caja = raiz.querySelector<HTMLElement>(`[data-reto-admin="${reto}"]`)!;
	const cabecera = caja.querySelector<HTMLElement>('[data-cabecera]')!;
	const lista = caja.querySelector<HTMLElement>('[data-reto-lista]')!;
	const resto = caja.querySelector<HTMLElement>('[data-reto-resto]')!;
	const piezas = RETOS[reto].piezas;

	function fila(p: RetoAdmin) {
		const hechas = p.hechas.filter((c) => piezas.includes(c));
		const faltan = piezas.filter((c) => !hechas.includes(c));
		const li = el('li', 'py-3');
		const arriba = el('div', 'flex items-baseline gap-2');
		const nombre = p.apodo && p.apodo !== p.nombre ? `${p.nombre} (${p.apodo})` : p.nombre;
		arriba.append(
			el('p', 'min-w-0 flex-1 truncate font-bold', `${p.premio ? '🏅 ' : ''}${nombre}`),
			el('p', `shrink-0 text-sm font-black tabular-nums ${faltan.length ? 'text-granate' : 'text-[#2e7d5b]'}`, `${hechas.length}/${piezas.length}`),
		);
		// Una casilla por pieza: llenas las que tiene
		const barra = el('div', 'mt-1.5 flex gap-1');
		for (const c of piezas) {
			const casilla = el('span', `h-2 flex-1 rounded-full ${hechas.includes(c) ? 'bg-granate' : 'bg-crema-oscuro'}`);
			casilla.title = c;
			barra.append(casilla);
		}
		li.append(
			arriba,
			barra,
			el(
				'p',
				'mt-1.5 text-xs text-tinta-suave',
				faltan.length
					? `Le falta: ${agrupar(faltan)}`
					: `Todas${p.ultima ? ` · la última, ${hora(p.ultima)}` : ''}${p.premio ? ' · tiene el premio' : ''}`,
			),
		);
		return li;
	}

	/** Si falla (la base aún no lo tiene), solo se queda sin este bloque: el resto de Skins sigue */
	async function pintar() {
		let todos: RetoAdmin[];
		try {
			todos = await admin.retos(reto);
		} catch (e) {
			cabecera.textContent = admin.mensajeError(e);
			return;
		}
		const empezados = todos.filter((p) => p.hechas.length > 0);
		const completos = empezados.filter((p) => p.hechas.length >= piezas.length).length;
		// Un reto de una sola pieza (los 67 brindis) es de sí o no: solo quién ha llegado
		const unaPieza = piezas.length === 1;
		cabecera.textContent = unaPieza ? `${completos} ${completos === 1 ? 'ha llegado' : 'han llegado'}` : `${empezados.length} han encontrado alguna · ${completos} todas`;
		lista.replaceChildren(
			...(empezados.length
				? empezados.map(fila)
				: [el('li', 'py-3 text-center text-sm text-tinta-suave', unaPieza ? 'Aún no ha llegado nadie.' : 'Aún no ha encontrado ninguna nadie.')]),
		);
		const nada = unaPieza ? [] : todos.filter((p) => p.hechas.length === 0);
		resto.hidden = nada.length === 0;
		resto.textContent = nada.length
			? `Sin ninguna (${nada.length}): ${nada.map((p) => (p.apodo && p.apodo !== p.nombre ? p.apodo : p.nombre)).join(', ')}.`
			: '';
	}

	return { pintar };
}
