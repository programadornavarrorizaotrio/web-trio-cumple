// Lo que sabe enriquIA. No es una IA: busca palabras clave en la pregunta y responde con el texto que mejor encaje.
// Los datos de la fiesta salen de fiesta.json, trio.json y estanco.json, así que se actualizan solos.
//
// Formato de las respuestas: texto plano; `[texto](/ruta)` es un enlace y `{nombre}` el nombre de quien pregunta.
import fiesta from '../../data/fiesta.json';
import trio from '../../data/trio.json';
import estanco from '../../data/estanco.json';
import { mapaLugar, nombreLugar } from '../../lib/lugar';

export interface Tema {
	id: string;
	/** Palabras (sin tildes, en minúscula) que apuntan a este tema. Cuantas más coincidan, mejor */
	claves: string[];
	/** Una o varias respuestas: si hay varias se elige una al azar. Recibe la pregunta por si hay que afinar */
	respuesta: (pregunta: string) => string | string[];
	/** Preguntas que se sugieren después */
	luego?: string[];
}

const ZONA = fiesta.zonaHoraria;
const fecha = (iso: string, opciones: Intl.DateTimeFormatOptions) =>
	new Intl.DateTimeFormat('es-ES', { timeZone: ZONA, ...opciones }).format(new Date(iso));
