// Tipos de las cartas: a cada invitado le toca uno "al azar", pero siempre el mismo
// (sale de su id), igual que los PS, el ataque y la retirada.
// Para elegir la carta de alguien en concreto: src/data/cartas.json (ver `CartaElegida`).
import type { Cromo } from './tipos';
import cartas from '../../data/cartas.json';
import trio from '../../data/trio.json';

// Cada tipo tiene varias habilidades y ataques: a cada invitado le toca uno de cada (también según su id).
export const TIPOS = {
	planta: {
		nombre: 'Planta',
		debil: 'fuego',
		resiste: null,
		ataques: ['Siesta en el césped', 'Tinto de verano', 'Raíces en el sofá', 'Ensalada de resaca', 'Polen de madrugada'],
		habilidades: [
			{ nombre: 'Fotosíntesis', texto: 'Mientras este invitado esté al aire libre, recupera 20 puntos de resaca al final de cada canción.' },
			{ nombre: 'Echar Raíces', texto: 'Una vez sentado, este invitado no se levanta hasta que suene su canción favorita.' },
			{ nombre: 'Huerto Propio', texto: 'Este invitado trae limones de casa. Los mojitos de tu banco cuestan una energía menos.' },
			{ nombre: 'Primavera', texto: 'Cuando este invitado entra en la pista, todos los invitados de tu banco recuperan las ganas de bailar.' },
			{ nombre: 'Clorofila', texto: 'Mientras haya luz, este invitado no puede pedir que bajen la música.' },
		],
	},
	fuego: {
		nombre: 'Fuego',
		debil: 'agua',
		resiste: null,
		ataques: ['Chupito ardiente', 'Perreo infernal', 'Barbacoa total', 'Mechero prestado', 'Pista en llamas'],
		habilidades: [
			{ nombre: 'Alma de la Fiesta', texto: 'Mientras este invitado esté en la pista, los invitados de tu banco bailan el doble (antes de aplicar Vergüenza).' },
			{ nombre: 'Calentón', texto: 'Si suena reguetón, este invitado hace 30 puntos de daño más a todos los que no bailan.' },
			{ nombre: 'Brasa Viva', texto: 'Este invitado no se enfría: puede volver a la pista aunque haya ido a por hielo.' },
			{ nombre: 'Encendedor', texto: 'Una vez por fiesta, este invitado puede prender a un invitado del banco rival y sacarlo a bailar.' },
			{ nombre: 'Ola de Calor', texto: 'Mientras este invitado esté en juego, las bebidas frías se acaban el doble de rápido.' },
		],
	},
	agua: {
		nombre: 'Agua',
		debil: 'rayo',
		resiste: null,
		ataques: ['Ronda de agua', 'Cubo de hielo', 'Chapuzón', 'Tsunami de cubata', 'Aspersor humano'],
		habilidades: [
			{ nombre: 'Hidratación', texto: 'Una vez por fiesta, puedes intercambiar una copa de tu rival por un vaso de agua.' },
			{ nombre: 'Marea Alta', texto: 'Cuando este invitado llega a la barra, todos los vasos de tu banco se rellenan.' },
			{ nombre: 'Sin Resaca', texto: 'Este invitado bebe un vaso de agua entre copa y copa. Al día siguiente no recibe daño.' },
			{ nombre: 'Corriente', texto: 'Este invitado se deja llevar: va a donde vaya el grupo sin coste de retirada.' },
			{ nombre: 'Rompehielos', texto: 'Al llegar a la fiesta, este invitado presenta a dos invitados que no se conocían.' },
		],
	},
	rayo: {
		nombre: 'Rayo',
		debil: 'lucha',
		resiste: 'metalico',
		ataques: ['Subidón', 'Bebida energética', 'Descarga de bajos', 'Flash de selfie', 'Cortocircuito'],
		habilidades: [
			{ nombre: 'Pilas Cargadas', texto: 'Este invitado no puede quedarse dormido mientras suene reguetón.' },
			{ nombre: 'Enchufado', texto: 'Mientras el móvil de este invitado tenga batería, pone la música que quiere.' },
			{ nombre: 'Chispa', texto: 'Cuando este invitado cuenta un chiste, todos los invitados en juego se ríen (aunque no tenga gracia).' },
			{ nombre: 'Alto Voltaje', texto: 'Los ataques de este invitado hacen 20 puntos de daño más después del segundo café.' },
			{ nombre: 'Toma de Tierra', texto: 'Este invitado no recibe daño de las discusiones de política.' },
		],
	},
	psiquico: {
		nombre: 'Psíquico',
		debil: 'oscuridad',
		resiste: 'lucha',
		ataques: ['Leer la mente', 'Mirada de cotilla', 'Hipnosis de karaoke', 'Spoiler', 'Déjà vu'],
		habilidades: [
			{ nombre: 'Adivinar Canción', texto: 'Antes de que empiece una canción, di su título. Si aciertas, tu rival bebe.' },
			{ nombre: 'Sexto Sentido', texto: 'Este invitado sabe quién va a llegar tarde antes de que avise.' },
			{ nombre: 'Telepatía', texto: 'Este invitado puede pedir una copa sin hablar: el camarero ya lo sabe.' },
			{ nombre: 'Tarot de Barra', texto: 'Una vez por fiesta, mira las 3 próximas canciones y ponlas en el orden que quieras.' },
			{ nombre: 'Memoria de Pez', texto: 'Al día siguiente, este invitado no recuerda nada. No recibe daño de las fotos.' },
		],
	},
	lucha: {
		nombre: 'Lucha',
		debil: 'psiquico',
		resiste: null,
		ataques: ['Pogo', 'Codazo en la barra', 'Pulso chino', 'Abrazo de oso', 'Llave de baile'],
		habilidades: [
			{ nombre: 'Primera Fila', texto: 'Mientras este invitado esté en el Puesto Activo, nadie puede ponerse delante de él en la pista.' },
			{ nombre: 'Aguante', texto: 'Este invitado es el último en irse. Si queda con 10 PS o menos, sigue bailando.' },
			{ nombre: 'Guardaespaldas', texto: 'Mientras este invitado esté en juego, nadie le quita el sitio a los de tu banco.' },
			{ nombre: 'Calentamiento', texto: 'Antes de bailar, este invitado estira. Sus ataques hacen 20 puntos de daño más.' },
			{ nombre: 'Codos Fuera', texto: 'En la barra, este invitado siempre pide primero.' },
		],
	},
	oscuridad: {
		nombre: 'Oscuridad',
		debil: 'planta',
		resiste: null,
		ataques: ['After hasta las 8', 'Irse a la francesa', 'Foto borrosa', 'Apagón', 'Cotilleo oscuro'],
		habilidades: [
			{ nombre: 'Ave Nocturna', texto: 'A partir de las 3:00, los ataques de este invitado hacen 30 puntos de daño más.' },
			{ nombre: 'Sombra', texto: 'Este invitado no sale en ninguna foto de la fiesta. Nadie sabe si vino.' },
			{ nombre: 'Gafas de Sol', texto: 'Este invitado lleva gafas de sol de noche. No recibe daño de los flashes.' },
			{ nombre: 'Desaparecer', texto: 'Una vez por fiesta, este invitado puede irse sin despedirse y sin coste de retirada.' },
			{ nombre: 'Lado Oscuro', texto: 'Este invitado conoce todos los secretos de los invitados en juego. Úsalos con cuidado.' },
		],
	},
	metalico: {
		nombre: 'Metálico',
		debil: 'fuego',
		resiste: 'planta',
		ataques: ['Barra libre', 'Abrebotellas', 'Golpe de lata', 'Brindis de acero', 'Tercio helado'],
		habilidades: [
			{ nombre: 'Hígado de Acero', texto: 'Este invitado no recibe daño de los chupitos de tu rival.' },
			{ nombre: 'Coraza', texto: 'Este invitado no recibe daño de las canciones que no le gustan.' },
			{ nombre: 'Imán', texto: 'Todas las bebidas sin dueño de la mesa acaban junto a este invitado.' },
			{ nombre: 'Llavero', texto: 'Este invitado lleva abrebotellas. Las cervezas de tu banco no tienen coste.' },
			{ nombre: 'Oxidado', texto: 'Este invitado tarda en arrancar. Después de las 2:00 no hay quien lo pare.' },
		],
	},
	dragon: {
		nombre: 'Dragón',
		debil: null,
		resiste: null,
		ataques: ['Aliento de garrafón', 'Rugido de karaoke', 'Vuelo rasante', 'Tesoro de la barra', 'Cola de fiesta'],
		habilidades: [
			{ nombre: 'Leyenda Local', texto: 'Cuando este invitado llega a la fiesta, todos los invitados en juego le saludan.' },
			{ nombre: 'Escamas', texto: 'Este invitado no recibe daño de los comentarios sobre su forma de bailar.' },
			{ nombre: 'Guardián', texto: 'Este invitado vigila el estanco. Nadie coge tabaco sin pagar.' },
			{ nombre: 'Milenario', texto: 'Este invitado ha estado en todas las fiestas. Sabe dónde están los baños.' },
			{ nombre: 'Furia', texto: 'Si le quitan la canción, los ataques de este invitado hacen el doble de daño.' },
		],
	},
	incoloro: {
		nombre: 'Incoloro',
		debil: 'lucha',
		resiste: null,
		ataques: ['Bailar sin ritmo', 'Saludo genérico', 'Palmas a destiempo', 'Hielo para todos', 'Pedir la última'],
		habilidades: [
			{ nombre: 'Comodín', texto: 'Este invitado puede unirse a cualquier juego, aunque no sepa las reglas.' },
			{ nombre: 'Amigo de Todos', texto: 'Este invitado conoce a alguien de cada grupo. Puede cambiarse de banco sin coste.' },
			{ nombre: 'Camaleón', texto: 'Este invitado copia el tipo del invitado con el que esté bailando.' },
			{ nombre: 'Pasaba por Aquí', texto: 'Nadie sabe quién invitó a este invitado. Nadie se atreve a preguntar.' },
			{ nombre: 'Todoterreno', texto: 'Este invitado baila cualquier canción, aunque sea de Camela.' },
		],
	},
} as const satisfies Record<
	string,
	{ nombre: string; debil: string | null; resiste: string | null; ataques: readonly string[]; habilidades: readonly { nombre: string; texto: string }[] }
