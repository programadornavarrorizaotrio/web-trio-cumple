// La rana voladora: tocas y aletea; sin tocar, cae. Hay que colarse por los huecos de las torres de ladrillo.
// Tres vuelos y cuenta el mejor, para que un choque tonto en la primera torre no se cargue el día.
// 1 LP por torre, sin final: cada torre es más difícil que la anterior. La física y la dificultad están en rana-voladora-fisica.ts.
import { MINIJUEGOS } from './liga';
import { ALTO, ANCHO, ANCHO_TORRE, RADIO, RANA_X, SUELO, avanzar, crearVuelo, saltar, type Vuelo } from './rana-voladora-fisica';
import type { Contexto, Resultado } from './partida';

const VUELOS = 3;
const VICTORIA = 15; // torres para que salga «Victoria»

export const instrucciones = `Toca la pantalla para que la rana aletee y cuélala por los huecos de las torres. Tienes ${VUELOS} vuelos y cuenta el mejor. 1 LP por torre, sin límite: cada vez va más deprisa, con huecos más pequeños y torres que se mueven.`;

const MAX = MINIJUEGOS.find((m) => m.id === 'rana-voladora')!.maxPuntos;
const PASO = 1 / 120; // la física va siempre a este ritmo, sea cual sea la pantalla
const PAUSA_CAIDA = 700; // ms sin hacer caso a los toques, para no gastar el vuelo siguiente sin querer

const lpDe = (torres: number) => Math.min(MAX, torres);

function cargar(src: string): Promise<HTMLImageElement | null> {
	return new Promise((resolve) => {
		const img = new Image();
		img.onload = () => resolve(img);
		img.onerror = () => resolve(null);
		img.src = src;
	});
}

