// Lógica de "Recuerdos" del admin (el marcado está en AdminRecuerdos.astro).
import * as admin from './datos';
import { obtenerRecuerdos, recuerdoWeb, type Recuerdo } from '../fotos/recuerdos';

interface Ayudas {
	/** Ejecuta algo con el botón bloqueado y avisa del resultado */
	accion: (boton: HTMLButtonElement | null, hacer: () => Promise<string | void>) => Promise<void>;
}

export function montarRecuerdos(raiz: HTMLElement, { accion }: Ayudas) {
	const form = raiz.querySelector<HTMLFormElement>('[data-form-recuerdos]')!;
	const cuantas: Record<string, number> = JSON.parse(form.dataset.cuantas ?? '{}');
	const campo = (nombre: string) => form.elements.namedItem(nombre) as HTMLInputElement;
	const datos = [...form.querySelectorAll<HTMLInputElement>('[name="dato"]')];
	const edicion = () => Number(form.querySelector<HTMLInputElement>('[name="edicion"]:checked')!.value);

	/** Las que hay en la base de datos; las demás son las de la web */
	let guardados: Recuerdo[] = [];
	const recuerdo = (n: number) => guardados.find((r) => r.edicion === n) ?? recuerdoWeb(n);

	function rellenar() {
		const n = edicion();
		const r = recuerdo(n);
		campo('fecha').value = r.fecha;
		campo('lugar').value = r.lugar;
		campo('lema').value = r.lema;
		datos.forEach((d, i) => (d.value = r.datos[i] ?? ''));
		const f = cuantas[n] ?? 0;
		form.querySelector('[data-cuantas-fotos]')!.textContent =
			f > 0 ? `📷 ${f} ${f === 1 ? 'foto' : 'fotos'} en src/assets/recuerdos/${n}/` : `📷 Aún sin fotos: van en src/assets/recuerdos/${n}/ del repo`;
	}
	form.querySelectorAll('[name="edicion"]').forEach((r) => r.addEventListener('change', rellenar));

	form.addEventListener('submit', (ev) => {
		ev.preventDefault();
		void accion((ev as SubmitEvent).submitter as HTMLButtonElement, async () => {
			const guardado = await admin.guardarRecuerdo({
				edicion: edicion(),
				fecha: campo('fecha').value.trim(),
				lugar: campo('lugar').value.trim(),
				lema: campo('lema').value.trim(),
				datos: datos.map((d) => d.value.trim()).filter(Boolean),
			});
			guardados = [...guardados.filter((r) => r.edicion !== guardado.edicion), guardado];
			rellenar();
			return `Guardado: ya sale así en Fotos`;
		});
	});

	return {
		async pintar() {
			guardados = await obtenerRecuerdos();
			rellenar();
		},
	};
}
