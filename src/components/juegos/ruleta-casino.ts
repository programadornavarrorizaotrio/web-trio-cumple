// Ruleta de casino con apuesta: 37 casillas, del 1 al 36 y el 67 (que ocupa el sitio del 0 de la ruleta europea).
// Es un juego libre (sin tirada ni límite diario): se apuestan puntos propios, se gira, y se puede repetir.
// En cada giro se puede apostar a varias cosas a la vez: se elige una ficha y se toca cada casilla donde ponerla.
// Si se acierta se cobra según lo que se arriesga (1 a 1, 2 a 1 o 35 a 1). Si sale el 67 gana la banca, salvo a quien
// haya apostado al 67 (como al 0 en una ruleta real).
//
// El giro lo hace el SERVIDOR (`girarRuleta` en liga.ts → RPC `girar_ruleta`): aquí solo se anima la rueda hasta
// la casilla que ha salido.
// TODO(admin): las fichas y la apuesta máxima se editarán desde el admin (CONFIG en liga.ts).
import { bancaCasino, CONFIG, esVip, ganaRuleta, girarRuleta, PAGO_RULETA, type ApuestaHecha, type ApuestaRuleta } from './liga';
import { conSigno, crearBanca, crearCrupier, crearFichas, crearMesa, el, esperar } from './casino';
import type { Contexto, Resultado } from './partida';

export const instrucciones =
	'Elige una ficha y toca dónde ponerla: puedes apostar a varias cosas en el mismo giro. Si aciertas cobras: 1 a 1 en color y par/impar, 2 a 1 en las docenas y 35 a 1 en los números (1 LP en cada uno). Desde Gran Maestro se abre la mesa VIP, con fichas de 50 y 100. Si sale el 67, la banca se lo queda todo, salvo que hayas apostado al 67.';

// La casilla de la banca: el 67 ocupa el sitio del 0 de la ruleta europea
const BANCA = 67;

