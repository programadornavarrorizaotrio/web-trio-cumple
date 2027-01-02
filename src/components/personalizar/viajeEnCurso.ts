// De viaje en el tiempo (cromos/viaje.ts): el marcador con lo que lleva y lo que queda de día, la hoja con el detalle y la
// vuelta, y los dos finales: lo ha conseguido todo o se le ha acabado el tiempo. Lo carga gradeo.ts solo de viaje.
import { ponerEstilos } from '../cromos/funda';
import { miGradeo } from '../cromos/gradeo';
import { EVENTO_VIAJE, leerViaje, olvidar, viajando, volver, type EventoViaje, type ParteViaje, type Viaje } from '../cromos/viaje';
import { invitadoActual } from '../registro/sesion';
import estilos from './viaje.css?inline';

ponerEstilos(estilos);

export const DESTINOS: Record<EventoViaje, { nombre: string; icono: string; fecha: string; reto: string }> = {
	navidad: { nombre: 'Navidad', icono: '🎅', fecha: '25 de diciembre de 2026', reto: 'Encuentra los 10 regalos que se le han caído a Enrique por la web.' },
	inocentes: { nombre: 'Los Inocentes', icono: '🐟', fecha: '28 de diciembre de 2026', reto: 'Cae en las 8 inocentadas escondidas por la web.' },
	'ano-nuevo': { nombre: 'Año Nuevo', icono: '🥂', fecha: '1 de enero de 2027', reto: 'Encuentra las 12 moscas y brinda 67 veces con Enrique en Inicio.' },
};
const PARTES: Record<ParteViaje, { nombre: string; total: number }> = {
	regalos: { nombre: '🎁 Regalos', total: 10 },
	inocentes: { nombre: '🐟 Inocentadas', total: 8 },
	moscas: { nombre: '🪰 Moscas', total: 12 },
	brindis: { nombre: '🥂 67 brindis', total: 1 },
};

const partes = (v: Viaje) => (Object.entries(v.hechas) as [ParteViaje, string[]][]).map(([id, h]) => ({ ...PARTES[id], lleva: h.length }));
function queda(v: Viaje) {
	const min = Math.max(1, Math.ceil((Date.parse(v.hasta) - Date.now()) / 60_000));
	return min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase = '', texto = '') {
	const e = document.createElement(tag);
	if (clase) e.className = clase;
	if (texto) e.textContent = texto;
	return e;
}
function boton(texto: string, clase: string, alTocar: () => void) {
	const b = el('button', `vj-boton ${clase}`, texto);
	b.type = 'button';
	b.addEventListener('click', alTocar);
	return b;
}
/** Un diálogo que se quita al cerrarlo */
export function hoja(titulo: string, ...dentro: (HTMLElement | string)[]) {
	const d = el('dialog', 'vj-hoja');
	d.setAttribute('aria-label', titulo);
	d.append(el('h2', '', titulo), ...dentro.map((x) => (typeof x === 'string' ? el('p', '', x) : x)));
	d.addEventListener('close', () => d.remove());
	document.body.append(d);
	d.showModal();
	return d;
}

const aInicio = () => location.assign('/');

let aviso: HTMLElement | undefined;
let quitar = 0;
function avisar(texto: string) {
	aviso ??= el('p', 'vj-aviso');
	aviso.setAttribute('role', 'status');
	document.body.append(aviso);
	aviso.textContent = texto;
	clearTimeout(quitar);
	quitar = window.setTimeout(() => aviso!.remove(), 4000);
}

async function regresar(b: HTMLButtonElement) {
	b.disabled = true;
	try {
		await volver();
		aInicio();
	} catch {
		b.disabled = false;
		avisar('No se ha podido volver. Prueba otra vez.');
	}
}
const botonVolver = (texto: string, clase = '') => {
	const b = boton(texto, clase, () => void regresar(b));
	return b;
};

/** La entrada de recuerdo, con el sello. Quien ya entró ese día tiene la suya, sin sello. */
function entrada(v: Viaje, estuvo: boolean) {
	const d = DESTINOS[v.evento];
	const e = el('div', 'vj-entrada');
	e.append(el('span', 'vj-entrada-icono', d.icono), el('b', '', d.nombre), el('span', '', d.fecha), el('span', '', invitadoActual()?.nombre ?? ''));
	if (!estuvo) e.append(el('strong', 'vj-sello', 'Viajero en el tiempo'));
	return e;
}

