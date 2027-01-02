// Dibujos de las pegatinas: el interior de un <svg viewBox="0 0 100 100">. Colores planos y sin `id` (la misma
// pegatina sale muchas veces en la página). El borde blanco de troquel es la primera forma de cada una.
import type { MinijuegoId } from '../juegos/liga';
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
	minion: `${redonda('#5b7bd5')}
		<path d="M24 80c0-20 8-30 26-30s26 10 26 30a42 42 0 0 1-52 0z" fill="#3c4fa3" stroke="${NEGRO}" stroke-width="3" stroke-linejoin="round"/>
		<path d="M22 47c0-20 11-31 28-31s28 11 28 31c0 5-3 8-8 8H30c-5 0-8-3-8-8z" fill="#8a94a6" stroke="${NEGRO}" stroke-width="3"/>
		<path d="M30 46c0-9 8-14 20-14s20 5 20 14-8 15-20 15-20-6-20-15z" fill="#2a2140"/><circle cx="41" cy="46" r="5" fill="#ffe08a"/><circle cx="59" cy="46" r="5" fill="#ffe08a"/>
		<path d="M50 16v14" stroke="${NEGRO}" stroke-width="3"/><path d="M72 84V44" stroke="${NEGRO}" stroke-width="7" stroke-linecap="round"/><path d="M72 82V46" stroke="#a5713f" stroke-width="3" stroke-linecap="round"/><path d="M59 42c4-9 22-9 26 0-5 5-21 5-26 0z" fill="#d5dae2" stroke="${NEGRO}" stroke-width="3" stroke-linejoin="round"/>`,
	'primera-sangre': `${redonda('#ffd9d2')}
		<path d="M50 14c14 19 23 29 23 43a23 23 0 0 1-46 0c0-14 9-24 23-43z" fill="#d3172e" stroke="${NEGRO}" stroke-width="3.500" stroke-linejoin="round"/>
		<path d="M36 56c0 8 4 13 10 15" fill="none" stroke="#ff8a94" stroke-width="4" stroke-linecap="round"/>
		<path d="M44 47l9-6v28M45 69h16" fill="none" stroke="${NEGRO}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><path d="M44 47l9-6v28M45 69h16" fill="none" stroke="#fff" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round"/>`,
	pentakill: `${redonda('#1c2a5e')}
		<path d="M50 50L42 9h16zM50 50L86 29l5 15zM50 50l30 28-13 9zM50 50L33 87l-13-9zM50 50L9 44l5-15z" fill="#36c5d8"/>
		<path d="M50 20l9 19 21 3-15 15 4 21-19-10-19 10 4-21-15-15 21-3z" fill="#ffc93c" stroke="${NEGRO}" stroke-width="3.500" stroke-linejoin="round"/>
		<path d="M58 43H45l-1 10c9-3 15 1 14 7-1 7-10 8-15 3" fill="none" stroke="${NEGRO}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
	tryhard: `${redonda('#27b27a')}
		<circle cx="50" cy="54" r="29" fill="#ffd166" stroke="${NEGRO}" stroke-width="3"/>
		<path d="M22 47c3-15 14-23 28-23s25 8 28 23c-18-7-38-7-56 0z" fill="#e2293b" stroke="${NEGRO}" stroke-width="3" stroke-linejoin="round"/><path d="M76 42l13-5-4 9 6 6-14-3" fill="#e2293b" stroke="${NEGRO}" stroke-width="3" stroke-linejoin="round"/>
		<path d="M32 51l12 5M68 51l-12 5" stroke="${NEGRO}" stroke-width="4" stroke-linecap="round"/><circle cx="40" cy="60" r="3.500" fill="${NEGRO}"/><circle cx="60" cy="60" r="3.500" fill="${NEGRO}"/>
		<path d="M39 69h22v7H39z" fill="#fff" stroke="${NEGRO}" stroke-width="2.500" stroke-linejoin="round"/><path d="M46 69v7M54 69v7" stroke="${NEGRO}" stroke-width="2"/>
		<path d="M24 54c4 6 6 8 6 12a6 6 0 0 1-12 0c0-4 2-6 6-12z" fill="#7fd8ff" stroke="${NEGRO}" stroke-width="2.500"/>`,
	'toca-cesped': `${redonda('#9bdcf7')}
		<circle cx="74" cy="27" r="9" fill="#ffd23f"/>
		<path d="M10 64a42 42 0 0 0 80 0z" fill="#4caf3f"/>
		<path d="M41 12h20v24l9 3c4 1 5 4 4 8l-4 13H42L29 47c-3-4 2-8 6-5l6 5z" fill="#ffd0a3" stroke="${NEGRO}" stroke-width="3" stroke-linejoin="round"/><path d="M50 60V49M59 60V49" stroke="${NEGRO}" stroke-width="2.500" stroke-linecap="round"/><path d="M39 8h24v13H39z" fill="#7b4bd1" stroke="${NEGRO}" stroke-width="3" stroke-linejoin="round"/>
		<path d="M13 71l5-17 5 13 6-17 6 15 6-14 6 15 6-15 6 14 6-16 6 17 5-13 6 15-6 9H18z" fill="#6fd14f" stroke="${NEGRO}" stroke-width="2.500" stroke-linejoin="round"/>`,
	paparazzi: `${redonda('#2f86c1')}
		<g transform="translate(50 50) scale(0.78) translate(-47.5 -53)">
		<path d="M64 62c3 8 14 6 15-7 2-18-12-32-30-32-19 0-33 14-33 32s14 31 32 31c7 0 13-2 18-5" fill="none" stroke="${NEGRO}" stroke-width="15" stroke-linecap="round"/>
		<circle cx="48" cy="52" r="11.5" fill="none" stroke="${NEGRO}" stroke-width="15"/><path d="M60 39v19" stroke="${NEGRO}" stroke-width="15" stroke-linecap="round"/>
		<path d="M64 62c3 8 14 6 15-7 2-18-12-32-30-32-19 0-33 14-33 32s14 31 32 31c7 0 13-2 18-5" fill="none" stroke="#fff" stroke-width="7.500" stroke-linecap="round"/>
		<circle cx="48" cy="52" r="11.5" fill="none" stroke="#fff" stroke-width="7.500"/><path d="M60 39v19" stroke="#fff" stroke-width="7.500" stroke-linecap="round"/></g>`,
	// El destello de Claude: doce rayos de largo desigual
	claude: `${redonda('#f4ede1')}
		<path d="M50 51L50 18M50 51L62.7 27.2M50 51L77.4 34.5M50 51L74.9 49.3M50 51L79.4 66M50 51L64.8 74.7M50 51L51.1 82M50 51L37.8 74M50 51L21.7 68M50 51L23 51.9M50 51L22.9 36M50 51L35.6 27" stroke="${NEGRO}" stroke-width="12" stroke-linecap="round"/>
		<path d="M50 51L50 18M50 51L62.7 27.2M50 51L77.4 34.5M50 51L74.9 49.3M50 51L79.4 66M50 51L64.8 74.7M50 51L51.1 82M50 51L37.8 74M50 51L21.7 68M50 51L23 51.9M50 51L22.9 36M50 51L35.6 27" stroke="#d97757" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="51" r="6" fill="#d97757"/>`,
	// Un buzón rojo con una carta entrando
	buzon: `${redonda('#8fd3f4')}
		<path d="M45 68h8v18h-8z" fill="#8a5230" stroke="${NEGRO}" stroke-width="3" stroke-linejoin="round"/>
		<path d="M24 44a14 14 0 0 1 14-14h26a14 14 0 0 1 14 14v26H24z" fill="#e2293b" stroke="${NEGRO}" stroke-width="3" stroke-linejoin="round"/>
		<path d="M38 30a14 14 0 0 1 14 14v26" fill="none" stroke="${NEGRO}" stroke-width="3"/><path d="M28 45h18" stroke="${NEGRO}" stroke-width="4" stroke-linecap="round"/>
		<path d="M66 34V18l12 4-12 5" fill="#ffd23f" stroke="${NEGRO}" stroke-width="3" stroke-linejoin="round"/>
		<g transform="rotate(-12 37 38)"><rect x="27" y="22" width="20" height="14" rx="1.5" fill="#fff" stroke="${NEGRO}" stroke-width="2.5"/><path d="M27.5 23l9.5 7 9.5-7" fill="none" stroke="${NEGRO}" stroke-width="2" stroke-linejoin="round"/></g>`,
	// Una polaroid nueva, con gafas de sol
	'nuevo-look': `${redonda('#ff8fc7')}
		<g transform="rotate(-8 50 52)"><rect x="28" y="22" width="44" height="54" rx="2" fill="#fff" stroke="${NEGRO}" stroke-width="3"/><rect x="33" y="27" width="34" height="34" fill="#5ab0e8"/>
		<circle cx="50" cy="46" r="11" fill="#ffd9b0" stroke="${NEGRO}" stroke-width="2.5"/><path d="M38 61c2-6 7-8 12-8s10 2 12 8z" fill="#3a3a8c"/>
		<path d="M40 43h8v5h-8zM52 43h8v5h-8zM48 45h4" fill="${NEGRO}" stroke="${NEGRO}" stroke-width="1.5" stroke-linejoin="round"/><path d="M45 52q5 4 10 0" fill="none" stroke="${NEGRO}" stroke-width="2" stroke-linecap="round"/></g>
		<path d="M76 22l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM22 62l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" fill="#ffd23f" stroke="${NEGRO}" stroke-width="1.5" stroke-linejoin="round"/>`,
	// Un 67 enorme, del amarillo del «Contador de 67»
	'six-seven': `${redonda('#ffd400')}
		<path d="M20 16l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM80 74l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" fill="#fff" stroke="${NEGRO}" stroke-width="1.5" stroke-linejoin="round"/>
		<g transform="translate(50 50) scale(0.74) translate(-50 -51)"><path d="M41 30c-6-6-24-4-24 20 0 12 5 20 13 20s13-6 13-13-5-13-12-13-13 6-14 10M55 30h28L64 72" fill="none" stroke="#fff" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>
		<path d="M41 30c-6-6-24-4-24 20 0 12 5 20 13 20s13-6 13-13-5-13-12-13-13 6-14 10M55 30h28L64 72" fill="none" stroke="${NEGRO}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></g>`,
	// La llama de la racha (sin número: las que faltan se ven de pista y no tiene que decir cuántos días)
	racha: `${redonda('#6fcf3a')}
		<path d="M50 86c-18 0-28-13-25-29 2-9 8-14 12-17 0 6 3 10 7 11-3-15 4-29 16-37-2 11 3 19 10 26 7 7 11 15 9 25-2 13-12 21-29 21z" fill="#ff9600" stroke="${NEGRO}" stroke-width="3.5" stroke-linejoin="round"/>
		<path d="M50 82c-9 0-14-6-13-14 1-6 5-9 8-11 0 4 2 6 5 6 0-7 3-12 8-15-1 6 2 10 5 13 3 4 4 8 3 12-2 6-8 9-16 9z" fill="#ffd23f"/>`,
	// La bola de discoteca del baile de los tres, con sus notas
	coreografia: `${redonda('#6a2bd1')}
		<path d="M50 12v12" stroke="${NEGRO}" stroke-width="3" stroke-linecap="round"/>
		<circle cx="50" cy="50" r="26" fill="#cfd6e0" stroke="${NEGRO}" stroke-width="3"/>
		<path d="M24 50h52M27 38h46M27 62h46M34 28h32M34 72h32M50 24v52M38 27q-7 23 0 46M62 27q7 23 0 46" fill="none" stroke="#8a93a3" stroke-width="1.8"/>
		<path d="M38 34h8v8h-8zM56 48h8v8h-8zM42 58h7v7h-7z" fill="#fff"/><path d="M60 32h6v6h-6z" fill="#ffd23f"/>
		<path d="M18 30v-11l9-2v11" fill="none" stroke="#ffd23f" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16" cy="30" r="3.2" fill="#ffd23f"/><circle cx="25" cy="28" r="3.2" fill="#ffd23f"/>
		<path d="M80 74V62" stroke="#ff8fc7" stroke-width="2.5" stroke-linecap="round"/><path d="M80 62q5 1 6 6" fill="none" stroke="#ff8fc7" stroke-width="2.5" stroke-linecap="round"/><circle cx="77.5" cy="74" r="3.2" fill="#ff8fc7"/>`,
	// El ticket del estanco: 67,00 € justos
	'cuenta-exacta': `${redonda('#2e7d5b')}
		<g transform="rotate(-6 50 50)"><path d="M26 14h48v68l-6-4-6 4-6-4-6 4-6-4-6 4-6-4-6 4z" fill="#fffdf4" stroke="${NEGRO}" stroke-width="3" stroke-linejoin="round"/>
		<path d="M33 23h34M33 30h22" stroke="#9aa0a6" stroke-width="3" stroke-linecap="round"/><path d="M32 37h36" stroke="${NEGRO}" stroke-width="2" stroke-dasharray="3 2"/>
		<text x="50" y="64" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="27" fill="#e2293b" text-anchor="middle" letter-spacing="-1">67</text>
		<text x="50" y="74" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="8" fill="${NEGRO}" text-anchor="middle">,00 €</text></g>
		<circle cx="77" cy="74" r="10" fill="#ffd23f" stroke="${NEGRO}" stroke-width="3"/><path d="M72.5 74l3.5 3.5 6-7" fill="none" stroke="${NEGRO}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
	// Las dos cartas del dúo, juntas, con el corazón y el lápiz con el que la han cambiado
	'pareja-diseno': `${redonda('#ff5c8a')}
		<rect x="22" y="24" width="30" height="42" rx="4" transform="rotate(-12 37 45)" fill="#fff3c4" stroke="${NEGRO}" stroke-width="3"/>
		<rect x="46" y="24" width="30" height="42" rx="4" transform="rotate(12 61 45)" fill="#bfe6ff" stroke="${NEGRO}" stroke-width="3"/>
		<path d="M50 60 39.5 49.5a6.6 6.6 0 0 1 9.4-9.4l1.1 1.1 1.1-1.1a6.6 6.6 0 0 1 9.4 9.4z" fill="#e3350d" stroke="${NEGRO}" stroke-width="2.5" stroke-linejoin="round"/>
		<g transform="rotate(40 66 74)"><rect x="60" y="56" width="11" height="30" rx="2" fill="#ffd23f" stroke="${NEGRO}" stroke-width="2.5"/>
		<path d="M60 86h11l-5.5 9z" fill="#f4c99a" stroke="${NEGRO}" stroke-width="2.5" stroke-linejoin="round"/><path d="M64 92.5h3l-1.5 2.5z" fill="${NEGRO}"/>
		<rect x="60" y="52" width="11" height="6" rx="2" fill="#ff8fc7" stroke="${NEGRO}" stroke-width="2.5"/></g>`,
	// El móvil pegado a la mano, con las notificaciones que no paran
	enganchado: `${redonda('#1f8fff')}
		<g transform="rotate(-10 50 52)"><rect x="32" y="16" width="36" height="66" rx="7" fill="#2b2b2b" stroke="${NEGRO}" stroke-width="3"/>
		<rect x="36" y="24" width="28" height="48" rx="2" fill="#bfe6ff"/><circle cx="50" cy="77" r="2.4" fill="#888"/>
		<rect x="39" y="29" width="22" height="7" rx="2" fill="#fff"/><rect x="39" y="40" width="22" height="7" rx="2" fill="#fff"/><rect x="39" y="51" width="22" height="7" rx="2" fill="#fff"/>
		<path d="M41 32.5h12M41 43.5h9M41 54.5h14" stroke="#9aa0a6" stroke-width="2" stroke-linecap="round"/></g>
		<circle cx="70" cy="23" r="14" fill="#ffd23f" stroke="${NEGRO}" stroke-width="3"/>
		<text x="70" y="27" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="10" fill="${NEGRO}" text-anchor="middle">+10</text>`,
	// El monigote de papel de los Inocentes, pegado con celo, y un pez
	inocente: `${redonda('#1f9ed1')}
		<g transform="rotate(-8 50 54)"><circle cx="50" cy="28" r="9" fill="#fffdf4" stroke="${NEGRO}" stroke-width="3"/>
		<path d="M41 39h18l13 9-4 6-9-5v12l7 21h-8l-8-16-8 16h-8l7-21V49l-9 5-4-6z" fill="#fffdf4" stroke="${NEGRO}" stroke-width="3" stroke-linejoin="round"/>
		<circle cx="46.5" cy="27" r="1.6" fill="${NEGRO}"/><circle cx="53.5" cy="27" r="1.6" fill="${NEGRO}"/><path d="M46 31.5q4 3 8 0" fill="none" stroke="${NEGRO}" stroke-width="1.8" stroke-linecap="round"/></g>
		<rect x="36" y="12" width="26" height="9" rx="1.5" transform="rotate(-18 49 16)" fill="#fff6b0" fill-opacity="0.85" stroke="#c9b458" stroke-width="1.5"/>
		<g transform="rotate(-15 76 74)"><path d="M64 74q8-8 18 0q-10 8-18 0z" fill="#ffd23f" stroke="${NEGRO}" stroke-width="2.5" stroke-linejoin="round"/>
		<path d="M82 74l7-5v10z" fill="#ffd23f" stroke="${NEGRO}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="69" cy="72.5" r="1.4" fill="${NEGRO}"/></g>`,
	// Año Nuevo: la mosca que se ha librado de Enrique, de fiesta: gorrito, matasuegras y confeti
	'doce-moscas': `${redonda('#7b3fe4')}
		<g fill="#ffd23f"><rect x="18" y="30" width="5" height="3" rx="1" transform="rotate(30 20 31)"/><rect x="76" y="62" width="5" height="3" rx="1" transform="rotate(-25 78 63)"/><rect x="24" y="70" width="4" height="3" rx="1" fill="#5fd3ff" transform="rotate(-40 26 71)"/><rect x="78" y="22" width="4" height="3" rx="1" fill="#ff8fc7" transform="rotate(20 80 23)"/></g>
		<g stroke="${NEGRO}" stroke-width="2" stroke-linejoin="round">
		<ellipse cx="32" cy="52" rx="17" ry="8.5" transform="rotate(-30 32 52)" fill="#e9f6ff" fill-opacity="0.9"/><ellipse cx="68" cy="52" rx="17" ry="8.5" transform="rotate(30 68 52)" fill="#e9f6ff" fill-opacity="0.9"/>
		<path d="M41 55l-10 7-3 9M59 55l10 7 3 9M44 62l-7 12M56 62l7 12" fill="none" stroke-width="2.5" stroke-linecap="round"/>
		<ellipse cx="50" cy="66" rx="12" ry="15" fill="#2f5a52"/><circle cx="50" cy="51" r="10" fill="#22312f"/>
		<circle cx="50" cy="36" r="11" fill="#2a2a2a"/>
		<ellipse cx="43.500" cy="34" rx="6" ry="7" fill="#d8283a"/><ellipse cx="56.500" cy="34" rx="6" ry="7" fill="#d8283a"/></g>
		<path d="M44 70h12M45 76h10" stroke="#1d3833" stroke-width="2.5" stroke-linecap="round"/>
		<circle cx="41.500" cy="31.500" r="2" fill="#fff"/><circle cx="54.500" cy="31.500" r="2" fill="#fff"/>
		<g transform="rotate(-14 50 25)" stroke="${NEGRO}" stroke-width="2" stroke-linejoin="round"><path d="M41 27L50 6l9 21z" fill="#ffd23f"/><path d="M44.200 19.500l11.600 0M46.800 13.500h6.400" stroke="#ff5fa2" stroke-width="3"/><circle cx="50" cy="6" r="3.500" fill="#ff5fa2"/></g>
		<path d="M52 43l15-5 1 4-15 4z" fill="#ff5fa2" stroke="${NEGRO}" stroke-width="1.800" stroke-linejoin="round"/>
		<path d="M68 40c7-2 10 3 8 7-2 3-6 2-6-1 0-2 3-3 4-1" fill="none" stroke="#ffd23f" stroke-width="3" stroke-linecap="round"/>`,
	'semana-grande': `${redonda('#2a2350')}
		<g fill="#f6d36b"><path d="M16 30l1.5 3 3 .5-2.2 2 .6 3-2.9-1.5-2.9 1.5.6-3-2.2-2 3-.5z"/><circle cx="84" cy="70" r="2"/><circle cx="20" cy="74" r="1.5"/><circle cx="82" cy="28" r="1.5"/></g>
		<g stroke="${NEGRO}" stroke-width="2.2" stroke-linejoin="round"><rect x="20" y="22" width="60" height="56" rx="7" fill="#fffaf0"/>
		<path d="M20 29a7 7 0 0 1 7-7h46a7 7 0 0 1 7 7v8H20z" fill="#d8283a"/></g>
		<path d="M32 17v10M68 17v10" stroke="${NEGRO}" stroke-width="3.5" stroke-linecap="round"/>
		<text x="50" y="34.500" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="10" letter-spacing="1.5" fill="#fff">ENE</text>
		<rect x="26" y="44" width="10" height="10" rx="2" fill="#ffd23f" stroke="${NEGRO}" stroke-width="1.6"/><path d="M28.3 49.2l2.3 2.4 3.4-4.6" fill="none" stroke="${NEGRO}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><rect x="39" y="44" width="10" height="10" rx="2" fill="#ffd23f" stroke="${NEGRO}" stroke-width="1.6"/><path d="M41.3 49.2l2.3 2.4 3.4-4.6" fill="none" stroke="${NEGRO}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><rect x="52" y="44" width="10" height="10" rx="2" fill="#ffd23f" stroke="${NEGRO}" stroke-width="1.6"/><path d="M54.3 49.2l2.3 2.4 3.4-4.6" fill="none" stroke="${NEGRO}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><rect x="65" y="44" width="10" height="10" rx="2" fill="#ffd23f" stroke="${NEGRO}" stroke-width="1.6"/><path d="M67.3 49.2l2.3 2.4 3.4-4.6" fill="none" stroke="${NEGRO}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><rect x="32.5" y="58" width="10" height="10" rx="2" fill="#ffd23f" stroke="${NEGRO}" stroke-width="1.6"/><path d="M34.8 63.2l2.3 2.4 3.4-4.6" fill="none" stroke="${NEGRO}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><rect x="45.5" y="58" width="10" height="10" rx="2" fill="#ffd23f" stroke="${NEGRO}" stroke-width="1.6"/><path d="M47.8 63.2l2.3 2.4 3.4-4.6" fill="none" stroke="${NEGRO}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><rect x="58.5" y="58" width="10" height="10" rx="2" fill="#ffd23f" stroke="${NEGRO}" stroke-width="1.6"/><path d="M60.8 63.2l2.3 2.4 3.4-4.6" fill="none" stroke="${NEGRO}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
		<text x="50" y="76" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="8" fill="${NEGRO}">7 de 7</text>`,
	// Reyes: un regalo con lazo y, encima, la corona del Rey Mago
	'rey-mago': `${redonda('#1d4fa8')}
		<circle cx="22" cy="28" r="1.6" fill="#ffd23f"/><circle cx="80" cy="34" r="1.3" fill="#fff"/><circle cx="76" cy="76" r="1.5" fill="#ffd23f"/><path d="M24 66l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" fill="#fff"/>
		<g stroke="${NEGRO}" stroke-width="2.5" stroke-linejoin="round">
		<rect x="29" y="54" width="42" height="28" rx="2" fill="#e2293b"/><rect x="26" y="47" width="48" height="10" rx="2" fill="#f04a57"/>
		<path d="M46 47h8v35h-8z" fill="#ffd23f"/>
		<path d="M50 47c-6-8-15-8-14-2 1 4 8 4 14 2zM50 47c6-8 15-8 14-2-1 4-8 4-14 2z" fill="#ffd23f"/>
		<path d="M31 40l-3-20 11 9 11-14 11 14 11-9-3 20z" fill="#ffd23f"/></g>
		<circle cx="28" cy="19" r="3" fill="#ffd23f" stroke="${NEGRO}" stroke-width="2"/><circle cx="50" cy="14" r="3" fill="#ffd23f" stroke="${NEGRO}" stroke-width="2"/><circle cx="72" cy="19" r="3" fill="#ffd23f" stroke="${NEGRO}" stroke-width="2"/>
		<circle cx="40" cy="34" r="2.5" fill="#e2293b"/><circle cx="50" cy="33" r="3" fill="#2f8f5b"/><circle cx="60" cy="34" r="2.5" fill="#1f8fff"/>`,
	// El carbón de Enrique: un pedrusco empapado sobre su nenúfar, con el gorro de paje
	'carbon-enrique': `${redonda('#1f7fa8')}
		<path d="M14 40c8-3 14 3 22 0s14-3 22 0 14 3 22 0" fill="none" stroke="#8fd6f5" stroke-width="2.5" stroke-linecap="round"/>
		<g stroke="${NEGRO}" stroke-width="2.5" stroke-linejoin="round">
		<path d="M14 72c0-9 16-15 36-15s36 6 36 15-16 13-36 13-36-4-36-13z" fill="#5aa63c"/>
		<path d="M50 72l14-13" fill="none"/>
		<path d="M28 70l5-14 13-7 15 2 10 9 2 10-7 7H33z" fill="#2b2b30"/>
		<path d="M33 48c-1-12 9-18 19-16s15 9 13 16z" fill="#6b2a8c"/>
		<path d="M31 48h36" fill="none"/></g>
		<path d="M60 30c6-6 14-4 16 1-5-1-9 0-12 3z" fill="#fff" stroke="${NEGRO}" stroke-width="2"/>
		<path d="M45 52l3 10 11-6M48 62l-5 13" fill="none" stroke="#4a4a52" stroke-width="2"/>
		<circle cx="43" cy="66" r="4.5" fill="#fff" stroke="${NEGRO}" stroke-width="2"/><circle cx="57" cy="66" r="4.5" fill="#fff" stroke="${NEGRO}" stroke-width="2"/>
		<circle cx="44" cy="67" r="1.8" fill="${NEGRO}"/><circle cx="56" cy="67" r="1.8" fill="${NEGRO}"/>
		<path d="M24 52c-3 4-3 7 0 8s4-4 0-8zM78 50c-3 4-3 7 0 8s4-4 0-8zM70 24c-2 3-2 5 0 6s3-3 0-6z" fill="#8fd6f5" stroke="${NEGRO}" stroke-width="1.5"/>`,
	romero: `${redonda('#7cc4ea')}
		<circle cx="74" cy="28" r="7" fill="#ffe27a"/>
		<path d="M8 70L32 40l12 12 14-22 34 40v8H8z" fill="#3f8a4f" stroke="${NEGRO}" stroke-width="2" stroke-linejoin="round"/>
		<path d="M26 72c10-6 26-4 22-12s14-10 10-18" fill="none" stroke="#f3e3b5" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="1 5"/>
		<g stroke="${NEGRO}" stroke-width="1.8" stroke-linejoin="round"><path d="M52 26h12v10H52z" fill="#fffaf0"/><path d="M50 27l8-7 8 7z" fill="#c8102e"/><path d="M58 15v6M56 17h4" fill="none"/></g>
		<g transform="rotate(-18 34 66)" stroke="${NEGRO}" stroke-width="2"><path d="M33 40v44" stroke="#8a5a2b" stroke-width="4" stroke-linecap="round"/><path d="M33 40c-4-2-8 0-8 0M33 46c4-2 8 0 8 0M33 52c-4-2-8 0-8 0" fill="none" stroke="#2f7d32" stroke-width="2.5" stroke-linecap="round"/></g>
		<g transform="translate(70 64)" stroke="${NEGRO}" stroke-width="1.6"><circle r="7" fill="#c8102e"/><path d="M-3-1c2-4 7-3 6 1-1 3-5 3-5 0" fill="none" stroke="#6e0717" stroke-width="1.6"/></g>
		<text x="50" y="86" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="10" fill="#fff" stroke="${NEGRO}" stroke-width="2.5" paint-order="stroke">7 km</text>`,
};
// ── La medalla del campeón de cada minijuego ──
// Oro con corona; dentro, el juego. El lienzo es algo más alto (0 -14 100 114) para que quepa la corona.

