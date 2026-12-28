// La carta doble de un dúo: qué pone y cómo se pinta. El marcado, en CartaDoble.astro.
import { ajustarTexto, energia, pintarFoto } from './pintar';
import { aleatorio, datosCarta, type TipoCarta } from './tiposCarta';
import type { Cromo } from './tipos';

// Valen para cualquier dúo (pareja, hermanos, amigos…). A cada uno le toca siempre lo mismo.
const HABILIDADES = [
	{ nombre: 'Pack Indivisible', texto: 'Si invitas a uno, vienen los dos. No se aceptan devoluciones por separado.' },
	{ nombre: 'Con Una Mirada', texto: 'Este dúo decide si se va de un sitio sin decir una palabra.' },
	{ nombre: 'Coartada Mutua', texto: 'Lo que haga uno en la pista, el otro no lo ha visto.' },
	{ nombre: 'Misma Ronda', texto: 'Cuando uno va a la barra, vuelve con dos vasos.' },
	{ nombre: 'Búsqueda Cruzada', texto: 'Una vez por fiesta, uno pregunta «¿has visto a…?» y el otro estaba justo detrás.' },
	{ nombre: 'Frase a Medias', texto: 'Cuando uno empieza una anécdota, el otro la termina y la mejora.' },
];
const ATAQUES = [
	{ nombre: 'Doble o Nada', texto: 'Los dos bailan a la vez. Nadie sabe quién lleva a quién.' },
	{ nombre: 'Dúo Dinámico', texto: 'Hace daño a todos los que estaban sentados.' },
	{ nombre: 'Karaoke a Dos Voces', texto: 'Ninguno se sabe la letra. El daño es el mismo.' },
	{ nombre: 'Pinza en la Pista', texto: 'El rival queda atrapado en medio hasta que acabe la canción.' },
	{ nombre: 'Selfie Conjunta', texto: 'Repiten la foto hasta que salgan bien los dos.' },
	{ nombre: 'Asalto a la Barra', texto: 'Uno distrae y el otro pide.' },
	{ nombre: 'Última y Nos Vamos', texto: 'Repite este ataque hasta que se haga de día.' },
];

const REGLA = { nombre: 'Regla de los dúos', texto: 'Si uno se va a dormir, el otro se bebe su última copa.' };

/**
 * Cómo va la foto de cada uno en su mitad (sin foto de los dos): el punto de la foto que queda en el centro, en % de
 * ancho y alto, y el zoom (1 a 3). Así cada uno cuadra su foto de siempre sin subir otra.
 */
export type EncuadreMitad = [x: number, y: number, zoom: number];
export const ZOOM_MITAD = 3;

/** Pone (o quita, con null) el encuadre en la foto de una mitad */
export function encuadrarMitad(img: HTMLImageElement, e: EncuadreMitad | null | undefined) {
	img.style.objectPosition = e ? `${e[0]}% ${e[1]}%` : '';
	img.style.transformOrigin = e ? `${e[0]}% ${e[1]}%` : '';
	img.style.transform = e && e[2] !== 1 ? `scale(${e[2]})` : '';
}

/** Lo que el dúo puede cambiar de su carta, además de la foto y el nombre (la base lo comprueba igual) */
export interface DuoElegida {
	/** Las fotos de siempre, cuadradas: [la del de menor número, la del otro] */
	encuadres?: [EncuadreMitad, EncuadreMitad];
	tipos?: [TipoCarta, TipoCarta];
	ps?: number;
	dano?: number;
	habilidad?: string;
	habilidadTexto?: string;
	ataque?: string;
	ataqueTexto?: string;
	regla?: string;
	reglaTexto?: string;
}
export const LIMITES_DUO = {
	textos: { habilidad: 24, habilidadTexto: 110, ataque: 24, ataqueTexto: 110, regla: 30, reglaTexto: 110 },
	numeros: { ps: [10, 999], dano: [0, 999] },
	nombre: 40,
} as const;

/** «Marta y Luis», pero «Marta e Inés» */
const juntos = (a: string, b: string): [string, string] => [a, `${/^h?[ií](?![aeouáéóú])/i.test(b.trim()) ? 'e' : 'y'} ${b}`];

/** Siempre en el mismo orden, la mire quien la mire */
export const enOrden = (a: Cromo, b: Cromo): [Cromo, Cromo] => (a.numero < b.numero ? [a, b] : [b, a]);