>;

export type TipoCarta = keyof typeof TIPOS;
export const LISTA_TIPOS = Object.keys(TIPOS) as TipoCarta[];

export interface DatosCarta {
	tipo: TipoCarta;
	ps: number;
	/** Habilidad: la de su tipo, salvo que se elija otra en cartas.json */
	habilidad: string;
	habilidadTexto: string;
	/** Energías del coste del ataque: las del tipo primero, luego incoloras */
	coste: TipoCarta[];
	/** Nombre del ataque: el de su tipo, salvo que se elija otro en cartas.json */
	ataque: string;
	dano: number;
	/** Null: no tiene */
	debilidad: TipoCarta | null;
	resistencia: TipoCarta | null;
	retirada: number;
	/** Para la barra de especie: "Altura: 1,75 m  Peso: 72,0 kg" */
	altura: string;
	peso: string;
	ilustrador: string;
	/** Recuadro de abajo a la derecha (solo sale en las cartas especiales) */
	regla: string;
	reglaTexto: string;
}

// Generador pseudoaleatorio con semilla (FNV-1a + mulberry32): mismo id, misma carta
export function aleatorio(semilla: string) {
	let h = 2166136261;
	for (let i = 0; i < semilla.length; i++) h = Math.imul(h ^ semilla.charCodeAt(i), 16777619);
	return () => {
		h = (h + 0x6d2b79f5) | 0;
		let t = Math.imul(h ^ (h >>> 15), 1 | h);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/**
 * Lo que se elige a mano de una carta: cada invitado la suya desde Participantes (se guarda en la base de
 * datos, `invitados.carta`) y los organizadores en src/data/cartas.json, por el nombre del invitado (sin mirar
 * mayúsculas ni tildes). Manda lo del invitado. Todo opcional: lo que no se ponga sale al azar. La de
 * Enrique la Rana en cartas.json lleva todos los campos, de ejemplo.
 * Tipos: planta, fuego, agua, rayo, psiquico, lucha, oscuridad, metalico, dragon, incoloro.
 */
export interface CartaElegida {
	tipo?: TipoCarta;
	ps?: number;
	habilidad?: string;
	habilidadTexto?: string;
	/** Energías del coste, p. ej. ["agua", "incoloro"] */
	coste?: TipoCarta[];
	ataque?: string;
	dano?: number;
	/** Un tipo, o null para que no tenga */
	debilidad?: TipoCarta | null;
	resistencia?: TipoCarta | null;
	/** Energías de retirada, de 0 a 4 */
	retirada?: number;
	/** En metros y kilos: 1.75, 72 */
	altura?: number;
	peso?: number;
	ilustrador?: string;
	regla?: string;
	reglaTexto?: string;
}

/** Lo más largo que cabe en la carta. La base de datos comprueba lo mismo (supabase/migrations/…_cartas.sql). */
export const LIMITES = {
	textos: { habilidad: 24, habilidadTexto: 130, ataque: 22, ilustrador: 30, regla: 40, reglaTexto: 110 },
	numeros: { ps: [10, 999], dano: [0, 999], retirada: [0, 4], altura: [0, 9.99], peso: [0, 999] },
} as const;

const normalizar = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();

const ELEGIDAS = new Map<string, CartaElegida>(
	Object.entries(cartas as Record<string, CartaElegida>).map(([nombre, carta]) => {
		const tipos = [carta.tipo, carta.debilidad, carta.resistencia, ...(carta.coste ?? [])];
		const malo = tipos.find((t) => t != null && !(t in TIPOS));
		if (malo) throw new Error(`cartas.json: «${nombre}» tiene un tipo que no existe (${malo})`);
		return [normalizar(nombre), carta];
	}),
);

const conDecimales = (n: number, decimales: number) => n.toLocaleString('es-ES', { minimumFractionDigits: decimales, maximumFractionDigits: decimales });

export function datosCarta(c: Pick<Cromo, 'id' | 'numero' | 'especial' | 'nombre' | 'carta'>): DatosCarta {
	const azar = aleatorio(c.id);
	const entre = (min: number, max: number) => min + Math.floor(azar() * (max - min + 1));
	const e: CartaElegida = { ...ELEGIDAS.get(normalizar(c.nombre)), ...c.carta };

	// Se sortea todo aunque luego se cambie, para que el resto de la carta siga siendo la misma
	const sorteado = LISTA_TIPOS[entre(0, LISTA_TIPOS.length - 1)];
	const tipo = e.tipo ?? sorteado;
	const delTipo = entre(1, 2);
	const otra = sorteado === 'incoloro' ? 0 : entre(0, 1);
	const incoloras = tipo === 'incoloro' ? 0 : otra;
	// Los cumpleañeros son más fuertes
	const ps = c.especial ? entre(22, 34) * 10 : entre(6, 15) * 10;
	const dano = (c.especial ? entre(12, 25) : entre(1, 12)) * 10;
	const retirada = entre(1, 3);
	const altura = entre(155, 198) / 100;
	const peso = entre(50, 105);
	const delSuTipo = TIPOS[tipo];
	// Los textos se sortean aparte: así no cambian los números de nadie
	const otroAzar = aleatorio(`${c.id}:textos`);
	const posicion = (cuantos: number) => Math.floor(otroAzar() * cuantos);
	const habilidades: readonly { nombre: string; texto: string }[] = delSuTipo.habilidades;
	const ataques: readonly string[] = delSuTipo.ataques;
	const suHabilidad = habilidades[posicion(habilidades.length)];
	const suAtaque = ataques[posicion(ataques.length)];
	return {
		tipo,
		ps: e.ps ?? ps,
		habilidad: e.habilidad ?? suHabilidad.nombre,
		habilidadTexto: e.habilidadTexto ?? suHabilidad.texto,
		coste: e.coste ?? [...Array(delTipo).fill(tipo), ...Array(incoloras).fill('incoloro')],
		ataque: e.ataque ?? suAtaque,
		dano: e.dano ?? dano,
		debilidad: e.debilidad !== undefined ? e.debilidad : delSuTipo.debil,
		resistencia: e.resistencia !== undefined ? e.resistencia : delSuTipo.resiste,
		retirada: e.retirada ?? retirada,
		altura: conDecimales(e.altura ?? altura, 2),
		peso: conDecimales(e.peso ?? peso, 1),
		ilustrador: e.ilustrador ?? 'Ilus. Trio Feliz',
		// La otra carta ex es la del registro 67 (…_registro_67_ex.sql)
		...(c.especial && !trio.some((p) => p.numero === c.numero)
			? {
					regla: e.regla ?? 'Regla del registro 67',
					reglaTexto: e.reglaTexto ?? 'Cuando este invitado diga «six seven», todos hacen 🫴🫴. El último se bebe un chupito.',
				}
			: {
					regla: e.regla ?? 'Regla de los cumpleañeros ex',
					reglaTexto: e.reglaTexto ?? 'Cuando un cumpleañero ex se va a dormir, cada invitado coge 2 chupitos de Premio.',
				}),
	};
}
