// La música del baile de los tres (Trio.astro → bailar): un bucle disco propio, hecho con Web Audio. Sin archivos
// que descargar ni canciones de nadie. Tiene que empezar dentro del toque: si no, el móvil no deja sonar nada.

const PULSO = 60 / 124; // segundos por pulso (124 por minuto)
const NOTA = (n: number) => 440 * 2 ** ((n - 69) / 12); // número MIDI → Hz

// Cuatro compases de cuatro pulsos que se repiten: La menor · Fa · Do · Sol
const ACORDES = [57, 53, 48, 55];
/** Tercera de cada acorde: menor (3) o mayor (4) */
const TERCERA = [3, 4, 4, 4];
// La melodía, en corcheas (null = silencio), una frase por acorde
const MELODIA: (number | null)[][] = [
	[76, null, 76, 79, 81, null, 79, 76],
	[77, null, 77, 76, 72, null, 74, null],
	[76, null, 76, 79, 84, null, 83, 79],
	[81, 79, 76, null, 74, 76, 79, null],
];

let contexto: AudioContext | null = null;

function tono(a: AudioContext, salida: AudioNode, hz: number, inicio: number, dura: number, volumen: number, tipo: OscillatorType) {
	const osc = a.createOscillator();
	const g = a.createGain();
	osc.type = tipo;
	osc.frequency.setValueAtTime(hz, inicio);
	g.gain.setValueAtTime(volumen, inicio);
	g.gain.exponentialRampToValueAtTime(0.001, inicio + dura);
	osc.connect(g).connect(salida);
	osc.start(inicio);
	osc.stop(inicio + dura + 0.02);
}

function bombo(a: AudioContext, salida: AudioNode, t: number) {
	const osc = a.createOscillator();
	const g = a.createGain();
	osc.frequency.setValueAtTime(140, t);
	osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
	g.gain.setValueAtTime(0.9, t);
	g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
	osc.connect(g).connect(salida);
	osc.start(t);
	osc.stop(t + 0.25);
}

let ruidoBlanco: AudioBuffer | null = null;
function charles(a: AudioContext, salida: AudioNode, t: number, volumen: number) {
	if (!ruidoBlanco) {
		ruidoBlanco = a.createBuffer(1, Math.floor(a.sampleRate * 0.1), a.sampleRate);
		const d = ruidoBlanco.getChannelData(0);
		for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
	}
	const fuente = a.createBufferSource();
	fuente.buffer = ruidoBlanco;
	const filtro = a.createBiquadFilter();
	filtro.type = 'highpass';
	filtro.frequency.value = 7000;
	const g = a.createGain();
	g.gain.setValueAtTime(volumen, t);
	g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
	fuente.connect(filtro).connect(g).connect(salida);
	fuente.start(t);
	fuente.stop(t + 0.08);
}

/**
 * Suena durante `segundos` y se apaga poco a poco al final. Llamar desde el toque. Si el navegador no tiene
 * audio, no pasa nada (el baile sigue en silencio).
 */
export function sonarBaile(segundos: number) {
	try {
		contexto ??= new AudioContext();
		const a = contexto;
		if (a.state === 'suspended') void a.resume();
		const t0 = a.currentTime + 0.05;
		const fin = t0 + segundos;
		const total = a.createGain();
		total.gain.setValueAtTime(0.0001, t0);
		total.gain.exponentialRampToValueAtTime(0.35, t0 + 0.15);
		total.gain.setValueAtTime(0.35, fin - 1);
		total.gain.exponentialRampToValueAtTime(0.0001, fin);
		total.connect(a.destination);

		const pulsos = Math.ceil(segundos / PULSO);
		for (let p = 0; p < pulsos; p++) {
			const t = t0 + p * PULSO;
			const compas = Math.floor(p / 4) % ACORDES.length;
			const raiz = ACORDES[compas];
			bombo(a, total, t);
			// Charles en el contratiempo, y uno flojito en cada pulso
			charles(a, total, t, 0.08);
			charles(a, total, t + PULSO / 2, 0.22);
			// Bajo en octavas, en corcheas
			tono(a, total, NOTA(raiz - 12), t, PULSO / 2 - 0.02, 0.3, 'square');
			tono(a, total, NOTA(raiz), t + PULSO / 2, PULSO / 2 - 0.02, 0.22, 'square');
			// Acorde de fondo en el 2 y el 4
			if (p % 2 === 1) for (const i of [0, TERCERA[compas], 7]) tono(a, total, NOTA(raiz + 12 + i), t, 0.18, 0.05, 'sawtooth');
			// Melodía
			for (let c = 0; c < 2; c++) {
				const n = MELODIA[compas][(p % 4) * 2 + c];
				if (n) tono(a, total, NOTA(n), t + c * (PULSO / 2), PULSO / 2 - 0.03, 0.12, 'triangle');
			}
		}
	} catch {
		// Sin Web Audio: baile mudo
	}
}
