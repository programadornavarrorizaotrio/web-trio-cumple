// Contrato con las RPC `admin_*` (supabase/migrations/…_admin.sql). Solo funcionan con la sesión de un admin:
// fallan con 'sesion' si no hay clave válida y con 'no-admin' si el invitado no es organizador.
import { rpcConClave } from '../../lib/rpc';
import type { EquipoId } from '../juegos/liga';
import type { AcabadoId } from '../cromos/acabados';
import type { PegatinaId } from '../cromos/pegatinas';
import type { FichaTrio, Persona } from '../trio/fichas';
import type { Recuerdo } from '../fotos/recuerdos';

export interface Resumen {
	invitados: number;
	registrados: number;
	vienen: number;
	noVienen: number;
	/** Los que vienen más sus acompañantes */
	personas: number;
	alergias: { nombre: string; alergias: string }[];
	jugadores: number;
	equipos: { equipo: EquipoId; puntos: number; miembros: number }[];
	premiosPorEntregar: number;
	ligaCerrada: boolean;
}

export interface InvitadoAdmin {
	id: string;
	numero: number;
	nombre: string;
	apodo: string | null;
	frase: string | null;
	/** Ruta de su foto en el bucket `cromos` (ver `urlFoto`), o null */
	foto: string | null;
	/** Le hemos dejado cambiar la foto después de registrarse (las cartas ex pueden siempre) */
	puedeCambiarFoto: boolean;
	rol: 'invitado' | 'admin';
	especial: boolean;
	visible: boolean;
	registrado: boolean;
	/** Null si aún no ha respondido */
	asiste: boolean | null;
	acompanantes: number | null;
	alergias: string | null;
	/** Null si aún no juega la liga */
	equipo: EquipoId | null;
	puntos: number | null;
}

export interface PremioAdmin {
	id: string;
	titulo: string;
	descripcion: string;
	requisito: { tipo: 'rango'; rango: string } | { tipo: 'podio'; desde?: number; hasta: number } | { tipo: 'equipo' };
	activo: boolean;
	conseguidos: number;
	entregados: number;
}

export interface CodigoPremio {
	codigo: string;
	premio: string;
	nombre: string;
	apodo: string | null;
	entregado: boolean;
	entregadoEn: string | null;
}

export interface Ajustes {
	tiradasEntreSemana: number;
	tiradasFinDeSemana: number;
	penalizacionDiablo: number;
	/** Fecha ISO */
	cierreLiga: string;
}

export interface PalabraWordle {
	id: number;
	palabra: string;
	/** Día en que sale (YYYY-MM-DD) o null si aún no ha salido */
	dia: string | null;
}

export const resumen = () => rpcConClave<Resumen>('admin_resumen');
export const invitados = () => rpcConClave<InvitadoAdmin[]>('admin_invitados');

/** Crea (sin `id`) o edita un invitado. Errores: 'datos', 'numero-repetido', 'no-existe'. */
export const guardarInvitado = (datos: { id: string | null; nombre: string; numero: number | null; especial: boolean; visible: boolean }) =>
	rpcConClave<{ id: string; numero: number }>('admin_guardar_invitado', datos);

/** Cierra sus sesiones para que se vuelva a registrar (cambió de móvil). Conserva asistencia, equipo y puntos. */
export const nuevoMovil = (invitadoId: string) => rpcConClave<void>('admin_nuevo_movil', { invitado_id: invitadoId });

/** Quita la foto de su cromo (vuelve a la inicial). Error: 'no-existe'. */
export const quitarFoto = (invitadoId: string) => rpcConClave<void>('admin_quitar_foto', { invitado_id: invitadoId });

/** Deja (o deja de dejar) que cambie la foto de su cromo desde Participantes. Error: 'no-existe'. */
export const permitirFoto = (invitadoId: string, permitir: boolean) =>
	rpcConClave<void>('admin_permitir_foto', { invitado_id: invitadoId, permitir });

// Dúos (supabase/migrations/…_duos.sql)
/** Id de cada invitado → id de su dúo, en los dos sentidos */
export const duos = () => rpcConClave<Record<string, string>>('admin_duos');
/** Pone o cambia el dúo; con null, lo quita. `forzar`: aunque uno de los dos lo quitara. Errores: 'datos', 'no-existe', 'duo-ocupado', 'duo-quitado'. */
export const guardarDuo = (invitadoId: string, con: string | null, forzar = false) =>
	rpcConClave<void>('admin_guardar_duo', { invitado_id: invitadoId, con, forzar });

