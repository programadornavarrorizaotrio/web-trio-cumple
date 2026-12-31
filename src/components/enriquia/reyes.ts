// enriquIA de paje real (del 2 de enero a las 12:01 al día de Reyes; cromos/reyes.ts, esPaje): si le cuentas cómo te
// has portado, o le hablas de los Reyes o del carbón, contesta como si fuera un paje real. A los que se han portado mal, carbón.
import { alAzar, normalizar } from './respuestas';
import type { DiaPaje } from '../cromos/reyes';

const MAL = /\b(mal|malo|mala|fatal|regular|carbon|travieso|traviesa|peor)\b/;
const BIEN = /\b(bien|bueno|buena|genial|perfecto|perfecta|santo|santa|angel)\b/;
const TEMA = /\b(reyes?|magos?|portad[oa]|carbon|melchor|gaspar|baltasar|penchor|gasjuan|baltafran|camellos?|paje|regalos?)\b/;

const CARBON = [
	'Lo he consultado con Sus Majestades. Veredicto: carbón. 🪨 Del dulce, eso sí: los Reyes del trío son malos, pero no tanto.',
	'Penchor lo tiene apuntado en el portátil: «ha escrito 67 en Tuenti, ha tocado el nenúfar y no ha venido al estanco». Carbón. 🪨🪨',
	'Gasjuan ha barajado tus cartas y te ha salido… carbón. 🪨 Ni holográfico.',
	'Baltafran lo ha buscado en One Piece y no hay ningún tesoro para ti. Carbón. 🪨 El año que viene, pórtate mejor.',
];
const NO_TE_CREO = [
	'¿Bien? Los Reyes lo ven todo, y te han visto escribir 67 en Tuenti. Te libras del carbón… por poco. 👑',
	'Penchor ha mirado el registro de la web. Dice que vale, que bien. Pero que te vigila. 👀',
	'Sus Majestades dicen que sí, que te has portado bien. Yo no lo tengo tan claro, pero yo soy una rana. 🐸',
];
const DE_REYES = [
	'Hoy soy el paje real. 👑 Mira tus regalos en Inicio. Y si te has portado mal, dímelo, que tengo carbón.',
	'Los Reyes del trío han pasado esta noche: Penchor, Gasjuan y Baltafran. Se han comido mis moscas, que eran para mí. ¿Tú qué tal te has portado?',
	'Tengo la lista entera: quién se ha portado bien, quién mal y quién ha escrito 67 en Tuenti. Esa última columna es la más larga.',
];

// Antes del 6 a las 8:00: aún no han pasado, se dejan regalos
const ANTES_DE_REYES = [
	'Soy el paje real de Penchor, Gasjuan y Baltafran. 👑 Hasta el 6 a las 8 de la mañana puedes dejar regalos a otros invitados desde Inicio; a esa hora se abren. Y si te has portado mal, dímelo, que tengo carbón.',
	'Sus Majestades llegan el 6 a las 8 de la mañana. Mientras, yo voy apuntando en la lista quién se porta bien… y quién no. 📜',
	'Tengo la lista entera: quién se ha portado bien, quién mal y quién ha escrito 67 en Tuenti. Esa última columna es la más larga.',
];

// El 2: recién recuperado de la resaca de Año Nuevo
const RECUPERADO = [
	'Perdona, que hasta esta mañana estaba de resaca de Año Nuevo. Ya estoy bien. 💪 Ahora soy paje real: hasta el 6 a las 8 de la mañana puedes dejar regalos desde Inicio, y a esa hora se abren.',
	'Doce moscas y medio cava, y aquí estoy, de paje de los Reyes. Ya me he recuperado… casi. ¿Te has portado bien?',
];

/** Lo que contesta de paje, o null si la pregunta no va de eso */
export function respuestaReyes(pregunta: string, dia: DiaPaje = 'reyes'): string | null {
	const t = normalizar(pregunta);
	if (!TEMA.test(t) && !MAL.test(t) && !BIEN.test(t)) return null;
	if (MAL.test(t) && !/\bno\b/.test(t)) return alAzar(CARBON);
	if (BIEN.test(t) || /\bno\b/.test(t)) return alAzar(NO_TE_CREO);
	return alAzar(dia === 'reyes' ? DE_REYES : dia === 'recuperado' ? [...RECUPERADO, ...ANTES_DE_REYES] : ANTES_DE_REYES);
}
