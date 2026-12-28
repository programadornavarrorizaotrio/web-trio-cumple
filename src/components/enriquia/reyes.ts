// enriquIA el día de Reyes (6 de enero; cromos/reyes.ts): si le cuentas cómo te has portado, o le hablas de los Reyes,
// del carbón o del roscón, contesta como si fuera un paje real. A los que se han portado mal, carbón.
import { alAzar, normalizar } from './respuestas';

const MAL = /\b(mal|malo|mala|fatal|regular|carbon|travieso|traviesa|peor)\b/;
const BIEN = /\b(bien|bueno|buena|genial|perfecto|perfecta|santo|santa|angel)\b/;
const TEMA = /\b(reyes?|magos?|portad[oa]|carbon|roscon|haba|figurita|melchor|gaspar|baltasar|penchor|gasjuan|baltafran|camellos?|paje|regalos?)\b/;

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
	'Hoy soy el paje real. 👑 Mira tus regalos en Inicio y corta tu porción del roscón: ¿figurita o haba? Y si te has portado mal, dímelo, que tengo carbón.',
	'Los Reyes del trío han pasado esta noche: Penchor, Gasjuan y Baltafran. Se han comido mis moscas, que eran para mí. ¿Tú qué tal te has portado?',
	'El roscón está en Inicio. Si te sale el haba, el del año que viene lo pagas tú. Son las normas, no las he puesto yo.',
];

/** Lo que contesta el día de Reyes, o null si la pregunta no va de eso */
export function respuestaReyes(pregunta: string): string | null {
	const t = normalizar(pregunta);
	if (!TEMA.test(t) && !MAL.test(t) && !BIEN.test(t)) return null;
	if (MAL.test(t) && !/\bno\b/.test(t)) return alAzar(CARBON);
	if (BIEN.test(t) || /\bno\b/.test(t)) return alAzar(NO_TE_CREO);
	return alAzar(DE_REYES);
}
