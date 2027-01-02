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

/** Un lienzo de `ancho` × `alto` unidades, ajustado al ancho de `area` y nítido en la pantalla del móvil */
export function crearLienzo(area: HTMLElement, ancho: number, alto: number, etiqueta: string) {
	// También cabe a lo alto, dejando sitio para el marcador y el botón de cerrar
	const escala = Math.min((area.clientWidth || 340) / ancho, (window.innerHeight - 150) / alto, 1);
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