function detalle() {
	const v = viajando();
	if (!v) return;
	const d = DESTINOS[v.evento];
	const lista = el('ul', 'vj-partes');
	for (const p of partes(v)) {
		const li = el('li');
		li.append(el('span', '', p.nombre), el('b', '', p.lleva >= p.total ? '✓' : p.total === 1 ? 'Por hacer' : `${p.lleva} de ${p.total}`));
		lista.append(li);
	}
	const h = hoja(
		`${d.icono} Estás en ${d.nombre}`,
		v.completado ? 'Ya lo tienes todo. Vuelve cuando quieras.' : `${d.reto} Te queda${queda(v).startsWith('1 min') ? '' : 'n'} ${queda(v)}.`,
		lista,
		boton(v.completado ? 'Quedarme un rato más' : 'Seguir buscando', 'principal', () => h.close()),
	);
	if (v.completado) h.append(botonVolver('Volver al presente'));
	else {
		const antes = boton('Volver sin terminar', '', () => {
			antes.replaceWith(el('p', '', 'Te quedas lo que hayas ganado, pero este viaje ya no se recupera.'), botonVolver('Sí, volver al presente'));
		});
		h.append(antes);
	}
}

const libre = async () => {
	while (document.querySelector('dialog[open]')) await new Promise((r) => setTimeout(r, 500));
};

async function conseguido(v: Viaje) {
	// Primero, su premio (la carta o la pegatina sale un momento después de la última pieza)
	await new Promise((r) => setTimeout(r, 2500));
	await libre();
	const estuvo = (await miGradeo().catch(() => null))?.viajes?.eventos.find((e) => e.id === v.evento)?.estuvo ?? false;
	const h = hoja(
		'¡Lo tienes todo!',
		estuvo ? 'Lo que dejaste a medias ese día, terminado.' : 'No estuviste ese día, pero has vuelto a por él.',
		entrada(v, estuvo),
		botonVolver('Volver al presente', 'principal'),
		boton('Quedarme un rato más', '', () => h.close()),
	);
	navigator.vibrate?.([60, 40, 60, 40, 200]);
}

async function seAcabo(v: Viaje) {
	await libre();
	olvidar();
	const h = hoja(
		'De vuelta al presente',
		v.completado ? `Se ha acabado el día en ${DESTINOS[v.evento].nombre}, y te lo has traído todo.` : `Se ha acabado el día en ${DESTINOS[v.evento].nombre}. Lo que hayas ganado es tuyo, pero no te dio tiempo a todo.`,
		boton('Vale', 'principal', () => h.close()),
	);
	h.addEventListener('close', aInicio);
}

let montado = false;
export function montar() {
	const v = leerViaje();
	if (!v || montado) return;
	montado = true;
	if (!viajando()) return void seAcabo(v);

	const marcador = el('button', 'vj-marcador');
	marcador.type = 'button';
	marcador.addEventListener('click', detalle);
	let completado = v.completado;
	let reloj = 0;
	function pintar() {
		const ahora = leerViaje();
		// Ha vuelto, o se ha acabado con la página abierta
		if (!ahora || !viajando()) {
			clearInterval(reloj);
			marcador.remove();
			if (ahora) void seAcabo(ahora);
			return;
		}
		const ps = partes(ahora);
		const cuenta = ahora.completado ? '¡Completo!' : ps.map((p) => `${p.nombre.split(' ')[0]} ${p.lleva >= p.total ? '✓' : p.total === 1 ? 'por hacer' : `${p.lleva}/${p.total}`}`).join(' · ');
		marcador.replaceChildren(el('b', '', `⏳ ${DESTINOS[ahora.evento].nombre}`), el('span', '', `${cuenta} · ${queda(ahora)}`));
		if (ahora.completado && !completado) {
			completado = true;
			void conseguido(ahora);
		}
	}
	document.body.append(marcador);
	document.addEventListener(EVENTO_VIAJE, pintar);
	reloj = window.setInterval(pintar, 20_000);
	pintar();
	// Por si se ha seguido en otro móvil
	void miGradeo().catch(() => {});
	if (v.evento === 'navidad') void import('../cromos/regalosPerdidos').then((m) => m.ponerRegalos(avisar));
}
