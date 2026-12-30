// enriquIA en Año Nuevo (anoNuevo.ts, modoEnrique): desde las 22:00 de Nochevieja hasta las 9 de la mañana del 1 de
// enero está de fiesta, y desde entonces (hasta el 2 a las 12:00) de resaca. De resaca: anoche se tomó 12 moscas y medio cava. Piensa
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

// ── De fiesta: desde las 22:00 de Nochevieja hasta las 9 de la mañana del 1 de enero (luego, la resaca) ──

export const PENSANDO_FIESTA = ['Brindando…', 'Bailando…', 'Soplando el matasuegras…', '¡Chin-chin!…', 'Buscando otra copa…', 'Six seven…'];

export const BIENVENIDA_FIESTA =
	'¡FELIZ 20267, {nombre}! 🥳🥂 Estoy de fiesta: 12 moscas, cava y gafas de six seven. Pregúntame lo que quieras, pero rápido, que me sacan a bailar.';

const ANTES_FIESTA = ['¡Hip! ', '¡Feliz año! ', '¡Chin-chin! 🥂 ', '¡Uuuh! ', '', ''];
const DESPUES_FIESTA = [' 🥳', ' ¡Six seven! 🫴🫴', ' ¡Otra ronda!', ' 🎉🎉', ' *suena el matasuegras*', '', ''];

/** Una respuesta, de fiesta: un grito delante y celebración detrás (no siempre) */
export const deFiesta = (texto: string) => (texto === BIENVENIDA_FIESTA ? texto : `${alAzar(ANTES_FIESTA)}${texto}${alAzar(DESPUES_FIESTA)}`);
