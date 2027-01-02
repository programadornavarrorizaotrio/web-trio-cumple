// Lógica de «Skins de Enrique» y «Reversos de carta» de /admin → Skins (el marcado, en AdminPersonalizables.astro). Mientras no
// se abran a todos no se reparte ninguna: en gris, quién la tendría ya. Cuando se abran, las mismas listas dicen quién la tiene.
import * as admin from './datos';
import type { CosaAdmin, PersonalizablesAdmin } from './datos';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase = '', texto?: string) {
	const e = document.createElement(tag);
	if (clase) e.className = clase;
	if (texto !== undefined) e.textContent = texto;
	return e;
}
type Progreso = CosaAdmin['quienes'][number];
const personas = (n: number) => (n === 1 ? '1 persona' : `${n} personas`);
const nombreDe = (g: { nombre: string; apodo: string | null }) => (g.apodo && g.apodo !== g.nombre ? `${g.nombre} (${g.apodo})` : g.nombre);
const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });

/** Cuánto lleva, de 0 a 1 */
const parte = (c: CosaAdmin, q?: Progreso) => c.requisitos.reduce((s, r, i) => s + Math.min(1, (q?.lleva[i] ?? 0) / r.meta), 0) / c.requisitos.length;
/** «7 de 10 insultos» o, si pide varias cosas, «le falta: carta Reyes» */
function falta(c: CosaAdmin, q?: Progreso) {
	if (c.requisitos.length === 1) {
		const [r] = c.requisitos;
		return r.meta === 1 ? `Le falta: ${r.que}` : `${q?.lleva[0] ?? 0} de ${r.meta} ${r.que}`;
	}
	return `Le falta: ${c.requisitos.filter((r, i) => (q?.lleva[i] ?? 0) < r.meta).map((r) => r.que).join(', ')}`;
}
/** Por qué todavía no la puede tener nadie, o null */
function cerrada(c: CosaAdmin) {
	if (!c.listo) return 'Todavía no se puede conseguir';
	return c.desde && new Date(c.desde) > new Date() ? `Se da desde el ${fecha(c.desde)}` : null;
}

