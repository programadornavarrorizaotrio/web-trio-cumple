// Skins del admin: cuántos brindis lleva cada uno con Enrique en Año Nuevo y quién ha llegado a 67 (la carta «Brindis 20267»).
// El total lo manda cada móvil al contador «brindis» (cromos/contadores.ts); quién ha llegado sale del reto «brindis».
// El marcado, en Admin.astro (<details data-brindis-admin>).
import * as admin from './datos';

const META = 67;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase = '', texto?: string) {
	const e = document.createElement(tag);
	if (clase) e.className = clase;
	if (texto !== undefined) e.textContent = texto;
	return e;
}

interface Persona {
	nombre: string;
	admin: boolean;
	/** Los que lleva, que se sepa: quien llegó a 67 antes de que se contaran tiene al menos esos */
	brindis: number;
	/** Se sabe el total, y no solo que llegó */
	exacto: boolean;
	premio: boolean;
	ultima: string | null;
}

const quien = (p: { nombre: string; apodo: string | null }) => (p.apodo && p.apodo !== p.nombre ? `${p.nombre} (${p.apodo})` : p.nombre);
const hora = (iso: string) => new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const numero = (n: number) => n.toLocaleString('es-ES', { useGrouping: 'always' } as Intl.NumberFormatOptions);

export function montarBrindisAdmin(raiz: HTMLElement) {
	const caja = raiz.querySelector<HTMLElement>('[data-brindis-admin]')!;
	const cabecera = caja.querySelector<HTMLElement>('[data-cabecera]')!;
	const lista = caja.querySelector<HTMLElement>('[data-brindis-lista]')!;
	const resto = caja.querySelector<HTMLElement>('[data-brindis-resto]')!;

	function fila(p: Persona) {
		const li = el('li', 'py-3');
		const arriba = el('div', 'flex items-baseline gap-2');
		const llega = p.brindis >= META;
		arriba.append(
			el('p', 'min-w-0 flex-1 truncate font-bold', `${p.premio ? '🏅 ' : ''}${p.nombre}${p.admin ? ' · admin' : ''}`),
			el('p', `shrink-0 text-sm font-black tabular-nums ${llega ? 'text-[#2e7d5b]' : 'text-granate'}`, `${numero(p.brindis)}${p.exacto ? '' : ' o más'} 🥂`),
		);
		const barra = el('div', 'mt-1.5 h-2 overflow-hidden rounded-full bg-crema-oscuro');
		const lleno = el('div', 'h-full rounded-full bg-granate');
		lleno.style.width = `${Math.min(p.brindis / META, 1) * 100}%`;
		barra.append(lleno);
		const falta = META - p.brindis;
		const como = llega ? 'Ha llegado a 67' : `Le ${falta === 1 ? 'falta 1' : `faltan ${falta}`}`;
		li.append(arriba, barra, el('p', 'mt-1.5 text-xs text-tinta-suave', `${como}${p.ultima ? ` · ${hora(p.ultima)}` : ''}`));
		return li;
	}

	/** Si falla (la base aún no lo tiene), solo se queda sin este bloque: el resto de Skins sigue */
	async function pintar() {
		let invitados: admin.RetoAdmin[];
		let contados: admin.LogroAdmin[];
		try {
			const [retos, contadores] = await Promise.all([admin.retos('brindis'), admin.contadores()]);
			invitados = retos;
			contados = contadores.logros.brindis ?? [];
		} catch (e) {
			cabecera.textContent = admin.mensajeError(e);
			return;
		}
		const gente = new Map<string, Persona>();
		for (const i of invitados) {
			const llego = i.hechas.length > 0;
			gente.set(i.id, { nombre: quien(i), admin: false, brindis: llego ? META : 0, exacto: !llego, premio: i.premio, ultima: i.ultima });
		}
		for (const c of contados) {
			// Los admins no salen en el reto; un invitado que no sale está oculto
			const p = gente.get(c.id) ?? (c.admin ? { nombre: quien(c), admin: true, brindis: 0, exacto: true, premio: false, ultima: null } : null);
			if (!p) continue;
			if ((c.mejor ?? 0) >= p.brindis) p.exacto = true;
			p.brindis = Math.max(p.brindis, c.mejor ?? 0);
			p.ultima = c.ultima;
			gente.set(c.id, p);
		}
		const todos = [...gente.values()];
		const con = todos.filter((p) => p.brindis > 0).sort((a, b) => b.brindis - a.brindis || a.nombre.localeCompare(b.nombre, 'es'));
		const llegan = con.filter((p) => p.brindis >= META).length;
		const total = con.reduce((s, p) => s + p.brindis, 0);
		cabecera.textContent = con.length
			? `${numero(total)} brindis · ${con.length === 1 ? '1 persona' : `${con.length} personas`} · ${llegan} ${llegan === 1 ? 'ha' : 'han'} llegado a ${META}`
			: 'Nadie todavía';
		lista.replaceChildren(...(con.length ? con.map(fila) : [el('li', 'py-3 text-center text-sm text-tinta-suave', 'Aún no hay ningún brindis apuntado.')]));
		const sin = todos.filter((p) => !p.brindis);
		resto.hidden = !sin.length;
		resto.textContent = sin.length ? `No han brindado o aún no han vuelto a abrir la web (${sin.length}): ${sin.map((p) => p.nombre).join(', ')}.` : '';
	}

	return { pintar };
}
