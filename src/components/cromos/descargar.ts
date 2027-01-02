// Pasar la carta grande a PNG para descargarla. La dibuja html-to-image (toSvg): convierte la carta en un SVG y
// el SVG se pinta en un canvas.
//
// En el iPhone (Safari, y cualquier navegador allí, porque todos usan su motor) la foto que va dentro del SVG
// puede no salir: queda el hueco con el color de fondo. Redibujar no basta (#90, #93). Así que en Safari y en el
// iPhone, y en cualquier navegador que no pinte una foto de prueba dentro de un SVG, la foto se pinta aparte:
//   1. la carta entera (con el hueco vacío),
//   2. la foto encima, en su sitio, recortada como en la carta (object-fit: cover),
//   3. otra vez la carta sin fondos, recortada al hueco de la foto: lo que va encima (textos, velos de las
//      cartas especiales, gotas y vómito de los acabados).
// Donde la foto sí sale (ordenador, Android) se queda en el paso 1: la imagen es la de siempre.

type ToSvg = (nodo: HTMLElement, opciones?: Record<string, unknown>) => Promise<string>;

const ESCALA = 3;
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Dibuja `nodo` en un canvas nuevo. Varias veces con pausas: Safari decodifica tarde lo que va dentro del SVG. */
async function capa(toSvg: ToSvg, nodo: HTMLElement, ancho: number, alto: number, escala = ESCALA) {
	const imagen = new Image();
	imagen.src = await toSvg(nodo, { includeQueryParams: true, width: ancho, height: alto });
	await imagen.decode();
	const lienzo = document.createElement('canvas');
	lienzo.width = Math.round(ancho * escala);
	lienzo.height = Math.round(alto * escala);
	const ctx = lienzo.getContext('2d')!;
	for (let vez = 0; vez < 4; vez++) {
		if (vez) await espera(100);
		ctx.clearRect(0, 0, lienzo.width, lienzo.height);
		ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
	}
	return lienzo;
}

/** ¿Pinta este navegador una foto que va dentro del SVG? Se prueba con la misma foto sobre un fondo magenta. */
async function fotoSaleEnSvg(toSvg: ToSvg, src: string, donde: HTMLElement) {
	const prueba = document.createElement('div');
	prueba.style.cssText = 'width:40px;height:40px;background:#ff00ff';
	const img = document.createElement('img');
	img.style.cssText = 'display:block;width:40px;height:40px;object-fit:cover';
	img.src = src;
	prueba.append(img);
	donde.append(prueba);
	try {
		await img.decode().catch(() => {});
		const lienzo = await capa(toSvg, prueba, 40, 40, 1);
		const ctx = lienzo.getContext('2d')!;
		// Si en los cuatro puntos sale el magenta del fondo, la foto no se ha pintado
		return [10, 30].some((x) =>
			[10, 30].some((y) => {
				const [r, g, b] = ctx.getImageData(x, y, 1, 1).data;
				return !(r > 230 && g < 40 && b > 230);
			}),
		);
	} finally {
		prueba.remove();
	}
}

/**
 * Safari o cualquier navegador del iPhone/iPad (Chrome allí es CriOS y usa el motor de Safari). En ellos la foto
 * va siempre aparte: la prueba de fotoSaleEnSvg con una foto pequeña podría salir bien y la carta grande no.
 */
function motorSafari() {
	const ua = navigator.userAgent;
	const ipad = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
	return /iP(hone|ad|od)/.test(ua) || ipad || (/AppleWebKit/.test(ua) && !/Chrome|Chromium|Android|Edg/.test(ua));
}

/** La foto a una imagen del mismo origen (blob), que se puede pintar en el canvas sin bloquearlo. */
async function cargarFoto(src: string) {
	const datos = await (await fetch(src, { cache: 'no-store' })).blob();
	const url = URL.createObjectURL(datos);
	const imagen = new Image();
	imagen.src = url;
	try {
		await imagen.decode();
	} finally {
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}
	return imagen;
}

/**
 * La carta `copia` (un clon ya metido en la página, fuera de la vista) como PNG. Se toca la copia: hay que
 * hacerla de nuevo para cada descarga.
 */