// Orden de las casillas, en el sentido de las agujas del reloj (como la ruleta europea)
const ORDEN = [BANCA, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const ROJOS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const colorDe = (n: number) => (n === BANCA ? 'verde' : ROJOS.has(n) ? 'rojo' : 'negro');
const PINTURA = { verde: '#2e8b3d', rojo: '#c0392b', negro: '#1d1d1f' };

const DURACION_GIRO = 4300;
const VUELTAS = 5;

const APUESTAS: { id: ApuestaRuleta; texto: string }[] = [
	{ id: 'rojo', texto: 'Rojo' },
	{ id: 'negro', texto: 'Negro' },
	{ id: 'par', texto: 'Par' },
	{ id: 'impar', texto: 'Impar' },
	{ id: 'd1', texto: '1–12' },
	{ id: 'd2', texto: '13–24' },
	{ id: 'd3', texto: '25–36' },
];
const nombre = (a: ApuestaHecha) => (a.apuesta === 'numero' ? `el ${a.numero}` : APUESTAS.find((x) => x.id === a.apuesta)!.texto.toLowerCase());

const MENSAJES_ERROR: Record<string, string> = {
	'sin-puntos': 'No tienes tantos LP para apostar',
	'liga-cerrada': 'La liga ya ha terminado: el casino está cerrado',
	'liga-sin-abrir': 'La liga aún no ha empezado: el casino está cerrado',
	'apuesta-invalida': 'La banca no acepta esa apuesta',
	'sin-equipo': 'Elige equipo antes de apostar',
};

/** Dibuja la ruleta con la casilla de la banca centrada arriba y el resto en sentido horario */
function dibujarRueda(lienzo: HTMLCanvasElement, lado: number) {
	const dpr = window.devicePixelRatio || 1;
	lienzo.width = lado * dpr;
	lienzo.height = lado * dpr;
	const ctx = lienzo.getContext('2d')!;
	ctx.scale(dpr, dpr);
	const c = lado / 2;
	const R = c - 2;
	const paso = (Math.PI * 2) / ORDEN.length;

	ctx.translate(c, c);
	ORDEN.forEach((n, i) => {
		ctx.beginPath();
		ctx.moveTo(0, 0);
		ctx.arc(0, 0, R, -Math.PI / 2 + i * paso - paso / 2, -Math.PI / 2 + i * paso + paso / 2);
		ctx.closePath();
		ctx.fillStyle = PINTURA[colorDe(n)];
		ctx.fill();
		ctx.lineWidth = 1;
		ctx.strokeStyle = '#f0c14b';
		ctx.stroke();
		// Número, escrito a lo largo del radio (de dentro hacia fuera) para que quepan los de dos cifras
		ctx.save();
		ctx.rotate(i * paso);
		ctx.translate(0, -R * 0.8);
		ctx.rotate(-Math.PI / 2);
		ctx.fillStyle = '#fbf4e4';
		ctx.font = `500 ${R * 0.15}px sans-serif`;
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText(String(n), 0, 0);
		ctx.restore();
	});
	// Centro de la rueda
	ctx.beginPath();
	ctx.arc(0, 0, R * 0.62, 0, Math.PI * 2);
	ctx.fillStyle = '#46290f';
	ctx.fill();
	ctx.lineWidth = 3;
	ctx.strokeStyle = '#f0c14b';
	ctx.stroke();
	ctx.beginPath();
	ctx.arc(0, 0, R * 0.2, 0, Math.PI * 2);
	ctx.fillStyle = '#f0c14b';
	ctx.fill();
}

export async function jugar(area: HTMLElement, senal: AbortSignal, ctx: Contexto): Promise<Resultado> {
	const inicial = await bancaCasino();
	return new Promise((resolve) => {
		/** Lo que hay puesto en la mesa, por casilla ('negro', 'numero-7'…) */
		const puestas = new Map<string, ApuestaHecha>();
		const casillas = new Map<string, HTMLButtonElement>();
		let girando = false;
		let terminada = false;
		let banca = inicial.puntos;
		let rotacion = 0;
		let neto = 0;
		let giros = 0;
		let aciertos = 0;

		const escena = el('div', 'casino-escena');
		const marcador = crearBanca();
		const crupier = crearCrupier(ctx.crupierSrc, esVip(inicial.puntos) ? 'La mesa VIP está abierta.' : '¡Hagan juego, señores!');
		const rueda = el('div', 'ruleta-rueda');
		const lienzo = document.createElement('canvas');
		rueda.append(lienzo, el('span', 'ruleta-marca'));
		dibujarRueda(lienzo, 288);

		const fichas = crearFichas();
		const apuestasEl = el('div', 'ruleta-apuestas');
		const numerosEl = el('div', 'ruleta-numeros');
		const numerosTitulo = el('p', 'ruleta-nota', `Números: ${CONFIG.apuestaMaximaNumero} LP en cada uno, ${PAGO_RULETA.numero} a 1`);
		const quitar = el('button', 'ruleta-quitar', 'Quitar las apuestas');
		quitar.type = 'button';
		const acciones = el('div', 'casino-acciones');
		const resultado = el('p', 'ruleta-resultado', 'Elige tu apuesta');
		resultado.setAttribute('aria-live', 'polite');
		const girar = el('button', 'tirada-boton', '¡Girar!');
		girar.type = 'button';
		girar.disabled = true;
		const salir = el('button', 'tirada-boton tirada-boton-sec', 'Salir');
		salir.type = 'button';

		marcador.poner(banca, inicial.prueba);
		fichas.refrescar(banca);

		const total = () => [...puestas.values()].reduce((suma, a) => suma + a.cantidad, 0);

		/** Las fichas puestas, los botones y el mensaje. `aviso` sustituye al mensaje normal */
		function actualizar(aviso = '') {
			const enJuego = total();
			casillas.forEach((b, clave) => {
				const a = puestas.get(clave);
				b.classList.toggle('sel', !!a);
				b.setAttribute('aria-pressed', String(!!a));
				b.disabled = girando;
				const ficha = b.querySelector('.ruleta-ficha');
				if (ficha) ficha.textContent = a ? String(a.cantidad) : '';
			});
			girar.disabled = girando || enJuego === 0 || enJuego > banca;
			girar.textContent = enJuego ? `¡Girar! (${enJuego} LP)` : '¡Girar!';
			quitar.disabled = girando || !puestas.size;
			if (girando) return;
			resultado.className = aviso ? 'ruleta-resultado mal' : 'ruleta-resultado';
			resultado.textContent =
				aviso ||
				(banca === 0
					? 'No te quedan LP para apostar'
					: !enJuego
						? 'Elige ficha y toca dónde apostar'
						: enJuego > banca
							? `Has puesto ${enJuego} y te quedan ${banca}: quita alguna`
							: `${enJuego} LP en ${puestas.size} ${puestas.size === 1 ? 'apuesta' : 'apuestas'}`);
		}

		/** Pone la ficha elegida en una casilla; si ya estaba esa misma ficha, la quita */
		function poner(clave: string, apuesta: ApuestaRuleta, numero: number | null) {
			if (girando) return;
			const cantidad = apuesta === 'numero' ? CONFIG.apuestaMaximaNumero : fichas.valor();
			const antes = puestas.get(clave)?.cantidad ?? 0;
			// Sin LP para ninguna ficha, tocar una apuesta puesta también la quita
			if (antes && (antes === cantidad || cantidad === 0)) puestas.delete(clave);
			else if (cantidad === 0 || total() - antes + cantidad > banca) return actualizar('No te llegan los LP para esa apuesta');
			else puestas.set(clave, { apuesta, numero, cantidad });
			actualizar();
		}

		quitar.addEventListener('click', () => {
			puestas.clear();
			actualizar();
		});

		APUESTAS.forEach((a) => {
			const b = el('button', 'ruleta-apuesta');
			b.type = 'button';
			b.dataset.color = a.id === 'rojo' || a.id === 'negro' ? a.id : '';
			b.append(a.texto, el('small', '', `${PAGO_RULETA[a.id]} a 1`), el('span', 'ruleta-ficha'));
			b.addEventListener('click', () => poner(a.id, a.id, null));
			casillas.set(a.id, b);
			apuestasEl.append(b);
		});
		// Como en la mesa real: 3 filas de 12 (arriba 3, 6, 9… 36; abajo 1, 4, 7… 34) y el 67 en su propia fila
		const mesa = [3, 2, 1].flatMap((fila) => Array.from({ length: 12 }, (_, col) => col * 3 + fila));
		for (const n of [...mesa, BANCA]) {
			const b = el('button', 'ruleta-numero', String(n));
			b.type = 'button';
			b.dataset.color = colorDe(n);
			b.addEventListener('click', () => poner(`numero-${n}`, 'numero', n));
			casillas.set(`numero-${n}`, b);
			numerosEl.append(b);
		}

		function terminar() {
			if (terminada) return;
			terminada = true;
			resolve({
				puntos: neto,
				detalle: giros ? `${giros} ${giros === 1 ? 'giro' : 'giros'}, ${aciertos} ${aciertos === 1 ? 'acierto' : 'aciertos'}` : 'Sin girar',
			});
		}

		girar.addEventListener('click', async () => {
			const apuestas = [...puestas.values()];
			const apostado = total();
			if (girando || apostado === 0 || apostado > banca) return;
			girando = true;
			actualizar();
			salir.disabled = true;
			fichas.bloquear(true);
			resultado.className = 'ruleta-resultado';
			resultado.textContent = 'Girando…';
			crupier.decir('¡No va más!');
			// Los botones quedan debajo de la rueda: se sube para verla girar
			rueda.scrollIntoView({ block: 'center', behavior: 'smooth' });

			// El servidor gira y apunta el resultado ANTES de la animación: cerrar la ventana no evita perder
			let ganador: number;
			let acierta: boolean;
			let ganancia: number;
			try {
				const giro = await girarRuleta(apuestas);
				({ casilla: ganador, gana: acierta, neto: ganancia, puntos: banca } = giro);
			} catch (e) {
				girando = false;
				salir.disabled = false;
				fichas.bloquear(false);
				actualizar();
				resultado.textContent = MENSAJES_ERROR[e instanceof Error ? e.message : ''] ?? 'No se ha podido apostar. Inténtalo otra vez';
				crupier.decir('Vaya, no ha entrado la apuesta.');
				return;
			}
			neto += ganancia;
			giros++;
			if (acierta) aciertos++;

			// La rueda gira hasta dejar la casilla ganadora bajo la marca de arriba, siempre hacia delante
			const paso = 360 / ORDEN.length;
			const destino = (360 - ((ORDEN.indexOf(ganador) * paso) % 360)) % 360;
			rotacion = Math.floor(rotacion / 360) * 360 + 360 * VUELTAS + destino;
			void lienzo.offsetWidth;
			lienzo.style.transform = `rotate(${rotacion}deg)`;
			await esperar(DURACION_GIRO);
			// Se avisa al parar (si no, el ascenso saldría antes que el número) y, si ha ganado, con un momento para celebrarlo
			window.setTimeout(() => document.dispatchEvent(new CustomEvent('liga:cambio')), acierta ? 1800 : 0);
			if (terminada) return;

			const color = colorDe(ganador);
			const acertadas = apuestas.filter((a) => ganaRuleta(a, ganador)).map(nombre).join(', ');
			let texto = `Salió el ${ganador} ${color}. `;
			let clase = 'mal';
			if (ganador === BANCA && acierta) {
				texto = `¡Salió el 67 y apostaste al 67! ${conSigno(ganancia)}${inicial.prueba ? '' : '. Mira tu carta en Participantes'}`;
				clase = 'bien';
				crupier.decir('¡Six seven, six seven!');
			} else if (ganador === BANCA) {
				texto = `¡Salió el 67! La banca se queda tus ${apostado}`;
				crupier.decir('¡Six seven, six seven!');
			} else if (acierta) {
				// Con varias apuestas se puede acertar alguna y aun así perder en total
				texto += `Aciertas ${acertadas}. Total: ${conSigno(ganancia)}`;
				clase = ganancia > 0 ? 'bien' : ganancia < 0 ? 'mal' : '';
				crupier.decir(ganancia > 0 ? '¡Enhorabuena! Eso se cobra.' : 'Algo has pillado, pero no te llega.');
			} else {
				texto += `Pierdes ${apostado}`;
				crupier.decir('Suerte para la próxima.');
			}
			navigator.vibrate?.(ganador === BANCA && !acierta ? [80, 40, 80] : acierta ? 30 : 10);

			girando = false;
			salir.disabled = false;
			marcador.poner(banca, inicial.prueba);
			fichas.bloquear(false);
			fichas.refrescar(banca);
			// Las apuestas se quedan puestas para repetir, salvo las de la mesa VIP si se ha salido de ella
			const maxima = esVip(banca) ? CONFIG.apuestaMaximaVip : CONFIG.apuestaMaximaCasino;
			puestas.forEach((a, clave) => a.cantidad > maxima && puestas.delete(clave));
			actualizar();
			// Se deja a la vista lo que acaba de pasar hasta que cambie la apuesta
			resultado.className = `ruleta-resultado ${clase}`;
			resultado.textContent = texto;
		});

		salir.addEventListener('click', terminar);

		escena.append(crupier.el, crearMesa(marcador.el, rueda, resultado, fichas.el, apuestasEl, numerosTitulo, numerosEl, quitar, acciones));
		acciones.append(girar, salir);
		area.replaceChildren(escena);
		actualizar();
		senal.addEventListener('abort', terminar, { once: true });
	});
}
