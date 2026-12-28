// Rellena EditarDuo.astro: el editor de la carta dúo (lo que se cambia se ve ya en la carta pequeña y, al
// enviarlo, se le propone al otro) y la revisión del otro (aceptar o rechazar).
import { datosDoble, enOrden, LIMITES_DUO, pintarDoble, ZOOM_MITAD, type DuoElegida, type EncuadreMitad, type Personal } from './cartaDoble';
import { errorCartaDuo, proponerCartaDuo, responderCartaDuo, type CartaDuo, type Propuesta } from './duos';
import { encuadrar } from './encuadre';
import type { TipoCarta } from './tiposCarta';
import type { Cromo } from './tipos';

type Texto = keyof typeof LIMITES_DUO.textos;
type Numero = keyof typeof LIMITES_DUO.numeros;
const TEXTOS = Object.keys(LIMITES_DUO.textos) as Texto[];
const NUMEROS = Object.keys(LIMITES_DUO.numeros) as Numero[];

interface Opciones {
	uno: Cromo;
	otro: Cromo;
	total: number;
	/** Cómo es ahora (null: la de siempre) */
	actual: CartaDuo | null;
	/** El apodo del otro del dúo (a quien le llega) */
	para: string;
}

/** Abre el editor. Devuelve la propuesta enviada, o null si lo cierra sin enviar. */
export function editarDuo({ uno, otro, total, actual, para }: Opciones): Promise<Propuesta | null> {
	const dialogo = document.querySelector<HTMLDialogElement>('[data-editor-duo]')!;
	const $ = <T extends HTMLElement = HTMLElement>(nombre: string) => dialogo.querySelector<T>(`[data-ed-${nombre}]`)!;
	const form = $<HTMLFormElement>('form');
	const vista = dialogo.querySelector<HTMLElement>('[data-ed-vista] [data-doble]')!;
	const aviso = $('aviso');
	const enviar = $<HTMLButtonElement>('enviar');
	const archivo = $<HTMLInputElement>('archivo');
	const quitarFoto = $<HTMLButtonElement>('quitar-foto');
	const campo = (nombre: string) => form.elements.namedItem(nombre) as HTMLInputElement | HTMLTextAreaElement;
	const deSiempre = datosDoble(uno, otro);
	const porDefecto: Record<Texto | Numero, string> = {
		habilidad: deSiempre.habilidad.nombre,
		habilidadTexto: deSiempre.habilidad.texto,
		ataque: deSiempre.ataque.nombre,
		ataqueTexto: deSiempre.ataque.texto,
		regla: deSiempre.regla.nombre,
		reglaTexto: deSiempre.regla.texto,
		ps: String(deSiempre.ps),
		dano: String(deSiempre.dano),
	};

	// Lo que se va a proponer
	let datos: DuoElegida = { ...actual?.datos };
	let nombre = actual?.nombre ?? '';
	let nuevaFoto: Blob | null = null;
	let urlNueva: string | null = null;
	let sinFoto = false;
	const fotoAhora = () => (sinFoto ? null : (urlNueva ?? actual?.foto ?? null));
	const soltarUrl = () => {
		if (urlNueva) URL.revokeObjectURL(urlNueva);
		urlNueva = null;
	};

	/** Pinta la carta y los campos con lo que hay ahora */
	function pintar(rellenar = false) {
		const tipos = datos.tipos ?? (deSiempre.tipos as [TipoCarta, TipoCarta]);
		(['tipo1', 'tipo2'] as const).forEach((ranura, i) =>
			dialogo.querySelectorAll<HTMLButtonElement>(`[data-ed-chips="${ranura}"] [data-valor]`).forEach((b) => b.setAttribute('aria-checked', String(b.dataset.valor === tipos[i]))),
		);
		if (rellenar) {
			campo('nombre').value = nombre;
			for (const t of TEXTOS) campo(t).value = datos[t] ?? '';
			for (const n of NUMEROS) campo(n).value = String(datos[n] ?? porDefecto[n]);
		}
		campo('nombre').placeholder = deSiempre.nombre.join(' ');
		for (const t of TEXTOS) campo(t).placeholder = porDefecto[t];
		for (const c of ['nombre', ...TEXTOS]) {
			const max = c === 'nombre' ? LIMITES_DUO.nombre : LIMITES_DUO.textos[c as Texto];
			const cuenta = dialogo.querySelector<HTMLElement>(`[data-ed-cuenta="${c}"]`);
			if (cuenta) cuenta.textContent = `${campo(c).value.length}/${max}`;
		}
		$('foto-texto').textContent = fotoAhora() ? 'Cambiar la foto de los dos' : 'Poner una foto de los dos';
		quitarFoto.hidden = !fotoAhora();
		$('cuadrar').hidden = Boolean(fotoAhora());
		pintarDoble(vista, uno, otro, total, { foto: fotoAhora(), nombre: nombre.trim() || null, datos });
	}

	return new Promise((resolver) => {
		const ac = new AbortController();
		const { signal } = ac;
		let enviada: Propuesta | null = null;
		$('ayuda').textContent = `Lo que cambies le llegará a ${para} para que lo acepte. Lo que no toques sale como siempre.`;
		$('enviar-texto').textContent = 'Enviar 💌';
		aviso.textContent = '';
		archivo.value = '';
		dialogo.showModal();
		dialogo.scrollTop = 0;
		pintar(true);

		form.addEventListener(
			'input',
			(ev) => {
				const el = ev.target as HTMLInputElement | HTMLTextAreaElement;
				aviso.textContent = '';
				if (el.name === 'nombre') nombre = el.value;
				else if ((TEXTOS as string[]).includes(el.name)) {
					const t = el.name as Texto;
					const limpio = el.value.trim().replace(/\s+/g, ' ');
					if (limpio && limpio !== porDefecto[t]) datos[t] = limpio.slice(0, LIMITES_DUO.textos[t]);
					else delete datos[t];
				} else if ((NUMEROS as string[]).includes(el.name)) {
					const n = el.name as Numero;
					const [min, max] = LIMITES_DUO.numeros[n];
					const v = Math.round(Number(el.value));
					if (el.value !== '' && Number.isFinite(v) && v >= min && v <= max && String(v) !== porDefecto[n]) datos[n] = v;
					else delete datos[n];
				} else return;
				pintar();
			},
			{ signal },
		);
		// − y +
		dialogo.querySelectorAll<HTMLButtonElement>('[data-ed-paso]').forEach((b) =>
			b.addEventListener(
				'click',
				() => {
					const n = b.dataset.edPaso as Numero;
					const [min, max] = LIMITES_DUO.numeros[n];
					const el = campo(n);
					el.value = String(Math.min(max, Math.max(min, (Number(el.value) || 0) + Number(b.dataset.delta))));
					el.dispatchEvent(new Event('input', { bubbles: true }));
				},
				{ signal },
			),
		);
		// Tipos
		dialogo.querySelectorAll<HTMLElement>('[data-ed-chips]').forEach((grupo) =>
			grupo.addEventListener(
				'click',
				(ev) => {
					const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-valor]');
					if (!b) return;
					const tipos = [...(datos.tipos ?? deSiempre.tipos)] as [TipoCarta, TipoCarta];
					tipos[grupo.dataset.edChips === 'tipo1' ? 0 : 1] = b.dataset.valor as TipoCarta;
					if (tipos[0] === deSiempre.tipos[0] && tipos[1] === deSiempre.tipos[1]) delete datos.tipos;
					else datos.tipos = tipos;
					aviso.textContent = '';
					pintar();
				},
				{ signal },
			),
		);
		// Foto
		archivo.addEventListener(
			'change',
			async () => {
				const elegido = archivo.files?.[0];
				if (!elegido) return;
				aviso.textContent = '';
				try {
					// Se encuadra sobre la propia carta, con el nombre y los textos que lleva ahora
					const recortada = await encuadrar(elegido, { uno, otro, total, personal: { foto: null, nombre: nombre.trim() || null, datos } });
					archivo.value = '';
					if (!recortada) return;
					nuevaFoto = recortada;
					soltarUrl();
					urlNueva = URL.createObjectURL(nuevaFoto);
					sinFoto = false;
					pintar();
				} catch (e) {
					aviso.textContent = errorCartaDuo(e);
				}
			},
			{ signal },
		);
		quitarFoto.addEventListener(
			'click',
			() => {
				nuevaFoto = null;
				soltarUrl();
				archivo.value = '';
				sinFoto = true;
				pintar();
			},
			{ signal },
		);
		// Sin foto de los dos: cada uno cuadra la suya
		$('cuadrar').addEventListener(
			'click',
			async () => {
				const encuadres = await cuadrarFotos({ uno, otro, total, personal: { foto: null, nombre: nombre.trim() || null, datos }, actuales: datos.encuadres });
				if (encuadres === undefined) return;
				if (encuadres) datos.encuadres = encuadres;
				else delete datos.encuadres;
				aviso.textContent = '';
				pintar();
			},
			{ signal },
		);
		// La de siempre: todo como venía (hay que enviarlo igualmente)
		$('original').addEventListener(
			'click',
			() => {
				datos = {};
				nombre = '';
				nuevaFoto = null;
				soltarUrl();
				archivo.value = '';
				sinFoto = true;
				pintar(true);
				aviso.textContent = `Así es la de siempre. Envíasela a ${para} si queréis volver a ella.`;
			},
			{ signal },
		);
		enviar.addEventListener(
			'click',
			async () => {
				const igual =
					!nuevaFoto &&
					fotoAhora() === (actual?.foto ?? null) &&
					(nombre.trim() || null) === (actual?.nombre ?? null) &&
					JSON.stringify(datos) === JSON.stringify(actual?.datos ?? {});
				if (igual) {
					aviso.textContent = 'No has cambiado nada todavía.';
					return;
				}
				enviar.disabled = true;
				aviso.textContent = nuevaFoto ? 'Subiendo la foto…' : '';
				try {
					enviada = await proponerCartaDuo({ foto: nuevaFoto, sinFoto, nombre, datos });
					dialogo.close();
				} catch (e) {
					aviso.textContent = errorCartaDuo(e);
				} finally {
					enviar.disabled = false;
				}
			},
			{ signal },
		);
		dialogo.addEventListener(
			'close',
			() => {
				ac.abort();
				soltarUrl();
				resolver(enviada);
			},
			{ once: true },
		);
	});
}

