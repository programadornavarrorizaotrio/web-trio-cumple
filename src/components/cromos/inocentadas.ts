// Día de los Inocentes (28 de diciembre, alargado al 29): ocho inocentadas escondidas por la web. Cada una, al pillarla, se apunta
// en la base (RPC pillar_inocentada en …_inocentadas.sql) y sale un aviso «🐟 Inocentada 2 de 8» con pistas de las
// que quedan. Con todas, la pegatina «Inocente». Las del álbum, los chibis, Tuenti y el estanco se montan aquí, sobre
// la página (sin tocar sus componentes);
// la carta EX está en Inocentada.astro, enriquIA en EnriquIA.astro, la cuenta atrás en Contador.astro y la rana
// que no se cae al agua en Recorrido.astro.
import { rpcConClave, usaBD } from '../../lib/rpc';
import { EXIGIR_REGISTRO, leerSesion } from '../registro/sesion';
import { esInocentes } from './acabados';
import { pillarEnViaje, viajando } from './viaje';

export type InocentadaId = 'ex' | 'album' | 'enriquia' | 'contador' | 'chibis' | 'nenufar' | 'tuenti' | 'estanco';
export const TODAS: InocentadaId[] = ['ex', 'album', 'enriquia', 'contador', 'chibis', 'nenufar', 'tuenti', 'estanco'];
/** Cómo se llama cada una (para el admin) */
export const NOMBRES_INOCENTADAS: Record<InocentadaId, string> = {
	ex: '🃏 Carta EX',
	album: '🙃 Álbum del revés',
	enriquia: '🤖 enriquIA',
	contador: '⏱️ Cuenta atrás',
	chibis: '🧍 Chibis',
	nenufar: '🐸 Nenúfar',
	tuenti: '💬 Clodgi',
	estanco: '🚬 Estanco',
};
/** Pista de cada una, para el aviso: dónde buscar las que faltan */
const PISTAS: Record<InocentadaId, string> = {
	ex: 'un premio al entrar',
	album: 'el álbum de Participantes',
	enriquia: 'lo que te cuenta enriquIA',
	contador: 'la cuenta atrás de Inicio',
	chibis: 'los tres del trío',
	nenufar: 'el nenúfar que no se toca',
	tuenti: 'un estado de Tuenti',
	estanco: 'la máquina del estanco',
};

// En local y en las previews, `?inocentes` las activa cualquier día (se recuerda en la pestaña)
const PROBAR = 'trio-probar-inocentes';
try {
	if ((import.meta.env.DEV || !EXIGIR_REGISTRO) && new URLSearchParams(location.search).has('inocentes')) sessionStorage.setItem(PROBAR, '1');
} catch {
	// Sin almacenamiento: solo el día 28
}
/** Hoy hay inocentadas */
export function activas(): boolean {
	if (viajando('inocentes')) return true;
	try {
		if (sessionStorage.getItem(PROBAR) === '1') return true;
	} catch {
		// Nada
	}
	return esInocentes();
}

// Las que ya ha pillado, en este móvil (la base es la que manda; esto evita repetirlas al volver a entrar)
const clave = () => `trio-inocentadas:${leerSesion()?.id ?? 'demo'}`;
function hechas(): InocentadaId[] {
	const viaje = viajando('inocentes');
	if (viaje) return (viaje.hechas.inocentes ?? []) as InocentadaId[];
	try {
		return JSON.parse(localStorage.getItem(clave()) ?? '[]');
	} catch {
		return [];
	}
}
function guardar(lista: InocentadaId[]) {
	try {
		localStorage.setItem(clave(), JSON.stringify(lista));
	} catch {
		// Nada
	}
}

/** Hoy toca esta inocentada: aún no la ha pillado */
export const pendiente = (cual: InocentadaId) => activas() && !hechas().includes(cual);

/** La ha pillado: se apunta y se le dice cuántas lleva (o, con todas, la pegatina) */
export async function pillada(cual: InocentadaId) {
	let lista = [...new Set([...hechas(), cual])];
	let pegatina = false;
	const deViaje = viajando('inocentes');
	try {
		if (deViaje) {
			const r = await pillarEnViaje('inocentes', cual);
			lista = r.hechas as InocentadaId[];
			pegatina = r.premio;
		} else if (usaBD()) {
			const r = await rpcConClave<{ hechas: InocentadaId[]; pegatina: boolean }>('pillar_inocentada', { cual });
			lista = [...new Set([...r.hechas, cual])];
			pegatina = r.pegatina;
		} else if (lista.length === TODAS.length) {
			pegatina = (await import('./pegatinas')).darDemo('inocente', true);
		}
	} catch {
		// Sin conexión: se queda apuntada en el móvil. De viaje no vale: al recargar, vuelve a estar
		if (deViaje) return;
	}
	if (!deViaje) guardar(lista);
	if (pegatina) {
		const { mostrarPegatinaNueva } = await import('./cartaNueva');
		await mostrarPegatinaNueva('inocente', { enAlbum: location.pathname.startsWith('/participantes') });
		return;
	}
	avisar(lista);
}

