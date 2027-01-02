// Lo que comparten los minijuegos que se dibujan en un canvas.

/** La imagen ya cargada, o null si falla: cada juego tiene su dibujo de repuesto */
export function cargarImagen(src: string): Promise<HTMLImageElement | null> {
	return new Promise((resolve) => {
		const img = new Image();
		img.onload = () => resolve(img);
		img.onerror = () => resolve(null);
		img.src = src;
	});
}

const pantallaDe = (area: HTMLElement): HTMLElement => area.closest('dialog') ?? area;

/** Lo que puede ocupar un tablero: de borde a borde del móvil, dejando arriba sitio para el marcador y el botón de cerrar */
export const hueco = (area: HTMLElement) => ({ ancho: Math.min(pantallaDe(area).clientWidth || 340, 460) - 6, alto: window.innerHeight - 140 });

/** Un lienzo de `ancho` × `alto` unidades, lo más grande que quepa y nítido en la pantalla del móvil */
export function crearLienzo(area: HTMLElement, ancho: number, alto: number, etiqueta: string) {
	const cabe = hueco(area);
	const escala = Math.min(cabe.ancho / ancho, cabe.alto / alto);
	const dpr = window.devicePixelRatio || 1;
	const lienzo = document.createElement('canvas');
	lienzo.className = 'conga-lienzo';
	lienzo.width = Math.round(ancho * escala * dpr);
	lienzo.height = Math.round(alto * escala * dpr);
	lienzo.style.width = `${ancho * escala}px`;
	lienzo.style.height = `${alto * escala}px`;
	lienzo.setAttribute('role', 'img');
	lienzo.setAttribute('aria-label', etiqueta);
	const ctx = lienzo.getContext('2d')!;
	ctx.scale(escala * dpr, escala * dpr);
	return { lienzo, ctx };
}

/**
 * Los gestos de un juego valen en toda la pantalla, no solo encima del tablero (menos en el botón de cerrar). Mientras
 * tanto la página no se desplaza ni sale el menú de mantener pulsado. Devuelve cómo quitarlos: al acabar la partida.
 */
export function escucharDedo(area: HTMLElement, al: { bajar(ev: PointerEvent): void; mover?(ev: PointerEvent): void; levantar?(): void; cancelar?(): void }): () => void {
	const zona = pantallaDe(area);
	const control = new AbortController();
	const opciones = { signal: control.signal };
	/** Solo cuenta un dedo: el primero */
	let dedo: number | null = null;
	zona.classList.add('jugando');
	zona.addEventListener(
		'pointerdown',
		(ev) => {
			if (dedo !== null || (ev.target as Element).closest('button')) return;
			ev.preventDefault();
			dedo = ev.pointerId;
			zona.setPointerCapture(ev.pointerId);
			al.bajar(ev);
		},
		opciones,
	);
	zona.addEventListener('pointermove', (ev) => ev.pointerId === dedo && al.mover?.(ev), opciones);
	for (const tipo of ['pointerup', 'pointercancel'] as const) {
		zona.addEventListener(
			tipo,
			(ev) => {
				if (ev.pointerId !== dedo) return;
				dedo = null;
				if (tipo === 'pointerup') al.levantar?.();
				else al.cancelar?.();
			},
			opciones,
		);
	}
	zona.addEventListener('contextmenu', (ev) => ev.preventDefault(), opciones);
	// Que el navegador no lo tome por un desplazamiento: si no, se come el toque siguiente (p. ej. en el botón de cerrar)
	zona.addEventListener('touchstart', (ev) => !(ev.target as Element).closest('button') && ev.preventDefault(), { ...opciones, passive: false });
	return () => {
		control.abort();
		zona.classList.remove('jugando');
	};
}

/** La cabeza de la rana mascota en un círculo, centrada en el origen */
export function cabezaRana(ctx: CanvasRenderingContext2D, rana: HTMLImageElement | null, r: number) {
	ctx.beginPath();
	ctx.arc(0, 0, r, 0, Math.PI * 2);
	ctx.fillStyle = '#c6f26b';
	ctx.fill();
	if (rana) {
		ctx.save();
		ctx.clip();
		ctx.drawImage(rana, rana.width * 0.24, 0, rana.width * 0.52, rana.width * 0.52, -r, -r, r * 2, r * 2);
		ctx.restore();
	}
	ctx.lineWidth = 2;
	ctx.strokeStyle = '#46290f';
	ctx.stroke();
}

/** Una franja con un mensaje en el centro del lienzo */
export function cartel(ctx: CanvasRenderingContext2D, mensaje: string, ancho: number, y: number) {
	ctx.fillStyle = 'rgb(70 41 15 / 0.85)';
	ctx.fillRect(0, y - 32, ancho, 64);
	ctx.fillStyle = '#f0c14b';
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	ctx.font = '900 24px Georgia, serif';
	ctx.fillText(mensaje, ancho / 2, y + 1, ancho - 24);
}

export function emoji(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, tamano: number) {
	ctx.font = `${tamano}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	ctx.fillStyle = '#000';
	ctx.fillText(texto, x, y);
}

/** Un texto con borde, para que se lea encima de cualquier cosa */
export function letrero(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, tamano: number, color: string) {
	ctx.font = `900 ${tamano}px Georgia, serif`;
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	ctx.lineJoin = 'round';
	ctx.lineWidth = tamano / 4;
	ctx.strokeStyle = '#46290f';
	ctx.strokeText(texto, x, y);
	ctx.fillStyle = color;
	ctx.fillText(texto, x, y);
}

export const corazones = (quedan: number, total: number) => '❤️'.repeat(quedan) + '🖤'.repeat(total - quedan);

/**
 * Llama a `cada` en cada cuadro con los segundos que han pasado. Si la página se queda parada un momento, la partida
 * también: nunca se recupera de golpe. Devuelve cómo pararlo.
 */
export function enBucle(cada: (dt: number) => void): () => void {
	let anterior = performance.now();
	let parado = false;
	let cuadro = 0;
	const paso = (ahora: number) => {
		const dt = Math.min(0.05, Math.max(0, (ahora - anterior) / 1000));
		anterior = ahora;
		cada(dt);
		if (!parado) cuadro = requestAnimationFrame(paso);
	};
	cuadro = requestAnimationFrame(paso);
	return () => {
		parado = true;
		cancelAnimationFrame(cuadro);
	};
}
