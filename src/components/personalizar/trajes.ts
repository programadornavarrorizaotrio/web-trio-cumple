// La ropa de Enrique: qué trajes hay y qué dice en Inicio con cada uno. Las imágenes, en src/assets/mascota/ropa/<id>.webp,
// todas con la escala y el suelo de saluda.png (y más alto arriba, para los gorros), y su cara para la esquina de la carta en
// caras/<id>.webp. NO IMPORTAR DESDE EL NAVEGADOR: los nombres acabarían en el código que baja todo el mundo, y de momento
// solo los ven los admins. Se sacan de /personalizar/ropa.json (secreto.ts).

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
	{ id: 'pijama', nombre: 'Pijama', frase: '¿Ya es de día? Cinco minutos más.', alt: 'en pijama de lunas, con gorro de dormir y zapatillas de búho' },
	{ id: 'cupido', nombre: 'Cupido', frase: 'Apunto regular. Luego no me vengáis a llorar.', alt: 'de Cupido, con túnica, alas y flechas de corazón' },
	{ id: 'arruinado', nombre: 'Arruinado', frase: 'Iba ganando. Iba.', alt: 'arruinado, metido en un barril con tirantes, con una chistera rota y un calcetín viejo de bufanda' },
	{ id: 'sardinero', nombre: 'Sardinero', frase: '¡Un pito y un juguete! De uno en uno, sin empujar.', alt: 'de sardinero, con traje de raso, capa dorada y una sardina de sombrero' },
	{ id: 'guiri', nombre: 'Guiri', frase: 'One sangría, por favor. ¿La playa de Totana?', alt: 'de guiri, con camisa hawaiana, sombrero de paja y calcetines con sandalias' },
	{ id: 'emo', nombre: 'Emo de Tuenti', frase: 'Nadie me entiende. Fírmame en el tablón.', alt: 'de emo, con flequillo, camiseta de rayas, bufanda de cuadros y cinturón de tachuelas' },
	{ id: 'abuelo', nombre: 'Abuelo de pueblo', frase: 'Eso en mis tiempos se hacía mejor.', alt: 'de abuelo, con boina, palillo, rebeca y bastón' },
	// En reserva, de momento no se usa: { id: 'cani', nombre: 'Cani de 2008', frase: '¿Qué miras, primo? ¿Te pongo un tema?', alt: 'de cani, con chándal blanco, gorra y cadena de oro' },
	{ id: 'telenovela', nombre: 'Villana de telenovela', frase: '¡Ese renacuajo no es tuyo!', alt: 'de villana de telenovela, con bata de seda, rulos y collar de perlas' },
	{ id: 'presidente', nombre: 'Presidente', frase: 'Hay derrama. Lo dice el acta.', alt: 'de presidente de la comunidad, con chaleco, llavero y carpeta de actas' },
	{ id: 'profesor', nombre: 'El Profesor', frase: 'Tranquilos: el humo es normal.', alt: 'de profesor, con bata manchada, gafas y un matraz desbordado' },
	{ id: 'portero', nombre: 'Portero', frase: 'Con esas zapatillas no entras.', alt: 'de portero de discoteca, con cazadora negra, pinganillo y una lista' },
	{ id: 'dj', nombre: 'DJ', frase: 'Tu canción ya la he puesto. No la repito.', alt: 'de DJ, con cascos al cuello, chaqueta morada y un vinilo bajo el brazo' },
	{ id: 'socorrista', nombre: 'Socorrista', frase: 'Al próximo que me tire al agua, no lo saco.', alt: 'de socorrista, empapado, con gorro, silbato y un flotador' },
	{ id: 'nazareno', nombre: 'Nazareno', frase: 'No es barriga. Son caramelos.', alt: 'de nazareno, con túnica y capirote rojos, un cirio y caramelos en la cintura' },
	{ id: 'crupier', nombre: 'Crupier', frase: 'Me ha quitado el puesto. Y reparto yo mejor.', alt: 'de crupier despedido, con el uniforme roto, la pajarita colgando y sus cosas en una caja' },
	{ id: 'astronauta', nombre: 'Astronauta', frase: 'Un pequeño salto para mí. Y ya está.', alt: 'de astronauta casero, con dos botellas de propulsores y un nenúfar en la escafandra' },
	{ id: 'colono', nombre: 'Colono', frase: 'Te cambio esta oveja por dos ladrillos.', alt: 'de colono, con sombrero de paja, una oveja de madera y ladrillos a la espalda' },
	{ id: 'carnaval', nombre: 'Carnaval improvisado', frase: '¿Cómo que de qué voy? Si está clarísimo.', alt: 'con un disfraz casero: colador de casco, mantel de capa, coraza de cartón y flotador' },
	{ id: 'cumple', nombre: 'De cumpleaños', frase: 'Hoy la tarta la pago yo. Mentira.', alt: 'de cumpleañero, con corona, banda azul, tres globos y nata en la nariz' },
	{ id: 'papa-noel', nombre: 'Papá Noel', frase: 'Has sido regular. Te traigo regular.', alt: 'de Papá Noel, con traje rojo, gorro, barba blanca y un saco de regalos' },
	{ id: 'fiesta', nombre: 'Fiesta', frase: '¡Feliz 20267! Se nos ha ido la mano.', alt: 'de fiesta, con gorro dorado, gafas de 20267, matasuegras y una copa' },
	{ id: 'resaca', nombre: 'Resaca', frase: 'Más bajito, por favor. Y apaga el sol.', alt: 'de resaca, con una bolsa de hielo en la cabeza, las gafas torcidas y confeti pegado' },
	{ id: 'paje', nombre: 'Paje real', frase: 'He leído tu carta. Qué morro tienes.', alt: 'de paje real, vestido de terciopelo morado, con una lista muy larga y un saco de carbón' },
	{ id: 'santa-eulalia', nombre: 'Santa Eulalia', frase: 'A La Santa se sube andando. Y sin quejarse.', alt: 'de Santa Eulalia, con manto rojo y oro, resplandor dorado, rosas, cruz y libro' },
	{ id: 'gala', nombre: 'De gala', frase: 'Yo ya estoy listo para el 27 de febrero. ¿Y tú?', alt: 'de gala, con chaqueta de lentejuelas doradas y clavel' },
];

export const altTraje = (t: Traje) => `Una rana de juguete ${t.alt}, que te saluda con una mano`;