/** Errores: 'datos', 'sin-equipo'. */
export const ajustarPuntos = (invitadoId: string, puntos: number, motivo: string) =>
	rpcConClave<{ puntos: number }>('admin_ajustar_puntos', { invitado_id: invitadoId, puntos, motivo });

export const premios = () => rpcConClave<PremioAdmin[]>('admin_premios');
export const guardarPremio = (id: string, titulo: string, descripcion: string, activo: boolean) =>
	rpcConClave<void>('admin_guardar_premio', { id, titulo, descripcion, activo });
/** Error: 'no-existe'. */
export const buscarCodigo = (codigo: string) => rpcConClave<CodigoPremio>('admin_buscar_codigo', { codigo });
/** Errores: 'no-existe', 'ya-entregado'. */
export const entregarPremio = (codigo: string) => rpcConClave<void>('admin_entregar_premio', { codigo });

export const ajustes = () => rpcConClave<Ajustes>('admin_ajustes');
/** Error: 'datos'. */
export const guardarAjustes = (a: Ajustes) =>
	rpcConClave<void>('admin_guardar_ajustes', {
		tiradas_entre_semana: a.tiradasEntreSemana,
		tiradas_fin_de_semana: a.tiradasFinDeSemana,
		penalizacion_diablo: a.penalizacionDiablo,
		cierre_liga: a.cierreLiga,
	});
/** Error: 'datos' (de 4 a 20 caracteres). */
export const cambiarPin = (pin: string) => rpcConClave<void>('admin_cambiar_pin', { pin });

export const palabrasWordle = () => rpcConClave<PalabraWordle[]>('admin_wordle');
/** Devuelve cuántas se han añadido (las repetidas se ignoran). Error: 'datos'. */
export const anadirWordle = (palabras: string[]) => rpcConClave<number>('admin_anadir_wordle', { palabras });
/** Errores: 'no-existe', 'ya-salio'. */
export const borrarWordle = (id: number) => rpcConClave<void>('admin_borrar_wordle', { id });

// ── La rana habla (supabase/migrations/…_rana.sql) ──
export type DestinoRana = 'todos' | 'sin-responder' | 'vienen' | 'equipo' | 'invitado';

export interface MensajeRanaAdmin {
	id: number;
	texto: string;
	pose: string;
	destino: DestinoRana;
	equipo: EquipoId | null;
	/** Nombre de la persona a la que va, si es para una sola */
	invitado: string | null;
	autor: string | null;
	activo: boolean;
	/** Fecha ISO, o null si dura hasta que se calle */
	caducaEn: string | null;
	creadoEn: string;
	/** Cuántos le han dado a "Vale" */
	vistos: number;
}

export const ranaMensajes = () => rpcConClave<MensajeRanaAdmin[]>('admin_rana');
/** Errores: 'datos', 'no-existe'. */
export const ranaDecir = (m: { texto: string; pose: string; destino: DestinoRana; equipo: EquipoId | null; invitadoId: string | null; horas: number | null }) =>
	rpcConClave<number>('admin_rana_decir', { texto: m.texto, pose: m.pose, destino: m.destino, equipo: m.equipo, invitado_id: m.invitadoId, horas: m.horas });
/** Error: 'no-existe'. */
export const ranaCallar = (mensaje: number) => rpcConClave<void>('admin_rana_callar', { mensaje });

// ── Acabados del cromo (supabase/migrations/…_acabados.sql) ──
export interface AcabadosAdmin {
	/** La palabra secreta del álbum, o null si no hay */
	palabra: string | null;
	/** Por acabado, en el orden de la colección. Sin contar a los admins (los tienen todos). */
	conseguidos: { id: AcabadoId; cuantos: number; quienes: QuienTieneAcabado[] }[];
}

export interface QuienTieneAcabado {
	/** Id del invitado */
	invitado: string;
	nombre: string;
	apodo: string | null;
	/** Ya ha abierto el sobre */
	visto: boolean;
	/** Lo lleva puesto en el álbum */
	puesto: boolean;
	/** Cuándo lo consiguió (ISO) */
	en: string;
}

export const acabados = () => rpcConClave<AcabadosAdmin>('admin_acabados');

