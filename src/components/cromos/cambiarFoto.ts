// Lógica de «Cambiar mi foto» (CambiarFoto.astro): se encuadra sobre la carta de verdad y se sube. Sin base de datos (pruebas), se queda solo en esa pantalla.
import { usaBD } from '../../lib/rpc';
import { puedeCambiarFoto, subirFoto } from '../registro/datos';
import { conFoto } from './datos';
import { encuadrar } from './encuadre';
import { darDemo } from './pegatinas';
import type { Cromo } from './tipos';

const ERRORES: Record<string, string> = {
	demasiados: 'Has cambiado la foto muchas veces. Espera un rato y vuelve a probar.',
	'sin-permiso': 'Ahora mismo no puedes cambiar la foto. Pídeselo a los organizadores.',
};

/** `cambiada`: ya está guardada y puesta en `yo.foto`. Devuelve si puede cambiarla; enseñar `caja` es cosa de quien llama. */
export async function montarCambiarFoto(caja: HTMLElement, yo: Cromo, cambiada: () => void): Promise<boolean> {
	const boton = caja.querySelector<HTMLElement>('label')!;
	const archivo = caja.querySelector<HTMLInputElement>('[data-cambiar-foto-archivo]')!;
	const texto = caja.querySelector<HTMLElement>('[data-cambiar-foto-texto]')!;
	const aviso = caja.querySelector<HTMLElement>('[data-cambiar-foto-aviso]')!;
	const avisar = (que: string) => {
		aviso.textContent = que;
		aviso.hidden = false;
	};
	archivo.addEventListener('change', async () => {
		const elegido = archivo.files?.[0];
		archivo.value = '';
		if (!elegido) return;
		aviso.hidden = true;
		let blob: Blob | null;
		try {
			blob = await encuadrar(elegido, yo);
		} catch {
			return avisar('Esa imagen no se puede leer. Prueba con otra foto.');
		}
		if (!blob) return;
		const antes = texto.textContent;
		texto.textContent = 'Subiendo…';
		boton.setAttribute('aria-disabled', 'true');
		try {
			yo.foto = usaBD() ? conFoto(await subirFoto(blob)).foto : URL.createObjectURL(blob);
			avisar('¡Foto cambiada!');
			// Pegatina «Nuevo look»: la da la base al cambiarla con permiso
			if (!usaBD()) darDemo('nuevo-look');
			cambiada();
		} catch (e) {
			avisar((e instanceof Error && ERRORES[e.message]) || 'No se ha podido subir la foto. Comprueba la conexión y vuelve a probar.');
		} finally {
			texto.textContent = antes;
			boton.removeAttribute('aria-disabled');
		}
	});
	// Las cartas ex, siempre. El resto, con permiso; sin respuesta, se queda sin botón
	return yo.especial || (usaBD() && (await puedeCambiarFoto().catch(() => false)));
}
