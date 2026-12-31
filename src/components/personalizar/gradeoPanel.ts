// Rellena Gradeo.astro: la nota de su carta, mandarla a gradear (con Enrique) y ponerse o quitarse la funda.
import { aspecto, cifra, pintarFunda, type Nota } from '../cromos/funda';
import { mandarAGradear, miGradeo, ponerFunda, type MiGradeo } from '../cromos/gradeo';
import type { Cromo } from '../cromos/tipos';

const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const MIRANDO = [
	'Mmm… esquinas… bordes… una mancha de kebab…',
	'Esto lo has tenido en el bolsillo de atrás, ¿no?',
	'Aquí veo una huella. Y no quiero saber de qué.',
	'¿Quién te ha cortado esto, tu primo?',
	'Uy. Uy, uy, uy. Calla, que me concentro.',
];

/** Devuelve cómo volver a mirar si le puede subir la nota (al conseguir piezas nuevas en la propia página) */
export function montarGradeo(yo: Cromo): () => Promise<void> {
	const raiz = document.querySelector<HTMLElement>('[data-gradeo]');
	const dialogo = document.querySelector<HTMLDialogElement>('[data-gd-dialogo]');
	const funda = document.querySelector<HTMLElement>('[data-personalizar] [data-funda]');
	if (!raiz || !dialogo) return async () => {};
	const $ = <T extends HTMLElement = HTMLElement>(sel: string) => raiz.querySelector<T>(sel)!;
	const mandar = $<HTMLButtonElement>('[data-gd-mandar]');
	const quitar = $<HTMLButtonElement>('[data-gd-funda]');
	const aviso = $('[data-gd-aviso]');
	const dice = dialogo.querySelector<HTMLElement>('[data-gd-dice]')!;
	const sello = dialogo.querySelector<HTMLElement>('[data-gd-sello]')!;
	const cerrar = dialogo.querySelector<HTMLButtonElement>('[data-gd-cerrar]')!;
	const nombre = (nota: Nota) => (nota === 'juez' ? aspecto(nota).grado : `PSA ${nota} · ${aspecto(nota).grado}`);
	let g: MiGradeo;

	function detalle() {
		if (g.nota === null) return 'Mándala y Enrique le pone nota y funda.';
		if (g.nota === 'juez') return 'Juez y parte.';
		if (g.nota === 10) return 'No hay más nota. Ya está.';
		if (g.puede) return 'Tienes cosas nuevas. Puede que te suba…';
		return `Te ${g.faltan === 1 ? 'falta 1 pieza' : `faltan ${g.faltan} piezas`} para el ${g.nota + 1}: versiones de carta o pegatinas.`;
	}
	function pintar() {
		$('[data-gd-nota]').textContent = g.nota === null ? 'Tu carta está sin gradear' : nombre(g.nota);
		$('[data-gd-detalle]').textContent = detalle();
		mandar.hidden = !g.puede;
		mandar.textContent = g.nota === null ? '🔍 Enviar a gradear' : '🔍 Volver a gradear';
		quitar.hidden = g.nota === null;
		quitar.textContent = g.puesta ? 'Quitarle la funda' : 'Ponerle la funda';
		pintarFunda(funda, g.puesta ? g.nota : null, yo);
		const recien = raiz!.hidden;
		raiz!.hidden = false;
		// Llega con #gradear: al cargar la página, el panel aún no se veía y el navegador no pudo bajar hasta él
		if (recien && location.hash === '#gradear') raiz!.scrollIntoView();
	}

	// Mientras mira la carta no se puede cerrar (la nota ya se está guardando)
	let mirando = false;
	dialogo.addEventListener('cancel', (ev) => mirando && ev.preventDefault());
	cerrar.addEventListener('click', () => dialogo.close());
	mandar.addEventListener('click', async () => {
		mandar.disabled = true;
		mirando = true;
		aviso.textContent = '';
		dialogo.classList.remove('sellado', 'acabado');
		dice.textContent = g.nota === null ? 'A ver qué me traes…' : '¿Otra vez tú? Trae, anda.';
		dialogo.showModal();
		try {
			const pedida = mandarAGradear();
			pedida.catch(() => {}); // Si falla pronto, se cuenta después de las frases
			await espera(1500);
			dice.textContent = MIRANDO[Math.floor(Math.random() * MIRANDO.length)];
			[g] = await Promise.all([pedida, espera(1900)]);
			if (g.nota === null) throw new Error('sin-nota');
			dice.textContent = aspecto(g.nota).veredicto;
			sello.textContent = `PSA ${cifra(g.nota)}`;
			dialogo.classList.add('sellado');
			navigator.vibrate?.(80);
			pintar();
			cerrar.textContent = 'Ver mi carta';
		} catch (e) {
			const repetida = e instanceof Error && e.message === 'sin-cambios';
			dice.textContent = repetida ? 'Esta ya la he visto y está igual. Tráeme algo nuevo.' : 'Se me ha caído la lupa a la charca. Prueba otra vez en un rato.';
			cerrar.textContent = 'Vale';
			if (repetida) void refrescar();
		} finally {
			mirando = false;
			mandar.disabled = false;
			dialogo.classList.add('acabado');
			cerrar.focus();
		}
	});
	quitar.addEventListener('click', async () => {
		quitar.disabled = true;
		aviso.textContent = '';
		try {
			await ponerFunda(!g.puesta);
			g = { ...g, puesta: !g.puesta };
			pintar();
		} catch {
			aviso.textContent = 'No se ha podido guardar. Prueba otra vez.';
		} finally {
			quitar.disabled = false;
		}
	});

	async function refrescar() {
		try {
			g = await miGradeo();
			pintar();
		} catch {
			// Sin conexión: la página funciona igual, sin este apartado
		}
	}
	return refrescar;
}
