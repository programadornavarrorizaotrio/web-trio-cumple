// Acabados del cromo: versiones especiales que se consiguen por rango de la liga o por easter egg, y entre las que
// cada invitado elige la que luce en el álbum. Los estilos, en acabados.css; la base, en …_acabados.sql.
import { rpcConClave, usaBD } from '../../lib/rpc';
import { viajando } from './viaje';

export type AcabadoId = 'dorado' | 'holo' | 'arcoiris' | 'challenger' | 'empapado' | 'n67' | 'fantasma' | 'ahumado' | 'vomitado' | 'registro67' | 'vinilo' | 'dados' | 'flash' | 'ludopata' | 'cotilla' | 'navidad' | 'romantico' | 'n6767' | 'ex' | 'ano-nuevo' | 'reyes' | 'la-santa';

export const ACABADOS: Record<AcabadoId, { titulo: string; logro: string }> = {
	dorado: { titulo: 'Dorada', logro: 'Por llegar a Oro en la liga.' },
	holo: { titulo: 'Holográfica', logro: 'Por llegar a Diamante en la liga.' },
	arcoiris: { titulo: 'Arcoíris', logro: 'Por llegar a Gran Maestro. Casi todos los días aquí, ¿eh?' },
	challenger: { titulo: 'Challenger', logro: 'Por llegar a Challenger. Casi nada.' },
	empapado: { titulo: 'Empapado', logro: 'Por tirar a la rana al agua tres veces. No se te puede decir nada.' },
	n67: { titulo: 'Six Seven', logro: 'Por apostar al 67 en la ruleta y que saliera.' },
	fantasma: { titulo: 'Fantasma', logro: 'Por saber la palabra secreta.' },
	ahumado: { titulo: 'Ahumada', logro: 'Por reservar en el estanco. Si anulas la reserva, se esfuma.' },
	vomitado: { titulo: 'Vomitada', logro: 'Por poner a enriquIA en modo six seven. Ahora límpialo tú.' },
	registro67: { titulo: 'Registro 67', logro: 'Por ser la persona número 67 en registrarse. Solo hay una.' },
	vinilo: { titulo: 'Vinilo', logro: 'Por meter canciones en la lista de la fiesta. Que no suene siempre lo mismo.' },
	dados: { titulo: 'Dados', logro: 'Por proponer un juego para la fiesta. Que no todo sea bailar.' },
	flash: { titulo: 'Flash', logro: 'Por subir una foto a Tuenti. Ahora a etiquetar.' },
	ludopata: { titulo: 'Ludópata', logro: 'Por jugar al menos una vez a cada juego de la liga. ¿Lo dejamos ya?' },
	cotilla: { titulo: 'Cotilla', logro: 'Por preguntarle a enriquIA por los tres cumpleañeros. Ya lo sabes todo.' },
	navidad: { titulo: 'Navidad', logro: 'Por pasarte por la web el día de Navidad. Regalo de Papá Noel: solo la tienen los que entraron el 25.' },
	romantico: { titulo: 'Romántica', logro: 'Por tener dúo en el álbum. Que dure más que la fiesta.' },
	n6767: { titulo: '6767', logro: 'Por poner algún 67 en Tuenti cuando entre todos llegasteis a 6.767. Esto ya es historia.' },
	ex: { titulo: 'EX EX EX EX EX', logro: 'Por creerte que te había tocado la carta EX el día de los Inocentes. 🐟' },
	'ano-nuevo': { titulo: 'Brindis 20267', logro: 'Por brindar 67 veces con Enrique el día de Año Nuevo. Six seven veces chin-chin: ¿cómo va esa cabeza? 🥂' },
	reyes: { titulo: 'Reyes', logro: 'Por encontrar a Enrique paje por toda la web y abrir todos tus regalos el día de Reyes (también el carbón). Terciopelo, armiño y corona: regalo de Penchor, Gasjuan y Baltafran. 👑' },
	'la-santa': { titulo: 'La Santa', logro: 'Por subir a La Santa el 7 de enero y hacer arriba una mantellina de 90 o más. Brocado rojo y oro, con resplandor.' },
};

/** Una casilla de la colección: o se sabe cuál es, o es un easter egg sin descubrir */
export type CasillaAcabado =
	| { oculto: true }
	| { oculto?: undefined; id: AcabadoId; rango: string | null; desde: number | null; conseguido: boolean; nuevo: boolean; puesto: boolean };