// ── Pegatinas del cromo (supabase/migrations/…_pegatinas.sql y …_admin_pegatinas.sql) ──
/** Por pegatina, en el orden de la colección. Sin contar a los admins (las tienen todas) ni la medalla del campeón. */
export type PegatinasAdmin = { id: PegatinaId; cuantos: number; quienes: QuienTienePegatina[] }[];

export interface QuienTienePegatina {
	/** Id del invitado */
	invitado: string;
	nombre: string;
	apodo: string | null;
	/** Ya se le ha enseñado como nueva */
	visto: boolean;
	/** En qué sitio de la carta la lleva pegada; null: guardada */
	hueco: 1 | 2 | 3 | null;
	/** Cuándo la consiguió (ISO) */
	en: string;
}

export const pegatinas = () => rpcConClave<PegatinasAdmin>('admin_pegatinas');

// ── Six seven: cuántos 67 lleva cada uno en Tuenti (supabase/migrations/…_admin_six_seven.sql) ──
export interface SixSevenAdmin {
	id: string;
	nombre: string;
	apodo: string | null;
	/** 67 escritos en estados, comentarios y pies de foto (también los borrados) */
	veces: number;
	admin: boolean;
	/** Ya tiene la pegatina «Six seven» */
	tiene: boolean;
}
/** Los que llevan alguno, de más a menos */
export const sixSeven = () => rpcConClave<SixSevenAdmin[]>('admin_six_seven');
/** Vacía: quita el easter egg. Error: 'datos' (de 3 a 40 letras). */
export const guardarPalabra = (palabra: string) => rpcConClave<void>('admin_guardar_palabra', { palabra });

// ── Mi ficha (supabase/migrations/…_fichas_trio.sql) ──
/** `ficha` null si aún no la ha cambiado. Error: 'sin-ficha' (admin que no es del trío). */
export const miFicha = () => rpcConClave<{ persona: Persona; ficha: FichaTrio | null }>('admin_ficha');
/** Cada uno guarda la suya. `fotoRuta`: una foto ya subida con `subirImagen`. Errores: 'sin-ficha', 'datos', 'foto'. */
export const guardarFicha = (f: Omit<FichaTrio, 'persona' | 'foto'> & { fotoRuta: string | null; quitarFoto: boolean }) =>
	rpcConClave<FichaTrio>('admin_guardar_ficha', {
		edad: f.edad,
		lema: f.lema,
		descripcion: f.descripcion,
		aficiones: f.aficiones,
		advertencia: f.advertencia,
		encuadre: f.encuadre,
		foto_ruta: f.fotoRuta,
		quitar_foto: f.quitarFoto,
	});

// ── Propuestas de los invitados (supabase/migrations/…_propuestas.sql) ──
export interface CancionAdmin {
	id: number;
	titulo: string;
	artista: string;
	autor: string;
	/** Ya está en la lista de Spotify */
	anadida: boolean;
	creadoEn: string;
}

export interface JuegoAdmin {
	id: number;
	titulo: string;
	reglas: string;
	minJugadores: number;
	maxJugadores: number | null;
	lugar: 'dentro' | 'fuera' | 'igual';
	autor: string;
	visible: boolean;
	creadoEn: string;
}

export const propuestas = () => rpcConClave<{ canciones: CancionAdmin[]; juegos: JuegoAdmin[] }>('admin_propuestas');
/** Error: 'no-existe'. */
export const cancionAnadida = (cancion: number, anadida: boolean) => rpcConClave<void>('admin_cancion_anadida', { cancion, anadida });
/** Error: 'no-existe'. */
export const juegoVisible = (juego: number, visible: boolean) => rpcConClave<void>('admin_juego_visible', { juego, visible });

// ── Buzón de sugerencias (supabase/migrations/…_sugerencias.sql) ──
export interface SugerenciaAdmin {
	id: number;
	texto: string;
	autor: string;
	apodo: string | null;
	creada: string;
	leida: boolean;
}
/** Primero las sin leer, de la más nueva a la más antigua */
export const sugerencias = () => rpcConClave<SugerenciaAdmin[]>('admin_sugerencias');
/** Error: 'no-existe'. */
export const sugerenciaLeida = (sugerencia: number, leida: boolean) => rpcConClave<void>('admin_sugerencia_leida', { sugerencia, leida });

