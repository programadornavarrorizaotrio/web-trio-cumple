// La máquina del tiempo (viajeEnCurso.ts): Enrique en su cúpula, con la palanca y la fecha corriendo. Despega al empezar un
// viaje y al volver, y aterriza en la página a la que llega. Un toque se la salta; con movimiento reducido solo sale la fecha.
import { ponerEstilos } from '../cromos/funda';
import { LLEGADA } from '../cromos/viaje';
import piloto from '../../assets/mascota/reloj-viaje.webp';
import estilos from './maquinaTiempo.css?inline';

ponerEstilos(estilos);

const DIA = 86_400_000;
const MESES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
const ms = (dia: string) => Date.parse(`${dia}T12:00:00Z`);
const enPantalla = (t: number) => {
	const d = new Date(t);
	return `${String(d.getUTCDate()).padStart(2, '0')} ${MESES[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
/** "2027-01-02", en Madrid */
export const hoy = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const espera = (t: number) => new Promise<void>((r) => setTimeout(r, t));

const MARCAS = Array.from({ length: 12 }, (_, i) => `<path d="M100 8v${i % 3 ? 9 : 17}" transform="rotate(${i * 30} 100 100)"/>`).join('');
function maquina() {
	const m = document.createElement('div');
	m.className = 'mt-maquina';
	m.innerHTML = `
		<svg class="mt-esfera" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="96"/>${MARCAS}<path class="mt-minutero" d="M100 100V24"/><path class="mt-horario" d="M100 100V52"/></svg>
		<div class="mt-cupula"><img alt="" /></div>
		<div class="mt-base"><span class="mt-luces" aria-hidden="true"></span><output class="mt-fecha"></output><span class="mt-palanca" aria-hidden="true"></span></div>
		<span class="mt-humo" aria-hidden="true"></span>`;
	m.querySelector('img')!.src = piloto.src;
	return { m, fecha: m.querySelector<HTMLElement>('.mt-fecha')! };
}

/** De un día a otro. Acaba con la pantalla en blanco: después hay que cambiar de página. */
export async function despegar(desde: string, hasta: string) {
	const d = document.createElement('dialog');
	d.className = 'mt-viaje';
	d.setAttribute('aria-label', 'Viajando en el tiempo');
	const { m, fecha } = maquina();
	const dice = Object.assign(document.createElement('p'), { className: 'mt-dice', textContent: 'Agárrate…' });
	dice.setAttribute('role', 'status');
	d.append(m, dice, Object.assign(document.createElement('span'), { className: 'mt-destello' }));
	d.addEventListener('cancel', (ev) => ev.preventDefault());
	document.body.append(d);
	fecha.textContent = enPantalla(ms(desde));
	d.showModal();
	// La imagen, antes de arrancar (pero sin quedarse esperando)
	await Promise.race([m.querySelector('img')!.decode().catch(() => {}), espera(800)]);

	const [a, b] = [ms(desde), ms(hasta)];
	if (quieto()) {
		fecha.textContent = enPantalla(b);
		dice.textContent = '';
		await espera(1200);
	} else {
		const atras = b < a;
		if (!atras) m.classList.add('adelante');
		// Se pasa de largo y vuelve: 1492 hacia atrás, 2094 hacia delante
		const pasado = atras ? Date.UTC(1492, 9, 12) : Date.UTC(2094, 5, 7);
		let saltar = false;
		d.addEventListener('click', () => (saltar = true));
		await espera(500);
		d.classList.add('en-marcha');
		navigator.vibrate?.([30, 120, 30, 100, 30, 80, 30, 60, 30, 40, 30, 30, 30, 20, 400]);
		const empieza = performance.now();
		await new Promise<void>((fin) => {
			const paso = () => {
				const t = saltar ? 1 : Math.min(1, (performance.now() - empieza) / 3000);
				// Ida hasta 0,55; un momento para darse cuenta; y a su sitio
				const x = t < 0.55 ? a + (pasado - a) * (t / 0.55) ** 3 : t < 0.72 ? pasado : pasado + (b - pasado) * (1 - (1 - (t - 0.72) / 0.28) ** 3);
				fecha.textContent = enPantalla(t === 1 ? b : Math.round(x / DIA) * DIA + DIA / 2);
				const texto = t < 0.55 ? 'Agárrate…' : t < 0.72 ? 'Uy, me he pasado.' : 'Ahora sí.';
				if (dice.textContent !== texto) dice.textContent = texto;
				// Con setTimeout y no rAF: si se va a otra app a medias, tiene que terminar igual
				if (t < 1) setTimeout(paso, 33);
				else fin();
			};
			paso();
		});
		if (!saltar) await espera(250);
		d.classList.add('salto');
		await espera(saltar ? 350 : 650);
	}
	try {
		sessionStorage.setItem(LLEGADA, hasta);
	} catch {
		// Llegará sin aterrizaje
	}
}

/** En la página a la que llega: la máquina cae, enseña la fecha y se va. No tapa los toques. */
export async function aterrizar() {
	let dia: string | null = null;
	try {
		dia = sessionStorage.getItem(LLEGADA);
		sessionStorage.removeItem(LLEGADA);
	} catch {
		// Nada
	}
	if (!dia) return;
	const caja = document.createElement('div');
	caja.className = 'mt-llegada';
	caja.setAttribute('role', 'status');
	const { m, fecha } = maquina();
	fecha.textContent = enPantalla(ms(dia));
	caja.append(m);
	document.body.append(caja);
	// Por encima de cualquier diálogo abierto, si el navegador sabe
	if ('popover' in caja) {
		caja.popover = 'manual';
		caja.showPopover();
	}
	await Promise.race([m.querySelector('img')!.decode().catch(() => {}), espera(800)]);
	caja.classList.add('cae');
	if (!quieto()) setTimeout(() => navigator.vibrate?.(120), 380);
	await espera(2300);
	caja.classList.add('se-va');
	await espera(450);
	caja.remove();
}
