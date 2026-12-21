// Textos de las ediciones anteriores (Recuerdos, en /fotos). Los de siempre están en src/data/recuerdos.json;
// los que se han cambiado en /admin llegan de la RPC `recuerdos` (supabase/migrations/…_recuerdos.sql) y mandan.
import { rpcConClave, usaBD } from '../../lib/rpc';
import json from '../../data/recuerdos.json';

export interface DatoCurioso {
	/** Corto: "43", "2 kg" */
	valor: string;
	texto: string;
}

export interface Recuerdo {
	edicion: number;
	/** Texto libre ("Febrero 2024"); vacío si no se enseña */
	fecha: string;
	lugar: string;
	lema: string;
	datos: DatoCurioso[];
}

export const MAX = { fecha: 40, lugar: 60, lema: 80, valor: 12, texto: 40, datos: 4 } as const;

/** Las de recuerdos.json, por número de edición */
export const RECUERDOS_WEB: Recuerdo[] = json.ediciones;

/** La de la web para esa edición, o una vacía si no está en el JSON */
export const recuerdoWeb = (edicion: number): Recuerdo =>
	RECUERDOS_WEB.find((r) => r.edicion === edicion) ?? { edicion, fecha: '', lugar: '', lema: '', datos: [] };

/** El año de la fecha ("Febrero 2024" → 2024), o null si no lo lleva */
export const anio = (fecha: string) => {
	const m = fecha.match(/\b(19|20)\d{2}\b/);
	return m ? Number(m[0]) : null;
};

/** RPC `recuerdos(clave)`: las ediciones cambiadas en /admin. Sin base de datos, ninguna. */
export async function obtenerRecuerdos(): Promise<Recuerdo[]> {
	if (!usaBD()) return [];
	return (await rpcConClave<Recuerdo[]>('recuerdos')) ?? [];
}
