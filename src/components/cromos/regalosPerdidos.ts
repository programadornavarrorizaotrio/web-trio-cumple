// Navidad, para quien vuelve a ella en un viaje en el tiempo (viaje.ts): a Enrique, de Papá Noel, se le han caído 10 regalos
// por la web. Al encontrarlos todos, la carta «Navidad». El 25 de diciembre de verdad no hubo que buscar nada: se daba por entrar.
import { crearPosador, pagina, type Pagina, type Punto } from './escondidos';
import { pillarEnViaje, viajando } from './viaje';

interface Sitio extends Punto {
	pieza: string;
	pista: string;
}
/** Las piezas, las mismas que en privado.partes_viaje (…_viajes.sql) */
const SITIOS: Record<Pagina, Sitio[]> = {
	inicio: [
		{ pieza: 'inicio-1', sel: 'a.hoja', n: 2, x: 0.78, y: 0.55, pista: 'Uno ha caído en la charca y flota en un nenúfar.' },
		{ pieza: 'inicio-2', sel: '.caja', n: 1, x: 0.15, y: 0.9, pista: 'Otro se ha quedado debajo de los días que faltan para la fiesta.' },
	],
	participantes: [
		{ pieza: 'participantes-1', sel: '.acceso-personalizar', x: 0.9, y: 0.15, pista: 'En Participantes hay uno enganchado en la esquina del botón de Personalizar.' },
		{ pieza: 'participantes-2', sel: '.libro', x: 0.08, y: 0.96, pista: 'Uno está al pie del álbum, como si fuera el árbol.' },
	],
	estanco: [
		{ pieza: 'estanco-1', sel: '.est-ranura img', n: 3, x: 0.3, y: 0.75, pista: 'Uno se ha colado entre los paquetes de la máquina de tabaco. Ese regalo no me lo apuntes.' },
		{ pieza: 'estanco-2', sel: '.est-bandeja', x: 0.12, y: 0.6, pista: 'En la bandeja de la máquina de tabaco ha caído algo que no es tabaco.' },
	],
	canciones: [
		{ pieza: 'canciones-1', sel: '.rv-disco', x: 0.25, y: 0.72, pista: 'Uno está dando vueltas en el vinilo de Canciones.' },
		{ pieza: 'canciones-2', sel: '.rv-tarjeta', n: 2, x: 0.85, y: 0.2, pista: 'Otro se ha subido a un cartel de Canciones.' },
	],
	juegos: [{ pieza: 'juegos-1', sel: 'main span.rounded-full.bg-crema-oscuro', n: 2, x: 0.1, y: 0.5, pista: 'En Juegos hay uno escondido entre las etiquetas de los juegos.' }],
	fotos: [{ pieza: 'fotos-1', sel: '[data-muro] [data-avatar]', n: 2, x: 0.75, y: 0.75, pista: 'Alguien de Novedades, en Fotos, tiene un regalo encima de la cara y no se ha enterado.' }],
};
const TODOS = Object.values(SITIOS).flat();
export const PIEZAS_REGALOS = TODOS.map((s) => s.pieza);

const hechos = () => viajando('navidad')?.hechas.regalos ?? [];

/** Para enriquIA: una pista de uno de los que quedan */
export function pistaRegalos() {
	const faltan = TODOS.filter((s) => !hechos().includes(s.pieza));
	if (!faltan.length) return 'Ya los tienes todos. Yo con el saco roto y tú de paseo por el tiempo. Gracias. 🎅';
	return `${faltan[Math.floor(Math.random() * faltan.length)].pista} ${faltan.length === 1 ? 'Es el último.' : `Me faltan ${faltan.length}.`} 🎁`;
}

/** Pone los regalos de esta página. `avisar`: lo que decir al encontrar uno */
export function ponerRegalos(avisar: (texto: string) => void) {
	const pag = pagina();
	if (!pag) return;
	const poner = crearPosador();
	for (const s of SITIOS[pag].filter((x) => !hechos().includes(x.pieza))) {
		const b = document.createElement('button');
		b.type = 'button';
		b.className = 'vj-regalo';
		b.setAttribute('aria-label', 'Un regalo perdido. Tócalo para recogerlo');
		b.innerHTML = '<span aria-hidden="true">🎁</span>';
		b.addEventListener('click', async (ev) => {
			ev.preventDefault();
			ev.stopPropagation();
			if (b.disabled) return;
			b.disabled = true;
			try {
				const { hechas, premio } = await pillarEnViaje('regalos', s.pieza);
				navigator.vibrate?.(40);
				b.classList.add('recogido');
				setTimeout(() => b.remove(), 500);
				if (premio) document.dispatchEvent(new Event('trio-navidad-carta'));
				else {
					const faltan = TODOS.length - hechas.length;
					avisar(faltan === 1 ? '🎁 ¡Otro! Queda uno.' : `🎁 ¡Un regalo! Quedan ${faltan}.`);
				}
			} catch {
				b.disabled = false;
				avisar('No se ha podido recoger. Prueba otra vez.');
			}
		});
		poner(b, s);
	}
}
