// El sitio de la fiesta. Mientras sea secreto, en fiesta.json `lugar.nombre` y `lugar.mapa` van a null y la web
// dice que se revelará más adelante (sin enlace al mapa). Para desvelarlo basta con rellenar los dos.
import fiesta from '../data/fiesta.json';

const lugar = fiesta.lugar as { nombre: string | null; mapa: string | null };

export const lugarRevelado = Boolean(lugar.nombre?.trim());

/** El nombre del sitio, o el aviso de que aún es secreto */
export const nombreLugar = lugarRevelado ? lugar.nombre!.trim() : 'Se revelará más adelante';

/** Enlace a Google Maps; null mientras sea secreto */
export const mapaLugar = lugarRevelado && lugar.mapa ? lugar.mapa : null;
