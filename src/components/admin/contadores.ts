// Lógica de "Contadores" del admin (el marcado está en AdminContadores.astro): cuántas veces ha hecho cada uno cada cosa.
import * as admin from './datos';
import type { LogroAdmin } from './datos';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase = '', texto?: string) {
	const e = document.createElement(tag);
	if (clase) e.className = clase;
	if (texto !== undefined) e.textContent = texto;
	return e;
}

interface Linea {
	id: string;
	titulo: string;
	/** Cómo se lee la mejor marca */
	marca?: (n: number) => string;
	/** La línea de la que es una parte: enseña también el porcentaje */
	de?: { id: string; que: string };
}

const GRUPOS: { titulo: string; lineas: Linea[] }[] = [
	{
		titulo: 'Por la web',
		lineas: [
			{ id: 'caida', titulo: 'Tirar a Enrique al agua', marca: (n) => `${n} seguidas` },
			{ id: 'baile', titulo: 'Hacer bailar al trío' },
			{ id: 'scratch', titulo: 'Scratch en el tocadiscos', marca: (n) => `${n} s sin parar` },
			{ id: 'insulto', titulo: 'Insultos a enriquIA' },
			{ id: 'ingles', titulo: 'Mensajes a enriquIA en inglés' },
			{ id: 'canciones', titulo: 'Canciones propuestas' },
			{ id: 'sugerencias', titulo: 'Sugerencias' },
			{ id: 'regalos', titulo: 'Regalos de Reyes enviados' },
		],
	},
	{
		titulo: 'Tuenti',
		lineas: [
			{ id: 'tuenti-mensajes', titulo: 'Mensajes escritos' },
			{ id: 'tuenti-fotos', titulo: 'Fotos subidas' },
			{ id: 'tuenti-etiquetas', titulo: 'Etiquetas puestas' },
			{ id: 'tuenti-menciones', titulo: 'Menciones' },
		],
	},
	{
		titulo: 'Juegos',
		lineas: [
			{ id: 'partidas', titulo: 'Partidas de la liga', marca: (n) => `mejor, ${n} LP` },
			{ id: 'perfecta-rana-voladora', titulo: 'La rana voladora, con el máximo' },
			{ id: 'marca-rana-voladora', titulo: 'La rana voladora', marca: (n) => `${n} torres` },
			{ id: 'perfecta-rana-calle', titulo: 'La rana cruza la calle, con el máximo' },
			{ id: 'marca-rana-calle', titulo: 'La rana cruza la calle', marca: (n) => `${n} carriles` },
			{ id: 'perfecta-tira-cana', titulo: 'Tira la caña, con el máximo' },
			{ id: 'marca-tira-cana', titulo: 'Tira la caña', marca: (n) => `${n} perfectas` },
			{ id: 'perfecta-quien-lo-dijo', titulo: '¿Quién lo dijo?, con el máximo' },
			{ id: 'marca-quien-lo-dijo', titulo: '¿Quién lo dijo?', marca: (n) => `${n} aciertos` },
			{ id: 'perfecta-conga-catan', titulo: 'La conga de Catan, con el máximo' },
			{ id: 'marca-conga-catan', titulo: 'La conga de Catan', marca: (n) => `conga de ${n}` },
			{ id: 'perfecta-golpea-rana', titulo: 'Golpea la rana, con el máximo' },
			{ id: 'marca-golpea-rana', titulo: 'Golpea la rana', marca: (n) => `${n} ranas` },
			{ id: 'perfecta-memory-cromos', titulo: 'Memory, con el máximo' },
			{ id: 'marca-memory-cromos', titulo: 'Memory', marca: (n) => `${n} parejas` },
			{ id: 'perfecta-adivina-cromo', titulo: 'Adivina el cromo, con el máximo' },
			{ id: 'marca-adivina-cromo', titulo: 'Adivina el cromo', marca: (n) => `${n} aciertos` },
			{ id: 'wordle-acertados', titulo: 'Wordle acertados' },
			{ id: 'perfecta-wordle-trio', titulo: 'Wordle, con el máximo' },
			{ id: 'diablillo', titulo: 'Veces que les ha salido el diablillo' },
		],
	},
	{
		titulo: 'Casino',
		lineas: [
			{ id: 'ruina', titulo: 'Veces que se han arruinado', marca: (n) => `la mayor, ${n} LP de golpe` },
			{ id: 'blackjack', titulo: 'Manos de blackjack' },
			{ id: 'veintiuno', titulo: 'Manos de 21' },
			{ id: 'crupier-blackjack', titulo: 'Blackjacks del crupier', de: { id: 'blackjack', que: 'manos' } },
			{ id: 'ruleta', titulo: 'Giros de ruleta' },
			{ id: 'ruleta-pleno', titulo: 'Plenos en la ruleta' },
			{ id: 'ruleta-67', titulo: 'El 67 en la ruleta', de: { id: 'ruleta', que: 'giros' } },
			{ id: 'tragaperras', titulo: 'Tiradas de tragaperras' },
			{ id: 'tragaperras-premio', titulo: 'Premios de la tragaperras' },
			{ id: 'tragaperras-gordo', titulo: 'Premio gordo (67-67-67)', marca: (n) => `el mayor, ${n} LP`, de: { id: 'tragaperras', que: 'tiradas' } },
		],
	},
];

