// Lógica de «Regalos de Reyes» del admin (el marcado está en AdminRegalos.astro). Organizado como Skins: buscar a una
// persona y ver todo lo suyo; debajo, bloques plegables (por persona, carbón de Enrique y todos los regalos).
import * as admin from './datos';
import type { CarbonEnriqueAdmin, InvitadoAdmin, RegaloAdmin } from './datos';

interface Ayudas {
	/** Ejecuta algo con el botón bloqueado y avisa del resultado */
	accion: (boton: HTMLButtonElement | null, hacer: () => Promise<string | void>) => Promise<void>;
}

type Persona = { id: string; nombre: string; apodo: string | null };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase = '', texto?: string) {
	const e = document.createElement(tag);
	if (clase) e.className = clase;
	if (texto !== undefined) e.textContent = texto;
	return e;
}

const fecha = (iso: string) => new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const nombre = (p: { nombre: string; apodo: string | null }) => (p.apodo && p.apodo !== p.nombre ? `${p.nombre} (${p.apodo})` : p.nombre);
const corto = (p: { nombre: string; apodo: string | null }) => p.apodo || p.nombre;
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const sinTildes = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const BOTON = 'shrink-0 rounded-full border-2 border-granate/20 px-3 py-2 text-xs font-bold text-granate active:bg-amarillo-claro disabled:opacity-40';
const VACIO = 'py-2 text-sm text-tinta-suave';
const H4 = 'text-sm font-black uppercase tracking-wider text-granate';

function etiqueta(texto: string, fuerte = false) {
	return el(
		'span',
		`shrink-0 rounded-full px-2 py-0.5 text-[0.7rem] font-bold ${fuerte ? 'bg-amarillo text-granate-oscuro' : 'bg-crema-oscuro text-tinta-suave'}`,
		texto,
	);
}

/** Los que se dejaron juntos (mismo remitente, hora y mensaje) van en un solo bloque */
function agrupar(lista: RegaloAdmin[]) {
	const grupos: RegaloAdmin[][] = [];
	for (const r of lista) {
		const ultimo = grupos.at(-1)?.[0];
		if (ultimo && ultimo.creado === r.creado && ultimo.de.id === r.de.id && ultimo.mensaje === r.mensaje && ultimo.carbon === r.carbon) grupos.at(-1)!.push(r);
		else grupos.push([r]);
	}
	return grupos;
}

interface Ficha {
	persona: Persona;
	recibidos: RegaloAdmin[];
	enviados: RegaloAdmin[];
	enrique: CarbonEnriqueAdmin | null;
}