export async function jugar(area: HTMLElement, senal: AbortSignal, { ranaSrc }: Contexto): Promise<Resultado> {
	const rana = await cargar(ranaSrc);
	return new Promise((resolve) => {
		const escala = Math.min(area.clientWidth || 340, ANCHO) / ANCHO;
		const dpr = window.devicePixelRatio || 1;
		const lienzo = document.createElement('canvas');
		lienzo.className = 'conga-lienzo';
		lienzo.width = Math.round(ANCHO * escala * dpr);
		lienzo.height = Math.round(ALTO * escala * dpr);
		lienzo.style.width = `${ANCHO * escala}px`;
		lienzo.style.height = `${ALTO * escala}px`;
		lienzo.setAttribute('role', 'img');
		lienzo.setAttribute('aria-label', 'La rana voladora. Toca para aletear.');
		const ctx = lienzo.getContext('2d')!;
		ctx.scale(escala * dpr, escala * dpr);

		const hud = document.createElement('div');
		hud.className = 'memo-hud';
		const marcadorVuelo = document.createElement('span');
		const marcadorMejor = document.createElement('span');
		hud.append(marcadorVuelo, marcadorMejor);
		area.replaceChildren(hud, lienzo);

		// --- Estado ---
		let vuelo: Vuelo = crearVuelo();
		let numero = 1;
		let mejor = 0;
		/** `espera`: a que se toque para despegar */
		let fase: 'espera' | 'volando' | 'caida' | 'fin' = 'espera';
		let mensaje = 'Toca para volar';
		let aleteo = 0; // segundos que quedan de alas arriba
		let recorrido = 0;
		let anterior = 0;
		let resto = 0;
		let cuadro = 0;
		let temporizador = 0;

		// --- Dibujo ---
		function ladrillos(x: number, y: number, alto: number) {
			ctx.save();
			ctx.beginPath();
			ctx.rect(x, y, ANCHO_TORRE, alto);
			ctx.clip();
			ctx.fillStyle = '#8f3d25';
			ctx.fillRect(x, y, ANCHO_TORRE, alto);
			const h = 14;
			const w = ANCHO_TORRE / 2;
			for (let fila = 0; fila * h < alto; fila++) {
				for (let col = -1; col < 3; col++) {
					ctx.fillStyle = (fila + col) % 3 ? '#c4593a' : '#b34e31';
					ctx.fillRect(x + col * w + (fila % 2 ? w / 2 : 0) + 1, y + fila * h + 1, w - 2, h - 2);
				}
			}
			ctx.restore();
		}
		function torre(x: number, y: number, alto: number, remate: number) {
			ladrillos(x, y, alto);
			ctx.strokeStyle = '#46290f';
			ctx.lineWidth = 2;
			ctx.strokeRect(x, y, ANCHO_TORRE, alto);
			// Remate de piedra en el borde del hueco
			ctx.fillStyle = '#f0c14b';
			ctx.fillRect(x - 3, remate, ANCHO_TORRE + 6, 12);
			ctx.strokeRect(x - 3, remate, ANCHO_TORRE + 6, 12);
		}
		function nube(x: number, y: number, r: number) {
			ctx.beginPath();
			ctx.arc(x, y, r, 0, Math.PI * 2);
			ctx.arc(x + r, y - r * 0.4, r * 0.8, 0, Math.PI * 2);
			ctx.arc(x + r * 1.9, y, r * 0.75, 0, Math.PI * 2);
			ctx.fill();
		}
		function ala(lado: 1 | -1) {
			ctx.save();
			ctx.scale(lado, 1);
			ctx.translate(12, 2);
			ctx.rotate(aleteo > 0 ? -0.75 : 0.35);
			ctx.beginPath();
			ctx.ellipse(9, 0, 13, 6, 0, 0, Math.PI * 2);
			ctx.fillStyle = '#ffffff';
			ctx.fill();
			ctx.lineWidth = 1.5;
			ctx.strokeStyle = '#6b8fa3';
			ctx.stroke();
			ctx.restore();
		}
		function dibujar() {
			ctx.fillStyle = '#9fd8ef';
			ctx.fillRect(0, 0, ANCHO, ALTO);
			ctx.fillStyle = 'rgb(255 255 255 / 0.75)';
			[60, 210, 350].forEach((x, i) => {
				const ciclo = ANCHO + 120;
				nube(((((x - recorrido * 0.25) % ciclo) + ciclo) % ciclo) - 60, 70 + i * 75, 15 + i * 3);
			});
			for (const t of vuelo.torres) {
				if (t.x > ANCHO + 10 || t.x < -ANCHO_TORRE - 10) continue;
				const arriba = t.centro - t.hueco / 2;
				const abajo = t.centro + t.hueco / 2;
				torre(t.x, -4, arriba + 4, arriba - 12);
				torre(t.x, abajo, ALTO - SUELO - abajo, abajo);
			}
			ctx.fillStyle = '#6c9a2c';
			ctx.fillRect(0, ALTO - SUELO, ANCHO, SUELO);
			ctx.fillStyle = '#a9d160';
			ctx.fillRect(0, ALTO - SUELO, ANCHO, 7);

			// La rana: solo la cabeza, como en la conga, con sus alas y mirando hacia donde va
			ctx.save();
			ctx.translate(RANA_X, vuelo.y);
			ctx.rotate(Math.max(-0.4, Math.min(0.9, vuelo.v / 550)));
			ala(1);
			ala(-1);
			const r = RADIO + 4;
			ctx.beginPath();
			ctx.arc(0, 0, r, 0, Math.PI * 2);
			ctx.fillStyle = '#c6f26b';
			ctx.fill();
			if (rana) {
				ctx.save();
				ctx.clip();
				ctx.drawImage(rana, rana.width * 0.24, 0, rana.width * 0.52, rana.width * 0.52, -r, -r, r * 2, r * 2);
				ctx.restore();
			}
			ctx.lineWidth = 2;
			ctx.strokeStyle = '#46290f';
			ctx.stroke();
			ctx.restore();

			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			if (fase === 'volando') {
				ctx.font = '900 44px Georgia, serif';
				ctx.lineWidth = 6;
				ctx.strokeStyle = '#46290f';
				ctx.strokeText(String(vuelo.pasadas), ANCHO / 2, 48);
				ctx.fillStyle = '#f0c14b';
				ctx.fillText(String(vuelo.pasadas), ANCHO / 2, 48);
			}
			if (mensaje) {
				ctx.fillStyle = 'rgb(70 41 15 / 0.82)';
				ctx.fillRect(0, ALTO * 0.62, ANCHO, 64);
				ctx.fillStyle = '#f0c14b';
				ctx.font = '900 25px Georgia, serif';
				ctx.fillText(mensaje, ANCHO / 2, ALTO * 0.62 + 33);
			}
			marcadorVuelo.textContent = `Vuelo ${numero}/${VUELOS}`;
			marcadorMejor.textContent = `Mejor ${lpDe(Math.max(mejor, vuelo.pasadas))} LP`;
		}

		// --- Reglas ---
		function terminar() {
			if (fase === 'fin') return;
			fase = 'fin';
			mejor = Math.max(mejor, vuelo.pasadas);
			cancelAnimationFrame(cuadro);
			clearTimeout(temporizador);
			removeEventListener('keydown', alTeclado);
			resolve({ puntos: lpDe(mejor), detalle: `${mejor} ${mejor === 1 ? 'torre' : 'torres'} en tu mejor vuelo`, marca: mejor, victoria: mejor >= VICTORIA });
		}

		function acabarVuelo() {
			mejor = Math.max(mejor, vuelo.pasadas);
			fase = 'caida';
			mensaje = `¡Ay! ${vuelo.pasadas} ${vuelo.pasadas === 1 ? 'torre' : 'torres'}`;
			navigator.vibrate?.([80, 40, 80]);
			dibujar();
			if (numero === VUELOS) {
				temporizador = window.setTimeout(terminar, 1200);
				return;
			}
			temporizador = window.setTimeout(() => {
				numero++;
				vuelo = crearVuelo();
				fase = 'espera';
				mensaje = numero === VUELOS ? 'Último vuelo: toca' : 'Toca para volver a volar';
				dibujar();
			}, PAUSA_CAIDA);
		}

		function bucle(ahora: number) {
			if (fase !== 'volando') return;
			// Si la página se queda parada un momento, el vuelo también: nunca se recupera de golpe
			const dt = Math.min(0.05, (ahora - anterior) / 1000);
			anterior = ahora;
			resto += dt;
			aleteo = Math.max(0, aleteo - dt);
			recorrido += dt * 100;
			const antes = vuelo.pasadas;
			while (resto >= PASO) {
				avanzar(vuelo, PASO);
				resto -= PASO;
			}
			if (vuelo.pasadas > antes) navigator.vibrate?.(12);
			if (vuelo.estado !== 'volando') return acabarVuelo();
			dibujar();
			cuadro = requestAnimationFrame(bucle);
		}

		// --- Controles: tocar, o espacio / flecha arriba ---
		function tocar() {
			if (fase === 'espera') {
				fase = 'volando';
				mensaje = '';
				resto = 0;
				anterior = performance.now();
				cuadro = requestAnimationFrame(bucle);
			}
			if (fase !== 'volando') return;
			saltar(vuelo);
			aleteo = 0.14;
		}
		function alTeclado(ev: KeyboardEvent) {
			if (ev.key !== ' ' && ev.key !== 'ArrowUp') return;
			ev.preventDefault();
			if (!ev.repeat) tocar();
		}
		lienzo.addEventListener('pointerdown', (ev) => {
			ev.preventDefault();
			tocar();
		});
		addEventListener('keydown', alTeclado);

		dibujar();
		senal.addEventListener('abort', terminar, { once: true });
	});
}
