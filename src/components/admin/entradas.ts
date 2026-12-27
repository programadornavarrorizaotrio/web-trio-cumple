// Lógica de "Entradas" del admin (el marcado está en AdminEntradas.astro): cuándo entra cada invitado, por días.
import * as admin from './datos';
import type { EntradaAdmin, TotalEntradas } from './datos';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase = '', texto?: string) {
	const e = document.createElement(tag);
	if (clase) e.className = clase;
	if (texto !== undefined) e.textContent = texto;
	return e;
}

/** Cuántos días hacia atrás se piden */
const DIAS = 14;

/** "2026-12-27", en la hora del móvil */
const claveDia = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

function nombreDia(clave: string) {
	const hoy = new Date();
	if (clave === claveDia(hoy)) return 'Hoy';
	if (clave === claveDia(new Date(hoy.getTime() - 86_400_000))) return 'Ayer';
	const [a, m, d] = clave.split('-').map(Number);
	return new Date(a, m - 1, d).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
}

function cuando(iso: string) {
	const dia = nombreDia(claveDia(new Date(iso)));
	return `${dia === 'Hoy' || dia === 'Ayer' ? dia.toLowerCase() : dia} a las ${hora(iso)}`;
}

const veces = (n: number) => (n === 1 ? '1 vez' : `${n} veces`);
/** "Marta (Martita)" si tiene un apodo distinto */
const quien = (p: { nombre: string; apodo: string | null }) => (p.apodo && p.apodo !== p.nombre ? `${p.nombre} (${p.apodo})` : p.nombre);

