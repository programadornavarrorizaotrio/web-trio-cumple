// Contrato con la base de datos: supabase/migrations/20261202100000_fotos_fiesta.sql (fotos) y
// 20261216175322_fotos_social.sql (estados, comentarios, etiquetas y conectados) y 20261226230000_menciones.sql.
// Con sesión de verdad usa las RPC; sin ella (pruebas, datos de ejemplo), el muro simulado en memoria.
import type { Cromo } from '../cromos/tipos';
import { obtenerAlbum, conFoto } from '../cromos/datos';
import { leerSesion, EXIGIR_REGISTRO } from '../registro/sesion';
import { rpcConClave, usaBD } from '../../lib/rpc';
import trio from '../../data/trio.json';

/** Perfil con el que se publica: la foto y el nombre de su cromo, que cada invitado puede cambiar */
export interface Perfil {
	id: string;
	nombre: string;
	/** URL de la foto del cromo, o null si no tiene */
	foto: string | null;
	/** `object-position` para recortar la foto en cuadrado sin cortar la cara (si no, el de siempre) */
	encuadre?: string;
}

export interface Comentario {
	id: string;
	autor: Perfil;
	texto: string;
	/** ISO */
	creada: string;
	/** Gente mencionada en el texto («@Nombre») */
	menciones: Perfil[];
}

export interface Foto {
	id: string;
	/** URL pública de la imagen */
	url: string;
	/** Pie de foto que escribe quien la sube (puede ir vacío) */
	descripcion: string;
	/** Fecha de subida, ISO */
	creada: string;
	autor: Perfil;
	/** Gente que sale en la foto */
	etiquetados: Perfil[];
	comentarios: Comentario[];
}

/** «Actualiza tu estado»: una frase corta que sale en Novedades junto a las fotos */
export interface Estado {
	id: string;
	texto: string;
	creada: string;
	autor: Perfil;
	comentarios: Comentario[];
	/** Gente mencionada en el texto («@Nombre») */
	menciones: Perfil[];
}

/** Alguien de la fiesta, para la lista de gente y para etiquetar */
export interface Persona extends Perfil {
	/** Ha andado por la web hace poco (el punto verde del chat) */
	conectado: boolean;
}

export const MAX_DESCRIPCION = 140;
export const MAX_ESTADO = 140;
export const MAX_COMENTARIO = 200;
/** Cada cuánto se pregunta por fotos nuevas mientras la página está a la vista */
const CADA = 20_000;

// Las fotos de cromo que suben los invitados ya vienen recortadas con la cara (registro/datos.ts). Las del trío
// de ejemplo son las originales, muy alargadas: se usa su `avatar` de trio.json si lo tiene (una foto ya
// cuadrada, la deja Fotos.astro en la página) o, si no, se recortan con su `encuadre`.
const encuadreDe = (id: string) => {
	const e = trio.find((x) => x.slug === id)?.encuadre;
	return e === 'top' ? 'center top' : e;
};
let avatares: Record<string, string> | null = null;
const avatarDe = (id: string): string | undefined =>
	(avatares ??= JSON.parse(document.getElementById('fotos-avatares')?.textContent ?? '{}'))[id];

const perfilDe = (cromo: Cromo): Perfil => {
	const c = conFoto(cromo);
	const avatar = avatarDe(c.id);
	return { id: c.id, nombre: c.apodo || c.nombre, foto: avatar ?? c.foto, encuadre: avatar ? undefined : encuadreDe(c.id) };
};

// ───────────────────────── Base de datos ─────────────────────────

interface ComentarioBD {
	id: number;
	texto: string;
	creada: string;
	autor: Cromo;
	menciones?: Cromo[];
}

/** Lo que devuelven `listar_fotos` y `publicar_foto` */
interface FotoBD {
	id: number;
	ruta: string;
	descripcion: string;
	creada: string;
	autor: Cromo;
	etiquetados: Cromo[];
	comentarios: ComentarioBD[];
}

/** Lo que devuelven `listar_estados` y `publicar_estado` */
interface EstadoBD {
	id: number;
	texto: string;
	creada: string;
	autor: Cromo;
	comentarios: ComentarioBD[];
	menciones?: Cromo[];
}

const aComentario = (c: ComentarioBD): Comentario => ({
	id: String(c.id),
	texto: c.texto,
	creada: c.creada,
	autor: perfilDe(c.autor),
	menciones: (c.menciones ?? []).map(perfilDe),
});

