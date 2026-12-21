// Descargar un trozo de la web como PNG: la carta (Cromos.astro, con descargar.ts para la foto en el iPhone) y el
// cartel del Riverland (spotify/Cartel.astro).
// Se usa html-to-image, que mete una copia del elemento en un SVG (foreignObject). Hay tres cosas que no sobreviven:
//  1. Las imágenes de fondo de ::before/::after (el vómito de «Vomitada», las gotas de «Empapado»): la librería
//     copia el estilo de los pseudoelementos pero no incrusta sus url(), y una imagen SVG no carga nada de fuera.
//     Se convierten a data URL con una regla de estilo para la copia.
//  2. En WebKit (Safari y cualquier navegador del iPhone) los `filter` no se aplican a las fotos de dentro del SVG
//     (el sepia de «Dorado», el tono de «Vomitada»…). Allí el filtro se aplica a mano sobre los píxeles de la foto
//     y se quita de la cadena, para que no se aplique dos veces.
//  3. En WebKit las fotos de dentro del SVG se decodifican tarde: el primer dibujo sale con los huecos vacíos y solo
//     aparecen al volver a dibujar la misma imagen un rato después. Por eso el paso a PNG se hace aquí y no con toBlob:
//     se dibuja varias veces con pausas, como hace modern-screenshot.

const aDataUrl = (blob: Blob) =>
	new Promise<string>((ok, mal) => {
		const lector = new FileReader();
		lector.onload = () => ok(lector.result as string);
		lector.onerror = mal;
		lector.readAsDataURL(blob);
	});

async function incrustar(url: string, cache: Map<string, Promise<string>>) {
	if (url.startsWith('data:')) return url;
	if (!cache.has(url)) cache.set(url, fetch(url).then((r) => (r.ok ? r.blob() : Promise.reject())).then(aDataUrl));
	return cache.get(url)!;
}

/** 1. Fondos con url() de los pseudoelementos, incrustados. Devuelve la regla que hay que dejar en el documento. */
async function pseudoelementos(copia: HTMLElement): Promise<HTMLStyleElement> {
	const cache = new Map<string, Promise<string>>();
	const reglas: string[] = [];
	const elementos = [copia, ...copia.querySelectorAll<HTMLElement>('*')];
	await Promise.all(
		elementos.flatMap((el, i) =>
			(['::before', '::after'] as const).map(async (pseudo) => {
				const fondo = getComputedStyle(el, pseudo).backgroundImage;
				if (!fondo || !fondo.includes('url(')) return;
				const urls = [...fondo.matchAll(/url\("?([^")]+)"?\)/g)].map((m) => m[1]);
				let nuevo = fondo;
				for (const url of urls) nuevo = nuevo.replace(url, await incrustar(url, cache).catch(() => url));
				el.dataset.descarga = String(i);
				reglas.push(`[data-descarga="${i}"]${pseudo}{background-image:${nuevo} !important}`);
			}),
		),
	);
	const estilo = document.createElement('style');
	// Sin animaciones: el vómito y las gotas salen en su sitio, no a medio escurrir
	estilo.textContent = `[data-descarga-copia],[data-descarga-copia] *,[data-descarga-copia] *::before,[data-descarga-copia] *::after{animation:none !important;transition:none !important}${reglas.join('')}`;
	copia.dataset.descargaCopia = '';
	return estilo;
}

