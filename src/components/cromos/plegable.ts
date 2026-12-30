// Paneles de Participantes que se pliegan («Tu carta» y «Pegatinas»): la cabecera entera pliega y despliega el
// cuerpo, y el móvil recuerda cómo lo dejó cada uno. El marcado: [data-plegar] (el botón, en la cabecera) y
// [data-plegable-cuerpo]; los estilos, en plegable.css.
export function plegable(seccion: HTMLElement, nombre: string) {
	const boton = seccion.querySelector<HTMLButtonElement>('[data-plegar]');
	const cuerpo = seccion.querySelector<HTMLElement>('[data-plegable-cuerpo]');
	if (!boton || !cuerpo) return;
	const clave = `trio-plegado:${nombre}`;
	const poner = (plegado: boolean) => {
		cuerpo.hidden = plegado;
		boton.setAttribute('aria-expanded', String(!plegado));
		seccion.classList.toggle('plegado', plegado);
	};
	try {
		poner(localStorage.getItem(clave) === '1');
	} catch {
		poner(false);
	}
	// Toda la cabecera vale (el botón es para el lector de pantalla y el teclado)
	boton.closest<HTMLElement>('[data-plegar-zona]')?.addEventListener('click', () => {
		const plegado = !cuerpo.hidden;
		poner(plegado);
		try {
			localStorage.setItem(clave, plegado ? '1' : '0');
		} catch {
			// Sin almacenamiento: no se recuerda
		}
	});
}