const aFoto = (f: FotoBD): Foto => ({
	id: String(f.id),
	url: `${import.meta.env.PUBLIC_SUPABASE_URL}/storage/v1/object/public/fiesta/${encodeURIComponent(f.ruta)}`,
	descripcion: f.descripcion,
	creada: f.creada,
	autor: perfilDe(f.autor),
	etiquetados: (f.etiquetados ?? []).map(perfilDe),
	comentarios: (f.comentarios ?? []).map(aComentario),
});

const aEstado = (e: EstadoBD): Estado => ({
	id: String(e.id),
	texto: e.texto,
	creada: e.creada,
	autor: perfilDe(e.autor),
	comentarios: (e.comentarios ?? []).map(aComentario),
	menciones: (e.menciones ?? []).map(perfilDe),
});

/** Ids que ya tiene el muro: lo que llegue en la siguiente consulta y no esté aquí es nuevo */
const conocidas = new Set<string>();

async function listarBD(): Promise<Foto[]> {
	const fotos = (await rpcConClave<FotoBD[]>('listar_fotos')).map(aFoto);
	fotos.forEach((f) => conocidas.add(f.id));
	return fotos;
}

// ───────────────────────── API para Fotos.astro ─────────────────────────

// Con sesión: `get_invitado` (su cromo, aunque no haya confirmado). Sin ella, en pruebas, uno de los cumpleañeros.
export async function perfilActual(): Promise<Perfil> {
	if (usaBD()) return perfilDe(await rpcConClave<Cromo>('get_invitado'));
	const yo = leerSesion() ?? (EXIGIR_REGISTRO ? null : { id: 'pencho', nombre: 'Pencho' });
	const cromo = yo ? (await obtenerAlbum()).cromos.find((c) => c.id === yo.id) : undefined;
	return cromo ? perfilDe(cromo) : { id: yo?.id ?? 'anonimo', nombre: yo?.nombre ?? 'Invitado', foto: null };
}

/** Las fotos visibles, de la más nueva a la más antigua */
export async function listarFotos(): Promise<Foto[]> {
	if (usaBD()) return listarBD();
	const [nueva, ...resto] = ejemplo();
	// La primera de ejemplo la "sube alguien" a los pocos segundos (ver escucharFotos)
	return [...subidas, ...(nueva ? resto : [])];
}

/**
 * Avisa de cada foto que suben los demás. Con BD pregunta a `listar_fotos` cada 20 s (solo con la página a la
 * vista); el navegador no puede escuchar la tabla porque no tiene permiso para leerla. Devuelve cómo parar.
 */
export function escucharFotos(alLlegar: (foto: Foto) => void): () => void {
	if (!usaBD()) {
		const [nueva] = ejemplo();
		if (!nueva) return () => {};
		const t = setTimeout(() => alLlegar({ ...nueva, creada: new Date().toISOString() }), 8000);
		return () => clearTimeout(t);
	}
	let ocupado = false;
	const mirar = async () => {
		if (ocupado || document.hidden) return;
		ocupado = true;
		try {
			const antes = new Set(conocidas);
			const fotos = await listarBD();
			// Llegan de la más nueva a la más antigua: se avisan al revés para que la última quede arriba
			fotos.filter((f) => !antes.has(f.id)).reverse().forEach(alLlegar);
		} catch {
			// Sin cobertura: se vuelve a intentar en la siguiente vuelta
		} finally {
			ocupado = false;
		}
	};
	const t = setInterval(mirar, CADA);
	// Al volver a la pestaña, sin esperar a la siguiente vuelta
	const alVolver = () => !document.hidden && mirar();
	document.addEventListener('visibilitychange', alVolver);
	return () => {
		clearInterval(t);
		document.removeEventListener('visibilitychange', alVolver);
	};
}

/**
 * Sube una foto ya reducida y la publica con su pie: reserva (`pedir_subida_fiesta`), subida a Storage y
 * `publicar_foto`. Errores: 'sesion', 'cerrado', 'demasiados', 'datos', 'foto'.
 */
