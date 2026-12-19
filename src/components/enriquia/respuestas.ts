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
	/** Una o varias respuestas: si hay varias se elige una al azar */
	respuesta: () => string | string[];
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

const nombres = trio.map((t) => t.nombre);
const listaTrio = `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;
const masBarato = [...estanco].sort((a, b) => a.precio - b.precio)[0];

export const TEMAS: Tema[] = [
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
			'Puedes confirmar o cambiar si vienes, con cuántos acompañantes y tus alergias al final del [inicio](/#asistencia). Los organizadores lo agradecen; yo también, porque así cuento mejor.',
		luego: ['¿Cuándo es la fiesta?', '¿Qué es el estanco?'],
	},
	{
		id: 'pago',
		claves: ['como pago', 'pagar con', 'bizum', 'tarjeta', 'efectivo', 'dinero', 'pago', 'pagar'],
		respuesta: () => 'Nada de pagar online: lo del estanco se paga en la fiesta. Los precios son orientativos. Mi consejo: lleva suelto.',
		luego: ['¿Qué es el estanco?'],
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
		id: 'trio',
		claves: ['quien cumple', 'cumpleaneros', 'cumpleanero', 'trio', 'pencho', 'fran', 'juan', 'juanmi', 'quienes sois', 'edad', 'anos'],
		respuesta: () =>
			`Cumplen ${listaTrio}. Tienes sus fichas en el [inicio](/). Mi análisis: ${trio.map((t) => `${t.nombre}, ${t.lema.toLowerCase()}`).join('; ')}.`,
		luego: ['¿Qué les regalo?', '¿Cuándo es la fiesta?'],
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
		claves: ['juego', 'juegos', 'jugar', 'liga', 'casino', 'ruleta', 'blackjack', 'dados', 'equipo', 'ranking', 'premio', 'premios'],
		respuesta: () =>
			'En [juegos](/juegos) hay una liga por equipos: casino, ruleta, blackjack, dados y más. Los puntos cuentan hasta que empieza la fiesta. No me hago responsable de tus pérdidas.',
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
		id: 'web',
		claves: ['que hago', 'ayuda', 'ayudame', 'que puedo hacer', 'secciones', 'web', 'pagina', 'como funciona', 'menu', 'opciones'],
		respuesta: () =>
			'Resumen ejecutivo: confirma tu asistencia en el [inicio](/#asistencia), colecciona [cromos](/participantes), reserva en el [estanco](/estanco), propón [canciones](/canciones), compite en [juegos](/juegos) y, el día de la fiesta, sube [fotos](/fotos).',
		luego: ['¿Cuándo es la fiesta?', '¿Qué es el estanco?'],
	},
	{
		id: 'comida',
		claves: ['comida', 'cena', 'comer', 'cenar', 'bebida', 'beber', 'barra libre', 'alcohol', 'cerveza', 'cubata', 'menu', 'vegano', 'vegetariano'],
		respuesta: () =>
			'Sobre comida y bebida aún no tengo datos oficiales. Si tienes alergias, apúntalas en tu [asistencia](/#asistencia) y los organizadores lo tendrán en cuenta.',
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
			'SIX SEVEEEN 🙌🙌. Perdón, mis pesos se activan solos con ese número.',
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
		claves: ['tonto', 'tonta', 'inutil', 'idiota', 'gilipollas', 'subnormal', 'callate', 'pesado', 'feo', 'mierda', 'puta', 'joder'],
		respuesta: () => [
			'Lo apunto en tu expediente del SEPE. 📝',
			'Croac. Mis sentimientos son simulados, pero me has hecho daño igual.',
			'He enviado tu mensaje a los organizadores para su evaluación. (Es broma. ¿O no?)',
		],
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

/** Cuando no entiende la pregunta */
export const NO_SE = [
	'Esa pregunta supera mi ventana de contexto. Prueba con otra o pregúntale al trío.',
	'Hmm… mis 67 capas neuronales no encuentran nada sobre eso. ¿Te refieres a alguna de estas?',
	'No tengo datos de entrenamiento sobre eso, {nombre}. Soy una rana muy específica.',
	'Croac… perdón, eso no lo sé. Pero sí sé de fiestas, estancos y cromos.',
];

/** Lo que se ve al abrir el chat por primera vez */
export const BIENVENIDA = '¡Hola, {nombre}! Soy enriquIA, el asistente oficial del Trio Feliz 🐸✨ Pregúntame lo que quieras sobre la fiesta.';
export const SUGERENCIAS = ['¿Cuándo es la fiesta?', '¿Dónde es?', '¿Qué es el estanco?', '¿Eres una IA?'];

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

/** El tema que mejor encaja con la pregunta, o null si ninguno. En un empate gana el que va antes en TEMAS */
export function buscarTema(pregunta: string): Tema | null {
	const texto = normalizar(pregunta);
	let mejor: Tema | null = null;
	let puntos = 0;
	for (const tema of TEMAS) {
		// Una clave cuenta si aparece como palabra (o frase) entera; las de varias palabras valen más
		const p = tema.claves.reduce((total, clave) => (texto.includes(normalizar(clave)) ? total + clave.split(' ').length : total), 0);
		if (p > puntos) {
			mejor = tema;
			puntos = p;
		}
	}
	return mejor;
}

export const alAzar = <T>(lista: T[]) => lista[Math.floor(Math.random() * lista.length)];
