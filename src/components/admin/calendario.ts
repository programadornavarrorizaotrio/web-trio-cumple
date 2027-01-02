// Lógica de "Calendario" del admin (el marcado está en AdminCalendario.astro): qué se lanza cada día.
import fiesta from '../../data/fiesta.json';
import * as admin from './datos';
import type { LanzamientoAdmin } from './datos';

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

/** "2026-12-27", en la hora del móvil */
const claveDia = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const deClave = (clave: string) => {
	const [a, m, d] = clave.split('-').map(Number);
	return new Date(a, m - 1, d);
};
const diaLargo = (clave: string) => deClave(clave).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
const diaCorto = (clave: string) => deClave(clave).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });

/** Las fechas que ya están puestas en fiesta.json, para planificar alrededor. No se editan aquí. */
const FECHAS: Record<string, string[]> = {};
for (const [cuando, texto] of [
	[fiesta.inicio, '🎉 La fiesta'],
	[fiesta.estanco.cierreReservas, '🚬 Último día para reservar en el estanco'],
	[fiesta.fotos.abiertasDesde, '📸 Se abren las fotos'],
	[fiesta.fotos.abiertasHasta, '📸 Último día de las fotos'],
]) {
	(FECHAS[cuando.slice(0, 10)] ??= []).push(texto);
}

const BOTON = 'rounded-full border-2 border-granate/20 px-3 py-2 text-xs font-bold text-granate active:bg-amarillo-claro disabled:opacity-40';
const VACIO = 'rounded-lg bg-crema-oscuro p-4 text-center text-sm text-tinta-suave';

