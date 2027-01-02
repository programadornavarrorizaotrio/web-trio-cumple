// Mandar la carta a gradear, en Personalizar: cómo va su nota, el botón, Enrique poniéndola y ponerse o quitarse la funda.
// Se carga con `import()`, solo para quien lo puede ver (cromos/gradeo.ts).
import { NOTAS, aspecto, cifra, pintarFunda, ponerEstilos, type Nota } from '../cromos/funda';
import { mandarAGradear, miGradeo, ponerFunda, type MiGradeo } from '../cromos/gradeo';
import type { Cromo } from '../cromos/tipos';
import { viajar, type EventoViaje } from '../cromos/viaje';
import mirando from '../../assets/mascota/verificador-psa.webp';
import sellando from '../../assets/mascota/sello-psa.webp';
import estilos from './gradeo.css?inline';
import { DESTINOS, hoja } from './viajeEnCurso';

ponerEstilos(estilos);

const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const MIRANDO = [
	'Mmm… esquinas… bordes… una mancha de kebab…',
	'Esto lo has tenido en el bolsillo de atrás, ¿no?',
	'Aquí veo una huella. Y no quiero saber de qué.',
	'¿Quién te ha cortado esto, tu primo?',
	'Uy. Uy, uy, uy. Calla, que me concentro.',
];

function crear(admin: boolean) {
	const panel = document.createElement('div');
	panel.id = 'gradear';
	panel.className = 'cr-panel gd';
	panel.dataset.gradeo = '';
	panel.innerHTML = `
		<p class="pz-solo-admins" data-gd-cerrado hidden>Esto solo lo veis los admins. A los demás no les sale nada.</p>
		<p class="gd-estado"><b data-gd-nota></b><span data-gd-detalle></span></p>
		<button type="button" class="cr-boton" data-gd-mandar></button>
		<button type="button" class="gd-funda" data-gd-funda hidden></button>
		<p data-gd-aviso role="status" class="gd-aviso"></p>
		<div data-gd-viajes hidden class="gd-viajes"></div>`;
	// Los admins van fuera de concurso: con esto ven cómo es cada nota, sin guardar nada. Lo primero, para que en el móvil
	// quepa a la vez que la carta
	if (admin) {
		const notas: Nota[] = [...NOTAS.keys(), 'juez'];
		panel.insertAdjacentHTML(
			'afterbegin',
			`<div class="gd-ensayo" data-gd-ensayo>
				<p>Solo para admins: prueba cada nota. No se guarda.</p>
				<div>${notas.map((n) => `<button type="button" data-gd-probar="${n}" aria-pressed="false" aria-label="${n === 'juez' ? 'Fuera de concurso' : `Nota ${n}`}">${cifra(n)}</button>`).join('')}</div>
				<button type="button" class="cr-boton azul" data-gd-ver hidden>▶ Ver a Enrique ponerla</button>
			</div>`,
		);
	}
	const dialogo = document.createElement('dialog');
	dialogo.className = 'gd-dialogo';
	dialogo.dataset.gdDialogo = '';
	dialogo.setAttribute('aria-label', 'Enrique gradea tu carta');
	dialogo.innerHTML = `
		<p data-gd-dice aria-live="polite"></p>
		<div class="gd-enrique">
			<img src="${mirando.src}" alt="" width="${mirando.width}" height="${mirando.height}" />
			<img src="${sellando.src}" alt="" width="${sellando.width}" height="${sellando.height}" class="gd-sellando" />
			<b class="gd-sello" data-gd-sello aria-hidden="true"></b>
		</div>
		<button type="button" class="cr-boton" data-gd-cerrar>Ver mi carta</button>`;
	return { panel, dialogo };
}