// ── Sin base de datos: se guarda en el navegador ──
const CLAVE_DEMO = 'trio-demo-acabados';
interface Demo {
	conseguidos: AcabadoId[];
	vistos: AcabadoId[];
	puesto: AcabadoId | null;
}
function leerDemo(): Demo {
	try {
		return { conseguidos: [], vistos: [], puesto: null, ...JSON.parse(localStorage.getItem(CLAVE_DEMO) ?? '{}') };
	} catch {
		return { conseguidos: [], vistos: [], puesto: null };
	}
}
const guardarDemo = (d: Demo) => localStorage.setItem(CLAVE_DEMO, JSON.stringify(d));
/** Se lo quita (la Ahumada, al anular la reserva del estanco) */
export function quitarDemo(id: AcabadoId) {
	const d = leerDemo();
	guardarDemo({ conseguidos: d.conseguidos.filter((a) => a !== id), vistos: d.vistos.filter((a) => a !== id), puesto: d.puesto === id ? null : d.puesto });
}
/** Da un acabado al invitado de ejemplo (sin base de datos); `visto`, si ya se le ha enseñado. Devuelve si es la primera vez. */
export function darDemo(id: AcabadoId, visto = false) {
	const d = leerDemo();
	if (d.conseguidos.includes(id)) return false;
	guardarDemo({ ...d, conseguidos: [...d.conseguidos, id], vistos: visto ? [...d.vistos, id] : d.vistos });
	return true;
}
const RANGO_DEMO: Partial<Record<AcabadoId, [string, number]>> = { dorado: ['Oro', 150], holo: ['Diamante', 470], arcoiris: ['Gran Maestro', 950], challenger: ['Challenger', 2500] };

/** El acabado que lleva puesto el invitado de ejemplo */
export const acabadoDemo = () => leerDemo().puesto;

// ── RPC ──

export interface MisAcabados {
	casillas: CasillaAcabado[];
	/** Si los organizadores han puesto palabra secreta */
	hayPalabra: boolean;
}

/** RPC `mis_acabados(clave)`: la colección, en orden */
export async function misAcabados(): Promise<MisAcabados> {
	if (usaBD()) {
		// Las que esta versión de la web no conoce (una nueva que aún no ha llegado, o una que se quitó) se saltan:
		// si no, el panel de «Tu carta» no se podría pintar
		const r = await rpcConClave<MisAcabados>('mis_acabados');
		return { ...r, casillas: r.casillas.filter((c) => c.oculto || c.id in ACABADOS) };
	}
	const d = leerDemo();
	const casillas = (Object.keys(ACABADOS) as AcabadoId[]).map((id): CasillaAcabado => {
		const conseguido = d.conseguidos.includes(id);
		const rango = RANGO_DEMO[id];
		if (!rango && !conseguido) return { oculto: true };
		return { id, rango: rango?.[0] ?? null, desde: rango?.[1] ?? null, conseguido, nuevo: conseguido && !d.vistos.includes(id), puesto: d.puesto === id };
	});
	return { casillas, hayPalabra: true };
}

/** RPC `acabados_vistos(clave)`: ya ha abierto el sobre de los nuevos */
export async function acabadosVistos(): Promise<void> {
	if (usaBD()) return rpcConClave<void>('acabados_vistos');
	const d = leerDemo();
	guardarDemo({ ...d, vistos: d.conseguidos });
}

/** RPC `poner_acabado(clave, acabado)`: con cuál sale en el álbum (null: el normal). Error: 'no-conseguido'. */
export async function ponerAcabado(acabado: AcabadoId | null): Promise<void> {
	if (usaBD()) return rpcConClave<void>('poner_acabado', { acabado });
	guardarDemo({ ...leerDemo(), puesto: acabado });
}

/** RPC `tocar_nenufar(clave)`: easter egg del nenúfar. Devuelve si es la primera vez. */
export async function tocarNenufar(): Promise<boolean> {
	return usaBD() ? rpcConClave<boolean>('tocar_nenufar') : darDemo('empapado');
}

/** RPC `decir_palabra(clave, palabra)`: easter egg de la palabra secreta. Devuelve si es la primera vez.
 *  Errores: 'palabra' (no es) y 'casi' (se parece mucho). */
export async function decirPalabra(palabra: string): Promise<boolean> {
	if (usaBD()) return rpcConClave<boolean>('decir_palabra', { palabra });
	if (palabra.trim().toLowerCase() !== 'croac') throw new Error(palabra.trim().toLowerCase().startsWith('cro') ? 'casi' : 'palabra');
	return darDemo('fantasma');
}