export async function cartaAPng(toSvg: ToSvg, copia: HTMLElement): Promise<Blob> {
	const ancho = copia.offsetWidth;
	const alto = copia.offsetHeight;
	const png = await capa(toSvg, copia, ancho, alto);

	// Una foto en la carta normal y dos en la de los dúos (CartaDoble.astro)
	const fotos = [...copia.querySelectorAll<HTMLImageElement>('[data-c-foto]')].filter((f) => !f.hidden && f.getAttribute('src'));
	if (fotos.length && (motorSafari() || !(await fotoSaleEnSvg(toSvg, fotos[0].src, copia.parentElement!)))) {
		const ctx = png.getContext('2d')!;
		const cara = copia.querySelector<HTMLElement>('.cara')!;
		const origen = copia.getBoundingClientRect();
		const caja = (el: Element) => {
			const r = el.getBoundingClientRect();
			return { x: (r.left - origen.left) * ESCALA, y: (r.top - origen.top) * ESCALA, w: r.width * ESCALA, h: r.height * ESCALA };
		};

		const marco = caja(cara);
		const radio = parseFloat(getComputedStyle(cara).borderTopLeftRadius) * ESCALA || 0;
		// Todo lo de los pasos 2 y 3 queda dentro del hueco de la foto y de la cara redondeada
		const recortar = (hueco: ReturnType<typeof caja>) => {
			ctx.beginPath();
			if (ctx.roundRect) ctx.roundRect(marco.x, marco.y, marco.w, marco.h, radio);
			else ctx.rect(marco.x, marco.y, marco.w, marco.h);
			ctx.clip();
			ctx.beginPath();
			ctx.rect(hueco.x, hueco.y, hueco.w, hueco.h);
			ctx.clip();
		};
		// 2. Cada foto, recortada como object-fit: cover y dentro de la cara (las especiales la llenan entera)
		const huecos = fotos.map(caja);
		for (const [i, foto] of fotos.entries()) {
			const hueco = huecos[i];
			const imagen = await cargarFoto(foto.src);
			const escala = Math.max(hueco.w / imagen.naturalWidth, hueco.h / imagen.naturalHeight);
			const sw = hueco.w / escala;
			const sh = hueco.h / escala;
			ctx.save();
			recortar(hueco);
			// Los filtros de los acabados (dorado, ahumado…), si el canvas sabe aplicarlos
			const filtros = [getComputedStyle(cara).filter, getComputedStyle(foto).filter].filter((f) => f && f !== 'none');
			if (filtros.length && 'filter' in ctx) ctx.filter = filtros.join(' ');
			ctx.drawImage(imagen, (imagen.naturalWidth - sw) / 2, (imagen.naturalHeight - sh) / 2, sw, sh, hueco.x, hueco.y, hueco.w, hueco.h);
			ctx.restore();
		}

		// 3. Lo que va encima de la foto (textos, velos de las especiales, gotas o vómito de los acabados): la misma
		// carta sin fondos ni foto, pintada solo dentro del hueco. El brillo que se mezcla con lo de debajo
		// (mix-blend-mode, como el holográfico) se quita: sobre un fondo transparente saldría mal.
		// Con la funda gradeada (funda.ts) son varias capas: la caja de plástico, su hueco y la carta
		for (const el of [copia, ...copia.querySelectorAll<HTMLElement>('.gr-caja, .gr-hueco, .cromo')]) {
			el.style.background = 'transparent';
			el.style.boxShadow = 'none';
		}
		cara.style.background = 'transparent';
		for (const foto of fotos) {
			const ilustracion = foto.parentElement!;
			ilustracion.style.background = 'none';
			ilustracion.style.boxShadow = 'none';
			foto.style.visibility = 'hidden';
		}
		for (const el of copia.querySelectorAll<HTMLElement>('[data-c-inicial]')) el.style.visibility = 'hidden';
		for (const el of copia.querySelectorAll<HTMLElement>('.brillo')) {
			if (getComputedStyle(el).mixBlendMode !== 'normal') el.style.visibility = 'hidden';
		}
		const encima = await capa(toSvg, copia, ancho, alto);
		for (const hueco of huecos) {
			ctx.save();
			recortar(hueco);
			ctx.drawImage(encima, 0, 0);
			ctx.restore();
		}
	}

	// La cara de Enrique (enriqueCarta.ts) es otra imagen: en Safari también se pinta aparte, en su círculo
	const enrique = copia.querySelector<HTMLElement>(':scope > .enrique-carta');
	const url = enrique && motorSafari() ? getComputedStyle(enrique).backgroundImage.match(/url\("?([^")]+)"?\)/)?.[1] : null;
	if (enrique && url) {
		const imagen = await cargarFoto(url).catch(() => null);
		const r = enrique.getBoundingClientRect();
		const o = copia.getBoundingClientRect();
		const [x, y, lado] = [(r.left - o.left) * ESCALA, (r.top - o.top) * ESCALA, r.width * ESCALA];
		if (imagen) {
			const ctx = png.getContext('2d')!;
			ctx.save();
			ctx.beginPath();
			ctx.arc(x + lado / 2, y + lado / 2, lado / 2, 0, Math.PI * 2);
			ctx.clip();
			ctx.drawImage(imagen, x, y, lado, lado);
			ctx.restore();
		}
	}

	const blob = await new Promise<Blob | null>((ok) => png.toBlob(ok, 'image/png'));
	if (!blob) throw new Error('sin imagen');
	return blob;
}
