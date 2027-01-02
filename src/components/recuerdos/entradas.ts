// Entradas de recuerdo (/entradas): un calendario con lo que ha pasado en la web cada día y el resguardo de los eventos en
// los que entró. Lo dice la base (mis_entradas en supabase/migrations/…_entradas_recuerdo.sql): a los invitados solo les
// manda lo que ya ha empezado, porque lo que falta es sorpresa; a los admins, todo, con lo apuntado en Admin → Calendario.
// Un evento nuevo se añade allí (privado.eventos) y aquí, con sus textos; su dibujo, en Entradas.astro.
// En local y en las previews, `?entradas` lo enseña como si ya hubiera pasado la fiesta.
import fiesta from '../../data/fiesta.json';
import { rpcConClave, usaBD } from '../../lib/rpc';
import { EXIGIR_REGISTRO } from '../registro/sesion';

export type EventoId = 'navidad' | 'inocentes' | 'ano-nuevo' | 'juegos' | 'regalos' | 'reyes' | 'santa' | 'fotos' | 'estanco' | 'fiesta';

export interface Evento {
	id: EventoId;
	desde: string;
	hasta: string;
	/** Da entrada de recuerdo; si no, solo sale en el calendario */
	resguardo: boolean;
	empezado: boolean;
	/** Sigue en marcha */
	abierto: boolean;
	estuvo: boolean;
	/** Cuándo entró por primera vez (null si no se sabe) */
	en: string | null;
	/** En qué lugar llegó (null si no se sabe) */
	puesto: number | null;
	/** Cuántos invitados estuvieron */
	total: number;
}
/** Lo apuntado en Admin → Calendario (solo les llega a los admins) */
export interface Plan {
	dia: string;
	/** Cuántos días dura */
	dias: number;
	hora: string | null;
	titulo: string;
	detalle: string | null;
	lanzado: boolean;
	/** La skin de Enrique que trae y cómo se consigue */
	skin: { id: string; nombre: string; condicion: string } | null;
}
export interface Calendario {
	/** "2027-01-01", en Madrid */
	hoy: string;
	admin: boolean;
	eventos: Evento[];
	planes: Plan[];
}

/** `frase` va en el resguardo (o debajo del título, si no lo hay); `emoji`, en la casilla de los que no tienen dibujo */
export const EVENTOS: Record<EventoId, { titulo: string; frase: string; admite?: string; emoji?: string }> = {
	navidad: { titulo: 'Navidad', frase: 'Enrique vino de Papá Noel y trajo una carta', admite: 'Admite uno' },
	inocentes: { titulo: 'Los Inocentes', frase: 'Te tocó la carta EX. Que no, que era broma', admite: 'Admite ninguno' },
	'ano-nuevo': { titulo: 'Año Nuevo', frase: 'Doce moscas y 67 brindis con una rana', admite: 'Admite uno' },
	juegos: { titulo: 'Se abren los juegos', frase: 'La liga, los minijuegos y el casino.', emoji: '🎲' },
	regalos: { titulo: 'Regalos de Reyes', frase: 'Enrique, de paje, recoge los regalos para los demás.' },
	reyes: { titulo: 'Reyes', frase: 'Vinieron los tres. De Oriente no, pero vinieron', admite: 'Admite uno', emoji: '👑' },
	santa: { titulo: 'La Santa', frase: 'Siete kilómetros de romería y una mantellina', admite: 'Admite romero' },
	fotos: { titulo: 'Se abren las fotos', frase: 'Ya se pueden subir las de la fiesta.', emoji: '📸' },
	estanco: { titulo: 'Cierra el estanco', frase: 'Último día para reservar.', emoji: '🚬' },
	fiesta: { titulo: 'La fiesta', frase: 'Trio Feliz, 4ª edición. Tú estuviste', admite: 'Admite uno' },
};

