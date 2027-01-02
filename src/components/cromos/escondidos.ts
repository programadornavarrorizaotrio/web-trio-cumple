// Cosas escondidas por la web, puestas encima de la página sin tocar los componentes de cada sección: las moscas de Año Nuevo
// (anoNuevo.ts) y los regalos perdidos de Navidad (regalosPerdidos.ts).

export type Pagina = 'inicio' | 'participantes' | 'estanco' | 'canciones' | 'juegos' | 'fotos';
const PAGINAS: Record<string, Pagina> = {
	'/': 'inicio',
	'/participantes': 'participantes',
	'/estanco': 'estanco',
	'/canciones': 'canciones',
	'/juegos': 'juegos',
	'/fotos': 'fotos',
};
export const pagina = (): Pagina | undefined => PAGINAS[location.pathname.replace(/\/$/, '') || '/'];

/** Encima de qué va: el elemento `sel` (el `n`-ésimo si hay varios) y en qué punto de él (de 0 a 1). Si no está, en el mismo punto del <main>. */
export interface Punto {
	sel: string;
	n?: number;
	x: number;
	y: number;
}

/** Devuelve cómo poner cada cosa en su punto. Se recolocan solas si la página cambia de tamaño. */
export function crearPosador() {
	const puestas: { b: HTMLElement; s: Punto }[] = [];
	// En coordenadas de la página
	function colocar() {
		const main = document.querySelector('main');
		for (const { b, s } of puestas) {
			if (!b.isConnected || b.dataset.comida !== undefined) continue;
			const el = document.querySelectorAll(s.sel)[(s.n ?? 1) - 1] ?? main;
			const r = el?.getBoundingClientRect();
			if (!r || !r.width) {
				b.hidden = true;
				continue;
			}
			b.hidden = false;
			const x = Math.min(Math.max(r.left + r.width * s.x, 24), innerWidth - 24);
			b.style.left = `${x + scrollX}px`;
			b.style.top = `${r.top + r.height * s.y + scrollY}px`;
		}
	}
	function vigilar() {
		const ro = new ResizeObserver(colocar);
		ro.observe(document.body);
		addEventListener('resize', colocar);
		// Lo que se pinta tarde (el álbum, el estanco) aún no está: se mira un rato
		let veces = 0;
		const reloj = setInterval(() => {
			colocar();
			if (++veces > 20) clearInterval(reloj);
		}, 1000);
	}
	return (b: HTMLElement, s: Punto) => {
		if (!puestas.length) vigilar();
		document.body.append(b);
		puestas.push({ b, s });
		colocar();
	};
}
