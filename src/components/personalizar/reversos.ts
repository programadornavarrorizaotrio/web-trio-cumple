// La parte de detrás de la carta: los diseños que se pueden elegir y cuál lleva puesto. Son dibujos propios (SVG de
// 126×176, la proporción de la carta) que se usan como imagen, así no se mezclan sus degradados. El «Clásico» es el de
// siempre (ReversoClasico.astro). De momento están todos abiertos y lo elegido se guarda en el móvil. Se elige en
// Reversos.astro y se ve al girar la carta propia en Participantes (Cromos.astro).

import { ABIERTO } from './secreto';

const CLAVE = 'trio-reverso';
export const CLASICO = 'clasico';

const polar = (r: number, g: number, cx = 63, cy = 88) => `${(cx + r * Math.cos((g * Math.PI) / 180)).toFixed(1)} ${(cy + r * Math.sin((g * Math.PI) / 180)).toFixed(1)}`;
/** Rayos de sol desde el centro */
const rayos = (n: number, color: string) =>
	Array.from({ length: n }, (_, i) => `<path d="M63 88L${polar(130, (360 / n) * i)}L${polar(130, (360 / n) * (i + 0.5))}Z" fill="${color}"/>`).join('');
/** Lo mismo repetido en rejilla, con las filas pares corridas */
const rejilla = (dx: number, dy: number, dibujo: (x: number, y: number, i: number) => string) => {
	let s = '';
	for (let f = 0, i = 0; f * dy < 176 + dy; f++) for (let x = f % 2 ? dx / 2 : 0; x < 126 + dx; x += dx) s += dibujo(x, f * dy, i++);
	return s;
};
const marco = (color: string, ancho = 2) => `<rect x="7" y="7" width="112" height="162" rx="5" fill="none" stroke="${color}" stroke-width="${ancho}"/>`;
/** La cara de Enrique, de frente y con cara de pocos amigos */
const enrique = (escala = 1, y = 88) => `<g transform="translate(63 ${y}) scale(${escala})" stroke="#0a2217" stroke-width="2" stroke-linejoin="round">
	<path d="M-22 4C-22-12-12-17 0-17S22-12 22 4C22 17 11 22 0 22S-22 17-22 4Z" fill="#5cb832"/>
	<circle cx="-14" cy="-13" r="9" fill="#5cb832"/><circle cx="14" cy="-13" r="9" fill="#5cb832"/>
	<path d="M-21-12a7 7 0 0 0 14 0zM7-12a7 7 0 0 0 14 0z" fill="#fff" stroke-width="1.4"/>
	<path d="M-17.500-12a3.500 3.500 0 0 0 7 0zM10.500-12a3.500 3.500 0 0 0 7 0z" fill="#0a2217" stroke="none"/>
	<path d="M-15 7C-6 4 6 4 13 7q3 0 3-3" fill="none" stroke-linecap="round"/></g>`;
const texto = (t: string, y: number, tam: number, relleno: string, mas = '') =>
	`<text x="63" y="${y}" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="${tam}" fill="${relleno}" ${mas}>${t}</text>`;
const nenufar = (x: number, y: number, r: number, giro = 0) =>
	`<g transform="translate(${x} ${y}) rotate(${giro})"><path d="M0 0L${r} ${-r * 0.22}A${r} ${r} 0 1 0 ${r} ${r * 0.22}Z" fill="#2f8a50" stroke="#14502f" stroke-width="1.5"/><path d="M0 0L${-r * 0.7} 0M0 0L${-r * 0.4} ${-r * 0.6}M0 0L${-r * 0.4} ${r * 0.6}M0 0L${r * 0.15} ${-r * 0.72}M0 0L${r * 0.15} ${r * 0.72}" stroke="#4fae5f" stroke-width="1.200" fill="none"/></g>`;

interface Reverso {
	id: string;
	nombre: string;
	frase: string;
	/** Lo de dentro del SVG; null: el de siempre */
	dibujo: string | null;
}

