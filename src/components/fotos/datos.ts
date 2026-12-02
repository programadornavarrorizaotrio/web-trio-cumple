// Contrato con la base de datos: supabase/migrations/20261202100000_fotos_fiesta.sql.
// Con sesión de verdad usa las RPC; sin ella (pruebas, datos de ejemplo), el muro simulado.
import type { Cromo } from '../cromos/tipos';
import { obtenerAlbum, conFoto } from '../cromos/datos';
import { leerSesion, EXIGIR_REGISTRO } from '../registro/sesion';
import { rpcConClave, usaBD } from '../../lib/rpc';

/** Perfil con el que se publica: la foto y el nombre de su cromo, que cada invitado puede cambiar */
export interface Perfil {
	id: string;
	nombre: string;
	/** URL de la foto del cromo, o null si no tiene */
	foto: string | null;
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
}

export const MAX_DESCRIPCION = 140;
/** Cada cuánto se pregunta por fotos nuevas mientras la página está a la vista */
const CADA = 20_000;

const perfilDe = (cromo: Cromo): Perfil => {
	const c = conFoto(cromo);
	return { id: c.id, nombre: c.apodo || c.nombre, foto: c.foto };
};

// ───────────────────────── Base de datos ─────────────────────────

/** Lo que devuelven `listar_fotos` y `publicar_foto` */
interface FotoBD {
	id: number;
	ruta: string;
	descripcion: string;
	creada: string;
	autor: Cromo;
}

const aFoto = (f: FotoBD): Foto => ({
	id: String(f.id),
	url: `${import.meta.env.PUBLIC_SUPABASE_URL}/storage/v1/object/public/fiesta/${encodeURIComponent(f.ruta)}`,
	descripcion: f.descripcion,
	creada: f.creada,
	autor: perfilDe(f.autor),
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
export async function subirFoto(imagen: Blob, descripcion: string, autor: Perfil): Promise<Foto> {
	const texto = descripcion.trim().slice(0, MAX_DESCRIPCION);
	if (!usaBD()) return subirDemo(imagen, texto, autor);
	const { ruta } = await rpcConClave<{ ruta: string }>('pedir_subida_fiesta');
	const { supabase } = await import('../../lib/supabase');
	const { error } = await supabase.storage.from('fiesta').upload(ruta, imagen, { contentType: imagen.type, upsert: false });
	if (error) throw new Error('foto');
	const foto = aFoto(await rpcConClave<FotoBD>('publicar_foto', { ruta, descripcion: texto }));
	conocidas.add(foto.id);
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
		autor: { ...f.autor, foto: f.autor.foto ?? avatares[f.autor.id] ?? null },
	}));
}

async function subirDemo(imagen: Blob, descripcion: string, autor: Perfil): Promise<Foto> {
	await new Promise((r) => setTimeout(r, 500));
	const foto: Foto = {
		id: `local-${Date.now()}-${subidas.length}`,
		url: URL.createObjectURL(imagen),
		descripcion,
		creada: new Date().toISOString(),
		autor,
	};
	subidas.unshift(foto);
	return foto;
}
