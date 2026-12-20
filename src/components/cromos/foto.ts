// Recorte y compresión de la foto del cromo, en el navegador, antes de subirla al bucket `cromos` (máx. 1 MB).

/** Trozo de la imagen original que sale en la carta, en píxeles de la imagen */
export interface Recorte {
	x: number;
	y: number;
	ancho: number;
	alto: number;
}

/** Ancho máximo de la foto guardada: la carta normal la enseña en una ventana; la de arte completo, a toda la carta */
export const anchoFoto = (especial?: boolean) => (especial ? 1000 : 800);

/** Abre la foto que elige el invitado, ya girada según el EXIF. Error 'foto-tipo' si no es una imagen legible. */
export async function abrirImagen(archivo: File): Promise<ImageBitmap> {
	if (!archivo.type.startsWith('image/')) throw new Error('foto-tipo');
	try {
		return await createImageBitmap(archivo, { imageOrientation: 'from-image' });
	} catch {
		throw new Error('foto-tipo');
	}
}

/**
 * Recorta `imagen` y la deja en `anchoMax` px de ancho como mucho (sin ampliarla). WebP si el navegador sabe
 * hacerlo; si no (Safari), JPEG. Nunca sale de 1 MB.
 */
export async function recortarFoto(imagen: ImageBitmap, r: Recorte, anchoMax: number): Promise<Blob> {
	const lienzo = document.createElement('canvas');
	lienzo.width = Math.max(1, Math.round(Math.min(anchoMax, r.ancho)));
	lienzo.height = Math.max(1, Math.round((lienzo.width * r.alto) / r.ancho));
	const ctx = lienzo.getContext('2d')!;
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage(imagen, r.x, r.y, r.ancho, r.alto, 0, 0, lienzo.width, lienzo.height);
	const aBlob = (tipo: string, calidad: number) => new Promise<Blob | null>((ok) => lienzo.toBlob(ok, tipo, calidad));
	let blob = await aBlob('image/webp', 0.82);
	if (!blob || blob.type !== 'image/webp') blob = await aBlob('image/jpeg', 0.85);
	if (!blob) throw new Error('foto-tipo');
	for (const calidad of [0.65, 0.5]) {
		if (blob.size <= 1024 * 1024) break;
		blob = (await aBlob(blob.type, calidad)) ?? blob;
	}
	return blob;
}