export const REVERSOS: Reverso[] = [
	{ id: CLASICO, nombre: 'Clásico', frase: 'El de toda la colección.', dibujo: null },
	{
		id: 'charca',
		nombre: 'La charca',
		frase: 'Con Enrique en su nenúfar, vigilando que nadie lo toque.',
		dibujo: `<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#1aa39a"/><stop offset="1" stop-color="#0a4346"/></linearGradient></defs><rect width="126" height="176" fill="url(#a)"/>
			${rejilla(42, 16, (x, y) => `<path d="M${x - 9} ${y}q4.500-3 9 0t9 0" fill="none" stroke="#8fe3da" stroke-opacity=".4" stroke-width="1.200"/>`)}
			${nenufar(24, 30, 15, 40)}${nenufar(104, 46, 11, 160)}${nenufar(20, 138, 12, -60)}${nenufar(100, 148, 17, 200)}
			${nenufar(63, 96, 34, 30)}${enrique(1.05, 84)}${marco('#c6f26b')}`,
	},
	{
		id: 'baraja',
		nombre: 'Baraja del casino',
		frase: 'Para quien siempre dice «la última y me voy».',
		dibujo: `<rect width="126" height="176" fill="#fffaf0"/><rect x="10" y="10" width="106" height="156" rx="4" fill="#b3122a"/>
			${rejilla(14, 7, (x, y) => (x > 12 && x < 114 && y > 12 && y < 164 ? `<path d="M${x} ${y - 5}l4.500 5-4.500 5-4.500-5z" fill="none" stroke="#ffb9b9" stroke-width=".9"/>` : ''))}
			<circle cx="63" cy="88" r="30" fill="#fffaf0"/><circle cx="63" cy="88" r="26" fill="#b3122a"/><path d="M63 68c8 10 18 14 18 23a9 9 0 0 1-15 6.500c.5 5 2 7 5 9H55c3-2 4.500-4 5-9A9 9 0 0 1 45 91c0-9 10-13 18-23z" fill="#fffaf0"/>`,
	},
	{
		id: 'seis-siete',
		nombre: 'Six seven',
		frase: 'Seis siete. Seis siete. Seis siete. 🫴🫴',
		dibujo: `<rect width="126" height="176" fill="#12402c"/>${rejilla(32, 16, (x, y, i) => `<text x="${x}" y="${y + 6}" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="13" fill="${i % 3 ? '#1d6b45' : '#2c8a5b'}" transform="rotate(-12 ${x} ${y})">67</text>`)}
			<circle cx="63" cy="88" r="35" fill="#c6f26b" stroke="#0a2217" stroke-width="3"/>${texto('67', 104, 44, '#0a2217')}${marco('#c6f26b')}`,
	},
	{
		id: 'neon',
		nombre: 'Riverland',
		frase: 'Suena a bajos. Y a vecino llamando a la puerta.',
		dibujo: `<defs><radialGradient id="a"><stop stop-color="#ff2fd6"/><stop offset="1" stop-color="#1a0522"/></radialGradient></defs><rect width="126" height="176" fill="url(#a)"/>${rayos(18, 'rgb(0 0 0 / .35)')}
			<circle cx="63" cy="88" r="38" fill="#0b0b0b" stroke="#7dff9a" stroke-width="2"/><g fill="none" stroke="#3a3a3a" stroke-width="1.200"><circle cx="63" cy="88" r="33"/><circle cx="63" cy="88" r="28"/><circle cx="63" cy="88" r="23"/></g>
			<circle cx="63" cy="88" r="16" fill="#ff2fd6"/><circle cx="63" cy="88" r="3" fill="#0b0b0b"/><path d="M42 66a30 30 0 0 1 12-7M84 110a30 30 0 0 1-12 7" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2.500" stroke-linecap="round"/>${marco('#7dff9a')}`,
	},
	{
		id: 'huerta',
		nombre: 'Limones',
		frase: 'De la huerta murciana. Exprimir con moderación.',
		dibujo: `<rect width="126" height="176" fill="#7cc4ea"/>${rejilla(36, 25, (x, y, i) => `<g transform="translate(${x} ${y}) rotate(${(i * 47) % 360})" stroke="#0a2217" stroke-width="1.400" stroke-linejoin="round"><path d="M0-9c5-7 12-6 14-9-1 8-7 12-14 9z" fill="#3f9b46"/><path d="M-13 0c2-1 3-9 12-9s11 8 14 9c-3 1-5 9-14 9S-11 1-13 0z" fill="#ffdc3d"/><path d="M-6-4q4-3 8-2" fill="none" stroke="#fff" stroke-linecap="round"/></g>`)}${marco('#fffaf0', 3)}`,
	},
	{
		id: 'tuenti',
		nombre: 'Tuenti 2008',
		frase: 'Te han etiquetado en 67 fotos. En ninguna sales bien.',
		dibujo: `<rect width="126" height="176" fill="#3b6ea5"/>${rejilla(21, 18, (x, y, i) => `<g transform="translate(${x} ${y})" fill="${i % 4 ? '#4d80b8' : '#7fb0e2'}"><circle cy="-3" r="3.200"/><path d="M-5.500 6c0-8 11-8 11 0z"/></g>`)}
			<g transform="rotate(-7 63 88)"><rect x="29" y="50" width="68" height="78" rx="2" fill="#fff" stroke="#1f3f63" stroke-width="2"/><rect x="34" y="55" width="58" height="54" fill="#cfe3f7"/>${enrique(1, 84)}<path d="M40 118h46" stroke="#9bb4cc" stroke-width="3" stroke-linecap="round"/></g>${marco('#fff')}`,
	},
	{
		id: 'isla',
		nombre: 'La isla',
		frase: 'Cambio dos ovejas por un trigo. Última oferta.',
		dibujo: `<rect width="126" height="176" fill="#2f7fb5"/>${(() => {
			const c = ['#e8b93a', '#5da845', '#c9622c', '#8f9aa3', '#2d6b36', '#e6d199'];
			const r = 17;
			const h = r * Math.sqrt(3);
			const hex = (x: number, y: number, i: number) => `<path d="M${[0, 60, 120, 180, 240, 300].map((g) => polar(r - 1, g + 30, x, y)).join('L')}Z" fill="${c[i % c.length]}" stroke="#f6e3b0" stroke-width="2"/>`;
			const filas = [3, 4, 3, 4, 3];
			let i = 0;
			return filas.map((n, f) => Array.from({ length: n }, (_, k) => hex(63 + (k - (n - 1) / 2) * h, 88 + (f - 2) * r * 1.5, (i++ * 5 + f) % 7)).join('')).join('');
		})()}<circle cx="63" cy="88" r="10" fill="#fff6dd" stroke="#3a2412" stroke-width="1.500"/>${texto('7', 93, 14, '#c0281c')}${marco('#f6e3b0')}`,
	},
	{
		id: 'nochevieja',
		nombre: 'Nochevieja',
		frase: 'Doce campanadas, doce moscas.',
		dibujo: `<rect width="126" height="176" fill="#0c0c14"/>${[[30, 38, 20, '#f6d36b'], [98, 30, 14, '#ff6fae'], [100, 140, 19, '#f6d36b'], [26, 146, 13, '#7fd6ff']]
			.map(([x, y, r, k]) => Array.from({ length: 12 }, (_, i) => `<path d="M${polar(Number(r) * 0.35, i * 30, Number(x), Number(y))}L${polar(Number(r), i * 30, Number(x), Number(y))}" stroke="${k}" stroke-width="1.600" stroke-linecap="round"/><circle cx="${polar(Number(r) + 3, i * 30, Number(x), Number(y)).replace(' ', '" cy="')}" r="1" fill="${k}"/>`).join(''))
			.join('')}
			<circle cx="63" cy="88" r="31" fill="#fffaf0" stroke="#f6d36b" stroke-width="4"/>${Array.from({ length: 12 }, (_, i) => `<path d="M${polar(24, i * 30)}L${polar(28, i * 30)}" stroke="#0c0c14" stroke-width="2.200"/>`).join('')}<path d="M63 88V69M63 88l-5-12" stroke="#0c0c14" stroke-width="3" stroke-linecap="round"/><circle cx="63" cy="88" r="3" fill="#d8283a"/>${marco('#f6d36b')}`,
	},
];