/** Cómo sale la carta: la de siempre y, encima, lo que el dúo haya cambiado (`e`) */
export function datosDoble(uno: Cromo, otro: Cromo, e: DuoElegida = {}) {
	const [a, b] = enOrden(uno, otro);
	const [ca, cb] = [datosCarta(a), datosCarta(b)];
	const azar = aleatorio(`${a.id}+${b.id}`);
	const habilidad = HABILIDADES[Math.floor(azar() * HABILIDADES.length)];
	const ataque = ATAQUES[Math.floor(azar() * ATAQUES.length)];
	return {
		nombre: juntos(a.apodo, b.apodo),
		tipos: e.tipos ?? [ca.tipo, cb.tipo],
		ps: e.ps ?? Math.min(999, ca.ps + cb.ps),
		dano: e.dano ?? Math.min(999, ca.dano + cb.dano),
		habilidad: { nombre: e.habilidad ?? habilidad.nombre, texto: e.habilidadTexto ?? habilidad.texto },
		ataque: { nombre: e.ataque ?? ataque.nombre, texto: e.ataqueTexto ?? ataque.texto },
		regla: { nombre: e.regla ?? REGLA.nombre, texto: e.reglaTexto ?? REGLA.texto },
	};
}

/** Lo que el dúo ha cambiado de su carta (duos.ts, CartaDuo): una foto de los dos, su nombre y lo demás */
export interface Personal {
	foto: string | null;
	nombre: string | null;
	datos?: DuoElegida;
}

/**
 * Rellena una <CartaDoble />. Tiene que estar ya en pantalla: el nombre se mide para que quepa. Con `personal`, la
 * foto de los dos ocupa todo el hueco de arriba y el nombre que hayan puesto sustituye a «Marta y Luis».
 */
export function pintarDoble(raiz: HTMLElement, uno: Cromo, otro: Cromo, total: number, personal: Personal | null = null) {
	const campo = (nombre: string) => raiz.querySelector<HTMLElement>(`[data-d-${nombre}]`)!;
	const dos = enOrden(uno, otro);
	const d = datosDoble(uno, otro, personal?.datos);
	if (personal?.nombre) {
		// Si no cabe en una línea, se parte por la mitad (en palabras)
		const palabras = personal.nombre.split(' ');
		const mitad = Math.ceil(palabras.length / 2);
		d.nombre = [palabras.slice(0, mitad).join(' '), palabras.slice(mitad).join(' ')];
	}
	const fotos = raiz.querySelectorAll<HTMLImageElement>('[data-d-foto]');
	const letras = raiz.querySelectorAll<HTMLElement>('[data-d-inicial]');
	dos.forEach((c, i) => {
		pintarFoto(fotos[i], letras[i], c);
		fotos[i].alt = `Foto de ${c.nombre}`;
		encuadrarMitad(fotos[i], personal?.foto ? null : personal?.datos?.encuadres?.[i]);
	});
	raiz.toggleAttribute('data-una-foto', Boolean(personal?.foto));
	if (personal?.foto) {
		fotos[0].src = personal.foto;
		fotos[0].hidden = false;
		fotos[0].alt = `Foto de ${dos[0].nombre} y ${dos[1].nombre}`;
		letras[0].hidden = true;
		fotos[1].hidden = true;
	}
	const tres = (n: number) => String(n).padStart(3, '0');
	campo('nombre').textContent = d.nombre.join(' ').trim();
	campo('ps').textContent = String(d.ps);
	campo('tipos').replaceChildren(...d.tipos.map(energia));
	campo('habilidad').textContent = d.habilidad.nombre;
	campo('habilidad-texto').textContent = d.habilidad.texto;
	campo('coste').replaceChildren(...d.tipos.map(energia));
	campo('ataque').textContent = d.ataque.nombre;
	campo('ataque-texto').textContent = d.ataque.texto;
	campo('dano').textContent = String(d.dano);
	campo('regla').textContent = d.regla.nombre;
	campo('regla-texto').textContent = d.regla.texto;
	campo('numero').textContent = `${tres(dos[0].numero)} + ${tres(dos[1].numero)} / ${tres(total)}`;

	const nombre = campo('nombre');
	nombre.classList.remove('dos-lineas');
	ajustarTexto(nombre, 6, 4);
	if (nombre.scrollWidth > nombre.clientWidth + 1) {
		nombre.classList.add('dos-lineas');
		nombre.style.fontSize = '';
		// Uno por línea, y cada uno se encoge o se corta por su cuenta: que siempre se lean los dos
		const lineas = d.nombre.filter(Boolean).map((texto) => {
			const linea = document.createElement('span');
			linea.textContent = texto;
			return linea;
		});
		nombre.replaceChildren(...lineas);
		lineas.forEach((l) => ajustarTexto(l, 4.4, 2.6));
	}
	ajustarTexto(campo('ataque'), 5, 3);
}