// 2. Filtros de color como matrices 3×4 (Filter Effects, W3C): [r', g', b'] = M · [r, g, b, 1], con valores de 0 a 1
type Matriz = number[];
const ESCALA = (k: number): Matriz => [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0];
function matriz(nombre: string, v: number): Matriz | null {
	switch (nombre) {
		case 'brightness':
			return ESCALA(v);
		case 'contrast':
			return [v, 0, 0, 0.5 - 0.5 * v, 0, v, 0, 0.5 - 0.5 * v, 0, 0, v, 0.5 - 0.5 * v];
		case 'saturate':
			return [
				0.213 + 0.787 * v, 0.715 - 0.715 * v, 0.072 - 0.072 * v, 0,
				0.213 - 0.213 * v, 0.715 + 0.285 * v, 0.072 - 0.072 * v, 0,
				0.213 - 0.213 * v, 0.715 - 0.715 * v, 0.072 + 0.928 * v, 0,
			];
		case 'grayscale': {
			const a = 1 - Math.min(1, v);
			return [
				0.2126 + 0.7874 * a, 0.7152 - 0.7152 * a, 0.0722 - 0.0722 * a, 0,
				0.2126 - 0.2126 * a, 0.7152 + 0.2848 * a, 0.0722 - 0.0722 * a, 0,
				0.2126 - 0.2126 * a, 0.7152 - 0.7152 * a, 0.0722 + 0.9278 * a, 0,
			];
		}
		case 'sepia': {
			const a = 1 - Math.min(1, v);
			return [
				0.393 + 0.607 * a, 0.769 - 0.769 * a, 0.189 - 0.189 * a, 0,
				0.349 - 0.349 * a, 0.686 + 0.314 * a, 0.168 - 0.168 * a, 0,
				0.272 - 0.272 * a, 0.534 - 0.534 * a, 0.131 + 0.869 * a, 0,
			];
		}
		case 'hue-rotate': {
			const c = Math.cos(v), s = Math.sin(v);
			return [
				0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928, 0,
				0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283, 0,
				0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072, 0,
			];
		}
	}
	return null;
}

/** `filter` calculado → lista de matrices; null si lleva algo que no es un filtro de color (blur, sombra…) */
function matrices(filtro: string): Matriz[] | null {
	const lista: Matriz[] = [];
	for (const [, nombre, arg] of filtro.matchAll(/([a-z-]+)\(([^)]*)\)/g)) {
		const n = parseFloat(arg);
		const v = nombre === 'hue-rotate'
			? (arg.endsWith('rad') ? n : arg.endsWith('turn') ? n * 2 * Math.PI : (n * Math.PI) / 180)
			: arg.endsWith('%') ? n / 100 : n;
		const m = matriz(nombre, Number.isNaN(v) ? 1 : v);
		if (!m) return null;
		lista.push(m);
	}
	return lista;
}

async function teñir(img: HTMLImageElement, lista: Matriz[]) {
	const bitmap = await createImageBitmap(await (await fetch(img.currentSrc || img.src)).blob());
	const lienzo = document.createElement('canvas');
	lienzo.width = bitmap.width;
	lienzo.height = bitmap.height;
	const ctx = lienzo.getContext('2d')!;
	ctx.drawImage(bitmap, 0, 0);
	const datos = ctx.getImageData(0, 0, lienzo.width, lienzo.height);
	const p = datos.data;
	const corta = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
	for (let i = 0; i < p.length; i += 4) {
		let r = p[i] / 255, g = p[i + 1] / 255, b = p[i + 2] / 255;
		// Como el navegador: cada función del filtro, una detrás de otra, recortando a 0–1 entre medias
		for (const m of lista) {
			const r2 = corta(m[0] * r + m[1] * g + m[2] * b + m[3]);
			const g2 = corta(m[4] * r + m[5] * g + m[6] * b + m[7]);
			b = corta(m[8] * r + m[9] * g + m[10] * b + m[11]);
			r = r2;
			g = g2;
		}
		p[i] = r * 255;
		p[i + 1] = g * 255;
		p[i + 2] = b * 255;
	}
	ctx.putImageData(datos, 0, 0);
	img.srcset = '';
	img.src = lienzo.toDataURL('image/png');
	await img.decode().catch(() => {});
}

/** Safari en Mac, y cualquier navegador del iPhone o iPad (todos son WebKit por dentro) */
const esWebKit = () => {
	const ua = navigator.userAgent;
	return /AppleWebKit/.test(ua) && !/Chrome|Chromium|Edg|Android/.test(ua);
};

