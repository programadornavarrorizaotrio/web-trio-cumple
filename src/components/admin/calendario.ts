// Lógica de "Calendario" del admin (el marcado está en AdminCalendario.astro): lo que apuntamos a mano para cada día y lo que
// ya está hecho y se abre solo a los invitados el día que se le pone (lanzables).
import fiesta from '../../data/fiesta.json';
import * as admin from './datos';
import type { LanzableAdmin, LanzamientoAdmin } from './datos';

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
const CAMPO = 'mt-1 block w-full min-w-0 rounded border-2 border-granate/25 bg-white px-3 py-2.5 text-tinta focus:border-granate focus:outline-none';
const VACIO = 'rounded-lg bg-crema-oscuro p-4 text-center text-sm text-tinta-suave';

export function montarCalendario(raiz: HTMLElement, { accion }: Ayudas) {
	const vista = raiz.querySelector<HTMLElement>('[data-vista="calendario"]')!;
	const $ = <T extends HTMLElement>(sel: string) => vista.querySelector<T>(sel)!;
	const form = $<HTMLFormElement>('[data-cal-form]');
	const nuevo = $<HTMLButtonElement>('[data-cal-nuevo]');
	const campo = <T extends HTMLInputElement | HTMLTextAreaElement = HTMLInputElement>(nombre: string) => form.elements.namedItem(nombre) as T;

	let todos: LanzamientoAdmin[] = [];
	let listos: LanzableAdmin[] = [];
	/** Al que se le está poniendo fecha, si hay alguno */
	let poniendo: string | null = null;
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
		poniendo = null;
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

	/** A la vista el mes, con el día elegido debajo */
	function subir() {
		const cabecera = document.querySelector<HTMLElement>('header[data-barra]')?.offsetHeight ?? 0;
		window.scrollTo({ top: $('[data-cal-titulo]').getBoundingClientRect().top + window.scrollY - cabecera - 24, behavior: 'smooth' });
	}

	// ── Lo que se abre solo ──
	const cuando = (z: LanzableAdmin) => (z.dia ? `el ${diaLargo(z.dia)} a las ${z.hora}` : '');
	const nombre = (z: LanzableAdmin) => z.titulo.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '');
	/** Por qué no se puede poner para entonces (`null`: abrirlo ya). Lo mismo que mira la base, pero diciendo el nombre. */
	function pega(z: LanzableAdmin, momento: string | null): string {
		const antes = listos.find((x) => x.id === z.requiere);
		if (antes && !antes.abierto && (!antes.dia || momento === null || `${antes.dia} ${antes.hora}` > momento))
			return antes.dia ? `«${nombre(antes)}» se abre ${cuando(antes)}, y esto lo necesita. Ponle una fecha igual o posterior.` : `Antes ponle fecha a «${nombre(antes)}»: sin eso, esto no se ve.`;
		if (momento === null) return '';
		const despues = listos.find((x) => x.requiere === z.id && (x.abierto || (x.dia && `${x.dia} ${x.hora}` < momento)));
		return despues ? `«${nombre(despues)}» lo necesita y ${despues.abierto ? 'ya está abierto' : `se abre ${cuando(despues)}`}. Cambia antes ese.` : '';
	}

	function tarjetaLista(z: LanzableAdmin, enSuDia = false) {
		const li = el('li', 'rounded-lg bg-white p-3 shadow-chapa');
		li.dataset.lanzable = z.id;
		const necesita = listos.find((x) => x.id === z.requiere);
		li.append(el('p', 'break-words font-bold', z.titulo));
		if (z.detalle) li.append(el('p', 'mt-1 break-words text-sm', z.detalle));
		const estado = z.abierto ? `✓ Abierto a todos${z.dia ? ` desde ${cuando(z)}` : ''}` : z.dia ? `⏰ Se abre solo ${cuando(z)}` : z.listo ? 'Sin fecha. Solo lo vemos nosotros.' : 'Falta publicar su parte de la web.';
		li.append(el('p', `mt-1 text-sm font-bold ${z.abierto ? 'text-green-700' : z.dia ? 'text-violet-700' : 'text-tinta-suave'}`, estado));
		if (necesita && !z.abierto) li.append(el('p', 'mt-1 text-xs text-tinta-suave', `Necesita que «${nombre(necesita)}» se abra antes o a la vez.`));
		if (!z.listo) return li;

		const pie = el('div', 'mt-2 flex flex-wrap gap-2');
		const boton = (texto: string, hacer: (b: HTMLButtonElement) => void) => {
			const b = el('button', BOTON, texto);
			b.type = 'button';
			b.addEventListener('click', () => hacer(b));
			pie.append(b);
		};
		/** Lo manda y se queda viendo el día en el que ha caído */
		const mandar = (b: HTMLButtonElement | null, hacer: () => Promise<void>, dice: string, dia?: string) =>
			void accion(b, async () => {
				await hacer();
				poniendo = null;
				if (dia) elegir(dia);
				await pintar();
				if (dia) subir();
				return dice;
			});
		const quitar = (b: HTMLButtonElement) => {
			const otro = listos.find((x) => x.requiere === z.id && (x.abierto || x.dia));
			if (otro) return alert(`«${nombre(otro)}» lo necesita. Quítaselo antes a ese.`);
			if (z.abierto && !confirm(`¿Cerrar «${nombre(z)}»? Los invitados dejarán de verlo ahora mismo. Lo que hayan hecho no se borra.`)) return;
			mandar(b, () => admin.cerrarLanzable(z.id), z.abierto ? 'Cerrado' : 'Sin fecha');
		};
		if (z.abierto) boton('Cerrar a los invitados', quitar);
		else {
			boton(z.dia ? 'Cambiar fecha' : 'Poner fecha', () => {
				poniendo = poniendo === z.id ? null : z.id;
				repintar();
				vista.querySelector<HTMLInputElement>(`${enSuDia ? '[data-cal-lista]' : '[data-cal-listos]'} [data-lanzable="${z.id}"] input`)?.focus();
			});
			boton('Abrir ya', (b) => {
				const no = pega(z, null);
				if (no) return alert(no);
				if (!confirm(`¿Abrir «${nombre(z)}» ahora mismo a todos los invitados?`)) return;
				mandar(b, () => admin.abrirLanzable(z.id), 'Abierto a todos', claveDia(new Date()));
			});
			if (z.dia) boton('Quitar fecha', quitar);
		}
		li.append(pie);

		if (poniendo === z.id && !z.abierto) {
			const f = el('form', 'mt-3 space-y-3 border-t border-granate/10 pt-3');
			const campos = el('div', 'grid grid-cols-2 gap-3');
			const dato = (texto: string, tipo: string, valor: string) => {
				const l = el('label', 'block min-w-0 text-sm font-bold', texto);
				const i = el('input', CAMPO);
				Object.assign(i, { type: tipo, required: true, value: valor });
				l.append(i);
				campos.append(l);
				return i;
			};
			const hoy = claveDia(new Date());
			const dia = dato('Día', 'date', z.dia ?? (elegido >= hoy ? elegido : hoy));
			dia.min = hoy;
			const hora = dato('Hora de Madrid', 'time', z.hora ?? '12:00');
			const fallo = el('p', 'text-sm font-bold text-red-700');
			fallo.setAttribute('role', 'alert');
			const si = el('button', 'w-full rounded-lg bg-granate py-3 font-black text-amarillo shadow-chapa active:translate-y-0.5 disabled:opacity-50', 'Programar');
			si.type = 'submit';
			f.append(campos, fallo, si);
			f.addEventListener('submit', (ev) => {
				ev.preventDefault();
				const h = hora.value.slice(0, 5);
				fallo.textContent = pega(z, `${dia.value} ${h}`);
				if (fallo.textContent) return;
				mandar(si, () => admin.programarLanzable(z.id, dia.value, h), 'Programado: se abrirá solo', dia.value);
			});
			li.append(f);
		}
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
			subir();
		});
		li.append(b);
		return li;
	}
	const conHora = (l: LanzamientoAdmin) => `${l.hora ? `${l.hora} · ` : ''}${l.titulo}`;

	function casilla(clave: string) {
		const suyos = todos.filter((l) => l.dia === clave);
		const solos = listos.filter((z) => z.dia === clave);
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
		const cosas = [...fechas, ...solos.map((z) => `${nombre(z)} (${z.abierto ? 'abierto' : 'se abre solo'})`), ...suyos.map((l) => l.titulo + (l.lanzado ? ' (lanzado)' : ''))];
		b.setAttribute('aria-label', diaLargo(clave) + (cosas.length ? `: ${cosas.join(', ')}` : ''));
		const puntos = el('span', 'flex h-2 items-center gap-0.5 text-[0.6rem] leading-none');
		const clases = [...fechas.map(() => 'cal-fecha'), ...solos.map((z) => (z.abierto ? 'cal-lanzado' : 'cal-solo')), ...suyos.map((l) => (l.lanzado ? 'cal-lanzado' : 'cal-pendiente'))];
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
		const solos = listos.filter((z) => z.dia === elegido).sort((a, b) => a.hora!.localeCompare(b.hora!));
		const filas = [...fechas, ...solos.map((z) => tarjetaLista(z, true)), ...suyos.map(tarjeta)];
		$('[data-cal-lista]').replaceChildren(...(filas.length ? filas : [el('li', VACIO, 'Nada previsto para este día.')]));

		// Los que ya salen arriba, en su día, no se repiten
		const resto = listos.filter((z) => z.dia !== elegido);
		$('[data-cal-caja-listos]').hidden = !resto.length;
		$('[data-cal-listos]').replaceChildren(...resto.map((z) => tarjetaLista(z)));

		const atrasados = todos.filter((l) => !l.lanzado && l.dia < hoy);
		$('[data-cal-caja-atrasados]').hidden = !atrasados.length;
		$('[data-cal-atrasados]').replaceChildren(...atrasados.map((l) => linea(l.dia, conHora(l))));

		const proximos = [
			...Object.entries(FECHAS).flatMap(([dia, textos]) => textos.map((texto) => ({ dia, texto }))),
			...listos.filter((z) => z.dia && !z.abierto).map((z) => ({ dia: z.dia!, texto: `${z.hora} · ${z.titulo}` })),
			...todos.filter((l) => !l.lanzado).map((l) => ({ dia: l.dia, texto: conHora(l) })),
		]
			.filter((x) => x.dia >= hoy)
			.sort((a, b) => a.dia.localeCompare(b.dia)); // sort es estable: dentro del día se queda el orden del servidor
		$('[data-cal-proximos]').replaceChildren(...(proximos.length ? proximos.map((x) => linea(x.dia, x.texto)) : [el('li', VACIO, 'No hay nada planificado.')]));
	}

	async function pintar() {
		[todos, listos] = await Promise.all([admin.lanzamientos(), admin.lanzables()]);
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
