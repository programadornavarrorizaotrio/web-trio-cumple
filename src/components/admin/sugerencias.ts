// Lógica de "Sugerencias" del admin (el marcado está en AdminSugerencias.astro).
import * as admin from './datos';
import type { SugerenciaAdmin } from './datos';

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

const fecha = (iso: string) => new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function montarSugerencias(raiz: HTMLElement, { accion }: Ayudas) {
	const lista = raiz.querySelector<HTMLElement>('[data-lista-sugerencias]')!;
	const cuenta = raiz.querySelector<HTMLElement>('[data-cuenta-sugerencias]')!;

	function sugerencia(s: SugerenciaAdmin) {
		const li = el('li', `flex items-start gap-3 rounded-lg bg-white p-3 shadow-chapa ${s.leida ? 'opacity-60' : ''}`);
		const caja = el('div', 'min-w-0 flex-1');
		const quien = s.apodo && s.apodo !== s.autor ? `${s.autor} (${s.apodo})` : s.autor;
		caja.append(el('p', 'whitespace-pre-line break-words', s.texto), el('p', 'mt-1 text-xs text-tinta-suave', `${s.leida ? '✓ ' : ''}${quien} · ${fecha(s.creada)}`));
		const b = el('button', 'shrink-0 rounded-full border-2 border-granate/20 px-3 py-2 text-xs font-bold text-granate active:bg-amarillo-claro disabled:opacity-40', s.leida ? 'Sin leer' : 'Leída');
		b.type = 'button';
		b.setAttribute('aria-label', s.leida ? 'Marcar como sin leer' : 'Marcar como leída');
		b.addEventListener('click', () =>
			accion(b, async () => {
				await admin.sugerenciaLeida(s.id, !s.leida);
				await pintar();
				return s.leida ? 'Marcada como sin leer' : 'Marcada como leída';
			}),
		);
		li.append(caja, b);
		return li;
	}

	async function pintar() {
		const todas = await admin.sugerencias();
		const sinLeer = todas.filter((s) => !s.leida).length;
		cuenta.textContent = todas.length ? `(${sinLeer} sin leer de ${todas.length})` : '';
		lista.replaceChildren(
			...(todas.length ? todas.map(sugerencia) : [el('li', 'rounded-lg bg-crema-oscuro p-4 text-center text-sm text-tinta-suave', 'Aún no ha mandado nadie ninguna.')]),
		);
	}

	return { pintar };
}