/** Lo de dentro de la medalla: un círculo de radio 32 centrado en (50, 50) */
const JUEGOS: Record<MinijuegoId, string> = {
	'memory-cromos': `<circle cx="50" cy="50" r="32" fill="#3f7fd0"/><g stroke="${NEGRO}" stroke-width="2.5" stroke-linejoin="round"><rect x="30" y="35" width="21" height="30" rx="3" fill="#fff" transform="rotate(-10 40 50)"/><rect x="50" y="35" width="21" height="30" rx="3" fill="#fff" transform="rotate(10 60 50)"/></g><circle cx="40" cy="50" r="5.5" fill="#e2293b"/><circle cx="60" cy="50" r="5.5" fill="#e2293b"/>`,
	'golpea-rana': `<circle cx="50" cy="50" r="32" fill="#f3e2b8"/><path d="M27 70c0-14 6-20 15-20s15 6 15 20z" fill="#5aa63c" stroke="${NEGRO}" stroke-width="2.5"/><circle cx="35" cy="51" r="5" fill="#fff" stroke="${NEGRO}" stroke-width="2"/><circle cx="49" cy="51" r="5" fill="#fff" stroke="${NEGRO}" stroke-width="2"/><circle cx="36" cy="52" r="1.8" fill="${NEGRO}"/><circle cx="48" cy="52" r="1.8" fill="${NEGRO}"/><path d="M58 44l15 17" stroke="${NEGRO}" stroke-width="8" stroke-linecap="round"/><path d="M58 44l15 17" stroke="#b57345" stroke-width="4" stroke-linecap="round"/><rect x="42" y="25" width="26" height="16" rx="3" fill="#e2293b" stroke="${NEGRO}" stroke-width="2.5" transform="rotate(-40 55 33)"/>`,
	'ruleta-casino': `<circle cx="50" cy="50" r="32" fill="#1f7a45"/><circle cx="50" cy="50" r="25" fill="#e2293b" stroke="${NEGRO}" stroke-width="2.5"/><path d="M50 50L50 25A25 25 0 0 1 67.7 32.300zM50 50L75 50A25 25 0 0 1 67.700 67.700zM50 50L50 75A25 25 0 0 1 32.300 67.700zM50 50L25 50A25 25 0 0 1 32.300 32.300z" fill="${NEGRO}"/><circle cx="50" cy="50" r="10" fill="#ffd23f" stroke="${NEGRO}" stroke-width="2.5"/><circle cx="60" cy="33" r="4" fill="#fff" stroke="${NEGRO}" stroke-width="1.5"/>`,
	blackjack: `<circle cx="50" cy="50" r="32" fill="#1f7a45"/><rect x="33" y="28" width="34" height="44" rx="4" fill="#fff" stroke="${NEGRO}" stroke-width="2.5"/><path d="M50 35c3 7 13 11 13 19 0 7-8 8-11 3 0 4 1 7 4 9H44c3-2 4-5 4-9-3 5-11 4-11-3 0-8 10-12 13-19z" fill="${NEGRO}"/>`,
	tragaperras: `<circle cx="50" cy="50" r="32" fill="#8a2a20"/><rect x="26" y="34" width="48" height="32" rx="4" fill="#fff" stroke="${NEGRO}" stroke-width="2.5"/><path d="M42 34v32M58 34v32" stroke="${NEGRO}" stroke-width="2"/><g font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="12" fill="#c0392b" text-anchor="middle"><text x="34" y="54">67</text><text x="50" y="54">67</text><text x="66" y="54">67</text></g>`,
	'adivina-cromo': `<circle cx="50" cy="50" r="32" fill="#8a5bd6"/><path d="M40 43c0-14 21-14 21 0 0 8-10 8-10 16" fill="none" stroke="${NEGRO}" stroke-width="12" stroke-linecap="round"/><circle cx="51" cy="70" r="6.5" fill="${NEGRO}"/><path d="M40 43c0-14 21-14 21 0 0 8-10 8-10 16" fill="none" stroke="#fff" stroke-width="6.500" stroke-linecap="round"/><circle cx="51" cy="70" r="3.800" fill="#fff"/>`,
	'conga-catan': `<circle cx="50" cy="50" r="32" fill="#ffb02e"/><path d="M26 61c8 8 12-4 20-2s8 10 18 2" fill="none" stroke="${NEGRO}" stroke-width="3" stroke-linecap="round"/><g stroke="${NEGRO}" stroke-width="2.500"><circle cx="31" cy="55" r="8" fill="#e2293b"/><circle cx="46" cy="51" r="9" fill="#3f7fd0"/><circle cx="64" cy="47" r="12" fill="#5aa63c"/><circle cx="58" cy="37" r="4.500" fill="#fff"/><circle cx="70" cy="37" r="4.500" fill="#fff"/></g><circle cx="59" cy="37" r="1.700" fill="${NEGRO}"/><circle cx="70" cy="37" r="1.700" fill="${NEGRO}"/><path d="M58 50c3 4 9 4 12 0" fill="none" stroke="${NEGRO}" stroke-width="2.500" stroke-linecap="round"/>`,
	'wordle-trio': `<circle cx="50" cy="50" r="32" fill="#2b2b33"/><g stroke="#fff" stroke-width="1.500"><rect x="28" y="33" width="13" height="13" rx="2" fill="#787c7e"/><rect x="43.500" y="33" width="13" height="13" rx="2" fill="#e0b83a"/><rect x="59" y="33" width="13" height="13" rx="2" fill="#787c7e"/><rect x="28" y="50" width="13" height="13" rx="2" fill="#58a351"/><rect x="43.500" y="50" width="13" height="13" rx="2" fill="#58a351"/><rect x="59" y="50" width="13" height="13" rx="2" fill="#58a351"/></g>`,
	'rana-voladora': `<circle cx="50" cy="50" r="32" fill="#8fd6f5"/><path d="M39 54c-10 2-16-3-17-12 9-1 15 2 19 7zM61 54c10 2 16-3 17-12-9-1-15 2-19 7z" fill="#fff" stroke="${NEGRO}" stroke-width="2.500" stroke-linejoin="round"/><ellipse cx="50" cy="56" rx="15" ry="13" fill="#5aa63c" stroke="${NEGRO}" stroke-width="2.500"/><circle cx="43" cy="43" r="6" fill="#fff" stroke="${NEGRO}" stroke-width="2.500"/><circle cx="57" cy="43" r="6" fill="#fff" stroke="${NEGRO}" stroke-width="2.500"/><circle cx="44" cy="43" r="2.200" fill="${NEGRO}"/><circle cx="56" cy="43" r="2.200" fill="${NEGRO}"/><path d="M43 59c4 4 10 4 14 0" fill="none" stroke="${NEGRO}" stroke-width="2.500" stroke-linecap="round"/>`,
	'rana-calle': `<circle cx="50" cy="50" r="32" fill="#5c616b"/><path d="M22 50h9M37 50h9M52 50h9M67 50h9" stroke="#fff" stroke-width="2.5"/><g stroke="${NEGRO}" stroke-width="2.5" stroke-linejoin="round"><path d="M31 69v-5l5-8h16l6 8h5v5z" fill="#e2293b"/><circle cx="39" cy="70" r="4" fill="#fff"/><circle cx="55" cy="70" r="4" fill="#fff"/><ellipse cx="50" cy="37" rx="12" ry="9" fill="#5aa63c"/><circle cx="44" cy="28" r="4.5" fill="#fff"/><circle cx="56" cy="28" r="4.5" fill="#fff"/></g><circle cx="44" cy="28" r="1.7" fill="${NEGRO}"/><circle cx="56" cy="28" r="1.7" fill="${NEGRO}"/><path d="M45 38c3 3 7 3 10 0" fill="none" stroke="${NEGRO}" stroke-width="2" stroke-linecap="round"/>`,
	'tira-cana': `<circle cx="50" cy="50" r="32" fill="#2f8f83"/><g stroke="${NEGRO}" stroke-width="2.5" stroke-linejoin="round"><path d="M62 43h6a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6h-6" fill="none" stroke-width="5"/><path d="M34 38h28l-2 34H36z" fill="#f7b92e"/><path d="M31 40c-2-7 4-11 8-9 2-6 12-6 14 0 6-3 13 2 11 9-3 4-7 3-9 1-3 4-8 4-10 0-4 4-11 4-14-1z" fill="#fff"/></g><path d="M42 50v14M49 50v14M56 50v14" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.7"/>`,
	'torre-cajas': `<circle cx="50" cy="50" r="32" fill="#4a9fd0"/><g stroke="${NEGRO}" stroke-width="2.5" stroke-linejoin="round"><rect x="31" y="60" width="38" height="13" fill="#f4f0e6"/><rect x="34" y="47" width="32" height="13" fill="#f0b12a"/><rect x="38" y="34" width="26" height="13" fill="#f4f0e6"/></g><path d="M32.5 63.5h35M39.5 37.5h23" stroke="#b5213c" stroke-width="4"/><path d="M42 50v8M50 50v8M58 50v8" stroke="#7a4a12" stroke-width="3.5"/><path d="M50 20v8M44 34l6-6 6 6" fill="none" stroke="${NEGRO}" stroke-width="2.5" stroke-linecap="round"/>`,
	portero: `<circle cx="50" cy="50" r="32" fill="#3b2a5c"/><g stroke="${NEGRO}" stroke-width="2.5" stroke-linejoin="round"><path d="M36 74V32a4 4 0 0 1 4-4h20a4 4 0 0 1 4 4v42z" fill="#b5213c"/><path d="M41 74V35h18v39z" fill="#ffe28a"/><circle cx="50" cy="50" r="7" fill="#5aa63c"/><path d="M40 74c0-11 4-15 10-15s10 4 10 15z" fill="#1d1d1f"/></g><path d="M44 48h12" stroke="${NEGRO}" stroke-width="4" stroke-linecap="round"/>`,
	'junta-copas': `<circle cx="50" cy="50" r="32" fill="#c2417c"/><g stroke="${NEGRO}" stroke-width="2.5" stroke-linejoin="round"><path d="M29 38l15-5 3 12a8.5 8.5 0 0 1-15 5z" fill="#ffe28a"/><path d="M71 38l-15-5-3 12a8.5 8.5 0 0 0 15 5z" fill="#ffe28a"/><path d="M41 54l5 17M59 54l-5 17M39 73l13-3M61 73l-13-3" fill="none" stroke-linecap="round"/></g><path d="M50 21v7M40 23l3 6M60 23l-3 6" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`,
	'esquiva-q': `<circle cx="50" cy="50" r="32" fill="#3f6b45"/><circle cx="50" cy="50" r="22" fill="none" stroke="#ff8b7a" stroke-width="3" stroke-dasharray="7 5"/><g stroke="${NEGRO}" stroke-width="2.5" stroke-linejoin="round"><path d="M76 24L60 30l4 3-15 15 4 4 15-15 3 4z" fill="#9fe4ff"/><ellipse cx="42" cy="60" rx="11" ry="9" fill="#8fd05a"/><circle cx="36" cy="52" r="4.5" fill="#fff"/><circle cx="48" cy="52" r="4.5" fill="#fff"/></g><circle cx="37" cy="52" r="1.7" fill="${NEGRO}"/><circle cx="49" cy="52" r="1.7" fill="${NEGRO}"/>`,
};
/** Un minijuego que esta versión de la web no conozca: una estrella */
const ESTRELLA = `<circle cx="50" cy="50" r="32" fill="#e2293b"/><path d="M50 29l6.500 13.500 15 2-11 10.300 2.700 14.700L50 62.300 36.800 69.500l2.700-14.700-11-10.300 15-2z" fill="#fff"/>`;

