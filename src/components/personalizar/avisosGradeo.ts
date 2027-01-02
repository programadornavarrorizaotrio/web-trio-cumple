// Los avisos de que la carta se puede gradear: un punto en el menú y en el acceso a Personalizar del álbum y, una vez por
// móvil, el estreno en Inicio. Lo carga gradeo.ts (desde Nav.astro) solo para quien lo puede ver.
import { EVENTO_GRADEO, type MiGradeo } from '../cromos/gradeo';
import { ponerEstilos } from '../cromos/funda';
import { invitadoActual } from '../registro/sesion';
import enrique from '../../assets/mascota/verificador-psa.webp';
import estilos from './avisosGradeo.css?inline';

ponerEstilos(estilos);

const SITIOS = 'header a[href="/personalizar"] > .rotulo, header a[href="/personalizar"]:not(:has(.rotulo)), [data-menu-boton], [data-acceso-personalizar] b';

function puntos(si: boolean) {
	document.querySelectorAll('.punto-gradeo').forEach((p) => p.remove());
	if (!si) return;
	for (const sitio of document.querySelectorAll<HTMLElement>(SITIOS)) {
		const p = document.createElement('i');
		p.className = 'punto-gradeo';
		const boton = sitio.matches('[data-menu-boton]');
		if (boton) {
			// El botón del menú ya tiene su nombre: el punto lo cuenta el enlace de dentro
			sitio.style.position = 'relative';
			p.setAttribute('aria-hidden', 'true');
		} else {
			p.setAttribute('role', 'img');
			p.setAttribute('aria-label', 'Tu carta se puede gradear');
			sitio.append(' ');
		}
		sitio.append(p);
	}
}

const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
/** Espera a que no haya un diálogo abierto ni la notificación de la semana grande (Marcador.astro), que va en el mismo sitio */
async function sitioLibre() {
	for (let libre = 0; libre < 3; ) {
		await espera(1000);
		libre = document.querySelector('dialog[open], [data-marcador]:not([hidden])') ? 0 : libre + 1;
	}
}

/** No sale si ya la ha mandado */
async function estreno(g: MiGradeo) {
	const yo = invitadoActual();
	if (!yo) return;
	const clave = `trio-estreno-gradeo:${yo.id}`;
	try {
		if (localStorage.getItem(clave)) return;
		if (g.nota !== null) return localStorage.setItem(clave, '1');
		await sitioLibre();
		localStorage.setItem(clave, '1');
	} catch {
		return; // Sin almacenamiento saldría siempre: mejor nunca
	}
	const caja = document.createElement('aside');
	caja.className = 'eg';
	caja.dataset.estrenoGradeo = '';
	caja.setAttribute('aria-label', 'Enrique ha abierto una oficina de gradeo');
	caja.innerHTML = `
		<img src="${enrique.src}" alt="" width="${enrique.width}" height="${enrique.height}" class="eg-enrique" />
		<div class="eg-texto">
			<p><b>He abierto una oficina de gradeo.</b> Tráeme tu carta, si te atreves.</p>
			${g.abierto ? '' : '<p><small>De momento esto solo lo veis los admins.</small></p>'}
			<a href="/personalizar#gradear">Mandar mi carta</a>
		</div>
		<button type="button" aria-label="Cerrar">✕</button>`;
	caja.querySelector('button')!.addEventListener('click', () => caja.remove());
	document.body.append(caja);
}

export function avisar(g: MiGradeo) {
	puntos(g.puede);
	window.addEventListener(EVENTO_GRADEO, (ev) => puntos((ev as CustomEvent<boolean>).detail));
	if (location.pathname === '/') void estreno(g);
}