export function montarRegalosAdmin(raiz: HTMLElement, { accion }: Ayudas) {
	const vista = raiz.querySelector<HTMLElement>('[data-vista="regalos"]')!;
	const cuenta = vista.querySelector<HTMLElement>('[data-cuenta-regalos]')!;
	const resumen = vista.querySelector<HTMLElement>('[data-resumen-regalos]')!;
	const cajaBuscar = vista.querySelector<HTMLElement>('[data-buscar-regalos]')!;
	const buscador = cajaBuscar.querySelector<HTMLInputElement>('[data-buscar]')!;
	const sugerencias = cajaBuscar.querySelector<HTMLElement>('[data-sugerencias]')!;
	const fichaCaja = cajaBuscar.querySelector<HTMLElement>('[data-regalos-ficha]')!;
	const bloquePersonas = vista.querySelector<HTMLElement>('[data-bloque-personas]')!;
	const bloqueEnrique = vista.querySelector<HTMLElement>('[data-bloque-enrique]')!;
	const bloqueTodos = vista.querySelector<HTMLElement>('[data-bloque-todos]')!;

	let todos: RegaloAdmin[] = [];
	let enrique: CarbonEnriqueAdmin[] = [];
	let gente: Persona[] = [];
	let fichas = new Map<string, Ficha>();
	let vistaId: string | null = null;
	let filtro: 'todos' | 'carbon' | 'nada' | 'sin-enviar' = 'todos';

	function cifra(n: number, que: string) {
		const c = el('div', 'rounded-lg bg-white p-2 text-center shadow-chapa');
		c.append(el('p', 'text-2xl font-black text-granate', String(n)), el('p', 'text-[0.7rem] font-bold leading-tight text-tinta-suave', que));
		return c;
	}

	/** Cruza regalos, carbón de Enrique y los registrados: una ficha por persona */
	function cruzar() {
		fichas = new Map();
		const ficha = (p: Persona) => {
			let f = fichas.get(p.id);
			if (!f) fichas.set(p.id, (f = { persona: p, recibidos: [], enviados: [], enrique: null }));
			return f;
		};
		for (const p of gente) ficha(p);
		for (const r of todos) {
			ficha(r.para).recibidos.push(r);
			ficha(r.de).enviados.push(r);
		}
		for (const c of enrique) ficha(c).enrique = c;
	}

	const buenos = (f: Ficha) => f.recibidos.filter((r) => !r.carbon).length;
	const carbones = (f: Ficha) => f.recibidos.filter((r) => r.carbon).length + (f.enrique ? 1 : 0);

	function verPersona(id: string, subir = false) {
		const f = fichas.get(id);
		if (!f) return;
		vistaId = id;
		buscador.value = nombre(f.persona);
		sugerencias.replaceChildren();
		pintarFicha();
		if (subir) cajaBuscar.scrollIntoView({ block: 'start', behavior: 'smooth' });
	}

	buscador.addEventListener('input', () => {
		const q = sinTildes(buscador.value.trim());
		if (!q) return sugerencias.replaceChildren();
		const encontrados = [...fichas.values()].filter((f) => sinTildes(`${f.persona.nombre} ${f.persona.apodo ?? ''}`).includes(q)).slice(0, 6);
		sugerencias.replaceChildren(
			...(encontrados.length
				? encontrados.map((f) => {
						const li = el('li');
						const b = el('button', 'block w-full py-2 text-left text-sm font-bold active:bg-crema-oscuro', nombre(f.persona));
						b.type = 'button';
						b.addEventListener('click', () => verPersona(f.persona.id));
						li.append(b);
						return li;
					})
				: [el('li', VACIO, 'No hay nadie registrado con ese nombre.')]),
		);
	});

	/** Un nombre que, al tocarlo, abre su ficha */
	function enlace(p: Persona) {
		const b = el('button', 'font-bold underline decoration-granate/30 underline-offset-2', corto(p));
		b.type = 'button';
		b.addEventListener('click', () => verPersona(p.id, true));
		return b;
	}

	function pintarFicha() {
		const f = vistaId ? fichas.get(vistaId) : null;
		fichaCaja.hidden = !f;
		if (!f) return fichaCaja.replaceChildren();
		const cab = el('div');
		cab.append(el('p', 'text-xl font-black leading-tight text-granate', nombre(f.persona)));
		const chips = el('div', 'mt-2 flex flex-wrap gap-1.5');
		chips.append(
			etiqueta(`🎁 ${plural(buenos(f), 'regalo', 'regalos')}`),
			etiqueta(`🪨 ${plural(carbones(f), 'carbón', 'carbones')}`),
			etiqueta(`📤 ${plural(f.enviados.length, 'enviado', 'enviados')}`),
			f.enrique ? etiqueta(f.enrique.abierto ? '🐸 Carbón de Enrique ✓ pegatina' : '🐸 Carbón de Enrique (sin abrir)', !!f.enrique.abierto) : etiqueta('🐸 Sin carbón de Enrique'),
		);
		cab.append(chips);

		// Lo que le han dejado
		const rec = el('div');
		rec.append(el('h4', H4, `Le han dejado · ${f.recibidos.length + (f.enrique ? 1 : 0)}`));
		const ulR = el('ul', 'mt-1 divide-y-2 divide-crema-oscuro');
		for (const r of f.recibidos) {
			const li = el('li', 'py-2 text-sm');
			const linea = el('p', 'flex items-start gap-2');
			const t = el('span', 'min-w-0 flex-1 leading-tight');
			t.append(`${r.carbon ? '🪨 Carbón' : '🎁 Regalo'} de `, enlace(r.de), r.anonimo ? ' · 🤫 anónimo' : '');
			linea.append(t, etiqueta(r.abierto ? 'Abierto' : 'Sin abrir', !!r.abierto));
			li.append(linea, el('p', 'mt-1 whitespace-pre-line break-words text-tinta-suave', `«${r.mensaje}»`), el('p', 'mt-0.5 text-[0.7rem] text-tinta-suave', fecha(r.creado)));
			ulR.append(li);
		}
		if (f.enrique) {
			const li = el('li', 'py-2 text-sm');
			const linea = el('p', 'flex items-start gap-2');
			linea.append(
				el('span', 'min-w-0 flex-1 leading-tight', '🪨 Carbón de Enrique, paje real (lo tiró 3 veces del nenúfar)'),
				etiqueta(f.enrique.abierto ? '✓ Pegatina' : 'Sin abrir', !!f.enrique.abierto),
			);
			li.append(linea, el('p', 'mt-0.5 text-[0.7rem] text-tinta-suave', fecha(f.enrique.dejado)));
			ulR.append(li);
		}
		if (!ulR.childElementCount) ulR.append(el('li', VACIO, 'Nada todavía.'));
		rec.append(ulR);

		// Lo que ha dejado
		const env = el('div');
		env.append(el('h4', H4, `Ha dejado · ${f.enviados.length}`));
		const ulE = el('ul', 'mt-1 divide-y-2 divide-crema-oscuro');
		for (const g of agrupar(f.enviados)) {
			const r = g[0];
			const li = el('li', 'py-2 text-sm');
			const t = el('p', 'leading-tight');
			t.append(`${r.carbon ? '🪨 Carbón' : '🎁 Regalo'} para `);
			if (g.length > 1) t.append(el('b', '', `${g.length} personas`));
			else t.append(enlace(r.para));
			if (r.anonimo) t.append(' · 🤫 anónimo');
			li.append(t, el('p', 'mt-1 whitespace-pre-line break-words text-tinta-suave', `«${r.mensaje}»`));
			const abiertos = g.filter((x) => x.abierto).length;
			li.append(el('p', 'mt-0.5 text-[0.7rem] text-tinta-suave', `${fecha(r.creado)}${abiertos ? ` · abiertos ${abiertos} de ${g.length}` : ''}`));
			if (g.length > 1) {
				const d = el('details', 'mt-1 text-xs text-tinta-suave');
				const p = el('p', 'mt-1 leading-relaxed');
				g.forEach((x, i) => p.append(i ? ', ' : '', enlace(x.para)));
				d.append(el('summary', 'cursor-pointer font-bold', 'A quién'), p);
				li.append(d);
			}
			ulE.append(li);
		}
		if (!ulE.childElementCount) ulE.append(el('li', VACIO, 'No ha dejado nada todavía.'));
		env.append(ulE);

		fichaCaja.replaceChildren(cab, rec, env);
	}

	function pintarPersonas() {
		const lista = [...fichas.values()];
		const conAlgo = lista.filter((f) => f.recibidos.length || f.enrique).length;
		const top = [...lista].sort((a, b) => b.enviados.length - a.enviados.length)[0];
		bloquePersonas.querySelector('[data-cabecera]')!.textContent = lista.length
			? `${conAlgo} de ${lista.length} tienen algo${top?.enviados.length ? ` · el que más deja, ${corto(top.persona)} (${top.enviados.length})` : ''}`
			: 'Nadie registrado todavía';
		const FILTROS = [
			['todos', 'Todos'],
			['carbon', 'Con carbón'],
			['nada', 'Sin nada'],
			['sin-enviar', 'Sin enviar'],
		] as const;
		bloquePersonas.querySelector('[data-filtro]')!.replaceChildren(
			...FILTROS.map(([f, texto]) => {
				const chip = el('button', 'ad-chip', texto);
				chip.type = 'button';
				chip.setAttribute('aria-pressed', String(filtro === f));
				chip.addEventListener('click', () => {
					filtro = f;
					pintarPersonas();
				});
				return chip;
			}),
		);
		const vistos = lista
			.filter((f) =>
				filtro === 'carbon' ? carbones(f) > 0 : filtro === 'nada' ? !f.recibidos.length && !f.enrique : filtro === 'sin-enviar' ? !f.enviados.length : true,
			)
			.sort((a, b) => b.recibidos.length + (b.enrique ? 1 : 0) - (a.recibidos.length + (a.enrique ? 1 : 0)) || nombre(a.persona).localeCompare(nombre(b.persona), 'es'));
		bloquePersonas.querySelector('[data-por-persona]')!.replaceChildren(
			...(vistos.length
				? vistos.map((f) => {
						const li = el('li');
						const b = el('button', 'ad-fila flex w-full items-center gap-2 py-2 text-left active:bg-crema-oscuro');
						b.type = 'button';
						b.addEventListener('click', () => verPersona(f.persona.id, true));
						b.append(
							el('span', 'min-w-0 flex-1 truncate text-sm font-bold', nombre(f.persona)),
							el('span', 'shrink-0 text-xs font-bold tabular-nums text-granate', `🎁 ${buenos(f)} · 🪨 ${carbones(f)}`),
							el('span', 'w-12 shrink-0 text-right text-xs tabular-nums text-tinta-suave', `📤 ${f.enviados.length}`),
						);
						li.append(b);
						return li;
					})
				: [el('li', VACIO, 'Nadie con ese filtro.')]),
		);
	}

	function pintarEnrique() {
		const abiertos = enrique.filter((c) => c.abierto).length;
		bloqueEnrique.querySelector('[data-cabecera]')!.textContent = enrique.length
			? `${enrique.length} ${enrique.length === 1 ? 'lo tiene' : 'lo tienen'} · ${abiertos} con la pegatina`
			: 'Nadie lo ha conseguido aún';
		bloqueEnrique.querySelector('[data-carbon-enrique]')!.replaceChildren(
			...(enrique.length
				? enrique.map((c) => {
						const li = el('li');
						const b = el('button', 'ad-fila flex w-full items-center gap-2 py-2 text-left active:bg-crema-oscuro');
						b.type = 'button';
						b.addEventListener('click', () => verPersona(c.id, true));
						const t = el('span', 'min-w-0 flex-1');
						t.append(el('span', 'block truncate text-sm font-bold', nombre(c)), el('span', 'block text-xs text-tinta-suave', `Lo tiró el ${fecha(c.dejado)}`));
						b.append(t, etiqueta(c.abierto ? '✓ Pegatina' : 'Sin abrir', !!c.abierto));
						li.append(b);
						return li;
					})
				: [el('li', VACIO, 'Nadie ha tirado aún a Enrique tres veces. 🐸')]),
		);
	}

	/** Uno, o los que un cumpleañero dejó a la vez a varios */
	function regalo(grupo: RegaloAdmin[]) {
		const r = grupo[0];
		const varios = grupo.length > 1;
		const para = varios ? `${grupo.length} personas` : corto(r.para);
		const li = el('li', 'rounded-lg bg-crema p-3');
		const t = el('p', 'text-sm font-bold text-granate');
		t.append(`${r.carbon ? '🪨' : '🎁'} `, enlace(r.de), ' → ');
		if (varios) t.append(para);
		else t.append(enlace(r.para));
		if (r.anonimo) t.append(' · 🤫');
		li.append(t, el('p', 'mt-1 whitespace-pre-line break-words text-sm', r.mensaje));
		if (varios) {
			const d = el('details', 'mt-1 text-xs text-tinta-suave');
			const p = el('p', 'mt-1 leading-relaxed');
			grupo.forEach((x, i) => p.append(i ? ', ' : '', enlace(x.para)));
			d.append(el('summary', 'cursor-pointer font-bold', 'A quién'), p);
			li.append(d);
		}
		const abiertos = grupo.filter((g) => g.abierto).length;
		const pie = el('div', 'mt-2 flex items-center gap-2');
		pie.append(
			el(
				'p',
				'min-w-0 flex-1 text-xs text-tinta-suave',
				`${fecha(r.creado)}${varios ? (abiertos ? ` · abiertos ${abiertos} de ${grupo.length}` : '') : r.abierto ? ` · abierto ${fecha(r.abierto)}` : ''}`,
			),
		);
		const borrar = el('button', BOTON, 'Borrar');
		borrar.type = 'button';
		borrar.addEventListener('click', () => {
			if (!confirm(`¿Borrar ${varios ? `los ${grupo.length} regalos` : 'el regalo'} de ${corto(r.de)} a ${para}? No se puede deshacer.`)) return;
			void accion(borrar, async () => {
				for (const g of grupo) await admin.borrarRegalo(g.id);
				await pintar();
				return 'Borrado';
			});
		});
		pie.append(borrar);
		li.append(pie);
		return li;
	}

	function pintarTodos() {
		const grupos = agrupar(todos);
		bloqueTodos.querySelector('[data-cabecera]')!.textContent = todos.length
			? `${todos.length} ${todos.length === 1 ? 'regalo' : 'regalos'} · el último, ${corto(todos[0].de)} (${fecha(todos[0].creado)})`
			: 'Aún no ha regalado nadie';
		bloqueTodos.querySelector('[data-lista-regalos]')!.replaceChildren(...(grupos.length ? grupos.map(regalo) : [el('li', VACIO, 'Aún no ha regalado nadie.')]));
	}

	async function pintar() {
		const [r, c, g] = await Promise.all([
			admin.regalos(),
			admin.carbonEnrique().catch(() => [] as CarbonEnriqueAdmin[]),
			admin.invitados().catch(() => [] as InvitadoAdmin[]),
		]);
		todos = r;
		enrique = c;
		gente = g.filter((p) => p.registrado).map((p) => ({ id: p.id, nombre: p.nombre, apodo: p.apodo }));
		cruzar();
		resumen.replaceChildren(
			cifra(todos.filter((x) => !x.carbon).length, 'regalos 🎁'),
			cifra(todos.filter((x) => x.carbon).length + enrique.length, 'carbones 🪨'),
			cifra(enrique.length, 'carbones de Enrique 🐸'),
		);
		const quienes = new Set(todos.map((x) => x.de.id)).size;
		cuenta.textContent = todos.length ? `(${quienes} ${quienes === 1 ? 'ha regalado' : 'han regalado'})` : '';
		pintarFicha();
		pintarPersonas();
		pintarEnrique();
		pintarTodos();
	}

	return { pintar };
}