export function montarEntradas(raiz: HTMLElement) {
	const vista = raiz.querySelector<HTMLElement>('[data-vista="entradas"]')!;
	const $ = <T extends HTMLElement>(sel: string) => vista.querySelector<T>(sel)!;
	const sinAdmins = $<HTMLInputElement>('[data-entradas-sin-admins]');

	let datos: { entradas: EntradaAdmin[]; totales: TotalEntradas[] } = { entradas: [], totales: [] };
	let diaElegido = claveDia(new Date());
	/** Si se ha tocado un nombre, solo las suyas */
	let persona: { id: string; nombre: string } | null = null;

	sinAdmins.addEventListener('change', repintar);

	function verPersona(p: { id: string; nombre: string } | null) {
		persona = p;
		repintar();
		const cabecera = document.querySelector<HTMLElement>('header[data-barra]')?.offsetHeight ?? 0;
		window.scrollTo({ top: vista.getBoundingClientRect().top + window.scrollY - cabecera - 16, behavior: 'smooth' });
	}

	/** El nombre, como botón que filtra por esa persona */
	function botonNombre(p: { id: string; nombre: string; apodo: string | null }, clase = '') {
		const b = el('button', `min-w-0 truncate text-left font-bold text-granate underline decoration-granate/30 underline-offset-2 ${clase}`, quien(p));
		b.type = 'button';
		b.addEventListener('click', () => verPersona({ id: p.id, nombre: p.nombre }));
		return b;
	}

	function vacio(texto: string) {
		return el('li', 'py-3 text-center text-sm text-tinta-suave', texto);
	}

	function repintar() {
		const visibles = datos.entradas.filter((e) => !(sinAdmins.checked && e.admin) && (!persona || e.id === persona.id));
		const porDia = new Map<string, EntradaAdmin[]>();
		for (const e of visibles) {
			const k = claveDia(new Date(e.en));
			porDia.set(k, [...(porDia.get(k) ?? []), e]);
		}

		// ── Días: los de los últimos 14, hoy siempre, aunque no haya entrado nadie ──
		const hoy = new Date();
		const dias = Array.from({ length: DIAS }, (_, i) => claveDia(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - i)));
		$('[data-entradas-dias]').replaceChildren(
			...dias
				.filter((k, i) => i === 0 || porDia.has(k) || k === diaElegido)
				.map((k) => {
					const chip = el('button', 'ad-chip', `${nombreDia(k)} · ${porDia.get(k)?.length ?? 0}`);
					chip.type = 'button';
					chip.setAttribute('aria-pressed', String(k === diaElegido));
					chip.addEventListener('click', () => {
						diaElegido = k;
						repintar();
					});
					return chip;
				}),
		);

		// ── Viendo a una persona ──
		const aviso = $('[data-entradas-persona]');
		aviso.hidden = !persona;
		if (persona) {
			const quitar = el('button', 'shrink-0 rounded-full bg-white px-3 py-1 text-xs', 'Ver a todos ✕');
			quitar.type = 'button';
			quitar.addEventListener('click', () => verPersona(null));
			aviso.replaceChildren(el('span', 'min-w-0 truncate', `Solo ${persona.nombre} · ${visibles.length === 1 ? '1 entrada' : `${visibles.length} entradas`} en ${DIAS} días`), quitar);
		}

		const delDia = porDia.get(diaElegido) ?? [];
		const gente = new Map<string, EntradaAdmin[]>();
		for (const e of delDia) gente.set(e.id, [...(gente.get(e.id) ?? []), e]);

		// ── Resumen y entradas por hora ──
		const textoDia = nombreDia(diaElegido);
		$('[data-entradas-resumen]').textContent = delDia.length
			? `${textoDia}: ${delDia.length === 1 ? '1 entrada' : `${delDia.length} entradas`} de ${gente.size === 1 ? '1 persona' : `${gente.size} personas`} · de ${hora(delDia[delDia.length - 1].en)} a ${hora(delDia[0].en)}`
			: `${textoDia}: no ha entrado nadie${persona ? ' de los que miras' : ''}.`;
		const horas = Array.from({ length: 24 }, () => 0);
		for (const e of delDia) horas[new Date(e.en).getHours()]++;
		const maximo = Math.max(1, ...horas);
		$('[data-entradas-horas]').replaceChildren(
			...horas.map((n, h) => {
				const barra = el('span', `flex-1 rounded-t-sm ${n ? 'bg-granate' : 'bg-crema-oscuro'}`);
				barra.style.height = `${n ? Math.max(8, (n / maximo) * 100) : 4}%`;
				barra.title = `${h}:00 · ${n}`;
				return barra;
			}),
		);

		// ── Quién ha entrado ese día: de más a menos veces ──
		const filas = [...gente.values()].sort((a, b) => b.length - a.length || b[0].en.localeCompare(a[0].en));
		$('[data-entradas-quien] [data-cabecera]').textContent = filas.length
			? `${filas.length === 1 ? '1 persona' : `${filas.length} personas`} · más veces, ${filas[0][0].nombre} (${filas[0].length})`
			: 'Nadie';
		$('[data-entradas-gente]').replaceChildren(
			...(filas.length
				? filas.map((suyas) => {
						const li = el('li', 'py-2 text-sm');
						const arriba = el('div', 'flex items-center gap-2');
						arriba.append(botonNombre(suyas[0], 'flex-1'), el('span', 'shrink-0 rounded-full bg-amarillo-claro px-2 py-0.5 text-xs font-bold text-granate', veces(suyas.length)));
						li.append(arriba, el('p', 'mt-0.5 text-xs text-tinta-suave', [...suyas].reverse().map((e) => hora(e.en)).join(' · ')));
						return li;
					})
				: [vacio('Nadie ese día.')]),
		);

		// ── Hora a hora ──
		$('[data-entradas-lista]').replaceChildren(
			...(delDia.length
				? delDia.map((e) => {
						const li = el('li', 'flex items-center gap-3 py-1.5 text-sm');
						li.append(
							el('span', 'w-11 shrink-0 font-mono text-xs font-bold text-tinta-suave', hora(e.en)),
							botonNombre(e, 'flex-1'),
							el('span', 'shrink-0 text-xs text-tinta-suave', e.pagina),
						);
						return li;
					})
				: [vacio('Nadie ese día.')]),
		);

		// ── Desde siempre ──
		const totales = datos.totales.filter((t) => !(sinAdmins.checked && t.admin));
		$('[data-entradas-total] [data-cabecera]').textContent = totales.length
			? `${totales.length} personas han entrado alguna vez · ${totales.reduce((s, t) => s + t.veces, 0)} entradas`
			: 'Aún no hay ninguna';
		$('[data-entradas-ranking]').replaceChildren(
			...(totales.length
				? totales.map((t, i) => {
						const li = el('li', 'py-2 text-sm');
						const arriba = el('div', 'flex items-center gap-2');
						arriba.append(
							el('span', 'w-6 shrink-0 text-right text-xs font-bold text-tinta-suave', `${i + 1}.`),
							botonNombre(t, 'flex-1'),
							...(t.racha > 1 ? [el('span', 'shrink-0 rounded-full bg-[#fff4e0] px-2 py-0.5 text-xs font-bold text-[#7a3a00]', `🔥 ${t.racha}`)] : []),
							el('span', 'shrink-0 text-xs font-bold text-granate', veces(t.veces)),
						);
						li.append(arriba, el('p', 'ml-8 mt-0.5 text-xs text-tinta-suave', `Última, ${cuando(t.ultima)} · primera, ${cuando(t.primera)}`));
						return li;
					})
				: [vacio('Aún no ha entrado nadie.')]),
		);
	}

	async function pintar() {
		datos = await admin.entradas(DIAS);
		repintar();
	}

	return { pintar };
}