const numero = (n: number) => n.toLocaleString('es-ES', { useGrouping: 'always' } as Intl.NumberFormatOptions);
const personas = (n: number) => (n === 1 ? '1 persona' : `${n} personas`);
const suma = (g: LogroAdmin[]) => g.reduce((s, p) => s + p.veces, 0);
/** "Marta (Martita)" si tiene un apodo distinto */
const quien = (p: LogroAdmin) => (p.apodo && p.apodo !== p.nombre ? `${p.nombre} (${p.apodo})` : p.nombre);
const cuando = (iso: string) => new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function montarContadores(raiz: HTMLElement) {
	const vista = raiz.querySelector<HTMLElement>('[data-vista="contadores"]')!;
	const $ = <T extends HTMLElement>(sel: string) => vista.querySelector<T>(sel)!;
	const sinAdmins = $<HTMLInputElement>('[data-cont-sin-admins]');
	let datos: Awaited<ReturnType<typeof admin.contadores>> = { desde: null, logros: {}, mensajes: {} };
	/** Las líneas abiertas, para que sigan así al repintar */
	const abiertas = new Set<string>();

	sinAdmins.addEventListener('change', repintar);

	const gente = (id: string) => (datos.logros[id] ?? []).filter((p) => !(sinAdmins.checked && p.admin));

	/** «5,2 % de 96 manos», si la línea es parte de otra */
	function parte(linea: Linea, veces: number, quienes: LogroAdmin[]) {
		const total = suma(quienes);
		if (!linea.de || !total) return '';
		return `${((100 * veces) / total).toLocaleString('es-ES', { maximumFractionDigits: 1 })} % de ${numero(total)} ${linea.de.que} · `;
	}

	/** Lo que le ha dicho a enriquIA: los tres últimos y, si hay más, un botón para verlos */
	function dichos(p: LogroAdmin, linea: Linea) {
		const suyos = (datos.mensajes?.[linea.id as 'insulto' | 'ingles'] ?? []).filter((m) => m.id === p.id);
		if (!suyos.length) return null;
		const lista = el('ul', 'ml-8 space-y-1 pb-3');
		const frase = (m: (typeof suyos)[number]) => {
			const li = el('li', 'break-words rounded-lg bg-crema px-3 py-1.5 text-sm', `«${m.texto}» `);
			li.append(el('span', 'whitespace-nowrap text-xs text-tinta-suave', cuando(m.en)));
			return li;
		};
		lista.append(...suyos.slice(0, 3).map(frase));
		if (suyos.length > 3) {
			const li = el('li');
			const mas = el('button', 'py-1 text-xs font-bold text-granate underline underline-offset-2', `Ver ${suyos.length - 3} más`);
			mas.type = 'button';
			mas.addEventListener('click', () => li.replaceWith(...suyos.slice(3).map(frase)));
			li.append(mas);
			lista.append(li);
		}
		return lista;
	}

	function fila(p: LogroAdmin, i: number, linea: Linea) {
		const li = el('li');
		const arriba = el('div', 'flex items-center gap-2 py-2 text-sm');
		const centro = el('div', 'min-w-0 flex-1');
		centro.append(el('p', 'truncate font-bold', quien(p)), el('p', 'text-xs text-tinta-suave', `${linea.marca && p.mejor !== null ? `${linea.marca(p.mejor)} · ` : ''}${linea.de ? parte(linea, p.veces, gente(linea.de.id).filter((x) => x.id === p.id)) : ''}${cuando(p.ultima)}`));
		arriba.append(el('span', 'w-6 shrink-0 text-right text-xs font-bold text-tinta-suave', `${i + 1}.`), centro);
		arriba.append(el('span', 'shrink-0 font-black tabular-nums text-granate', numero(p.veces)));
		li.append(arriba, ...[dichos(p, linea)].filter((x) => x !== null));
		return li;
	}

	function pintarLinea(linea: Linea) {
		const suyos = gente(linea.id);
		const caja = el('details', 'ad-plegable');
		caja.open = abiertas.has(linea.id);
		caja.addEventListener('toggle', () => (caja.open ? abiertas.add(linea.id) : abiertas.delete(linea.id)));
		const cabecera = el('summary', 'flex cursor-pointer list-none items-center gap-2 px-4 py-3');
		const textos = el('span', 'min-w-0 flex-1');
		textos.append(
			el('span', 'block text-sm font-bold', linea.titulo),
			el('span', 'block text-xs text-tinta-suave', suyos.length ? `${linea.de ? parte(linea, suma(suyos), gente(linea.de.id)) : ''}${personas(suyos.length)}` : 'Nadie todavía'),
		);
		const flecha = el('span', 'ad-flecha text-tinta-suave', '›');
		flecha.setAttribute('aria-hidden', 'true');
		cabecera.append(textos, el('span', 'shrink-0 text-lg font-black tabular-nums text-granate', numero(suma(suyos))), flecha);
		const lista = el('ul', 'divide-y-2 divide-crema-oscuro px-4 pb-3');
		lista.append(...(suyos.length ? suyos.map((p, i) => fila(p, i, linea)) : [el('li', 'py-2 text-sm text-tinta-suave', 'Nadie todavía.')]));
		caja.append(cabecera, lista);
		return caja;
	}

	function repintar() {
		$('[data-cont-caidas]').textContent = numero(suma(gente('caida')));
		const antes = suma(gente('caida-antes'));
		const desde = datos.desde ? new Date(`${datos.desde}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' }) : null;
		$('[data-cont-antes]').textContent = desde
			? `veces desde el ${desde}${antes ? `. Antes no se contaba, pero fueron al menos ${numero(antes)}.` : '.'}`
			: 'veces. Se empieza a contar con la próxima caída.';
		$('[data-cont-grupos]').replaceChildren(
			...GRUPOS.map((g) => {
				const bloque = el('div');
				const caja = el('div', 'mt-2 divide-y-2 divide-crema-oscuro rounded-xl bg-white shadow-chapa');
				caja.append(...g.lineas.map(pintarLinea));
				bloque.append(el('h4', 'font-black text-granate', g.titulo), caja);
				return bloque;
			}),
		);
	}

	async function pintar() {
		datos = await admin.contadores();
		repintar();
	}

	return { pintar };
}
