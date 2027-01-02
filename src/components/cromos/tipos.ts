// Contrato con la base de datos (tareas de B). Si cambia algo aquí, avisar a quien lleve `supabase/`.

import type { AcabadoId } from './acabados';
import type { Huecos } from './pegatinas';
import type { CartaElegida } from './tiposCarta';
import type { Nota } from './funda';
import type { TrajeWeb } from '../../pages/personalizar/ropa.json';

// Un cromo activado: invitado ya registrado.
export interface Cromo {
	id: string;
	/** Número fijo en el álbum, lo asignan los organizadores al cargar invitados */
	numero: number;
	nombre: string;
	apodo: string;
	frase: string | null;
	/** URL de la foto que subieron los organizadores, o null si no hay */
	foto: string | null;
	/** Los tres cumpleañeros: cromo brillante */
	especial?: boolean;
	/** Versión especial que ha elegido lucir (ver acabados.ts) */
	acabado?: AcabadoId | null;
	/** Las pegatinas que lleva, por sitio de la carta (ver pegatinas.ts) */
	pegatinas?: Huecos | null;
	/** Su plaza del premio chibi, si lleva el chibi en la carta: cuando está dibujado, tapa la foto y la versión */
	chibi?: number | null;
	/** La ropa que le ha puesto a Enrique, si quien mira la puede ver (personalizar/secreto.ts). No viene con el cromo: la añade el álbum (datos.ts) */
	enrique?: TrajeWeb | null;
	/** Los minijuegos en los que va primero (medalla de campeón). No viene con el cromo: lo añade el álbum (datos.ts) */
	campeon?: string[];
	/** Con quién hace dúo (duos.ts), si también está en el álbum. No viene con el cromo: lo añade el álbum (datos.ts) */
	duo?: { id: string; apodo: string } | null;
	/** La nota de su funda gradeada (gradeo.ts), si la lleva puesta y quien mira lo puede ver. Lo añade el álbum (datos.ts) */
	nota?: Nota;
	/** Lo que ha cambiado él mismo de su carta (tipo, PS, ataque…). Null: todo al azar */
	carta?: CartaElegida | null;
}

// Lo que devuelve la RPC `listar_cromos(clave)`: solo los registrados, más el total de invitados
// para pintar los huecos (cromos boca abajo) del resto de números.
export interface Album {
	cromos: Cromo[];
	/** Ids de los del álbum, del primero que se registró al último */
	registro?: string[];
	total: number;
}