// ── Premio chibi (supabase/migrations/…_premio_chibi.sql) ──
export interface GanadorChibi {
	plaza: number;
	nombre: string;
	apodo: string | null;
	/** Ruta en el bucket `cromos`, o null si no ha subido ninguna */
	foto: string | null;
	ganada: string;
}
export const chibis = () => rpcConClave<GanadorChibi[]>('admin_chibis');
/** Cómo va cada invitado, de más a menos (…_chibi_progreso.sql) */
export interface ProgresoChibi {
	meta: number;
	gente: { id: string; nombre: string; apodo: string | null; llevo: number; plaza: number | null }[];
}
export const chibisProgreso = () => rpcConClave<ProgresoChibi>('admin_chibis_progreso');

// ── Ideas de los organizadores para la fiesta (supabase/migrations/…_ideas_e_inocentes.sql) ──
export interface IdeaAdmin {
	id: number;
	texto: string;
	autor: string;
	apodo: string | null;
	/** La apuntó quien está mirando */
	mia: boolean;
	creada: string;
	hecha: boolean;
}
/** Primero las pendientes, de la más nueva a la más antigua */
export const ideas = () => rpcConClave<IdeaAdmin[]>('admin_ideas');
/** Error: 'texto'. */
export const nuevaIdea = (texto: string) => rpcConClave<void>('admin_nueva_idea', { texto });
/** Error: 'no-existe'. */
export const ideaHecha = (idea: number, hecha: boolean) => rpcConClave<void>('admin_idea_hecha', { idea, hecha });
/** Error: 'no-existe'. */
export const borrarIdea = (idea: number) => rpcConClave<void>('admin_borrar_idea', { idea });

// ── Calendario: qué se lanza cada día (…_calendario.sql) ──
export interface LanzamientoAdmin {
	id: number;
	/** "2027-01-06" */
	dia: string;
	/** "18:30", o null si no se ha decidido */
	hora: string | null;
	titulo: string;
	detalle: string | null;
	/** Quién lo apuntó. Null si ya no está. */
	autor: string | null;
	/** Lo apuntó quien está mirando */
	mio: boolean;
	lanzado: boolean;
}
/** Por día y hora; los que no tienen hora, al final de su día */
export const lanzamientos = () => rpcConClave<LanzamientoAdmin[]>('admin_lanzamientos');
/** Con id null, uno nuevo. Errores: 'datos', 'no-existe'. */
export const guardarLanzamiento = ({ id, ...l }: { id: number | null; dia: string; hora: string | null; titulo: string; detalle: string }) =>
	rpcConClave<void>('admin_guardar_lanzamiento', { lanzamiento: id, ...l });
/** Error: 'no-existe'. */
export const lanzamientoLanzado = (lanzamiento: number, lanzado: boolean) => rpcConClave<void>('admin_lanzamiento_lanzado', { lanzamiento, lanzado });
/** Error: 'no-existe'. */
export const borrarLanzamiento = (lanzamiento: number) => rpcConClave<void>('admin_borrar_lanzamiento', { lanzamiento });

// ── Calendario: lo que ya está hecho y se abre solo el día que se le pone (…_lanzables.sql) ──
export interface LanzableAdmin {
	id: string;
	titulo: string;
	detalle: string | null;
	/** El id de otro que tiene que estar abierto antes */
	requiere: string | null;
	/** false: falta publicar su parte de la web */
	listo: boolean;
	/** "2027-01-08", en Madrid. Null: sin fecha */
	dia: string | null;
	/** "12:00", en Madrid */
	hora: string | null;
	/** Ya lo ven los invitados */
	abierto: boolean;
}
/** Sin la migración, ninguno */
export const lanzables = () =>
	rpcConClave<LanzableAdmin[]>('admin_lanzables').catch((e) => {
		if (e instanceof Error && ['sesion', 'no-admin'].includes(e.message)) throw e;
		return [] as LanzableAdmin[];
	});
/** Errores: 'datos', 'no-listo', 'pasado', 'requiere', 'dependen'. */
export const programarLanzable = (cual: string, dia: string, hora: string) => rpcConClave<void>('admin_programar_lanzable', { cual, dia, hora });
/** Lo abre ya a todos. Errores: 'no-listo', 'requiere'. */
export const abrirLanzable = (cual: string) => rpcConClave<void>('admin_programar_lanzable', { cual, ahora: true });
/** Le quita la fecha o, si ya estaba abierto, lo cierra. Error: 'dependen'. */
export const cerrarLanzable = (cual: string) => rpcConClave<void>('admin_programar_lanzable', { cual });

