// Dibujos propios de lo que se vende sin foto: vapers, portadas de libros (no son las de verdad), cajas de condones y las
// sustancias inventadas. SVG como imagen (data URI), para usarlos en un <img> como si fueran una foto.
const svg = (w: number, h: number, dentro: string) =>
	`data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 3}" height="${h * 3}">${dentro}</svg>`)}`;
const SANS = 'font-family="Arial, Helvetica, sans-serif" font-weight="900"';
const SERIF = 'font-family="Georgia, Times New Roman, serif"';

/** Vaper: el cacharro sobre un fondo claro, en 4:5 como las fotos del estanco */
export function vaper(p: { marca: string; nombre: string; fondo: string; texto: string }) {
	const sabor = p.nombre.split(' · ')[0].split(' ').pop()!;
	return svg(
		80,
		100,
		`<defs><linearGradient id="c" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${p.fondo}"/><stop offset="1" stop-color="${p.fondo}" stop-opacity=".55"/></linearGradient></defs>
		<rect width="80" height="100" fill="#f4f1ec"/><ellipse cx="40" cy="92" rx="22" ry="3" fill="#000" opacity=".15"/>
		<path d="M33 18V9q0-3 3-3h8q3 0 3 3v9z" fill="#2b2b2e"/><rect x="24" y="17" width="32" height="74" rx="9" fill="#fff"/><rect x="24" y="17" width="32" height="74" rx="9" fill="url(#c)"/>
		<rect x="28" y="21" width="4" height="62" rx="2" fill="#fff" opacity=".45"/>
		<text transform="translate(45 82) rotate(-90)" ${SANS} font-size="10.500" fill="${p.texto}">${p.marca}</text>
		<rect x="0" y="85" width="80" height="15" fill="#fff"/><text x="40" y="95.500" text-anchor="middle" ${SANS} font-size="8.500" fill="#1d1d1f">${sabor}</text>`,
	);
}

/** El motivo de cada portada, en 120×180, por encima del título (de y=14 a y=100) */
const MOTIVOS: Record<string, (a: string, t: string) => string> = {
	circulos: (a, t) => `<circle cx="42" cy="54" r="26" fill="${a}"/><circle cx="78" cy="54" r="26" fill="${t}" opacity=".85"/><path d="M60 35.300a26 26 0 0 1 0 37.400 26 26 0 0 1 0-37.400z" fill="#fff"/>`,
	linterna: (a, t) => `<path d="M44 60 112 22v76z" fill="${a}" opacity=".9"/><path d="M8 54h22l14-8v30l-14-8H8z" fill="${t}"/><rect x="15" y="57" width="8" height="4" rx="2" fill="${a}"/>`,
	corazon: (a, t) => `<circle cx="60" cy="54" r="38" fill="${a}"/><path d="M60 80C30 60 34 34 48 34q8 0 12 9 4-9 12-9c14 0 18 26-12 46z" fill="${t}"/>`,
	puerta: (a, t) => `<rect x="34" y="16" width="52" height="82" fill="${a}"/><path d="M34 16 68 26v80L34 98z" fill="${t}"/><circle cx="62" cy="66" r="2.500" fill="${a}"/><path d="M86 98 116 112H68z" fill="${a}" opacity=".35"/>`,
	dos: (a) => `<text x="60" y="98" text-anchor="middle" ${SERIF} font-weight="700" font-size="112" fill="${a}">2</text>`,
	franjas: (a, t) => `<path d="M0 30h120v16H0z" fill="${a}"/><path d="M0 54h120v16H0z" fill="${t}"/><path d="M0 78h120v16H0z" fill="#f2b705"/><circle cx="60" cy="62" r="21" fill="#1d1a26"/><path d="M52 74V60q0-8 8-8t8 8v14z" fill="${a}"/>`,
	rascacielos: (a) => `<path d="M46 100V44h6V30h5V12h6v18h5v14h6v56z" fill="${a}"/><path d="M52 52h4v5h-4zM64 52h4v5h-4zM52 64h4v5h-4zM64 64h4v5h-4zM52 76h4v5h-4zM64 76h4v5h-4z" fill="#ffd23f"/><path d="M60 40c14-8 30-4 32 8-10-4-18-1-28 6z" fill="#2b1a10"/><path d="M8 100V70h16v30zM92 100V62h20v38z" fill="${a}" opacity=".45"/>`,
	bocadillos: (a) => `<path d="M10 18h84q6 0 6 6v32q0 6-6 6H40L26 76V62H16q-6 0-6-6z" fill="${a}"/><path d="M20 30h66M20 40h70M20 50h52" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M84 74h22q5 0 5 5v10q0 5-5 5h-4v7l-8-7H84q-5 0-5-5V79q0-5 5-5z" fill="#fff"/><path d="M88 84h2M95 84h2M102 84h2" stroke="${a}" stroke-width="3.500" stroke-linecap="round"/>`,
	silueta: (a) => `<g fill="none" stroke="${a}" stroke-width="3" stroke-dasharray="5 5" stroke-linecap="round"><circle cx="60" cy="34" r="15"/><path d="M30 100c0-28 12-42 30-42s30 14 30 42"/></g>`,
	escoba: (a, t) => `<circle cx="80" cy="42" r="26" fill="${a}"/><path d="M14 92 84 34" stroke="${t}" stroke-width="4" stroke-linecap="round"/><path d="M34 76 8 84l4 16 18-2 12-12z" fill="${t}"/><path d="M13 92l12-9M20 97l12-10" stroke="#2f3e2b" stroke-width="2"/>`,
	cofia: (a) => `<path d="M60 14c-32 0-40 26-36 54l12 6V52q24-14 48 0v22l12-6c4-28-4-54-36-54z" fill="${a}"/><path d="M36 74c4 20 44 20 48 0l22 30H14z" fill="#7d0a1c"/>`,
};