/** Monta el panel debajo de la carta. Devuelve cómo volver a mirar si le puede subir la nota (al conseguir piezas nuevas ahí mismo) */
export function montarGradeo(raiz: HTMLElement, yo: Cromo, g: MiGradeo): () => Promise<void> {
	const { panel, dialogo } = crear(g.admin);
	raiz.querySelector('[data-pz-sin]')!.before(panel);
	document.body.append(dialogo);
	const carta = raiz.querySelector<HTMLElement>('[data-pz-girar]')!;
	const $ = <T extends HTMLElement = HTMLElement>(sel: string) => panel.querySelector<T>(sel)!;
	const mandar = $<HTMLButtonElement>('[data-gd-mandar]');
	const quitar = $<HTMLButtonElement>('[data-gd-funda]');
	const aviso = $('[data-gd-aviso]');
	const dice = dialogo.querySelector<HTMLElement>('[data-gd-dice]')!;
	const sello = dialogo.querySelector<HTMLElement>('[data-gd-sello]')!;
	const cerrar = dialogo.querySelector<HTMLButtonElement>('[data-gd-cerrar]')!;
	const nombre = (nota: Nota) => (nota === 'juez' ? aspecto(nota).grado : `PSA ${nota} · ${aspecto(nota).grado}`);
	const probar = [...panel.querySelectorAll<HTMLButtonElement>('[data-gd-probar]')];
	const ver = panel.querySelector<HTMLButtonElement>('[data-gd-ver]');
	let probando: Nota | undefined;

	function detalle() {
		if (g.nota === null) return 'Mándala y Enrique le pone nota y funda.';
		if (g.nota === 'juez') return 'Juez y parte.';
		if (g.nota === 10) return 'No hay más nota. Ya está.';
		if (g.puede) return 'Tienes cosas nuevas. Puede que te suba…';
		return `Te ${g.faltan === 1 ? 'falta 1 pieza' : `faltan ${g.faltan} piezas`} para el ${g.nota + 1}: versiones de carta o pegatinas.`;
	}
	function pintar() {
		$('[data-gd-cerrado]').hidden = g.abierto;
		$('[data-gd-nota]').textContent = g.nota === null ? 'Tu carta está sin gradear' : nombre(g.nota);
		$('[data-gd-detalle]').textContent = detalle();
		mandar.hidden = !g.puede;
		mandar.textContent = g.nota === null ? '🔍 Enviar a gradear' : '🔍 Volver a gradear';
		quitar.hidden = g.nota === null;
		quitar.textContent = g.puesta ? 'Quitarle la funda' : 'Ponerle la funda';
		pintarFunda(carta, probando ?? (g.puesta ? g.nota : null), yo);
		pintarViajes();
		for (const b of probar) b.setAttribute('aria-pressed', String(b.dataset.gdProbar === String(probando)));
		if (ver) ver.hidden = probando === undefined;
	}

	// ── Viajes en el tiempo (cromos/viaje.ts): con un 4 y con un 7 ──
	function pintarViajes() {
		const caja = $('[data-gd-viajes]');
		const v = g.viajes;
		caja.hidden = !v;
		if (!v) return;
		const p = (texto: string, clase = '') => Object.assign(document.createElement('p'), { textContent: texto, className: clase });
		const titulo = Object.assign(document.createElement('b'), { textContent: '⏳ Viajes en el tiempo' });
		caja.replaceChildren(titulo);
		if (!v.abierto) caja.append(p('Esto solo lo veis los admins. Viajad las veces que queráis: no se gasta nada.', 'pz-solo-admins'));
		if (v.actual) return caja.append(p(`Ahora mismo estás en ${DESTINOS[v.actual.evento].nombre}. Lo que llevas, en el marcador de abajo.`));
		const nota = typeof g.nota === 'number' ? g.nota : 0;
		if (!v.quedan) {
			const falta = nota < 4 ? 'Con un PSA 4 ganas el primero' : nota < 7 ? 'Con un PSA 7 ganas otro' : '';
			return caja.append(p(falta ? `${falta}: vuelve un día entero a un evento que te perdiste.` : 'Ya has gastado los dos. El tiempo no da para más.'));
		}
		const destinos = v.eventos.filter((e) => !e.completo);
		if (!destinos.length) return caja.append(p('Tienes un viaje, pero no te has perdido nada. Qué nivel.'));
		caja.append(p(v.quedan === 1 ? 'Tienes un viaje. ¿A qué día vuelves?' : `Tienes ${v.quedan} viajes. ¿A qué día vuelves?`));
		for (const e of destinos) {
			const b = document.createElement('button');
			b.type = 'button';
			b.className = 'gd-destino';
			b.dataset.gdDestino = e.id;
			const d = DESTINOS[e.id];
			b.append(Object.assign(document.createElement('span'), { textContent: d.icono }), Object.assign(document.createElement('b'), { textContent: d.nombre }), Object.assign(document.createElement('small'), { textContent: e.estuvo ? 'Entraste, pero te dejaste algo' : 'Te lo perdiste' }));
			b.addEventListener('click', () => confirmar(e.id));
			caja.append(b);
		}
	}
	function confirmar(id: EventoViaje) {
		const d = DESTINOS[id];
		const boton = (texto: string, clase: string) => Object.assign(document.createElement('button'), { type: 'button', textContent: texto, className: `vj-boton ${clase}` });
		const si = boton('Viajar', 'principal');
		const no = boton('Ahora no', '');
		const fallo = Object.assign(document.createElement('p'), { role: 'status' });
		const h = hoja(`${d.icono} Volver a ${d.nombre}`, d.reto, 'Tienes 24 horas desde que salgas. Lo que se ganaba ese día te lo tienes que ganar, y el viaje se gasta aunque no lo termines.', fallo, si, no);
		no.addEventListener('click', () => h.close());
		si.addEventListener('click', async () => {
			si.disabled = true;
			try {
				await viajar(id);
				await miGradeo().catch(() => {});
				location.assign('/');
			} catch (e) {
				si.disabled = false;
				fallo.textContent = e instanceof Error && e.message === 'ya-viajando' ? 'Ya estás de viaje. Recarga la página.' : 'La máquina del tiempo no arranca. Prueba otra vez en un rato.';
			}
		});
	}

	// Mientras mira la carta no se puede cerrar (la nota ya se está guardando)
	let mirandola = false;
	dialogo.addEventListener('cancel', (ev) => mirandola && ev.preventDefault());
	cerrar.addEventListener('click', () => dialogo.close());
	/** Enrique mira la carta y le planta el sello. `pedida`: la nota, cuando llegue */
	async function ensenar(saludo: string, pedida: Promise<Nota | null>) {
		pedida.catch(() => {}); // Si falla pronto, se cuenta después de las frases
		mirandola = true;
		dialogo.classList.remove('sellado', 'acabado');
		dice.textContent = saludo;
		dialogo.showModal();
		try {
			await espera(1500);
			dice.textContent = MIRANDO[Math.floor(Math.random() * MIRANDO.length)];
			const [nota] = await Promise.all([pedida, espera(1900)]);
			if (nota === null) throw new Error('sin-nota');
			dice.textContent = aspecto(nota).veredicto;
			sello.textContent = `PSA ${cifra(nota)}`;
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
			mirandola = false;
			dialogo.classList.add('acabado');
			cerrar.focus();
		}
	}
	mandar.addEventListener('click', async () => {
		mandar.disabled = true;
		aviso.textContent = '';
		probando = undefined;
		await ensenar(
			g.nota === null ? 'A ver qué me traes…' : '¿Otra vez tú? Trae, anda.',
			mandarAGradear().then((nuevo) => (g = nuevo).nota),
		);
		mandar.disabled = false;
	});
	quitar.addEventListener('click', async () => {
		quitar.disabled = true;
		aviso.textContent = '';
		probando = undefined;
		try {
			await ponerFunda(!g.puesta);
			g = { ...g, puesta: !g.puesta };
		} catch {
			aviso.textContent = 'No se ha podido guardar. Prueba otra vez.';
		} finally {
			pintar();
			quitar.disabled = false;
		}
	});
	for (const b of probar)
		b.addEventListener('click', () => {
			const n: Nota = b.dataset.gdProbar === 'juez' ? 'juez' : Number(b.dataset.gdProbar);
			probando = probando === n ? undefined : n;
			pintar();
			// En el móvil, que se vea la carta al cambiar
			raiz.querySelector('.pz-tapete')!.scrollIntoView({ behavior: 'smooth' });
		});
	ver?.addEventListener('click', () => probando !== undefined && void ensenar('A ver qué me traes…', Promise.resolve(probando)));

	async function refrescar() {
		try {
			g = (await miGradeo()) ?? g;
			pintar();
		} catch {
			// Sin conexión: se queda como estaba
		}
	}
	pintar();
	// Llega con #gradear: al cargar la página el panel aún no estaba y el navegador no pudo bajar hasta él
	if (location.hash === '#gradear') panel.scrollIntoView();
	return refrescar;
}
