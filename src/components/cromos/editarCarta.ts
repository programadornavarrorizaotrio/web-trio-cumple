// Rellena "Editar mi carta" (EditarCarta.astro): el formulario, la carta pequeña que cambia al escribir y el
// guardado. Solo se guarda lo que el invitado ha tocado: lo demás sigue saliendo al azar.
import { guardarCarta } from './datos';
import { pintarCromo } from './pintar';
import { datosCarta, LIMITES, type CartaElegida, type TipoCarta } from './tiposCarta';
import type { Cromo } from './tipos';

interface Opciones {
	/** El cromo del propio invitado */
	yo: Cromo;
	total: number;
	/** Ha guardado: la carta del álbum cambia */
	guardada: (carta: CartaElegida | null) => void;
}

type Campo = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
const TEXTOS = Object.keys(LIMITES.textos) as (keyof typeof LIMITES.textos)[];
const NUMEROS = Object.keys(LIMITES.numeros) as (keyof typeof LIMITES.numeros)[];

export function montarEditarCarta({ yo, total, guardada }: Opciones) {
	const abrir = document.querySelector<HTMLButtonElement>('[data-editar-carta]');
	const encontrado = document.querySelector<HTMLDialogElement>('[data-editor-carta]');
	if (!abrir || !encontrado) return;
	const dialogo = encontrado;
	const form = dialogo.querySelector<HTMLFormElement>('[data-ec-form]')!;
	const vista = dialogo.querySelector<HTMLElement>('[data-ec-vista] [data-cromo]')!;
	const aviso = dialogo.querySelector<HTMLElement>('[data-ec-aviso]')!;
	const botonGuardar = dialogo.querySelector<HTMLButtonElement>('[data-ec-guardar]')!;
	const campo = (nombre: string) => form.elements.namedItem(nombre) as Campo;
	const iconoTipo = dialogo.querySelector<HTMLElement>('[data-ec-icono-tipo]')!;

	/** Cambia el valor de un campo como si lo hubiera escrito */
	function poner(nombre: string, valor: string) {
		const el = campo(nombre);
		el.value = valor;
		el.dispatchEvent(new Event('input', { bubbles: true }));
	}

	dialogo.querySelector<HTMLElement>('[data-ec-solo-normal]')!.hidden = !!yo.especial;
	dialogo.querySelector<HTMLElement>('[data-ec-solo-especial]')!.hidden = !yo.especial;
	abrir.hidden = false;

	// Lo que ha tocado (lo que se guardará)
	let elegida: CartaElegida = {};

	/** Rellena los campos con la carta tal y como sale ahora; el que se está escribiendo no se toca */
	function pintar() {
		const c = datosCarta({ ...yo, carta: elegida });
		const valores: Record<string, string> = {
			tipo: c.tipo,
			ps: String(c.ps),
			dano: String(c.dano),
			retirada: String(c.retirada),
			altura: c.altura.replace(',', '.'),
			peso: c.peso.replace(',', '.'),
			habilidad: c.habilidad,
			habilidadTexto: c.habilidadTexto,
			ataque: c.ataque,
			ilustrador: c.ilustrador,
			regla: c.regla,
			reglaTexto: c.reglaTexto,
			debilidad: c.debilidad ?? '',
			resistencia: c.resistencia ?? '',
			costeTipo: String(c.coste.filter((e) => e !== 'incoloro').length),
			costeIncoloro: String(c.coste.filter((e) => e === 'incoloro').length),
		};
		for (const [nombre, valor] of Object.entries(valores)) {
			const el = campo(nombre);
			if (el !== document.activeElement) el.value = valor;
		}
		// Botones de tipo, debilidad y resistencia: marcado el que vale
		dialogo.querySelectorAll<HTMLElement>('[data-ec-chips]').forEach((grupo) => {
			const valor = campo(grupo.dataset.ecChips!).value;
			grupo.querySelectorAll<HTMLElement>('[data-valor]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.valor === valor)));
		});
		// Letras que quedan en cada texto
		dialogo.querySelectorAll<HTMLElement>('[data-ec-cuenta]').forEach((cuenta) => {
			const el = campo(cuenta.dataset.ecCuenta!) as HTMLInputElement | HTMLTextAreaElement;
			cuenta.textContent = `${el.value.length}/${el.maxLength}`;
		});
		iconoTipo.dataset.tipo = c.tipo;
		pintarCromo(vista, { ...yo, carta: elegida }, total, { animar: false });
	}

	/** Lo que hay escrito en un campo pasa a la carta (vacío: vuelve al azar) */
	function leer(nombre: string) {
		const valor = campo(nombre).value.trim();
		const e = elegida as Record<string, unknown>;
		if ((TEXTOS as string[]).includes(nombre)) {
			if (valor) e[nombre] = valor;
			else delete e[nombre];
		} else if ((NUMEROS as string[]).includes(nombre)) {
			const [min, max] = LIMITES.numeros[nombre as keyof typeof LIMITES.numeros];
			const n = Number(valor);
			if (valor && Number.isFinite(n)) e[nombre] = Math.min(max, Math.max(min, ['altura', 'peso'].includes(nombre) ? n : Math.round(n)));
			else delete e[nombre];
		} else if (nombre === 'tipo') {
			const antes = datosCarta({ ...yo, carta: elegida }).tipo;
			elegida.tipo = valor as TipoCarta;
			// Las energías del ataque que eran de su tipo pasan al nuevo
			if (elegida.coste) elegida.coste = elegida.coste.map((x) => (x === antes ? elegida.tipo! : x));
		} else if (nombre === 'debilidad' || nombre === 'resistencia') {
			elegida[nombre] = (valor || null) as TipoCarta | null;
		} else if (nombre === 'costeTipo' || nombre === 'costeIncoloro') {
			const cuantas = (n: string) => Math.min(4, Math.max(0, Math.round(Number(campo(n).value) || 0)));
			const tipo = datosCarta({ ...yo, carta: elegida }).tipo;
			const delTipo = cuantas('costeTipo');
			const incoloras = Math.min(4 - delTipo, cuantas('costeIncoloro'));
			elegida.coste = [...Array<TipoCarta>(delTipo).fill(tipo), ...Array<TipoCarta>(incoloras).fill('incoloro')];
		}
	}

	form.addEventListener('input', (ev) => {
		const el = ev.target as Campo;
		if (!el.name) return;
		aviso.textContent = '';
		leer(el.name);
		pintar();
	});
	// Al salir del campo se corrige lo que no valía (un número fuera de rango, un campo vacío…)
	form.addEventListener('focusout', () => requestAnimationFrame(pintar));

	form.addEventListener('click', (ev) => {
		const boton = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
		if (!boton) return;
		// Tipo, debilidad o resistencia
		const grupo = boton.closest<HTMLElement>('[data-ec-chips]');
		if (grupo && boton.dataset.valor !== undefined) return poner(grupo.dataset.ecChips!, boton.dataset.valor);
		// − y +
		const nombre = boton.dataset.ecPaso;
		if (nombre) {
			const [min, max] = nombre.startsWith('coste') ? [0, 4] : LIMITES.numeros[nombre as keyof typeof LIMITES.numeros];
			const n = (Number(campo(nombre).value) || 0) + Number(boton.dataset.delta);
			poner(nombre, String(Math.min(max, Math.max(min, n))));
		}
	});

	abrir.addEventListener('click', () => {
		elegida = { ...yo.carta };
		aviso.textContent = '';
		// Después de abrir: la carta tiene que estar a la vista para ajustar los textos que no caben
		dialogo.showModal();
		pintar();
		dialogo.scrollTop = 0;
	});

	dialogo.querySelector('[data-ec-azar]')!.addEventListener('click', () => {
		elegida = {};
		aviso.textContent = '';
		pintar();
	});

	botonGuardar.addEventListener('click', async () => {
		botonGuardar.disabled = true;
		aviso.textContent = '';
		try {
			const carta = await guardarCarta(Object.keys(elegida).length ? elegida : null);
			yo.carta = carta;
			guardada(carta);
			dialogo.close();
		} catch (e) {
			aviso.textContent =
				e instanceof Error && e.message === 'carta'
					? 'Algo no cabe en la carta. Revisa los textos y los números.'
					: 'No se ha podido guardar. Comprueba la conexión y vuelve a probar.';
		} finally {
			botonGuardar.disabled = false;
		}
	});
}
