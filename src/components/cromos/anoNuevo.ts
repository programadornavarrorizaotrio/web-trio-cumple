// Año Nuevo (del 31 de diciembre de 2026 a las 22:00 al 2 de enero de 2027 a las 12:00): Enrique no come uvas (es una rana): se come 12 moscas. Están escondidas por toda la web,
// pequeñas y posadas encima de cosas (y una, disfrazada de carta en el álbum); al tocar una, Enrique asoma por una esquina, saca la lengua y se la zampa, y suena una campanada. Con
// las 12, la cuenta atrás, «¡Feliz 2027!» y el premio: la pegatina «Mosca fiestera». (La carta «Brindis», por brindar
// 67 veces con Enrique en Inicio: reto «brindis», en AnoNuevo.astro.)
// Se cuenta con retos.ts (reto «moscas»); los diálogos, en AnoNuevo.astro. Las moscas se ponen encima de la página,
// sin tocar los componentes de cada sección.
import { activo, completo, hechas, pendiente, pillar, RETOS } from './retos';

const RETO = 'moscas';

type Pagina = 'inicio' | 'participantes' | 'estanco' | 'canciones' | 'juegos' | 'fotos';
const PAGINAS: Record<string, Pagina> = {
	'/': 'inicio',
	'/participantes': 'participantes',
	'/estanco': 'estanco',
	'/canciones': 'canciones',
	'/juegos': 'juegos',
	'/fotos': 'fotos',
};

/**
 * Dónde se posa cada mosca: encima de algo de la página (el elemento `sel`, el `n`-ésimo si hay varios) y en qué
 * punto de él (de 0 a 1). Si el elemento no está, en el mismo punto del <main>. `carta`: en vez de posarse, es una
 * carta más del álbum, en la primera funda libre del final. Repartidas sin orden: no son las mismas en cada sección.
 * Cada una lleva su pista para enriquIA. Las piezas, las mismas que en privado.reto (…_retos_ano_nuevo.sql).
 */
interface Sitio {
	pieza: string;
	sel: string;
	n?: number;
	x: number;
	y: number;
	carta?: true;
	pista: string;
}
const SITIOS: Record<Pagina, Sitio[]> = {
	inicio: [
		{ pieza: 'inicio-1', sel: '#inicio .fase.f1 img', x: 0.78, y: 0.93, pista: 'Una se ha posado en uno de los Enriques que salen al principio de Inicio. Mírale los pies.' },
		{ pieza: 'inicio-2', sel: '.caja', n: 4, x: 0.82, y: 0.22, pista: 'Otra está contando los segundos que faltan para la fiesta. Encima de ellos, literal.' },
		{ pieza: 'inicio-3', sel: 'a.hoja', n: 5, x: 0.18, y: 0.45, pista: 'Una descansa en un nenúfar de los de ir a otras secciones. En el de las fotos, creo.' },
	],
	participantes: [
		{ pieza: 'participantes-1', sel: '.libro', x: 0.5, y: 0.97, carta: true, pista: 'Una se ha colado en el álbum haciéndose pasar por carta. Al final, de penúltima: ha echado a alguien de su sitio.' },
		{ pieza: 'participantes-2', sel: '.acceso-personalizar', x: 0.24, y: 0.7, pista: 'En Participantes, una se ha quedado pegada entre los dibujos del botón de Personalizar.' },
	],
	estanco: [
		{ pieza: 'estanco-1', sel: '.est-ranura img', n: 9, x: 0.72, y: 0.32, pista: 'Una está encima de un paquete de tabaco de la máquina. Fumar mata, pero a las moscas les da igual.' },
		{ pieza: 'estanco-2', sel: '.est-bandeja', x: 0.9, y: 0.78, pista: 'Al fondo de la bandeja de la máquina de tabaco, donde cae el paquete, zumba algo.' },
	],
	canciones: [
		{ pieza: 'canciones-1', sel: '.rv-tarjeta', n: 1, x: 0.22, y: 0.78, pista: 'Una se ha subido a uno de los carteles de Canciones, como si fuera de la gira.' },
		{ pieza: 'canciones-2', sel: '.rv-disco', x: 0.72, y: 0.3, pista: 'Una se ha subido al vinilo de la mesa de DJ. Negra sobre negro: búscala bien.' },
	],
	juegos: [{ pieza: 'juegos-1', sel: 'main span.rounded-full.bg-crema-oscuro', n: 4, x: 0.86, y: 0.5, pista: 'En Juegos, una se ha camuflado en las etiquetas de un juego, entre los emojis. Mira bien dónde se juega cada uno.' }],
	fotos: [
		{ pieza: 'fotos-1', sel: '[data-muro] [data-avatar]', n: 4, x: 0.7, y: 0.72, pista: 'Una se ha posado en la foto de perfil de alguien, en Novedades. Míralos bien a la cara.' },
		{ pieza: 'fotos-2', sel: '[data-recuerdos] .album:not([hidden]) .polaroid:not([hidden]) .foto', n: 5, x: 0.3, y: 0.62, pista: 'Otra se ha ido a los Recuerdos, entre las fotos de las ediciones de antes. Una mosca nostálgica.' },
	],
};
const TODOS_SITIOS = Object.values(SITIOS).flat();