export async function subirFoto(imagen: Blob, descripcion: string, autor: Perfil, etiquetados: Perfil[] = []): Promise<Foto> {
	const texto = descripcion.trim().slice(0, MAX_DESCRIPCION);
	if (!usaBD()) return subirDemo(imagen, texto, autor, etiquetados);
	const { ruta } = await rpcConClave<{ ruta: string }>('pedir_subida_fiesta');
	const { supabase } = await import('../../lib/supabase');
	const { error } = await supabase.storage.from('fiesta').upload(ruta, imagen, { contentType: imagen.type, upsert: false });
	if (error) throw new Error('foto');
	const foto = aFoto(await rpcConClave<FotoBD>('publicar_foto', { ruta, descripcion: texto }));
	conocidas.add(foto.id);
	// La foto ya está publicada: si fallan las etiquetas, se queda sin ellas (se pueden poner luego)
	if (etiquetados.length) await etiquetar(foto, etiquetados).catch(() => {});
	return foto;
}

/** Quita una foto del muro: solo la propia (o cualquiera, si eres organizador). Errores: 'sesion', 'no-existe', 'no-es-tuya'. */
export async function borrarFoto(id: string): Promise<void> {
	if (usaBD()) return rpcConClave('borrar_foto', { id: Number(id) });
	await new Promise((r) => setTimeout(r, 300));
	const i = subidas.findIndex((f) => f.id === id);
	if (i >= 0) subidas.splice(i, 1);
}

// ───────────────────────── Modo demo ─────────────────────────
// Fotos de ejemplo de la página + las subidas en esta sesión (se pierden al recargar).
// TODO: borrar cuando la BD esté en producción.

const subidas: Foto[] = [];

function ejemplo(): Foto[] {
	const json = document.getElementById('fotos-galeria-demo')?.textContent;
	const fotos: (Omit<Foto, 'creada'> & { minutos: number })[] = json ? JSON.parse(json) : [];
	// Foto de cromo de cada autor de ejemplo (FotosDemo.astro de cromos)
	const avatares: Record<string, string> = JSON.parse(document.getElementById('fotos-demo')?.textContent ?? '{}');
	return fotos.map(({ minutos, ...f }) => ({
		...f,
		creada: new Date(Date.now() - minutos * 60_000).toISOString(),
		autor: avatarDe(f.autor.id)
			? { ...f.autor, foto: avatarDe(f.autor.id)! }
			: { ...f.autor, foto: f.autor.foto ?? avatares[f.autor.id] ?? null, encuadre: encuadreDe(f.autor.id) },
		etiquetados: [],
		comentarios: [],
	}));
}

async function subirDemo(imagen: Blob, descripcion: string, autor: Perfil, etiquetados: Perfil[]): Promise<Foto> {
	await new Promise((r) => setTimeout(r, 500));
	const foto: Foto = {
		id: `local-${Date.now()}-${subidas.length}`,
		url: URL.createObjectURL(imagen),
		descripcion,
		creada: new Date().toISOString(),
		autor,
		etiquetados,
		comentarios: [],
	};
	subidas.unshift(foto);
	return foto;
}

// ───────────────────────── Estados, comentarios, etiquetas y gente ─────────────────────────
// Con sesión de verdad, las RPC de 20261216175322_fotos_social.sql. Sin ella, en memoria (se pierde al recargar).

const espera = (ms = 250) => new Promise((r) => setTimeout(r, ms));
const hace = (minutos: number) => new Date(Date.now() - minutos * 60_000).toISOString();
let siguiente = 0;
const nuevoId = (prefijo: string) => `${prefijo}-${Date.now()}-${siguiente++}`;

/**
 * Todos los registrados (los cromos del álbum, `listar_cromos`), primero los conectados. Con BD, conectado es
 * haber usado la web en los últimos 5 minutos (`conectados`); en el ejemplo, uno de cada tres, siempre el mismo.
 */
export async function listarGente(): Promise<Persona[]> {
	const [{ cromos }, enLinea] = await Promise.all([
		obtenerAlbum(),
		usaBD() ? rpcConClave<string[]>('conectados').catch(() => [] as string[]) : Promise.resolve(null),
	]);
	const conectado = (id: string) => (enLinea ? enLinea.includes(id) : [...id].reduce((s, c) => s + c.charCodeAt(0), 0) % 3 === 0);
	return cromos
		.map(perfilDe)
		.map((p) => ({ ...p, conectado: conectado(p.id) }))
		.sort((a, b) => Number(b.conectado) - Number(a.conectado) || a.nombre.localeCompare(b.nombre, 'es'));
}

const estados: Estado[] = [];
let ejemplosPuestos = false;

