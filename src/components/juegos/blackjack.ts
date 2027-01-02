// Blackjack contra la banca. Es un juego libre (sin tirada ni límite diario): se apuestan puntos propios por mano.
// Reglas: gana quien se acerque más a 21 sin pasarse. El blackjack (21 con las dos primeras cartas) paga 3 a 2,
// lo demás 1 a 1 y el empate devuelve la apuesta. Se puede pedir, plantarse o doblar (una sola carta más y el doble
// de apuesta). Con dos cartas del mismo número se puede separar una vez (dos manos, otra apuesta igual). No hay seguro. La banca se planta con 17 o más, también con un 17 "blando".
//
// Las cartas las reparte el SERVIDOR (`repartirBlackjack` / `jugarBlackjack` en liga.ts → RPC `blackjack_*`), con la
// segunda carta de la banca oculta hasta el final. Aquí solo se pintan y se animan. La mano en curso queda guardada:
// si se cierra la ventana a mitad, al volver se sigue donde estaba.
// TODO(admin): las fichas y la apuesta máxima se editarán desde el admin (CONFIG en liga.ts).
import { bancaCasino, compararManos, esBlackjack, esVip, jugarBlackjack, manoBlackjackAbierta, repartirBlackjack, valorMano, type AccionBlackjack, type Carta, type ManoBlackjack } from './liga';
import { conSigno, crearBanca, crearCrupier, crearFichas, crearMesa, el, esperar } from './casino';
import type { Contexto, Resultado } from './partida';

export const instrucciones =
	'Elige cuántos LP apuestas y reparte. Acércate a 21 sin pasarte y por encima de la banca. Puedes pedir carta, plantarte o doblar, y separar si te salen dos cartas del mismo número. El blackjack paga 3 a 2 y la banca se planta con 17. Desde Gran Maestro se abre la mesa VIP, con fichas de 50 y 100.';

const ROJOS = new Set(['♥', '♦']);

const PAUSA_CARTA = 650;

const MENSAJES_ERROR: Record<string, string> = {
	'sin-puntos': 'No tienes tantos LP para apostar',
	'liga-cerrada': 'La liga ya ha terminado: el casino está cerrado',
	'liga-sin-abrir': 'La liga aún no ha empezado: el casino está cerrado',
	'apuesta-invalida': 'La banca no acepta esa apuesta',
	'sin-equipo': 'Elige equipo antes de apostar',
};

function carta(c: Carta | null) {
	const e = el('span', c ? 'bj-carta' : 'bj-carta bj-oculta');
	if (!c) {
		e.setAttribute('aria-label', 'Carta boca abajo');
		return e;
	}
	if (ROJOS.has(c.palo)) e.classList.add('roja');
	e.setAttribute('aria-label', `${c.rango} de ${c.palo}`);
	e.append(el('span', 'bj-rango', c.rango), el('span', 'bj-palo', c.palo));
	return e;
}

/** Deja en `caja` esas cartas (null: boca abajo) sin tocar las que ya estaban: así solo se anima la que llega */
function ponerCartas(caja: HTMLElement, cartas: (Carta | null)[]) {
	cartas.forEach((c, i) => {
		const clave = c ? c.rango + c.palo : 'oculta';
		const puesta = caja.children[i] as HTMLElement | undefined;
		if (puesta?.dataset.carta === clave) return;
		const nueva = carta(c);
		nueva.dataset.carta = clave;
		if (puesta) puesta.replaceWith(nueva);
		else caja.append(nueva);
	});
	while (caja.children.length > cartas.length) caja.lastElementChild!.remove();
	caja.classList.toggle('montadas', cartas.length > (caja.closest('.separada') ? 3 : 5));
	caja.style.setProperty('--n', String(cartas.length));
}

/** Texto del final de una mano a partir de las cartas y lo ganado */
function desenlace(m: ManoBlackjack): string {
	const mia = valorMano(m.jugador);
	const suya = valorMano(m.banca);
	const neto = m.neto ?? 0;
	if (m.jugador2) {
		const una = (mano: Carta[]) => (valorMano(mano) > 21 ? 'te pasas' : { 1: 'ganas', 0: 'empate', [-1]: 'pierdes' }[compararManos(mano, m.banca)]);
		return `Mano 1: ${una(m.jugador)}. Mano 2: ${una(m.jugador2)}. Total: ${conSigno(neto)}`;
	}
	if (mia > 21) return `Te pasas de 21. Pierdes ${m.apuesta}`;
	if (esBlackjack(m.jugador) && esBlackjack(m.banca)) return 'Blackjack para los dos: empate';
	if (esBlackjack(m.jugador)) return `¡Blackjack! ${conSigno(neto)}`;
	if (esBlackjack(m.banca)) return `Blackjack de la banca. Pierdes ${m.apuesta}`;
	if (suya > 21) return `La banca se pasa (${suya}). ¡Ganas! ${conSigno(neto)}`;
	if (neto > 0) return `${mia} contra ${suya}. ¡Ganas! ${conSigno(neto)}`;
	if (neto < 0) return `${mia} contra ${suya}. Pierdes ${m.apuesta}`;
	return `Empate a ${mia}: recuperas lo apostado`;
}

