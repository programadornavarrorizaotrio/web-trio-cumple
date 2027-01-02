// Tira la caña: mantienes pulsado y el grifo echa cerveza; al soltar, la espuma aún sube un poco. Hay que dejarla justo
// en la raya. Cinco vasos distintos, cada vez con más fuerza, y hasta 6 LP por cada uno.
// Los vasos, lo deprisa que se llenan y la puntuación están en tira-cana-medidas.ts.
import { MINIJUEGOS } from './liga';
import { cartel, crearLienzo } from './lienzo';
import { anchoEn, crearRondas, puntuar, subida, type Nota, type Vaso } from './tira-cana-medidas';
import type { Resultado } from './partida';

export const instrucciones = 'Mantén pulsado para abrir el grifo y suelta para cerrarlo. Deja cada caña justo en la raya, pero ojo: la espuma sigue subiendo después de soltar. Cinco vasos, hasta 6 LP cada uno.';

const MAX = MINIJUEGOS.find((m) => m.id === 'tira-cana')!.maxPuntos;
const ANCHO = 360;
const ALTO = 440;
const BARRA = 392; // la altura de la barra, donde se apoya el vaso
const GRIFO = 78; // por donde sale la cerveza
const TIEMPO_ESPUMA = 0.7; // segundos que tarda en subir
const PAUSA = 1300; // ms para ver la nota antes del vaso siguiente
const ROCE = 0.04; // si se suelta antes de llegar aquí, ha sido sin querer: el vaso se vacía y no cuenta