// ── El aviso: un pez y las que quedan ──
let aviso: HTMLElement | null = null;
let quitar = 0;
function avisar(lista: InocentadaId[]) {
	const faltan = TODAS.filter((c) => !lista.includes(c));
	aviso ??= Object.assign(document.createElement('div'), { className: 'inoc-aviso' });
	aviso.setAttribute('role', 'status');
	aviso.innerHTML = '';
	const peces = document.createElement('p');
	peces.className = 'inoc-aviso-peces';
	peces.textContent = TODAS.map((c) => (lista.includes(c) ? '🐟' : '○')).join(' ');
	const titulo = document.createElement('p');
	titulo.className = 'inoc-aviso-titulo';
	titulo.textContent = faltan.length ? `¡Inocentada ${lista.length} de ${TODAS.length}!` : '¡Todas!';
	const texto = document.createElement('p');
	texto.className = 'inoc-aviso-texto';
	// La primera explica el juego y no se va sola: hay que darle al botón
	const primera = lista.length === 1;
	const pistas = `${faltan.length === 1 ? 'Pista' : 'Pistas'}: ${faltan.map((c) => PISTAS[c]).join(', ')}.`;
	texto.textContent = !faltan.length
		? 'Has caído en todas. Mira tus pegatinas.'
		: primera
			? `Hoy hay ${TODAS.length} inocentadas escondidas por la web. Si caes en todas, te llevas una pegatina secreta. ${pistas}`
			: `${faltan.length === 1 ? 'Queda 1 escondida' : `Quedan ${faltan.length} escondidas`} por la web. ${pistas}`;
	const boton = document.createElement('button');
	boton.type = 'button';
	boton.className = 'inoc-aviso-boton';
	boton.textContent = faltan.length ? '¡A buscarlas! 🔍' : 'Vale';
	boton.onclick = (ev) => {
		ev.stopPropagation();
		esconder();
	};
	aviso.append(peces, titulo, texto, boton);
	aviso.onclick = primera ? null : () => esconder();
	if (!aviso.isConnected) document.body.append(aviso);
	// Por encima de cualquier diálogo abierto, si el navegador sabe
	if ('popover' in aviso) {
		aviso.popover = 'manual';
		if (!aviso.matches(':popover-open')) aviso.showPopover();
	}
	aviso.classList.remove('fuera');
	void aviso.offsetWidth;
	aviso.classList.add('dentro');
	clearTimeout(quitar);
	if (!primera) quitar = window.setTimeout(esconder, 15000);
}
function esconder() {
	if (!aviso) return;
	aviso.classList.replace('dentro', 'fuera');
	setTimeout(() => {
		if (aviso?.classList.contains('fuera') && 'popover' in aviso && aviso.matches(':popover-open')) aviso.hidePopover();
	}, 400);
}

/** Un pez que salta desde un sitio de la página */
export function saltaPez(desde: Element) {
	const r = desde.getBoundingClientRect();
	const pez = document.createElement('span');
	pez.className = 'inoc-pez';
	pez.textContent = '🐟';
	pez.style.left = `${r.left + r.width / 2}px`;
	pez.style.top = `${r.top + r.height / 2}px`;
	document.body.append(pez);
	pez.addEventListener('animationend', () => pez.remove());
}

// ── El álbum cabeza abajo (Participantes) ──
// Las hojas de la carpeta salen giradas, con un cartel. El primer toque en la carpeta las endereza: ¡inocente!
function albumDelReves() {
	const carpeta = document.querySelector<HTMLElement>('.libro .carpeta');
	const libro = carpeta?.closest<HTMLElement>('.libro');
	if (!carpeta || !libro) return;
	carpeta.classList.add('inoc-reves');
	const cartel = document.createElement('p');
	cartel.className = 'inoc-cartel';
	cartel.textContent = '😱 Ups, se ha caído el álbum. Toca una carta para darle la vuelta.';
	libro.before(cartel);
	const enderezar = (ev: Event) => {
		ev.preventDefault();
		ev.stopPropagation();
		carpeta.removeEventListener('click', enderezar, true);
		carpeta.classList.remove('inoc-reves');
		cartel.textContent = '🐟 ¡Inocente! El álbum estaba perfectamente.';
		cartel.classList.add('pillado');
		saltaPez(ev.target as Element);
		setTimeout(() => cartel.remove(), 4000);
		void pillada('album');
	};
	carpeta.addEventListener('click', enderezar, true);
}

