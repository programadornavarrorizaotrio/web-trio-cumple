// Junta las copas: se sueltan bebidas en una cubitera y dos iguales que se tocan se hacen una mayor. Los hielos estorban
// y se derriten juntando algo a su lado. Si algo se queda por encima de la línea, se acaba.
// Los choques, los LP y la dificultad están en junta-copas-fisica.ts.
import { MINIJUEGOS } from './liga';
import { cartel, crearLienzo, emoji, enBucle, escucharDedo, letrero } from './lienzo';
import { ALTO, ANCHO, DERECHA, FONDO, HIELO, IZQUIERDA, LINEA, RADIOS, SUELTA, VALE, ajustar, apuro, avanzar, crearCubitera, radioDe, soltar, type Suceso } from './junta-copas-fisica';
import type { Resultado } from './partida';

const VICTORIA = 15; // LP para que salga «Victoria»

// De la más pequeña a la mayor, como RADIOS
const BEBIDAS = [
	{ icono: '🥃', color: '#e8a15a', nombre: 'un chupito' },
	{ icono: '🍷', color: '#c2417c', nombre: 'un vino' },
	{ icono: '🍸', color: '#7ccfc0', nombre: 'un cóctel' },
	{ icono: '🍺', color: '#f7d05c', nombre: 'una caña' },
	{ icono: '🍹', color: '#ff9069', nombre: 'un combinado' },
	{ icono: '🍻', color: '#f0a92c', nombre: 'una ronda' },
	{ icono: '🍾', color: '#6fb35a', nombre: 'una botella' },
	{ icono: '🛢️', color: '#8fb4d8', nombre: 'un barril' },
	{ icono: '👑', color: '#a77be0', nombre: 'la corona' },
];

export const instrucciones = `Mueve el dedo y suelta para dejar caer cada bebida. Dos iguales que se tocan se juntan en una mayor: la ronda da ${VALE[5]} LP, la botella ${VALE[6]}, el barril ${VALE[7]} y la corona ${VALE[8]}. Los hielos estorban: se derriten si juntas algo a su lado. Si se desborda la cubitera, se acaba. Sin límite de LP.`;

const MAX = MINIJUEGOS.find((m) => m.id === 'junta-copas')!.maxPuntos;
const PASO = 1 / 120; // la física va siempre a este ritmo, sea cual sea la pantalla
const DURA = 0.8;

const lpDe = (puntos: number) => Math.min(MAX, puntos);