/** Portada de un libro, en 2:3 */
export function portada(l: { marca: string; lineas: string[]; motivo: string; fondo: string; texto: string; acento: string }) {
	const largo = Math.max(...l.lineas.map((x) => x.length));
	const tam = Math.min(17, 176 / largo, 49 / l.lineas.length);
	// La última línea, siempre a la misma altura: por encima de la autora
	const y0 = 158 - (l.lineas.length - 1) * tam * 1.02;
	return svg(
		120,
		180,
		`<rect width="120" height="180" fill="${l.fondo}"/>${MOTIVOS[l.motivo](l.acento, l.texto)}
		${l.lineas.map((x, i) => `<text x="10" y="${(y0 + i * tam * 1.02).toFixed(1)}" ${SERIF} font-weight="700" font-size="${tam.toFixed(1)}" fill="${l.texto}">${x}</text>`).join('')}
		<text x="10" y="172" ${SANS} font-size="${Math.min(7, 160 / l.marca.length).toFixed(1)}" fill="${l.texto}" opacity=".85">${l.marca}</text>
		<path d="M0 0h5v180H0z" fill="#000" opacity=".18"/><path d="M5 0h1.500v180H5z" fill="#fff" opacity=".2"/>`,
	);
}

/** Caja de condones (o el tubo de lubricante), en 6:5 */
export function caja(p: { marca: string; nombre: string; uds: number; fondo: string; acento: string; categoria: string }) {
	const nombre = p.nombre.split(' · ')[0].replace('Lubricante ', '');
	if (p.categoria === 'lubricante')
		return svg(
			120,
			100,
			`<ellipse cx="60" cy="93" rx="24" ry="4" fill="#000" opacity=".15"/><path d="M50 8h20v14H50z" fill="#fff" stroke="#cfd8d3"/><path d="M42 22h36l4 70H38z" fill="${p.fondo}"/><path d="M60 40c9 12 12 16 12 22a12 12 0 0 1-24 0c0-6 3-10 12-22z" fill="${p.acento}"/><text x="60" y="34" text-anchor="middle" ${SANS} font-size="8" fill="#fff">${p.marca}</text><text x="60" y="87" text-anchor="middle" ${SANS} font-size="8" fill="#fff">${nombre}</text>`,
		);
	return svg(
		120,
		100,
		`<ellipse cx="62" cy="92" rx="50" ry="5" fill="#000" opacity=".13"/><path d="M100 22l12-8v66l-12 10z" fill="${p.fondo}"/><path d="M100 22l12-8v66l-12 10z" fill="#000" opacity=".3"/><path d="M8 22l12-8h92l-12 8z" fill="${p.fondo}"/><path d="M8 22l12-8h92l-12 8z" fill="#fff" opacity=".28"/><rect x="8" y="22" width="92" height="68" fill="${p.fondo}"/>
		<circle cx="80" cy="62" r="17" fill="none" stroke="${p.acento}" stroke-width="5"/><circle cx="80" cy="62" r="8.500" fill="${p.acento}" opacity=".35"/>
		<text x="15" y="42" ${SANS} font-size="15" fill="#fff">${p.marca}</text><text x="15" y="55" ${SANS} font-size="${Math.min(9, 95 / nombre.length).toFixed(1)}" fill="${p.acento}">${nombre}</text>
		<text x="15" y="82" ${SANS} font-size="17" fill="#fff">${p.uds}<tspan font-size="8"> uds</tspan></text>`,
	);
}

/** Sustancia inventada: caja, frasco o tubo, en 1:1 */
export function sustancia(s: { nombre: string; forma: string; color: string }) {
	const letras = Math.min(12, 118 / s.nombre.length).toFixed(1);
	const etiqueta = (y: number) => `<text x="50" y="${y}" text-anchor="middle" ${SANS} font-size="${letras}" fill="#1d1d1f">${s.nombre}</text>`;
	const formas: Record<string, string> = {
		caja: `<rect x="8" y="26" width="84" height="54" rx="2" fill="#fff" stroke="#c9d6cf"/><path d="M8 26h84v9H8z" fill="${s.color}"/><path d="M8 72h84v8H8z" fill="${s.color}" opacity=".5"/>${etiqueta(57)}`,
		frasco: `<path d="M36 10h28v12H36z" fill="#3a3a3d"/><path d="M34 22h32q0 6 8 10v52q0 8-8 8H34q-8 0-8-8V32q8-4 8-10z" fill="${s.color}" opacity=".85"/><rect x="14" y="44" width="72" height="28" rx="2" fill="#fff" stroke="#c9d6cf"/>${etiqueta(62)}`,
		gotas: `<path d="M44 4h12v14H44z" fill="${s.color}"/><path d="M38 18h24v10H38z" fill="#3a3a3d"/><rect x="32" y="28" width="36" height="62" rx="6" fill="${s.color}" opacity=".8"/><rect x="14" y="46" width="72" height="26" rx="2" fill="#fff" stroke="#c9d6cf"/>${etiqueta(63)}<path d="M84 14c4 6 6 8 6 11a6 6 0 0 1-12 0c0-3 2-5 6-11z" fill="${s.color}"/>`,
		tubo: `<path d="M20 14h60l-6 62H26z" fill="#fff" stroke="#c9d6cf"/><path d="M20 14h60l-1 10H21z" fill="${s.color}"/><path d="M36 76h28v14H36z" fill="${s.color}"/>${etiqueta(52)}`,
	};
	return svg(100, 100, `<ellipse cx="50" cy="93" rx="34" ry="4" fill="#000" opacity=".12"/>${formas[s.forma]}`);
}
