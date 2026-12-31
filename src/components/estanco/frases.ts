// Lo que dice el estanquero (la rana del mostrador) según lo que haga el invitado. Cada situación tiene
// varias frases y se elige una al azar, sin repetir la última. Para añadir frases, basta con tocar las listas.

const POR_PRODUCTO: Record<string, string[]> = {
	'marlboro-gold': ['Marlboro Gold. Un clásico, como el trío.', 'El dorado. Hoy vienes con categoría.'],
	'marlboro-crafted': ['Marlboro rojo de toda la vida. Sin complicaciones.'],
	'camel-original': ['Un Camel. Este no falla nunca.'],
	'camel-blue': ['Camel azul. Suavecito para la fiesta.'],
	chesterfield: ['Chesterfield. Muy de señor de bar, me gusta.'],
	winston: ['Winston. Fiel a tu marca, eso es amor.'],
	'lucky-strike': ['Lucky Strike: a ver si la suerte te dura toda la noche.'],
	lm: ['L&M. Bueno, bonito y barato.'],
	ducados: ['Ducados. El de los abuelos de Purias.', 'Ducados: aquí se fuma lo de siempre.'],
	nobel: ['Nobel rojo. Premio Nobel al buen precio.'],
	'nobel-style': ['Nobel Style. Con estilo, como dice el nombre.'],
	'nobel-super-slims': ['Los finitos. Elegancia ante todo.', 'Super Slims: para fumar con el meñique levantado.'],
	'nobel-super-slims-fresh': ['Los finitos de menta. Fresquito para bailar.'],
	'corset-marine': ['Corset: el paquete más bonito de la estantería.'],
	'corset-lilas': ['Corset lila. Ese paquete brilla más que tú en la pista.'],
	'karelia-slims': ['Karelia. Fino y con flores, todo un detalle.'],
	'big-chief': ['Big Chief, el jefe de la fiesta.', '¿Big Chief? Tú sabes lo que te haces.'],
	'silverado-purple': ['Silverado. El chollo del estanco.', 'Dos euros y pico. Así da gusto.'],
	'fortuna-go-50': ['¿50 cigarros? Eso es para la fiesta y la resaca.', 'El paquete familiar. Respeto.'],
	'amber-leaf': ['Amber Leaf. A liar se ha dicho.'],
	'flandria-virginia': ['Flandria. El tabaco de liar de toda la vida.'],
	'ducados-rubio-liar': ['¿La bolsa de 320? Tú vienes a quedarte.', 'Con esa bolsa lías hasta la próxima edición.'],
	'toscanello-giallo': ['Un Toscanello. Qué italiano te has vuelto.'],
	'casino-royale': ['Casino Royale. Y luego lo pierdes todo en la ruleta de la liga.'],
};

const POR_CATEGORIA: Record<string, string[]> = {
	cigarrillos: ['Marchando.', 'Apuntado en la libreta.', 'Buena elección.', 'Eso está hecho.'],
	liar: ['Tabaco de liar: más barato y te entretienes.', 'Trae papel y filtros, que yo no los llevo.'],
	vapers: ['Nube sabor gominola. Mi abuelo no lo entendería.', 'Esto no lleva ni cerilla. Qué tiempos.', 'Un vaper. Y luego lo buscas toda la noche por el sofá.', 'Lleva nicotina igual, eh. Que huela a sandía no la quita.'],
	puros: ['Uy, el señorito se fuma un puro.', 'Un puro para celebrar. Como debe ser.'],
};

const FRASES = {
	bienvenida: ['¿Qué te pongo?', 'Pasa, pasa, que hoy tengo de todo.', 'Aquí no se fía: se reserva y se paga en la fiesta.'],
	segundo: ['¿Dos? Uno para ti y otro para gorronear.', 'Dos, el máximo. Que hay que dejar para los demás.', 'Con dos llegas a las tantas.'],
	maximo: ['Dos por persona, que no soy un almacén.', 'Más no, que luego no queda para nadie.'],
	quitar: ['¿Te lo has pensado mejor? Tus pulmones te lo agradecen.', 'Vale, lo devuelvo a la estantería.', 'Bien hecho, campeón.'],
	vacio: ['¿Ya está? ¿Has venido a mirar?', 'El carrito vacío. Tus pulmones, contentos.'],
	confirmar: ['Apuntado. Te lo llevo a la fiesta.', '¡Hecho! Nos vemos en la fiesta con el dinero.', 'Reserva hecha. Sin pagar no te lo doy, eh.'],
	anular: ['Reserva anulada. Con lo que yo te quería.'],
	cerrado: ['Ya he hecho el pedido. Lo que no reservaste, no lo tengo.'],
	caro: ['Eso sí que es gastar. Te invito a un chicle.'],
	barato: ['Esto es tirar la casa por la ventana… pero al revés.'],
	maquina: ['La máquina sigue funcionando, que conste.', 'Dale fuerte, que se atasca.', 'Te lo has ganado.'],
};

export type Situacion = keyof typeof FRASES;

const ultima = new Map<string, string>();

function elegir(clave: string, lista: string[]) {
	const opciones = lista.length > 1 ? lista.filter((f) => f !== ultima.get(clave)) : lista;
	const frase = opciones[Math.floor(Math.random() * opciones.length)];
	ultima.set(clave, frase);
	return frase;
}

export const frase = (situacion: Situacion) => elegir(situacion, FRASES[situacion]);

/** Lo que dice al meter un producto en el carrito */
export function fraseAlAnadir(p: { slug: string; categoria: string; precio: number; cantidad: number; puesto?: number }) {
	if (p.cantidad >= 2 && Math.random() < 0.6) return frase('segundo');
	if (p.puesto && Math.random() < 0.4) return `El ${p.puesto}º más pedido. Tienes buen gusto.`;
	if (p.precio >= 20) return frase('caro');
	if (p.precio > 0 && p.precio < 3 && Math.random() < 0.5) return frase('barato');
	const propias = POR_PRODUCTO[p.slug];
	if (propias && Math.random() < 0.75) return elegir(p.slug, propias);
	return elegir(p.categoria, POR_CATEGORIA[p.categoria] ?? POR_CATEGORIA.cigarrillos);
}
