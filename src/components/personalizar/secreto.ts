// Lo que está hecho en Personalizar pero sigue en secreto. En `false`, su pestaña sale como «???», no se carga nada suyo y
// el reverso y la ropa se quedan como siempre en el álbum y en Inicio. Para estrenarlo, ponerlo en `true`.
// `funda` (la carta gradeada, cromos/gradeo.ts) no tiene pestaña: apagada, no sale en ningún sitio. Antes de ponerla en
// `true` hay que aplicar su migración (…_gradeo.sql). Para verla en local sin estrenarla: PUBLIC_FUNDA=true.
export const ABIERTO: Record<'reverso' | 'enrique' | 'funda', boolean> = {
	reverso: false,
	enrique: false,
	funda: import.meta.env.PUBLIC_FUNDA === 'true',
};