/** La medalla del juego. `mas`: en cuántos va primero, si son más de uno (sale «×2» en una esquina) */
export function medalla(juego: string, mas = 1) {
	return `<circle cx="50" cy="50" r="48" fill="#fff" stroke="#c9ccd1" stroke-width="1"/><path d="M27 17L22-9l15 10L50-13 63 1 78-9 73 17z" fill="#fff" stroke="#fff" stroke-width="7" stroke-linejoin="round"/>
		<circle cx="50" cy="50" r="42" fill="#f2b51d" stroke="#a86f00" stroke-width="2"/><circle cx="50" cy="50" r="35" fill="#ffe28a"/>${JUEGOS[juego as MinijuegoId] ?? ESTRELLA}
		<path d="M27 17L22-9l15 10L50-13 63 1 78-9 73 17z" fill="#ffd23f" stroke="#a86f00" stroke-width="2.500" stroke-linejoin="round"/><circle cx="50" cy="9" r="3.500" fill="#e2293b"/><circle cx="35" cy="10" r="2.500" fill="#3f7fd0"/><circle cx="65" cy="10" r="2.500" fill="#3f7fd0"/>
		${mas > 1 ? `<circle cx="81" cy="81" r="18" fill="#e2293b" stroke="#fff" stroke-width="4"/><text x="81" y="88.500" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="21" fill="#fff">×${mas}</text>` : ''}`;
}
