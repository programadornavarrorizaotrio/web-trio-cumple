// El portero de la fiesta: llega gente a la puerta y se desliza a la derecha para dejarla pasar o a la izquierda para
// echarla. Las normas se van sumando y cambiando, y cada vez hay menos tiempo. Tres vidas: 1 LP por acierto, sin final.
// Las normas, quién llega y la dificultad están en portero-normas.ts.
import { MINIJUEGOS } from './liga';
import { cabezaRana, cargarImagen, cartel, corazones, crearLienzo, emoji, enBucle, escucharDedo, letrero } from './lienzo';
import { VIDAS, avanzar, crearPuerta, decidir, empezar, type Persona } from './portero-normas';
import type { Contexto, Resultado } from './partida';

const VICTORIA = 15; // aciertos para que salga «Victoria»

export const instrucciones = `Eres el portero. Desliza a la derecha para dejar pasar y a la izquierda para echar, según las normas del cartel: hay que cumplirlas todas. Se van sumando y cambian, y cada vez tienes menos tiempo. El diablillo no entra nunca. Tienes ${VIDAS} vidas. 1 LP por acierto, sin límite.`;

const MAX = MINIJUEGOS.find((m) => m.id === 'portero')!.maxPuntos;
const ANCHO = 360;
const ALTO = 480;
const ACERA = 446;
const UMBRAL = 48; // lo que hay que deslizar, en unidades del tablero
const SALIR = 0.28; // segundos que tarda en irse quien ya está decidido
const LLEGAR = 0.22;
const CAMISETAS = { roja: '#d8263a', azul: '#2f6fd0', verde: '#3f9a4a', blanca: '#f4f0e6' };
const PIELES = ['#f6cfa5', '#e3ac7c', '#b97a4c', '#f9dcc0'];
const PELOS = ['#3a2413', '#1d1d1f', '#a5652a', '#d9a441'];
const TINTA = '#3a2413';

const lpDe = (aciertos: number) => Math.min(MAX, aciertos);

