// Aviso de carta nueva: un diálogo con la carta pequeña y el acabado puesto (con su animación), el nombre y por qué se
// ha ganado. Se crea al vuelo, así que vale en cualquier página sin poner nada en el HTML. Lo usan los acabados que se
// ganan haciendo algo fuera del álbum (subir una foto, jugar a todo…) y las pegatinas.
import './acabados.css';
import { ACABADOS, type AcabadoId } from './acabados';
import { PEGATINAS, dibujoPegatina, type PegatinaId } from './pegatinas';

let dialogo: HTMLDialogElement | null = null;

// Blanco con #fff y no con text-white: en Canciones el tema cambia ese color y no se leería

function crear() {
	const d = document.createElement('dialog');
	d.className =
		'carta-nueva m-auto w-[min(20rem,calc(100%-2rem))] overflow-visible rounded-xl border-4 border-amarillo bg-granate-oscuro px-5 pb-5 pt-5 text-center text-[#fff] shadow-[0_0_40px_rgb(240_188_68_/_0.4)] backdrop:bg-black/80';
	d.setAttribute('aria-labelledby', 'carta-nueva-titulo');
	d.innerHTML = `
		<p data-cn-ante class="text-xs font-black uppercase tracking-[0.3em] text-amarillo"></p>
		<div data-cn-carta class="mx-auto mt-4 w-28"></div>
		<h2 id="carta-nueva-titulo" data-cn-titulo class="mt-4 text-3xl text-amarillo"></h2>
		<p data-cn-logro class="mt-2 text-sm"></p>
		<p class="mt-2 text-xs text-[#fff]/80">Ya está en tu colección: póntela en <b data-cn-donde></b>.</p>
		<div class="mt-5 flex gap-2">
			<a data-cn-ir href="/personalizar" class="grid h-11 flex-1 place-items-center rounded-lg bg-amarillo font-bold text-granate-oscuro active:brightness-90">Ver mi carta</a>
			<button type="button" data-cn-cerrar class="h-11 flex-1 rounded-lg border-2 border-[#fff]/60 font-bold text-[#fff] active:bg-[#fff]/10">Cerrar</button>
		</div>`;
	d.querySelector('[data-cn-cerrar]')!.addEventListener('click', () => d.close());
	d.addEventListener('click', (ev) => ev.target === d && d.close());
	document.body.append(d);
	return d;
}

function mostrar(m: { ante: string; dibujo: HTMLElement; titulo: string; logro: string; donde: string; ir: string; enAlbum?: boolean }) {
	const d = (dialogo ??= crear());
	const poner = (sel: string, texto: string) => (d.querySelector(sel)!.textContent = texto);
	poner('[data-cn-ante]', m.ante);
	poner('[data-cn-titulo]', m.titulo);
	poner('[data-cn-logro]', m.logro);
	poner('[data-cn-donde]', m.donde);
	d.querySelector<HTMLAnchorElement>('[data-cn-ir]')!.href = m.ir;
	d.querySelector('[data-cn-carta]')!.replaceChildren(m.dibujo);
	// En la propia página de Personalizar no hace falta el enlace para ir
	d.querySelector<HTMLElement>('[data-cn-ir]')!.hidden = !!m.enAlbum;
	if (!d.open) d.showModal();
	navigator.vibrate?.([40, 60, 40, 60, 120]);
	void avisarGradeo(d);
	return d;
}

/** Si con lo nuevo le puede subir la nota de la funda (o nunca la ha mandado a gradear), se le dice */
async function avisarGradeo(d: HTMLDialogElement) {
	d.querySelector('[data-cn-gradeo]')?.remove();
	try {
		const { estadoGradeo, miGradeo } = await import('./gradeo');
		// Lo recordado dice si lo puede ver; si sí, se pregunta otra vez, que acaba de ganar algo
		const g = (await estadoGradeo()) && (await miGradeo());
		if (!g?.puede) return;
		const a = document.createElement('a');
		a.dataset.cnGradeo = '';
		a.href = '/personalizar#gradear';
		a.className = 'mt-3 block rounded-lg bg-[#fff]/10 px-3 py-3 text-sm font-bold text-[#fff] underline';
		a.textContent = g.nota === null ? '🔍 Tu carta está sin gradear. Enrique quiere verla.' : '🔍 Enrique quiere volver a ver tu carta.';
		a.addEventListener('click', () => d.close());
		d.querySelector('[data-cn-gradeo]')?.remove();
		d.querySelector('[data-cn-ir]')!.parentElement!.before(a);
	} catch {
		// Sin conexión: sin aviso
	}
}

/** Enseña la pegatina nueva. Termina cuando se cierra. */
export function mostrarPegatinaNueva(id: PegatinaId, { enAlbum = false } = {}) {
	const { titulo, logro } = PEGATINAS[id];
	const donde = enAlbum ? 'Pegatinas' : 'Personalizar → Pegatinas';
	const d = mostrar({ ante: 'Pegatina nueva', dibujo: dibujoPegatina(id), titulo: `¡${titulo}!`, logro, donde, ir: '/personalizar#pegatinas', enAlbum });
	return new Promise<void>((ok) => d.addEventListener('close', () => ok(), { once: true }));
}

/** Enseña la carta nueva. Si ya hay otro diálogo abierto (la partida, una hoja…), sale por encima. */
export function mostrarCartaNueva(id: AcabadoId) {
	const carta = document.createElement('span');
	carta.className = 'cn-muestra cromo mini';
	carta.dataset.acabado = id;
	const cara = document.createElement('span');
	cara.className = 'cn-cara muestra-foto';
	cara.textContent = '🐸';
	carta.append(cara);
	mostrar({ ante: 'Carta nueva', dibujo: carta, titulo: `¡Carta ${ACABADOS[id].titulo}!`, logro: ACABADOS[id].logro, donde: 'Personalizar → Tu carta', ir: '/personalizar#carta' });
}