// ── Regalos de Reyes (…_regalos_reyes.sql) ──
export interface RegaloAdmin {
	id: number;
	de: { id: string; nombre: string; apodo: string | null };
	para: { id: string; nombre: string; apodo: string | null };
	envoltorio: number;
	/** Lo ha mandado anónimo (el que lo recibe no sabe de quién es) */
	anonimo: boolean;
	/** Carbón en vez de regalo */
	carbon: boolean;
	creado: string;
	abierto: string | null;
}
/** Todos, los últimos arriba. Lo que se escriben es privado: la base no lo manda */
export const regalos = () => rpcConClave<RegaloAdmin[]>('admin_regalos');
/** Error: 'no-existe'. */
export const borrarRegalo = (regalo: number) => rpcConClave<void>('admin_borrar_regalo', { regalo });
/** Quién tiene el carbón de Enrique (lo tiró del nenúfar) y si ya lo ha abierto (y tiene su pegatina) */
export interface CarbonEnriqueAdmin {
	id: string;
	nombre: string;
	apodo: string | null;
	dejado: string;
	abierto: string | null;
}
export const carbonEnrique = () => rpcConClave<CarbonEnriqueAdmin[]>('admin_carbon_enrique');

// ── Inocentadas del día de los Inocentes (…_inocentadas.sql y …_ideas_e_inocentes.sql) ──
export interface InocentadasAdmin {
	id: string;
	nombre: string;
	apodo: string | null;
	/** Las que ha pillado, en orden */
	hechas: string[];
	ultima: string | null;
	/** Ya tiene la pegatina «Inocente» */
	pegatina: boolean;
}
/** Todos los invitados (sin admins), los que más llevan arriba */
export const inocentadas = () => rpcConClave<InocentadasAdmin[]>('admin_inocentadas');

// ── Retos de los días especiales: las 12 moscas de Año Nuevo… (…_retos_ano_nuevo.sql) ──
export interface RetoAdmin {
	id: string;
	nombre: string;
	apodo: string | null;
	/** Las piezas que ha encontrado, en orden */
	hechas: string[];
	ultima: string | null;
	/** Ya tiene el premio del reto */
	premio: boolean;
}
/** Todos los invitados (sin admins), los que más llevan arriba */
export const retos = (reto: string) => rpcConClave<RetoAdmin[]>('admin_retos', { reto });

// ── La Subida a La Santa, el 7 de enero (supabase/migrations/…_santa_eulalia.sql) ──
export interface SubidaAdmin {
	id: string;
	nombre: string;
	apodo: string | null;
	/** Km a los que ha llegado (1–7) */
	km: number;
	actualizado: string;
	/** Cuándo llegó arriba (km 7), o null */
	llegado: string | null;
	/** Su mejor mantellina (0–100), o null si no ha hecho ninguna */
	mantellina: number | null;
	intentos: number | null;
	/** La receta de su mejor mantellina */
	receta: { agua: number; limon: number; miel: number; anis: number; hielo: boolean } | null;
}

export const subida = () => rpcConClave<SubidaAdmin[]>('admin_subida');

// ── Entradas a la web (supabase/migrations/…_entradas.sql) ──
export interface EntradaAdmin {
	id: string;
	nombre: string;
	apodo: string | null;
	admin: boolean;
	en: string;
	pagina: string;
}
export interface TotalEntradas {
	id: string;
	nombre: string;
	apodo: string | null;
	admin: boolean;
	veces: number;
	primera: string;
	ultima: string;
	/** Días seguidos entrando, de ahora */
	racha: number;
}
/** Las de los últimos `dias` días, de la más nueva a la más vieja, y cuántas lleva cada uno en total */
export const entradas = (dias = 14) => rpcConClave<{ entradas: EntradaAdmin[]; totales: TotalEntradas[] }>('admin_entradas', { dias });

// ── Contadores: qué hace cada uno y cuántas veces (supabase/migrations/…_contadores.sql) ──
export interface LogroAdmin {
	id: string;
	nombre: string;
	apodo: string | null;
	admin: boolean;
	veces: number;
	/** Su mejor marca, en lo que la tiene (caídas seguidas, segundos, torres…) */
	mejor: number | null;
	ultima: string;
}
/** `desde`: qué día se empezó a contar lo que antes no se guardaba. `logros`: por logro, de más a menos veces. */
/** `mensajes`: lo que le han dicho a enriquIA, del más nuevo al más viejo (`id`: el invitado). Falta si la base va por detrás. */
export const contadores = () =>
	rpcConClave<{ desde: string | null; logros: Record<string, LogroAdmin[]>; mensajes?: Partial<Record<'insulto' | 'ingles', { id: string; texto: string; en: string }[]>> }>('admin_contadores');