export async function jugar(area: HTMLElement, senal: AbortSignal): Promise<Resultado> {
	return new Promise((resolve) => {
		const hud = document.createElement('div');
		hud.className = 'memo-hud';
		const marcadorVaso = document.createElement('span');
		const marcadorPuntos = document.createElement('span');
		hud.append(marcadorVaso, marcadorPuntos);
		const { lienzo, ctx } = crearLienzo(area, ANCHO, ALTO, 'Un grifo de cerveza y un vaso. Mantén pulsado para llenarlo y suelta al llegar a la raya.');
		area.replaceChildren(hud, lienzo);

		// --- Estado ---
		const rondas = crearRondas();
		let numero = 0;
		let fase: 'lista' | 'echando' | 'espuma' | 'nota' | 'fin' = 'lista';
		let nivel = 0;
		let espuma = 0; // segundos desde que se cerró el grifo
		let nota: Nota | null = null;
		let puntos = 0;
		let perfectas = 0;
		let reloj = 0;
		let anterior = performance.now();
		let cuadro = 0;
		let temporizador = 0;

		// --- Dibujo ---
		const fondoDe = (vaso: Vaso) => BARRA - (vaso.pie ?? 0) - 6;

		/** El contorno del vaso entre dos alturas (0 el fondo, 1 el borde) */
		function trazo(vaso: Vaso, desde: number, hasta: number, margen = 0) {
			const base = fondoDe(vaso);
			const pasos = 16;
			ctx.beginPath();
			for (let i = 0; i <= pasos * 2 + 1; i++) {
				const izquierda = i <= pasos;
				const p = izquierda ? i / pasos : (pasos * 2 + 1 - i) / pasos;
				const h = desde + (hasta - desde) * p;
				const x = ANCHO / 2 + (izquierda ? -1 : 1) * (anchoEn(vaso, h) - margen);
				ctx.lineTo(x, base - h * vaso.alto);
			}
			ctx.closePath();
		}

		function dibujar() {
			const { vaso, raya } = rondas[numero];
			const base = fondoDe(vaso);
			const subido = fase === 'espuma' || fase === 'nota' ? vaso.espuma * Math.min(1, 1 - (1 - espuma / TIEMPO_ESPUMA) ** 2) : 0;
			const arriba = nivel + (espuma >= TIEMPO_ESPUMA ? vaso.espuma : subido);

			// La pared de azulejo y la barra
			ctx.fillStyle = '#f3e4bd';
			ctx.fillRect(0, 0, ANCHO, ALTO);
			ctx.strokeStyle = 'rgb(122 31 58 / 0.13)';
			ctx.lineWidth = 1.5;
			for (let y = 20; y < BARRA; y += 36) for (let x = -18 + ((y / 36) % 2 | 0) * 30; x < ANCHO; x += 60) ctx.strokeRect(x, y, 60, 36);
			ctx.fillStyle = '#7a4a1e';
			ctx.fillRect(0, BARRA, ANCHO, ALTO - BARRA);
			ctx.fillStyle = '#a56c35';
			ctx.fillRect(0, BARRA, ANCHO, 9);

			// El chorro, hasta donde llega la cerveza
			if (fase === 'echando') {
				const fuerza = 5 + rondas[numero].caudal / 14;
				ctx.fillStyle = '#f0b429';
				ctx.fillRect(ANCHO / 2 - fuerza / 2 + Math.sin(reloj * 40) * 0.6, GRIFO, fuerza, base - nivel * vaso.alto - GRIFO);
			}

			// Lo de dentro del vaso
			trazo(vaso, 0, 1);
			ctx.fillStyle = 'rgb(255 255 255 / 0.4)';
			ctx.fill();
			if (nivel > 0) {
				trazo(vaso, 0, Math.min(1, nivel), 3);
				const oro = ctx.createLinearGradient(0, base - vaso.alto, 0, base);
				oro.addColorStop(0, '#f7c948');
				oro.addColorStop(1, '#d98a1a');
				ctx.fillStyle = oro;
				ctx.fill();
				// Burbujas
				ctx.fillStyle = 'rgb(255 255 255 / 0.55)';
				for (let i = 0; i < 9; i++) {
					const h = (reloj * (0.14 + (i % 3) * 0.05) + i * 0.17) % 1;
					if (h > nivel - 0.03) continue;
					ctx.beginPath();
					ctx.arc(ANCHO / 2 + Math.sin(i * 2.4) * anchoEn(vaso, h) * 0.65, base - h * vaso.alto, 1.8, 0, Math.PI * 2);
					ctx.fill();
				}
				// La espuma: una capa fina al echar, que crece al cerrar el grifo
				trazo(vaso, Math.max(0, Math.min(nivel, 1) - 0.035), Math.min(1, arriba), 3);
				ctx.fillStyle = '#fffaf0';
				ctx.fill();
				if (arriba > 1) {
					// Se derrama por los lados
					const borde = anchoEn(vaso, 1);
					ctx.beginPath();
					ctx.ellipse(ANCHO / 2, base - vaso.alto, borde + 7, 13, 0, 0, Math.PI * 2);
					ctx.fill();
					for (const lado of [-1, 1]) {
						ctx.beginPath();
						ctx.roundRect(ANCHO / 2 + lado * (borde + 1) - 5, base - vaso.alto, 10, 70 + lado * 18, 5);
						ctx.fill();
					}
				}
			}

			// El cristal
			ctx.strokeStyle = '#5c6b78';
			ctx.lineWidth = 4;
			ctx.lineJoin = 'round';
			trazo(vaso, 0, 1);
			ctx.stroke();
			if (vaso.pie) {
				ctx.beginPath();
				ctx.moveTo(ANCHO / 2, base);
				ctx.lineTo(ANCHO / 2, BARRA - 3);
				ctx.moveTo(ANCHO / 2 - 34, BARRA - 3);
				ctx.lineTo(ANCHO / 2 + 34, BARRA - 3);
				ctx.stroke();
			}
			if (vaso.asa) {
				ctx.lineWidth = 11;
				ctx.beginPath();
				ctx.arc(ANCHO / 2 + anchoEn(vaso, 0.5), base - vaso.alto * 0.5, 40, -Math.PI / 2, Math.PI / 2);
				ctx.stroke();
			}

			// La raya
			const yRaya = base - raya * vaso.alto;
			const medio = anchoEn(vaso, raya);
			ctx.strokeStyle = '#c4122f';
			ctx.lineWidth = 3;
			ctx.setLineDash([9, 5]);
			ctx.beginPath();
			ctx.moveTo(ANCHO / 2 - medio - 20, yRaya);
			ctx.lineTo(ANCHO / 2 + medio + 20, yRaya);
			ctx.stroke();
			ctx.setLineDash([]);
			ctx.fillStyle = '#c4122f';
			for (const lado of [-1, 1]) {
				const x = ANCHO / 2 + lado * (medio + 20);
				ctx.beginPath();
				ctx.moveTo(x, yRaya);
				ctx.lineTo(x + lado * 13, yRaya - 8);
				ctx.lineTo(x + lado * 13, yRaya + 8);
				ctx.fill();
			}

			// El grifo, por delante: la maneta baja al abrirlo
			ctx.fillStyle = '#8d949e';
			ctx.fillRect(ANCHO / 2 - 70, 30, 140, 20);
			ctx.fillStyle = '#c9ccd1';
			ctx.fillRect(ANCHO / 2 - 70, 30, 140, 7);
			ctx.fillStyle = '#8d949e';
			ctx.fillRect(ANCHO / 2 - 10, 46, 20, GRIFO - 46);
			ctx.save();
			ctx.translate(ANCHO / 2, 32);
			ctx.rotate(fase === 'echando' ? 0.85 : 0);
			ctx.fillStyle = '#7a1f3a';
			ctx.beginPath();
			ctx.roundRect(-9, -32, 18, 36, 7);
			ctx.fill();
			ctx.restore();

			ctx.textAlign = 'left';
			ctx.textBaseline = 'middle';
			ctx.fillStyle = '#f0c14b';
			ctx.font = '900 19px Georgia, serif';
			ctx.fillText(vaso.nombre, 14, BARRA + 29);
			if (nota) cartel(ctx, nota.lp ? `${nota.texto} +${nota.lp}` : nota.texto, ANCHO, 128);
			else if (fase === 'lista') cartel(ctx, numero ? 'Mantén pulsado' : 'Mantén pulsado para echar', ANCHO, 128);

			marcadorVaso.textContent = `Vaso ${numero + 1}/${rondas.length}`;
			marcadorPuntos.textContent = `${puntos} LP`;
		}

		// --- Reglas ---
		function terminar() {
			if (fase === 'fin') return;
			fase = 'fin';
			cancelAnimationFrame(cuadro);
			clearTimeout(temporizador);
			removeEventListener('keydown', alPulsarTecla);
			removeEventListener('keyup', alSoltarTecla);
			resolve({
				puntos: Math.min(MAX, puntos),
				detalle: perfectas ? `${perfectas} ${perfectas === 1 ? 'perfecta' : 'perfectas'} de ${rondas.length}` : 'Ninguna perfecta: a practicar en el bar',
				marca: perfectas,
			});
		}

		function puntuarVaso() {
			fase = 'nota';
			nota = puntuar(nivel + rondas[numero].vaso.espuma, rondas[numero].raya);
			puntos += nota.lp;
			if (nota.perfecta) perfectas++;
			navigator.vibrate?.(nota.perfecta ? [20, 40, 20] : nota.lp ? 20 : [80, 40, 80]);
			temporizador = window.setTimeout(() => {
				if (numero + 1 >= rondas.length) return terminar();
				numero++;
				nivel = 0;
				espuma = 0;
				nota = null;
				fase = 'lista';
			}, PAUSA);
		}

		function abrir() {
			if (fase === 'lista') fase = 'echando';
		}
		function cerrar() {
			if (fase !== 'echando') return;
			if (nivel < ROCE) {
				nivel = 0;
				fase = 'lista';
				return;
			}
			espuma = 0;
			fase = 'espuma';
		}

		function bucle(ahora: number) {
			if (fase === 'fin') return;
			const dt = Math.min(0.05, Math.max(0, (ahora - anterior) / 1000));
			anterior = ahora;
			reloj += dt;
			if (fase === 'echando') {
				nivel += subida(rondas[numero], nivel, dt);
				if (nivel >= 1) cerrar(); // se ha llenado: ya se derrama
			} else if (fase === 'espuma') {
				espuma += dt;
				if (espuma >= TIEMPO_ESPUMA) puntuarVaso();
			}
			dibujar();
			cuadro = requestAnimationFrame(bucle);
		}

		// --- Controles: mantener pulsado, o la barra espaciadora ---
		function alPulsarTecla(ev: KeyboardEvent) {
			if (ev.key !== ' ') return;
			ev.preventDefault();
			if (!ev.repeat) abrir();
		}
		function alSoltarTecla(ev: KeyboardEvent) {
			if (ev.key === ' ') cerrar();
		}
		addEventListener('keydown', alPulsarTecla);
		addEventListener('keyup', alSoltarTecla);
		lienzo.addEventListener('pointerdown', (ev) => {
			ev.preventDefault();
			lienzo.setPointerCapture(ev.pointerId);
			abrir();
		});
		lienzo.addEventListener('pointerup', cerrar);
		lienzo.addEventListener('pointercancel', cerrar);
		// Mantener pulsado abre el menú del navegador en algunos móviles
		lienzo.addEventListener('contextmenu', (ev) => ev.preventDefault());

		cuadro = requestAnimationFrame(bucle);
		senal.addEventListener('abort', terminar, { once: true });
	});
}