export async function jugar(area: HTMLElement, senal: AbortSignal, { ranaSrc, ladronSrc }: Contexto): Promise<Resultado> {
	const [rana, diablillo] = await Promise.all([cargarImagen(ranaSrc), cargarImagen(ladronSrc)]);
	return new Promise((resolve) => {
		const hud = document.createElement('div');
		hud.className = 'memo-hud';
		const marcadorVidas = document.createElement('span');
		const marcadorPuntos = document.createElement('span');
		hud.append(marcadorVidas, marcadorPuntos);
		const { lienzo, ctx } = crearLienzo(area, ANCHO, ALTO, 'La puerta de la fiesta. Desliza a la derecha para dejar pasar y a la izquierda para echar.');
		area.replaceChildren(hud, lienzo);

		// --- Estado ---
		const puerta = crearPuerta();
		let fase: 'jugando' | 'cerrada' | 'fin' = 'jugando';
		let desde: number | null = null; // donde se ha puesto el dedo
		let arrastre = 0;
		let yendose = 1; // segundos desde la última decisión
		let salioDe = 0; // por dónde iba al soltarla
		let reloj = 0;
		let temporizador = 0;

		// --- Dibujo ---
		function pieza(x: number, y: number, ancho: number, alto: number, radio: number | number[], color: string) {
			ctx.beginPath();
			ctx.roundRect(x, y, ancho, alto, radio);
			ctx.fillStyle = color;
			ctx.fill();
			ctx.stroke();
		}
		function bola(x: number, y: number, r: number, color: string) {
			ctx.beginPath();
			ctx.arc(x, y, r, 0, Math.PI * 2);
			ctx.fillStyle = color;
			ctx.fill();
		}

		function calle() {
			ctx.fillStyle = '#3b2a5c';
			ctx.fillRect(0, 0, ANCHO, ALTO);
			ctx.strokeStyle = 'rgb(255 255 255 / 0.07)';
			ctx.lineWidth = 2;
			for (let y = 150, f = 0; y < ACERA; y += 24, f++) for (let x = f % 2 ? -24 : 0; x < ANCHO; x += 48) ctx.strokeRect(x, y, 48, 24);
			// La puerta, a la derecha, con la fiesta dentro
			ctx.fillStyle = '#7a1f3a';
			ctx.fillRect(282, 196, 78, ACERA - 196);
			const luz = ctx.createLinearGradient(290, 0, ANCHO, 0);
			luz.addColorStop(0, `hsl(${(reloj * 60) % 360} 85% 62%)`);
			luz.addColorStop(1, '#ffe9a8');
			ctx.fillStyle = luz;
			ctx.fillRect(291, 206, 69, ACERA - 206);
			ctx.fillStyle = 'rgb(255 233 168 / 0.16)';
			ctx.beginPath();
			ctx.moveTo(291, 206);
			ctx.lineTo(150, ACERA);
			ctx.lineTo(291, ACERA);
			ctx.fill();
			emoji(ctx, '🎉', 328, 228 + Math.sin(reloj * 3) * 2, 26);
			// El cubo de la calle, a la izquierda
			ctx.fillStyle = '#5c616b';
			ctx.fillRect(0, ACERA, ANCHO, ALTO - ACERA);
			ctx.fillStyle = '#a9aeb7';
			ctx.fillRect(0, ACERA, ANCHO, 5);
			ctx.fillStyle = '#c4122f';
			ctx.fillRect(204, ACERA + 1, 156, 9);
		}

		/** Alguien de pie, con los pies en el origen; mide unos 200 de alto */
		function dibujarPersona(p: Persona) {
			ctx.lineJoin = 'round';
			ctx.lineCap = 'round';
			ctx.strokeStyle = TINTA;
			if (p.diablillo) {
				bola(0, -95, 82, 'rgb(226 41 59 / 0.3)');
				if (diablillo) {
					const ancho = 112;
					const alto = (ancho * diablillo.height) / diablillo.width;
					ctx.drawImage(diablillo, -ancho / 2, -alto, ancho, alto);
				} else emoji(ctx, '😈', 0, -90, 110);
				return;
			}
			const piel = PIELES[(p.id * 7) % PIELES.length];
			const pelo = PELOS[(p.id * 3) % PELOS.length];
			const camiseta = CAMISETAS[p.camiseta];
			ctx.lineWidth = 3;
			// Piernas
			pieza(-25, -60, 21, 56, 4, '#39415a');
			pieza(4, -60, 21, 56, 4, '#39415a');
			pieza(-32, -10, 29, 11, 6, '#1d1d1f');
			pieza(3, -10, 29, 11, 6, '#1d1d1f');
			// Brazos
			for (const lado of [-1, 1]) {
				const arriba = lado === -1 ? p.regalo : p.bebida || p.globo;
				const mx = lado * (arriba ? 52 : 47);
				const my = arriba ? -84 : -62;
				for (const [grosor, color] of [[21, TINTA], [15, camiseta]] as const) {
					ctx.beginPath();
					ctx.moveTo(lado * 32, -117);
					ctx.lineTo(mx, my);
					ctx.lineWidth = grosor;
					ctx.strokeStyle = color;
					ctx.stroke();
				}
				ctx.strokeStyle = TINTA;
				ctx.lineWidth = 3;
				bola(mx, my, 9, piel);
				ctx.stroke();
			}
			// Cuerpo y cabeza
			pieza(-37, -130, 74, 76, [20, 20, 8, 8], camiseta);
			if (p.id % 3 === 1) pieza(-37, -182, 74, 60, [30, 30, 10, 10], pelo); // melena
			bola(0, -160, 33, piel);
			ctx.stroke();
			ctx.fillStyle = pelo;
			ctx.beginPath();
			ctx.arc(0, -164, 34, Math.PI * 1.02, Math.PI * 1.98);
			ctx.fill();
			bola(-12, -157, 3.5, '#1d1d1f');
			bola(12, -157, 3.5, '#1d1d1f');
			ctx.beginPath();
			ctx.arc(0, -143, 9, 0.25, Math.PI - 0.25);
			ctx.stroke();
			// Lo que lleva
			if (p.bigote) {
				ctx.fillStyle = '#1d1d1f';
				ctx.beginPath();
				ctx.moveTo(0, -149);
				ctx.quadraticCurveTo(-12, -156, -23, -143);
				ctx.quadraticCurveTo(-10, -138, 0, -143);
				ctx.quadraticCurveTo(10, -138, 23, -143);
				ctx.quadraticCurveTo(12, -156, 0, -149);
				ctx.fill();
			}
			if (p.gafas) {
				pieza(-26, -167, 23, 16, [3, 3, 8, 8], '#111');
				pieza(3, -167, 23, 16, [3, 3, 8, 8], '#111');
				ctx.beginPath();
				ctx.moveTo(-32, -164);
				ctx.lineTo(32, -164);
				ctx.stroke();
				ctx.fillStyle = 'rgb(255 255 255 / 0.5)';
				ctx.fillRect(-22, -164, 6, 3);
				ctx.fillRect(7, -164, 6, 3);
			}
			if (p.gorra) {
				ctx.beginPath();
				ctx.arc(0, -172, 33, Math.PI, 0);
				ctx.closePath();
				ctx.fillStyle = '#7a4fc0';
				ctx.fill();
				ctx.stroke();
				pieza(-4, -178, 52, 9, 5, '#5d37a0');
			}
			if (p.corona) {
				const y = p.gorra ? -203 : -188;
				ctx.beginPath();
				for (const [px, py] of [[-25, 0], [-29, -30], [-13, -14], [0, -34], [13, -14], [29, -30], [25, 0]]) ctx.lineTo(px, y + py);
				ctx.closePath();
				ctx.fillStyle = '#f0c14b';
				ctx.fill();
				ctx.stroke();
			}
			if (p.regalo) {
				pieza(-76, -110, 40, 32, 3, '#ff9f1c');
				ctx.fillStyle = '#fff';
				ctx.fillRect(-60, -108, 7, 28);
				ctx.fillRect(-74, -98, 36, 6);
				ctx.beginPath();
				ctx.ellipse(-64, -115, 8, 5, 0.5, 0, Math.PI * 2);
				ctx.ellipse(-49, -115, 8, 5, -0.5, 0, Math.PI * 2);
				ctx.fill();
				ctx.stroke();
			}
			if (p.globo) {
				ctx.lineWidth = 2;
				ctx.beginPath();
				ctx.moveTo(54, -86);
				ctx.quadraticCurveTo(48, -130, 66, -162);
				ctx.stroke();
				ctx.lineWidth = 3;
				ctx.beginPath();
				ctx.ellipse(67 + Math.sin(reloj * 3) * 2, -187, 20, 25, 0, 0, Math.PI * 2);
				ctx.fillStyle = '#ff7ac0';
				ctx.fill();
				ctx.stroke();
			}
			if (p.bebida) {
				pieza(44, -108, 20, 30, [2, 2, 5, 5], '#f2b32c');
				pieza(42, -115, 24, 10, 5, '#fffaf0');
			}
		}

		function persona(p: Persona, x: number, escala: number, alfa: number) {
			ctx.save();
			ctx.globalAlpha = alfa;
			ctx.translate(ANCHO / 2 - 12 + x, ACERA + 14);
			ctx.rotate(x / 900);
			ctx.scale(escala * 1.06, escala * 1.06);
			dibujarPersona(p);
			ctx.restore();
		}

		function cartelNormas() {
			const filas = puerta.normas.map((n, i) => ({ texto: n.texto, icono: n.icono, nueva: puerta.nueva === i }));
			if (puerta.conCorona) filas.push({ texto: 'Con corona, entra siempre', icono: '👑', nueva: puerta.nueva === 'corona' });
			ctx.fillStyle = '#1f2a24';
			ctx.fillRect(0, 0, ANCHO, 136);
			ctx.fillStyle = '#a56c35';
			ctx.fillRect(0, 132, ANCHO, 5);
			const alto = 30;
			const y0 = 66 - ((filas.length - 1) * alto) / 2;
			filas.forEach((f, i) => {
				const y = y0 + i * alto;
				if (f.nueva) {
					ctx.fillStyle = `rgb(240 193 75 / ${0.75 + Math.sin(reloj * 9) * 0.25})`;
					ctx.beginPath();
					ctx.roundRect(24, y - 14, ANCHO - 48, 28, 8);
					ctx.fill();
				}
				emoji(ctx, f.icono, 48, y + 1, 19);
				ctx.fillStyle = f.nueva ? '#3a2413' : '#fffaf0';
				ctx.font = '900 19px Georgia, serif';
				ctx.textAlign = 'left';
				ctx.textBaseline = 'middle';
				ctx.fillText(f.texto, 72, y + 1);
			});
			// El tiempo
			const p = puerta.estado === 'jugando' && puerta.pausa <= 0 ? puerta.queda / puerta.total : 1;
			ctx.fillStyle = '#1d1d1f';
			ctx.fillRect(0, 137, ANCHO, 11);
			ctx.fillStyle = p > 0.5 ? '#7ac74f' : p > 0.25 ? '#f0c14b' : '#e2293b';
			ctx.fillRect(0, 139, ANCHO * p, 7);
		}

		function dibujar() {
			calle();
			const { ultima } = puerta;
			const leyendo = puerta.nueva !== null && puerta.estado === 'jugando';
			const fallo = ultima && !ultima.bien && (puerta.pausa > LLEGAR || fase !== 'jugando');

			// Quien espera en la puerta
			if (fase === 'jugando' && puerta.pausa <= LLEGAR) {
				const p = 1 - Math.max(0, puerta.pausa) / LLEGAR;
				persona(puerta.persona, arrastre, 0.8 + 0.2 * p, p);
			}
			if (fallo) persona(ultima.persona, salioDe * Math.max(0, 1 - yendose / SALIR), 1, 1); // se queda, para ver qué llevaba
			else if (ultima && yendose < SALIR) {
				const p = yendose / SALIR;
				persona(ultima.persona, salioDe + (ultima.dentro ? 1 : -1) * 240 * p, 1, 1 - p * 0.7);
			}
			ctx.save();
			ctx.translate(324, ACERA - 6);
			cabezaRana(ctx, rana, 23);
			ctx.restore();

			cartelNormas();
			const fuerza = Math.min(1, Math.abs(arrastre) / UMBRAL);
			letrero(ctx, '← Fuera', 52, ALTO - 15, 17, arrastre < 0 && fuerza >= 1 ? '#ff8b7a' : '#ffffff');
			letrero(ctx, 'Pasa →', ANCHO - 48, ALTO - 15, 17, arrastre > 0 && fuerza >= 1 ? '#c6f26b' : '#ffffff');
			if (arrastre && fase === 'jugando') {
				ctx.globalAlpha = fuerza;
				letrero(ctx, arrastre > 0 ? 'PASA' : 'FUERA', ANCHO / 2 - 12 + arrastre * 0.6, 196, 34, arrastre > 0 ? '#c6f26b' : '#ff8b7a');
				ctx.globalAlpha = 1;
			}
			if (puerta.estado === 'espera') cartel(ctx, 'Desliza: pasa o fuera', ANCHO, 200);
			else if (fase === 'cerrada') cartel(ctx, `${ultima?.motivo} ¡Despedido!`, ANCHO, 184);
			else if (fallo) cartel(ctx, ultima.motivo, ANCHO, 184);
			else if (leyendo) cartel(ctx, '¡Norma nueva!', ANCHO, 250);
			else if (ultima?.bien && yendose < 0.5) letrero(ctx, '+1', ultima.dentro ? 300 : 60, 230 - yendose * 40, 26, '#c6f26b');
			marcadorVidas.textContent = corazones(puerta.vidas, VIDAS);
			marcadorPuntos.textContent = `${lpDe(puerta.aciertos)} LP`;
		}

		// --- Reglas ---
		function terminar() {
			if (fase === 'fin') return;
			fase = 'fin';
			parar();
			clearTimeout(temporizador);
			removeEventListener('keydown', alTeclado);
			soltarDedo();
			const n = puerta.aciertos;
			resolve({ puntos: lpDe(n), detalle: `${n} ${n === 1 ? 'acierto' : 'aciertos'} en la puerta`, marca: n, victoria: n >= VICTORIA });
		}

		let vista = puerta.ultima;
		const parar = enBucle((dt) => {
			reloj += dt;
			yendose += dt;
			avanzar(puerta, dt);
			if (puerta.ultima !== vista) {
				// Se acaba de decidir, con el dedo o porque se ha acabado el tiempo
				vista = puerta.ultima;
				yendose = 0;
				salioDe = arrastre;
				arrastre = 0;
				desde = null;
				navigator.vibrate?.(vista?.bien ? 12 : [80, 40, 80]);
			}
			if (fase === 'jugando' && puerta.estado === 'cerrada') {
				fase = 'cerrada';
				temporizador = window.setTimeout(terminar, 1900);
			}
			dibujar();
		});

		// --- Controles: deslizar, o las flechas ---
		const enTablero = (ev: PointerEvent) => (ev.clientX * ANCHO) / lienzo.getBoundingClientRect().width;
		function alTeclado(ev: KeyboardEvent) {
			if ((ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') || ev.repeat) return;
			ev.preventDefault();
			if (puerta.estado === 'espera') empezar(puerta);
			else decidir(puerta, ev.key === 'ArrowRight');
		}
		addEventListener('keydown', alTeclado);
		const soltarDedo = escucharDedo(area, {
			bajar(ev) {
				empezar(puerta);
				desde = enTablero(ev);
			},
			mover(ev) {
				if (desde === null) return;
				if (puerta.pausa > 0) desde = enTablero(ev); // aún no ha llegado nadie: se empieza a contar desde aquí
				arrastre = enTablero(ev) - desde;
			},
			levantar() {
				if (desde !== null && Math.abs(arrastre) >= UMBRAL) decidir(puerta, arrastre > 0);
				else arrastre = 0;
				desde = null;
			},
			cancelar() {
				arrastre = 0;
				desde = null;
			},
		});

		senal.addEventListener('abort', terminar, { once: true });
	});
}
