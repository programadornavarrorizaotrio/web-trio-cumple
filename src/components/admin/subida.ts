// Skins del admin: la Subida a La Santa (7 de enero). Por qué km va cada uno, quién ha llegado arriba y su mejor
// mantellina, con la receta (el marcado, en Admin.astro).
import * as admin from './datos';
import type { SubidaAdmin } from './datos';
import { KM, NOTA_CARTA } from '../cromos/santaEulalia';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase = '', texto?: string) {
	const e = document.createElement(tag);
	if (clase) e.className = clase;
	if (texto !== undefined) e.textContent = texto;
	return e;
}

const hora = (iso: string) => new Date(iso).toLocaleString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });
const sinTildes = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function montarSubidaAdmin(raiz: HTMLElement) {
	const caja = raiz.querySelector<HTMLElement>('[data-subida-admin]')!;
	const cabecera = caja.querySelector<HTMLElement>('[data-cabecera]')!;
	const lista = caja.querySelector<HTMLElement>('[data-subida-lista]')!;
	const buscar = caja.querySelector<HTMLInputElement>('[data-subida-buscar]')!;
	let todos: SubidaAdmin[] = [];

	function fila(p: SubidaAdmin) {
		const arriba = p.km >= KM;
		const carta = (p.mantellina ?? 0) >= NOTA_CARTA;
		const li = el('li', 'py-3');
		const linea = el('div', 'flex items-baseline gap-2');
		const nombre = p.apodo && p.apodo !== p.nombre ? `${p.nombre} (${p.apodo})` : p.nombre;
		linea.append(
			el('p', 'min-w-0 flex-1 truncate font-bold', `${carta ? '🃏 ' : arriba ? '⛪ ' : ''}${nombre}`),
			el('p', `shrink-0 text-sm font-black tabular-nums ${arriba ? 'text-[#2e7d5b]' : 'text-granate'}`, `${p.km}/${KM} km`),
		);
		// Una casilla por km
		const barra = el('div', 'mt-1.5 flex gap-1');
		for (let k = 1; k <= KM; k++) barra.append(el('span', `h-2 flex-1 rounded-full ${k <= p.km ? 'bg-granate' : 'bg-crema-oscuro'}`));
		const detalle: string[] = [arriba && p.llegado ? `Arriba a las ${hora(p.llegado)}` : `Último km a las ${hora(p.actualizado)}`];
		if (p.mantellina !== null) {
			const r = p.receta;
			const receta = r ? ` · 💧${r.agua} 🍋${r.limon} 🍯${r.miel} 🌿${r.anis}${r.hielo ? ' 🧊' : ''}` : '';
			const veces = p.intentos && p.intentos > 1 ? ` en ${p.intentos} intentos` : '';
			detalle.push(`Mantellina: ${p.mantellina}${veces}${receta}`);
		} else if (arriba) detalle.push('Sin mantellina todavía');
		li.append(linea, barra, el('p', 'mt-1.5 text-xs text-tinta-suave', detalle.join(' · ')));
		return li;
	}

	function pintarLista() {
		const q = sinTildes(buscar.value.trim());
		const vistos = q ? todos.filter((p) => sinTildes(`${p.nombre} ${p.apodo ?? ''}`).includes(q)) : todos;
		lista.replaceChildren(
			...(vistos.length
				? vistos.map(fila)
				: [el('li', 'py-3 text-center text-sm text-tinta-suave', q ? 'Nadie con ese nombre ha subido.' : 'Aún no ha subido nadie.')]),
		);
	}
	buscar.addEventListener('input', pintarLista);

	/** Si falla (la base aún no lo tiene), solo se queda sin este bloque: el resto de Skins sigue */
	async function pintar() {
		try {
			todos = await admin.subida();
		} catch (e) {
			cabecera.textContent = admin.mensajeError(e);
			return;
		}
		const arriba = todos.filter((p) => p.km >= KM).length;
		const cartas = todos.filter((p) => (p.mantellina ?? 0) >= NOTA_CARTA).length;
		cabecera.textContent = `${todos.length} han subido algo · ${arriba} arriba · ${cartas} con la carta`;
		pintarLista();
	}

	return { pintar };
}
