// «¡Partida encontrada!»: después de la tirada, el juego que toca se ofrece dentro de un aro que se va
// consumiendo, con Aceptar y Rechazar. No se pierde nada por rechazar o dejar pasar el tiempo: el juego
// sigue siendo el de hoy y se puede jugar luego desde el tablero.
import { MINIJUEGOS, type MinijuegoId } from './liga';
import { sonar } from './sonidos-encontrada';

const SEGUNDOS = 10;
const PAUSA_ACEPTADA = 700;
const PAUSA_PERDIDA = 1800;

const ICONOS: Partial<Record<MinijuegoId, string>> = {
	'memory-cromos': '🃏',
	'golpea-rana': '🐸',
	'adivina-cromo': '🕵️',
	'conga-catan': '🐍',
	'wordle-trio': '🔤',
	'rana-voladora': '☁️',
	'rana-calle': '🚗',
	'tira-cana': '🍺',
	'torre-cajas': '📦',
	portero: '🚪',
	'junta-copas': '🥂',
	'esquiva-q': '🎯',
};

const plantilla = `
	<div class="encontrada-aro">
		<svg viewBox="0 0 100 100" aria-hidden="true">
			<circle class="encontrada-carril" cx="50" cy="50" r="46" />
			<circle class="encontrada-tiempo" cx="50" cy="50" r="46" pathLength="100" transform="rotate(90 50 50)" />
		</svg>
		<div class="encontrada-dentro">
			<p class="encontrada-titular">¡Partida encontrada!</p>
			<span class="encontrada-icono" aria-hidden="true"></span>
			<h2 class="encontrada-juego"></h2>
			<p class="encontrada-dato"></p>
		</div>
	</div>
	<p class="encontrada-descripcion"></p>
	<p class="encontrada-estado" aria-live="polite">¿Juegas ahora?</p>
	<div class="tirada-acciones">
		<button type="button" class="tirada-boton" data-aceptar>Aceptar</button>
		<button type="button" class="tirada-boton tirada-boton-sec" data-rechazar>Rechazar</button>
	</div>
`;

export function partidaEncontrada(opciones: { dialogo: HTMLDialogElement; area: HTMLElement; juego: MinijuegoId; numero: number; alAceptar: () => void }) {
	const { dialogo, area, numero, alAceptar } = opciones;
	const info = MINIJUEGOS.find((m) => m.id === opciones.juego)!;

	const caja = document.createElement('div');
	caja.className = 'encontrada';
	caja.innerHTML = plantilla;
	const q = <T extends Element>(sel: string) => caja.querySelector<T>(sel)!;
	q('.encontrada-icono').textContent = ICONOS[info.id] ?? '🎲';
	q('.encontrada-juego').textContent = info.titulo;
	q('.encontrada-dato').textContent = `Con el ${numero} · ${info.sinTope ? 'sin límite de LP' : `hasta ${info.maxPuntos} LP`}`;
	q('.encontrada-descripcion').textContent = `${info.descripcion} Un intento al día.`;
	area.replaceChildren(caja);

	const aceptar = q<HTMLButtonElement>('[data-aceptar]');
	const rechazar = q<HTMLButtonElement>('[data-rechazar]');
	const estado = q<HTMLElement>('.encontrada-estado');
	aceptar.focus();
	navigator.vibrate?.([60, 80, 60, 80, 160]);

	const reloj = q<SVGCircleElement>('.encontrada-tiempo').animate([{ strokeDashoffset: 0 }, { strokeDashoffset: -100 }], {
		duration: SEGUNDOS * 1000,
		fill: 'forwards',
	});

	const pararIntro = sonar('intro');

	let decidido = false;
	let pendiente: ReturnType<typeof setTimeout> | undefined;
	// Cerrar con la × o con Esc también cuenta como rechazar
	dialogo.addEventListener(
		'close',
		() => {
			// Cerrar sin haber decidido es rechazar: suena como tal
			if (!decidido) sonar('rechazada');
			pararIntro();
			decidido = true;
			clearTimeout(pendiente);
			reloj.cancel();
		},
		{ once: true },
	);

	function decidir(texto: string, clase: string, pausa: number, despues: () => void) {
		decidido = true;
		pararIntro();
		sonar(clase === 'aceptada' ? 'aceptada' : 'rechazada');
		reloj.pause();
		caja.classList.add(clase);
		estado.textContent = texto;
		aceptar.disabled = rechazar.disabled = true;
		pendiente = setTimeout(despues, pausa);
	}

	aceptar.addEventListener('click', () =>
		decidir('¡Aceptada!', 'aceptada', PAUSA_ACEPTADA, () => {
			dialogo.close();
			alAceptar();
		}),
	);
	rechazar.addEventListener('click', () => dialogo.close());
	reloj.finished.then(
		() => {
			if (!decidido) decidir('Se te ha pasado. Lo tienes en el tablero.', 'perdida', PAUSA_PERDIDA, () => dialogo.close());
		},
		() => {}, // cancelado al cerrar
	);
}