/** Lo que hemos ido estrenando en la web, para todos. Solo lo que ya ha salido y no es un secreto: el repo es público. */
export const NOVEDADES: { dia: string; emoji: string; titulo: string; texto: string }[] = [
	{ dia: '2026-11-02', emoji: '🛠️', titulo: 'Empezamos la web', texto: 'El primer día. No había ni rana.' },
	{ dia: '2026-11-11', emoji: '🃏', titulo: 'Nacen las cartas', texto: 'Los invitados pasan a ser cromos.' },
	{ dia: '2026-11-12', emoji: '🐸', titulo: 'La charca', texto: 'Enrique y el trío se mudan a la portada.' },
	{ dia: '2026-11-19', emoji: '🏝️', titulo: 'La isla de la liga', texto: 'El tablero, los minijuegos y el casino. Habría que esperar a enero para jugar.' },
	{ dia: '2026-11-23', emoji: '✨', titulo: 'Las primeras skins de carta', texto: 'Las cartas empiezan a brillar.' },
	{ dia: '2026-12-02', emoji: '🖼️', titulo: 'El muro de fotos', texto: 'Ya hay dónde colgar las de la fiesta.' },
	{ dia: '2026-12-16', emoji: '🎵', titulo: 'Canciones y juegos', texto: 'Se pueden proponer para la fiesta.' },
	{ dia: '2026-12-18', emoji: '🚀', titulo: 'Se abre la web', texto: 'Registro en la ventanilla del SEPE, tu carta en un sobre, Tuenti y enriquIA, que ya contestaba regular.' },
	{ dia: '2026-12-19', emoji: '📒', titulo: 'El álbum, por hojas', texto: 'Como los archivadores de cromos.' },
	{ dia: '2026-12-20', emoji: '🤳', titulo: 'Encuadra tu foto', texto: 'La foto de la carta se puede mover y ampliar.' },
	{ dia: '2026-12-21', emoji: '🚬', titulo: 'La máquina de tabaco', texto: 'El estanco estrena máquina y 13 productos.' },
	{ dia: '2026-12-21', emoji: '📼', titulo: 'Recuerdos', texto: 'Las fotos de las tres ediciones anteriores.' },
	{ dia: '2026-12-22', emoji: '🎴', titulo: 'Más skins de carta', texto: 'Escondidas por la web. No vamos a decir dónde.' },
	{ dia: '2026-12-26', emoji: '⭐', titulo: 'Llegan las pegatinas', texto: 'Tres por carta. Unas se ganan en la liga y otras están escondidas.' },
	{ dia: '2026-12-26', emoji: '👯', titulo: 'Las cartas dúo', texto: 'Pídele a alguien hacer dúo y vuestras cartas se juntan en una.' },
	{ dia: '2026-12-26', emoji: '📣', titulo: 'Menciones en Tuenti', texto: 'Con una @ se entera todo el mundo.' },
	{ dia: '2026-12-26', emoji: '📮', titulo: 'El buzón de sugerencias', texto: 'enriquIA las recoge. Leerlas, las leemos nosotros.' },
	{ dia: '2026-12-28', emoji: '🔥', titulo: 'La racha', texto: 'Empiezan a contar los días seguidos que entras.' },
	{ dia: '2026-12-28', emoji: '💞', titulo: 'La carta dúo, a vuestro gusto', texto: 'La foto, el nombre y lo que haga falta. Si el otro acepta.' },
	{ dia: '2026-12-31', emoji: '🎨', titulo: 'Personalizar', texto: 'Una página para tu carta y tus pegatinas.' },
	{ dia: '2026-12-31', emoji: '🎰', titulo: 'La tragaperras', texto: 'Llega al casino justo antes de que abra.' },
];

export const DIA_FIESTA = fiesta.inicio.slice(0, 10);

