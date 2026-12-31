// Una parranda para la Subida a La Santa, al estilo de las cuadrillas murcianas (compás de 3/4, cadencia andaluza
// La m – Sol – Fa – Mi): guitarra rasgueada, bandurria con la melodía, pandereta y castañuelas. La melodía es nuestra
// (no es ninguna canción de verdad) y todo se genera en el navegador: cuerdas punteadas (Karplus-Strong) y ruido
// filtrado para la percusión. `empezar()` necesita venir de un toque (los navegadores no dejan sonar sin él).

const NEGRA = 60 / 150; // 150 pulsos por minuto
const CORCHEA = NEGRA / 2;

const nota = (n: string) => {
	const m = /^([A-G])(#?)(\d)$/.exec(n)!;
	const idx = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1] as 'C'] + (m[2] ? 1 : 0);
	return 440 * Math.pow(2, (idx - 9) / 12 + (Number(m[3]) - 4));
};

// Acordes (de grave a agudo) y la melodía: una nota por corchea, '' calla, '-' alarga la anterior
const ACORDES = [
	['A2', 'E3', 'A3', 'C4', 'E4'],
	['G2', 'D3', 'G3', 'B3', 'D4'],
	['F2', 'C3', 'F3', 'A3', 'C4'],
	['E2', 'B2', 'E3', 'G#3', 'B3'],
];
const MELODIA = [
	['E5', 'E5', 'C5', 'D5', 'E5', '-'],
	['D5', 'D5', 'B4', 'C5', 'D5', '-'],
	['C5', 'C5', 'A4', 'B4', 'C5', 'D5'],
	['B4', 'A4', 'G#4', 'A4', 'B4', '-'],
	['A5', 'G5', 'F5', 'E5', 'F5', 'E5'],
	['D5', 'E5', 'F5', 'E5', 'D5', 'C5'],
	['C5', 'D5', 'E5', 'D5', 'C5', 'B4'],
	['G#4', '-', 'B4', '-', 'E5', ''],
];

let ac: AudioContext | null = null;
let salida: GainNode | null = null;
let temporizador = 0;
let siguiente = 0;
let paso = 0;
const cuerdas = new Map<string, AudioBuffer>();

/** Una cuerda punteada (Karplus-Strong): `brillo` alto suena a bandurria; bajo, a guitarra */
function cuerda(frec: number, brillo: number): AudioBuffer {
	const clave = `${frec.toFixed(1)}:${brillo}`;
	const ya = cuerdas.get(clave);
	if (ya) return ya;
	const sr = ac!.sampleRate;
	const largo = Math.floor(sr * 1.4);
	const buf = ac!.createBuffer(1, largo, sr);
	const d = buf.getChannelData(0);
	const n = Math.max(2, Math.round(sr / frec));
	const linea = new Float32Array(n).map(() => Math.random() * 2 - 1);
	const amortigua = 0.996 - (1 - brillo) * 0.006;
	for (let i = 0, j = 0; i < largo; i++, j = (j + 1) % n) {
		const sig = (j + 1) % n;
		const v = (linea[j] * (0.5 + brillo * 0.2) + linea[sig] * (0.5 - brillo * 0.2)) * amortigua;
		d[i] = linea[j];
		linea[j] = v;
	}
	cuerdas.set(clave, buf);
	return buf;
}

function tocar(buf: AudioBuffer, cuando: number, vol: number, duracion = 1.2) {
	const s = ac!.createBufferSource();
	s.buffer = buf;
	const g = ac!.createGain();
	g.gain.setValueAtTime(vol, cuando);
	g.gain.setTargetAtTime(0, cuando + duracion * 0.7, 0.08);
	s.connect(g).connect(salida!);
	s.start(cuando);
	s.stop(cuando + duracion + 0.3);
}

/** Rasgueo: las cuerdas una detrás de otra, hacia abajo (o hacia arriba, más flojo) */
function rasgueo(acorde: string[], cuando: number, fuerte: boolean, arriba = false) {
	const orden = arriba ? [...acorde].reverse() : acorde;
	orden.forEach((n, i) => tocar(cuerda(nota(n), 0.35), cuando + i * 0.012, (fuerte ? 0.16 : 0.09) * (arriba ? 0.7 : 1), NEGRA * 1.6));
}

function ruido(cuando: number, largo: number, frec: number, q: number, vol: number) {
	const sr = ac!.sampleRate;
	const buf = ac!.createBuffer(1, Math.ceil(sr * largo), sr);
	const d = buf.getChannelData(0);
	for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4);
	const s = ac!.createBufferSource();
	s.buffer = buf;
	const f = ac!.createBiquadFilter();
	f.type = 'bandpass';
	f.frequency.value = frec;
	f.Q.value = q;
	const g = ac!.createGain();
	g.gain.value = vol;
	s.connect(f).connect(g).connect(salida!);
	s.start(cuando);
}
const panderetaEn = (cuando: number, fuerte: boolean) => ruido(cuando, 0.16, 7000, 1.1, fuerte ? 0.32 : 0.16);
const castanuela = (cuando: number) => ruido(cuando, 0.035, 2600, 6, 0.28);

/** Programa la corchea número `paso` (8 compases de 6 corcheas, en bucle) */
function programar(cuando: number) {
	const compas = Math.floor(paso / 6) % MELODIA.length;
	const c = paso % 6;
	const acorde = ACORDES[compas % ACORDES.length];
	// Guitarra: abajo en cada pulso (el primero, fuerte) y arriba en el contratiempo del tercero
	if (c % 2 === 0) rasgueo(acorde, cuando, c === 0);
	if (c === 5) rasgueo(acorde.slice(2), cuando, false, true);
	// Bandurria: la melodía (con trémolo en las notas largas)
	const n = MELODIA[compas][c];
	if (n && n !== '-') {
		const larga = MELODIA[compas][c + 1] === '-';
		tocar(cuerda(nota(n), 0.85), cuando, 0.13, larga ? CORCHEA * 2 : CORCHEA * 1.4);
		if (larga) for (let t = 1; t < 4; t++) tocar(cuerda(nota(n), 0.85), cuando + (t * CORCHEA) / 2, 0.07, CORCHEA * 0.7);
	}
	// Pandereta en los pulsos; castañuelas, «ri-ki-tá» al final del compás
	if (c % 2 === 0) panderetaEn(cuando, c === 0);
	if (c === 4) castanuela(cuando + CORCHEA * 0.5);
	if (c === 5) {
		castanuela(cuando);
		castanuela(cuando + CORCHEA * 0.33);
	}
	paso = (paso + 1) % (MELODIA.length * 6);
}

export const sonando = () => !!temporizador;

/** Empieza (o sigue) la parranda */
export function empezar() {
	if (temporizador) return;
	try {
		ac ??= new AudioContext();
		void ac.resume();
		salida ??= ac.createGain();
		salida.gain.value = 0.55;
		salida.connect(ac.destination);
	} catch {
		return;
	}
	siguiente = ac.currentTime + 0.1;
	temporizador = window.setInterval(() => {
		while (siguiente < ac!.currentTime + 0.25) {
			programar(siguiente);
			siguiente += CORCHEA;
		}
	}, 60);
}

export function parar() {
	clearInterval(temporizador);
	temporizador = 0;
}

