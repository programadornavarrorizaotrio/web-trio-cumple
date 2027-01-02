// Lógica de "Dar fichas" del admin (el marcado está en AdminFichas.astro). Usa la misma RPC que «Corregir sus LP», así que
// queda como ajuste en la liga y apuntado quién las dio.
import * as admin from './datos';
import type { InvitadoAdmin } from './datos';
import { leerSesion } from '../registro/sesion';

interface Opciones {
	accion: (boton: HTMLButtonElement | null, hacer: () => Promise<string | void>) => Promise<void>;
	/** Cuando alguien ya tiene fichas nuevas: lo demás del panel que enseña LP */
	alCambiar: () => void;
}

const MAX_SUGERENCIAS = 6;
const sinTildes = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const lp = (n: number) => `${n.toLocaleString('es-ES')} LP`;
const nombreDe = (p: InvitadoAdmin) => (p.apodo && p.apodo !== p.nombre ? `${p.nombre} (${p.apodo})` : p.nombre);

export function montarFichas(raiz: HTMLElement, { accion, alCambiar }: Opciones) {
	const form = raiz.querySelector<HTMLFormElement>('[data-fichas]')!;
	const q = <T extends HTMLElement = HTMLElement>(sel: string) => form.querySelector<T>(sel)!;
	const quien = q('[data-fichas-quien]');
	const tiene = q('[data-fichas-tiene]');
	const volver = q<HTMLButtonElement>('[data-fichas-yo]');
	const cantidad = q<HTMLInputElement>('[data-fichas-cantidad]');
	const buscador = q<HTMLInputElement>('[data-fichas-buscar]');
	const sugerencias = q('[data-fichas-sugerencias]');
	const botones = [...form.querySelectorAll<HTMLButtonElement>('[data-fichas-dar], [data-fichas-otra]')];

	let gente: InvitadoAdmin[] = [];
	let elegido: InvitadoAdmin | null = null;
	let dando = false;
	const yo = () => gente.find((p) => p.id === leerSesion()?.id) ?? null;

	function pintarElegido() {
		const soyYo = !!elegido && elegido.id === yo()?.id;
		quien.textContent = !elegido ? 'Busca a alguien abajo' : soyYo ? 'Para mí' : `Para ${nombreDe(elegido)}`;
		tiene.textContent = !elegido
			? ''
			: elegido.equipo
				? `Ahora: ${lp(elegido.puntos ?? 0)}`
				: soyYo
					? 'Elige equipo en Juegos para poder tener fichas.'
					: 'Aún no ha elegido equipo: no puede tener fichas.';
		volver.hidden = soyYo || !yo();
		for (const b of botones) b.disabled = dando || !elegido?.equipo;
	}

	function elegir(p: InvitadoAdmin | null) {
		elegido = p;
		buscador.value = '';
		sugerencias.replaceChildren();
		pintarElegido();
	}

	function buscar() {
		const texto = sinTildes(buscador.value.trim());
		const salen = texto ? gente.filter((p) => sinTildes(nombreDe(p)).includes(texto)).slice(0, MAX_SUGERENCIAS) : [];
		sugerencias.replaceChildren(
			...salen.map((p) => {
				const li = document.createElement('li');
				const b = document.createElement('button');
				b.type = 'button';
				b.className = 'flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left';
				const nombre = document.createElement('span');
				nombre.className = 'min-w-0 truncate font-bold';
				nombre.textContent = nombreDe(p);
				const puntos = document.createElement('span');
				puntos.className = 'shrink-0 text-sm text-tinta-suave';
				puntos.textContent = p.equipo ? lp(p.puntos ?? 0) : 'sin equipo';
				b.append(nombre, puntos);
				b.addEventListener('click', () => elegir(p));
				li.append(b);
				return li;
			}),
		);
		if (texto && !salen.length) {
			const li = document.createElement('li');
			li.className = 'py-2 text-sm text-tinta-suave';
			li.textContent = 'No hay nadie con ese nombre.';
			sugerencias.append(li);
		}
	}

	async function dar(n: number) {
		const p = elegido;
		if (dando || !p?.equipo) return;
		const soyYo = p.id === yo()?.id;
		// A los invitados les cuentan para la liga y los premios: se pregunta antes
		if (!soyYo && !confirm(`¿Dar ${n} fichas a ${nombreDe(p)}?`)) return;
		dando = true;
		pintarElegido();
		await accion(null, async () => {
			p.puntos = (await admin.ajustarPuntos(p.id, n, 'Fichas')).puntos;
			cantidad.value = '';
			alCambiar();
			return soyYo ? `+${n} fichas: tienes ${lp(p.puntos)}` : `+${n} fichas a ${nombreDe(p)}: tiene ${lp(p.puntos)}`;
		});
		dando = false;
		pintarElegido();
	}

	form.querySelectorAll<HTMLButtonElement>('[data-fichas-dar]').forEach((b) => b.addEventListener('click', () => void dar(Number(b.dataset.fichasDar))));
	form.addEventListener('submit', (ev) => {
		ev.preventDefault();
		void dar(Number(cantidad.value));
	});
	volver.addEventListener('click', () => elegir(yo()));
	buscador.addEventListener('input', buscar);
	// Intro en el buscador no puede enviar el formulario: daría la cantidad escrita a quien esté puesto
	buscador.addEventListener('keydown', (ev) => {
		if (ev.key === 'Enter') ev.preventDefault();
	});

	return {
		async pintar() {
			gente = (await admin.invitados()).filter((p) => p.registrado);
			elegir(gente.find((p) => p.id === elegido?.id) ?? yo());
		},
	};
}