/** 2. En WebKit, los filtros que caen sobre una foto se aplican a sus píxeles y se quitan del CSS de la copia */
async function filtrosEnFotos(copia: HTMLElement) {
	if (!esWebKit()) return;
	await Promise.all(
		[...copia.querySelectorAll<HTMLImageElement>('img')].map(async (img) => {
			if (!img.src || img.hidden) return;
			const cadena: { el: HTMLElement; lista: Matriz[] }[] = [];
			for (let el: HTMLElement | null = img; el; el = el === copia ? null : el.parentElement) {
				const filtro = getComputedStyle(el).filter;
				if (!filtro || filtro === 'none') continue;
				const lista = matrices(filtro);
				if (!lista) return; // un filtro que no sabemos hacer a mano: se deja como está
				cadena.push({ el, lista });
			}
			if (!cadena.length) return;
			try {
				await teñir(img, cadena.flatMap((c) => c.lista)); // de dentro afuera, como lo pinta el navegador
				for (const { el } of cadena) el.style.setProperty('filter', 'none', 'important');
			} catch {
				// Si la foto no se puede leer, mejor sin tono que sin carta
			}
		}),
	);
}

interface Opciones {
	/** Nombre del archivo, con .png */
	archivo: string;
	/** Ancho de la copia (CSS). Por defecto, el del elemento en pantalla */
	ancho?: string;
	/** Píxeles de la imagen por cada píxel CSS */
	escala?: number;
	/** Color de fondo de la imagen */
	fondo?: string;
	/** Retoques de la copia antes de dibujarla */
	ajustar?: (copia: HTMLElement) => void;
	/** Otra forma de pasar la copia a PNG (la carta: cartaAPng de descargar.ts) */
	aPng?: (toSvg: ToSvg, copia: HTMLElement) => Promise<Blob>;
}

type ToSvg = (nodo: HTMLElement, opciones?: Record<string, unknown>) => Promise<string>;

/** El SVG de la librería, pintado en un canvas varias veces con pausas (punto 3 de arriba) */
async function svgAPng(toSvg: ToSvg, copia: HTMLElement, escala: number, fondo?: string) {
	const imagen = new Image();
	imagen.src = await toSvg(copia, { includeQueryParams: true, backgroundColor: fondo });
	await imagen.decode();
	const png = document.createElement('canvas');
	png.width = Math.round(copia.offsetWidth * escala);
	png.height = Math.round(copia.offsetHeight * escala);
	const ctx = png.getContext('2d')!;
	for (let vez = 0; vez < 6; vez++) {
		if (vez) await new Promise((r) => setTimeout(r, 120));
		ctx.clearRect(0, 0, png.width, png.height);
		ctx.drawImage(imagen, 0, 0, png.width, png.height);
	}
	const blob = await new Promise<Blob | null>((ok) => png.toBlob(ok, 'image/png'));
	if (!blob) throw new Error('sin imagen');
	return blob;
}

/** Dibuja una copia de `elemento` (fuera de la pantalla, quieta) y la descarga como PNG. Lanza un error si no puede. */
export async function descargarElemento(elemento: HTMLElement, { archivo, ancho, escala = 3, fondo, ajustar, aPng }: Opciones) {
	const url = 'https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/+esm';
	const { toSvg } = (await import(/* @vite-ignore */ url)) as { toSvg: ToSvg };
	const copia = elemento.cloneNode(true) as HTMLElement;
	// Fuera de la pantalla, las fotos «lazy» de la copia no se cargarían
	copia.querySelectorAll('img').forEach((img) => (img.loading = 'eager'));
	ajustar?.(copia);
	const lienzo = document.createElement('div');
	lienzo.style.cssText = `position:fixed;left:-10000px;top:0;width:${ancho ?? `${elemento.offsetWidth}px`}`;
	lienzo.append(copia);
	document.body.append(lienzo);
	let estilo: HTMLStyleElement | undefined;
	try {
		estilo = await pseudoelementos(copia);
		document.head.append(estilo);
		await filtrosEnFotos(copia);
		const blob = aPng ? await aPng(toSvg, copia) : await svgAPng(toSvg, copia, escala, fondo);
		const enlace = document.createElement('a');
		enlace.href = URL.createObjectURL(blob);
		enlace.download = archivo;
		enlace.click();
		setTimeout(() => URL.revokeObjectURL(enlace.href), 10000);
	} finally {
		lienzo.remove();
		estilo?.remove();
	}
}
