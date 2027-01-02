// Esquiva la Q: se arrastra a la rana para coger monedas mientras le lanzan habilidades desde los bordes, que avisan antes
// de salir. Tres vidas: 1 LP por moneda, sin final.
// Los ataques, los golpes y la dificultad están en esquiva-q-fisica.ts.
import { MINIJUEGOS } from './liga';
import { cabezaRana, cargarImagen, cartel, corazones, crearLienzo, enBucle, escucharDedo, letrero } from './lienzo';
import { ALTO, ANCHO, VIDAS, avanzar, crearArena, mover, type Ataque, type Suceso } from './esquiva-q-fisica';
import type { Contexto, Resultado } from './partida';

const VICTORIA = 15; // monedas para que salga «Victoria»

export const instrucciones = `Arrastra el dedo por cualquier parte de la pantalla para mover a la rana y coge las monedas. Te lanzan ganchos, flechas, bombas y rayos: lo rojo avisa de por dónde van a venir. Cada vez son más y avisan menos. Tienes ${VIDAS} vidas. 1 LP por moneda, sin límite.`;

const MAX = MINIJUEGOS.find((m) => m.id === 'esquiva-q')!.maxPuntos;
const PASO = 1 / 120; // la física va siempre a este ritmo, sea cual sea la pantalla
const GANANCIA = 1.3; // lo que se mueve la rana por lo que se mueve el dedo
const DEPRISA = 950; // como mucho, para que no atraviese nada de un salto
const CON_TECLAS = 300;
const DURA = 0.7;
const TECLAS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

const lpDe = (monedas: number) => Math.min(MAX, monedas);

