// La torre de cajas: una caja de tabaco o de cerveza va y viene colgada de una grúa; al tocar, cae. Lo que sobresale se
// corta, así que la siguiente es más estrecha. Encajar tres seguidas clavadas la hace crecer un poco. Tres torres y cuenta
// la mejor: 1 LP por caja, sin final.
// La física y la dificultad están en torre-cajas-fisica.ts.
import { MINIJUEGOS } from './liga';
import { cartel, crearLienzo, escucharDedo } from './lienzo';
import { ALTO_CAJA, ANCHO, avanzar, caido, crearTorre, soltar, type Caja, type Torre } from './torre-cajas-fisica';
import type { Resultado } from './partida';

const TORRES = 3;
const VICTORIA = 15; // cajas para que salga «Victoria»

export const instrucciones = `Toca para soltar cada caja justo encima de la anterior: lo que sobresale se cae y la siguiente es más estrecha. Si clavas tres seguidas, crece. Tienes ${TORRES} torres y cuenta la mejor. 1 LP por caja, sin límite: cada vez van más deprisa.`;

const MAX = MINIJUEGOS.find((m) => m.id === 'torre-cajas')!.maxPuntos;
const PASO = 1 / 120; // la física va siempre a este ritmo, sea cual sea la pantalla
const PAUSA = 1000; // ms sin hacer caso a los toques, para no gastar la torre siguiente sin querer
const ALTO = 480;
const SUELO = 430; // donde se apoya la base
const A_LA_VISTA = 6; // pisos que se ven por debajo antes de que suba la cámara
const COLGADA = 62; // lo que cuelga la caja por encima de la torre
const AVISO = 0.7; // segundos que dura el cartelito de «¡Perfecta!»

// El cielo según se sube: del día a la noche, y de ahí al espacio. [piso, arriba, abajo]
const CIELOS: [number, [number, number, number], [number, number, number]][] = [
	[0, [127, 200, 236], [214, 240, 250]],
	[12, [244, 148, 92], [252, 214, 140]],
	[22, [52, 44, 104], [150, 82, 130]],
	[35, [8, 10, 32], [28, 26, 70]],
];

const lpDe = (cajas: number) => Math.min(MAX, cajas);