/**
 * Rellena el ejemplo con vida: estados, etiquetas y comentarios de la gente del álbum sobre las fotos de ejemplo.
 * Solo una vez y solo en modo demo.
 */
export function adornarEjemplo(fotos: Foto[], gente: Perfil[], yo: Perfil) {
	if (ejemplosPuestos || usaBD()) return;
	// Los demás, sin ti: tú sales etiquetado en un par de fotos para que «Sales tú» no esté vacío
	const otros = gente.filter((p) => p.id !== yo.id);
	if (otros.length < 3) return;
	ejemplosPuestos = true;
	const g = (i: number) => otros[i % otros.length];
	const comentario = (i: number, texto: string, minutos: number, menciones: Perfil[] = []): Comentario => ({ id: nuevoId('c'), autor: g(i), texto, creada: hace(minutos), menciones });
	const [a, b, c] = fotos;
	if (a) {
		a.etiquetados = [g(3), g(4)];
		a.comentarios = [comentario(5, `Ese hielo llega tarde, como siempre 😂 @${g(3).nombre}`, 2, [g(3)])];
	}
	if (b) {
		b.etiquetados = [yo, g(1), g(2)];
		b.comentarios = [
			comentario(6, 'Qué guapos, quién os ha visto y quién os ve', 4),
			comentario(3, 'Esta para el álbum del año que viene', 3),
		];
	}
	if (c) {
		c.etiquetados = [g(7), yo];
		c.comentarios = [comentario(8, 'No me acuerdo de nada de esto', 30), comentario(7, 'Yo sí 🙃', 25), comentario(2, 'Borrad esa foto', 20)];
	}
	estados.push(
		{ id: nuevoId('e'), autor: g(4), texto: 'buscando a alguien que me lleve a casa a las 4', creada: hace(12), comentarios: [comentario(1, 'Yo no 😅', 10)], menciones: [] },
		{ id: nuevoId('e'), autor: g(6), texto: `qué ganas de que llegue el día con @${g(1).nombre}`, creada: hace(95), comentarios: [], menciones: [g(1)] },
		{
			id: nuevoId('e'),
			autor: g(5),
			texto: 'apostando todo al 67 en la ruleta, six seveeen',
			creada: hace(67),
			comentarios: [comentario(4, 'seis siete', 60), comentario(3, `@${yo.nombre} tú también, que te veo`, 40, [yo])],
			menciones: [],
		},
		{ id: nuevoId('e'), autor: g(2), texto: 'ya tengo el tabaco reservado en el estanco 🚬', creada: hace(240), comentarios: [], menciones: [] },
	);
}

/** Los estados, del más nuevo al más antiguo */
export async function listarEstados(): Promise<Estado[]> {
	if (usaBD()) return (await rpcConClave<EstadoBD[]>('listar_estados')).map(aEstado);
	return [...estados].sort((x, y) => y.creada.localeCompare(x.creada));
}

/** `menciones`: la gente mencionada con «@». Errores: 'sesion', 'datos' (vacío o de más de MAX_ESTADO), 'demasiados' (más de 20 en una hora) */
export async function publicarEstado(texto: string, autor: Perfil, menciones: Perfil[] = []): Promise<Estado> {
	const limpio = texto.trim();
	if (!limpio || limpio.length > MAX_ESTADO) throw new Error('datos');
	if (usaBD()) return aEstado(await rpcConClave<EstadoBD>('publicar_estado', { texto: limpio, menciones: menciones.map((p) => p.id) }));
	await espera();
	const estado: Estado = { id: nuevoId('e'), autor, texto: limpio, creada: new Date().toISOString(), comentarios: [], menciones };
	estados.unshift(estado);
	return estado;
}

/** Oculta un estado: el propio (o cualquiera, si eres organizador). Errores: 'sesion', 'no-existe', 'no-es-tuyo'. */
export async function borrarEstado(estado: Estado): Promise<void> {
	if (usaBD()) await rpcConClave('borrar_estado', { id: Number(estado.id) });
	else {
		await espera();
		const i = estados.indexOf(estado);
		if (i >= 0) estados.splice(i, 1);
	}
}

const esFoto = (x: Foto | Estado): x is Foto => 'url' in x;

/**
 * Comenta una foto o un estado y lo añade a sus comentarios. `menciones`: la gente mencionada con «@».
 * Errores: 'sesion', 'datos' (vacío o de más de MAX_COMENTARIO), 'no-existe', 'demasiados' (más de 60 en una hora).
 */
