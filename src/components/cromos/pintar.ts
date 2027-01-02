import type { Cromo } from './tipos';
import { pintarPegatinas } from './pegatinas';
import { pintarEnrique } from './enriqueCarta';
import './chibiCarta.css';
import { dibujoChibi } from '../personalizar/dibujoChibi';
import { TIPOS, datosCarta, type TipoCarta } from './tiposCarta';

export const numeroCromo = (n: number) => `Nº ${String(n).padStart(2, '0')}`;
export const inicial = (texto: string) => texto.trim().charAt(0).toUpperCase();

const campo = <T extends HTMLElement = HTMLElement>(raiz: ParentNode, nombre: string) =>
	raiz.querySelector<T>(`[data-c-${nombre}]`)!;

/** Foto si la hay; si no, monograma con la inicial del nombre */
export function pintarFoto(img: HTMLImageElement, letra: HTMLElement, c: Pick<Cromo, 'foto' | 'nombre'>) {
	img.hidden = !c.foto;
	if (c.foto) img.src = c.foto;
	letra.hidden = !!c.foto;
	letra.textContent = inicial(c.nombre);
}

/** Reduce la letra de `el` hasta que su texto quepa entero en una línea.
 *  `base` es el tamaño normal en cqw (proporcional a la carta) y `minimo` el más pequeño permitido.
 *  Solo mide si el elemento está en pantalla; si no, lo deja en su tamaño normal. */
export function ajustarTexto(el: HTMLElement, base: number, minimo = base * 0.5) {
	el.style.fontSize = '';
	if (!el.clientWidth) return;
	for (let tam = base; el.scrollWidth > el.clientWidth + 1 && tam > minimo; ) {
		tam = Math.max(minimo, tam * 0.94);
		el.style.fontSize = `${tam.toFixed(2)}cqw`;
	}
}

/** Símbolo de energía de un tipo (los estilos están en energias.css) */
export function energia(tipo: TipoCarta) {
	const el = document.createElement('span');
	el.className = 'energia';
	el.dataset.tipo = tipo;
	el.title = TIPOS[tipo].nombre;
	return el;
}

/** La carta del premio chibi: el dibujo a toda la carta, encima de la cara y debajo de las pegatinas */
function pintarChibi(raiz: HTMLElement, c: Pick<Cromo, 'chibi' | 'apodo'>) {
	raiz.querySelector(':scope > .carta-chibi')?.remove();
	const dibujo = dibujoChibi(c.chibi);
	if (!dibujo) return;
	const capa = document.createElement('span');
	capa.className = 'carta-chibi';
	const arriba = document.createElement('span');
	arriba.append(Object.assign(document.createElement('b'), { textContent: c.apodo }), Object.assign(document.createElement('b'), { textContent: 'CHIBI' }));
	const img = Object.assign(document.createElement('img'), { src: dibujo, alt: `Chibi de ${c.apodo}` });
	capa.append(arriba, img, Object.assign(document.createElement('small'), { textContent: 'Premio chibi' }));
	raiz.append(capa);
}

/** Rellena un <Cromo /> con los datos y relanza su animación de entrada.
 *  `total`: invitados del álbum, para el número de la carta ("007/020").
 *  `animar: false` para repintar sin relanzar la entrada (la vista previa del registro, que cambia con cada tecla). */
export function pintarCromo(raiz: HTMLElement, c: Cromo, total?: number, { animar = true }: { animar?: boolean } = {}) {
	const img = campo<HTMLImageElement>(raiz, 'foto');
	pintarFoto(img, campo(raiz, 'inicial'), c);
	img.alt = `Cromo de ${c.nombre}`;
	const tres = (n: number) => String(n).padStart(3, '0');
	campo(raiz, 'numero').textContent = total ? `${tres(c.numero)}/${tres(total)}` : tres(c.numero);
	campo(raiz, 'dex').textContent = String(c.numero).padStart(4, '0');
	campo(raiz, 'nombre').textContent = c.nombre;
	campo(raiz, 'apodo').textContent = c.apodo;
	campo(raiz, 'frase').textContent = c.frase ? `«${c.frase}»` : '';
	campo(raiz, 'especial').hidden = !c.especial;

	campo(raiz, 'duo').hidden = !c.duo;
	campo(raiz, 'duo-apodo').textContent = c.duo?.apodo ?? '';

	// Tipo y estadísticas de la carta (siempre las mismas para cada invitado)
	const carta = datosCarta(c);
	raiz.dataset.tipo = carta.tipo;
	campo(raiz, 'ps').textContent = String(carta.ps);
	campo(raiz, 'tipo-icono').replaceChildren(energia(carta.tipo));
	campo(raiz, 'altura').textContent = carta.altura;
	campo(raiz, 'peso').textContent = carta.peso;
	campo(raiz, 'habilidad').textContent = carta.habilidad;
	campo(raiz, 'habilidad-texto').textContent = carta.habilidadTexto;
	campo(raiz, 'coste').replaceChildren(...carta.coste.map(energia));
	campo(raiz, 'ataque').textContent = carta.ataque;
	campo(raiz, 'dano').textContent = String(carta.dano);
	campo(raiz, 'debilidad').replaceChildren(...(carta.debilidad ? [energia(carta.debilidad), '×2'] : []));
	campo(raiz, 'resistencia').replaceChildren(...(carta.resistencia ? [energia(carta.resistencia), '−30'] : []));
	campo(raiz, 'retirada').replaceChildren(...Array.from({ length: carta.retirada }, () => energia('incoloro')));
	campo(raiz, 'ilustrador').textContent = carta.ilustrador;
	campo(raiz, 'regla').textContent = carta.regla;
	campo(raiz, 'regla-texto').textContent = carta.reglaTexto;
	raiz.classList.toggle('es-especial', !!c.especial);
	if (c.acabado) raiz.dataset.acabado = c.acabado;
	else delete raiz.dataset.acabado;
	pintarChibi(raiz, c);
	pintarPegatinas(raiz, c);
	pintarEnrique(raiz, c);

	// El nombre baja de tamaño si no cabe (después de pintar el "ex" y los PS), y el ataque igual
	ajustarTexto(campo(raiz, 'apodo'), 6.2, 3);
	ajustarTexto(campo(raiz, 'ataque'), 4.9, 2.6);
	if (c.duo) ajustarTexto(campo(raiz, 'duo-apodo'), 2.5, 1.5);

	if (!animar) return;
	raiz.classList.remove('entra');
	void raiz.offsetWidth;
	raiz.classList.add('entra');
}
