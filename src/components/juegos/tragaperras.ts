// La tragaperras: tres rodillos que giran en vertical y premio solo si salen los tres iguales en la línea del centro.
// Es un juego libre del casino, como la ruleta: se apuestan puntos propios y se puede repetir. El premio gordo es
// el 67 (en el sitio del 7 de toda la vida).
//
// La tirada la hace el SERVIDOR (`girarTragaperras` en liga.ts → RPC `girar_tragaperras`): aquí solo se animan los
// rodillos hasta lo que ha salido.
import { APUESTAS_TRAGAPERRAS, SIMBOLOS_TRAGAPERRAS, bancaCasino, girarTragaperras, type SimboloId } from './liga';
import { conSigno, crearBanca, crearCrupier, crearFichas, crearMesa, el, esperar } from './casino';
import type { Contexto, Resultado } from './partida';

export const instrucciones =
	'Elige cuántos LP apuestas (1, 2 o 5) y tira de la palanca. Si salen tres iguales en la línea del centro, cobras tu apuesta multiplicada: la tabla está debajo de la máquina. El premio gordo es el triple 67, y la máquina se va calentando: cuanto más se juega sin que salga, un pelín más fácil es.';

const DIBUJO: Record<SimboloId, string> = { cerveza: '🍺', tabaco: '🚬', rana: '🐸', '67': '67' };
const IDS = SIMBOLOS_TRAGAPERRAS.map((s) => s.id);
const alAzar = () => IDS[Math.floor(Math.random() * IDS.length)];

/** Lo que tarda en parar cada rodillo (ms): de izquierda a derecha */
const PARADAS = [1400, 2000, 2700];
/** Casillas que pasan por delante en el primer rodillo; los siguientes dan más */
const VUELTA = 18;

const MENSAJES_ERROR: Record<string, string> = {
	'sin-puntos': 'No tienes tantos LP para apostar',
	'liga-cerrada': 'La liga ya ha terminado: el casino está cerrado',
	'liga-sin-abrir': 'La liga aún no ha empezado: el casino está cerrado',
	'apuesta-invalida': 'La banca no acepta esa apuesta',
	'sin-equipo': 'Elige equipo antes de apostar',
};

function casilla(id: SimboloId) {
	return el('span', id === '67' ? 'tp-simbolo tp-67' : 'tp-simbolo', DIBUJO[id]);
}

/** Un rodillo: se ven tres casillas y cuenta la del medio */
function crearRodillo() {
	const caja = el('div', 'tp-rodillo');
	const tira = el('div', 'tp-tira');
	let visibles: SimboloId[] = [alAzar(), alAzar(), alAzar()];
	tira.append(...visibles.map(casilla));
	caja.append(tira);

	return {
		el: caja,
		/** Gira hacia abajo hasta dejar `destino` en el centro */
		async girar(destino: SimboloId, duracion: number, pasan: number) {
			const nuevas: SimboloId[] = [alAzar(), destino, alAzar()];
			const todas = [...nuevas, ...Array.from({ length: pasan }, alAzar), ...visibles];
			const desde = todas.length - 3;
			tira.style.transition = 'none';
			tira.replaceChildren(...todas.map(casilla));
			tira.style.transform = `translateY(calc(var(--tp-casilla) * -${desde}))`;
			void tira.offsetHeight;
			const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
			tira.style.transition = `transform ${quieto ? 200 : duracion}ms cubic-bezier(0.2, 0.7, 0.25, 1.06)`;
			tira.style.transform = 'translateY(0)';
			await esperar(quieto ? 200 : duracion);
			visibles = nuevas;
			tira.style.transition = 'none';
			tira.replaceChildren(...visibles.map(casilla));
		},
	};
}

