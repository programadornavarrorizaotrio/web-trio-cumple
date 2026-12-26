// Rellena "Pegatinas" (Pegatinas.astro): los tres sitios de la carta, la colección y el aviso de las nuevas.
import { mostrarPegatinaNueva } from './cartaNueva';
import { PEGATINAS, dibujoPegatina, misPegatinas, pegatinasVistas, ponerPegatina, type CasillaPegatina, type Huecos, type PegatinaId } from './pegatinas';

type Sitio = 1 | 2 | 3;

/** `puestas`: han cambiado las que lleva la carta. Devuelve cómo volver a leer la colección (al ganar otra). */
export async function montarPegatinas({ puestas }: { puestas: (huecos: Huecos) => void }) {
	const nada = async () => {};
	const raiz = document.querySelector<HTMLElement>('[data-pegatinas]');
	if (!raiz) return nada;
	const lista = raiz.querySelector<HTMLElement>('[data-pg-lista]')!;
	const texto = raiz.querySelector<HTMLElement>('[data-pg-texto]')!;
	const sitios = [...raiz.querySelectorAll<HTMLButtonElement>('[data-pg-sitio]')];

	let casillas: CasillaPegatina[];
	try {
		casillas = await misPegatinas();
	} catch {
		return nada; // sin conexión, o la base aún no tiene pegatinas: el álbum funciona igual, sin este apartado
	}

	const mias = () => casillas.flatMap((c) => (c.oculta ? [] : [c]));
	const enSitio = (s: Sitio) => mias().find((c) => c.hueco === s);
	const primerLibre = () => ([1, 2, 3] as const).find((s) => !enSitio(s)) ?? 1;
	let sitio: Sitio = primerLibre();
	let guardando = false;

	function pintar() {
		raiz!.querySelector('[data-pg-cuenta]')!.textContent = `${mias().length} de ${casillas.length}`;
		sitios.forEach((b, i) => {
			const s = (i + 1) as Sitio;
			const puesta = enSitio(s);
			b.setAttribute('aria-pressed', String(s === sitio));
			b.querySelector('[data-pg-hueco]')!.replaceChildren(...(puesta ? [dibujoPegatina(puesta.id)] : []));
			b.setAttribute('aria-label', `${b.textContent!.trim()}: ${puesta ? PEGATINAS[puesta.id].titulo : 'vacío'}`);
		});
		lista.replaceChildren(
			...casillas.map((c) => {
				const li = document.createElement('li');
				const b = document.createElement('button');
				b.type = 'button';
				b.className = 'pegs-una';
				if (c.oculta) {
					const falta = document.createElement('span');
					falta.className = 'pegs-falta';
					falta.textContent = '?';
					b.append(falta, '???');
					b.setAttribute('aria-label', 'Pegatina sin descubrir');
					b.addEventListener('click', () => (texto.textContent = 'Está escondida en algún rincón de la web. Sigue tocando cosas.'));
				} else {
					b.append(dibujoPegatina(c.id), PEGATINAS[c.id].titulo);
					b.setAttribute('aria-pressed', String(c.hueco !== null));
					b.addEventListener('click', () => void tocar(c.id));
				}
				li.append(b);
				return li;
			}),
		);
		raiz!.hidden = false;
	}

	/** Pega la pegatina en el sitio elegido; si ya estaba justo ahí, la despega */
	async function tocar(id: PegatinaId) {
		if (guardando) return;
		guardando = true;
		const destino = enSitio(sitio)?.id === id ? null : sitio;
		try {
			await ponerPegatina(id, destino);
			casillas = casillas.map((c) => {
				if (c.oculta) return c;
				if (c.id === id) return { ...c, hueco: destino };
				return destino && c.hueco === destino ? { ...c, hueco: null } : c;
			});
			// Al siguiente sitio libre, para seguir pegando
			if (destino && [1, 2, 3].some((s) => !enSitio(s as Sitio))) sitio = primerLibre();
			const indice = [...lista.children].findIndex((li) => li.contains(document.activeElement));
			pintar();
			(lista.children[indice]?.firstElementChild as HTMLElement | undefined)?.focus({ preventScroll: true });
			texto.textContent = PEGATINAS[id].logro;
			puestas(([1, 2, 3] as const).map((s) => enSitio(s)?.id ?? null));
		} catch {
			texto.textContent = 'No se ha podido guardar. Prueba otra vez.';
		} finally {
			guardando = false;
		}
	}

	/** Las que aún no ha visto (las del casino y los dados se ganan en silencio), una detrás de otra */
	async function estrenar() {
		const nuevas = mias().filter((c) => c.nueva);
		if (!nuevas.length) return;
		for (const c of nuevas) await mostrarPegatinaNueva(c.id, { enAlbum: true });
		await pegatinasVistas().catch(() => {});
	}

	sitios.forEach((b, i) =>
		b.addEventListener('click', () => {
			sitio = (i + 1) as Sitio;
			pintar();
			const puesta = enSitio(sitio);
			texto.textContent = puesta ? `${PEGATINAS[puesta.id].titulo}. Tócala abajo para despegarla, o toca otra para cambiarla.` : 'Toca una pegatina para ponerla aquí.';
		}),
	);

	pintar();
	texto.textContent = mias().length ? 'Elige un sitio de la carta y toca una pegatina.' : 'Aún no tienes ninguna. Están escondidas por toda la web.';

	return async () => {
		try {
			casillas = await misPegatinas();
		} catch {
			return;
		}
		pintar();
		await estrenar();
	};
}
