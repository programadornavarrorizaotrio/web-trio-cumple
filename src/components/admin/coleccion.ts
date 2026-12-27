// /admin → Skins: «Quién tiene cada carta» y «Quién tiene cada pegatina». Las dos se pintan igual:
//   · Toda la gente: un chip por carta (o pegatina) para filtrar y, debajo, una línea por cada una que se despliega
//     con sus dueños.
//   · Una persona: toda la colección, con lo que tiene en color y lo que le falta apagado.
// El marcado: un contenedor con [data-persona] (select), [data-filtro], [data-resumen], [data-lista] y, si lo hay,
// [data-cabecera] (el resumen de una línea del bloque plegado).

/** Lo que tienen en común los dueños de una carta y los de una pegatina */
export interface Dueno {
	invitado: string;
	nombre: string;
	apodo: string | null;
	/** Ya se le ha enseñado */
	visto: boolean;
	/** Cuándo la consiguió (ISO) */
	en: string;
}

export interface Opciones<I extends string, Q extends Dueno> {
	/** Nombre de lo que se colecciona, en plural: «cartas», «pegatinas» */
	que: string;
	titulo: (id: I) => string;
	/** La muestra pequeña, con su dibujo */
	muestra: (id: I) => HTMLElement;
	/** La lleva puesta en la carta (★) */
	puesta: (q: Q) => boolean;
	/** Qué pasa con ella, cuando se mira a una persona: «Puesta», «Sin abrir»… */
	estado: (q: Q) => string;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase = '', texto?: string) {
	const e = document.createElement(tag);
	if (clase) e.className = clase;
	if (texto !== undefined) e.textContent = texto;
	return e;
}