const SIN_ENCUADRE: EncuadreMitad = [50, 50, 1];
const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const redondear = (e: EncuadreMitad): EncuadreMitad => [Math.round(e[0] * 10) / 10, Math.round(e[1] * 10) / 10, Math.round(e[2] * 100) / 100];

/**
 * Cuadrar la foto de siempre de cada uno en su mitad de la carta dúo. Devuelve los dos encuadres, null si los deja
 * como venían o undefined si cancela.
 */
function cuadrarFotos({ uno, otro, total, personal, actuales }: { uno: Cromo; otro: Cromo; total: number; personal: Personal; actuales?: [EncuadreMitad, EncuadreMitad] }): Promise<[EncuadreMitad, EncuadreMitad] | null | undefined> {
	const dialogo = document.querySelector<HTMLDialogElement>('[data-cuadrar-duo]')!;
	const $ = <T extends HTMLElement = HTMLElement>(nombre: string) => dialogo.querySelector<T>(`[data-cd-${nombre}]`)!;
	const mesa = $('mesa');
	const doble = mesa.querySelector<HTMLElement>('[data-doble]')!;
	const zoom = $<HTMLInputElement>('zoom');
	const quienes = dialogo.querySelectorAll<HTMLButtonElement>('[data-cd-quien]');
	const dos = enOrden(uno, otro);
	const encuadres: [EncuadreMitad, EncuadreMitad] = [[...(actuales?.[0] ?? SIN_ENCUADRE)], [...(actuales?.[1] ?? SIN_ENCUADRE)]] as [EncuadreMitad, EncuadreMitad];
	let elegida = 0;
	quienes.forEach((b, i) => (b.textContent = `Foto de ${dos[i].apodo}`));

	const mitades = () => doble.querySelectorAll<HTMLElement>('.mitad');
	function pintar() {
		pintarDoble(doble, uno, otro, total, { ...personal, foto: null, datos: { ...personal.datos, encuadres } });
		mitades().forEach((m, i) => m.toggleAttribute('data-cd-elegida', i === elegida));
		quienes.forEach((b, i) => b.setAttribute('aria-pressed', String(i === elegida)));
		zoom.value = String(encuadres[elegida][2]);
	}
	function elegir(i: number) {
		elegida = i;
		pintar();
	}
	/** Arrastrar `dx`, `dy` píxeles: el punto del centro se mueve al revés, más despacio cuanto más cerca */
	function mover(dx: number, dy: number) {
		const m = mitades()[elegida];
		const e = encuadres[elegida];
		e[0] = limitar(e[0] - (dx / m.clientWidth) * 100 / e[2], 0, 100);
		e[1] = limitar(e[1] - (dy / m.clientHeight) * 100 / e[2], 0, 100);
		pintar();
	}

	return new Promise((resolver) => {
		const ac = new AbortController();
		const { signal } = ac;
		let resultado: [EncuadreMitad, EncuadreMitad] | null | undefined = undefined;
		let antes: { x: number; y: number } | null = null;
		mesa.addEventListener(
			'pointerdown',
			(ev) => {
				// La mitad que se toca es la que se mueve
				const r = mesa.getBoundingClientRect();
				const i = ev.clientX - r.left < r.width / 2 ? 0 : 1;
				if (i !== elegida) elegir(i);
				mesa.setPointerCapture(ev.pointerId);
				antes = { x: ev.clientX, y: ev.clientY };
			},
			{ signal },
		);
		mesa.addEventListener(
			'pointermove',
			(ev) => {
				if (!antes) return;
				mover(ev.clientX - antes.x, ev.clientY - antes.y);
				antes = { x: ev.clientX, y: ev.clientY };
			},
			{ signal },
		);
		for (const fin of ['pointerup', 'pointercancel'] as const) mesa.addEventListener(fin, () => (antes = null), { signal });
		mesa.addEventListener(
			'keydown',
			(ev) => {
				const paso: Record<string, [number, number]> = { ArrowLeft: [12, 0], ArrowRight: [-12, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] };
				if (!paso[ev.key]) return;
				ev.preventDefault();
				mover(...paso[ev.key]);
			},
			{ signal },
		);
		zoom.addEventListener(
			'input',
			() => {
				encuadres[elegida][2] = limitar(Number(zoom.value), 1, ZOOM_MITAD);
				pintar();
			},
			{ signal },
		);
		quienes.forEach((b, i) => b.addEventListener('click', () => elegir(i), { signal }));
		$('centrar').addEventListener(
			'click',
			() => {
				encuadres[elegida] = [...SIN_ENCUADRE];
				pintar();
			},
			{ signal },
		);
		$('cancelar').addEventListener('click', () => dialogo.close(), { signal });
		$('listo').addEventListener(
			'click',
			() => {
				const limpios = encuadres.map(redondear) as [EncuadreMitad, EncuadreMitad];
				resultado = limpios.every((e) => e.join() === SIN_ENCUADRE.join()) ? null : limpios;
				dialogo.close();
			},
			{ signal },
		);
		dialogo.addEventListener(
			'close',
			() => {
				ac.abort();
				resolver(resultado);
			},
			{ once: true },
		);
		dialogo.showModal();
		pintar();
		mesa.focus();
	});
}