export async function jugar(area: HTMLElement, senal: AbortSignal, { ranaSrc }: Contexto): Promise<Resultado> {
	const rana = await cargarImagen(ranaSrc);
	return new Promise((resolve) => {
		const hud = document.createElement('div');
		hud.className = 'memo-hud';
		const marcadorVidas = document.createElement('span');
		const marcadorPuntos = document.createElement('span');
		hud.append(marcadorVidas, marcadorPuntos);
		const { lienzo, ctx } = crearLienzo(area, ANCHO, ALTO, 'La rana en la Grieta. Arrastra el dedo para moverla, coger monedas y esquivar los ataques.');
		area.replaceChildren(hud, lienzo);

		// --- Estado ---
		const arena = crearArena();
		let fase: 'jugando' | 'muerta' | 'fin' = 'jugando';
		/** A dónde quiere ir la rana */
		let meta = { x: arena.x, y: arena.y };
		let dedo: { x: number; y: number } | null = null;
		const teclas = new Set<string>();
		let efectos: (Suceso & { edad: number })[] = [];
		let susto = 0;
		let reloj = 0;
		let resto = 0;
		let temporizador = 0;

		// --- Dibujo ---
		function bola(x: number, y: number, r: number, color: string) {
			ctx.beginPath();
			ctx.arc(x, y, r, 0, Math.PI * 2);
			ctx.fillStyle = color;
			ctx.fill();
		}

		function suelo() {
			ctx.fillStyle = '#3f6b45';
			ctx.fillRect(0, 0, ANCHO, ALTO);
			// El río, de esquina a esquina
			ctx.strokeStyle = '#3d7f92';
			ctx.lineWidth = 74;
			ctx.beginPath();
			ctx.moveTo(-40, 90);
			ctx.quadraticCurveTo(ANCHO / 2, 210, ANCHO + 40, 400);
			ctx.stroke();
			ctx.strokeStyle = 'rgb(255 255 255 / 0.14)';
			ctx.lineWidth = 3;
			ctx.stroke();
			ctx.fillStyle = 'rgb(20 50 28 / 0.35)';
			for (const [x, y, r] of [[46, 300, 26], [74, 316, 20], [300, 120, 26], [322, 142, 18], [190, 440, 24], [214, 452, 18], [150, 40, 20]]) {
				ctx.beginPath();
				ctx.arc(x, y, r, 0, Math.PI * 2);
				ctx.fill();
			}
		}

		/** Lo rojo del suelo: por dónde va a venir */
		function avisar(t: Ataque) {
			const p = 1 - t.aviso / t.avisaba;
			if (t.clase === 'bomba') {
				bola(t.x, t.y, t.r, 'rgb(226 41 59 / 0.25)');
				bola(t.x, t.y, t.r * p, 'rgb(226 41 59 / 0.35)');
				ctx.strokeStyle = '#ff8b7a';
				ctx.lineWidth = 2;
				ctx.beginPath();
				ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
				ctx.stroke();
				return;
			}
			ctx.save();
			ctx.translate(t.x, t.y);
			ctx.rotate(Math.atan2(t.dy, t.dx));
			ctx.fillStyle = `rgb(226 41 59 / ${0.14 + p * 0.28})`;
			// Las que atraviesan la pantalla avisan en toda su línea; la pelota y el abanico, solo por dónde salen
			const largo = t.clase === 'pelota' ? 90 : t.clase === 'abanico' ? 130 : 700;
			ctx.fillRect(t.clase === 'rayo' ? -700 : 0, -t.r, t.clase === 'rayo' ? 1400 : largo, t.r * 2);
			ctx.fillStyle = '#e2293b';
			ctx.fillRect(0, -t.r, 7 + p * 7, t.r * 2);
			ctx.restore();
		}

		function ataque(t: Ataque) {
			if (t.clase === 'bomba') {
				bola(t.x, t.y, t.r, '#ffb03a');
				bola(t.x, t.y, t.r * 0.65, '#fff3c4');
				return;
			}
			ctx.save();
			ctx.translate(t.x, t.y);
			ctx.rotate(Math.atan2(t.dy, t.dx));
			ctx.lineJoin = 'round';
			ctx.strokeStyle = '#1d1d1f';
			ctx.lineWidth = 2;
			if (t.clase === 'rayo') {
				for (const [grosor, color] of [[1, '#ff7ac0'], [0.68, '#ffd6ec'], [0.34, '#ffffff']] as const) {
					ctx.fillStyle = color;
					ctx.fillRect(-700, -t.r * grosor, 1400, t.r * 2 * grosor);
				}
			} else if (t.clase === 'gancho') {
				ctx.strokeStyle = '#c9ccd1';
				ctx.lineWidth = 4;
				ctx.setLineDash([8, 4]);
				ctx.beginPath();
				ctx.moveTo(-t.v * t.edad, 0);
				ctx.lineTo(-6, 0);
				ctx.stroke();
				ctx.setLineDash([]);
				bola(0, 0, 9, '#f0a92c');
				ctx.strokeStyle = '#f0a92c';
				ctx.lineWidth = 6;
				ctx.lineCap = 'round';
				for (const lado of [-1, 1]) {
					ctx.beginPath();
					ctx.moveTo(2, lado * 5);
					ctx.quadraticCurveTo(12, lado * 16, 19, lado * 4);
					ctx.stroke();
				}
			} else if (t.clase === 'flecha') {
				ctx.fillStyle = '#9fe4ff';
				ctx.beginPath();
				for (const [x, y] of [[26, 0], [0, -22], [5, -8], [-34, -6], [-44, -14], [-38, 0], [-44, 14], [-34, 6], [5, 8], [0, 22]]) ctx.lineTo(x, y);
				ctx.closePath();
				ctx.fill();
				ctx.stroke();
				ctx.fillStyle = '#ffffff';
				ctx.fillRect(-26, -2, 40, 4);
			} else if (t.clase === 'abanico') {
				ctx.fillStyle = '#d9b3ff';
				ctx.beginPath();
				for (const [x, y] of [[13, 0], [0, -6], [-11, 0], [0, 6]]) ctx.lineTo(x, y);
				ctx.closePath();
				ctx.fill();
				ctx.stroke();
			} else {
				ctx.rotate(reloj * 7);
				ctx.fillStyle = '#e2622e';
				ctx.beginPath();
				for (let i = 0; i < 16; i++) {
					const r = i % 2 ? t.r * 0.72 : t.r + 2;
					ctx.lineTo(Math.cos((i / 16) * Math.PI * 2) * r, Math.sin((i / 16) * Math.PI * 2) * r);
				}
				ctx.closePath();
				ctx.fill();
				ctx.stroke();
				bola(0, 0, 5, '#ffe08a');
			}
			ctx.restore();
		}

		function dibujar() {
			suelo();
			for (const t of arena.ataques) if (t.aviso > 0) avisar(t);
			if (arena.moneda) {
				const { x, y } = arena.moneda;
				const ancho = Math.abs(Math.cos(reloj * 3)) * 0.6 + 0.4;
				bola(x, y, 22 + Math.sin(reloj * 6) * 2, 'rgb(255 224 138 / 0.3)');
				ctx.beginPath();
				ctx.ellipse(x, y, 13 * ancho, 13, 0, 0, Math.PI * 2);
				ctx.fillStyle = '#f7c530';
				ctx.fill();
				ctx.strokeStyle = '#7d4a12';
				ctx.lineWidth = 2.5;
				ctx.stroke();
			}
			if (fase === 'jugando' && (!arena.intocable || Math.floor(reloj * 12) % 2)) {
				ctx.save();
				ctx.translate(arena.x, arena.y);
				cabezaRana(ctx, rana, 15);
				ctx.restore();
			}
			for (const t of arena.ataques) if (t.aviso <= 0) ataque(t);
			for (const e of efectos) {
				ctx.globalAlpha = 1 - e.edad / DURA;
				if (e.que === 'moneda') letrero(ctx, '+1', e.x, e.y - 12 - e.edad * 40, 22, '#c6f26b');
				else if (e.que === 'golpe') letrero(ctx, '¡Zas!', Math.max(34, Math.min(ANCHO - 34, e.x)), Math.max(20, e.y - 26 - e.edad * 30), 24, '#ff8b7a');
				ctx.globalAlpha = 1;
			}
			if (susto > 0) {
				ctx.fillStyle = `rgb(226 41 59 / ${Math.min(0.4, susto)})`;
				ctx.fillRect(0, 0, ANCHO, ALTO);
			}
			if (fase !== 'jugando') cartel(ctx, 'Te han matado', ANCHO, 200);
			else if (arena.estado === 'espera') cartel(ctx, 'Arrastra para moverte', ANCHO, 160);
			marcadorVidas.textContent = corazones(arena.vidas, VIDAS);
			marcadorPuntos.textContent = `${lpDe(arena.monedas)} LP`;
		}

		// --- Reglas ---
		function terminar() {
			if (fase === 'fin') return;
			fase = 'fin';
			parar();
			clearTimeout(temporizador);
			removeEventListener('keydown', alPulsarTecla);
			removeEventListener('keyup', alSoltarTecla);
			soltarDedo();
			const n = arena.monedas;
			resolve({ puntos: lpDe(n), detalle: `${n} ${n === 1 ? 'moneda' : 'monedas'} en ${Math.round(arena.tiempo)} segundos`, marca: n, victoria: n >= VICTORIA });
		}

		const dentro = (v: number, tope: number) => Math.max(0, Math.min(tope, v));
		const parar = enBucle((dt) => {
			reloj += dt;
			resto += dt;
			for (const t of teclas) meta = { x: dentro(meta.x + TECLAS[t][0] * CON_TECLAS * dt, ANCHO), y: dentro(meta.y + TECLAS[t][1] * CON_TECLAS * dt, ALTO) };
			while (resto >= PASO) {
				const dx = meta.x - arena.x;
				const dy = meta.y - arena.y;
				const lejos = Math.hypot(dx, dy);
				if (lejos > 0.01) {
					const p = Math.min(1, (DEPRISA * PASO) / lejos);
					mover(arena, arena.x + dx * p, arena.y + dy * p);
				}
				avanzar(arena, PASO);
				resto -= PASO;
			}
			susto = Math.max(0, susto - dt);
			efectos = efectos.map((e) => ({ ...e, edad: e.edad + dt })).filter((e) => e.edad < DURA);
			for (const s of arena.sucesos) {
				efectos.push({ ...s, edad: 0 });
				if (s.que === 'golpe') {
					susto = 0.4;
					navigator.vibrate?.([80, 40, 80]);
				} else if (s.que === 'moneda') navigator.vibrate?.(12);
			}
			arena.sucesos = [];
			if (fase === 'jugando' && arena.estado === 'fin') {
				fase = 'muerta';
				temporizador = window.setTimeout(terminar, 1500);
			}
			dibujar();
		});

		// --- Controles: arrastrar desde cualquier sitio (la rana se mueve lo que se mueva el dedo), o las flechas ---
		const enTablero = (ev: PointerEvent) => {
			const escala = ANCHO / lienzo.getBoundingClientRect().width;
			return { x: ev.clientX * escala, y: ev.clientY * escala };
		};
		function alPulsarTecla(ev: KeyboardEvent) {
			if (!(ev.key in TECLAS)) return;
			ev.preventDefault();
			teclas.add(ev.key);
		}
		const alSoltarTecla = (ev: KeyboardEvent) => void teclas.delete(ev.key);
		addEventListener('keydown', alPulsarTecla);
		addEventListener('keyup', alSoltarTecla);
		const soltarDedo = escucharDedo(area, {
			bajar: (ev) => (dedo = enTablero(ev)),
			mover(ev) {
				if (!dedo) return;
				const ahora = enTablero(ev);
				meta = { x: dentro(meta.x + (ahora.x - dedo.x) * GANANCIA, ANCHO), y: dentro(meta.y + (ahora.y - dedo.y) * GANANCIA, ALTO) };
				dedo = ahora;
			},
			levantar: () => (dedo = null),
			cancelar: () => (dedo = null),
		});

		senal.addEventListener('abort', terminar, { once: true });
	});
}
