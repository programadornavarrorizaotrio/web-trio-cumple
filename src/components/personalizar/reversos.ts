// La parte de detrás de la carta: los diseños que se pueden elegir y cuál lleva puesto. Son dibujos propios (SVG de
// 126×176, la proporción de la carta) que se usan como imagen, así no se mezclan sus degradados. El «Clásico» es el de
// siempre (ReversoClasico.astro). Lo elegido se guarda en el móvil. Se elige en Personalizar (reversosPanel.ts) y se ve al
// girar la carta propia en Participantes (Cromos.astro). CARGARLO SOLO CON `import()` y si `personalizar()` dice que sí
// (secreto.ts): de momento solo lo ven los admins.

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
/** Una línea de texto que ocupa siempre el mismo ancho, tenga el móvil la letra que tenga */
const linea = (t: string, x: number, y: number, tam: number, ancho: number, relleno: string) =>
	`<text x="${x}" y="${y}" text-anchor="middle" textLength="${ancho}" lengthAdjust="spacingAndGlyphs" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="${tam}" fill="${relleno}">${t}</text>`;
const corazon = 'M0 13C-19 0-15-13-7-13-3-13 0-10 0-7 0-10 3-13 7-13 15-13 19 0 0 13z';
const nenufar = (x: number, y: number, r: number, giro = 0) =>
	`<g transform="translate(${x} ${y}) rotate(${giro})"><path d="M0 0L${r} ${-r * 0.22}A${r} ${r} 0 1 0 ${r} ${r * 0.22}Z" fill="#2f8a50" stroke="#14502f" stroke-width="1.5"/><path d="M0 0L${-r * 0.7} 0M0 0L${-r * 0.4} ${-r * 0.6}M0 0L${-r * 0.4} ${r * 0.6}M0 0L${r * 0.15} ${-r * 0.72}M0 0L${r * 0.15} ${r * 0.72}" stroke="#4fae5f" stroke-width="1.200" fill="none"/></g>`;

