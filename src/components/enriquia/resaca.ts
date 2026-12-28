// enriquIA de resaca: el 1 de enero (Año Nuevo, anoNuevo.ts) la rana anoche se tomó 12 moscas y medio cava. Piensa
// y escribe más despacio (EnriquIA.astro) y a sus respuestas les pone bostezos y quejas. Dice lo mismo que siempre:
// solo cambia cómo.

/** Lo que pone mientras «piensa» */
export const PENSANDO_RESACA = ['Bostezando…', 'Buscando las gafas…', 'Bebiendo agua…', 'Uff…', 'Bajando la persiana…', 'Recordando qué pasó anoche…'];

export const BIENVENIDA_RESACA =
	'Uff… ¿qué hora es? 🥴 Perdona, {nombre}, anoche me tomé 12 moscas y medio cava. Pregúntame lo que quieras, pero bajito, que me retumba la cabeza.';

const ANTES = ['*Bostezo*… ', 'Uff… ', 'A ver, despacio… ', 'Mmm… ', 'Perdona, que no veo bien con estas gafas… ', ''];
const DESPUES = [' …zzz', ' Y ahora déjame, que me vuelvo a la cama. 🛌', ' Ay, mi cabeza. 🧊', ' Bajito, por favor.', ' Hip.', '', ''];
const alAzar = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)];

/** Una respuesta, con resaca: un bostezo delante y una queja detrás (no siempre) */
export const conResaca = (texto: string) => (texto === BIENVENIDA_RESACA ? texto : `${alAzar(ANTES)}${texto}${alAzar(DESPUES)}`);
