// Lo común de las tiendas sin máquina (librería y farmacia): cada producto es un [data-prod="slug"] con sus botones de más y
// menos y su contador. Monta el carrito con la voz de quien atiende y lo devuelve.
import { MAX_POR_PRODUCTO } from '../estanco/datos';
import { sinMovimiento } from '../estanco/efectos';
import { montarCarrito, POP, type Carrito, type Voz } from './carrito';

/** Una frase al azar de la lista, sin repetir la última */
const ultima = new Map<string[], string>();
export function alguna(lista: string[]) {
	const opciones = lista.length > 1 ? lista.filter((f) => f !== ultima.get(lista)) : lista;
	const frase = opciones[Math.floor(Math.random() * opciones.length)];
	ultima.set(lista, frase);
	return frase;
}

export async function montarTienda(raiz: HTMLElement, voz: Voz, alPintar?: (c: Carrito) => void) {
	const fichas = [...raiz.querySelectorAll<HTMLElement>('[data-prod]')];
	const pintarFicha = (f: HTMLElement, c: Carrito) => {
		const n = c.cantidad(f.dataset.prod!);
		f.toggleAttribute('data-lleva', n > 0);
		f.querySelectorAll('[data-n]').forEach((e) => (e.textContent = String(n)));
		const menos = f.querySelector<HTMLButtonElement>('[data-menos]');
		const mas = f.querySelector<HTMLButtonElement>('[data-mas]');
		if (menos) menos.disabled = c.cerrado || n === 0;
		if (mas) mas.disabled = c.cerrado || n >= MAX_POR_PRODUCTO;
	};
	const carrito = await montarCarrito({
		voz,
		alPintar(c) {
			for (const f of fichas) pintarFicha(f, c);
			alPintar?.(c);
		},
	});
	for (const f of fichas) {
		const mover = (d: number) => {
			carrito.cambiar(f.dataset.prod!, d);
			if (!sinMovimiento()) f.querySelector('[data-n]')?.animate(POP, { duration: 320, easing: 'ease-out' });
		};
		f.querySelector('[data-mas]')?.addEventListener('click', () => mover(1));
		f.querySelector('[data-menos]')?.addEventListener('click', () => mover(-1));
	}
	return carrito;
}