export async function jugar(area: HTMLElement, senal: AbortSignal, ctx: Contexto): Promise<Resultado> {
	const inicial = await bancaCasino();
	const abierta = await manoBlackjackAbierta().catch(() => null);
	return new Promise((resolve) => {
		let banca = abierta?.puntos ?? inicial.puntos;
		let terminada = false;
		let neto = 0;
		let manos = 0;
		let ganadas = 0;

		const escena = el('div', 'casino-escena bj-escena');
		const marcador = crearBanca();
		const crupier = crearCrupier(ctx.crupierSrc, abierta ? 'Te guardé la mano. ¿Seguimos?' : esVip(inicial.puntos) ? 'La mesa VIP está abierta.' : 'Siéntate, que reparto.');
		const casaEl = el('div', 'bj-mano');
		const casaTotal = el('strong', 'bj-total');
		const jugadorEl = el('div', 'bj-manos');
		const mensaje = el('p', 'ruleta-resultado', 'Elige tu apuesta y reparte');
		mensaje.setAttribute('aria-live', 'polite');
		const fichas = crearFichas();
		const acciones = el('div', 'casino-acciones');
		// Fichas y botones comparten un hueco de alto fijo: la mesa mide lo mismo apostando que jugando
		const zona = el('div', 'bj-zona');
		zona.append(fichas.el, acciones);

		const mesa = el('div', 'bj-mesa');
		const casaEtiqueta = el('p', 'bj-etiqueta', 'Banca ');
		casaEtiqueta.append(casaTotal);
		mesa.append(casaEtiqueta, casaEl, jugadorEl);

		marcador.poner(banca, inicial.prueba);
		fichas.refrescar(banca);

		function boton(texto: string, alPulsar: () => void, secundario = false) {
			const b = el('button', secundario ? 'tirada-boton tirada-boton-sec' : 'tirada-boton', texto);
			b.type = 'button';
			b.addEventListener('click', alPulsar);
			return b;
		}

		const cajas = [1, 2].map(() => {
			const caja = el('div', 'bj-jugador');
			const nombre = el('span', '', 'Tú');
			const total = el('strong', 'bj-total');
			const etiqueta = el('p', 'bj-etiqueta');
			etiqueta.append(nombre, ' ', total);
			const cartas = el('div', 'bj-mano');
			caja.append(etiqueta, cartas);
			return { caja, nombre, total, cartas };
		});
		jugadorEl.append(...cajas.map((x) => x.caja));
		let pintada: string | undefined;

		/** Pinta las cartas. `casa` son las que se ven de la banca; `oculta` añade la que está boca abajo */
		function pintar(m: ManoBlackjack | null, casa: Carta[], oculta: boolean) {
			const manos = m ? (m.jugador2 ? [m.jugador, m.jugador2] : [m.jugador]) : [[]];
			// Mano nueva: fuera las cartas de la anterior, para que se repartan todas
			if (m?.id !== pintada) [casaEl, ...cajas.map((x) => x.cartas)].forEach((x) => x.replaceChildren());
			pintada = m?.id;
			jugadorEl.classList.toggle('separada', manos.length > 1);
			cajas.forEach(({ caja, nombre, total, cartas }, i) => {
				const mano = manos[i] ?? [];
				caja.hidden = i >= manos.length;
				// Con dos manos, se marca la que se está jugando
				const activa = manos.length > 1 && m?.estado === 'en-juego' && m.activa === i + 1;
				caja.classList.toggle('activa', activa);
				if (activa) caja.setAttribute('aria-current', 'true');
				else caja.removeAttribute('aria-current');
				nombre.textContent = manos.length > 1 ? `Mano ${i + 1}` : 'Tú';
				total.textContent = mano.length ? String(valorMano(mano)) : '';
				ponerCartas(cartas, mano);
			});
			ponerCartas(casaEl, oculta ? [...casa, null] : casa);
			casaTotal.textContent = casa.length ? String(valorMano(casa)) : '';
		}

		function fallo(e: unknown) {
			mensaje.className = 'ruleta-resultado mal';
			mensaje.textContent = MENSAJES_ERROR[e instanceof Error ? e.message : ''] ?? 'No se ha podido jugar la mano. Inténtalo otra vez';
		}

		function terminar() {
			if (terminada) return;
			terminada = true;
			// Una mano a medias se queda guardada: al volver al blackjack se sigue
			resolve({
				puntos: neto,
				detalle: manos ? `${manos} ${manos === 1 ? 'mano' : 'manos'}, ${ganadas} ${ganadas === 1 ? 'ganada' : 'ganadas'}` : 'Sin jugar',
			});
		}

		/** Pantalla de entre manos: elegir apuesta y repartir, o salir */
		function entreManos() {
			zona.inert = false;
			fichas.el.hidden = false;
			fichas.refrescar(banca);
			marcador.poner(banca, inicial.prueba);
			const sinPuntos = fichas.valor() === 0;
			if (sinPuntos) {
				mensaje.className = 'ruleta-resultado';
				mensaje.textContent = 'No te quedan LP para apostar';
			}
			acciones.replaceChildren(...(sinPuntos ? [] : [boton(manos ? 'Otra mano' : 'Repartir', () => void repartir())]), boton('Salir', terminar, true));
		}

		/** Mano terminada: se destapa la banca carta a carta y se cuenta el resultado */
		async function cerrar(m: ManoBlackjack) {
			const cuentaBanca = m.banca.length > 2 || !!m.jugador2 || !esBlackjack(m.jugador);
			const viva = [m.jugador, m.jugador2 ?? []].some((mano) => mano.length > 0 && valorMano(mano) <= 21);
			if (viva && cuentaBanca) {
				mensaje.className = 'ruleta-resultado';
				mensaje.textContent = 'Juega la banca…';
				crupier.decir('Me toca a mí…');
			}
			for (let i = 2; i <= m.banca.length; i++) {
				pintar(m, m.banca.slice(0, i), false);
				await esperar(PAUSA_CARTA);
				if (terminada) return;
			}
			const ganancia = m.neto ?? 0;
			banca = m.puntos;
			neto += ganancia;
			manos++;
			if (ganancia > 0) ganadas++;
			document.dispatchEvent(new CustomEvent('liga:cambio'));
			navigator.vibrate?.(ganancia > 0 ? 30 : 10);
			entreManos();
			mensaje.className = `ruleta-resultado ${ganancia > 0 ? 'bien' : ganancia < 0 ? 'mal' : ''}`;
			mensaje.textContent = desenlace(m);
			crupier.decir(ganancia > 0 ? '¡Bien jugado!' : ganancia < 0 ? 'La banca gana esta mano.' : 'Tablas. Otra vuelta.');
		}

		/** Pinta lo que devuelve el servidor y sigue: turno del jugador o fin de la mano */
		async function mostrar(m: ManoBlackjack) {
			banca = m.puntos;
			marcador.poner(banca, inicial.prueba);
			fichas.el.hidden = true; // con la apuesta hecha no pintan nada, y quitan sitio a los botones
			if (m.estado === 'terminada') {
				acciones.replaceChildren();
				pintar(m, m.banca.slice(0, 1), true);
				await esperar(PAUSA_CARTA);
				if (!terminada) await cerrar(m);
				return;
			}
			pintar(m, m.banca, true);
			const puedeDoblar = m.puedeDoblar && banca >= m.apuesta;
			zona.inert = false;
			mensaje.className = 'ruleta-resultado';
			const puedeSeparar = m.puedeSeparar && banca >= m.apuesta;
			mensaje.textContent = m.jugador2 ? `Juega la mano ${m.activa}` : 'Tu turno';
			crupier.decir('¿Carta o te plantas?');
			acciones.replaceChildren(
				boton('Pedir carta', () => void jugada('pedir')),
				boton('Plantarme', () => void jugada('plantarse')),
				...(puedeDoblar ? [boton(`Doblar (${m.apuesta * 2})`, () => void jugada('doblar'), true)] : []),
				...(puedeSeparar ? [boton(`Separar (${m.apuesta * 2})`, () => void jugada('separar'), true)] : []),
			);
		}

		async function jugada(accion: AccionBlackjack) {
			zona.inert = true; // sin apagar los botones: entre jugada y jugada parpadeaban
			try {
				await mostrar(await jugarBlackjack(accion));
			} catch (e) {
				fallo(e);
				const m = await manoBlackjackAbierta().catch(() => null);
				if (m) await mostrar(m);
				else entreManos();
			}
		}

		async function repartir() {
			const puntos = fichas.valor();
			if (puntos === 0 || terminada) return;
			zona.inert = true;
			try {
				await mostrar(await repartirBlackjack(puntos));
			} catch (e) {
				fallo(e);
				entreManos();
			}
		}

		escena.append(crupier.el, crearMesa(marcador.el, mesa, mensaje, zona));
		area.replaceChildren(escena);
		pintar(null, [], false);
		if (abierta) {
			void mostrar(abierta);
		} else {
			entreManos();
		}
		senal.addEventListener('abort', terminar, { once: true });
	});
}