/** "2026-12-28", en Madrid */
const enMadrid = (ms: number) => new Date(ms).toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
/** El día siguiente (o `n` días después) de "2026-12-28" */
export function sumarDias(dia: string, n: number): string {
	const d = new Date(`${dia}T12:00:00Z`);
	d.setUTCDate(d.getUTCDate() + n);
	return d.toISOString().slice(0, 10);
}
/** Los días del calendario que ocupa. La madrugada en la que acaba (hasta las 8:00) es todavía del día anterior. */
export function diasDe(e: Evento): string[] {
	const dias = [enMadrid(Date.parse(e.desde))];
	const ultimo = enMadrid(Date.parse(e.hasta) - 8 * 3600_000 - 1);
	while (dias.at(-1)! < ultimo) dias.push(sumarDias(dias.at(-1)!, 1));
	return dias;
}

export const diasDelPlan = (p: Plan) => Array.from({ length: p.dias }, (_, i) => sumarDias(p.dia, i));
/** Si el título empieza por un emoji, va en la casilla del día: «🎂 Cumpleaños» → ['🎂', 'Cumpleaños'] */
export function partirTitulo(titulo: string): [string, string] {
	const m = titulo.match(/^(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)\s*(.+)$/u);
	return m ? [m[1], m[2]] : ['📌', titulo];
}

const esDemo = () => (import.meta.env.DEV || !EXIGIR_REGISTRO) && new URLSearchParams(location.search).has('entradas');
const ejemplo = (id: EventoId, desde: string, hasta: string, en: string | null = null, puesto: number | null = null, total = 0): Evento => ({
	id, desde: `${desde}:00+01:00`, hasta: `${hasta}:00+01:00`, resguardo: 'admite' in EVENTOS[id], empezado: true, abierto: false, estuvo: en !== null, en: en && `${en}:00+01:00`, puesto, total,
});
const DEMO: Evento[] = [
	ejemplo('navidad', '2026-12-25T00:00', '2026-12-26T00:00', '2026-12-25T10:32', 12, 64),
	ejemplo('inocentes', '2026-12-28T00:00', '2026-12-29T17:00', '2026-12-28T09:05', 7, 81),
	ejemplo('ano-nuevo', '2026-12-31T22:00', '2027-01-02T12:00', '2027-01-01T00:03', 31, 97),
	ejemplo('juegos', '2027-01-01T00:00', '2027-01-02T00:00'),
	ejemplo('regalos', '2027-01-02T12:01', '2027-01-06T08:00'),
	ejemplo('reyes', '2027-01-06T08:00', '2027-01-07T08:00', null, null, 88),
	ejemplo('santa', '2027-01-07T08:00', '2027-01-08T08:00', '2027-01-07T08:00', 1, 73),
	ejemplo('estanco', '2027-02-20T00:00', '2027-02-21T00:00'),
	ejemplo('fotos', '2027-02-20T00:00', '2027-02-21T00:00'),
	ejemplo('fiesta', '2027-02-27T00:00', '2027-02-28T12:00', '2027-02-27T16:07', 19, 110),
];

/** RPC `mis_entradas(clave)`. Sin base de datos, las de ejemplo de los eventos que ya han pasado. */
export async function miCalendario(): Promise<Calendario> {
	if (esDemo()) return { hoy: '2027-03-01', admin: false, eventos: DEMO, planes: [] };
	if (!usaBD()) return { hoy: enMadrid(Date.now()), admin: false, eventos: DEMO.filter((e) => Date.parse(e.desde) <= Date.now()), planes: [] };
	const pedir = () => rpcConClave<Calendario>('mis_entradas');
	let r = await pedir();
	// Hoy hay evento y no consta: su entrada se está apuntando en este momento (apuntarEntrada, en Layout)
	if (r.eventos.some((e) => e.resguardo && e.abierto && !e.estuvo)) {
		await new Promise((listo) => setTimeout(listo, 1500));
		r = await pedir();
	}
	// Un evento que la base conoce y esta versión de la web todavía no: se salta
	return { ...r, eventos: r.eventos.filter((e) => e.id in EVENTOS) };
}