export async function jugar(area: HTMLElement, senal: AbortSignal, ctx: Contexto): Promise<Resultado> {
	const inicial = await bancaCasino();
	return new Promise((resolve) => {
		let girando = false;
		let terminada = false;
		let banca = inicial.puntos;
		let neto = 0;
		let tiradas = 0;
		let premios = 0;

		const escena = el('div', 'casino-escena');
		const marcador = crearBanca();
		const crupier = crearCrupier(ctx.crupierSrc, '¡Tres iguales y cobras!');

		const rodillos = [crearRodillo(), crearRodillo(), crearRodillo()];
		const maquina = el('div', 'tp-maquina');
		maquina.append(...rodillos.map((r) => r.el));

		const tabla = el('ul', 'tp-tabla');
		for (const s of [...SIMBOLOS_TRAGAPERRAS].reverse()) {
			const fila = el('li', '');
			const gordo = s.id === '67';
			fila.append(el('span', gordo ? 'tp-67' : '', gordo ? '67 67 67' : DIBUJO[s.id].repeat(3)), el('strong', '', `×${s.paga}`));
			tabla.append(fila);
		}

		const fichas = crearFichas(APUESTAS_TRAGAPERRAS);
		const resultado = el('p', 'ruleta-resultado');
		resultado.setAttribute('aria-live', 'polite');
		const girar = el('button', 'tirada-boton', '¡Tirar de la palanca!');
		girar.type = 'button';
		const salir = el('button', 'tirada-boton tirada-boton-sec', 'Salir del casino');
		salir.type = 'button';

		marcador.poner(banca, inicial.prueba);
		fichas.refrescar(banca);

		function actualizar() {
			const apostado = fichas.valor();
			girar.disabled = apostado === 0 || girando;
			if (girando) return;
			resultado.className = 'ruleta-resultado';
			resultado.textContent = apostado === 0 ? 'No te quedan LP para apostar' : `Apuestas ${apostado}`;
		}

		fichas.el.addEventListener('click', actualizar);

		function terminar() {
			if (terminada) return;
			terminada = true;
			resolve({
				puntos: neto,
				detalle: tiradas ? `${tiradas} ${tiradas === 1 ? 'tirada' : 'tiradas'}, ${premios} ${premios === 1 ? 'premio' : 'premios'}` : 'Sin tirar',
			});
		}

		girar.addEventListener('click', async () => {
			const apostado = fichas.valor();
			if (girando || apostado === 0) return;
			girando = true;
			girar.disabled = true;
			salir.disabled = true;
			fichas.bloquear(true);
			maquina.classList.remove('premio');
			resultado.className = 'ruleta-resultado';
			resultado.textContent = 'Girando…';
			crupier.decir('¡Allá van!');

			// El servidor tira y apunta el resultado ANTES de la animación: cerrar la ventana no evita perder
			let tirada: Awaited<ReturnType<typeof girarTragaperras>>;
			try {
				tirada = await girarTragaperras(apostado);
			} catch (e) {
				girando = false;
				salir.disabled = false;
				fichas.bloquear(false);
				actualizar();
				resultado.textContent = MENSAJES_ERROR[e instanceof Error ? e.message : ''] ?? 'No se ha podido apostar. Inténtalo otra vez';
				crupier.decir('Vaya, no ha entrado la apuesta.');
				return;
			}
			banca = tirada.puntos;
			neto += tirada.neto;
			tiradas++;
			if (tirada.gana) premios++;

			await Promise.all(rodillos.map((r, i) => r.girar(tirada.rodillos[i], PARADAS[i], VUELTA + i * 8)));
			// Se avisa al parar (si no, el ascenso saldría antes que los rodillos) y, si hay premio, con un momento para celebrarlo
			window.setTimeout(() => document.dispatchEvent(new CustomEvent('liga:cambio')), tirada.gana ? 1800 : 0);
			if (terminada) return;

			const gordo = tirada.gana && tirada.rodillos[0] === '67';
			if (gordo) crupier.decir('¡Six seven, six seven!');
			else if (tirada.gana) crupier.decir('¡Premio! Eso se cobra.');
			else if (tirada.caliente) crupier.decir('Uf, esta máquina está caliente…');
			else crupier.decir('Suerte para la próxima.');
			navigator.vibrate?.(gordo ? [80, 40, 80, 40, 200] : tirada.gana ? [40, 40, 80] : 10);
			maquina.classList.toggle('premio', tirada.gana);

			girando = false;
			salir.disabled = false;
			marcador.poner(banca, inicial.prueba);
			fichas.bloquear(false);
			fichas.refrescar(banca);
			girar.textContent = 'Tirar otra vez';
			actualizar();
			// Se deja a la vista lo que acaba de pasar hasta que cambie la apuesta
			if (fichas.valor() > 0) {
				resultado.className = `ruleta-resultado ${tirada.gana ? 'bien' : 'mal'}`;
				resultado.textContent = gordo ? `¡TRIPLE 67! ${conSigno(tirada.neto)}` : tirada.gana ? `¡Tres iguales! ${conSigno(tirada.neto)}` : `Pierdes ${apostado}`;
			}
		});

		salir.addEventListener('click', terminar);

		escena.append(crupier.el, crearMesa(marcador.el, maquina, resultado, fichas.el, girar, tabla, salir));
		area.replaceChildren(escena);
		actualizar();
		senal.addEventListener('abort', terminar, { once: true });
	});
}