// ── Skins de Enrique y reversos (supabase/migrations/…_personalizar.sql) ──
export interface CosaAdmin {
	tipo: 'enrique' | 'reverso';
	id: string;
	nombre: string;
	/** Cómo se consigue */
	condicion: string;
	/** Antes de ese momento no se da (ISO) */
	desde: string | null;
	/** false: todavía no se puede conseguir */
	listo: boolean;
	/** Hay que cumplirlos todos */
	requisitos: { que: string; meta: number }[];
	/** Solo los que llevan algo. `lleva`, por requisito. `cumple`: la tiene o la tendría. `en`: desde cuándo la tiene de verdad */
	quienes: { invitado: string; lleva: number[]; cumple: boolean; en: string | null }[];
}
export interface PersonalizablesAdmin {
	/** Las skins de Enrique ya las ve todo el mundo. Mientras no, no se reparte ninguna */
	abierto: boolean;
	/** Y los reversos también */
	reversos?: boolean;
	/** Los registrados, sin los admins */
	gente: { id: string; nombre: string; apodo: string | null }[];
	cosas: CosaAdmin[];
}
export const personalizables = () => rpcConClave<PersonalizablesAdmin>('admin_personalizables');

/** Mensaje para los errores de las RPC */
// ── Recuerdos (supabase/migrations/…_recuerdos.sql) ──
/** Guarda los textos de una edición anterior y devuelve cómo han quedado. Error: 'datos'. */
export const guardarRecuerdo = (r: Recuerdo) =>
	rpcConClave<Recuerdo>('admin_guardar_recuerdo', { edicion: r.edicion, fecha: r.fecha, lugar: r.lugar, lema: r.lema, datos: r.datos });

export function mensajeError(e: unknown): string {
	const codigo = e instanceof Error ? e.message : '';
	const mensajes: Record<string, string> = {
		sesion: 'Tu sesión ya no vale. Vuelve a registrarte.',
		'no-admin': 'Esto es solo para los organizadores.',
		datos: 'Revisa los datos: falta algo o no es válido.',
		pasado: 'Ese momento ya ha pasado. Ponle otro, o dale a «Abrir ya».',
		requiere: 'Antes tiene que abrirse lo que necesita. Mira lo que pone en su tarjeta.',
		dependen: 'Hay algo que lo necesita abierto para entonces. Cambia antes la fecha de ese.',
		'no-listo': 'Todavía falta publicar su parte de la web.',
		'numero-repetido': 'Ese número de cromo ya lo tiene otro invitado.',
		'duo-ocupado': 'Esa persona ya hace dúo con otra. Quítaselo antes en su ficha.',
		'duo-quitado': 'Uno de los dos quitó este dúo.',
		'no-existe': 'No se ha encontrado. Revisa que esté bien escrito.',
		'ya-entregado': 'Ese premio ya se entregó.',
		'sin-equipo': 'Aún no juega la liga: tiene que elegir equipo antes.',
		'ya-salio': 'Esa palabra ya ha salido: no se puede borrar.',
		'sin-ficha': 'Solo los tres cumpleañeros tienen ficha.',
		foto: 'La foto no se ha podido subir. Inténtalo otra vez.',
		'foto-tipo': 'Esa foto no vale. Prueba con otra (JPG o PNG).',
		demasiados: 'Demasiadas fotos seguidas: espera un rato.',
		'dato-a-medias': 'A un dato curioso le falta la cifra o el texto.',
		texto: 'Escribe algo (como mucho 500 letras).',
	};
	return mensajes[codigo] ?? 'No se ha podido hacer. Comprueba la conexión e inténtalo otra vez.';
}

// ── Enlace de invitar a la lista de Spotify (supabase/migrations/…_spotify_invitacion.sql) ──
/** Vacío: lo quita y vuelve el de la web. Error: 'datos' (no es un enlace de Spotify). */
export const guardarInvitacionSpotify = (enlace: string) => rpcConClave<void>('admin_guardar_spotify_invitacion', { enlace });
