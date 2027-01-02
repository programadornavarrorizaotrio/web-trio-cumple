// Tira la caña: el bar se llena y los clientes vienen hacia ti por cuatro barras. Mantener pulsada una barra llena el vaso
// y al soltar sale deslizando hasta el primero que haya. Se pierde una vida si alguien llega sin su caña, si una caña no
// le llega a nadie o si se sirve al diablillo. Tres vidas: 1 LP por cliente, sin final.
// Los clientes, los grifos y la dificultad están en tira-cana-fisica.ts.
import { MINIJUEGOS } from './liga';
import { cabezaRana, cargarImagen, cartel, crearLienzo, escucharDedo } from './lienzo';
import { ALTO, ANCHO, BARRA, CARRILES, GRIFOS, REBOSA, VIDAS, abrir, avanzar, cerrar, crearBar, type Cliente, type Suceso } from './tira-cana-fisica';
import type { Contexto, Resultado } from './partida';

const VICTORIA = 15; // clientes para que salga «Victoria»

export const instrucciones = `Mantén pulsada una barra para llenar el vaso y suelta para lanzar la caña al cliente. Pierdes una vida si alguien llega sin beber, si tiras una caña a una barra vacía o si sirves al diablillo. Quien lleva un 2 quiere dos, y el de la corona invita a todos. Tienes ${VIDAS} vidas. 1 LP por cliente, sin límite.`;

const MAX = MINIJUEGOS.find((m) => m.id === 'tira-cana')!.maxPuntos;
const PASO = 1 / 120; // la física va siempre a este ritmo, sea cual sea la pantalla
const CARRIL = ANCHO / CARRILES;
const DURA = 0.9; // segundos que se ve cada cartelito
const CAMISAS = ['#3f7fd0', '#5aa63c', '#7a4fc0', '#e2622e', '#2f8f83', '#c2417c'];
const PIELES = ['#f6cfa5', '#e3ac7c', '#b97a4c', '#f9dcc0'];
const PELOS = ['#3a2413', '#1d1d1f', '#a5652a', '#d9a441'];

const TEXTOS: Partial<Record<Suceso['que'], [texto: string, color: string]>> = {
	servido: ['+1', '#c6f26b'],
	trago: ['¡Otra!', '#ffe08a'],
	ronda: ['¡Ronda para todos!', '#ffe08a'],
	roto: ['¡Rota!', '#ff8b7a'],
	harto: ['¡Me voy!', '#ff8b7a'],
	diablillo: ['¡A ese no!', '#ff8b7a'],
	derrame: ['¡Se derrama!', '#ffffff'],
};
const PIERDE: Suceso['que'][] = ['roto', 'harto', 'diablillo'];

const lpDe = (servidos: number) => Math.min(MAX, servidos);
const centro = (carril: number) => (carril + 0.5) * CARRIL;

