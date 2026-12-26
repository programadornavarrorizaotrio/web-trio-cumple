// Dibujos de las pegatinas: el interior de un <svg viewBox="0 0 100 100">. Colores planos y sin `id` (la misma
// pegatina sale muchas veces en la página). El borde blanco de troquel es la primera forma de cada una.
import type { PegatinaId } from './pegatinas';

const NEGRO = '#1d1d1f';
/** Pegatina redonda: borde blanco y fondo de color */
const redonda = (color: string) => `<circle cx="50" cy="50" r="48" fill="#fff" stroke="#c9ccd1" stroke-width="1"/><circle cx="50" cy="50" r="42" fill="${color}"/>`;

export const DIBUJOS: Record<PegatinaId, string> = {
	buho: `${redonda('#27346b')}
		<path d="M76 18a13 13 0 1 0 9 19 11 11 0 0 1-9-19z" fill="#ffe08a"/><circle cx="21" cy="34" r="1.8" fill="#fff"/><circle cx="33" cy="20" r="1.4" fill="#fff"/>
		<path d="M27 35l12 6h20l12-6-2 19c1 21-7 30-20 30s-21-9-20-30z" fill="#9a6a3f" stroke="${NEGRO}" stroke-width="3" stroke-linejoin="round"/>
		<path d="M38 68c4 4 7 4 11 0 4 4 7 4 11 0-1 9-5 13-11 13s-10-4-11-13z" fill="#e6c79c"/>
		<circle cx="39" cy="53" r="10" fill="#fff" stroke="${NEGRO}" stroke-width="2.5"/><circle cx="59" cy="53" r="10" fill="#fff" stroke="${NEGRO}" stroke-width="2.5"/>
		<circle cx="40" cy="54" r="4.5" fill="${NEGRO}"/><circle cx="58" cy="54" r="4.5" fill="${NEGRO}"/><path d="M45 61h8l-4 7z" fill="#f59f22" stroke="${NEGRO}" stroke-width="2" stroke-linejoin="round"/>`,
	rayado: `${redonda('#ff4fbf')}
		<circle cx="50" cy="50" r="35" fill="#17151c"/><g fill="none" stroke="#4a4656" stroke-width="1.5"><circle cx="50" cy="50" r="30"/><circle cx="50" cy="50" r="25"/><circle cx="50" cy="50" r="20"/></g>
		<circle cx="50" cy="50" r="13" fill="#ffd23f"/><circle cx="50" cy="50" r="3" fill="#17151c"/>
		<path d="M20 34l17 5-6 8 19-3M64 58l-5 9 13-2-4 12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
	arruinado: `${redonda('#2f8f5b')}
		<path d="M22 37h52a6 6 0 0 1 6 6v29a6 6 0 0 1-6 6H26a6 6 0 0 1-6-6V39z" fill="#8a5230" stroke="${NEGRO}" stroke-width="3" stroke-linejoin="round"/>
		<path d="M26 44h48v10H26z" fill="#3a2013"/><path d="M62 54h20v13H62a6 6 0 0 1 0-13z" fill="#b57345" stroke="${NEGRO}" stroke-width="3"/><circle cx="67" cy="60.500" r="2.500" fill="${NEGRO}"/>
		<g stroke="${NEGRO}" stroke-width="2" stroke-linejoin="round"><path d="M45 29c-9-11-18-7-14 0 3 5 9 4 14 0z" fill="#fff"/><path d="M47 29c9-11 18-7 14 0-3 5-9 4-14 0z" fill="#fff"/><path d="M46 25v11" stroke-width="4" stroke-linecap="round"/></g>`,
	diablillo: `${redonda('#ffb02e')}
		<path d="M27 40c-8-6-10-15-7-22 4 8 10 10 17 11zM73 40c8-6 10-15 7-22-4 8-10 10-17 11z" fill="#8f1420" stroke="${NEGRO}" stroke-width="3" stroke-linejoin="round"/>
		<circle cx="50" cy="54" r="29" fill="#e2293b" stroke="${NEGRO}" stroke-width="3"/>
		<path d="M32 42l13 6M68 42l-13 6" stroke="${NEGRO}" stroke-width="4" stroke-linecap="round"/><circle cx="40" cy="53" r="4" fill="${NEGRO}"/><circle cx="60" cy="53" r="4" fill="${NEGRO}"/>
		<path d="M34 64c9 9 23 9 32 0-3 14-29 14-32 0z" fill="#fff" stroke="${NEGRO}" stroke-width="2.500" stroke-linejoin="round"/>`,
	pesado: `${redonda('#7fd0f0')}
		<path d="M10 66c8-5 13 5 20 0s13 5 20 0 13 5 20 0 13 5 20 0a42 42 0 0 1-80 0z" fill="#2f86c1"/>
		<path d="M24 62c-2-17 9-27 26-27s28 10 26 27c-1 12-11 17-26 17s-25-5-26-17z" fill="#5aa63c" stroke="${NEGRO}" stroke-width="3"/>
		<circle cx="34" cy="35" r="10" fill="#5aa63c" stroke="${NEGRO}" stroke-width="3"/><circle cx="66" cy="35" r="10" fill="#5aa63c" stroke="${NEGRO}" stroke-width="3"/>
		<path d="M28 35h12M60 35h12" stroke="${NEGRO}" stroke-width="4" stroke-linecap="round"/><path d="M36 67c8-8 20-8 28 0" fill="none" stroke="${NEGRO}" stroke-width="4" stroke-linecap="round"/>
		<path d="M80 17l-7 5 8 3-7 6" fill="none" stroke="#e2293b" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
	fisgon: `${redonda('#8a5bd6')}
		<path d="M63 63l19 19" stroke="${NEGRO}" stroke-width="14" stroke-linecap="round"/><path d="M65 65l16 16" stroke="#ffb02e" stroke-width="7" stroke-linecap="round"/>
		<circle cx="45" cy="45" r="26" fill="#e8f7ff" stroke="${NEGRO}" stroke-width="5"/>
		<path d="M25 45c10-15 30-15 40 0-10 15-30 15-40 0z" fill="#fff" stroke="${NEGRO}" stroke-width="3" stroke-linejoin="round"/><circle cx="45" cy="45" r="8" fill="#2f86c1"/><circle cx="45" cy="45" r="4" fill="${NEGRO}"/>`,
	nostalgico: `${redonda('#f3c9a0')}
		<path d="M27 24l46-4 4 56-46 4z" fill="#fffdf5" stroke="${NEGRO}" stroke-width="3" stroke-linejoin="round"/><path d="M33 30l35-3 2.500 34-35 3z" fill="#c98b4b"/>
		<path d="M51 57c-13-8-14-19-7-20 4 0 6 3 7 5 0-3 2-6 6-6 7 0 8 12-6 21z" fill="#e2293b" stroke="${NEGRO}" stroke-width="2" stroke-linejoin="round"/>
		<path d="M40 72l28-2" stroke="#9aa0a8" stroke-width="3" stroke-linecap="round"/>`,
};
