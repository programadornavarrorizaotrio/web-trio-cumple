// La ropa de Enrique en Inicio: qué trajes hay, cuál lleva puesto y qué dice con cada uno. Las imágenes, en
// src/assets/mascota/ropa/<id>.webp, todas con la escala y el suelo de saluda.png (y más alto arriba, para los gorros).
// De momento están todos abiertos y lo elegido se guarda en el móvil. Lo pinta Armario.astro.

/** Dónde se guarda el traje puesto (lo lee también el script pegado a la rana en Recorrido.astro) */
export const CLAVE_TRAJE = 'trio-enrique-traje';
/** El Enrique de toda la vida, sin traje */
export const SIEMPRE = 'siempre';

export interface Traje {
	id: string;
	nombre: string;
	/** Lo que dice en Inicio mientras lo lleva */
	frase: string;
	/** Cómo va, para el texto alternativo */
	alt: string;
}

export const TRAJES: Traje[] = [
	{ id: SIEMPRE, nombre: 'El de siempre', frase: 'Corbata y nada más. Un clásico.', alt: 'con corbata negra y cara de pocos amigos' },
	{ id: 'huertano', nombre: 'Huertano', frase: 'Acho, qué bien me sienta la faja.', alt: 'de huertano, con zaragüelles, faja roja, chaleco bordado y un limón' },
	{ id: 'detective', nombre: 'Detective', frase: 'Alguien ha estado mirando cartas. Y sé quién.', alt: 'de detective, con gorra, capa de cuadros y una lupa' },
	{ id: 'pijama', nombre: 'Pijama', frase: 'Son las 5 de la mañana. ¿Tú tampoco duermes?', alt: 'en pijama de lunas, con gorro de dormir y zapatillas de búho' },
	{ id: 'cupido', nombre: 'Cupido', frase: 'Apunto regular. Luego no me vengáis a llorar.', alt: 'de Cupido, con túnica, alas y flechas de corazón' },
	{ id: 'arruinado', nombre: 'Arruinado', frase: 'Iba ganando. Iba.', alt: 'arruinado, metido en un barril con tirantes y con una chistera rota' },
	{ id: 'sardinero', nombre: 'Sardinero', frase: '¡Un pito y un juguete! De uno en uno, sin empujar.', alt: 'de sardinero, con traje de raso, capa dorada y una sardina de sombrero' },
	{ id: 'guiri', nombre: 'Guiri', frase: 'One sangría, por favor. ¿La playa de Totana?', alt: 'de guiri, con camisa hawaiana, sombrero de paja y calcetines con sandalias' },
	{ id: 'emo', nombre: 'Emo de Tuenti', frase: 'Nadie me entiende. Fírmame en el tablón.', alt: 'de emo, con flequillo, camiseta de rayas y cinturón de tachuelas' },
	{ id: 'abuelo', nombre: 'Abuelo de pueblo', frase: 'Eso en mis tiempos se hacía mejor.', alt: 'de abuelo, con boina, palillo, rebeca y bastón' },
	{ id: 'cani', nombre: 'Cani de 2008', frase: '¿Qué miras, primo? ¿Te pongo un tema?', alt: 'de cani, con chándal blanco, gorra y cadena de oro' },
	{ id: 'telenovela', nombre: 'Villana de telenovela', frase: '¡Ese renacuajo no es tuyo!', alt: 'de villana de telenovela, con bata de seda, rulos y collar de perlas' },
	{ id: 'presidente', nombre: 'Presidente', frase: 'Hay derrama. Lo dice el acta.', alt: 'de presidente de la comunidad, con chaleco, llavero y carpeta de actas' },
	{ id: 'profesor', nombre: 'El Profesor', frase: 'Tranquilos: el humo es normal.', alt: 'de profesor, con bata manchada, gafas y un matraz desbordado' },
	{ id: 'portero', nombre: 'Portero', frase: 'Con esas zapatillas no entras.', alt: 'de portero de discoteca, con cazadora negra, pinganillo y una lista' },
	{ id: 'gala', nombre: 'De gala', frase: 'Yo ya estoy listo para el 27 de febrero. ¿Y tú?', alt: 'de gala, con chaqueta de lentejuelas doradas y clavel' },
];

/** El traje que lleva puesto (si ya no existe, el de siempre) */
export function trajePuesto(): Traje {
	let id: string | null = null;
	try {
		id = localStorage.getItem(CLAVE_TRAJE);
	} catch {
		// Sin almacenamiento: el de siempre
	}
	return TRAJES.find((t) => t.id === id) ?? TRAJES[0];
}
export function guardarTraje(id: string) {
	try {
		if (id === SIEMPRE) localStorage.removeItem(CLAVE_TRAJE);
		else localStorage.setItem(CLAVE_TRAJE, id);
	} catch {
		// Sin almacenamiento: le dura hasta que se recargue
	}
}
export const altTraje = (t: Traje) => `Una rana de juguete ${t.alt}, que te saluda con una mano`;
