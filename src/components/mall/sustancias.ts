// El armario de sustancias de la farmacia: todo inventado y de broma. No existen, no se venden y no se reservan; al tocar una
// sale su prospecto y, si se pide, el farmacéutico dice que no.
export interface Sustancia {
	id: string;
	nombre: string;
	forma: 'caja' | 'frasco' | 'gotas' | 'tubo';
	color: string;
	para: string;
	toma: string;
	efectos: string;
}

export const SUSTANCIAS: Sustancia[] = [
	{ id: 'verguenzol', nombre: 'Vergüenzol 500', forma: 'caja', color: '#e0457b', para: 'Recuperar la vergüenza que perdiste en la edición anterior.', toma: 'Uno antes de coger el micrófono.', efectos: 'Sentarse. Beber agua. Irse a casa a una hora normal.' },
	{ id: 'exnomina', nombre: 'Exnomina', forma: 'frasco', color: '#7a4fc9', para: 'Las ganas de escribirle a tu ex a las 4:12.', toma: 'Una cucharada y le das el móvil a un amigo.', efectos: 'Dignidad. Algún audio que nunca se envió.' },
	{ id: 'dignidad', nombre: 'Dignidad', forma: 'gotas', color: '#2b8fd0', para: 'Restaurar la que traías al llegar.', toma: 'Tres gotas por baile de conga.', efectos: 'Se evapora en contacto con el reguetón.' },
	{ id: 'sentidocomun', nombre: 'Sentidocomún', forma: 'caja', color: '#e08a1e', para: 'Uso general. Muy general.', toma: 'Desde pequeño, a diario.', efectos: 'Agotado desde 2009. No se espera reposición.' },
	{ id: 'bailaflex', nombre: 'Bailaflex', forma: 'tubo', color: '#1fa35b', para: 'Rodillas de más de treinta años.', toma: 'Capa fina antes de «bajar hasta abajo».', efectos: 'Ayuda a bajar. Para subir no hay nada.' },
	{ id: 'olvidol', nombre: 'Olvidol', forma: 'frasco', color: '#4a5568', para: 'Borrar lo que pasó entre las 3 y las 5.', toma: 'No hace falta: viene solo.', efectos: 'Las fotos siguen en Tuenti.' },
	{ id: 'graciol', nombre: 'Graciol Forte', forma: 'gotas', color: '#d8a200', para: 'Chistes que solo te hacen gracia a ti.', toma: 'Repetir el chiste más alto.', efectos: 'Silencio alrededor. Grillos.' },
	{ id: 'seisietina', nombre: 'Seisietina 67', forma: 'caja', color: '#c22a2a', para: 'Dejar de decir «six seven».', toma: 'Cada 6 o 7 horas.', efectos: 'No funciona. Six seven.' },
];
