// ¿Quién lo dijo?: sale la frase que alguien puso en su carta, o su mote, y hay que elegir de quién es entre cuatro
// invitados. Seis preguntas; cuanto antes se acierte, más puntos, para que no dé tiempo a buscarlo en el álbum.
//
// TODO(DB): como en Adivina el cromo, las preguntas y la corrección las hace el navegador.
import { obtenerAlbum } from '../cromos/datos';
import type { Cromo } from '../cromos/tipos';
import { invitadoActual } from '../registro/sesion';
import { MINIJUEGOS } from './liga';
import type { Resultado } from './partida';

export const instrucciones = 'Sale una frase o un mote de las cartas: elige de quién es. Cuanto antes aciertes, más LP. Si se acaba el tiempo, cuenta como fallo.';

const PREGUNTAS = 6;
const FRASES = 4; // las demás, motes
const MAX = MINIJUEGOS.find((m) => m.id === 'quien-lo-dijo')!.maxPuntos;
const TIEMPO = 12_000;
const GRACIA = 2500; // lo que se tarda en leer: hasta aquí, todos los puntos
const SUELO = 0.5; // fracción de los puntos que queda si se acierta en el último momento
const PAUSA = 1500;

interface Pregunta {
	tipo: 'frase' | 'mote';
	texto: string;
	cromo: Cromo;
}

const barajar = <T>(lista: T[]) => {
	const a = [...lista];
	for (let i = a.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[a[i], a[j]] = [a[j], a[i]];
	}
	return a;
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase: string, texto?: string) {
	const e = document.createElement(tag);
	e.className = clase;
	if (texto !== undefined) e.textContent = texto;
	return e;
}

const llano = (texto: string) =>
	texto
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.trim();

/** ¿Dice el texto el nombre de quien es? Entonces no vale como pregunta */
function seDelata(texto: string, cromo: Cromo): boolean {
	const t = llano(texto);
	return llano(cromo.nombre)
		.split(/\s+/)
		.some((parte) => parte.length > 2 && t.includes(parte));
}

/** Las preguntas de hoy: frases y motes de los demás, sin repetir persona. Si faltan de unas, se completa con las otras */
function prepararPreguntas(cromos: Cromo[]): Pregunta[] {
	const yo = invitadoActual()?.id;
	const otros = cromos.filter((c) => c.id !== yo);
	const posibles = (tipo: Pregunta['tipo']) =>
		barajar(otros)
			.map((cromo) => ({ tipo, cromo, texto: (tipo === 'frase' ? cromo.frase : cromo.apodo)?.trim() ?? '' }))
			.filter((p) => p.texto && !seDelata(p.texto, p.cromo));
	const frases = posibles('frase');
	const motes = posibles('mote');
	const elegidas: Pregunta[] = [];
	const coger = (lista: Pregunta[], hasta: number) => {
		for (const p of lista) {
			if (elegidas.length >= hasta) return;
			if (!elegidas.some((e) => e.cromo.id === p.cromo.id)) elegidas.push(p);
		}
	};
	coger(frases, FRASES);
	coger(motes, PREGUNTAS);
	coger(frases, PREGUNTAS);
	return barajar(elegidas);
}

export async function jugar(area: HTMLElement, senal: AbortSignal): Promise<Resultado> {
	const { cromos } = await obtenerAlbum();
	const preguntas = prepararPreguntas(cromos);
	const porPregunta = MAX / Math.max(1, preguntas.length);

	return new Promise((resolve) => {
		const hud = el('div', 'adv-hud');
		const marcadorRonda = el('span', '');
		const marcadorPuntos = el('span', '', '0 LP');
		hud.append(marcadorRonda, marcadorPuntos);
		const tiempo = el('div', 'qld-tiempo');
		const barra = el('i', '');
		tiempo.append(barra);
		const bocadillo = el('div', 'qld-bocadillo');
		const pista = el('p', 'qld-pista');
		const texto = el('p', 'qld-texto');
		bocadillo.append(pista, texto);
		const opciones = el('div', 'adv-opciones');
		area.replaceChildren(hud, tiempo, bocadillo, opciones);

		let puntos = 0;
		let aciertos = 0;
		let ronda = 0;
		let terminada = false;
		let contestada = false;
		let inicio = 0;
		let animacion: Animation | undefined;
		let temporizador = 0;

		function terminar() {
			if (terminada) return;
			terminada = true;
			clearTimeout(temporizador);
			animacion?.cancel();
			resolve({ puntos: Math.min(MAX, Math.round(puntos)), detalle: `${aciertos}/${preguntas.length} aciertos`, marca: aciertos });
		}

		function opcion(cromo: Cromo, buena: Cromo) {
			const b = el('button', 'adv-opcion qld-opcion');
			b.type = 'button';
			b.dataset.id = cromo.id;
			if (cromo.foto) {
				const foto = el('img', 'qld-cara');
				foto.src = cromo.foto;
				foto.alt = '';
				foto.draggable = false;
				b.append(foto);
			} else b.append(el('span', 'qld-cara', cromo.nombre.charAt(0).toUpperCase()));
			b.append(el('span', '', cromo.nombre));
			b.addEventListener('click', () => responder(cromo, buena));
			return b;
		}

		function preguntar() {
			if (terminada) return;
			if (ronda >= preguntas.length) return terminar();
			const { tipo, cromo, texto: dicho } = preguntas[ronda];
			contestada = false;
			marcadorRonda.textContent = `Pregunta ${ronda + 1}/${preguntas.length}`;
			pista.textContent = tipo === 'frase' ? '¿Quién lo dijo?' : '¿A quién llaman así?';
			texto.textContent = `«${dicho}»`;
			// Quien tenga la misma frase o el mismo mote no puede salir de falso
			const falsos = barajar(cromos.filter((c) => c.id !== cromo.id && llano((tipo === 'frase' ? c.frase : c.apodo) ?? '') !== llano(dicho))).slice(0, 3);
			opciones.replaceChildren(...barajar([cromo, ...falsos]).map((c) => opcion(c, cromo)));
			inicio = performance.now();
			animacion?.cancel();
			animacion = barra.animate([{ width: '100%' }, { width: '0%' }], { duration: TIEMPO, fill: 'forwards' });
			temporizador = window.setTimeout(() => responder(null, cromo), TIEMPO);
		}

		function responder(elegido: Cromo | null, buena: Cromo) {
			if (terminada || contestada) return;
			contestada = true;
			clearTimeout(temporizador);
			animacion?.pause();
			const acierto = elegido?.id === buena.id;
			if (acierto) {
				const tarde = Math.max(0, Math.min(1, (performance.now() - inicio - GRACIA) / (TIEMPO - GRACIA)));
				puntos += porPregunta * (1 - (1 - SUELO) * tarde);
				aciertos++;
			}
			marcadorPuntos.textContent = `${Math.round(puntos)} LP`;
			navigator.vibrate?.(acierto ? 25 : [60, 40, 60]);
			if (!elegido) pista.textContent = '¡Tiempo!';
			opciones.querySelectorAll<HTMLButtonElement>('.qld-opcion').forEach((b) => {
				b.disabled = true;
				if (b.dataset.id === buena.id) b.classList.add('bien');
				else if (b.dataset.id === elegido?.id) b.classList.add('mal');
			});
			ronda++;
			temporizador = window.setTimeout(preguntar, PAUSA);
		}

		senal.addEventListener('abort', terminar, { once: true });
		preguntar();
	});
}