// ── Los chibis con los cuerpos cambiados (Inicio) ──
// Cada nombre lleva el cuerpo del siguiente. El primer toque en cualquiera los devuelve a su sitio: ¡inocente!
function chibisCambiados() {
	const figuras = [...document.querySelectorAll<HTMLElement>('[data-chibi]')];
	const visores = figuras.map((f) => f.querySelector('model-viewer'));
	if (figuras.length < 2 || visores.some((v) => !v)) return;
	const originales = visores.map((v) => {
		const poster = v!.querySelector<HTMLImageElement>('img[slot="poster"]');
		return { src: v!.getAttribute('src')!, poster: poster?.getAttribute('src') ?? '' };
	});
	const poner = (desfase: number) =>
		visores.forEach((v, i) => {
			const o = originales[(i + desfase) % originales.length];
			v!.setAttribute('src', o.src);
			v!.querySelector<HTMLImageElement>('img[slot="poster"]')?.setAttribute('src', o.poster);
		});
	poner(1);
	const rana = document.querySelector<HTMLElement>('[data-bocadillo-rana]');
	const antes = rana?.textContent ?? '';
	if (rana) rana.textContent = 'Hoy los tres están… raros. ¿No notas nada?';
	const arreglar = (ev: Event) => {
		ev.preventDefault();
		ev.stopPropagation();
		figuras.forEach((f) => f.removeEventListener('click', arreglar, true));
		poner(0);
		figuras.forEach((f) => {
			f.classList.add('inoc-salta');
			f.addEventListener('animationend', () => f.classList.remove('inoc-salta'), { once: true });
		});
		if (rana) {
			rana.textContent = '🐟 ¡Inocente! Se habían cambiado los cuerpos.';
			setTimeout(() => (rana.textContent = antes), 5000);
		}
		saltaPez(ev.currentTarget as Element);
		void pillada('chibis');
	};
	figuras.forEach((f) => f.addEventListener('click', arreglar, true));
}

// ── Tuenti: el sorteo de Clodgi (Fotos) ──
// Clodgi (un invitado de verdad) ha publicado un estado: «like o respuesta y te doy una pegatina» (lo pone
// …_inocentadas.sql). Hoy se le añade un «Me gusta», va fijado arriba de Novedades (lo ordena Fotos.astro) y, al
// darle a Me gusta o a Comentar, Clodgi contesta: ¡inocente! Responder sigue funcionando de verdad. Sin base de datos (pruebas), uno de ejemplo.
export const SORTEO_CLODGI = '🎁 SORTEO:';
function sorteoDeClodgi() {
	const muro = document.querySelector<HTMLElement>('[data-muro]');
	const molde = document.querySelector<HTMLTemplateElement>('[data-plantilla-estado]');
	if (!muro || !molde) return;
	let pillado = false;

	// El de ejemplo, para las pruebas sin base de datos y para los viajes, por si el de verdad ya no está en el muro
	let ejemplo: HTMLElement | null = null;
	if (!usaBD() || viajando('inocentes')) {
		ejemplo = molde.content.firstElementChild!.cloneNode(true) as HTMLElement;
		const cara = Object.assign(document.createElement('span'), { textContent: '🤖', className: 'inoc-clodgi-cara' });
		ejemplo.querySelector('[data-avatar]')!.replaceChildren(cara);
		ejemplo.querySelector('[data-autor]')!.textContent = 'Clodgi';
		ejemplo.querySelector('[data-texto]')!.textContent = `${SORTEO_CLODGI} regalo una pegatina secreta a todo el que le dé a Me gusta o responda a este estado. Solo hoy. ¡Corred!`;
		ejemplo.querySelector('[data-hace]')!.textContent = 'hace 5 minutos';
		ejemplo.querySelector('[data-borrar]')?.remove();
	}

	function caer(li: HTMLElement, desde: Element) {
		if (pillado) return;
		pillado = true;
		const respuesta = document.createElement('p');
		respuesta.className = 'inoc-clodgi';
		respuesta.innerHTML = '<b>Clodgi</b> 🐟 ¡Inocente! Las pegatinas no se regalan, se ganan. Aunque esta te cuenta como inocentada.';
		li.querySelector('[data-hilo]')?.prepend(respuesta);
		saltaPez(desde);
		void pillada('tuenti');
	}
	/** Le pone el «Me gusta» y lo que pasa al tocar (una vez por cada vez que el muro lo pinta) */
	function preparar(li: HTMLElement) {
		if (li.dataset.inocClodgi !== undefined) return;
		li.dataset.inocClodgi = '';
		const comentar = li.querySelector<HTMLButtonElement>('[data-comentar]');
		if (!comentar) return;
		const gusta = comentar.cloneNode(true) as HTMLButtonElement;
		gusta.removeAttribute('data-comentar');
		gusta.textContent = pillado ? '❤️ Te gusta' : '❤️ Me gusta';
		gusta.classList.add('ml-2');
		comentar.after(gusta);
		gusta.addEventListener('click', () => {
			gusta.textContent = '❤️ Te gusta';
			caer(li, gusta);
		});
		comentar.addEventListener('click', () => caer(li, comentar));
	}
	const esElSorteo = (li: Element) =>
		/clodgi/i.test(li.querySelector('[data-autor]')?.textContent ?? '') && (li.querySelector('[data-texto]')?.textContent ?? '').startsWith(SORTEO_CLODGI);

	// El muro se repinta entero al cambiar de pestaña o cargar más: cada vez se busca, se prepara y se sube arriba
	// (solo en Novedades, no en la pestaña del 67)
	const poner = () => {
		if (muro.hidden || !muro.firstElementChild || document.querySelector('[data-pestana="seis7"][aria-pressed="true"]')) return;
		const li = [...muro.children].find((x) => x !== ejemplo && esElSorteo(x)) ?? ejemplo;
		if (!(li instanceof HTMLElement)) return;
		preparar(li);
		if (muro.firstElementChild !== li) muro.prepend(li);
	};
	new MutationObserver(poner).observe(muro, { childList: true, attributes: true, attributeFilter: ['hidden'] });
	poner();
}