export interface Reverso {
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
	{
		id: 'espaldas',
		nombre: 'De espaldas',
		frase: 'La parte de detrás. Literalmente.',
		dibujo: `<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#ffd98a"/><stop offset="1" stop-color="#f28f6b"/></linearGradient></defs><rect width="126" height="176" fill="url(#a)"/><circle cx="63" cy="58" r="50" fill="#ffeab8" fill-opacity=".6"/>
			<g stroke="#0a2217" stroke-width="2.500" stroke-linejoin="round"><path d="M12 180C10 128 30 108 63 108s53 20 51 72z" fill="#5cb832"/><circle cx="37" cy="36" r="16" fill="#5cb832"/><circle cx="89" cy="36" r="16" fill="#5cb832"/><path d="M20 66c0-28 18-38 43-38s43 10 43 38c0 26-20 40-43 40S20 92 20 66z" fill="#5cb832"/>
			<path d="M36 101c16 9 38 9 54 0l3 9c-18 10-42 10-60 0z" fill="#15181a"/></g>
			<g fill="#3f9326"><ellipse cx="45" cy="56" rx="7" ry="5"/><ellipse cx="78" cy="48" rx="5" ry="4"/><ellipse cx="74" cy="76" rx="8" ry="5.500"/><circle cx="51" cy="82" r="3"/><circle cx="24" cy="150" r="5"/><circle cx="104" cy="144" r="4"/></g>
			<g transform="rotate(-5 63 142)"><rect x="33" y="125" width="60" height="35" fill="#fffdf3" stroke="#0a2217" stroke-width="1.500"/><path d="M52 121h22v8H52z" fill="#f6e08a" fill-opacity=".9"/>${linea('TÍRAME', 63, 142, 13, 44, '#c0281c')}${linea('AL AGUA', 63, 154, 11, 46, '#c0281c')}</g>${marco('#fffaf0')}`,
	},
	{
		id: 'pasaporte',
		nombre: 'Pasaporte',
		frase: 'Válido en Trioland y en la barra de cualquier bar.',
		dibujo: `<rect width="126" height="176" fill="#6b1427"/>${rejilla(12, 8, (x, y) => `<path d="M${x - 6} ${y}q3-3 6 0t6 0" fill="none" stroke="#7d2036" stroke-width="1"/>`)}
			${linea('TRIOLAND', 63, 34, 15, 82, '#e9c46a')}${linea('REINO DE LA CHARCA', 63, 44, 6.5, 70, '#e9c46a')}
			<circle cx="63" cy="88" r="31" fill="none" stroke="#e9c46a" stroke-width="2"/><circle cx="63" cy="88" r="27" fill="#4f0d1b" stroke="#e9c46a" stroke-width=".8"/>
			${Array.from({ length: 24 }, (_, i) => `<path d="M${polar(32, i * 15)}L${polar(i % 2 ? 35 : 38, i * 15)}" stroke="#e9c46a" stroke-width="1.600" stroke-linecap="round"/>`).join('')}${enrique(0.88, 88)}
			${linea('PASAPORTE', 63, 146, 13, 78, '#e9c46a')}<g fill="none" stroke="#e9c46a" stroke-width="1.500"><rect x="54" y="152" width="18" height="10" rx="1.500"/><circle cx="63" cy="157" r="2.600"/><path d="M54 157h6M66 157h6"/></g>${marco('#e9c46a', 1.2)}`,
	},
	{
		id: 'sardinas',
		nombre: 'Lata de sardinas',
		frase: 'Así vamos a estar en la pista de baile.',
		dibujo: `<rect width="126" height="176" fill="#f3b61f"/>${rayos(20, '#f7cb55')}
			<rect x="15" y="26" width="96" height="136" rx="20" fill="#cfd8dc" stroke="#22333b" stroke-width="2.500"/><rect x="22" y="33" width="82" height="122" rx="15" fill="#b9791a" stroke="#22333b" stroke-width="1.500"/>
			${[33.5, 53, 73, 92.5].map((x, i) => `<g transform="translate(${x} 97) scale(1 ${i % 2 ? -1 : 1})" stroke="#22333b" stroke-width="1.300" stroke-linejoin="round"><path d="M0 34l-8 14q8-4 16 0z" fill="#6f8fa3"/><path d="M0-50c9 8 10 26 9 46C8 14 5 28 0 38-5 28-8 14-9-4c-1-20 0-38 9-46z" fill="#a9c3d1"/><path d="M0-50c9 8 10 26 9 46C8 14 5 28 0 38z" fill="#7d9eb1" stroke="none"/><path d="M-8.500-30q8.500 7 17 0" fill="none"/><circle cx="-3.500" cy="-37" r="2.200" fill="#fff"/><circle cx="-3.500" cy="-37" r=".8" fill="#22333b"/></g>`).join('')}
			${enrique(0.95, 100)}
			<g stroke="#22333b" stroke-width="2"><rect x="17" y="15" width="92" height="20" rx="10" fill="#e4eaed"/><path d="M24 21h72" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M26 29h74" stroke="#9fb0b8" stroke-width="2" stroke-linecap="round"/><path d="M109 25h9" stroke-width="4"/><circle cx="117" cy="25" r="5" fill="none" stroke-width="2.500"/></g>`,
	},
	{
		id: 'cajetilla',
		nombre: 'Cajetilla',
		frase: 'Veinte unidades. Te piden diecinueve.',
		dibujo: `<rect width="126" height="176" fill="#0f5a4a"/><path d="M0 0h126v44H0z" fill="#0b463a"/><path d="M0 44h126" stroke="#062a23" stroke-width="2"/><path d="M0 47h126" stroke="#e9c46a" stroke-width="1.200"/><path d="M56 0h14v44H56z" fill="#e9c46a"/>
			${linea('NENÚFAR', 63, 66, 17, 88, '#fff6dd')}${linea('RUBIOS CON BRANQUIAS', 63, 75, 6, 74, '#e9c46a')}<g transform="translate(0 4)">${enrique(0.72, 94)}</g>
			<rect x="6" y="122" width="114" height="48" fill="#fff" stroke="#111" stroke-width="3"/>${linea('Reservar en el estanco', 63, 138, 9.5, 100, '#111')}${linea('perjudica gravemente', 63, 150, 9.5, 100, '#111')}${linea('tu cartera', 63, 162, 9.5, 48, '#111')}`,
	},
	{
		id: 'pantallazo',
		nombre: 'Pantallazo azul',
		frase: 'enriquIA ha dejado de funcionar. Otra vez.',
		dibujo: `<rect width="126" height="176" fill="#0b63c9"/><text x="14" y="50" font-family="Arial, sans-serif" font-size="40" fill="#fff">:(</text>
			<g font-family="Arial, sans-serif" fill="#fff" font-size="8">${['Tu carta ha tenido', 'un problema y ahora', 'es una rana.'].map((t, i) => `<text x="14" y="${70 + i * 11}">${t}</text>`).join('')}<text x="14" y="110" font-weight="700">67 % completado</text></g>
			<rect x="14" y="120" width="42" height="42" fill="#fff"/>${['.##.##.', '#ox#ox#', '#######', '#xxxxx#', '#######', '.#####.', '##...##']
				.map((f, y) => [...f].map((c, x) => (c === '.' ? '' : `<path d="M${17.5 + x * 5} ${123.5 + y * 5}h5v5h-5z" fill="${c === '#' ? '#2f9e3f' : c === 'x' ? '#0a2217' : '#fff'}"/>`)).join(''))
				.join('')}
			<g font-family="Arial, sans-serif" fill="#cfe3ff" font-size="5.500"><text x="61" y="129">Código de error:</text><text x="61" y="138" fill="#fff" font-weight="700">RANA_MOJADA</text><text x="61" y="151">Prueba a tirarla</text><text x="61" y="159">al agua otra vez.</text></g>`,
	},
	{
		id: 'wordle',
		nombre: 'Wordle',
		frase: 'A la quinta y sin chivatazos. Dice.',
		dibujo: `<rect width="126" height="176" fill="#14201a"/>${(() => {
			const color = { g: '#3f9b46', a: '#d1a51e', n: '#48544c' };
			return (['PLAYAnnana', 'TRIOSnanng', 'SALSAagnna', 'RAMASggngg', 'RANASggggg', '     vvvvv'] as const)
				.map((f, y) =>
					Array.from({ length: 5 }, (_, x) => {
						const c = color[f[5 + x] as 'g' | 'a' | 'n'];
						const [X, Y] = [12 + x * 20.8, 27 + y * 20.8];
						return `<rect x="${X}" y="${Y}" width="18.800" height="18.800" rx="2" fill="${c ?? 'none'}" stroke="${c ?? '#48544c'}" stroke-width="1.500"/><text x="${X + 9.4}" y="${Y + 14.2}" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="13.500" fill="#fff">${f[x].trim()}</text>`;
					}).join(''),
				)
				.join('');
		})()}${linea('TRIORDLE', 63, 20, 11, 60, '#c6f26b')}<path d="M43 160h40" stroke="#c6f26b" stroke-width="3" stroke-linecap="round"/>`,
	},
	{
		id: 'azulejo',
		nombre: 'Azulejo',
		frase: 'Del baño de tu abuela. Encaja con el de al lado.',
		dibujo: `<rect width="126" height="176" fill="#d9d2bf"/>${Array.from({ length: 18 }, (_, i) => {
			const [x, y] = [(i % 3) * 42, Math.floor(i / 3) * 42 - 38];
			const flor = [45, 135, 225, 315].map((g) => `<ellipse cx="21" cy="11" rx="4" ry="8" fill="#1f5fae" transform="rotate(${g} 21 21)"/>`).join('');
			return `<g transform="translate(${x} ${y})"><path d="M.8.8h40.400v40.400H.8z" fill="#fbf8ef"/><path d="M.8 14A13.200 13.200 0 0 0 14 .8H.8zM28 .8A13.200 13.200 0 0 0 41.200 14V.8zM41.200 28A13.200 13.200 0 0 0 28 41.200h13.200zM14 41.200A13.200 13.200 0 0 0 .8 28v13.200z" fill="#1f5fae"/><path d="M.8 9A8.200 8.200 0 0 0 9 .8H.8zM33 .8A8.200 8.200 0 0 0 41.200 9V.8zM41.200 33A8.200 8.200 0 0 0 33 41.200h8.200zM9 41.200A8.200 8.200 0 0 0 .8 33v8.200z" fill="#f2b632"/>${
				i === 7 ? '' : `${flor}<path d="M21 14l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#f2b632"/>`
			}</g>`;
		}).join('')}${enrique(0.72, 67)}<path d="M85 137l8 3 2 6 8 2 3 8 8 3 3 12M95 146l-4 7M106 156l8-5" fill="none" stroke="#4a4a45" stroke-width=".8" stroke-linejoin="round" stroke-linecap="round"/>`,
	},
	{
		id: 'vhs',
		nombre: 'Cinta de vídeo',
		frase: 'Rebobinar antes de devolver.',
		dibujo: `<rect width="126" height="176" fill="#f4e4c6"/>${['#d8433b', '#f08a32', '#f6c945', '#3f9b8e', '#2d5f8a'].map((c, i) => `<path d="M${-60 + i * 11} 176L${66 + i * 11} 0h11L${-49 + i * 11} 176z" fill="${c}"/>`).join('')}
			<g transform="rotate(-6 63 92)"><rect x="8" y="58" width="110" height="68" rx="4" fill="#1b1b1f" stroke="#000" stroke-width="1.500"/><path d="M12 121h102" stroke="#3a3a40" stroke-width="2"/>
			<rect x="15" y="63" width="96" height="24" rx="1.500" fill="#fffdf3"/><path d="M19 74h88M19 83h88" stroke="#a9c6e6" stroke-width=".7"/><path d="M15 63h96v3H15z" fill="#d8433b"/>
			<g font-family="Comic Sans MS, Chalkboard SE, cursive" font-size="8" fill="#1c3f7a"><text x="20" y="73.500" textLength="62" lengthAdjust="spacingAndGlyphs">Comunión prima</text><path d="M18 71l67-1" stroke="#c0281c" stroke-width="1.500"/><text x="20" y="82.500" font-weight="700" textLength="84" lengthAdjust="spacingAndGlyphs">TRIO · NO BORRAR!!</text></g>
			<rect x="26" y="92" width="74" height="24" rx="3" fill="#0b0b0d" stroke="#3a3a40"/>${[42, 84].map((x, k) => `<circle cx="${x}" cy="104" r="${k ? 9 : 11}" fill="#4a3a32"/><circle cx="${x}" cy="104" r="6" fill="#f4f4f4"/>${[0, 60, 120].map((g) => `<path d="M${polar(5.5, g, x, 104)}L${polar(5.5, g + 180, x, 104)}" stroke="#1b1b1f" stroke-width="1.500"/>`).join('')}`).join('')}</g>
			${linea('VHS', 28, 32, 20, 38, '#1b1b1f')}${linea('E-180', 100, 162, 11, 34, '#1b1b1f')}`,
	},
	{
		id: 'luna',
		nombre: 'Luna llena',
		frase: 'La carta de los que no duermen.',
		dibujo: `<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#0b1038"/><stop offset=".7" stop-color="#3a3f86"/><stop offset="1" stop-color="#6c5ea6"/></linearGradient><radialGradient id="b"><stop stop-color="#fff3c4" stop-opacity=".55"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></radialGradient></defs><rect width="126" height="176" fill="url(#a)"/>
			${rejilla(29, 17, (x, y, i) => (y < 110 ? `<circle cx="${x + ((i * 7) % 11)}" cy="${y + ((i * 5) % 9)}" r="${i % 3 ? 0.7 : 1.3}" fill="#fff"/>` : ''))}<circle cx="63" cy="54" r="52" fill="url(#b)"/>
			<circle cx="63" cy="54" r="31" fill="#fff3c4"/><g fill="#ecd99a"><circle cx="51" cy="44" r="6"/><circle cx="74" cy="60" r="8"/><circle cx="55" cy="68" r="4"/><circle cx="73" cy="38" r="3"/></g>
			<path d="M0 116q30-14 62-4t64-6v70H0z" fill="#161b4a"/><path d="M0 126h126v50H0z" fill="#1d2a66"/><g stroke="#fff3c4" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"><path d="M44 132h38M50 160h26M38 166h16M74 168h18"/></g>
			${nenufar(63, 143, 22, 25)}${enrique(0.85, 134)}<g transform="translate(63 134) scale(.85)"><path d="M-22-13a8 8 0 0 0 16 0a8 8 0 0 0-16 0zM6-13a8 8 0 0 0 16 0a8 8 0 0 0-16 0z" fill="#5cb832"/><path d="M-21-11q7 5 14 0M7-11q7 5 14 0" fill="none" stroke="#0a2217" stroke-width="2" stroke-linecap="round"/></g>
			<g font-family="Arial Black, Arial, sans-serif" font-weight="900" fill="#c6f26b"><text x="90" y="126" font-size="9">z</text><text x="97" y="116" font-size="12">z</text><text x="105" y="103" font-size="16">Z</text></g>${marco('#fff3c4', 1.2)}`,
	},
	{
		id: 'chuleton',
		nombre: 'Chuletón',
		frase: 'Poco hecho. Como los preparativos.',
		dibujo: `<rect width="126" height="176" fill="#fff8ee"/>${Array.from({ length: 7 }, (_, i) => `<path d="M${i * 18} 0h9v176h-9z" fill="#d22f2f" fill-opacity=".55"/>`).join('')}${Array.from({ length: 10 }, (_, i) => `<path d="M0 ${i * 18}h126v9H0z" fill="#d22f2f" fill-opacity=".55"/>`).join('')}
			<ellipse cx="63" cy="91" rx="51" ry="52" fill="#000" fill-opacity=".18"/><circle cx="63" cy="88" r="51" fill="#fff" stroke="#c9d3d6" stroke-width="1.500"/><circle cx="63" cy="88" r="42" fill="none" stroke="#dfe6e8" stroke-width="2"/>
			<g transform="rotate(-14 63 88)" stroke-linejoin="round"><path d="M31 74c2-18 20-24 36-20 18 4 32 12 30 32-2 22-20 40-38 38-12-1-9-14-16-22-6-8-13-16-12-28z" fill="#ffe6cf" stroke="#4a1710" stroke-width="2.500"/><path d="M36 75c3-13 17-18 30-15 15 3 27 10 26 26-2 18-17 33-31 32-8-1-7-12-13-20-6-8-13-13-12-23z" fill="#a83227"/><path d="M46 66l34 34M58 62l30 30M42 78l27 34" stroke="#5f150f" stroke-width="3.500" stroke-linecap="round"/><path d="M33 68c10 4 24 3 34-6l6 5c-6 8-14 10-17 14-3 5-1 14-4 24l-7-4c1-9 0-16-4-19-3-3-7-4-9-5z" fill="#fff4e2" stroke="#4a1710" stroke-width="1.800"/></g>
			<g fill="#3f9b46" stroke="#1d5a28" stroke-width="1"><circle cx="92" cy="118" r="5"/><circle cx="99" cy="112" r="4.500"/><circle cx="100" cy="120" r="4"/></g>${marco('#fff8ee', 3)}`,
	},
	{
		id: 'amor',
		nombre: 'Carta de amor',
		frase: 'Sin remitente. Tú sabrás.',
		dibujo: `<rect width="126" height="176" fill="#f9b4c6"/><path d="M0 0l63 100L0 176z" fill="#f7a3b9"/><path d="M126 0L63 100l63 76z" fill="#f7a3b9"/><path d="M0 176l63-86 63 86z" fill="#fbc6d4" stroke="#d96a8a" stroke-width="1.500" stroke-linejoin="round"/>
			<path d="M0 0h126L69 99q-6 8-12 0z" fill="#000" fill-opacity=".1" transform="translate(0 3)"/><path d="M0 0h126L69 97q-6 8-12 0z" fill="#fdd7e1" stroke="#d96a8a" stroke-width="1.500" stroke-linejoin="round"/>
			${[[35, 14, 0.5], [63, 22, 0.65], [91, 14, 0.5], [49, 38, 0.45], [77, 38, 0.45]].map(([x, y, s]) => `<path transform="translate(${x} ${y}) scale(${s})" d="${corazon}" fill="#f28aa6"/>`).join('')}
			<path transform="translate(64 95) scale(1.95)" d="${corazon}" fill="#6d0f22" fill-opacity=".35"/><path transform="translate(63 92) scale(1.95)" d="${corazon}" fill="#c91f3f" stroke="#8c1029" stroke-width="1" stroke-linejoin="round"/>${enrique(0.6, 91)}
			<g font-family="Snell Roundhand, Brush Script MT, cursive" font-style="italic" fill="#8c1029" text-anchor="middle"><text x="63" y="150" font-size="17">Para ti</text><text x="63" y="163" font-size="10" textLength="78" lengthAdjust="spacingAndGlyphs">de quien te mira la carta</text></g>`,
	},
	{
		id: 'entrada',
		nombre: 'Entrada de la fiesta',
		frase: 'No se admiten devoluciones. Ni excusas.',
		dibujo: `<rect width="126" height="176" fill="#12203f"/>${rejilla(23, 15, (x, y, i) => `<rect x="${x + ((i * 7) % 9)}" y="${y + ((i * 5) % 8)}" width="5" height="2.600" rx=".6" fill="${['#ff6fae', '#c6f26b', '#7fd6ff', '#f6d36b'][i % 4]}" transform="rotate(${(i * 53) % 180} ${x} ${y})"/>`)}
			<path d="M20 12h86a5 5 0 0 0 5 5v103a7 7 0 0 0 0 14v25a5 5 0 0 0-5 5H20a5 5 0 0 0-5-5v-25a7 7 0 0 0 0-14V17a5 5 0 0 0 5-5z" fill="#ffe9a8" stroke="#b8862b" stroke-width="1.500"/>
			<path d="M24 127h78" stroke="#b8862b" stroke-width="1.500" stroke-dasharray="4 3"/>${linea('TRIO FELIZ', 63, 33, 14, 82, '#14432c')}${linea('4ª EDICIÓN', 63, 43, 7.5, 50, '#b0301f')}
			<circle cx="63" cy="70" r="22" fill="#14432c"/>${enrique(0.78, 71)}${linea('27 FEB 2027', 63, 108, 13, 82, '#b0301f')}${linea('ADMITE UNA RANA', 63, 119, 7, 66, '#14432c')}
			${Array.from({ length: 26 }, (_, i) => `<path d="M${27 + i * 2.8} 139v14" stroke="#1b1b1f" stroke-width="${[1.8, 0.8, 1.2, 0.8, 2][(i * 3) % 5]}"/>`).join('')}<text x="63" y="160" text-anchor="middle" font-family="Courier New, monospace" font-size="6" fill="#1b1b1f">67 6767 270227</text>`,
	},
	{
		id: 'anis',
		nombre: 'Anís de la Rana',
		frase: 'No desbloqueaba nada. O sí.',
		dibujo: `<defs><linearGradient id="a" x2="1"><stop stop-color="#b9d3ea"/><stop offset=".25" stop-color="#f6fbff"/><stop offset=".6" stop-color="#cfe2f3"/><stop offset="1" stop-color="#8fb0cf"/></linearGradient></defs><rect width="126" height="176" fill="url(#a)"/>
			${rejilla(18, 9, (x, y) => `<path d="M${x} ${y - 9}l9 9-9 9-9-9z" fill="#fff" fill-opacity=".28" stroke="#7d9fc2" stroke-opacity=".6" stroke-width=".9"/><path d="M${x} ${y - 9}l9 9h-18z" fill="#fff" fill-opacity=".35"/>`)}
			<path d="M0 14h126v9H0zM0 153h126v9H0z" fill="#c8102e"/><path d="M0 25h126M0 151h126" stroke="#e3b23c" stroke-width="2"/>
			<rect x="13" y="34" width="100" height="108" rx="7" fill="#fff3cf" stroke="#7a1020" stroke-width="2.500"/><rect x="17.500" y="38.500" width="91" height="99" rx="4" fill="none" stroke="#e3b23c" stroke-width="1.500"/>
			${linea('ANÍS', 63, 59, 19, 52, '#7a1020')}${linea('DE LA RANA', 63, 69, 8.5, 62, '#14432c')}
			<circle cx="63" cy="96" r="22" fill="#8f6bd1" stroke="#7a1020" stroke-width="1.500"/>${Array.from({ length: 10 }, (_, i) => `<path d="M${polar(25, i * 36, 63, 96)}L${polar(i % 2 ? 27 : 29, i * 36, 63, 96)}" stroke="#e3b23c" stroke-width="2" stroke-linecap="round"/>`).join('')}
			${enrique(0.78, 98)}<g transform="translate(63 98) scale(.78)" stroke="#0a2217" stroke-linecap="round" stroke-linejoin="round"><circle cx="-14" cy="-13" r="7.500" fill="#fff" stroke-width="1.600"/><circle cx="14" cy="-13" r="7.500" fill="#fff" stroke-width="1.600"/><path d="M-14-13a2 2 0 0 1 3.500 1 4 4 0 0 1-7.500 1 5 5 0 0 1 4-7M14-13a2 2 0 0 0-3.500 1 4 4 0 0 0 7.500 1 5 5 0 0 0-4-7" fill="none" stroke-width="1.700"/></g>
			${linea('67 % VOL. · MUY DULCE', 63, 131, 6.5, 76, '#7a1020')}`,
	},
];

const svg = (dibujo: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 126 176" width="630" height="880">${dibujo.replace(/\s*\n\s*/g, '')}</svg>`)}`;
/** El dibujo como imagen, o null si es el clásico */
export const imagenReverso = (r: Reverso) => (r.dibujo ? svg(r.dibujo) : null);

/** El que lleva puesto (si ya no existe, el clásico) */
export function reversoPuesto(): Reverso {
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
