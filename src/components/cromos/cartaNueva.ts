// Aviso de carta nueva: un diálogo con la carta pequeña y el acabado puesto (con su animación), el nombre y por qué se
// ha ganado. Se crea al vuelo, así que vale en cualquier página sin poner nada en el HTML. Lo usan los acabados que se
// ganan haciendo algo fuera del álbum (subir una foto, jugar a todo…).
import './acabados.css';
import { ACABADOS, type AcabadoId } from './acabados';

let dialogo: HTMLDialogElement | null = null;

function crear() {
	const d = document.createElement('dialog');
	d.className =
		'carta-nueva m-auto w-[min(20rem,calc(100%-2rem))] overflow-visible rounded-xl border-4 border-amarillo bg-granate-oscuro px-5 pb-5 pt-5 text-center text-white shadow-[0_0_40px_rgb(240_188_68_/_0.4)] backdrop:bg-black/80';
	d.setAttribute('aria-labelledby', 'carta-nueva-titulo');
	d.innerHTML = `
		<p class="text-xs font-black uppercase tracking-[0.3em] text-amarillo">Carta nueva</p>
		<div data-cn-carta class="mx-auto mt-4 w-28"></div>
		<h2 id="carta-nueva-titulo" data-cn-titulo class="mt-4 text-3xl text-amarillo"></h2>
		<p data-cn-logro class="mt-2 text-sm"></p>
		<p class="mt-2 text-xs text-white/70">Ya está en tu colección: póntela en <b>Participantes → Tu carta</b>.</p>
		<div class="mt-5 flex gap-2">
			<a href="/participantes" class="grid h-11 flex-1 place-items-center rounded-lg bg-amarillo font-bold text-granate-oscuro active:brightness-90">Ver mi carta</a>
			<button type="button" data-cn-cerrar class="h-11 flex-1 rounded-lg border-2 border-white/50 font-bold text-white active:bg-white/10">Cerrar</button>
		</div>`;
	d.querySelector('[data-cn-cerrar]')!.addEventListener('click', () => d.close());
	d.addEventListener('click', (ev) => ev.target === d && d.close());
	document.body.append(d);
	return d;
}

/** Enseña la carta nueva. Si ya hay otro diálogo abierto (la partida, una hoja…), sale por encima. */
export function mostrarCartaNueva(id: AcabadoId) {
	dialogo ??= crear();
	const carta = document.createElement('span');
	carta.className = 'cn-muestra cromo mini';
	carta.dataset.acabado = id;
	const cara = document.createElement('span');
	cara.className = 'cn-cara muestra-foto';
	cara.textContent = '🐸';
	carta.append(cara);
	dialogo.querySelector('[data-cn-carta]')!.replaceChildren(carta);
	dialogo.querySelector('[data-cn-titulo]')!.textContent = `¡Carta ${ACABADOS[id].titulo}!`;
	dialogo.querySelector('[data-cn-logro]')!.textContent = ACABADOS[id].logro;
	if (!dialogo.open) dialogo.showModal();
	navigator.vibrate?.([40, 60, 40, 60, 120]);
}