// ── Estanco: el paquete de 6.767 € ──
// Un paquete de los de siempre marca hoy 6.767,00 €. Al sacarlo para el carrito no entra: ¡inocente! y vuelve a su
// precio de verdad. Solo cambia lo que se lee: el precio con el que cuenta el estanco no se toca.
function paqueteDe6767() {
	const ranuras = [...document.querySelectorAll<HTMLButtonElement>('.est-cristal [data-producto]')].filter((r) => !r.disabled && !r.hasAttribute('data-tirado'));
	const ranura = ranuras[5 % Math.max(1, ranuras.length)];
	const linea = ranura?.querySelector('.est-etiqueta > span');
	// El precio es el texto suelto que va detrás del código de la ranura
	const precio = linea && [...linea.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && /\d/.test(n.textContent ?? ''));
	if (!ranura || !precio) return;
	const real = precio.textContent!;
	const etiquetaReal = ranura.getAttribute('aria-label') ?? '';
	precio.textContent = '6.767 €';
	ranura.setAttribute('aria-label', etiquetaReal.replace(/, [^,]*€.*$/, ', 6.767 €'));
	const caer = (ev: Event) => {
		if (!ranura.contains(ev.target as Node)) return;
		ev.stopPropagation();
		ev.preventDefault();
		document.removeEventListener('click', caer, true);
		precio.textContent = real;
		ranura.setAttribute('aria-label', etiquetaReal);
		ranura.classList.add('inoc-salta');
		ranura.addEventListener('animationend', () => ranura.classList.remove('inoc-salta'), { once: true });
		saltaPez(ranura);
		const cartel = document.createElement('p');
		cartel.className = 'inoc-cartel pillado';
		cartel.textContent = `🐟 ¡Inocente! ¿De verdad ibas a pagar 6.767 € por un paquete? Cuesta ${real.trim()}. Ahora sí lo puedes sacar.`;
		ranura.closest('.est-maquina')?.before(cartel);
		cartel.scrollIntoView({ behavior: 'smooth', block: 'center' });
		setTimeout(() => cartel.remove(), 8000);
		void pillada('estanco');
	};
	// En la fase de captura del documento: antes de que el estanco lo meta en el carrito
	document.addEventListener('click', caer, true);
}

/** Monta las inocentadas de la página en la que está (las que le quedan) */
export function montarInocentadas() {
	if (!activas()) return;
	if (pendiente('album')) albumDelReves();
	if (pendiente('chibis')) chibisCambiados();
	if (pendiente('tuenti')) sorteoDeClodgi();
	if (pendiente('estanco')) paqueteDe6767();
}
