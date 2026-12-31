// Cada página tiene su estética. Los colores y tipografías de cada tema están en
// src/styles/global.css (:root[data-tema='…']); aquí, qué tema va en cada ruta y sus textos.

export type Tema = 'estanco' | 'cartas' | 'riverland' | 'charca' | 'catan' | 'tuenti' | 'sepe' | 'crear' | 'mall' | 'libreria' | 'farmacia' | 'admin';

export const TEMAS: Record<Tema, { colorNavegador: string; pie: string }> = {
	estanco: { colorNavegador: '#742434', pie: 'Trio Feliz · 4ª edición · Se paga en la fiesta · Si te acuerdas' },
	cartas: { colorNavegador: '#e3350d', pie: 'Colección 4ª edición · Un sobre por invitado · Tu cromo vale lo que tu regalo' },
	charca: { colorNavegador: '#12402c', pie: 'Trioland · 4ª edición · Si la rana te habla, deja de beber' },
	catan: { colorNavegador: '#6b4423', pie: 'Isla de Trioland · Las reglas las pone el que va ganando' },
	riverland: { colorNavegador: '#f53fc9', pie: 'Trio Feliz Fest · 4ª edición · El DJ acepta peticiones · No las escucha, pero las acepta' },
	tuenti: { colorNavegador: '#3b6ea5', pie: 'triofeliz © 2008 · Te han etiquetado en 67 fotos · En ninguna sales bien' },
	crear: { colorNavegador: '#17357f', pie: 'Crear un Trío · Planchando nenúfares… · Cargando personalidad: 67 %' },
	mall: { colorNavegador: '#26323d', pie: 'Trioland Mall · Abierto todos los días menos los que no · Conserve su ticket' },
	libreria: { colorNavegador: '#5b2a86', pie: 'Una charca propia · Librería feminista · Los libros se devuelven leídos' },
	farmacia: { colorNavegador: '#0a6b3b', pie: 'Farmacia Trioland · De guardia · En caso de duda, consulte a alguien que no sea Enrique' },
	// Admin: sin tema de fiesta, una app sobria y cómoda para los organizadores
	admin: { colorNavegador: '#1f2a44', pie: 'Trio Feliz · Panel de organizadores' },
	sepe: {
		colorNavegador: '#1d4a7a',
		pie: 'Gobierno del Trío © 2026 · Aviso legal · Accesibilidad · Mapa web · Cookies: todas de chocolate · Atención al público de 9:00 a 9:15',
	},
};

// Inicio: la charca (Trioland). Juegos: la isla de Catan. Fotos: Tuenti. Registro: la oficina del SEPE. Personalizar: un creador de personajes. Mall: el centro comercial, y dentro cada tienda con la suya (el estanco, la librería y la farmacia). Admin: una app sobria. Rutas sin tema propio (guía de estilo…) se quedan con el del estanco.
const PORRUTA: Record<string, Tema> = {
	'/': 'charca',
	'/participantes': 'cartas',
	'/personalizar': 'crear',
	'/mall': 'mall',
	'/estanco': 'estanco',
	'/libreria': 'libreria',
	'/farmacia': 'farmacia',
	'/canciones': 'riverland',
	'/juegos': 'catan',
	'/fotos': 'tuenti',
	'/registro': 'sepe',
	'/admin': 'admin',
};

export const temaDeRuta = (ruta: string): Tema => PORRUTA[ruta.replace(/\/$/, '') || '/'] ?? 'estanco';

// --- Imágenes oficiales de cada tema (opcionales, fuera del repo) ---
// Si existe src/assets/temas/<tema>/<nombre>.(svg|png|webp|jpg), se usa en lugar del dibujo propio.
// Huecos: <tema>/favicon (icono de pestaña), <tema>/logo (cabecera), cartas/energia-<tipo> (energías), cartas/reverso (cartas boca abajo), cartas/simbolo (cabecera de la expansión),
// riverland/cartel (fondo del cartel).
import type { ImageMetadata } from 'astro';

const imagenes = import.meta.glob<{ default: ImageMetadata }>('/src/assets/temas/*/*.{svg,png,webp,jpg,jpeg}', { eager: true });

export function imagenTema(tema: Tema, nombre: string): ImageMetadata | undefined {
	const clave = Object.keys(imagenes).find((ruta) => ruta.startsWith(`/src/assets/temas/${tema}/${nombre}.`));
	return clave ? imagenes[clave].default : undefined;
}