const nombreDe = (q: Dueno) => (q.apodo && q.apodo !== q.nombre ? `${q.nombre} (${q.apodo})` : q.nombre);
const fecha = (iso: string) => new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function montarColeccion<I extends string, Q extends Dueno>(caja: HTMLElement, o: Opciones<I, Q>) {
	const $ = <T extends HTMLElement = HTMLElement>(sel: string) => caja.querySelector<T>(sel)!;
	const selector = $<HTMLSelectElement>('[data-persona]');
	let datos: { id: I; cuantos: number; quienes: Q[] }[] = [];
	let filtro: I | null = null;

	selector.addEventListener('change', () => pintarLista());

	function pintarPersonas() {
		// Cada persona que tenga al menos una, por orden alfabético, con cuántas tiene
		const personas = new Map<string, { nombre: string; cuantas: number }>();
		for (const c of datos)
			for (const q of c.quienes) {
				const p = personas.get(q.invitado) ?? { nombre: nombreDe(q), cuantas: 0 };
				p.cuantas++;
				personas.set(q.invitado, p);
			}
		const elegida = selector.value;
		const todas = el('option', '', 'Toda la gente');
		todas.value = '';
		selector.replaceChildren(
			todas,
			...[...personas]
				.sort(([, a], [, b]) => a.nombre.localeCompare(b.nombre, 'es'))
				.map(([id, p]) => {
					const op = el('option', '', `${p.nombre} · ${p.cuantas}`);
					op.value = id;
					return op;
				}),
		);
		// Si sigue teniendo alguna, se queda elegida al recargar
		selector.value = personas.has(elegida) ? elegida : '';
	}

	function pintarLista() {
		const persona = selector.value;
		$('[data-filtro]').hidden = !!persona;
		$('[data-resumen]').hidden = !persona;
		$('[data-lista]').hidden = !!persona;
		$('[data-rejilla]').hidden = !persona;
		if (persona) pintarPersona(persona);
		else pintarTodas();
	}

	function pintarTodas() {
		$('[data-filtro]').replaceChildren(
			...[null, ...datos.map((c) => c.id)].map((id) => {
				const chip = el('button', 'ad-chip', id ? `${o.titulo(id)} · ${datos.find((c) => c.id === id)!.cuantos}` : 'Todas');
				chip.type = 'button';
				chip.setAttribute('aria-pressed', String(filtro === id));
				chip.addEventListener('click', () => {
					filtro = id;
					pintarTodas();
				});
				return chip;
			}),
		);
		$('[data-lista]').replaceChildren(
			...datos
				.filter((c) => !filtro || c.id === filtro)
				.map((c) => {
					// Una línea por carta; al tocarla se despliegan sus dueños
					const li = el('li');
					const fila = el('details', 'ad-fila');
					if (filtro) fila.open = true;
					const resumen = el('summary', 'flex cursor-pointer list-none items-center gap-3 py-2');
					resumen.append(
						o.muestra(c.id),
						el('span', 'min-w-0 flex-1 truncate font-bold', o.titulo(c.id)),
						el('span', 'shrink-0 text-sm font-black tabular-nums text-granate', String(c.cuantos)),
						el('span', 'ad-flecha text-tinta-suave', '›'),
					);
					fila.append(resumen);
					if (!c.quienes.length) fila.append(el('p', 'pb-2 text-sm text-tinta-suave', 'Nadie todavía.'));
					else {
						const nombres = el('ul', 'flex flex-wrap gap-1 pb-3');
						nombres.append(
							...c.quienes.map((q) => {
								// Tocar un nombre lleva a todo lo que tiene esa persona
								const chip = el('button', 'rounded-full bg-crema-oscuro px-2 py-0.5 text-xs font-bold');
								chip.type = 'button';
								chip.title = `Desde el ${fecha(q.en)}`;
								if (!q.visto) chip.append(el('span', 'ad-sin-abrir', '• '));
								chip.append(nombreDe(q));
								if (o.puesta(q)) chip.append(' ★');
								chip.addEventListener('click', () => {
									selector.value = q.invitado;
									pintarLista();
									selector.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
								});
								const item = el('li');
								item.append(chip);
								return item;
							}),
						);
						fila.append(nombres);
					}
					li.append(fila);
					return li;
				}),
		);
	}

	function pintarPersona(persona: string) {
		const suyas = new Map<I, Q>();
		for (const c of datos) {
			const q = c.quienes.find((x) => x.invitado === persona);
			if (q) suyas.set(c.id, q);
		}
		$('[data-resumen]').textContent = `Tiene ${suyas.size} de ${datos.length} ${o.que}.`;
		// Primero las que tiene; las que le faltan, al final y apagadas
		const orden = [...datos.filter((c) => suyas.has(c.id)), ...datos.filter((c) => !suyas.has(c.id))];
		$('[data-rejilla]').replaceChildren(
			...orden.map((c) => {
				const q = suyas.get(c.id);
				const li = el('li', 'ad-pieza flex flex-col items-center gap-1 text-center');
				if (!q) li.classList.add('ad-pieza-falta');
				li.append(o.muestra(c.id), el('span', 'text-xs font-bold leading-tight', o.titulo(c.id)));
				const estado = el('span', 'text-[0.7rem] leading-tight text-tinta-suave', q ? o.estado(q) : 'No la tiene');
				if (q) estado.title = `Desde el ${fecha(q.en)}`;
				li.append(estado);
				return li;
			}),
		);
	}

	return {
		pintar(nuevos: { id: I; cuantos: number; quienes: Q[] }[]) {
			datos = nuevos;
			const cabecera = caja.querySelector('[data-cabecera]');
			if (cabecera) {
				const conseguidas = datos.reduce((n, c) => n + c.cuantos, 0);
				const personas = new Set(datos.flatMap((c) => c.quienes.map((q) => q.invitado))).size;
				cabecera.textContent = `${datos.length} ${o.que} · ${conseguidas} conseguidas entre ${personas} personas`;
			}
			pintarPersonas();
			pintarLista();
		},
	};
}