export function montarCalendario(raiz: HTMLElement, { accion }: Ayudas) {
	const vista = raiz.querySelector<HTMLElement>('[data-vista="calendario"]')!;
	const $ = <T extends HTMLElement>(sel: string) => vista.querySelector<T>(sel)!;
	const form = $<HTMLFormElement>('[data-cal-form]');
	const nuevo = $<HTMLButtonElement>('[data-cal-nuevo]');
	const campo = <T extends HTMLInputElement | HTMLTextAreaElement = HTMLInputElement>(nombre: string) => form.elements.namedItem(nombre) as T;

	let todos: LanzamientoAdmin[] = [];
	let elegido = claveDia(new Date());
	/** El día 1 del mes que se ve */
	let mes = primeroDeMes(elegido);
	/** El que se está cambiando; null si es nuevo */
	let editando: number | null = null;

	function primeroDeMes(clave: string) {
		const d = deClave(clave);
		return new Date(d.getFullYear(), d.getMonth(), 1);
	}

	function elegir(clave: string) {
		elegido = clave;
		mes = primeroDeMes(clave);
		cerrarForm();
		repintar();
	}

	function abrirForm(l?: LanzamientoAdmin) {
		editando = l?.id ?? null;
		campo('titulo').value = l?.titulo ?? '';
		campo('dia').value = l?.dia ?? elegido;
		campo('hora').value = l?.hora ?? '';
		campo<HTMLTextAreaElement>('detalle').value = l?.detalle ?? '';
		form.hidden = false;
		nuevo.hidden = true;
		campo('titulo').focus();
	}
	function cerrarForm() {
		editando = null;
		form.hidden = true;
		nuevo.hidden = false;
	}

	function tarjeta(l: LanzamientoAdmin) {
		const li = el('li', 'rounded-lg bg-white p-3 shadow-chapa');
		li.append(el('p', 'break-words font-bold', conHora(l)));
		if (l.detalle) li.append(el('p', 'mt-1 whitespace-pre-line break-words text-sm', l.detalle));
		li.append(el('p', 'mt-1 text-xs text-tinta-suave', `${l.lanzado ? '✓ Lanzado' : 'Pendiente'} · ${l.mio ? 'lo apuntaste tú' : `lo apuntó ${l.autor ?? 'alguien'}`}`));

		const lanzado = el('button', BOTON, l.lanzado ? 'Dejar pendiente' : '✓ Lanzado');
		lanzado.addEventListener('click', () =>
			accion(lanzado, async () => {
				await admin.lanzamientoLanzado(l.id, !l.lanzado);
				await pintar();
				return l.lanzado ? 'Otra vez pendiente' : 'Lanzado';
			}),
		);
		const editar = el('button', BOTON, 'Editar');
		editar.addEventListener('click', () => abrirForm(l));
		const borrar = el('button', BOTON, 'Borrar');
		borrar.addEventListener('click', () => {
			if (!confirm(`¿Borrar «${l.titulo}»? No se puede deshacer.`)) return;
			void accion(borrar, async () => {
				await admin.borrarLanzamiento(l.id);
				if (editando === l.id) cerrarForm();
				await pintar();
				return 'Borrado';
			});
		});
		const pie = el('div', 'mt-2 flex flex-wrap gap-2');
		for (const b of [lanzado, editar, borrar]) b.type = 'button';
		pie.append(lanzado, editar, borrar);
		li.append(pie);
		return li;
	}

	/** En «Lo próximo» y los atrasados: una línea que lleva a su día */
	function linea(dia: string, texto: string) {
		const li = el('li');
		const b = el('button', 'flex w-full items-baseline gap-3 rounded-lg bg-white p-3 text-left shadow-chapa active:bg-amarillo-claro');
		b.type = 'button';
		b.append(el('span', 'w-24 shrink-0 text-xs font-bold text-tinta-suave', dia === claveDia(new Date()) ? 'Hoy' : diaCorto(dia)), el('span', 'min-w-0 flex-1 break-words font-bold', texto));
		b.addEventListener('click', () => {
			elegir(dia);
			const cabecera = document.querySelector<HTMLElement>('header[data-barra]')?.offsetHeight ?? 0;
			window.scrollTo({ top: $('[data-cal-titulo]').getBoundingClientRect().top + window.scrollY - cabecera - 24, behavior: 'smooth' });
		});
		li.append(b);
		return li;
	}
	const conHora = (l: LanzamientoAdmin) => `${l.hora ? `${l.hora} · ` : ''}${l.titulo}`;

	function casilla(clave: string) {
		const suyos = todos.filter((l) => l.dia === clave);
		const fechas = FECHAS[clave] ?? [];
		const hoy = clave === claveDia(new Date());
		const activo = clave === elegido;
		const b = el(
			'button',
			`flex h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-lg border-2 text-sm font-bold ${activo ? 'border-granate bg-amarillo-claro' : hoy ? 'border-granate/40' : 'border-transparent'} active:bg-amarillo-claro`,
		);
		b.type = 'button';
		b.setAttribute('aria-pressed', String(activo));
		if (hoy) b.setAttribute('aria-current', 'date');
		const cosas = [...fechas, ...suyos.map((l) => l.titulo + (l.lanzado ? ' (lanzado)' : ''))];
		b.setAttribute('aria-label', diaLargo(clave) + (cosas.length ? `: ${cosas.join(', ')}` : ''));
		const puntos = el('span', 'flex h-2 items-center gap-0.5 text-[0.6rem] leading-none');
		const clases = [...fechas.map(() => 'cal-fecha'), ...suyos.map((l) => (l.lanzado ? 'cal-lanzado' : 'cal-pendiente'))];
		// Caben tres; si hay más, dos y cuántos quedan
		const caben = clases.length > 3 ? 2 : 3;
		puntos.append(...clases.slice(0, caben).map((c) => el('i', `cal-punto ${c}`)));
		if (clases.length > caben) puntos.append(`+${clases.length - caben}`);
		b.append(el('span', '', String(deClave(clave).getDate())), puntos);
		b.addEventListener('click', () => elegir(clave));
		return b;
	}

	function repintar() {
		const hoy = claveDia(new Date());

		$('[data-cal-titulo]').textContent = mes.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
		const huecos = (mes.getDay() + 6) % 7; // la semana empieza en lunes
		const cuantos = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
		$('[data-cal-dias]').replaceChildren(
			...Array.from({ length: huecos }, () => el('span')),
			...Array.from({ length: cuantos }, (_, i) => casilla(claveDia(new Date(mes.getFullYear(), mes.getMonth(), i + 1)))),
		);

		$('[data-cal-dia]').textContent = diaLargo(elegido) + (elegido === hoy ? ' (hoy)' : '');
		const suyos = todos.filter((l) => l.dia === elegido);
		const fechas = (FECHAS[elegido] ?? []).map((t) => el('li', 'rounded-lg bg-crema-oscuro p-3 font-bold', t));
		const filas = [...fechas, ...suyos.map(tarjeta)];
		$('[data-cal-lista]').replaceChildren(...(filas.length ? filas : [el('li', VACIO, 'Nada previsto para este día.')]));

		const atrasados = todos.filter((l) => !l.lanzado && l.dia < hoy);
		$('[data-cal-caja-atrasados]').hidden = !atrasados.length;
		$('[data-cal-atrasados]').replaceChildren(...atrasados.map((l) => linea(l.dia, conHora(l))));

		const proximos = [
			...Object.entries(FECHAS).flatMap(([dia, textos]) => textos.map((texto) => ({ dia, texto }))),
			...todos.filter((l) => !l.lanzado).map((l) => ({ dia: l.dia, texto: conHora(l) })),
		]
			.filter((x) => x.dia >= hoy)
			.sort((a, b) => a.dia.localeCompare(b.dia)); // sort es estable: dentro del día se queda el orden del servidor
		$('[data-cal-proximos]').replaceChildren(...(proximos.length ? proximos.map((x) => linea(x.dia, x.texto)) : [el('li', VACIO, 'No hay nada planificado.')]));
	}

	async function pintar() {
		todos = await admin.lanzamientos();
		repintar();
	}

	vista.querySelectorAll<HTMLButtonElement>('[data-cal-mes]').forEach((b) =>
		b.addEventListener('click', () => {
			mes = new Date(mes.getFullYear(), mes.getMonth() + Number(b.dataset.calMes), 1);
			repintar();
		}),
	);
	nuevo.addEventListener('click', () => abrirForm());
	$('[data-cal-cancelar]').addEventListener('click', cerrarForm);
	form.addEventListener('submit', (ev) => {
		ev.preventDefault();
		void accion(form.querySelector<HTMLButtonElement>('button[type="submit"]'), async () => {
			const dia = campo('dia').value;
			await admin.guardarLanzamiento({
				id: editando,
				dia,
				hora: campo('hora').value || null,
				titulo: campo('titulo').value,
				detalle: campo<HTMLTextAreaElement>('detalle').value,
			});
			elegir(dia); // si se ha movido de día, se va con él
			await pintar();
			return 'Guardado';
		});
	});

	return { pintar };
}