export function montarPersonalizables(raiz: HTMLElement) {
	const cajas = [...raiz.querySelectorAll<HTMLElement>('[data-personalizables]')];
	let datos: PersonalizablesAdmin = { abierto: false, gente: [], cosas: [] };
	// Las skins y los reversos se abren por separado
	const abierta = (tipo: CosaAdmin['tipo']) => (tipo === 'reverso' ? !!datos.reversos : datos.abierto);
	/** Las imágenes, por tipo e id. Las que aún no están dibujadas no salen */
	const imagenes = new Map<string, string>();
	/** Las filas abiertas, para que sigan así al repintar */
	const abiertas = new Set<string>();

	const muestra = (c: CosaAdmin, gris: boolean) => {
		const caja = el('span', `ad-muestra-skin ${gris ? 'ad-gris' : ''}`);
		const src = imagenes.get(`${c.tipo} ${c.id}`);
		if (src) caja.append(Object.assign(new Image(), { src, alt: '', loading: 'lazy' }));
		else caja.textContent = 'Falta imagen';
		return caja;
	};
	const barra = (n: number) => {
		const b = el('span', 'ad-barra mt-1');
		const i = el('i');
		i.style.width = `${Math.round(n * 100)}%`;
		b.append(i);
		return b;
	};
	const deTipo = (tipo: string) => datos.cosas.filter((c) => c.tipo === tipo);

	/** Una skin: cómo se consigue, quién la tiene (o la tendría) y a los demás, cuánto les falta */
	function detalle(c: CosaAdmin, ver: (id: string) => void) {
		const caja = el('div', 'space-y-3 pb-3');
		caja.append(el('p', 'text-sm', c.condicion + '.'));
		const nota = cerrada(c);
		if (nota) caja.append(el('p', 'text-xs font-bold text-granate', nota + '.'));

		const gente = new Map(datos.gente.map((g) => [g.id, g]));
		const suyas = c.quienes.filter((q) => q.cumple && gente.has(q.invitado));
		const boton = (id: string, clase: string) => {
			const b = el('button', clase, nombreDe(gente.get(id)!));
			b.type = 'button';
			b.addEventListener('click', () => ver(id));
			return b;
		};
		if (suyas.length) {
			const bloque = el('div');
			bloque.append(el('h5', 'text-xs font-black text-tinta-suave', abierta(c.tipo) ? `La tienen (${suyas.length})` : `La tendrían (${suyas.length})`));
			const chips = el('ul', 'mt-1 flex flex-wrap gap-1');
			for (const q of suyas) {
				const li = el('li');
				const b = boton(q.invitado, `rounded-full px-2.5 py-1 text-xs font-bold ${q.en ? 'bg-crema-oscuro' : 'ad-tendria'}`);
				if (q.en) b.title = `Desde el ${fecha(q.en)}`;
				li.append(b);
				chips.append(li);
			}
			bloque.append(chips);
			caja.append(bloque);
		}

		const progreso = new Map(c.quienes.map((q) => [q.invitado, q]));
		const faltan = datos.gente.filter((g) => !progreso.get(g.id)?.cumple).sort((a, b) => parte(c, progreso.get(b.id)) - parte(c, progreso.get(a.id)) || a.nombre.localeCompare(b.nombre, 'es'));
		// Los que ya han empezado, uno a uno; los que no, juntos
		const empezado = faltan.filter((g) => progreso.has(g.id));
		const sinEmpezar = faltan.filter((g) => !progreso.has(g.id));
		if (empezado.length) {
			const bloque = el('div');
			bloque.append(el('h5', 'text-xs font-black text-tinta-suave', `Les falta un poco (${empezado.length})`));
			const lista = el('ul', 'mt-1 space-y-2');
			const fila = (g: (typeof faltan)[number]) => {
				const li = el('li', 'text-sm');
				const q = progreso.get(g.id);
				li.append(boton(g.id, 'block max-w-full truncate text-left font-bold'), el('span', 'block text-xs text-tinta-suave', falta(c, q)), barra(parte(c, q)));
				return li;
			};
			lista.append(...empezado.slice(0, 8).map(fila));
			if (empezado.length > 8) {
				const li = el('li');
				const mas = el('button', 'py-2 text-xs font-bold text-granate underline underline-offset-2', `Ver ${empezado.length - 8} más`);
				mas.type = 'button';
				mas.addEventListener('click', () => li.replaceWith(...empezado.slice(8).map(fila)));
				li.append(mas);
				lista.append(li);
			}
			bloque.append(lista);
			caja.append(bloque);
		}
		if (sinEmpezar.length) {
			const bloque = el('details', 'ad-fila');
			bloque.append(el('summary', 'cursor-pointer list-none py-1 text-xs font-bold text-granate underline underline-offset-2', `${personas(sinEmpezar.length)} sin empezar`), el('p', 'text-xs text-tinta-suave', sinEmpezar.map(nombreDe).join(', ')));
			caja.append(bloque);
		}
		return caja;
	}

	function pintarCaja(caja: HTMLElement) {
		const $ = <T extends HTMLElement = HTMLElement>(s: string) => caja.querySelector<T>(s)!;
		const cosas = deTipo(caja.dataset.personalizables!);
		const selector = $<HTMLSelectElement>('[data-persona]');
		const tipo = caja.dataset.personalizables as CosaAdmin['tipo'];
		const que = tipo === 'enrique' ? 'skins' : 'reversos';
		const deLaPersona = (id: string) => cosas.filter((c) => c.quienes.some((q) => q.invitado === id && q.cumple)).length;
		if (!cosas.length) {
			$('[data-cabecera]').textContent = 'Falta cargarlas en la base de datos';
			$('[data-pz-aviso]').textContent = 'Hay que ejecutar personalizar.sql en Supabase.';
			$('label').hidden = true;
			return;
		}
		$('label').hidden = false;
		const dadas = cosas.reduce((n, c) => n + c.quienes.filter((q) => q.cumple).length, 0);
		$('[data-cabecera]').textContent = `${cosas.length} ${que} · ${abierta(tipo) ? `${dadas} conseguidas` : `aún no las tiene nadie · ya habría ${dadas} ganadas`}`;
		$('[data-pz-aviso]').textContent = abierta(tipo)
			? 'Sin contar a los admins, que lo tienen todo. Toca una para ver quién la tiene y cuánto le falta a los demás.'
			: 'Los invitados siguen viendo «???». En gris, quién la tendría ya si se abrieran hoy. Sin contar a los admins. Toca una para ver quién la tendría y cuánto le falta a los demás.';

		const elegida = selector.value;
		selector.replaceChildren(new Option('Toda la gente', ''), ...datos.gente.map((g) => new Option(`${nombreDe(g)} · ${deLaPersona(g.id)}`, g.id)));
		selector.value = datos.gente.some((g) => g.id === elegida) ? elegida : '';
		selector.onchange = () => pintarCaja(caja);
		const ver = (id: string) => {
			selector.value = id;
			pintarCaja(caja);
			selector.scrollIntoView({ block: 'center', behavior: 'smooth' });
		};

		const persona = selector.value;
		const resumen = $('[data-resumen]');
		resumen.hidden = !persona;
		if (persona) {
			const n = deLaPersona(persona);
			resumen.textContent = `${abierta(tipo) ? 'Tiene' : 'Tendría'} ${n} de ${cosas.length}. Le quedan ${cosas.length - n} por desbloquear.`;
			$('[data-lista]').replaceChildren(...cosas.map((c) => ({ c, q: c.quienes.find((q) => q.invitado === persona) })).sort((a, b) => Number(b.q?.cumple ?? false) - Number(a.q?.cumple ?? false) || Number(!!cerrada(a.c)) - Number(!!cerrada(b.c)) || parte(b.c, b.q) - parte(a.c, a.q)).map(({ c, q }) => {
				const li = el('li', 'flex items-center gap-3 py-2');
				const textos = el('div', 'min-w-0 flex-1');
				textos.append(el('p', 'text-sm font-bold', c.nombre));
				if (q?.cumple) textos.append(el('p', 'text-xs font-bold text-tinta-suave', q.en ? `✓ La tiene desde el ${fecha(q.en)}` : '✓ La tendría ya'));
				else {
					textos.append(el('p', 'text-xs text-tinta-suave', cerrada(c) ?? falta(c, q)));
					if (!cerrada(c) || q) textos.append(barra(parte(c, q)));
				}
				li.append(muestra(c, !q?.en), textos);
				return li;
			}));
			return;
		}
		$('[data-lista]').replaceChildren(
			...cosas.map((c) => {
				const n = c.quienes.filter((q) => q.cumple).length;
				const clave = `${c.tipo} ${c.id}`;
				const li = el('li');
				const fila = el('details', 'ad-fila');
				const resumenFila = el('summary', 'flex cursor-pointer list-none items-center gap-3 py-2');
				const textos = el('span', 'min-w-0 flex-1');
				textos.append(el('span', 'block text-sm font-bold', c.nombre), el('span', 'block text-xs text-tinta-suave', n ? `${abierta(tipo) ? (n === 1 ? 'La tiene' : 'La tienen') : n === 1 ? 'La tendría' : 'La tendrían'} ${personas(n)}` : (cerrada(c) ?? 'Nadie todavía')));
				const flecha = el('span', 'ad-flecha text-tinta-suave', '›');
				flecha.setAttribute('aria-hidden', 'true');
				resumenFila.append(muestra(c, !abierta(tipo) || !n), textos, flecha);
				fila.append(resumenFila);
				const abrir = () => fila.childElementCount === 1 && fila.append(detalle(c, ver));
				if (abiertas.has(clave)) {
					fila.open = true;
					abrir();
				}
				fila.addEventListener('toggle', () => {
					if (fila.open) {
						abiertas.add(clave);
						abrir();
					} else abiertas.delete(clave);
				});
				li.append(fila);
				return li;
			}),
		);
	}

	async function cargarImagenes() {
		if (imagenes.size) return;
		const [{ ropa }, { REVERSOS, imagenReverso }] = await Promise.all([import('../personalizar/secreto'), import('../personalizar/reversos')]);
		for (const r of REVERSOS) imagenes.set(`reverso ${r.id}`, imagenReverso(r) ?? '');
		for (const t of (await ropa()).trajes) imagenes.set(`enrique ${t.id}`, t.mini);
	}

	return {
		async pintar() {
			try {
				// Sin las imágenes, las listas salen igual
				const [nuevos] = await Promise.all([admin.personalizables(), cargarImagenes().catch(() => {})]);
				datos = nuevos;
				cajas.forEach(pintarCaja);
			} catch (e) {
				// Si la base va por detrás de la web, que el resto de la pestaña se vea
				for (const c of cajas) c.querySelector('[data-cabecera]')!.textContent = 'No se ha podido cargar. ¿Falta ejecutar personalizar.sql en Supabase?';
				if (e instanceof Error && e.message === 'sesion') throw e;
			}
		},
	};
}