/** RPC `vomitar_rana(clave)`: easter egg de enriquIA en modo six seven. Devuelve si es la primera vez. */
export async function vomitarRana(): Promise<boolean> {
	return usaBD() ? rpcConClave<boolean>('vomitar_rana') : darDemo('vomitado');
}

/** RPC `meter_en_lista(clave)`: ha metido una canción en la lista (Spotify o el formulario). Devuelve si es la primera vez. */
export async function meterEnLista(): Promise<boolean> {
	return usaBD() ? rpcConClave<boolean>('meter_en_lista') : darDemo('vinilo');
}

/** RPC `premio_juego(clave)`: ha propuesto un juego (la base lo comprueba). Devuelve si es la primera vez que gana la carta. */
export async function premioJuego(): Promise<boolean> {
	return usaBD() ? rpcConClave<boolean>('premio_juego') : darDemo('dados');
}

/** RPC `premio_foto(clave)`: ha subido una foto a Tuenti (la base lo comprueba). Devuelve si es la primera vez que gana la carta. */
export async function premioFoto(): Promise<boolean> {
	return usaBD() ? rpcConClave<boolean>('premio_foto') : darDemo('flash');
}

/**
 * RPC `premio_ludopata(clave)`: si ya ha jugado al menos una vez a cada minijuego disponible (la base lo comprueba
 * con la liga). Devuelve si es la primera vez que gana la carta. Sin base de datos, nunca.
 */
export async function premioLudopata(): Promise<boolean> {
	return usaBD() ? rpcConClave<boolean>('premio_ludopata') : false;
}

/** RPC `cotillear(clave)`: ha preguntado a enriquIA por los tres cumpleañeros (lo cuenta el navegador). Devuelve si es la primera vez. */
export async function cotillear(): Promise<boolean> {
	return usaBD() ? rpcConClave<boolean>('cotillear') : darDemo('cotilla');
}

/** Hoy es Navidad (25 de diciembre, en Madrid), o está de viaje en ella (viaje.ts) */
export const esNavidad = () => esDiaNavidad() || Boolean(viajando('navidad'));
function esDiaNavidad(): boolean {
	return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', month: '2-digit', day: '2-digit' }).format(new Date()) === '12-25';
}

/**
 * RPC `premio_navidad(clave)`: la carta de Navidad, para todos los que entran el 25 de diciembre (la fecha la
 * comprueba la base, no el móvil). Devuelve si es la primera vez. Sin base de datos, solo si hoy es Navidad.
 */
export async function premioNavidad(): Promise<boolean> {
	if (usaBD()) return rpcConClave<boolean>('premio_navidad');
	return esDiaNavidad() ? darDemo('navidad') : false;
}

/**
 * RPC `premio_67(clave)`: si quien acaba de registrarse ha sido el número 67 (el acabado ya se lo ha dado la base al
 * registrarse). En las pruebas sin base de datos, solo si `localStorage['trio-demo-67']` es '1'.
 */
export async function premio67(): Promise<boolean> {
	if (usaBD()) return rpcConClave<boolean>('premio_67');
	if (localStorage.getItem('trio-demo-67') !== '1') return false;
	darDemo('registro67');
	return true;
}

/**
 * Es el día de los Inocentes: desde el 28 de diciembre a las 0:00 hasta el 29 a las 17:00, en Madrid; 24 horas
 * desde que salieron las inocentadas (igual que privado.es_inocentes). Diciembre en Madrid es UTC+1.
 */
const INOCENTES_DESDE = Date.parse('2026-12-28T00:00:00+01:00');
const INOCENTES_HASTA = Date.parse('2026-12-29T17:00:00+01:00');
export function esInocentes(): boolean {
	const ahora = Date.now();
	return ahora >= INOCENTES_DESDE && ahora < INOCENTES_HASTA;
}

/**
 * RPC `inocentada(clave)`: la «carta EX» del día de los Inocentes (la fecha la comprueba la base). La base le da la
 * versión «EX EX EX EX EX», ya vista y puesta. Devuelve si es la primera vez. Sin base de datos, solo si hoy es 28.
 */
export async function inocentada(): Promise<boolean> {
	if (usaBD()) return rpcConClave<boolean>('inocentada');
	if (!esInocentes() || !darDemo('ex')) return false;
	guardarDemo({ ...leerDemo(), vistos: [...leerDemo().vistos, 'ex'], puesto: 'ex' });
	return true;
}