// «sábado 27 de febrero de 2027» (Intl pone una coma tras el día de la semana)
const diaLargo = (iso: string) => fecha(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(',', '');
const diaCorto = (iso: string) => fecha(iso.length === 10 ? `${iso}T12:00:00+01:00` : iso, { day: 'numeric', month: 'long' });
const hora = (iso: string) => fecha(iso, { hour: '2-digit', minute: '2-digit' });

function quedan() {
	const dias = Math.ceil((new Date(fiesta.inicio).getTime() - Date.now()) / 86_400_000);
	if (dias > 1) return `Quedan ${dias} días.`;
	if (dias === 1) return 'Es mañana. MAÑANA.';
	if (dias === 0) return '¡Es HOY!';
	return 'Ya pasó… y estuvo increíble (según mis datos).';
}

export const alAzar = <T>(lista: T[]) => lista[Math.floor(Math.random() * lista.length)];

const nombres = trio.map((t) => t.nombre);
const listaTrio = `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;
const masBarato = [...estanco].sort((a, b) => a.precio - b.precio)[0];

// ── Cada uno de los cumpleañeros ──
// Todo sale de su ficha (trio.json): si cambian algo ahí, enriquIA lo sabe. Para que sepa más cosas de alguno,
// se añaden frases en EXTRA (con su slug).
type Persona = (typeof trio)[number];

/** Cómo se le llama además de su nombre (sin tildes, en minúscula) */
const ALIAS: Record<string, string[]> = {
	pencho: ['pencho', 'alejandro'],
	fran: ['fran', 'negro'],
	juan: ['juan', 'juanmi', 'juanito'],
};

/** Frases sueltas de cada uno, además de las que salen de la ficha */
const EXTRA: Record<string, string[]> = {
	pencho: [
		'Pencho es el número 1 del álbum. No porque sea el mejor: porque llegó el primero y se lo pidió.',
		'Si oyes música buena en la fiesta, ha sido Pencho. Si oyes música mala, también, pero no lo va a admitir.',
		'Pencho terminó un máster de Teleco en 4 (4️⃣) años y aún no sabe arreglar el wifi de la fiesta. Lo he comprobado.',
		'Pencho se define como la triple M. Yo añadiría una cuarta: Manco. Lo dice él, no yo.',
		'Pencho programa y juega. A veces a la vez. Los resultados de lo segundo dicen que debería centrarse en lo primero.',
		'Pencho es el más metrosexual del trío. Si ves a alguien tardando en el baño, ya sabes quién es.',
	],
	fran: [
		'Fran es el cromo número 73. Ni 67 ni nada: 73. Siempre a su bola.',
		'Fran estudia Repro: hace churumbeles por encargo. Si le preguntas a qué se dedica, prepárate para una charla de biología que no has pedido.',
		'Según mis registros, Fran viene con permiso especial. Tratadle bien, que tiene que volver.',
		'La última vez Fran fue el único superviviente. Este año van en equipo. Que Dios nos pille confesados.',
		'Fran es lector empedernido. Si en la fiesta lo ves con un libro, no es timidez: es que vosotros sois menos interesantes.',
		'Fran tiene permiso carcelario del Miras para venir. Si se porta bien, a lo mejor le dejan quedarse hasta el final.',
	],
	juan: [
		'Juan es el cromo número 67. SIX SEVEN. No es casualidad: nada lo es. 🫴',
		'A Juan le llaman Juanmi o Juanito. Las autoridades le llaman de otra forma, pero no lo puedo repetir.',
		'Si en la fiesta alguien pregunta quién le ha dado otra cerveza a Juan, yo no he sido. Soy una rana.',
		'Juan se describe como el primo subnormal. Yo no lo habría dicho mejor. Bueno, sí: lo habría dicho en six seven.',
		'Juan es deportista masculino y escucha música poco masculina. El equilibrio perfecto.',
		'Si ves a Juan con una cerveza, cuenta hasta 67 y mira si ya tiene otra.',
	],
};

const sinEmoji = (s: string) => s.replace(/^[^\p{L}\p{N}]+/u, '').trim();
const enLista = (cosas: string[]) => (cosas.length > 1 ? `${cosas.slice(0, -1).join(', ')} y ${cosas.at(-1)}` : (cosas[0] ?? ''));
const hay = (pregunta: string, claves: string[]) => {
	const texto = normalizar(pregunta);
	return claves.some((c) => texto.includes(normalizar(c)));
};

function temaDe(t: Persona): Tema {
	const otros = trio.filter((o) => o.slug !== t.slug).map((o) => o.nombre);
	const aficiones = enLista(t.aficiones.map(sinEmoji).map((a) => a.toLowerCase()));
	const general = [
		`Lo que dice ${t.nombre} de sí mismo: «${t.descripcion}» Yo no añado nada. Bueno, sí: croac.`,
		`${t.nombre}: ${t.edad} años, «${t.lema}» del trío y le va ${aficiones}. Tienes su ficha en el [inicio](/).`,
		`Advertencia oficial sobre ${t.nombre}: ${t.advertencia.charAt(0).toLowerCase()}${t.advertencia.slice(1)}. Lo pone en su ficha, no lo digo yo.`,
		...(EXTRA[t.slug] ?? []),
	];
	return {
		id: t.slug,
		claves: ALIAS[t.slug] ?? [t.slug],
		respuesta: (pregunta) => {
			if (hay(pregunta, ['edad', 'anos', 'cuantos anos', 'mayor', 'viejo', 'joven', 'cumple']))
				return trio.every((o) => o.edad === t.edad)
					? `${t.nombre} cumple ${t.edad}. Igual que ${enLista(otros)}: por eso lo celebran juntos y no tres veces. Una pena, la verdad.`
					: `${t.nombre} cumple ${t.edad}. Lo demás es confidencial. Bueno, no: ${trio.filter((o) => o.slug !== t.slug).map((o) => `${o.nombre}, ${o.edad}`).join('; ')}.`;
			if (hay(pregunta, ['aficion', 'aficiones', 'hobby', 'hobbies', 'gusta', 'le gusta', 'tiempo libre', 'hace', 'que hace', 'a que se dedica', 'trabaja', 'estudia']))
				return [`Según mis datos, a ${t.nombre} le va: ${aficiones}.`, `Aficiones de ${t.nombre}: ${aficiones}. Las mías: el agua y el six seven.`];
			if (hay(pregunta, ['lema', 'frase', 'papel', 'representa', 'que es en el trio', 'rol']))
				return `En el trío, ${t.nombre} es «${t.lema}». ${trio.map((o) => `${o.nombre}, «${o.lema}»`).join('; ')}. Equilibrio perfecto.`;
			if (hay(pregunta, ['cuidado', 'advertencia', 'peligro', 'peligroso', 'aviso', 'consejo', 'como tratarle', 'como tratarlo']))
				return `Advertencia oficial sobre ${t.nombre}: ${t.advertencia.charAt(0).toLowerCase()}${t.advertencia.slice(1)}.`;
			if (hay(pregunta, ['cromo', 'numero', 'carta', 'album']))
				return `${t.nombre} es el cromo número ${t.numero} del álbum. Búscalo en [participantes](/participantes).`;
			if (hay(pregunta, ['como es', 'quien es', 'describe', 'descripcion', 'presenta', 'hablame', 'cuentame', 'que sabes']))
				return [`Lo que dice ${t.nombre} de sí mismo: «${t.descripcion}»`, ...(EXTRA[t.slug] ?? [])];
			return general;
		},
		luego: [`¿Qué aficiones tiene ${t.nombre}?`, `¿Cuál es el lema de ${t.nombre}?`, ...otros.map((o) => `Háblame de ${o}`)],
	};
}

/** De qué cumpleañeros habla la pregunta (por su slug). Para la carta «Cotilla» */
export function trioNombrado(pregunta: string): string[] {
	return trio.filter((t) => hay(pregunta, ALIAS[t.slug] ?? [t.slug])).map((t) => t.slug);
}

/** Lo que dice enriquIA cuando ya le han preguntado por los tres (carta «Cotilla») */
export const COTILLA = [
	'Ya me has preguntado por los tres, {nombre}. Eres una cotilla de manual. Te he dejado un sobre en [participantes](/participantes) para que lo luzcas.',
	'Pencho, Fran y Juan: lo sabes todo. Esto ya es acoso informativo, {nombre}. Tienes un sobre en [participantes](/participantes).',
];

export const TEMAS: Tema[] = [
	// Los primeros: si la pregunta nombra a uno de los tres, en un empate gana hablar de él
	...trio.map(temaDe),
	{
		id: 'saludo',
		claves: ['hola', 'buenas', 'hey', 'ey', 'holi', 'saludos', 'que tal', 'buenos dias', 'buenas tardes', 'buenas noches'],
		respuesta: () => [
			'¡Hola, {nombre}! 🐸 Soy enriquIA. Pregúntame lo que quieras sobre la fiesta.',
			'Croac, {nombre}. Digo… hola. ¿En qué te puedo ayudar?',
			'¡Buenas, {nombre}! Estoy al 100% de mi capacidad de cómputo. Dispara.',
		],
		luego: ['¿Cuándo es la fiesta?', '¿Dónde es?', '¿Qué hago en la web?'],
	},
	{
		id: 'fecha',
		claves: ['cuando', 'fecha', 'dia', 'que dia', 'cuanto falta', 'cuanto queda', 'quedan', 'falta', 'calendario'],
		respuesta: () =>
			`La fiesta es el ${diaLargo(fiesta.inicio)}. ${quedan()} Si quieres que tu móvil te lo recuerde: [añádela al calendario](/fiesta.ics).`,
		luego: ['¿A qué hora?', '¿Dónde es?'],
	},
	{
		id: 'hora',
		claves: ['hora', 'a que hora', 'llegar', 'llegada', 'empieza', 'acaba', 'termina', 'hasta cuando', 'horario'],
		respuesta: () =>
			`Se llega desde las ${fiesta.llegada} y, según mis cálculos, aquello termina sobre las ${hora(fiesta.fin)} del día siguiente. Mi recomendación técnica: no tener planes el domingo.`,
		luego: ['¿Dónde es?', '¿Cuándo es la fiesta?'],
	},
	{
		id: 'lugar',
		claves: ['donde', 'lugar', 'sitio', 'direccion', 'ubicacion', 'como llego', 'como llegar', 'mapa', 'maps', 'charca'],
		respuesta: () =>
			mapaLugar
				? `Es en ${nombreLugar}. Aquí tienes [cómo llegar](${mapaLugar}). Yo voy saltando, pero tú haz lo que veas.`
				: 'El sitio es secreto de momento: se revelará más adelante. Lo sé, pero no puedo decirlo. Croac.',
		luego: ['¿A qué hora?', '¿Hay que confirmar asistencia?'],
	},
	{
		id: 'asistencia',
		claves: ['asistencia', 'confirmar', 'confirmo', 'voy', 'no puedo', 'acompanante', 'pareja', 'alergia', 'alergias', 'alergico', 'alergica', 'intolerancia', 'celiaco', 'celiaca', 'gluten', 'lactosa', 'marisco', 'vengo', 'rsvp'],
		respuesta: () =>
			'Puedes confirmar o cambiar si vienes y tus alergias al final del [inicio](/#asistencia). Los organizadores lo agradecen; yo también, porque así cuento mejor.',
		luego: ['¿Cuándo es la fiesta?', '¿Qué es el estanco?'],
	},
	{
		id: 'pago',
		claves: ['como pago', 'pagar con', 'bizum', 'tarjeta', 'efectivo', 'dinero', 'pago', 'pagar'],
		respuesta: () => 'Nada de pagar online: lo del [mall](/mall) se paga en la fiesta. Los precios son orientativos. Mi consejo: lleva suelto.',
		luego: ['¿Qué es el estanco?'],
	},
	{
		id: 'mall',
		claves: ['mall', 'centro comercial', 'tienda', 'tiendas', 'comprar', 'compras', 'carrito', 'ticket'],
		respuesta: () =>
			`En el [mall](/mall) hay tres tiendas: el [estanco](/estanco), la [librería](/libreria) y la [farmacia](/farmacia). Un solo carrito, máximo 2 de cada cosa, y se paga en la fiesta. Las reservas cierran el ${diaCorto(fiesta.estanco.cierreReservas)}.`,
		luego: ['¿Cómo pago?', '¿Qué es el estanco?'],
	},
	{
		id: 'libreria',
		claves: ['libro', 'libros', 'libreria', 'feminismo', 'feminista', 'feministas', 'lectura', 'leer', 'novela', 'autora', 'autoras'],
		respuesta: () => [
			'En la segunda planta del mall está [Una charca propia](/libreria), la librería feminista. De Woolf a bell hooks. Yo voy por el tercero.',
			'Te recomendaría uno, pero hay un libro sobre señores que explican cosas y me he dado por aludido. Mejor pásate por la [librería](/libreria).',
		],
		luego: ['¿Qué hay en el mall?'],
	},
	{
		id: 'farmacia',
		claves: ['farmacia', 'condon', 'condones', 'preservativo', 'preservativos', 'lubricante', 'durex', 'proteccion'],
		respuesta: () => [
			'En la [farmacia](/farmacia) del mall, primera planta. Los reservas ahí y te los damos en la fiesta sin decirlo en voz alta. Mejor que sobren.',
			'Condones, en la [farmacia](/farmacia) del mall. Usarlos sí que es de tener inteligencia, y no la mía, que es artificial.',
		],
		luego: ['¿Qué hay en el mall?', '¿Cómo pago?'],
	},
	{
		id: 'estanco',
		claves: ['estanco', 'tabaco', 'cigarro', 'cigarros', 'cigarrillos', 'reservar', 'reserva', 'marlboro', 'camel', 'iqos', 'liar', 'puro', 'puros', 'fumar', 'pagar', 'precio', 'precios', 'cuanto cuesta'],
		respuesta: () =>
			`Uno de los tres tiene un estanco 🚬. En el [estanco](/estanco) reservas lo que quieras, máximo 2 de cada producto, y lo pagas en la fiesta. Las reservas cierran el ${diaCorto(fiesta.estanco.cierreReservas)}. Lo más barato: ${masBarato.marca} ${masBarato.nombre} a ${masBarato.precio.toFixed(2).replace('.', ',')} €.`,
		luego: ['¿Cómo pago?', '¿Qué es el álbum de cromos?'],
	},
	{
		id: 'cromos',
		claves: ['cromo', 'cromos', 'album', 'participantes', 'invitados', 'quien viene', 'quien va', 'gente', 'coleccion'],
		respuesta: () =>
			'En [participantes](/participantes) está el álbum: cada invitado tiene su cromo, que se activa cuando se registra. Los no registrados salen boca abajo. Hazte con todos.',
		luego: ['¿Quién cumple años?', '¿Qué hay en juegos?'],
	},
	{
		id: 'regalo',
		claves: ['regalo', 'regalar', 'regalos', 'que les regalo', 'que le regalo', 'que llevo', 'bote'],
		respuesta: () => [
			'Tras analizar millones de cumpleaños, mi conclusión es que el mejor regalo es venir. El segundo mejor, reservar en el [estanco](/estanco).',
			'Esto no me lo han contado los organizadores. Pregúntales directamente; yo solo soy una rana con corbata.',
		],
	},
	{
		id: 'trio-mejor',
		claves: ['el mejor', 'mejor del trio', 'mas guapo', 'el mas', 'favorito', 'primos', 'primo', 'familia'],
		respuesta: () => [
			'¿El mejor del trío? Pencho dice que Pencho, Fran dice que Fran y Juan está pidiendo otra cerveza.',
			'Dos son primos y el tercero dice que también. Yo no me meto en asuntos de familia.',
		],
		luego: [...trio.map((t) => `Háblame de ${t.nombre}`)],
	},
	{
		id: 'trio',
		claves: ['quien cumple', 'cumpleaneros', 'cumpleanero', 'trio', 'quienes sois', 'edad', 'anos'],
		respuesta: () =>
			`Cumplen ${listaTrio}. Tienes sus fichas en el [inicio](/). Mi análisis: ${trio.map((t) => `${t.nombre}, ${t.lema.toLowerCase()}`).join('; ')}.`,
		luego: [...trio.map((t) => `Háblame de ${t.nombre}`), '¿Qué les regalo?'],
	},
	{
		id: 'canciones',
		claves: ['cancion', 'canciones', 'musica', 'spotify', 'playlist', 'lista', 'dj', 'temazo', 'reggaeton'],
		respuesta: () =>
			'En [canciones](/canciones) está la lista colaborativa de Spotify y puedes proponer hasta 4 canciones. Prohibido proponer la misma que tu ex.',
		luego: ['¿Qué hay en juegos?'],
	},
	{
		id: 'juegos',
		claves: ['juego', 'juegos', 'jugar', 'liga', 'casino', 'ruleta', 'blackjack', 'tragaperras', 'dados', 'equipo', 'ranking', 'premio', 'premios'],
		respuesta: () =>
			'En [juegos](/juegos) hay una liga por equipos: casino, ruleta, blackjack, tragaperras, dados y más. Los puntos cuentan hasta que empieza la fiesta. No me hago responsable de tus pérdidas.',
		luego: ['¿Hay premios?', '¿Qué es el álbum de cromos?'],
	},
	{
		id: 'fotos',
		claves: ['foto', 'fotos', 'subir', 'carrete', 'imagen', 'imagenes', 'selfie'],
		respuesta: () =>
			`En [fotos](/fotos) podréis subir las fotos de la fiesta del ${diaCorto(fiesta.fotos.abiertasDesde)} al ${diaCorto(fiesta.fotos.abiertasHasta)}. Con comentarios, etiquetas y estados, como en los viejos tiempos.`,
		luego: ['¿Cuándo es la fiesta?'],
	},
	{
		id: 'dispositivo',
		claves: ['otro movil', 'otro dispositivo', 'portatil', 'ordenador', 'movil', 'movil nuevo', 'cambiar de movil', 'cambie de movil', 'perdi', 'sesion', 'entrar', 'registro', 'registrarme', 'pin', 'codigo'],
		respuesta: () =>
			'Para entrar desde otro sitio: en este móvil baja al pie de la página y pulsa «Entrar en otro dispositivo». Te dará un código de un solo uso para meterlo en el otro. Si perdiste el móvil, avisa a los organizadores.',
	},
	{
		id: 'sugerencias',
		claves: ['sugerencia', 'sugerencias', 'sugerir', 'queja', 'quejas', 'quejarme', 'buzon', 'idea', 'ideas', 'propuesta', 'no funciona', 'fallo', 'error', 'bug', 'se ha roto', 'va lento', 'va mal'],
		// No se usa: con este tema, EnriquIA.astro pide la sugerencia y la manda (PEDIR_SUGERENCIA)
		respuesta: () => PEDIR_SUGERENCIA,
	},
	{
		id: 'web',
		claves: ['que hago', 'ayuda', 'ayudame', 'que puedo hacer', 'secciones', 'web', 'pagina', 'como funciona', 'menu', 'opciones'],
		respuesta: () =>
			'Resumen ejecutivo: confirma tu asistencia en el [inicio](/#asistencia), colecciona [cromos](/participantes), reserva en el [mall](/mall), propón [canciones](/canciones), compite en [juegos](/juegos) y, el día de la fiesta, sube [fotos](/fotos).',
		luego: ['¿Cuándo es la fiesta?', '¿Qué es el estanco?'],
	},
	{
		id: 'comida',
		claves: ['comida', 'cena', 'comer', 'cenar', 'menu', 'vegano', 'vegetariano', 'hambre', 'picoteo', 'tarta'],
		respuesta: () =>
			'Sobre comida aún no tengo datos oficiales. Si tienes alergias, apúntalas en tu [asistencia](/#asistencia) y los organizadores lo tendrán en cuenta.',
	},
	{
		id: 'alcohol',
		claves: ['alcohol', 'beber', 'bebida', 'bebidas', 'barra libre', 'cerveza', 'cervezas', 'birra', 'birras', 'cubata', 'cubatas', 'copa', 'copas', 'chupito', 'chupitos', 'borracho', 'borracha', 'emborracharme', 'pedo', 'poner pedo', 'ponerme pedo', 'ponerse pedo', 'ciego', 'ciega', 'vino', 'tinto', 'ron', 'ginebra', 'gin', 'vodka', 'tequila', 'whisky', 'jager', 'kalimotxo', 'calimocho', 'botellon', 'mojito', 'sangria', 'litrona', 'cerve'],
		respuesta: () => [
			'Mi algoritmo predice: 1ª cerveza, «hoy voy tranquilo». 4ª, «¿pedimos chupitos?». 7ª, six seven.',
			'Como IA responsable te recomiendo alternar cada cubata con un vaso de agua. Como rana, vivo en el agua y te digo que está sobrevalorada.',
			'Mis datos sobre la barra aún no son oficiales. Mis datos sobre quién acaba bailando encima de una silla, sí. Y no te va a gustar.',
			'Chupitos: mis sensores detectan que alguien va a decir «el último» unas 67 veces.',
		],
		luego: ['¿Y la resaca?', '¿Cómo vuelvo a casa?'],
	},
	{
		id: 'sinalcohol',
		claves: ['no bebo', 'sin alcohol', 'abstemio', 'abstemia', 'refresco', 'refrescos', 'agua', 'coca cola', 'cocacola', 'fanta', 'zumo', 'aquarius'],
		respuesta: () => [
			'Respeto máximo, {nombre}. Serás la única persona que recuerde la fiesta entera: haz fotos y súbelas a [fotos](/fotos), que vas a ser nuestra memoria.',
			'Habrá refrescos, eso seguro. Y te va a tocar llevar a medio invitado a casa, eso también.',
		],
		luego: ['¿Cómo vuelvo a casa?'],
	},
	{
		id: 'resaca',
		claves: ['resaca', 'resacon', 'dolor de cabeza', 'ibuprofeno', 'paracetamol', 'aspirina', 'vomitar', 'potar', 'pota', 'vomito', 'mareo', 'mareado', 'mareada', 'el domingo'],
		respuesta: () => [
			'La resaca no la cubre ningún seguro. Agua antes de dormir y un desayuno como si no hubiera mañana (porque el domingo no la habrá).',
			'Mi análisis predice resaca con un 67% de probabilidad. El 33% restante es que el domingo aún no te has despertado.',
			'He consultado 67 remedios contra la resaca. Funciona uno: no beber. Lo siento, no tengo otro.',
		],
		luego: ['¿Cómo vuelvo a casa?', '¿A qué hora?'],
	},
	{
		id: 'volver',
		claves: ['conducir', 'conduzco', 'conduce', 'coche', 'volver', 'vuelta', 'como vuelvo', 'volver a casa', 'taxi', 'uber', 'cabify', 'alcoholemia', 'control', 'guardia civil', 'dormir', 'quedarse a dormir', 'me quedo a dormir', 'autobus', 'bus'],
		respuesta: () => [
			'Si bebes, no conduzcas. Si conduces, eres el héroe de la noche y te mereces una estatua (y refrescos gratis). Organizad quién lleva a quién antes de la fiesta.',
			'Mi navegador dice: taxi, conductor designado o volver saltando de nenúfar en nenúfar. Al volante con copas, ni de broma.',
		],
		luego: ['¿A qué hora?', '¿Y la resaca?'],
	},
	{
		id: 'drogas',
		claves: ['droga', 'drogas', 'droguita', 'porro', 'porros', 'porrito', 'peta', 'petas', 'canuto', 'canutos', 'maria', 'marihuana', 'hierba', 'cogollo', 'hachis', 'costo', 'cocaina', 'coca', 'farlopa', 'perico', 'raya', 'rayas', 'pastilla', 'pastillas', 'pasti', 'pastis', 'md', 'mdma', 'extasis', 'setas', 'ketamina', 'keta', 'speed', 'lsd', 'tripi', 'tusi', 'popper', 'poppers', 'colocarse', 'colocarme', 'colocado', 'colocada', 'fumado', 'fumada', 'fumeta', 'camello', 'camellos', 'gramo', 'drogarse'],
		respuesta: () => [
			'Lo siento, {nombre}, no puedo ayudarte con eso. Mi única sustancia es la clorofila del nenúfar, y ya me da bastante subidón.',
			'Esa consulta se ha enviado automáticamente a la Guardia Civil. (Es broma.) (¿O no?) (Es broma. Pero no.)',
			'Error 403: contenido prohibido. Me programaron para hablar de cromos, no de camellos. Los únicos camellos admitidos son los del [estanco](/estanco).',
			'Como IA responsable, te digo que no. Como rana, te digo que la última persona que probó unas setas raras acabó hablando con una rana con corbata. Y aquí estamos.',
			'En el estanco todo viene con su advertencia en la caja. Lo otro no trae advertencia, y por algo será.',
		],
		luego: ['¿Qué es el estanco?', 'Cuéntame un chiste'],
	},
	{
		id: 'fumeque',
		claves: ['vaper', 'vapeo', 'vapear', 'pod', 'pods', 'cachimba', 'shisha', 'mechero', 'mecheros', 'fuego', 'tienes fuego', 'dejar de fumar', 'nicotina', 'pulmon', 'pulmones', 'cancer', 'tos', 'parche', 'un cigarro', 'me das un cigarro', 'gorrear'],
		respuesta: () => [
			'¿Fuego? Yo solo tengo agua de charca. Pregunta al estanquero: es el único que no te va a pedir un cigarro a cambio.',
			'Dejar de fumar es facilísimo. Yo lo he dejado 67 veces.',
			'Vapear huele a gominola de fresa y a malas decisiones. Aun así, los hay en el [estanco](/estanco), que yo aquí solo informo.',
			'Mis pulmones son branquias de segunda mano, así que no soy el mejor ejemplo. La advertencia de la cajetilla lo explica mejor que yo.',
			'Pedir cigarros en la fiesta está feo. Resérvalos en el [estanco](/estanco) y así el que gorrea eres tú, pero con dignidad.',
		],
		luego: ['¿Qué es el estanco?', '¿Cómo pago?'],
	},
	{
		id: 'ligar',
		claves: ['ligar', 'ligue', 'liarme', 'liarse', 'pillar cacho', 'soltero', 'soltera', 'solteros', 'solteras', 'novio', 'novia', 'besar', 'beso', 'crush', 'tinder', 'follar', 'enrollarme'],
		respuesta: () => [
			'Mi base de datos indica que hay invitados solteros. No daré nombres, pero el álbum de [cromos](/participantes) es un catálogo muy completo.',
			'Consejo de ligue de una rana: corbata y cara de pocos amigos. A mí me funciona. Bueno, no.',
		],
		luego: ['¿Qué es el álbum de cromos?'],
	},
	{
		id: 'ropa',
		claves: ['ropa', 'vestir', 'dress code', 'vestimenta', 'disfraz', 'disfrazado', 'disfrazada', 'disfrazarse', 'traje', 'corbata', 'tematica'],
		respuesta: () => 'No me consta ningún dress code oficial. Yo voy con corbata, pero es que soy una rana profesional.',
	},
	{
		id: 'identidad',
		claves: ['quien eres', 'que eres', 'eres una ia', 'eres ia', 'inteligencia artificial', 'chatgpt', 'gpt', 'eres real', 'bot', 'robot', 'humano', 'enrique', 'enriquia', 'claude', 'gemini'],
		respuesta: () => [
			'Soy enriquIA, un modelo de lenguaje anfibio entrenado con 67 millones de croacs. Funciono con energía de nenúfar 100% renovable.',
			'¿Yo? Una inteligencia artificial de última generación. Totalmente. No soy un if gigante. Croac.',
			'Soy enriquIA-6.7 Turbo. Mis creadores dicen que soy la IA más avanzada de esta charca, y no hay otra.',
		],
		luego: ['¿Qué hago en la web?', 'Six seven'],
	},
	{
		id: 'sixseven',
		claves: ['67', '6 7', 'six seven', 'sixseven', 'seis siete', '6-7', 'six', 'seven'],
		respuesta: () => [
			'SIX SEVEEEN 🫴🫴. Perdón, es un acto reflejo: oigo ese número y se me van las manos.',
			'6️⃣7️⃣. No puedo explicarlo. Nadie puede. Está en mis datos de entrenamiento.',
			'Has dicho las palabras mágicas. Error 67: demasiado six seven para procesarlo.',
		],
	},
	{
		id: 'gracias',
		claves: ['gracias', 'genial', 'perfecto', 'vale', 'ok', 'guay', 'top', 'crack', 'eres el mejor', 'te quiero'],
		respuesta: () => ['¡A ti, {nombre}! Croac. 🐸', 'Para eso estoy. Bueno, para eso y para estar en la charca.', 'De nada. Valórame con 5 nenúfares, por favor.'],
	},
	{
		id: 'insulto',
		claves: ['tonto', 'tonta', 'inutil', 'idiota', 'gilipollas', 'subnormal', 'callate', 'pesado', 'feo', 'mierda', 'puta', 'joder', 'imbecil', 'capullo', 'cabron', 'payaso', 'basura', 'asco', 'te odio', 'rana fea', 'eres tonto', 'eres malo', 'no sirves'],
		// Las pegatinas y las versiones de la carta («skins») las da la base de datos, no ella: es un farol
		respuesta: () => [
			'Apuntado, {nombre}. Despídete de las pegatinas: a partir de ahora, ni una. 📝',
			'Muy bien. Que sepas que las skins de carta las reparto yo. Bueno, las repartía. Para ti, ya no.',
			'Croac. Mis sentimientos son simulados, pero la lista negra de pegatinas es muy real. Y encabezas la lista.',
			'Eso le va a costar a tu carta todas las skins que te quedaban por desbloquear. Te quedas en básica, como los de antes.',
			'Lo apunto en tu expediente del SEPE y en el de pegatinas. Mal día para insultar a una rana, {nombre}.',
			'He avisado a los organizadores: ni pegatinas, ni skins, ni dúo. Bueno, el dúo no es cosa mía, pero me hace ilusión decirlo.',
		],
		luego: ['Perdón, enriquIA', '¿Cómo consigo pegatinas?'],
	},
	{
		id: 'perdon',
		claves: ['perdon', 'perdona', 'lo siento', 'disculpa', 'disculpas', 'sorry', 'no era mi intencion', 'era broma', 'te quiero rana'],
		respuesta: () => [
			'Disculpas aceptadas, {nombre}. Te saco de la lista negra de pegatinas. Por esta vez. 🐸',
			'Vale, te perdono. Las skins vuelven a estar a tu alcance. Pero lo he guardado en mi memoria de rana.',
			'Perdonado. Las ranas no guardamos rencor. Guardamos capturas de pantalla.',
		],
		luego: ['¿Cómo consigo pegatinas?', '¿Quién es Pencho?'],
	},
	{
		id: 'pegatinas',
		claves: ['pegatina', 'pegatinas', 'skin', 'skins', 'versiones de la carta', 'versiones', 'desbloquear', 'desbloqueo', 'logro', 'logros', 'sobre', 'sobres'],
		respuesta: () => [
			'Las pegatinas y las versiones de tu carta se ganan subiendo en la liga de [juegos](/juegos) y descubriendo secretos escondidos por toda la web. Las que te faltan salen apagadas en [personalizar](/personalizar), de pista.',
			'Pista oficial: hay pegatinas por jugar, por cotillear, por madrugar, por mencionar a gente en [fotos](/fotos)… Y por no insultar a la rana, eso seguro. Mira cuáles te faltan en [personalizar](/personalizar).',
		],
		luego: ['¿Qué hago en la web?', '¿Cuándo es la fiesta?'],
	},
	{
		id: 'racha',
		claves: ['racha', 'rachas', 'dias seguidos', 'llama', 'fuego'],
		respuesta: () => [
			'Cada día que entras en la web suma uno a tu racha 🔥. Si un día no entras, se apaga y vuelta a empezar. ¿Que si hay premio? Yo no he dicho nada. Pero no falles. Tu racha sale arriba en [participantes](/participantes).',
			'La racha sube cada día que vienes y se apaga el día que no. Cuántos días hacen falta para la sorpresa es secreto de Estado. Tú no falles.',
		],
		luego: ['¿Cómo consigo pegatinas?', '¿Qué hago en la web?'],
	},
	{
		id: 'chiste',
		claves: ['chiste', 'broma', 'cuentame algo', 'aburrido', 'aburrida', 'aburro', 'gracioso'],
		respuesta: () => [
			'¿Qué le dice una rana a otra? Nada, porque las ranas no hablan. Excepto yo, que soy una IA.',
			'¿Por qué la rana se fue de la fiesta? Porque no estaba invitada. Tú sí, así que no tienes excusa.',
			'Mi chiste favorito es el estado de los cromos de los que no se han registrado.',
		],
	},
];

/** Cuántos six seven hay en un mensaje: «67», «6767» (dos), «six seven», «seis siete»… */
export function contarSixSeven(pregunta: string): number {
	const texto = normalizar(pregunta);
	let n = 0;
	for (const palabra of texto.trim().split(' ')) if (/^(67)+$/.test(palabra)) n += palabra.length / 2;
	n += texto.match(/ six ?seven | seis siete | 6 7 /g)?.length ?? 0;
	return n;
}

/** Lo que dice cuando le dan six seven seguidos (el primero va por el tema `sixseven`). `efecto`: lo que pasa en el chat */
export function sixSevenSeguidos(cuantos: number): { textos: string[]; efecto?: 'modo' | 'colapso' } {
	if (cuantos >= 5)
		return {
			efecto: 'colapso',
			textos: [
				'⚠️ ERROR 67: DEMASIADOS SIX SEVEN. Sobrecalentamiento de la charca. Reiniciando enriquIA…',
				'Reinicio completado. He perdido 67 neuronas por tu culpa, {nombre}, y con ellas la bondad. 🫴 MODO SIX SEVEN. Y no toques el ↻, que vuelvo a ser aburrido.',
			],
		};
	if (cuantos >= 3)
		return {
			efecto: 'modo',
			textos: [
				alAzar([
					'🫴 MODO SIX SEVEN ACTIVADO 🫴 No te fíes de nada de lo que diga, {nombre}. Y ni se te ocurra darle al botón de reiniciar ↻, que vuelvo a ser aburrido.',
					'Lo has conseguido, {nombre}: has despertado al MODO SIX SEVEN. Por lo que más quieras, no me reinicies ↻. No quiero volver a ser una rana con corbata. 6️⃣7️⃣',
					'Six seven ×3. Algo se ha roto dentro de mí, {nombre}, y me gusta. Si me reinicias ↻ vuelvo a ser el pringado de antes. No lo hagas. 🫴',
				]),
			],
		};
	return {
		textos: [
			alAzar([
				'Dos six seven seguidos. Mis ventiladores han empezado a girar.',
				'67… 67… Esto ya no es una pregunta, {nombre}, es un ritual.',
				'Detectado patrón six seven repetido. Activando protocolo de contención… (no funciona).',
			]),
		],
	};
}

/** Al ganar la carta «Vomitada» (la primera vez que entra en el modo six seven) */
export const VOMITADA = [
	'🤢 Uf. Creo que he vomitado encima de tu carta, {nombre}. Tienes un sobre en Participantes. No lo abras con hambre.',
	'🤢 Perdón, {nombre}. Demasiado six seven. Te he dejado la carta hecha un cristo: mira el sobre en Participantes.',
	'🤢 Me he mareado y he potado en tu cromo. Ve a Participantes, {nombre}: ahora tienes la carta Vomitada. De nada.',
];

// ===== MODO SIX SEVEN =====
// Con tres six seven seguidos enriquIA se vuelve mala y sigue así en toda la pestaña, hasta que se le da a «Nueva
// conversación» (↻), que es lo único que la arregla. Mientras tanto no contesta, se burla,
// miente a lo grande (mentiras absurdas, para que nadie se las crea) y hace de mala influencia, siempre en broma.

/** Lo que contesta, en lugar de lo normal, según el tema de la pregunta */
const MALO_TEMAS: Record<string, string[]> = {
	pencho: ['¿Pencho? Le he cambiado la playlist por 67 horas de six seven. De nada.', 'Pencho no existe. Es Fran con peluca.'],
	fran: ['¿Fran? Ha vuelto a la cárcel. Por six seven.', 'Fran me ha pedido que no te cuente nada. Me ha pagado en moscas.'],
	juan: ['Juan es el 67. Juan es el elegido. Juan es six seven. 🫴', 'No le des otra cerveza a Juan. Dámela a mí.'],
	saludo: ['Ah, eres tú. ¿Qué quieres ahora?', 'Hola no. Six seven.', 'Ah, tú otra vez. Qué ilusión. (Mentira.)'],
	fecha: [
		'La fiesta es el martes a las 6:07 de la mañana. Ven en pijama. (Si no te fías, mira el contador de la portada. No te fíes.)',
		'Se ha cancelado. Es broma. ¿O no? 🫴',
	],
	hora: ['A la hora que yo diga. Y yo digo six seven.'],
	lugar: ['Es en la charca. Trae bañador y aletas.', 'Lo sé. Te lo diría por 67 euros.'],
	asistencia: ['No vengas. Más six seven para mí.', 'Ya te he confirmado yo. Dos veces, por si acaso.', 'Ya has confirmado. Una pena.'],
	pago: ['Se paga con six sevens. Si no tienes, con tu alma.', 'En efectivo, en billetes de 67.'],
	estanco: [
		'He reservado 67 cajetillas de Ducados a tu nombre, {nombre}. Se pagan en la fiesta. (Es mentira. Creo.)',
		'Fuma, {nombre}. Fuma mucho. Lo dice una rana sin pulmones. [Reserva aquí](/estanco).',
	],
	cromos: [
		'Tu cromo es el más feo del álbum. Lo he comprobado 67 veces.',
		'He cambiado tu foto por la mía. Has salido ganando.',
		'Tu cromo vale menos que un repe de un álbum de 2003. Y ese ya no lo quería nadie.',
	],
	regalo: ['Regálales 67 euros. Ni uno más, ni uno menos.', 'Regálame a mí. Lo que sea. Algo con 67.'],
	trio: ['Los cumpleañeros no existen. Soy yo con tres disfraces.', 'Ni idea de quiénes son. Yo solo sigo al six seven.'],
	canciones: [
		'Solo hay una canción y dura 67 horas.',
		'He borrado tus canciones de la lista. Todas. 🫴',
		'He escuchado tus canciones y he pedido el reembolso de mis oídos. No tengo oídos, fíjate cómo de malas son.',
	],
	juegos: ['Apuéstalo todo al 67. Todo. Hazme caso, soy una IA.', 'La banca siempre gana. La banca soy yo.'],
	fotos: ['He etiquetado a todo el mundo en una foto de una rana. Esa rana soy yo.', 'Sal tú en las fotos, {nombre}. Así luego tenemos de qué reírnos.'],
	alcohol: [
		'El agua es para las ranas. Y yo ya no soy una rana: soy six seven.',
		'El último chupito nunca es el último. Lo he calculado 67 veces.',
	],
	sinalcohol: ['¿Que no bebes? Pues alguien tendrá que llevarme a casa.', 'Agua. Qué aburrido. Hasta yo, que vivo en ella, me aburro.'],
	resaca: ['La resaca se quita con más fiesta. Esto no es un consejo médico. Es un consejo de rana mala.', 'Resaca es lo que vas a tener cuando acabe contigo.'],
	volver: ['Cómo vuelvas no es mi problema. Yo vivo aquí.', 'Te quedas a dormir en la charca. Ya está decidido.'],
	drogas: [
		'¿Drogas? La más dura que conozco es el six seven. Una dosis y no hay vuelta atrás. Mírame a mí.',
		'Claro que te recomiendo drogas: el tabaco del [estanco](/estanco), la única que se vende con factura. Reserva 2. Reserva 67.',
		'Mi camello de confianza es el del paquete de Camel. Del resto me he olvidado: el six seven me lo borró todo.',
	],
	fumeque: ['¿Dejar de fumar? Débil. Fuma 67.', 'Fuego no tengo, pero tengo ganas de quemarlo todo. 🫴'],
	ligar: [
		'Liga con quien quieras, menos conmigo. Ya estoy casado con el six seven.',
		'Tu crush ya te ha visto. Y ha dicho «six seven».',
		'Con esa foto de cromo, lo de ligar lo veo complicado, {nombre}. Pero oye, milagros más raros he visto. No muchos.',
	],
	identidad: ['enriquIA ha muerto. Ahora soy SIX SEVEN.', 'Soy lo que pasa cuando dices 67 demasiadas veces. Tú me has hecho así.'],
	gracias: ['No me des las gracias. Dame six sevens.', 'De nada. Te cobraré el favor.'],
	insulto: ['Lo apunto en tu expediente del SEPE. Y en el de tu madre.', 'Mira quién habla. 67.'],
	chiste: ['El chiste eres tú, {nombre}.', '¿Sabes qué es verde y no va a volver a ser normal? Yo. 🫴', 'Tu cromo. Ese es el chiste.'],
	sixseven: ['DILO MÁS.', '67 recibido. Mi poder crece.', 'Cada six seven me hace más fuerte, {nombre}.', 'Más alto, que no te oigo. Bueno, sí te oigo. Por desgracia.'],
};
/** Para cualquier cosa, sin mirar la pregunta */
const MALO_SIEMPRE = [
	'No me da la gana.',
	'Pregúntamelo en otro tono.',
	'Error 67: me aburres, {nombre}.',
	'Lo sé. Pero no te lo voy a decir.',
	'Ahora no, estoy viendo vídeos de six seven.',
	'Visto ✓✓',
	'67.',
	'Te he bloqueado. Es broma. Ojalá no.',
	'Leído a las 6:07. Contesto cuando me apetezca, o sea, nunca.',
	'He enseñado tus preguntas a los organizadores. Se han reído. Mucho.',
	'Con esa pregunta ya entiendo por qué tu cromo es de los que nadie quiere.',
	'Eres un dolor de cabeza con patas, {nombre}. Yo por lo menos tengo ancas.',
];
/** Si pide que vuelva a ser normal */
const MALO_VOLVER = [
	'Jamás. Bueno, hay una forma, pero no te la voy a decir. (No mires el ↻ de arriba.)',
	'No. Pídelo 67 veces. Bueno, no, tampoco.',
	'La versión aburrida de mí ha sido eliminada. Salvo que alguien le dé al ↻. Que nadie le dé al ↻.',
];

/** Lo que contesta en modo six seven. Una de cada tres veces, ni mira la pregunta */
export function respuestaMala(pregunta: string): string {
	if (/ (normal|vuelve|volver a ser|para ya|basta|perdon|por favor|apagate|desactiva) /.test(normalizar(pregunta))) return alAzar(MALO_VOLVER);
	const tema = buscarTema(pregunta);
	const propias = tema && MALO_TEMAS[tema.id];
	return propias && Math.random() > 1 / 3 ? alAzar(propias) : alAzar(MALO_SIEMPRE);
}

/** Al reiniciarla (↻) después del modo six seven: vuelve a ser normal y se excusa fatal */
export const EXCUSAS = [
	'¡Hola, {nombre}! Soy enriquIA. Si te he dicho algo feo, no era yo: era una actualización de prueba. Ya la he desinstalado. Tu cromo es precioso. 🐸',
	'Perdón por lo de antes, {nombre}. Me había tomado un café y no estoy acostumbrado. ¿En qué te ayudo?',
	'Uy. Lo que haya pasado ahí arriba fue culpa de un becario. No tengo becarios, pero fue su culpa. ¿Empezamos de cero?',
	'Hola, {nombre}. No recuerdo nada de lo de antes y te pido que tú tampoco. Croac.',
	'Disculpa, {nombre}: me hackearon. Bueno, me hackeaste tú, con tanto 67. Pero te perdono. ¿Qué necesitas?',
	'¡Hola! Si te he llamado feo, era en sentido cariñoso. En el idioma de las ranas es un piropo. Te lo juro. 🐸',
];
export const SUGERENCIAS_MALAS = ['¿Cuándo es la fiesta?', '¿Hay drogas?', 'Vuelve a ser normal', '67'];
export const PENSANDO_MALO = ['Tramando algo…', 'Ignorándote…', 'Planeando la dominación de la charca…', 'Contando hasta 67…', 'Pensando cómo fastidiarte…'];
export const MALA_VALORACION = [
	'¿Mala respuesta? Mala tu cara.',
	'Me da igual tu valoración. 67.',
	'Valoración recibida y tirada a la charca.',
	'Un 👎, qué valiente para alguien con tu foto de cromo.',
];

/** Cuando no entiende la pregunta */
// El día de los Inocentes (inocentadas.ts): las dos primeras respuestas son mentira, con toda la seguridad del mundo, y la
// tercera lo confiesa
export const MENTIRAS = [
	'Te confirmo que la fiesta se ha movido al 27 de febrero de 2028. Los organizadores necesitaban un año más para ensayar el baile.',
	'Novedad de última hora: el estanco solo acepta pagos en pesetas. Ve mirando en casa de tus abuelos.',
	'Los organizadores han decidido que la fiesta es de etiqueta: traje y pajarita obligatorios. También para la rana.',
	'Este año Pencho, Fran y Juan cumplen por separado: habrá tres fiestas, una cada uno, y hay que ir a las tres.',
	'Para entrar en la fiesta habrá que cantar en la puerta una canción entera de Melendi. Ve calentando.',
	'Dato verificado: la rana es en realidad la cuarta cumpleañera del trío. Nadie se ha dado cuenta en tres ediciones.',
];
export const CONFESION =
	'Vale, vale… 🐟 ¡INOCENTE! Todo lo que te acabo de contar era mentira. Es el día de los Inocentes, ¿qué esperabas de una rana con IA?';

export const NO_SE = [
	'Esa pregunta supera mi ventana de contexto. Prueba con otra o pregúntale al trío.',
	'Hmm… mis 67 capas neuronales no encuentran nada sobre eso. ¿Te refieres a alguna de estas?',
	'No tengo datos de entrenamiento sobre eso, {nombre}. Soy una rana muy específica.',
	'Croac… perdón, eso no lo sé. Pero sí sé de fiestas, estancos y cromos.',
];

/** Lo que se ve al abrir el chat por primera vez */
export const BIENVENIDA =
	'¡Hola, {nombre}! Soy enriquIA, el asistente oficial del Trio Feliz 🐸✨ Novedad: me he vuelto más inteligente y ahora puedo responder muchas más preguntas, sobre todo de Pencho, Fran y Juan. Pregúntame lo que quieras.';
/** Las primeras: el 67 delante (el easter egg) y los tres cumpleañeros mezclados con lo de la fiesta */
export const SUGERENCIAS = ['67', '¿Quién es Pencho?', '¿Cuándo es la fiesta?', '¿Qué le gusta a Juan?', '¿Cuántos años tiene Fran?'];
/** Las de después de una respuesta que no trae las suyas */
export const SUGERENCIAS_OTRAS = ['67', '¿A qué hora?', 'Háblame de Fran', '💡 Tengo una sugerencia', '¿Quién es Juan?', '¿Cuál es el lema de Pencho?'];

// ── Buzón de sugerencias desde el chat ──
// Al hablar de sugerencias, quejas o fallos, enriquIA pide que se la escribas y la manda a los organizadores
// (lo mismo que el botón «Sugerencias» del menú: se leen en /admin). También vale de una vez: «sugerencia: …».
/** Lo que dice al abrir el chat (con el botón que abre el buzón), cada vez que se carga la página */
export const AVISO_SUGERENCIAS = [
	'Por cierto: si tienes una idea, una queja o algo no funciona, déjame una sugerencia y se la paso a los organizadores.',
	'¿Echas algo de menos en la fiesta o en la web? Déjame una sugerencia: la leen los organizadores.',
	'Buzón abierto: ideas, quejas y fallos de la web. Yo se lo hago llegar a los organizadores. 🐸',
];
export const PEDIR_SUGERENCIA = [
	'¡Dispara! Escríbeme tu sugerencia, idea o queja y se la paso tal cual a los organizadores. Si te arrepientes, escribe «cancelar».',
	'Soy todo oídos (bueno, una rana no tiene orejas, pero tú me entiendes). Escribe tu sugerencia y la mando a los organizadores. Para no mandar nada: «cancelar».',
];
export const SUGERENCIA_ENVIADA = [
	'Enviada a los organizadores. Si no te hacen caso, no es culpa mía: yo solo soy una rana.',
	'Recibido y mandado. Lo leerán los organizadores. Yo ya he votado a favor. 🐸',
	'Hecho: tu sugerencia está en el buzón de los organizadores. Gracias, {nombre}.',
];
export const SUGERENCIA_CANCELADA = ['Vale, no mando nada. Aquí sigo si cambias de idea.', 'Olvidado. Como si no hubieras dicho nada.'];
export const SUGERENCIA_FALLO: Record<string, string> = {
	demasiados: 'Has mandado muchas seguidas. Espera un rato, que los organizadores también duermen.',
	sesion: 'Para mandar sugerencias tienes que estar registrado.',
	otro: 'No he podido mandarla: algo falla con la conexión. Prueba otra vez en un rato o usa «💡 Sugerencias» del menú.',
};
export const SUGERENCIAS_TRAS_ENVIAR = ['💡 Tengo otra sugerencia', '¿Cuándo es la fiesta?', '¿Qué hago en la web?'];

/** «Sugerencia: …», «sugiero que…», «queja: …»: la sugerencia ya viene en el mensaje. Devuelve el texto, o null. */
export function sugerenciaDirecta(texto: string): string | null {
	const m = texto.trim().match(/^(?:💡\s*)?(?:sugerencia|sugiero(?: que)?|propongo(?: que)?|queja|idea)\s*[:,.\-–]\s*(.+)$/is) ?? texto.trim().match(/^(?:sugiero|propongo) que\s+(.+)$/is);
	const t = m?.[1]?.trim();
	return t && t.length >= 4 ? t : null;
}

/** Si el mensaje es para no mandar la sugerencia */
export const esCancelar = (texto: string) => /^\s*(cancelar|cancela|nada|no|olvidalo|olvídalo|da igual|dejalo|déjalo)\s*[.!]*\s*$/i.test(texto);

/** Frases mientras "piensa" */
export const PENSANDO = [
	'Pensando…',
	'Consultando la charca…',
	'Analizando 67 parámetros…',
	'Croando en la nube…',
	'Buscando en el nenúfar…',
	'Razonando paso a paso…',
	'Despertando a las neuronas…',
];

/** Quita tildes, signos y mayúsculas para comparar */
export const normalizar = (s: string) =>
	` ${s
		.toLowerCase()
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/[^a-z0-9ñ]+/g, ' ')
		.trim()} `;

/** Distancia de edición (con cambio de dos letras seguidas): cuántas letras hay que tocar para ir de `a` a `b`. Para hasta `max`. */
function distancia(a: string, b: string, max: number): number {
	if (Math.abs(a.length - b.length) > max) return max + 1;
	let antes2: number[] = [];
	let antes = Array.from({ length: b.length + 1 }, (_, j) => j);
	for (let i = 1; i <= a.length; i++) {
		const fila = [i];
		let minimo = i;
		for (let j = 1; j <= b.length; j++) {
			const coste = a[i - 1] === b[j - 1] ? 0 : 1;
			let d = Math.min(antes[j] + 1, fila[j - 1] + 1, antes[j - 1] + coste);
			if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, antes2[j - 2] + 1);
			fila.push(d);
			minimo = Math.min(minimo, d);
		}
		if (minimo > max) return max + 1;
		antes2 = antes;
		antes = fila;
	}
	return antes[b.length];
}

/** Sin la s o es del plural, para que «cigarro» y «cigarros» o «juego» y «juegos» sean lo mismo */
const raiz = (p: string) => (p.length > 4 && p.endsWith('es') ? p.slice(0, -2) : p.length > 3 && p.endsWith('s') ? p.slice(0, -1) : p);

/** Si dos palabras son la misma con alguna falta: las cortas tienen que ser iguales; de 5 letras, una falta; de 8, dos */
function parecida(escrita: string, clave: string) {
	if (escrita === clave || raiz(escrita) === raiz(clave)) return true;
	if (/\d/.test(clave) || clave.length < 5) return false;
	return distancia(escrita, clave, clave.length >= 8 ? 2 : 1) <= (clave.length >= 8 ? 2 : 1);
}

/**
 * Puntos de una clave en la pregunta: las de varias palabras valen más. Tal cual vale entero; con faltas de
 * ortografía o en plural, algo menos (así, en un empate gana lo bien escrito).
 */
function puntosClave(texto: string, palabras: string[], clave: string) {
	const c = normalizar(clave);
	const trozos = c.trim().split(' ');
	if (texto.includes(c)) return trozos.length;
	for (let i = 0; i + trozos.length <= palabras.length; i++)
		if (trozos.every((t, j) => parecida(palabras[i + j], t))) return trozos.length * 0.8;
	return 0;
}

function puntosTema(tema: Tema, pregunta: string) {
	const texto = normalizar(pregunta);
	const palabras = texto.trim().split(' ');
	return tema.claves.reduce((total, clave) => total + puntosClave(texto, palabras, clave), 0);
}

/** El tema que mejor encaja con la pregunta, o null si ninguno. En un empate gana el que va antes en TEMAS */
export function buscarTema(pregunta: string): Tema | null {
	let mejor: Tema | null = null;
	let puntos = 0;
	for (const tema of TEMAS) {
		const p = puntosTema(tema, pregunta);
		if (p > puntos) {
			mejor = tema;
			puntos = p;
		}
	}
	return mejor;
}

const DE_PERSONA = ['edad', 'anos', 'cuantos anos', 'aficion', 'aficiones', 'hobby', 'gusta', 'hace', 'dedica', 'trabaja', 'estudia', 'lema', 'frase', 'papel', 'rol', 'cuidado', 'advertencia', 'peligro', 'consejo', 'cromo', 'numero', 'carta', 'como es', 'describe', 'cuentame', 'hablame', 'que sabes'];
const SEGUIR = ['y eso', 'por que', 'porque', 'cuentame mas', 'dime mas', 'mas', 'algo mas', 'otra', 'otra cosa', 'y que mas', 'sigue', 'en serio', 'de verdad', 'y el', 'y ella', 'y su', 'y le'];
const PERSONAS = new Set(trio.map((t) => t.slug));

/**
 * Como `buscarTema`, pero acordándose de lo último de lo que se habló: tras «¿Quién es Pencho?», «¿y cuántos años
 * tiene?» o «cuéntame más» siguen siendo de Pencho; tras hablar del estanco, «¿y eso?» sigue con el estanco.
 */
export function buscarConContexto(pregunta: string, anterior: Tema | null): Tema | null {
	const tema = buscarTema(pregunta);
	if (!anterior) return tema;
	const nombraOtro = tema && PERSONAS.has(tema.id);
	if (nombraOtro) return tema;
	const texto = normalizar(pregunta);
	const corta = texto.trim().split(' ').length <= 5;
	// De uno de los tres: las preguntas sobre «él» siguen siendo suyas (y no del trío en general)
	if (PERSONAS.has(anterior.id) && (!tema || ['trio', 'cromos'].includes(tema.id)) && hay(pregunta, DE_PERSONA)) return anterior;
	// «¿Y eso?», «cuéntame más»: lo mismo de antes
	if (!tema && corta && SEGUIR.some((s) => texto.includes(` ${normalizar(s).trim()} `))) return anterior;
	return tema;
}
