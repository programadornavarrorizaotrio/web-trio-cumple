// Todo lo que se vende en el mall, de las tres tiendas. Cada una tiene su JSON en src/data/. Comparten carrito, reserva y
// ticket (carrito.ts), así que los slugs no se pueden repetir entre tiendas y tienen que estar en `estanco_productos` con su
// tienda y su precio (supabase/migrations/…_mall.sql).
import estanco from '../../data/estanco.json';
import libreria from '../../data/libreria.json';
import farmacia from '../../data/farmacia.json';

export type Tienda = 'estanco' | 'libreria' | 'farmacia';

export interface Producto {
	slug: string;
	tienda: Tienda;
	categoria: string;
	marca: string;
	nombre: string;
	precio: number;
}

export const TIENDAS: Record<Tienda, { nombre: string; ruta: string; emoji: string }> = {
	estanco: { nombre: 'Tabacos Purias', ruta: '/estanco', emoji: '🚬' },
	libreria: { nombre: 'Una charca propia', ruta: '/libreria', emoji: '📚' },
	farmacia: { nombre: 'Farmacia Trioland', ruta: '/farmacia', emoji: '💊' },
};

const de = (tienda: Tienda, lista: Omit<Producto, 'tienda'>[]): Producto[] =>
	lista.map(({ slug, categoria, marca, nombre, precio }) => ({ slug, tienda, categoria, marca, nombre, precio }));

export const PRODUCTOS: Producto[] = [...de('estanco', estanco), ...de('libreria', libreria), ...de('farmacia', farmacia)];
export const PORSLUG = new Map(PRODUCTOS.map((p) => [p.slug, p]));
/** Cómo se llama en el carrito y en el ticket: del libro, el título antes que la autora */
export const nombreDe = (p: Producto) => (p.tienda === 'libreria' ? `${p.nombre} · ${p.marca}` : `${p.marca} ${p.nombre}`);
