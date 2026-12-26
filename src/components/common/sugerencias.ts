// Buzón de sugerencias (botón «Sugerencias» del menú, en Sugerencias.astro). Los organizadores las leen en /admin.
// La base, en supabase/migrations/…_sugerencias.sql.
import { rpcConClave, usaBD } from '../../lib/rpc';

export const MAX_SUGERENCIA = 500;

/**
 * RPC `enviar_sugerencia(clave, texto)`. Devuelve true si es la primera: se ha ganado la pegatina «Buzón».
 * Errores: 'sesion', 'datos', 'demasiados'. Sin base de datos, se guarda en el navegador.
 */
export async function enviarSugerencia(texto: string): Promise<boolean> {
	if (usaBD()) return rpcConClave<boolean>('enviar_sugerencia', { texto });
	const t = texto.trim();
	if (!t || t.length > MAX_SUGERENCIA) throw new Error('datos');
	const guardadas = JSON.parse(localStorage.getItem('trio-demo-sugerencias') ?? '[]') as { texto: string; creada: string }[];
	localStorage.setItem('trio-demo-sugerencias', JSON.stringify([...guardadas, { texto: t, creada: new Date().toISOString() }]));
	// La pegatina, como la da pegatinas.ts sin base de datos (no se importa: cargaría sus dibujos en todas las páginas)
	const demo = JSON.parse(localStorage.getItem('trio-demo-pegatinas') ?? '{}') as Record<string, unknown>;
	if (demo.buzon) return false;
	localStorage.setItem('trio-demo-pegatinas', JSON.stringify({ ...demo, buzon: { vista: false, hueco: null } }));
	return true;
}

/** Lo que se dice al ganar la pegatina con la primera sugerencia */
export const GANADA_BUZON = 'Y por ser tu primera sugerencia, te llevas la pegatina «Buzón» 📮. Pégala en tu carta en [participantes](/participantes).';