export async function comentar(en: Foto | Estado, texto: string, autor: Perfil, menciones: Perfil[] = []): Promise<Comentario> {
	const limpio = texto.trim();
	if (!limpio || limpio.length > MAX_COMENTARIO) throw new Error('datos');
	let c: Comentario;
	if (usaBD()) {
		const destino = esFoto(en) ? { foto_id: Number(en.id) } : { estado_id: Number(en.id) };
		c = aComentario(await rpcConClave<ComentarioBD>('comentar', { texto: limpio, ...destino, menciones: menciones.map((p) => p.id) }));
	} else {
		await espera();
		c = { id: nuevoId('c'), autor, texto: limpio, creada: new Date().toISOString(), menciones };
	}
	en.comentarios.push(c);
	return c;
}

/** Oculta un comentario: el propio (o cualquiera, si eres organizador). Errores: 'sesion', 'no-existe', 'no-es-tuyo'. */
export async function borrarComentario(en: Foto | Estado, comentario: Comentario): Promise<void> {
	if (usaBD()) await rpcConClave('borrar_comentario', { id: Number(comentario.id) });
	else await espera();
	en.comentarios = en.comentarios.filter((c) => c !== comentario);
}

/** Deja en la foto exactamente a esta gente (cualquiera puede etiquetar, como en Tuenti). Errores: 'sesion', 'no-existe', 'datos'. */
export async function etiquetar(foto: Foto, gente: Perfil[]): Promise<void> {
	if (usaBD()) {
		const quedan = await rpcConClave<Cromo[]>('etiquetar', { foto_id: Number(foto.id), invitados: gente.map((p) => p.id) });
		foto.etiquetados = quedan.map(perfilDe);
		return;
	}
	await espera();
	foto.etiquetados = gente;
}

// ───────────────────────── Avisos de menciones ─────────────────────────

/** «Marta te ha mencionado»: una mención que aún no ha visto (20261226240000_menciones_avisos.sql) */
export interface AvisoMencion {
	id: string;
	autor: Perfil;
	/** El texto del estado o del comentario donde le mencionan */
	texto: string;
	/** El estado donde está (el propio, o el del comentario), o null si es un comentario en una foto */
	estado: string | null;
	/** La foto, si es un comentario en una foto */
	foto: string | null;
	creada: string;
}

interface AvisoMencionBD {
	id: number;
	autor: Cromo;
	texto: string;
	estado: number | null;
	foto: number | null;
	creada: string;
}

/** En el ejemplo: las que ya ha tocado */
const avisosVistos = new Set<string>();

/** Sus menciones sin ver, de la más nueva a la más antigua. Si falla, ninguna: el muro sale igual. */
export async function misMenciones(yo: Perfil): Promise<AvisoMencion[]> {
	if (usaBD())
		return (await rpcConClave<AvisoMencionBD[]>('mis_menciones').catch(() => [] as AvisoMencionBD[])).map((m) => ({
			id: String(m.id),
			autor: perfilDe(m.autor),
			texto: m.texto,
			estado: m.estado === null ? null : String(m.estado),
			foto: m.foto === null ? null : String(m.foto),
			creada: m.creada,
		}));
	const avisos: AvisoMencion[] = [];
	for (const e of estados) {
		if (e.autor.id !== yo.id && e.menciones.some((p) => p.id === yo.id))
			avisos.push({ id: `e-${e.id}`, autor: e.autor, texto: e.texto, estado: e.id, foto: null, creada: e.creada });
		for (const c of e.comentarios)
			if (c.autor.id !== yo.id && c.menciones.some((p) => p.id === yo.id))
				avisos.push({ id: `c-${c.id}`, autor: c.autor, texto: c.texto, estado: e.id, foto: null, creada: c.creada });
	}
	return avisos.filter((a) => !avisosVistos.has(a.id)).sort((x, y) => y.creada.localeCompare(x.creada));
}

/** Ya las ha visto: estas o, sin lista, todas. Si falla, da igual: volverán a salir la próxima vez. */
export async function mencionesVistas(avisos: AvisoMencion[]): Promise<void> {
	if (usaBD()) {
		await rpcConClave('menciones_vistas', { ids: avisos.map((a) => Number(a.id)) }).catch(() => {});
		return;
	}
	avisos.forEach((a) => avisosVistos.add(a.id));
}
