// Lo único que se guarda de lo que le escriben a enriquIA: los insultos y lo que le digan en inglés (contadores.ts).
// Se mira aquí, en el navegador: el resto de la conversación no sale del móvil.
import { normalizar } from './respuestas';

const lista = (s: string) => new Set(s.split(' '));

// Bastan dos palabras claras (las que también son españolas o se usan en español, como «party», «no» o «me», no cuentan)
const INGLES = lista(
	'the is are am was were what where when who why how which you your yours my we they he she it this that these those hello hey please thanks thank want need would could should can will do does did have has give get go going know like love speak english frog tonight birthday drink drinks beer food music friend friends dance and or with for from about good morning night name fuck stupid',
);
export function esIngles(texto: string) {
	const palabras = normalizar(texto).trim().split(' ');
	const inglesas = palabras.filter((p) => INGLES.has(p));
	return new Set(inglesas).size >= 2 && inglesas.length * 3 >= palabras.length;
}

// Insultos se mire como se mire
const INSULTOS = lista(
	'tonto tonta tontos tontaco tontolaba idiota idiotas gilipollas gilipuertas subnormal subnormales imbecil imbeciles capullo capulla cabron cabrona cabrones payaso payasa inutil estupido estupida anormal mamon mamona cretino cretina lerdo lerda zoquete bobo boba memo pringado pringada hijoputa malnacido desgraciado stupid idiot dumb asshole',
);
const FRASES = [' hijo de puta ', ' hija de puta ', ' puta rana ', ' te odio ', ' das asco ', ' das pena ', ' de mierda ', ' una mierda ', ' a la mierda ', ' que te den ', ' que te jodan ', ' no sirves ', ' callate ', ' fuck you '];
// Estos, solo si van para ella: «eres muy pesado», «rana fea». «El sitio es feo» no es un insulto.
const SEGUN = lista('feo fea pesado pesada basura malo mala cerdo cerda asqueroso asquerosa cansino cansina penoso penosa ridiculo ridicula horrible patetico patetica');
const PARA_ELLA = / (eres|pareces|rana|enrique|enriquia|menudo|menuda) /;
export function esInsulto(texto: string) {
	const t = normalizar(texto);
	if (/ no (eres|pareces) /.test(t)) return false;
	const palabras = t.trim().split(' ');
	return palabras.some((p) => INSULTOS.has(p)) || FRASES.some((f) => t.includes(f)) || (palabras.some((p) => SEGUN.has(p)) && PARA_ELLA.test(t));
}