const pagina = (): Pagina | undefined => PAGINAS[location.pathname.replace(/\/$/, '') || '/'];
const reducido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Hoy hay moscas */
export const hayMoscas = () => activo(RETO);

// enriquIA en Año Nuevo: de fiesta hasta las 9 de la mañana del 1 de enero y de resaca desde entonces hasta el final. En local y en las previews,
// `?enrique=fiesta` o `?enrique=resaca` lo eligen (se recuerda en la pestaña; si no, de fiesta).
const RESACA_DESDE = Date.parse('2027-01-01T09:00:00+01:00');
const PROBAR_ENRIQUE = 'trio-probar-enrique';
try {
	const q = new URLSearchParams(location.search).get('enrique');
	if (q === 'fiesta' || q === 'resaca') sessionStorage.setItem(PROBAR_ENRIQUE, q);
} catch {
	// Nada
}
/** Cómo está enriquIA hoy: 'fiesta', 'resaca' o null (el resto del año) */
export function modoEnrique(): 'fiesta' | 'resaca' | null {
	if (!hayMoscas()) return null;
	const ahora = Date.now();
	if (ahora >= Date.parse(RETOS[RETO].desde) && ahora < Date.parse(RETOS[RETO].hasta)) return ahora < RESACA_DESDE ? 'fiesta' : 'resaca';
	try {
		return sessionStorage.getItem(PROBAR_ENRIQUE) === 'resaca' ? 'resaca' : 'fiesta';
	} catch {
		return 'fiesta';
	}
}

/** Cuántas le quedan */
const quedan = (lista = hechas(RETO)) => RETOS[RETO].piezas.filter((p) => !lista.includes(p)).length;

/**
 * Para enriquIA: una pista de una de las que quedan, cada vez una (o null si hoy no hay moscas). Si le hablan de
 * uvas, lo primero es aclararlo: es una rana.
 */
export function pistaMoscas(texto = ''): string | null {
	if (!hayMoscas()) return null;
	const uvas = /uva/i.test(texto) ? '¿Uvas? Yo no como uvas, nunca: soy una rana. Lo mío son las moscas. ' : '';
	const lista = hechas(RETO);
	const faltan = TODOS_SITIOS.filter((s) => !lista.includes(s.pieza));
	if (!faltan.length) return `${uvas}Ya me he comido las 12. Estoy lleno y con suerte para todo el año. Gracias por la cena. 🐸`;
	const s = faltan[Math.floor(Math.random() * faltan.length)];
	return `${uvas}Bzzz… ${s.pista} Me ${faltan.length === 1 ? 'queda una' : `quedan ${faltan.length}`}. 🪰`;
}