export async function jugar(area: HTMLElement, senal: AbortSignal): Promise<Resultado> {
	return new Promise((resolve) => {
		const hud = document.createElement('div');
		hud.className = 'memo-hud';
		const marcadorMayor = document.createElement('span');
		const marcadorPuntos = document.createElement('span');
		hud.append(marcadorMayor, marcadorPuntos);
		const { lienzo, ctx } = crearLienzo(area, ANCHO, ALTO, 'Una cubitera con bebidas. Mueve el dedo y suelta para dejar caer la siguiente.');
		area.replaceChildren(hud, lienzo);

		// --- Estado ---
		const cubitera = crearCubitera();
		let fase: 'jugando' | 'desbordada' | 'fin' = 'jugando';
		let x = ANCHO / 2;
		let apuntando = false;
		let efectos: (Suceso & { edad: number })[] = [];
		let reloj = 0;
		let resto = 0;
		let temporizador = 0;

		// --- Dibujo ---
		function bebida(nivel: number, bx: number, by: number, angulo: number, escala = 1) {
			const r = radioDe(nivel) * escala;
			ctx.save();
			ctx.translate(bx, by);
			ctx.rotate(angulo);
			ctx.strokeStyle = '#3a2413';
			ctx.lineWidth = 2;
			if (nivel === HIELO) {
				ctx.beginPath();
				ctx.roundRect(-r * 0.86, -r * 0.86, r * 1.72, r * 1.72, 6);
				ctx.fillStyle = '#d8f2fb';
				ctx.fill();
				ctx.strokeStyle = '#6fb4d0';
				ctx.stroke();
				ctx.fillStyle = '#fff';
				ctx.fillRect(-r * 0.55, -r * 0.55, r * 0.5, r * 0.22);
				ctx.restore();
				return;
			}
			ctx.beginPath();
			ctx.arc(0, 0, Math.max(1, r - 1), 0, Math.PI * 2);
			ctx.fillStyle = BEBIDAS[nivel].color;
			ctx.fill();
			ctx.stroke();
			ctx.beginPath();
			ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
			ctx.fillStyle = 'rgb(255 255 255 / 0.28)';
			ctx.fill();
			emoji(ctx, BEBIDAS[nivel].icono, 0, r * 0.06, r * 1.12);
			ctx.restore();
		}

		function dibujar() {
			ctx.fillStyle = '#5b2a1c';
			ctx.fillRect(0, 0, ANCHO, ALTO);
			// Arriba, la escalera de bebidas y la siguiente
			ctx.fillStyle = '#46290f';
			ctx.fillRect(0, 0, ANCHO, 44);
			BEBIDAS.forEach((b, i) => {
				ctx.globalAlpha = i <= cubitera.mayor || i < 4 ? 1 : 0.4;
				emoji(ctx, b.icono, 20 + i * 29, 23, 15 + i * 0.7);
				ctx.globalAlpha = 1;
			});
			ctx.fillStyle = '#f0c14b';
			ctx.font = '900 10px Georgia, serif';
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			ctx.fillText('LUEGO', 290, 23);
			bebida(cubitera.siguiente, 334, 22, 0, 18 / radioDe(cubitera.siguiente));

			// La cubitera
			const agobio = apuro(cubitera);
			ctx.fillStyle = '#e9dcc0';
			ctx.fillRect(IZQUIERDA, LINEA - 16, DERECHA - IZQUIERDA, FONDO - LINEA + 16);
			ctx.strokeStyle = agobio ? '#e2293b' : 'rgb(196 18 47 / 0.55)';
			ctx.lineWidth = agobio ? 3 + Math.sin(reloj * 25) : 2;
			ctx.setLineDash([9, 6]);
			ctx.beginPath();
			ctx.moveTo(IZQUIERDA, LINEA);
			ctx.lineTo(DERECHA, LINEA);
			ctx.stroke();
			ctx.setLineDash([]);

			// La que toca soltar, con su guía
			if (fase === 'jugando') {
				const cae = ajustar(x, cubitera.actual);
				if (apuntando) {
					ctx.fillStyle = 'rgb(122 31 58 / 0.3)';
					for (let y = SUELTA + radioDe(cubitera.actual) + 6; y < FONDO; y += 14) ctx.fillRect(cae - 1, y, 2, 7);
				}
				ctx.globalAlpha = cubitera.espera > 0 ? 0.35 : 1;
				bebida(cubitera.actual, cae, SUELTA, 0);
				ctx.globalAlpha = 1;
			}
			for (const b of cubitera.bolas) bebida(b.nivel, b.x, b.y, b.angulo);
			for (const e of efectos) {
				const p = e.edad / DURA;
				ctx.globalAlpha = 1 - p;
				ctx.strokeStyle = e.que === 'derrite' ? '#6fb4d0' : '#fffaf0';
				ctx.lineWidth = 5 * (1 - p);
				ctx.beginPath();
				ctx.arc(e.x, e.y, radioDe(Math.min(e.nivel, RADIOS.length - 1)) + p * 26, 0, Math.PI * 2);
				ctx.stroke();
				if (VALE[e.nivel]) letrero(ctx, `+${VALE[e.nivel]}`, e.x, e.y - p * 34, 26, '#c6f26b');
				ctx.globalAlpha = 1;
			}
			// El metal de la cubitera, por delante
			ctx.strokeStyle = '#8d949e';
			ctx.lineWidth = 8;
			ctx.lineJoin = 'round';
			ctx.beginPath();
			ctx.moveTo(IZQUIERDA - 4, LINEA - 20);
			ctx.lineTo(IZQUIERDA - 4, FONDO + 4);
			ctx.lineTo(DERECHA + 4, FONDO + 4);
			ctx.lineTo(DERECHA + 4, LINEA - 20);
			ctx.stroke();
			if (fase !== 'jugando') cartel(ctx, '¡Se ha desbordado!', ANCHO, 250);
			else if (!cubitera.soltadas && !apuntando) cartel(ctx, 'Mueve el dedo y suelta', ANCHO, 250);
			marcadorMayor.textContent = `Tienes ${BEBIDAS[cubitera.mayor].nombre}`;
			marcadorPuntos.textContent = `${lpDe(cubitera.puntos)} LP`;
		}

		// --- Reglas ---
		function terminar() {
			if (fase === 'fin') return;
			fase = 'fin';
			parar();
			clearTimeout(temporizador);
			removeEventListener('keydown', alTeclado);
			soltarDedo();
			resolve({ puntos: lpDe(cubitera.puntos), detalle: `Has llegado a ${BEBIDAS[cubitera.mayor].nombre}`, marca: cubitera.puntos, victoria: cubitera.puntos >= VICTORIA });
		}

		const parar = enBucle((dt) => {
			reloj += dt;
			resto += dt;
			while (resto >= PASO) {
				avanzar(cubitera, PASO);
				resto -= PASO;
			}
			efectos = efectos.map((e) => ({ ...e, edad: e.edad + dt })).filter((e) => e.edad < DURA);
			for (const s of cubitera.sucesos) {
				efectos.push({ ...s, edad: 0 });
				if (s.que === 'junta') navigator.vibrate?.(VALE[s.nivel] ? [20, 30, 20] : 10);
			}
			cubitera.sucesos = [];
			if (fase === 'jugando' && cubitera.estado === 'desbordada') {
				fase = 'desbordada';
				navigator.vibrate?.([80, 40, 80]);
				temporizador = window.setTimeout(terminar, 1600);
			}
			dibujar();
		});

		// --- Controles: el dedo lleva la bebida y al soltar cae; o las flechas y la barra espaciadora ---
		function apuntar(ev: PointerEvent) {
			const r = lienzo.getBoundingClientRect();
			x = ajustar(((ev.clientX - r.left) / r.width) * ANCHO, cubitera.actual);
		}
		function alTeclado(ev: KeyboardEvent) {
			if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') x = ajustar(x + (ev.key === 'ArrowLeft' ? -12 : 12), cubitera.actual);
			else if (ev.key === ' ' || ev.key === 'ArrowDown') soltar(cubitera, x);
			else return;
			ev.preventDefault();
			apuntando = true;
		}
		addEventListener('keydown', alTeclado);
		const soltarDedo = escucharDedo(area, {
			bajar(ev) {
				apuntando = true;
				apuntar(ev);
			},
			mover: apuntar,
			levantar() {
				apuntando = false;
				soltar(cubitera, x);
			},
			cancelar() {
				apuntando = false;
			},
		});

		senal.addEventListener('abort', terminar, { once: true });
	});
}
