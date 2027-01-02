// Los días en los que Enrique va disfrazado por un evento, ese disfraz manda sobre la skin que le haya puesto cada uno en
// Personalizar: en Inicio y en enriquIA. La skin no se pierde: vuelve sola cuando acaba.
import { esPaje, PAJE_DESDE, PAJE_HASTA } from './reyes';
import { esSubida, SUBIDA_DESDE, SUBIDA_HASTA } from './santaEulalia';

/** Desde cuándo y hasta cuándo, para el script que viste a la rana antes de que cargue nada (Recorrido.astro). Con cada
 * evento nuevo que lo disfrace, añadirlo aquí y en `vaDisfrazado` */
export const DISFRACES = [
	[PAJE_DESDE, PAJE_HASTA],
	[SUBIDA_DESDE, SUBIDA_HASTA],
];

/** Hoy Enrique va disfrazado (también probándolo con `?reyes`, `?regalos=…` o `?santa`) */
export const vaDisfrazado = () => esPaje() || esSubida();