// ── Sonido (Web Audio, sin archivos): la campanada de la Puerta del Sol ──
let audio: AudioContext | null = null;
function contexto() {
	try {
		audio ??= new AudioContext();
		void audio.resume();
		return audio;
	} catch {
		return null;
	}
}
/** Una campanada: varios tonos de campana que se apagan despacio. `cuando`, en segundos desde ahora. */
export function campanada(cuando = 0, grave = false) {
	const ac = contexto();
	if (!ac) return;
	const t = ac.currentTime + 0.02 + cuando;
	const base = grave ? 262 : 392;
	for (const [mult, vol, dur] of [
		[1, 0.25, 2.6],
		[2, 0.12, 1.8],
		[2.76, 0.08, 1.4],
		[5.4, 0.04, 0.7],
	]) {
		const osc = ac.createOscillator();
		osc.type = 'sine';
		osc.frequency.value = base * mult;
		const g = ac.createGain();
		g.gain.setValueAtTime(0, t);
		g.gain.linearRampToValueAtTime(vol, t + 0.01);
		g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
		osc.connect(g).connect(ac.destination);
		osc.start(t);
		osc.stop(t + dur);
	}
}

// ── Enrique se come la mosca ──
let enrique = '';
/** Enrique asoma por abajo, saca la lengua hasta la mosca y se la lleva. Termina cuando se la ha comido. */
function comer(mosca: HTMLElement): Promise<void> {
	if (reducido() || !enrique) {
		mosca.remove();
		return Promise.resolve();
	}
	const destino = mosca.getBoundingClientRect();
	const rana = document.createElement('div');
	rana.className = 'an-rana';
	rana.setAttribute('aria-hidden', 'true');
	rana.innerHTML = `<img src="${enrique}" alt="" width="160" height="189"><span class="an-gorro">🎉</span><span class="an-nam">¡Ñam!</span>`;
	// Por el lado contrario a la mosca, para que la lengua cruce la pantalla
	const izquierda = destino.left + destino.width / 2 > innerWidth / 2;
	rana.classList.toggle('izq', izquierda);
	document.body.append(rana);
	return new Promise((ok) => {
		requestAnimationFrame(() => {
			rana.classList.add('dentro');
			setTimeout(() => {
				const r = rana.querySelector('img')!.getBoundingClientRect();
				const boca = { x: r.left + r.width * 0.5, y: r.top + r.height * 0.2 };
				const dx = destino.left + destino.width / 2 - boca.x;
				const dy = destino.top + destino.height / 2 - boca.y;
				const lengua = document.createElement('span');
				lengua.className = 'an-lengua';
				lengua.style.cssText = `left:${boca.x}px;top:${boca.y}px;width:${Math.hypot(dx, dy)}px;rotate:${Math.atan2(dy, dx)}rad`;
				document.body.append(lengua);
				// Sale la lengua; al llegar, la mosca se queda pegada en la punta y vuelve con ella
				lengua.animate([{ scale: '0 1' }, { scale: '1 1' }], { duration: 170, easing: 'ease-out', fill: 'forwards' }).finished.then(() => {
					mosca.remove();
					lengua.classList.add('con-mosca');
					return lengua.animate([{ scale: '1 1' }, { scale: '0 1' }], { duration: 220, easing: 'ease-in', fill: 'forwards' }).finished;
				}).then(() => {
					lengua.remove();
					rana.classList.add('nam');
					navigator.vibrate?.(30);
					setTimeout(() => {
						rana.classList.remove('dentro');
						setTimeout(() => rana.remove(), 400);
					}, 900);
					ok();
				});
			}, 260);
		});
	});
}

