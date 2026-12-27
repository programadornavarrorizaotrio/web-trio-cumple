// Racha diaria: días seguidos entrando en la web. Cada página apunta la entrada al cargar (Layout.astro →
// apuntarEntrada); la base cuenta los días y, a los 7, da la pegatina «Racha». Lo mismo sirve a los admins para ver quién entra y cuándo (Inicio → Entradas).
// La base, en supabase/migrations/…_entradas_racha_y_premios.sql. Sin base de datos se lleva en el navegador.
import { rpcConClave, usaBD } from '../../lib/rpc';

export interface Racha {
	/** Días seguidos, contando hoy (o ayer, si hoy aún no ha entrado) */
	dias: number;
	/** Si hoy ya cuenta */
	hoy: boolean;
	/** Días para el premio */
	meta: number;
}

interface RespuestaEntrada {
	nueva: boolean;
	racha: number;
	/** Si hoy empieza una racha nueva: los días de la que se ha roto (2 o más); si no, 0 */
	perdida: number;
	/** Si con esta entrada acaba de ganar la pegatina «Racha» */
	premio: boolean;
	/** Si con esta entrada acaba de ganar la pegatina «Enganchado» (más de 10 entradas hoy) */
	enganchado?: boolean;
}

export const META_RACHA = 7;
/** Entradas en un día para la pegatina «Enganchado» (más de 10) */
const META_ENGANCHADO = 11;
/** Lo lanza `apuntarEntrada` con la racha nueva ({detail: Racha}) */
export const EVENTO_RACHA = 'trio-racha';
/** Lo último que se sabe de la racha, para enriquIA y la cabecera del álbum, sin preguntar otra vez */
const CLAVE_RACHA = 'trio-racha';
/** Cuándo se apuntó la última entrada desde este móvil */
const MARCA_ENTRADA = 'trio-entrada';
const ENTRE_ENTRADAS = 10 * 60 * 1000;
/** Sin base de datos: los días en los que ha entrado */
const CLAVE_DEMO = 'trio-demo-racha';

/** "2026-12-27", en la hora del móvil */
const claveDia = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const diaAntes = (k: string) => {
	const [a, m, d] = k.split('-').map(Number);
	return claveDia(new Date(a, m - 1, d - 1));
};

function leer<T>(clave: string, si: T): T {
	try {
		return { ...si, ...JSON.parse(localStorage.getItem(clave) ?? '{}') };
	} catch {
		return si;
	}
}
function guardar(clave: string, valor: unknown) {
	try {
		localStorage.setItem(clave, JSON.stringify(valor));
	} catch {
		// Sin almacenamiento: se vuelve a preguntar la próxima vez
	}
}

/** Lo guardado: {dias, perdida (sin avisar todavía), dia} */
interface Guardada {
	dias: number;
	perdida: number;
	dia: string;
}
export const rachaGuardada = () => leer<Guardada>(CLAVE_RACHA, { dias: 0, perdida: 0, dia: '' });
/** enriquIA ya ha dicho lo de la racha rota */
export const rachaPerdidaAvisada = () => guardar(CLAVE_RACHA, { ...rachaGuardada(), perdida: 0 });

// ── Sin base de datos ──
/** Días seguidos que acaban en `k` */
function rachaHasta(dias: string[], k: string): number {
	const hay = new Set(dias);
	let n = 0;
	while (hay.has(k)) {
		n++;
		k = diaAntes(k);
	}
	return n;
}
const rachaDemo = (dias: string[]) => Math.max(rachaHasta(dias, claveDia()), rachaHasta(dias, diaAntes(claveDia())));
function entrarDemo(): RespuestaEntrada {
	const { dias, veces } = leer<{ dias: string[]; veces: { dia: string; n: number } }>(CLAVE_DEMO, { dias: [], veces: { dia: '', n: 0 } });
	const hoy = claveDia();
	// Cada llamada ya viene con 10 minutos de distancia (apuntarEntrada)
	const n = (veces?.dia === hoy ? veces.n : 0) + 1;
	if (dias.includes(hoy)) {
		guardar(CLAVE_DEMO, { dias, veces: { dia: hoy, n } });
		return { nueva: true, racha: rachaDemo(dias), perdida: 0, premio: false, enganchado: n === META_ENGANCHADO };
	}
	const ultimo = [...dias].sort().at(-1);
	const antes = ultimo && ultimo < diaAntes(hoy) ? rachaHasta(dias, ultimo) : 0;
	const nuevos = [...dias, hoy].slice(-60);
	guardar(CLAVE_DEMO, { dias: nuevos, veces: { dia: hoy, n } });
	const racha = rachaHasta(nuevos, hoy);
	return { nueva: true, racha, perdida: antes >= 2 ? antes : 0, premio: racha === META_RACHA };
}

/**
 * Apunta que ha entrado (una vez por visita: si la última fue hace menos de 10 minutos y hoy, no pregunta). Si con
 * esta entrada gana la pegatina, se la enseña. Si falla, no pasa nada: la web sigue igual.
 */
export async function apuntarEntrada() {
	const hoy = claveDia();
	const marca = leer<{ en: number; dia: string }>(MARCA_ENTRADA, { en: 0, dia: '' });
	if (Date.now() - marca.en < ENTRE_ENTRADAS && marca.dia === hoy) return;
	guardar(MARCA_ENTRADA, { en: Date.now(), dia: hoy });
	try {
		const r = usaBD() ? await rpcConClave<RespuestaEntrada>('apuntar_entrada', { pagina: location.pathname }) : entrarDemo();
		const antes = rachaGuardada();
		guardar(CLAVE_RACHA, { dias: r.racha, perdida: r.perdida || (antes.dia === hoy ? antes.perdida : 0), dia: hoy });
		// La cabecera del álbum, si está abierta, se pone al día
		window.dispatchEvent(new CustomEvent<Racha>(EVENTO_RACHA, { detail: { dias: r.racha, hoy: true, meta: META_RACHA } }));
		// Solo si hay premio se cargan los dibujos de las pegatinas
		for (const id of [r.premio && 'racha', r.enganchado && 'enganchado'] as const) {
			if (!id) continue;
			const { mostrarPegatinaNueva } = await import('./cartaNueva');
			if (!usaBD()) (await import('./pegatinas')).darDemo(id, true);
			await mostrarPegatinaNueva(id);
		}
	} catch {
		// Sin conexión o la base aún sin esto: lo intentará en la próxima visita
		guardar(MARCA_ENTRADA, { en: 0, dia: '' });
	}
}

/** RPC `mi_racha(clave)`. Sin base de datos, la del navegador. */
export async function miRacha(): Promise<Racha> {
	if (!usaBD()) {
		const { dias } = leer<{ dias: string[] }>(CLAVE_DEMO, { dias: [] });
		return { dias: rachaDemo(dias), hoy: dias.includes(claveDia()), meta: META_RACHA };
	}
	return rpcConClave<Racha>('mi_racha');
}
