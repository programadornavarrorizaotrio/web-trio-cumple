// Sonidos de la partida encontrada: los del «ready check» del LoL (bajados de CommunityDragon y pasados a MP3).
// Van por Web Audio porque los móviles solo dejan sonar si el audio se ha activado con un toque:
// `prepararSonidos()` se llama al tocar los dados y el aro suena unos segundos después.
import intro from './lol/encontrada.mp3?url';
import aceptada from './lol/encontrada-aceptada.mp3?url';
import rechazada from './lol/encontrada-rechazada.mp3?url';

const URLS = { intro, aceptada, rechazada };
export type Sonido = keyof typeof URLS;

const VOLUMEN = 0.6;
let contexto: AudioContext | undefined;
const cargados: Partial<Record<Sonido, Promise<AudioBuffer>>> = {};

function cargar(nombre: Sonido, ctx: AudioContext) {
	return (cargados[nombre] ??= fetch(URLS[nombre])
		.then((r) => r.arrayBuffer())
		.then((datos) => ctx.decodeAudioData(datos)));
}

/** Llamar desde un toque del invitado. Sin sonido (navegador antiguo o sin red) todo sigue igual. */
export function prepararSonidos() {
	try {
		contexto ??= new AudioContext();
		void contexto.resume();
		for (const nombre of Object.keys(URLS) as Sonido[]) cargar(nombre, contexto).catch(() => delete cargados[nombre]);
	} catch {
		contexto = undefined;
	}
}

/** Suena y devuelve cómo pararlo */
export function sonar(nombre: Sonido): () => void {
	const ctx = contexto;
	let parado = false;
	let fuente: AudioBufferSourceNode | undefined;
	if (ctx) {
		cargar(nombre, ctx).then(
			(buffer) => {
				if (parado) return;
				const volumen = ctx.createGain();
				volumen.gain.value = VOLUMEN;
				fuente = ctx.createBufferSource();
				fuente.buffer = buffer;
				fuente.connect(volumen).connect(ctx.destination);
				fuente.start();
			},
			() => delete cargados[nombre],
		);
	}
	return () => {
		parado = true;
		fuente?.stop();
	};
}