// ── Las moscas de esta página ──
/** Al tocarla: campanada, Enrique se la come y se apunta */
function alTocar(b: HTMLElement, pieza: string, alComer: (lista: string[]) => void) {
	b.addEventListener('click', async (ev) => {
		ev.preventDefault();
		ev.stopPropagation();
		if (b.dataset.comida !== undefined) return;
		b.dataset.comida = '';
		campanada();
		const [{ hechas: lista }] = await Promise.all([pillar(RETO, pieza), comer(b.querySelector<HTMLElement>('[data-bicho]') ?? b)]);
		b.remove();
		alComer(lista);
	});
}

/**
 * La mosca del álbum: una carta «Mosca» de penúltima, en el sitio de la última carta del álbum, que se corre un
 * puesto (a la primera funda libre) hasta que se la comen. El álbum rehace las hojas al pasar página, así que se
 * vuelve a poner cada vez. Si no queda ninguna funda libre, se posa al pie del álbum.
 */
function cartaMosca(s: Sitio, alComer: (lista: string[]) => void, posarse: () => void) {
	const carpeta = document.querySelector<HTMLElement>('.libro .carpeta');
	if (!carpeta) return posarse();
	const carta = document.createElement('button');
	carta.type = 'button';
	carta.className = 'mini cromo an-carta-mosca';
	carta.setAttribute('aria-label', 'Una carta rara: una mosca. Tócala para que Enrique se la coma');
	carta.innerHTML = `<span class="mini-cara"><span class="mini-cabecera"><span class="mini-nombre">Mosca</span><span class="mini-ps">PS 1</span></span><span class="mini-ilustracion"><span data-bicho class="an-carta-bicho" aria-hidden="true">🪰</span></span><span class="mini-lineas" aria-hidden="true"><i></i><i></i><i></i></span><span class="mini-pie"><span class="mini-numero">Nº 2027</span></span></span>`;
	// Su propia funda (las del álbum son sus cartas: no se tocan, solo se cambian de sitio)
	const funda = document.createElement('li');
	funda.className = 'funda an-funda-mosca';
	funda.append(carta);
	/** La carta que se ha corrido un puesto, para devolverla a su sitio cuando se coman la mosca */
	let corrida: HTMLElement | null = null;
	alTocar(carta, s.pieza, (lista) => {
		observador.disconnect();
		if (funda.isConnected && corrida?.isConnected) {
			const libre = document.createElement('li');
			libre.className = 'funda funda-libre';
			libre.setAttribute('aria-hidden', 'true');
			corrida.replaceWith(libre);
			funda.replaceWith(corrida);
		} else funda.remove();
		alComer(lista);
	});
	let sinFunda = 0;
	const poner = () => {
		if (carta.dataset.comida !== undefined || funda.isConnected) return;
		const hojas = [...carpeta.querySelectorAll<HTMLElement>(':scope > .pagina:not(.volando)')];
		const libre = hojas.flatMap((h) => [...h.querySelectorAll<HTMLElement>(':scope > .funda-libre')])[0];
		if (!libre) {
			if (hojas.length && ++sinFunda > 3) {
				// El álbum está lleno justo: entonces se posa al pie
				observador.disconnect();
				posarse();
			}
			return;
		}
		// La última carta que se ve (con un filtro, la última de las que coinciden): la mosca se pone en su sitio y
		// ella pasa a la primera funda libre, justo detrás
		const ultima = hojas.flatMap((h) => [...h.querySelectorAll<HTMLElement>(':scope > .funda:not(.funda-libre)')]).at(-1);
		corrida = ultima ?? null;
		if (ultima) {
			ultima.replaceWith(funda);
			libre.replaceWith(ultima);
		} else libre.replaceWith(funda);
	};
	const observador = new MutationObserver(poner);
	observador.observe(carpeta, { childList: true, subtree: true });
	poner();
}