export async function jugar(area: HTMLElement, senal: AbortSignal): Promise<Resultado> {
	return new Promise((resolve) => {
		const hud = document.createElement('div');
		hud.className = 'memo-hud';
		const marcadorTorre = document.createElement('span');
		const marcadorMejor = document.createElement('span');
		hud.append(marcadorTorre, marcadorMejor);
		const { lienzo, ctx } = crearLienzo(area, ANCHO, ALTO, 'Una torre de cajas de tabaco y cerveza. Toca para soltar la caja que cuelga de la grúa.');
		area.replaceChildren(hud, lienzo);

		// --- Estado ---
		let torre: Torre = crearTorre();
		let numero = 1;
		let mejor = 0;
		let fase: 'jugando' | 'caida' | 'fin' = 'jugando';
		let mensaje = 'Toca para soltar';
		/** Pisos que ha subido la cámara, con decimales */
		let camara = 0;
		let aviso = 0; // segundos que le quedan al cartelito
		let anterior = performance.now();
		let resto = 0;
		let cuadro = 0;
		let temporizador = 0;

		// --- Dibujo ---
		const arribaDe = (piso: number) => SUELO - (piso + 1 - camara) * ALTO_CAJA;

		function cielo() {
			let i = 0;
			while (i < CIELOS.length - 2 && camara > CIELOS[i + 1][0]) i++;
			const [desde, a1, b1] = CIELOS[i];
			const [hasta, a2, b2] = CIELOS[i + 1];
			const p = Math.max(0, Math.min(1, (camara - desde) / (hasta - desde)));
			const color = (a: number[], b: number[]) => `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * p)).join(' ')})`;
			const fondo = ctx.createLinearGradient(0, 0, 0, ALTO);
			fondo.addColorStop(0, color(a1, a2));
			fondo.addColorStop(1, color(b1, b2));
			ctx.fillStyle = fondo;
			ctx.fillRect(0, 0, ANCHO, ALTO);
			const noche = Math.max(0, Math.min(1, (camara - 16) / 10));
			ctx.fillStyle = `rgb(255 255 255 / ${noche * 0.85})`;
			if (noche) for (let k = 0; k < 40; k++) ctx.fillRect((k * 97) % ANCHO, (((k * 61 + camara * 6) % ALTO) + ALTO) % ALTO, k % 5 ? 1.5 : 2.5, k % 5 ? 1.5 : 2.5);
			ctx.fillStyle = `rgb(255 255 255 / ${0.7 * (1 - noche)})`;
			for (let k = 0; k < 4 && noche < 1; k++) {
				const y = ((k * 150 + 60 + camara * 14) % (ALTO + 120)) - 60;
				const x = (k * 133 + 30) % 320;
				ctx.beginPath();
				ctx.arc(x, y, 15, 0, Math.PI * 2);
				ctx.arc(x + 17, y - 7, 13, 0, Math.PI * 2);
				ctx.arc(x + 32, y, 12, 0, Math.PI * 2);
				ctx.fill();
			}
		}

		/** El suelo y, al fondo, el estanco de donde salen las cajas */
		function calle() {
			const y = arribaDe(-1);
			if (y > ALTO + 190) return;
			ctx.fillStyle = '#b9825a';
			ctx.fillRect(18, y - 118, 130, 118);
			ctx.fillStyle = '#7a1f3a';
			ctx.fillRect(18, y - 118, 130, 26);
			ctx.fillStyle = '#f0c14b';
			ctx.font = '900 16px Georgia, serif';
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			ctx.fillText('ESTANCO', 83, y - 104);
			for (let i = 0; i < 6; i++) {
				ctx.fillStyle = i % 2 ? '#f4f0e6' : '#b5301f';
				ctx.beginPath();
				ctx.roundRect(14 + i * 23, y - 92, 23, 18, [0, 0, 9, 9]);
				ctx.fill();
			}
			ctx.fillStyle = '#5b3a24';
			ctx.fillRect(32, y - 64, 34, 64);
			ctx.fillStyle = '#d8eef5';
			ctx.fillRect(80, y - 62, 54, 34);
			ctx.fillStyle = '#8d949e';
			ctx.fillRect(0, y, ANCHO, ALTO);
			ctx.fillStyle = '#a9aeb7';
			ctx.fillRect(0, y, ANCHO, 6);
			// El palé
			ctx.fillStyle = '#a56c35';
			ctx.fillRect(ANCHO / 2 - 84, y, 168, 5);
			for (const x of [-80, -9, 62]) ctx.fillRect(ANCHO / 2 + x, y + 5, 18, 7);
		}

		/** Una caja, o el trozo que queda de ella: el dibujo es el de la caja entera, recortado */
		function caja(c: Caja, y: number) {
			const { enteraX: x, enteraAncho: w } = c;
			ctx.save();
			ctx.beginPath();
			ctx.rect(c.x, y, c.ancho, ALTO_CAJA);
			ctx.clip();
			if (c.carga === 'cerveza') {
				// Caja de plástico: los botellines asoman por arriba y debajo va el letrero
				ctx.fillStyle = '#8a5a10';
				ctx.fillRect(x, y, w, 13);
				for (let i = 9; i < w - 4; i += 16.5) {
					ctx.fillStyle = '#5a3413';
					ctx.fillRect(x + i - 3.5, y + 4, 7, 10);
					ctx.fillStyle = '#f4f0e6';
					ctx.fillRect(x + i - 3.5, y + 2, 7, 3);
				}
				ctx.fillStyle = '#f0b12a';
				ctx.fillRect(x, y + 12, w, ALTO_CAJA - 12);
				ctx.fillStyle = '#c4861a';
				ctx.fillRect(x, y + ALTO_CAJA - 4, w, 4);
				if (w > 62) {
					ctx.textAlign = 'center';
					ctx.textBaseline = 'middle';
					ctx.fillStyle = '#4a2a0c';
					ctx.font = '900 9px Georgia, serif';
					ctx.fillText('CERVEZA', x + w / 2, y + 19.5);
				}
			} else {
				// Cartón de tabaco: blanco y granate, con su aviso
				ctx.fillStyle = '#f4f0e6';
				ctx.fillRect(x, y, w, ALTO_CAJA);
				ctx.fillStyle = '#9c2139';
				ctx.fillRect(x, y, w, 12);
				ctx.fillStyle = '#1d1d1f';
				ctx.fillRect(x, y + ALTO_CAJA - 7, w, 7);
				ctx.textAlign = 'center';
				ctx.textBaseline = 'middle';
				if (w > 62) {
					ctx.fillStyle = '#9c2139';
					ctx.font = '900 9px Georgia, serif';
					ctx.fillText('TABACO', x + w / 2, y + 18);
				}
				ctx.fillStyle = '#f0c14b';
				for (let i = 10; i < w; i += 20) ctx.fillRect(x + i - 1.5, y + 4, 3, 4);
			}
			ctx.restore();
			ctx.strokeStyle = '#3a2413';
			ctx.lineWidth = 1.5;
			ctx.strokeRect(c.x + 0.75, y + 0.75, Math.max(0, c.ancho - 1.5), ALTO_CAJA - 1.5);
		}

		function grua() {
			const c = torre.colgada;
			const piso = torre.cajas.length;
			const colgada = arribaDe(piso) - COLGADA;
			const centro = c.x + c.ancho / 2;
			ctx.strokeStyle = '#3a2413';
			ctx.lineWidth = 2;
			ctx.beginPath();
			ctx.moveTo(centro, 14);
			ctx.lineTo(centro, colgada - 14);
			if (torre.cayendo === null) {
				ctx.lineTo(c.x + 4, colgada);
				ctx.moveTo(centro, colgada - 14);
				ctx.lineTo(c.x + c.ancho - 4, colgada);
			}
			ctx.stroke();
			ctx.fillStyle = '#f0bc44';
			ctx.fillRect(0, 6, ANCHO, 7);
			ctx.fillStyle = '#3a2413';
			for (let x = 0; x < ANCHO; x += 24) ctx.fillRect(x, 6, 10, 7);
			ctx.fillRect(centro - 12, 4, 24, 12);
			caja(c, colgada + COLGADA * caido(torre));
		}

		function dibujar() {
			cielo();
			calle();
			torre.cajas.forEach((c, piso) => {
				const y = arribaDe(piso);
				if (y < ALTO) caja(c, y);
			});
			for (const z of torre.trozos) {
				const y = arribaDe(z.piso) + z.y;
				ctx.save();
				ctx.translate(z.x + z.ancho / 2, y + ALTO_CAJA / 2);
				ctx.rotate((z.giro * z.y) / 260);
				ctx.translate(-(z.x + z.ancho / 2), -(y + ALTO_CAJA / 2));
				caja(z, y);
				ctx.restore();
			}
			if (fase === 'jugando') grua();

			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			if (torre.estado === 'jugando') {
				ctx.font = '900 44px Georgia, serif';
				ctx.lineWidth = 6;
				ctx.strokeStyle = '#46290f';
				ctx.strokeText(String(torre.colocadas), 46, 52);
				ctx.fillStyle = '#f0c14b';
				ctx.fillText(String(torre.colocadas), 46, 52);
			}
			if (aviso > 0 && torre.ultima !== 'cortada') {
				const arriba = torre.cajas[torre.cajas.length - 1];
				ctx.globalAlpha = Math.min(1, aviso / 0.3);
				ctx.font = '900 20px Georgia, serif';
				ctx.lineWidth = 5;
				ctx.strokeStyle = '#46290f';
				const y = arribaDe(torre.cajas.length - 1) + ALTO_CAJA * 2.1 - (AVISO - aviso) * 20;
				const texto = torre.ultima === 'crece' ? '¡Crece!' : '¡Clavada!';
				ctx.strokeText(texto, arriba.x + arriba.ancho / 2, y);
				ctx.fillStyle = '#c6f26b';
				ctx.fillText(texto, arriba.x + arriba.ancho / 2, y);
				ctx.globalAlpha = 1;
			}
			if (mensaje) cartel(ctx, mensaje, ANCHO, ALTO * 0.42);
			marcadorTorre.textContent = `Torre ${numero}/${TORRES}`;
			marcadorMejor.textContent = `Mejor ${lpDe(Math.max(mejor, torre.colocadas))} LP`;
		}

		// --- Reglas ---
		function terminar() {
			if (fase === 'fin') return;
			fase = 'fin';
			mejor = Math.max(mejor, torre.colocadas);
			cancelAnimationFrame(cuadro);
			clearTimeout(temporizador);
			removeEventListener('keydown', alTeclado);
			soltarDedo();
			resolve({ puntos: lpDe(mejor), detalle: `${mejor} ${mejor === 1 ? 'caja' : 'cajas'} en tu mejor torre`, marca: mejor, victoria: mejor >= VICTORIA });
		}

		function acabarTorre() {
			mejor = Math.max(mejor, torre.colocadas);
			fase = 'caida';
			mensaje = `¡Al suelo! ${torre.colocadas} ${torre.colocadas === 1 ? 'caja' : 'cajas'}`;
			navigator.vibrate?.([80, 40, 80]);
			if (numero === TORRES) {
				temporizador = window.setTimeout(terminar, 1400);
				return;
			}
			temporizador = window.setTimeout(() => {
				numero++;
				torre = crearTorre();
				camara = 0;
				aviso = 0;
				fase = 'jugando';
				mensaje = numero === TORRES ? 'Última torre: toca' : 'Toca para otra torre';
			}, PAUSA);
		}

		function bucle(ahora: number) {
			if (fase === 'fin') return;
			// Si la página se queda parada un momento, la partida también: nunca se recupera de golpe
			const dt = Math.min(0.05, Math.max(0, (ahora - anterior) / 1000));
			anterior = ahora;
			resto += dt;
			aviso = Math.max(0, aviso - dt);
			const antes = torre.colocadas;
			while (resto >= PASO) {
				avanzar(torre, PASO);
				resto -= PASO;
			}
			if (torre.colocadas > antes) {
				const clavada = torre.ultima !== 'cortada';
				aviso = clavada ? AVISO : 0;
				navigator.vibrate?.(clavada ? [15, 30, 15] : 12);
			}
			camara += (Math.max(0, torre.cajas.length - A_LA_VISTA) - camara) * Math.min(1, dt * 7);
			if (fase === 'jugando' && torre.estado === 'caida') acabarTorre();
			dibujar();
			cuadro = requestAnimationFrame(bucle);
		}

		// --- Controles: tocar, o la barra espaciadora ---
		function tocar() {
			if (fase !== 'jugando') return;
			mensaje = '';
			soltar(torre);
		}
		function alTeclado(ev: KeyboardEvent) {
			if (ev.key !== ' ' && ev.key !== 'ArrowDown') return;
			ev.preventDefault();
			if (!ev.repeat) tocar();
		}
		addEventListener('keydown', alTeclado);
		const soltarDedo = escucharDedo(area, { bajar: tocar });

		cuadro = requestAnimationFrame(bucle);
		senal.addEventListener('abort', terminar, { once: true });
	});
}