export type Respuesta = { respuesta: 'luego' } | { respuesta: 'aceptada' | 'rechazada'; carta: CartaDuo | null; pegatina: boolean };

/** Enseña al otro cómo quedaría la carta. Contesta aquí mismo (la base) y devuelve qué ha pasado. */
export function revisarPropuesta({ uno, otro, total, propuesta, de }: { uno: Cromo; otro: Cromo; total: number; propuesta: Propuesta; de: string }): Promise<Respuesta> {
	const dialogo = document.querySelector<HTMLDialogElement>('[data-revisar-duo]')!;
	const $ = <T extends HTMLElement = HTMLElement>(nombre: string) => dialogo.querySelector<T>(`[data-rd-${nombre}]`)!;
	const aceptar = $<HTMLButtonElement>('aceptar');
	const rechazar = $<HTMLButtonElement>('rechazar');
	const aviso = $('aviso');
	return new Promise((resolver) => {
		const ac = new AbortController();
		const { signal } = ac;
		let resultado: Respuesta = { respuesta: 'luego' };
		$('titulo').textContent = `${de} quiere que vuestra carta quede así`;
		aviso.textContent = '';
		dialogo.showModal();
		pintarDoble($('carta').querySelector<HTMLElement>('[data-doble]')!, uno, otro, total, propuesta);
		async function contestar(acepta: boolean) {
			aceptar.disabled = rechazar.disabled = true;
			aviso.textContent = '';
			try {
				const r = await responderCartaDuo(acepta);
				resultado = { respuesta: acepta ? 'aceptada' : 'rechazada', ...r };
				dialogo.close();
			} catch (e) {
				aviso.textContent = errorCartaDuo(e);
			} finally {
				aceptar.disabled = rechazar.disabled = false;
			}
		}
		aceptar.addEventListener('click', () => void contestar(true), { signal });
		rechazar.addEventListener('click', () => void contestar(false), { signal });
		$('luego').addEventListener('click', () => dialogo.close(), { signal });
		dialogo.addEventListener(
			'close',
			() => {
				ac.abort();
				resolver(resultado);
			},
			{ once: true },
		);
	});
}
