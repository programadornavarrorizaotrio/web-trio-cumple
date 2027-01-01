// enriquIA el día de la Subida a La Santa (7 de enero, santaEulalia.ts, esSubida): va vestido de Santa Eulalia (otra
// cara), «piensa» en modo romería y a sus respuestas les pone algo de procesión. Si le preguntan por la Subida, dice
// cuántos km llevas y te anima. Dice lo mismo que siempre: solo cambia cómo.
import { estadoSubida, KM } from '../cromos/santaEulalia';

/** Lo que pone mientras «piensa» */
export const PENSANDO_SANTA = [
	'Subiendo una cuesta…',
	'Tocando la pandereta…',
	'Colocándose el resplandor…',
	'Oliendo las rosas…',
	'Recuperando el aliento…',
	'Saludando a los romeros…',
];

export const BIENVENIDA_SANTA =
	'Hoy no soy Enrique, {nombre}: soy Santa Eulalia 🌹 (nadie me lo ha pedido). Me suben a La Santa, 7 km de romería. Pregúntame lo que quieras, que de aquí no me muevo… bueno, sí, cuesta arriba.';

const ANTES = ['*Suena una pandereta* ', 'Con todo el respeto… ', 'Desde lo alto de las andas: ', 'Uf, qué cuesta… ', '', ''];
const DESPUES = [' 🌹', ' ¡Viva La Santa!', ' *se le tuerce el resplandor*', ' Y ahora a seguir subiendo. 🥾', ' (El resplandor no se quita.)', '', ''];
const alAzar = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)];

/** Una respuesta, de romería: algo delante y algo detrás (no siempre) */
export const deSanta = (texto: string) => (texto === BIENVENIDA_SANTA ? texto : `${alAzar(ANTES)}${texto}${alAzar(DESPUES)}`);

/** Le preguntan por la Subida, la santa, la romería… */
export const preguntaSanta = (texto: string) => /santa|eulalia|subida|subir|romer[ií]a|km|kil[óo]metro|santuario|mantellina|totana|espu[ñn]a/i.test(texto);

/** Le preguntan por la receta: no la dice, manda a quien la sabe (las pistas de los km, en santaEulalia.ts) */
export const preguntaReceta = (texto: string) => /mantellina|receta|an[ií]s\b/i.test(texto);
export const RECETA_SANTA =
	'La receta de la mantellina no me la sé, {nombre}: yo solo me la bebo. 🍋 Pero subiendo, a la romera del km 2, al abuelo del km 4 y al de la guitarra del km 6 se les va la lengua. Y fría. Muy fría.';

/** Cuánto lleva y qué le falta */
export async function respuestaSanta(): Promise<string> {
	const s = await estadoSubida().catch(() => null);
	const todos = s ? ` Entre todos lleváis ${s.total.toLocaleString('es-ES')} km, y ${s.arriba} ya ${s.arriba === 1 ? 'ha llegado' : 'han llegado'} arriba.` : '';
	if (!s || s.km === 0)
		return `Todavía no has dado ni un paso, {nombre}. La Subida está en el botón de abajo a la izquierda ⛰️: 7 km de Totana al santuario, a tu ritmo.${todos}`;
	if (s.km >= KM) return `¡Tú ya estás arriba, {nombre}! 7 de 7 km. Ahora te queda la mantellina: si te sale de las buenas, hay carta. 🍷${todos}`;
	return `Llevas ${s.km} de ${KM} km, {nombre}. ${KM - s.km === 1 ? 'Te queda uno: ya se ve la ermita.' : `Te quedan ${KM - s.km}: no te pares, que se enfría la mantellina.`}${todos}`;
}