export async function jugar(area: HTMLElement, senal: AbortSignal, { ranaSrc, ladronSrc }: Contexto): Promise<Resultado> {
	const [rana, diablillo] = await Promise.all([cargarImagen(ranaSrc), cargarImagen(ladronSrc)]);
	return new Promise((resolve) => {
		const hud = document.createElement('div');
		hud.className = 'memo-hud';
		const marcadorVidas = document.createElement('span');
		const marcadorPuntos = document.createElement('span');
		hud.append(marcadorVidas, marcadorPuntos);
		const { lienzo, ctx } = crearLienzo(area, ANCHO, ALTO, 'Cuatro barras de bar con clientes que se acercan. Mantén pulsada una barra para llenar el vaso y suelta para lanzar la caña.');
		area.replaceChildren(hud, lienzo);

		// --- Estado ---
		const bar = crearBar();
		let fase: 'jugando' | 'cerrado' | 'fin' = 'jugando';
		let efectos: (Suceso & { edad: number })[] = [];
		let susto = 0; // segundos que queda de pantalla roja
		let camarero = centro(1);
		let reloj = 0;
		let anterior = performance.now();
		let resto = 0;
		let cuadro = 0;
		let temporizador = 0;

		// --- Dibujo ---
		function circulo(x: number, y: number, r: number, color: string) {
			ctx.beginPath();
			ctx.arc(x, y, r, 0, Math.PI * 2);
			ctx.fillStyle = color;
			ctx.fill();
		}
		function letrero(texto: string, x: number, y: number, tamano: number, color: string) {
			ctx.font = `900 ${tamano}px Georgia, serif`;
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			ctx.lineJoin = 'round';
			ctx.lineWidth = tamano / 4;
			ctx.strokeStyle = '#46290f';
			ctx.strokeText(texto, x, y);
			ctx.fillStyle = color;
			ctx.fillText(texto, x, y);
		}

		function local() {
			ctx.fillStyle = '#5b2a1c';
			ctx.fillRect(0, 0, ANCHO, ALTO);
			for (let k = 0; k < CARRILES; k++) {
				const x = k * CARRIL + 7;
				const ancho = CARRIL - 14;
				ctx.fillStyle = bar.abierto === k ? '#d08f4e' : '#b87840';
				ctx.fillRect(x, 0, ancho, ALTO);
				ctx.fillStyle = 'rgb(70 41 15 / 0.16)';
				for (let y = (k * 29) % 58; y < ALTO; y += 58) ctx.fillRect(x, y, ancho, 2);
				ctx.fillStyle = '#e0ab68';
				ctx.fillRect(x, 0, 4, ALTO);
				ctx.fillStyle = '#7d4a22';
				ctx.fillRect(x + ancho - 4, 0, 4, ALTO);
			}
			// Hasta aquí pueden llegar
			ctx.fillStyle = 'rgb(196 18 47 / 0.75)';
			for (let x = 0; x < ANCHO; x += 20) ctx.fillRect(x, BARRA + 17, 11, 3);
		}

		/** El dintel tapa a los clientes según entran */
		function puerta() {
			ctx.fillStyle = '#7a1f3a';
			ctx.fillRect(0, 0, ANCHO, 26);
			ctx.fillStyle = '#f0c14b';
			ctx.fillRect(0, 26, ANCHO, 3);
			ctx.font = '900 15px Georgia, serif';
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			ctx.fillText('BAR EL TRÍO', ANCHO / 2, 14);
		}

		/** Un vaso de caña, centrado en x y apoyado en y. `nivel`: 1 es lleno */
		function vaso(x: number, y: number, nivel: number, escala = 1) {
			ctx.save();
			ctx.translate(x, y);
			ctx.scale(escala, escala);
			const medio = (h: number) => 11 + 4 * h;
			const alto = 34;
			const hasta = (desde: number, h: number) => {
				ctx.beginPath();
				ctx.moveTo(-medio(desde), -desde * alto);
				ctx.lineTo(-medio(h), -h * alto);
				ctx.lineTo(medio(h), -h * alto);
				ctx.lineTo(medio(desde), -desde * alto);
				ctx.closePath();
			};
			hasta(0, 1);
			ctx.fillStyle = 'rgb(255 255 255 / 0.45)';
			ctx.fill();
			const lleno = Math.min(1, nivel);
			if (lleno > 0) {
				hasta(0, lleno * 0.8);
				ctx.fillStyle = '#f2b32c';
				ctx.fill();
				hasta(lleno * 0.8, lleno);
				ctx.fillStyle = '#fffaf0';
				ctx.fill();
			}
			hasta(0, 1);
			ctx.strokeStyle = '#3a2413';
			ctx.lineWidth = 2.5;
			ctx.lineJoin = 'round';
			ctx.stroke();
			if (nivel >= 1) {
				// La corona de espuma, que crece hasta rebosar
				const deMas = (nivel - 1) / (REBOSA - 1);
				ctx.fillStyle = '#fffaf0';
				ctx.beginPath();
				for (const [dx, r] of [[-9, 6], [0, 7.5], [9, 6]]) ctx.arc(dx, -alto - 1 - deMas * 4, r + deMas * 2.5, 0, Math.PI * 2);
				ctx.fill();
			}
			ctx.restore();
		}

		function grifos() {
			for (let k = 0; k < CARRILES; k++) {
				const x = centro(k);
				const abierto = bar.abierto === k && !bar.secando[k];
				const y = GRIFOS + 22;
				if (abierto && bar.vasos[k] < 1) {
					ctx.fillStyle = '#f2b32c';
					ctx.fillRect(x - 2.5, y - 42, 5, 40);
				}
				if (!bar.secando[k]) {
					const listo = bar.vasos[k] >= 1;
					if (listo) circulo(x, y - 18, 27 + Math.sin(reloj * 18) * 2, 'rgb(198 242 107 / 0.55)');
					vaso(x + (listo ? Math.sin(reloj * 60) * 0.8 : 0), y, bar.vasos[k]);
				} else {
					ctx.fillStyle = '#fffaf0';
					ctx.beginPath();
					ctx.ellipse(x, y - 2, 24, 7, 0, 0, Math.PI * 2);
					ctx.fill();
				}
				// El caño, con la maneta
				ctx.fillStyle = '#8d949e';
				ctx.fillRect(x - 24, y - 52, 29, 7);
				ctx.fillRect(x - 5, y - 52, 10, 12);
				ctx.save();
				ctx.translate(x - 24, y - 49);
				ctx.rotate(abierto ? -0.7 : 0);
				ctx.fillStyle = '#7a1f3a';
				ctx.beginPath();
				ctx.roundRect(-5, -16, 10, 20, 4);
				ctx.fill();
				ctx.restore();
			}
			// El mostrador y el camarero
			ctx.fillStyle = '#46290f';
			ctx.fillRect(0, GRIFOS + 24, ANCHO, ALTO);
			ctx.fillStyle = '#f0c14b';
			ctx.fillRect(0, GRIFOS + 24, ANCHO, 3);
			ctx.save();
			ctx.translate(camarero, ALTO - 19);
			cabezaRana(ctx, rana, 17);
			ctx.restore();
		}

		function cliente(c: Cliente) {
			const x = centro(c.carril);
			const andando = !c.atras && c.bebiendo <= 0;
			const y = c.y + (andando ? Math.abs(Math.sin(reloj * 9 + c.id)) * -3 : 0);
			/** De 0 a 1: lo cerca que está de cansarse */
			const nervios = Math.max(0, (c.y - 210) / (BARRA - 210));
			ctx.save();
			ctx.translate(x + (nervios > 0.55 && c.tipo !== 'diablillo' ? Math.sin(reloj * 50) * 1.3 : 0), y);
			if (c.tipo === 'diablillo') {
				circulo(0, 0, 24, 'rgb(226 41 59 / 0.35)');
				if (diablillo) ctx.drawImage(diablillo, -19, -33, 38, (38 * diablillo.height) / diablillo.width);
				else circulo(0, 0, 17, '#e2293b');
				// Prohibido servirle
				ctx.strokeStyle = '#e2293b';
				ctx.lineWidth = 3.5;
				ctx.beginPath();
				ctx.arc(21, -18, 9, 0, Math.PI * 2);
				ctx.fillStyle = '#fff';
				ctx.fill();
				ctx.moveTo(14.6, -24.4);
				ctx.lineTo(27.4, -11.6);
				ctx.stroke();
				ctx.restore();
				return;
			}
			const grande = c.tipo === 'sediento' ? 1.18 : 1;
			ctx.scale(grande, grande);
			ctx.lineWidth = 2;
			ctx.strokeStyle = '#3a2413';
			// El cuerpo
			ctx.beginPath();
			ctx.roundRect(-17, 4, 34, 17, [9, 9, 3, 3]);
			ctx.fillStyle = c.tipo === 'ronda' ? '#f0c14b' : CAMISAS[c.id % CAMISAS.length];
			ctx.fill();
			ctx.stroke();
			// La cabeza, que se va poniendo roja
			const pelo = PELOS[(c.id * 3) % PELOS.length];
			ctx.beginPath();
			ctx.arc(0, -6, 13, 0, Math.PI * 2);
			ctx.fillStyle = PIELES[(c.id * 7) % PIELES.length];
			ctx.fill();
			ctx.fillStyle = `rgb(226 41 59 / ${nervios * 0.55})`;
			ctx.fill();
			ctx.stroke();
			ctx.fillStyle = c.tipo === 'prisa' ? '#e2293b' : pelo;
			ctx.beginPath();
			if (c.id % 3 === 1 && c.tipo !== 'prisa') ctx.roundRect(-14, -20, 28, 11, [12, 12, 2, 2]);
			else ctx.arc(0, -8, 13.5, Math.PI, 0);
			ctx.fill();
			if (c.id % 3 === 1 && c.tipo !== 'prisa') {
				ctx.fillRect(-15, -14, 5, 17);
				ctx.fillRect(10, -14, 5, 17);
			}
			if (c.tipo === 'prisa') ctx.fillRect(-2, -10, 19, 3.5); // la visera de la gorra
			if (c.tipo === 'sediento') {
				// Barba
				ctx.beginPath();
				ctx.arc(0, -3, 11, 0.1, Math.PI - 0.1);
				ctx.fill();
			}
			circulo(-4.5, -5, 1.8, '#1d1d1f');
			circulo(4.5, -5, 1.8, '#1d1d1f');
			ctx.strokeStyle = c.tipo === 'sediento' ? '#fff' : '#3a2413';
			ctx.beginPath();
			if (c.bebiendo > 0 || nervios < 0.4) ctx.arc(0, 0, 4, 0.2, Math.PI - 0.2);
			else ctx.arc(0, 5, 4, Math.PI + 0.2, -0.2);
			ctx.stroke();
			if (c.tipo === 'ronda') {
				ctx.fillStyle = '#f0c14b';
				ctx.strokeStyle = '#3a2413';
				ctx.beginPath();
				for (const [px, py] of [[-11, -17], [-13, -30], [-6, -23], [0, -32], [6, -23], [13, -30], [11, -17]]) ctx.lineTo(px, py);
				ctx.closePath();
				ctx.fill();
				ctx.stroke();
			}
			ctx.restore();
			if (c.pide > 1) {
				circulo(x + 23, y - 18, 11, '#3a2413');
				circulo(x + 23, y - 18, 9, '#fffaf0');
				ctx.fillStyle = '#7a1f3a';
				ctx.font = '900 14px Georgia, serif';
				ctx.textAlign = 'center';
				ctx.textBaseline = 'middle';
				ctx.fillText(String(c.pide), x + 23, y - 17.5);
			}
			if (c.bebiendo > 0) vaso(x - 20, y + 10, 0.6, 0.6);
		}

		function dibujar() {
			local();
			for (const c of [...bar.clientes].sort((a, b) => a.y - b.y)) cliente(c);
			for (const c of bar.canas) {
				ctx.fillStyle = 'rgb(255 250 240 / 0.35)';
				ctx.fillRect(centro(c.carril) - 9, c.y + 10, 18, 34);
				vaso(centro(c.carril), c.y + 14, 1, 0.9);
			}
			puerta();
			grifos();
			for (const e of efectos) {
				const [texto, color] = TEXTOS[e.que] ?? [];
				if (!texto || !color) continue;
				const tamano = e.que === 'ronda' ? 27 : e.que === 'servido' ? 20 : 17;
				const sube = e.edad * 34;
				ctx.globalAlpha = Math.min(1, (DURA - e.edad) / 0.3);
				ctx.font = `900 ${tamano}px Georgia, serif`;
				const medio = ctx.measureText(texto).width / 2 + 5;
				const x = e.que === 'ronda' ? ANCHO / 2 : Math.max(medio, Math.min(ANCHO - medio, centro(e.carril)));
				letrero(texto, x, e.que === 'ronda' ? 190 - sube : Math.max(56, e.y - 22) - sube * 0.6, tamano, color);
				ctx.globalAlpha = 1;
			}
			if (susto > 0) {
				ctx.fillStyle = `rgb(226 41 59 / ${Math.min(0.45, susto)})`;
				ctx.fillRect(0, 0, ANCHO, ALTO);
			}
			if (fase === 'cerrado') cartel(ctx, '¡Se cierra el bar!', ANCHO, 200);
			else if (bar.estado === 'espera') cartel(ctx, 'Mantén pulsado, llena y suelta', ANCHO, 200);
			marcadorVidas.textContent = '❤️'.repeat(bar.vidas) + '🖤'.repeat(VIDAS - bar.vidas);
			marcadorPuntos.textContent = `${lpDe(bar.servidos)} LP`;
		}

		// --- Reglas ---
		function terminar() {
			if (fase === 'fin') return;
			fase = 'fin';
			cancelAnimationFrame(cuadro);
			clearTimeout(temporizador);
			removeEventListener('keydown', alPulsarTecla);
			removeEventListener('keyup', alSoltarTecla);
			soltarDedo();
			const n = bar.servidos;
			resolve({ puntos: lpDe(n), detalle: `${n} ${n === 1 ? 'cliente servido' : 'clientes servidos'}`, marca: n, victoria: n >= VICTORIA });
		}

		function bucle(ahora: number) {
			if (fase === 'fin') return;
			// Si la página se queda parada un momento, la partida también: nunca se recupera de golpe
			const dt = Math.min(0.05, Math.max(0, (ahora - anterior) / 1000));
			anterior = ahora;
			reloj += dt;
			resto += dt;
			while (resto >= PASO) {
				avanzar(bar, PASO);
				resto -= PASO;
			}
			susto = Math.max(0, susto - dt);
			efectos = efectos.map((e) => ({ ...e, edad: e.edad + dt })).filter((e) => e.edad < DURA);
			for (const s of bar.sucesos) {
				efectos.push({ ...s, edad: 0 });
				if (PIERDE.includes(s.que)) {
					susto = 0.45;
					navigator.vibrate?.([80, 40, 80]);
				} else if (s.que === 'ronda') navigator.vibrate?.([20, 30, 20, 30, 20]);
				else if (s.que === 'servido') navigator.vibrate?.(12);
			}
			bar.sucesos = [];
			if (bar.abierto !== null) camarero += (centro(bar.abierto) - camarero) * Math.min(1, dt * 18);
			if (fase === 'jugando' && bar.estado === 'cerrado') {
				fase = 'cerrado';
				temporizador = window.setTimeout(terminar, 1500);
			}
			dibujar();
			cuadro = requestAnimationFrame(bucle);
		}

		// --- Controles: mantener pulsada una barra (vale toda su columna, hasta fuera del tablero), o las teclas 1 a 4 ---
		function carrilDe(ev: PointerEvent) {
			const r = lienzo.getBoundingClientRect();
			return Math.max(0, Math.min(CARRILES - 1, Math.floor(((ev.clientX - r.left) / r.width) * CARRILES)));
		}
		const deTecla = (ev: KeyboardEvent) => ['1', '2', '3', '4'].indexOf(ev.key);
		function alPulsarTecla(ev: KeyboardEvent) {
			if (deTecla(ev) >= 0 && !ev.repeat) abrir(bar, deTecla(ev));
		}
		function alSoltarTecla(ev: KeyboardEvent) {
			if (deTecla(ev) >= 0 && deTecla(ev) === bar.abierto) cerrar(bar);
		}
		addEventListener('keydown', alPulsarTecla);
		addEventListener('keyup', alSoltarTecla);
		const soltarDedo = escucharDedo(area, { bajar: (ev) => abrir(bar, carrilDe(ev)), levantar: () => cerrar(bar), cancelar: () => cerrar(bar) });

		cuadro = requestAnimationFrame(bucle);
		senal.addEventListener('abort', terminar, { once: true });
	});
}
