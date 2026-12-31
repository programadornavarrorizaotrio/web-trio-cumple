// Los trajes de Enrique con sus imágenes ya a su tamaño. Va aparte para que ninguna página los lleve dentro: solo lo pide
// quien los puede ver (src/components/personalizar/secreto.ts).
import type { APIRoute } from 'astro';
import { getImage } from 'astro:assets';
import saluda from '../../assets/mascota/saluda.png';
import { altTraje, SIEMPRE, TRAJES } from '../../components/personalizar/trajes';

export interface TrajeWeb {
	id: string;
	nombre: string;
	/** Lo que dice en Inicio mientras lo lleva */
	frase: string;
	alt: string;
	/** Para Inicio */
	src: string;
	srcset: string;
	/** Para el armario: la casilla y el probador */
	mini: string;
	grande: string;
	/** Para la esquina de la carta (null: el de siempre, que no sale) */
	cara: string | null;
}
export interface Ropa {
	trajes: TrajeWeb[];
}

const ropa = import.meta.glob<{ default: ImageMetadata }>('../../assets/mascota/ropa/*.webp', { eager: true });
const caras = import.meta.glob<{ default: ImageMetadata }>('../../assets/mascota/caras/*.webp', { eager: true });

export const GET: APIRoute = async () => {
	const trajes = await Promise.all(
		TRAJES.map(async (t): Promise<TrajeWeb> => {
			const src = t.id === SIEMPRE ? saluda : ropa[`../../assets/mascota/ropa/${t.id}.webp`].default;
			const [inicio, mini, grande] = await Promise.all([
				getImage({ src, widths: [300, 460, 640], format: 'webp' }),
				getImage({ src, width: 200, format: 'webp' }),
				getImage({ src, width: 640, format: 'webp' }),
			]);
			return {
				id: t.id,
				nombre: t.nombre,
				frase: t.frase,
				alt: altTraje(t),
				src: inicio.src,
				srcset: inicio.srcSet.attribute,
				mini: mini.src,
				grande: grande.src,
				cara: caras[`../../assets/mascota/caras/${t.id}.webp`]?.default.src ?? null,
			};
		}),
	);
	return new Response(JSON.stringify({ trajes } satisfies Ropa), { headers: { 'Content-Type': 'application/json' } });
};
