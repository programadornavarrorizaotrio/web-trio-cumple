// La rana cruza la calle: un toque es un salto adelante y deslizar, a los lados o atrás. Del estanco a la fiesta entre
// coches, patinetes y camiones de cerveza, con un río que se cruza sobre barriles. Si se queda parada, la pilla el
// diablillo. Tres intentos y cuenta el mejor: 2 LP por carril; con los 15 se llega a la fiesta.
// La física y la dificultad están en rana-calle-fisica.ts.
import { MINIJUEGOS } from './liga';
import { ANCHO, CELDA, PACIENCIA, avanzar, crearCruce, saltar, type Cruce, type Fila } from './rana-calle-fisica';
import { cabezaRana, cargarImagen, cartel, crearLienzo } from './lienzo';
import type { Contexto, Resultado } from './partida';

const INTENTOS = 3;
const LP_POR_CARRIL = 2;

export const instrucciones = `Toca para saltar hacia delante y desliza para ir a los lados. Cruza las calles y pasa el río sobre los barriles, sin quedarte parado o te pillará el diablillo. Tienes ${INTENTOS} intentos y cuenta el mejor: ${LP_POR_CARRIL} LP por carril.`;

const MAX = MINIJUEGOS.find((m) => m.id === 'rana-calle')!.maxPuntos;
const PASO = 1 / 120; // la física va siempre a este ritmo, sea cual sea la pantalla
const PAUSA = 900; // ms sin hacer caso a los toques, para no gastar el intento siguiente sin querer
const ALTO = CELDA * 12;
const FILAS_DETRAS = 2; // las que se ven por debajo de la rana
const SUSTO = 3; // segundos parada a partir de los que asoma el diablillo
const UMBRAL = 22; // px de deslizamiento para que no sea un toque
const COLORES = ['#e2293b', '#3f7fd0', '#f0bc44', '#f4f0e6', '#7a4fc0'];
const MENSAJES: Partial<Record<Cruce['estado'], string>> = {
	atropello: '¡Atropello!',
	agua: '¡Al agua!',
	diablillo: '¡Te pilló el diablillo!',
	meta: '¡Has llegado a la fiesta!',
};

const lpDe = (carriles: number) => Math.min(MAX, carriles * LP_POR_CARRIL);

