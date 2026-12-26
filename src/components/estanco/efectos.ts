// Sonidos y vibración del estanco. Los sonidos se sintetizan con Web Audio (sin ficheros) y solo suenan
// después de que el invitado toque algo. Se pueden apagar con el altavoz del rótulo (se recuerda en el móvil).
const CLAVE_SONIDO = 'trio-estanco-sonido';

export function sonidoActivo() {
	try {
		return localStorage.getItem(CLAVE_SONIDO) !== 'no';
	} catch {
		return true;
	}
}

export function ponerSonido(activo: boolean) {
	try {
		localStorage.setItem(CLAVE_SONIDO, activo ? 'si' : 'no');
	} catch {}
}

export const sinMovimiento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function vibrar(patron: number | number[]) {
	try {
		navigator.vibrate?.(patron);
	} catch {}
}

let contexto: AudioContext | null = null;

function audio() {
	if (!sonidoActivo()) return null;
	try {
		contexto ??= new AudioContext();
		if (contexto.state === 'suspended') void contexto.resume();
		return contexto;
	} catch {
		return null;
	}
}

function tono(a: AudioContext, frecuencia: number, inicio: number, duracion: number, volumen: number, tipo: OscillatorType = 'sine', frecuenciaFinal?: number) {
	const osc = a.createOscillator();
	const ganancia = a.createGain();
	osc.type = tipo;
	osc.frequency.setValueAtTime(frecuencia, inicio);
	if (frecuenciaFinal) osc.frequency.exponentialRampToValueAtTime(frecuenciaFinal, inicio + duracion);
	ganancia.gain.setValueAtTime(volumen, inicio);
	ganancia.gain.exponentialRampToValueAtTime(0.001, inicio + duracion);
	osc.connect(ganancia).connect(a.destination);
	osc.start(inicio);
	osc.stop(inicio + duracion + 0.02);
}

function ruido(a: AudioContext, inicio: number, duracion: number, volumen: number, corte: number) {
	const muestras = Math.max(1, Math.floor(a.sampleRate * duracion));
	const buffer = a.createBuffer(1, muestras, a.sampleRate);
	const datos = buffer.getChannelData(0);
	for (let i = 0; i < muestras; i++) datos[i] = (Math.random() * 2 - 1) * (1 - i / muestras);
	const fuente = a.createBufferSource();
	fuente.buffer = buffer;
	const filtro = a.createBiquadFilter();
	filtro.type = 'lowpass';
	filtro.frequency.value = corte;
	const ganancia = a.createGain();
	ganancia.gain.value = volumen;
	fuente.connect(filtro).connect(ganancia).connect(a.destination);
	fuente.start(inicio);
}

export const sonidos = {
	/** Algo entra en el carrito: un "plin" de dos notas */
	anadir() {
		const a = audio();
		if (!a) return;
		const t = a.currentTime;
		tono(a, 660, t, 0.08, 0.1, 'triangle');
		tono(a, 990, t + 0.06, 0.12, 0.08, 'triangle');
	},
	/** Algo sale del carrito */
	quitar() {
		const a = audio();
		if (!a) return;
		tono(a, 520, a.currentTime, 0.12, 0.08, 'triangle', 280);
	},
	/** No se puede (máximo alcanzado, máquina fuera de servicio) */
	no() {
		const a = audio();
		if (!a) return;
		const t = a.currentTime;
		tono(a, 200, t, 0.09, 0.09, 'square');
		tono(a, 160, t + 0.11, 0.12, 0.09, 'square');
	},
	/** Máquina de tabaco: el chasquido del tirador y la cajetilla que cae en la bandeja */
	caer(retraso = 0.42) {
		const a = audio();
		if (!a) return;
		const t = a.currentTime;
		ruido(a, t, 0.04, 0.3, 3500);
		tono(a, 900, t, 0.03, 0.05, 'square');
		ruido(a, t + retraso, 0.12, 0.35, 700);
		tono(a, 130, t + retraso, 0.2, 0.3, 'sine', 55);
	},
	/** Impresora de tickets */
	imprimir(duracion = 1.1) {
		const a = audio();
		if (!a) return;
		const t = a.currentTime;
		for (let i = 0; i < duracion / 0.04; i++) ruido(a, t + i * 0.04, 0.022, 0.07, 4500);
	},
	/** La caja registradora: "ka-ching" */
	caja() {
		const a = audio();
		if (!a) return;
		const t = a.currentTime;
		ruido(a, t, 0.07, 0.2, 2500);
		tono(a, 1318, t + 0.08, 0.5, 0.1);
		tono(a, 1760, t + 0.11, 0.65, 0.08);
	},
};