function ponerMoscas(alComer: (lista: string[]) => void) {
	const pag = pagina();
	if (!pag) return;
	const pendientes = SITIOS[pag].filter((s) => pendiente(RETO, s.pieza));
	const posadas: { b: HTMLElement; s: Sitio }[] = [];

	const posar = (s: Sitio) => {
		const b = document.createElement('button');
		b.type = 'button';
		b.className = 'an-mosca';
		b.setAttribute('aria-label', 'Una mosca. Tócala para que Enrique se la coma');
		b.innerHTML = '<span data-bicho aria-hidden="true">🪰</span>';
		b.style.animationDelay = `${-Math.random() * 7}s`;
		alTocar(b, s.pieza, alComer);
		document.body.append(b);
		posadas.push({ b, s });
		colocar();
	};
	for (const s of pendientes) {
		if (s.carta) cartaMosca(s, alComer, () => posar(s));
		else posar(s);
	}

	// Se colocan sobre su elemento (en coordenadas de la página) y se recolocan si la página cambia de tamaño
	function colocar() {
		const main = document.querySelector('main');
		for (const { b, s } of posadas) {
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
	if (!pendientes.length) return;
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

// ── El aviso: cuántas lleva (sin decir dónde quedan) ──
let aviso: HTMLElement | null = null;
let quitar = 0;
function avisar(lista: string[]) {
	const faltan = quedan(lista);
	const total = RETOS[RETO].piezas.length;
	aviso ??= Object.assign(document.createElement('div'), { className: 'an-aviso' });
	aviso.setAttribute('role', 'status');
	const fila = document.createElement('p');
	fila.className = 'an-aviso-moscas';
	fila.textContent = RETOS[RETO].piezas.map((p) => (lista.includes(p) ? '🪰' : '·')).join('');
	const titulo = Object.assign(document.createElement('p'), { className: 'an-aviso-titulo', textContent: `¡Campanada ${total - faltan} de ${total}!` });
	const primera = total - faltan === 1;
	const queda = faltan === 1 ? 'Queda la última. ¿Dónde se habrá metido?' : `Quedan ${faltan}, bien escondidas por la web.`;
	const texto = Object.assign(document.createElement('p'), {
		className: 'an-aviso-texto',
		textContent: primera
			? `Ñam. Enrique se come una mosca por campanada, y hay 12 escondidas por toda la web: posadas en cualquier sitio, pequeñitas. Con todas, carta y pegatina de Año Nuevo. Si te atascas, pregúntale a enriquIA.`
			: queda,
	});
	const boton = Object.assign(document.createElement('button'), { type: 'button', className: 'an-aviso-boton', textContent: '¡A por más! 🪰' });
	boton.onclick = (ev) => {
		ev.stopPropagation();
		esconder();
	};
	aviso.replaceChildren(fila, titulo, texto, boton);
	aviso.onclick = primera ? null : () => esconder();
	if (!aviso.isConnected) document.body.append(aviso);
	if ('popover' in aviso) {
		aviso.popover = 'manual';
		if (!aviso.matches(':popover-open')) aviso.showPopover();
	}
	aviso.classList.remove('fuera');
	void aviso.offsetWidth;
	aviso.classList.add('dentro');
	clearTimeout(quitar);
	if (!primera) quitar = window.setTimeout(esconder, 12000);
}
function esconder() {
	if (!aviso) return;
	aviso.classList.replace('dentro', 'fuera');
	setTimeout(() => {
		if (aviso?.classList.contains('fuera') && 'popover' in aviso && aviso.matches(':popover-open')) aviso.hidePopover();
	}, 400);
}

/** Monta el día: las moscas de esta página y, con la última, la celebración (`celebrar`, de AnoNuevo.astro) */
export function montarAnoNuevo(opciones: { enrique: string; celebrar: () => void }) {
	if (!hayMoscas()) return;
	enrique = opciones.enrique;
	ponerMoscas((lista) => {
		if (completo(RETO, lista)) {
			esconder();
			opciones.celebrar();
		} else avisar(lista);
	});
}

/** Ya las tiene todas (para no enseñarle la bienvenida) */
export const moscasCompletas = () => completo(RETO);