export async function jugar(area: HTMLElement, senal: AbortSignal, { ranaSrc, ladronSrc }: Contexto): Promise<Resultado> {
	const [rana, diablillo] = await Promise.all([cargarImagen(ranaSrc), cargarImagen(ladronSrc)]);
	return new Promise((resolve) => {
		const hud = document.createElement('div');
		hud.className = 'memo-hud';
		const marcadorIntento = document.createElement('span');
		const marcadorMejor = document.createElement('span');
		hud.append(marcadorIntento, marcadorMejor);
		const { lienzo, ctx } = crearLienzo(area, ANCHO, ALTO, 'La rana cruza la calle. Toca para saltar y desliza para ir a los lados.');
		area.replaceChildren(hud, lienzo);

		// --- Estado ---
		let cruce = crearCruce();
		let intento = 1;
		let mejor = 0;
		let fase: 'jugando' | 'caida' | 'fin' = 'jugando';
		let mensaje = 'Toca para saltar';
		/** La fila de abajo del todo, con decimales: la cámara va detrás de la rana */
		let camara = -FILAS_DETRAS;
		let avisado = false;
		let caida = 0; // segundos desde el golpe
		let anterior = performance.now();
		let resto = 0;
		let cuadro = 0;
		let temporizador = 0;

		// --- Dibujo ---
		const arribaDe = (fila: number) => ALTO - (fila - camara + 1) * CELDA;

		function caja(x: number, y: number, ancho: number, alto: number, radio: number, color: string) {
			ctx.beginPath();
			ctx.roundRect(x, y, ancho, alto, radio);
			ctx.fillStyle = color;
			ctx.fill();
		}
		function emoji(texto: string, x: number, y: number, tamano: number) {
			ctx.font = `${tamano}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			ctx.fillStyle = '#000';
			ctx.fillText(texto, x, y);
		}

		/** Los vehículos, vistos desde arriba y mirando a la derecha; los que van al revés se dibujan en espejo */
		function vehiculo(fila: Fila, x: number, largo: number, color: string) {
			ctx.save();
			if (fila.velocidad > 0) ctx.translate(x, 0);
			else {
				ctx.translate(x + largo, 0);
				ctx.scale(-1, 1);
			}
			ctx.fillStyle = 'rgb(0 0 0 / 0.28)';
			ctx.fillRect(2, 9, largo, CELDA - 13);
			if (fila.clase === 'patinete') {
				caja(0, 17, largo, 6, 3, '#1d1d1f');
				caja(largo - 6, 11, 4, 18, 2, '#c9ccd1');
				ctx.beginPath();
				ctx.arc(largo * 0.42, 20, 9, 0, Math.PI * 2);
				ctx.fillStyle = color;
				ctx.fill();
				ctx.lineWidth = 2;
				ctx.strokeStyle = '#1d1d1f';
				ctx.stroke();
			} else if (fila.clase === 'camion') {
				caja(0, 4, largo - 26, CELDA - 8, 3, '#f4f0e6');
				caja(3, 7, largo - 32, CELDA - 14, 2, '#f0bc44');
				caja(largo - 24, 6, 24, CELDA - 12, 5, '#b5301f');
				caja(largo - 11, 9, 6, CELDA - 18, 2, '#243447');
				// La carga se ve siempre del derecho
				for (const i of [0.2, 0.5, 0.8]) emoji('🍺', (largo - 26) * i, CELDA / 2 + 1, 15);
			} else {
				caja(8, 3, 11, CELDA - 6, 2, '#1d1d1f');
				caja(largo - 19, 3, 11, CELDA - 6, 2, '#1d1d1f');
				caja(0, 5, largo, CELDA - 10, 8, color);
				caja(12, 8, largo - 27, CELDA - 16, 5, '#243447');
				caja(20, 8, largo - 43, CELDA - 16, 2, color);
				caja(largo - 3, 8, 3, 6, 1, '#fff6cc');
				caja(largo - 3, CELDA - 14, 3, 6, 1, '#fff6cc');
			}
			ctx.restore();
		}
		function barriles(x: number, largo: number) {
			const uno = largo / 3;
			for (let i = 0; i < 3; i++) {
				const bx = x + i * uno;
				caja(bx + 1, 5, uno - 2, CELDA - 10, 7, '#8a5a30');
				ctx.fillStyle = '#6b4423';
				ctx.fillRect(bx + 2, 14, uno - 4, 1.5);
				ctx.fillRect(bx + 2, 24, uno - 4, 1.5);
				ctx.fillStyle = '#c9ccd1';
				ctx.fillRect(bx + 7, 5, 3, CELDA - 10);
				ctx.fillRect(bx + uno - 10, 5, 3, CELDA - 10);
			}
		}
		function rotulo(texto: string, y: number, fondo: string) {
			caja(ANCHO / 2 - 82, y, 164, 28, 6, fondo);
			ctx.fillStyle = '#f0c14b';
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			ctx.font = '900 18px Georgia, serif';
			ctx.fillText(texto, ANCHO / 2, y + 15);
		}

		function pintarFila(n: number) {
			const fila = cruce.filas[n];
			ctx.save();
			ctx.translate(0, arribaDe(n));
			if (n > cruce.filas.length - 2) {
				// La fiesta
				ctx.fillStyle = n % 2 ? '#7a1f3a' : '#8f2947';
				ctx.fillRect(0, 0, ANCHO, CELDA + 1);
				if (fila) {
					for (let i = 0; i < 18; i++) for (const j of [0, 1]) {
						ctx.fillStyle = (i + j) % 2 ? '#f4f0e6' : '#1d1d1f';
						ctx.fillRect(i * 20, CELDA - 12 + j * 6, 20, 6);
					}
				} else if (n === cruce.filas.length + 1) rotulo('LA FIESTA', 6, '#46290f');
				else for (let i = 0; i < 5; i++) emoji(['🎉', '🍻', '🎶', '🪩', '🎂'][(i + n) % 5], 36 + i * 72, CELDA / 2, 22);
			} else if (!fila || fila.tipo === 'hierba') {
				ctx.fillStyle = n % 2 ? '#9ccb52' : '#a9d160';
				ctx.fillRect(0, 0, ANCHO, CELDA + 1);
				if (n === -1) rotulo('ESTANCO', 6, '#7a1f3a');
				else if (n > 0) for (const i of [0.5, 8.5]) emoji('🌿', (i * CELDA + n * 53) % ANCHO, CELDA / 2, 18);
			} else if (fila.tipo === 'calle') {
				ctx.fillStyle = '#4b4f57';
				ctx.fillRect(0, 0, ANCHO, CELDA + 1);
				// Línea discontinua entre dos carriles de la misma calle
				if (cruce.filas[n + 1]?.tipo === 'calle') {
					ctx.fillStyle = '#d9dbe0';
					for (let x = 8; x < ANCHO; x += 40) ctx.fillRect(x, -1, 20, 2);
				}
				for (const o of fila.cosas) vehiculo(fila, o.x, o.largo, COLORES[o.color]);
			} else {
				ctx.fillStyle = '#3a9bc8';
				ctx.fillRect(0, 0, ANCHO, CELDA + 1);
				ctx.fillStyle = 'rgb(255 255 255 / 0.25)';
				for (let x = (n * 37) % 60; x < ANCHO; x += 60) ctx.fillRect(x, 8 + ((x + n) % 3) * 9, 18, 2);
				for (const o of fila.cosas) barriles(o.x, o.largo);
			}
			ctx.restore();
		}

		function pintarRana() {
			const s = cruce.salto;
			const fila = s ? s.deFila + (s.aFila - s.deFila) * s.t : cruce.fila;
			const vuelo = s ? Math.sin(Math.PI * s.t) : 0;
			ctx.save();
			ctx.translate(cruce.x, arribaDe(fila) + CELDA / 2);
			if (cruce.estado === 'agua') {
				// Se hunde, con las ondas
				ctx.strokeStyle = `rgb(255 255 255 / ${Math.max(0, 0.9 - caida)})`;
				ctx.lineWidth = 3;
				for (const r of [10, 20]) {
					ctx.beginPath();
					ctx.arc(0, 0, r + caida * 26, 0, Math.PI * 2);
					ctx.stroke();
				}
				const hundida = Math.max(0, 1 - caida * 2);
				ctx.scale(hundida, hundida);
			} else if (cruce.estado === 'atropello') ctx.scale(1.25, 0.45);
			else ctx.scale(1 + vuelo * 0.25, 1 + vuelo * 0.25);
			// Las patas, que se estiran al saltar
			ctx.fillStyle = '#5a8f2a';
			for (const lado of [-1, 1]) {
				ctx.beginPath();
				ctx.ellipse(lado * 13, 9 + vuelo * 6, 5, 7 + vuelo * 3, lado * -0.5, 0, Math.PI * 2);
				ctx.fill();
			}
			cabezaRana(ctx, rana, 15);
			ctx.restore();
		}

		function pintarDiablillo() {
			if (cruce.estado !== 'diablillo' && (cruce.estado !== 'cruzando' || cruce.quieta < SUSTO)) return;
			// Se acerca por detrás hasta alcanzarla
			const cerca = Math.min(1, (cruce.quieta - SUSTO) / (PACIENCIA - SUSTO));
			const y = arribaDe(cruce.fila) + CELDA / 2 + (1 - cerca) * CELDA * 3.2 + 12;
			if (diablillo) {
				const alto = 62;
				const ancho = (alto * diablillo.width) / diablillo.height;
				ctx.drawImage(diablillo, cruce.x - ancho / 2, y - alto / 2, ancho, alto);
			} else emoji('😈', cruce.x, y, 34);
		}

		function dibujar() {
			const primera = Math.floor(camara);
			// De arriba abajo, para que los coches no queden tapados por la fila de encima
			for (let n = primera + 12; n >= primera; n--) pintarFila(n);
			pintarRana();
			pintarDiablillo();
			if (fase === 'jugando' && cruce.estado === 'cruzando') {
				ctx.textAlign = 'center';
				ctx.textBaseline = 'middle';
				ctx.font = '900 44px Georgia, serif';
				ctx.lineWidth = 6;
				ctx.strokeStyle = '#46290f';
				ctx.strokeText(String(cruce.cruzados), ANCHO / 2, 40);
				ctx.fillStyle = '#f0c14b';
				ctx.fillText(String(cruce.cruzados), ANCHO / 2, 40);
			}
			if (mensaje) cartel(ctx, mensaje, ANCHO, ALTO * 0.42);
			marcadorIntento.textContent = `Intento ${intento}/${INTENTOS}`;
			marcadorMejor.textContent = `Mejor ${lpDe(Math.max(mejor, cruce.cruzados))} LP`;
		}

		// --- Reglas ---
		function terminar() {
			if (fase === 'fin') return;
			fase = 'fin';
			mejor = Math.max(mejor, cruce.cruzados);
			cancelAnimationFrame(cuadro);
			clearTimeout(temporizador);
			removeEventListener('keydown', alTeclado);
			resolve({ puntos: lpDe(mejor), detalle: `${mejor} ${mejor === 1 ? 'carril' : 'carriles'} en tu mejor intento`, marca: mejor });
		}

		function acabarIntento() {
			const llega = cruce.estado === 'meta';
			mejor = Math.max(mejor, cruce.cruzados);
			fase = 'caida';
			caida = 0;
			mensaje = MENSAJES[cruce.estado] ?? '';
			navigator.vibrate?.(llega ? 30 : [80, 40, 80]);
			if (llega || intento === INTENTOS) {
				temporizador = window.setTimeout(terminar, 1400);
				return;
			}
			temporizador = window.setTimeout(() => {
				intento++;
				cruce = crearCruce();
				camara = -FILAS_DETRAS;
				avisado = false;
				fase = 'jugando';
				mensaje = intento === INTENTOS ? 'Último intento: toca' : 'Toca para volver a cruzar';
			}, PAUSA);
		}

		function bucle(ahora: number) {
			if (fase === 'fin') return;
			// Si la página se queda parada un momento, la partida también: nunca se recupera de golpe
			const dt = Math.min(0.05, Math.max(0, (ahora - anterior) / 1000));
			anterior = ahora;
			if (fase === 'jugando') {
				resto += dt;
				const antes = cruce.cruzados;
				while (resto >= PASO) {
					avanzar(cruce, PASO);
					resto -= PASO;
				}
				if (cruce.cruzados > antes) navigator.vibrate?.(12);
				if (cruce.quieta < SUSTO) avisado = false;
				else if (!avisado) {
					avisado = true;
					navigator.vibrate?.([30, 60, 30]);
				}
				camara += (cruce.lejos - FILAS_DETRAS - camara) * Math.min(1, dt * 9);
				if (cruce.estado !== 'espera' && cruce.estado !== 'cruzando') acabarIntento();
			} else caida += dt;
			dibujar();
			cuadro = requestAnimationFrame(bucle);
		}

		// --- Controles: tocar y deslizar, o las flechas ---
		function mover(lados: number, filas: number) {
			if (fase !== 'jugando') return;
			mensaje = '';
			saltar(cruce, lados, filas);
		}
		const TECLAS: Record<string, [number, number]> = {
			ArrowUp: [0, 1], w: [0, 1], ' ': [0, 1], ArrowDown: [0, -1], s: [0, -1],
			ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0],
		};
		function alTeclado(ev: KeyboardEvent) {
			const tecla = TECLAS[ev.key];
			if (!tecla) return;
			ev.preventDefault();
			if (!ev.repeat) mover(...tecla);
		}
		addEventListener('keydown', alTeclado);

		let origen: { x: number; y: number } | null = null;
		lienzo.addEventListener('pointerdown', (ev) => {
			ev.preventDefault();
			origen = { x: ev.clientX, y: ev.clientY };
			lienzo.setPointerCapture(ev.pointerId);
		});
		// El salto sale en cuanto se desliza; si se levanta el dedo sin deslizar, es un toque
		lienzo.addEventListener('pointermove', (ev) => {
			if (!origen) return;
			const dx = ev.clientX - origen.x;
			const dy = ev.clientY - origen.y;
			if (Math.max(Math.abs(dx), Math.abs(dy)) < UMBRAL) return;
			origen = null;
			if (Math.abs(dx) > Math.abs(dy)) mover(Math.sign(dx), 0);
			else mover(0, dy < 0 ? 1 : -1);
		});
		lienzo.addEventListener('pointerup', () => {
			if (origen) mover(0, 1);
			origen = null;
		});
		lienzo.addEventListener('pointercancel', () => (origen = null));

		cuadro = requestAnimationFrame(bucle);
		senal.addEventListener('abort', terminar, { once: true });
	});
}
