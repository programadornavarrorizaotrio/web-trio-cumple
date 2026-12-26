// Pedir hacer dúo a otro invitado y responder a quien te lo pide. El marcado, en PedirDuo.astro; las RPC, en duos.ts.
import { errorDuo, pedirDuo, responderDuo } from './duos';
import { inicial, pintarCromo } from './pintar';
import type { Cromo } from './tipos';

const normalizar = (t: string) =>
	t
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase();

function avisar(el: HTMLElement, texto: string | null) {
	el.hidden = !texto;
	el.textContent = texto ?? '';
}

/**
 * Lista con los que están libres para pedírselo a uno. Devuelve a quién y si ya quedan hechos (el otro se lo había
 * pedido antes), o null si lo cierra sin pedir nada.
 */
export function elegirDuo(libres: Cromo[]): Promise<{ otro: Cromo; hecho: boolean } | null> {
	const dialogo = document.querySelector<HTMLDialogElement>('[data-pedir-duo]')!;
	const buscar = dialogo.querySelector<HTMLInputElement>('[data-pd-buscar]')!;
	const lista = dialogo.querySelector<HTMLElement>('[data-pd-lista]')!;
	const nadie = dialogo.querySelector<HTMLElement>('[data-pd-nadie]')!;
	const error = dialogo.querySelector<HTMLElement>('[data-pd-error]')!;
	const orden = [...libres].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

	return new Promise((resolver) => {
		let resultado: { otro: Cromo; hecho: boolean } | null = null;
		const ac = new AbortController();

		async function pedir(c: Cromo) {
			if (!confirm(`¿Pedirle a ${c.nombre} hacer dúo contigo?`)) return;
			const botones = lista.querySelectorAll('button');
			botones.forEach((b) => (b.disabled = true));
			avisar(error, null);
			try {
				resultado = { otro: c, hecho: await pedirDuo(c.id) };
				dialogo.close();
			} catch (e) {
				avisar(error, errorDuo(e));
				botones.forEach((b) => (b.disabled = false));
			}
		}

		function pintar() {
			const q = normalizar(buscar.value.trim());
			const salen = orden.filter((c) => normalizar(`${c.nombre} ${c.apodo}`).includes(q));
			lista.hidden = !salen.length;
			nadie.hidden = !!salen.length;
			lista.replaceChildren(
				...salen.map((c) => {
					const li = document.createElement('li');
					const boton = document.createElement('button');
					boton.type = 'button';
					let cara: HTMLElement;
					if (c.foto) {
						const img = document.createElement('img');
						img.src = c.foto;
						img.alt = '';
						img.loading = 'lazy';
						cara = img;
					} else {
						cara = document.createElement('span');
						cara.textContent = inicial(c.nombre);
						cara.setAttribute('aria-hidden', 'true');
					}
					cara.className = 'cara-mini';
					const quien = document.createElement('span');
					quien.className = 'quien';
					const nombre = document.createElement('b');
					nombre.textContent = c.nombre;
					quien.append(nombre);
					if (c.apodo !== c.nombre) {
						const apodo = document.createElement('small');
						apodo.textContent = c.apodo;
						quien.append(apodo);
					}
					boton.append(cara, quien);
					boton.addEventListener('click', () => void pedir(c));
					li.append(boton);
					return li;
				}),
			);
		}

		buscar.value = '';
		avisar(error, null);
		buscar.addEventListener('input', pintar, { signal: ac.signal });
		dialogo.addEventListener(
			'close',
			() => {
				ac.abort();
				resolver(resultado);
			},
			{ once: true },
		);
		pintar();
		dialogo.showModal();
	});
}

/** Enseña quién se lo pide. 'luego': lo ha cerrado sin decidir. 'fallida': ya no se puede (la retiró, o hizo dúo con otro). */
export function responderPeticion(de: Cromo, total: number): Promise<'aceptada' | 'rechazada' | 'luego' | 'fallida'> {
	const dialogo = document.querySelector<HTMLDialogElement>('[data-responder-duo]')!;
	const $ = <T extends HTMLElement = HTMLElement>(nombre: string) => dialogo.querySelector<T>(`[data-pd-${nombre}]`)!;
	const error = $('error-respuesta');
	const botones = [$<HTMLButtonElement>('aceptar'), $<HTMLButtonElement>('rechazar')];

	return new Promise((resolver) => {
		let resultado: 'aceptada' | 'rechazada' | 'luego' | 'fallida' = 'luego';
		const ac = new AbortController();
		const { signal } = ac;
		async function responder(acepta: boolean) {
			botones.forEach((b) => (b.disabled = true));
			avisar(error, null);
			try {
				await responderDuo(de.id, acepta);
				resultado = acepta ? 'aceptada' : 'rechazada';
				dialogo.close();
			} catch (e) {
				avisar(error, e instanceof Error && e.message === 'no-existe' ? 'Ya ha retirado la petición.' : errorDuo(e));
				// Con un código de la base ya no hay nada que hacer; si es la conexión, se puede volver a probar
				if (e instanceof Error && ['no-existe', 'duo-ocupado', 'ya-tienes-duo'].includes(e.message)) resultado = 'fallida';
				else botones.forEach((b) => (b.disabled = false));
			}
		}
		botones.forEach((b) => (b.disabled = false));
		avisar(error, null);
		$('quien').textContent = `${de.apodo} quiere hacer dúo contigo`;
		botones[0].addEventListener('click', () => void responder(true), { signal });
		botones[1].addEventListener('click', () => void responder(false), { signal });
		$('luego').addEventListener('click', () => dialogo.close(), { signal });
		dialogo.addEventListener(
			'close',
			() => {
				ac.abort();
				resolver(resultado);
			},
			{ once: true },
		);
		dialogo.showModal();
		pintarCromo(dialogo.querySelector<HTMLElement>('[data-cromo]')!, de, total, { animar: false });
	});
}