const svg = (dibujo: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 126 176" width="630" height="880">${dibujo.replace(/\s*\n\s*/g, '')}</svg>`)}`;
/** El dibujo como imagen, o null si es el clásico */
export const imagenReverso = (r: Reverso) => (r.dibujo ? svg(r.dibujo) : null);

/** El que lleva puesto (si ya no existe, o mientras sea secreto, el clásico) */
export function reversoPuesto(): Reverso {
	if (!ABIERTO.reverso) return REVERSOS[0];
	let id: string | null = null;
	try {
		id = localStorage.getItem(CLAVE);
	} catch {
		// Sin almacenamiento: el clásico
	}
	return REVERSOS.find((r) => r.id === id) ?? REVERSOS[0];
}
export function guardarReverso(id: string) {
	try {
		if (id === CLASICO) localStorage.removeItem(CLAVE);
		else localStorage.setItem(CLAVE, id);
	} catch {
		// Sin almacenamiento: le dura hasta que se recargue
	}
}
/** Cambia lo que se ve detrás de la carta: `dorso` lleva dentro el clásico y un <img data-reverso> para los demás */
export function pintarReverso(dorso: HTMLElement, r: Reverso) {
	const img = dorso.querySelector<HTMLImageElement>('[data-reverso]')!;
	const src = imagenReverso(r);
	img.hidden = !src;
	if (src) img.src = src;
}
