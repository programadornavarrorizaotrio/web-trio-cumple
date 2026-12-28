// Encuadre de la foto del cromo (Encuadre.astro). Se ve la carta tal cual va a quedar: en la normal, la foto
// en su ventana; en la de arte completo (cumpleañeros), a toda la carta con los velos y el texto encima.
// La forma del recorte se mide en la propia carta, así lo que se ve es exactamente lo que se guarda.
import { pintarDoble, type Personal } from './cartaDoble';
import { abrirImagen, anchoFoto, recortarFoto } from './foto';
import { pintarCromo } from './pintar';
import type { Cromo } from './tipos';

/** La carta dúo, para encuadrar la foto de los dos (hace falta <Encuadre duo />) */
export interface EncuadreDuo {
	uno: Cromo;
	otro: Cromo;
	total: number;
	/** Cómo va el resto de la carta (nombre, textos…) */
	personal: Personal;
}

const ZOOM_MAX = 4;
const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/**
 * Abre el encuadre con la foto de `archivo` sobre la carta de `que` (un cromo o una carta dúo). Devuelve la foto
 * recortada y comprimida, lista para subir, o null si cancela. Error 'foto-tipo' si la imagen no se puede leer.
 */
export async function encuadrar(archivo: File, que: Cromo | EncuadreDuo): Promise<Blob | null> {
	const dialogo = document.querySelector<HTMLDialogElement>('[data-encuadre]');
	if (!dialogo) throw new Error('sin-encuadre');
	const $ = <T extends HTMLElement = HTMLElement>(sel: string) => dialogo.querySelector<T>(sel)!;
	const mesa = $('[data-encuadre-mesa]');
	const duo = 'uno' in que ? que : null;
	const cajaDoble = dialogo.querySelector<HTMLElement>('[data-encuadre-doble]');
	if (duo && !cajaDoble) throw new Error('sin-encuadre');
	$('[data-encuadre-cromo]').hidden = Boolean(duo);
	if (cajaDoble) cajaDoble.hidden = !duo;
	$('[data-encuadre-titulo]').textContent = duo ? 'Encuadra la foto de los dos' : 'Encuadra tu foto';
	const zoom = $<HTMLInputElement>('[data-encuadre-zoom]');
	const usar = $<HTMLButtonElement>('[data-encuadre-usar]');
	const cancelar = $<HTMLButtonElement>('[data-encuadre-cancelar]');
	const error = $('[data-encuadre-error]');

	const imagen = await abrirImagen(archivo);
	const ancho = imagen.width;
	const alto = imagen.height;
	const url = URL.createObjectURL(archivo);

	// La carta con la foto puesta, para saber dónde va. La original se queda invisible ocupando su sitio
	// (la Challenger va a foto completa: se encuadra con la normal, que es como se ve en las demás versiones)
	let original: HTMLImageElement;
	let anchoFinal: number;
	if (duo) {
		const doble = cajaDoble!.querySelector<HTMLElement>('[data-doble]')!;
		pintarDoble(doble, duo.uno, duo.otro, duo.total, { ...duo.personal, foto: url });
		original = doble.querySelector<HTMLImageElement>('[data-d-foto]')!;
		anchoFinal = 900;
	} else {
		const cromo = que as Cromo;
		const carta = $('[data-encuadre-cromo] [data-cromo]');
		pintarCromo(carta, { ...cromo, foto: url, acabado: cromo.acabado === 'challenger' ? null : cromo.acabado }, undefined, { animar: false });
		original = carta.querySelector<HTMLImageElement>('[data-c-foto]')!;
		anchoFinal = anchoFoto(cromo.especial);
	}
	original.style.visibility = 'hidden';
	const ventana = document.createElement('div');
	ventana.className = 'encuadre-ventana';
	const foto = document.createElement('img');
	foto.alt = '';
	foto.draggable = false;
	foto.src = url;
	foto.style.width = `${ancho}px`;
	foto.style.height = `${alto}px`;
	ventana.append(foto);
	original.after(ventana);

	// Estado: centro del recorte en píxeles de la imagen y zoom (1 = la foto justo cubre el hueco)
	let z = 1;
	let cx = ancho / 2;
	let cy = alto / 2;
	let hueco = { w: 1, h: 1 };
	const escala = () => Math.max(hueco.w / ancho, hueco.h / alto) * z;

	function pintar() {
		const s = escala();
		const mx = hueco.w / (2 * s);
		const my = hueco.h / (2 * s);
		cx = limitar(cx, mx, ancho - mx);
		cy = limitar(cy, my, alto - my);
		foto.style.transform = `translate(${hueco.w / 2 - cx * s}px, ${hueco.h / 2 - cy * s}px) scale(${s})`;
		zoom.value = String(z);
	}
	function medir() {
		Object.assign(ventana.style, {
			left: `${original.offsetLeft}px`,
			top: `${original.offsetTop}px`,
			width: `${original.offsetWidth}px`,
			height: `${original.offsetHeight}px`,
		});
		hueco = { w: original.offsetWidth || 1, h: original.offsetHeight || 1 };
		pintar();
	}
	function acercar(nuevo: number) {
		z = limitar(nuevo, 1, ZOOM_MAX);
		pintar();
	}
	function mover(dx: number, dy: number) {
		const s = escala();
		cx -= dx / s;
		cy -= dy / s;
		pintar();
	}

	// Arrastrar con un dedo; pellizcar con dos
	const dedos = new Map<number, { x: number; y: number }>();
	let pellizco: { d: number; z: number } | null = null;
	const distancia = () => {
		const [a, b] = [...dedos.values()];
		return Math.hypot(a.x - b.x, a.y - b.y);
	};
	function bajar(ev: PointerEvent) {
		mesa.setPointerCapture(ev.pointerId);
		dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
		if (dedos.size === 2) pellizco = { d: distancia(), z };
	}
	function arrastrar(ev: PointerEvent) {
		const antes = dedos.get(ev.pointerId);
		if (!antes) return;
		dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
		if (dedos.size === 1) mover(ev.clientX - antes.x, ev.clientY - antes.y);
		else if (pellizco && dedos.size === 2) acercar((pellizco.z * distancia()) / pellizco.d);
	}
	function subir(ev: PointerEvent) {
		dedos.delete(ev.pointerId);
		if (dedos.size < 2) pellizco = null;
	}
	function rueda(ev: WheelEvent) {
		ev.preventDefault();
		acercar(z * Math.exp(-ev.deltaY * 0.002));
	}
	function teclas(ev: KeyboardEvent) {
		const paso = 12;
		const accion: Record<string, () => void> = {
			ArrowLeft: () => mover(paso, 0),
			ArrowRight: () => mover(-paso, 0),
			ArrowUp: () => mover(0, paso),
			ArrowDown: () => mover(0, -paso),
			'+': () => acercar(z * 1.1),
			'=': () => acercar(z * 1.1),
			'-': () => acercar(z / 1.1),
		};
		if (!accion[ev.key]) return;
		ev.preventDefault();
		accion[ev.key]();
	}
	const alZoom = () => acercar(Number(zoom.value));
	const observador = new ResizeObserver(medir);

	mesa.addEventListener('pointerdown', bajar);
	mesa.addEventListener('pointermove', arrastrar);
	mesa.addEventListener('pointerup', subir);
	mesa.addEventListener('pointercancel', subir);
	mesa.addEventListener('wheel', rueda, { passive: false });
	mesa.addEventListener('keydown', teclas);
	zoom.addEventListener('input', alZoom);

	error.hidden = true;
	usar.disabled = false;
	zoom.value = '1';
	dialogo.showModal();
	await new Promise(requestAnimationFrame);
	medir();
	// Como el recorte automático de antes: algo por encima del centro, que es donde suelen estar las caras
	const s0 = escala();
	cy = hueco.h / (2 * s0) + (alto - hueco.h / s0) * 0.3;
	pintar();
	observador.observe(original);
	mesa.focus();

	try {
		return await new Promise<Blob | null>((resolver) => {
			dialogo.oncancel = cancelar.onclick = () => resolver(null);
			usar.onclick = async () => {
				usar.disabled = true;
				try {
					const s = escala();
					const w = hueco.w / s;
					const h = hueco.h / s;
					resolver(await recortarFoto(imagen, { x: cx - w / 2, y: cy - h / 2, ancho: w, alto: h }, anchoFinal));
				} catch {
					error.textContent = 'No se ha podido preparar la foto. Prueba con otra.';
					error.hidden = false;
					usar.disabled = false;
				}
			};
		});
	} finally {
		observador.disconnect();
		mesa.removeEventListener('pointerdown', bajar);
		mesa.removeEventListener('pointermove', arrastrar);
		mesa.removeEventListener('pointerup', subir);
		mesa.removeEventListener('pointercancel', subir);
		mesa.removeEventListener('wheel', rueda);
		mesa.removeEventListener('keydown', teclas);
		zoom.removeEventListener('input', alZoom);
		usar.onclick = cancelar.onclick = dialogo.oncancel = null;
		if (dialogo.open) dialogo.close();
		ventana.remove();
		original.style.visibility = '';
		original.removeAttribute('src');
		imagen.close();
		URL.revokeObjectURL(url);
	}
}
