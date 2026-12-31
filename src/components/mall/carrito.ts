// El carrito de todo el mall (Carrito.astro). Es uno para las tres tiendas: confirmar sustituye TODA la reserva del invitado,
// así que si cada tienda tuviera el suyo, confirmar en una borraría lo de las otras. Cada página lo monta con la voz de quien
// atiende y sus animaciones; aquí van el borrador, la confirmación, el ticket, la cuenta atrás y el sonido.
import { estadoEstanco, confirmarReserva, euros, MAX_POR_PRODUCTO, type Cantidades, type EstadoEstanco } from '../estanco/datos';
import { sonidos, vibrar, sinMovimiento, sonidoActivo, ponerSonido } from '../estanco/efectos';
import { EXIGIR_REGISTRO, invitadoActual } from '../registro/sesion';
import fiesta from '../../data/fiesta.json';
import { nombreDe, PORSLUG, PRODUCTOS, TIENDAS, type Producto, type Tienda } from './catalogo';

/** Lo que dice quien atiende en cada momento */
export interface Voz {
	bienvenida(): string;
	anadir(p: Producto, cantidad: number, desde: 'tienda' | 'carrito'): string;
	maximo(): string;
	quitar(): string;
	vacio(): string;
	confirmar(): string;
	anular(): string;
	cerrado(): string;
}
export interface Carrito {
	cerrado: boolean;
	/** Cuántos lleva de ese producto */
	cantidad(slug: string): number;
	/** Cuántos hay reservados entre todos, con lo que lleva él */
	entreTodos(slug: string): number;
	/** Cuántas cosas lleva de una tienda */
	deTienda(tienda: Tienda): number;
	cambiar(slug: string, d: number): void;
	abrir(): void;
	decir(texto: string): void;
}
interface Opciones {
	voz: Voz;
	/** Cada vez que cambia algo (y al empezar) */
	alPintar?: (c: Carrito) => void;
	/** Al meter algo desde la tienda: su animación y su sonido, y llamar a `menearBarra` cuando caiga. Sin esto, un «plin» */
	alAnadir?: (slug: string, menearBarra: () => void) => void;
	/** Al pedir más del máximo */
	alMaximo?: (slug: string) => void;
}

const CLAVE_CARRITO = 'trio-estanco-carrito';
const CLAVE_TICKET = 'trio-estanco-ticket';
export const POP = [{ transform: 'scale(0.4)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }];
const precio = (n: number) => (n === 0 ? 'Gratis' : euros(n));

function leer<T>(clave: string): T | null {
	try {
		return JSON.parse(localStorage.getItem(clave) ?? 'null');
	} catch {
		return null;
	}
}
function guardar(clave: string, valor: unknown) {
	try {
		localStorage.setItem(clave, JSON.stringify(valor));
	} catch {
		// Sin almacenamiento: el borrador dura lo que la página
	}
}
const limpio = (c: Cantidades) => Object.fromEntries(Object.entries(c).filter(([s, n]) => n > 0 && PORSLUG.has(s)));
const firma = (c: Cantidades) => JSON.stringify(Object.entries(limpio(c)).sort());
const hash = (texto: string) => {
	let h = 2166136261;
	for (const c of texto) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
	return h >>> 0;
};
/** Lo de una reserva, agrupado por tienda y en el orden del catálogo */
const porTiendas = (c: Cantidades) =>
	(Object.keys(TIENDAS) as Tienda[])
		.map((tienda) => ({ tienda, lineas: PRODUCTOS.filter((p) => p.tienda === tienda && c[p.slug]).map((p) => ({ p, n: c[p.slug] })) }))
		.filter((t) => t.lineas.length);

export async function montarCarrito({ voz, alPintar, alAnadir, alMaximo }: Opciones): Promise<Carrito> {
	const $ = <T extends HTMLElement = HTMLElement>(sel: string, en: ParentNode = document) => en.querySelector<T>(sel)!;
	const barra = $<HTMLButtonElement>('[data-abrir-carrito]');
	const dialogo = $<HTMLDialogElement>('[data-carrito]');
	const confirmar = $<HTMLButtonElement>('[data-confirmar]', dialogo);
	const verTicket = $<HTMLButtonElement>('[data-ver-ticket]', dialogo);
	const mensaje = $('[data-c-mensaje]', dialogo);
	const plantilla = $<HTMLTemplateElement>('[data-plantilla-linea]').content.firstElementChild!;
	const plantillaTienda = $<HTMLTemplateElement>('[data-plantilla-tienda]').content.firstElementChild!;
	const invitado = invitadoActual();

	// Cierre de reservas (en pruebas se puede forzar con ?estanco=cerrado)
	const forzado = new URLSearchParams(location.search).get('estanco') === 'cerrado' && (import.meta.env.DEV || !EXIGIR_REGISTRO);
	const cierre = new Date(fiesta.estanco.cierreReservas).getTime();
	const cerrado = forzado || Date.now() > cierre;

	// Si la base de datos falla, la página sigue (sin contadores); con la sesión caducada, rpcConClave lleva a /registro
	let estado: EstadoEstanco = await estadoEstanco().catch((): EstadoEstanco => ({ mias: {}, totales: {} }));
	/** El carrito es un borrador en el móvil; la reserva solo cuenta al confirmar */
	let carrito: Cantidades = (!cerrado && leer<Cantidades>(CLAVE_CARRITO)) || { ...estado.mias };

	// ── Quien atiende habla ──
	const mostrador = document.querySelector<HTMLElement>('[data-mostrador]');
	const globo = $('[data-globo]');
	const globoTexto = $('[data-globo-texto]', globo);
	let callarse: number | undefined;
	function decir(texto: string) {
		if (mostrador) mostrador.textContent = texto;
		globoTexto.textContent = texto;
		globo.hidden = false;
		if (!sinMovimiento())
			globo.animate([{ opacity: 0, transform: 'translateY(8px) scale(0.95)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'ease-out' });
		clearTimeout(callarse);
		callarse = window.setTimeout(() => (globo.hidden = true), 3500);
	}
	const nombrePila = invitado?.nombre.split(' ')[0];
	if (mostrador) mostrador.textContent = cerrado ? voz.cerrado() : `¡Buenas${nombrePila ? `, ${nombrePila}` : ''}! ${voz.bienvenida()}`;

	// ── Sonido ──
	const botonSonido = document.querySelector<HTMLButtonElement>('[data-sonido]');
	const pintarSonido = () => {
		if (!botonSonido) return;
		botonSonido.textContent = sonidoActivo() ? '🔊' : '🔇';
		botonSonido.setAttribute('aria-pressed', String(sonidoActivo()));
	};
	botonSonido?.addEventListener('click', () => {
		ponerSonido(!sonidoActivo());
		pintarSonido();
		sonidos.anadir();
	});
	pintarSonido();

	// ── Cuenta atrás del pedido ──
	const cuenta = document.querySelector<HTMLElement>('[data-cuenta-atras]');
	function pintarCuenta() {
		if (!cuenta) return;
		const falta = cierre - Date.now();
		cuenta.hidden = cerrado || falta <= 0;
		if (cuenta.hidden) return;
		const dias = Math.floor(falta / 864e5);
		const horas = Math.floor((falta % 864e5) / 36e5);
		const minutos = Math.floor((falta % 36e5) / 6e4);
		cuenta.toggleAttribute('data-urgente', dias < 7);
		cuenta.textContent =
			dias >= 2
				? `⏳ Las reservas cierran en ${dias} días`
				: dias === 1
					? `⏳ ¡Las reservas cierran mañana! Quedan ${24 + horas} h`
					: `⏳ ¡Último día! Quedan ${horas} h ${minutos} min`;
	}
	pintarCuenta();
	setInterval(pintarCuenta, 30_000);

	function menearBarra() {
		if (barra.hidden || sinMovimiento()) return;
		barra.animate([{ transform: 'none' }, { transform: 'translateY(-5px) rotate(-1deg)' }, { transform: 'translateY(0) rotate(1deg)' }, { transform: 'none' }], { duration: 380 });
		barra.querySelector('[data-b-unidades]')?.animate(POP, { duration: 320, easing: 'ease-out' });
	}

	// ── El carrito ──
	function cambiar(slug: string, d: number, desde: 'tienda' | 'carrito' = 'tienda') {
		if (cerrado) {
			sonidos.no();
			decir(voz.cerrado());
			return;
		}
		const antes = carrito[slug] ?? 0;
		const n = Math.min(MAX_POR_PRODUCTO, Math.max(0, antes + d));
		if (n === antes) {
			if (d > 0) {
				sonidos.no();
				vibrar([20, 40, 20]);
				alMaximo?.(slug);
				decir(voz.maximo());
			}
			return;
		}
		carrito = { ...carrito, [slug]: n };
		if (!n) delete carrito[slug];
		mensaje.textContent = '';
		guardar(CLAVE_CARRITO, carrito);
		pintar();

		if (d > 0) {
			if (desde === 'tienda' && alAnadir) alAnadir(slug, menearBarra);
			else {
				sonidos.anadir();
				vibrar(12);
				menearBarra();
			}
			decir(voz.anadir(PORSLUG.get(slug)!, n, desde));
		} else {
			sonidos.quitar();
			vibrar(8);
			decir(Object.keys(limpio(carrito)).length ? voz.quitar() : voz.vacio());
		}
	}

	const yo: Carrito = {
		cerrado,
		cantidad: (slug) => carrito[slug] ?? 0,
		// Lo de los demás más lo que tengo en el carrito
		entreTodos: (slug) => (estado.totales[slug] ?? 0) - (estado.mias[slug] ?? 0) + (carrito[slug] ?? 0),
		deTienda: (tienda) => Object.entries(limpio(carrito)).reduce((s, [slug, n]) => s + (PORSLUG.get(slug)!.tienda === tienda ? n : 0), 0),
		cambiar: (slug, d) => cambiar(slug, d),
		abrir: () => dialogo.showModal(),
		decir,
	};

	function linea(p: Producto, n: number) {
		const li = plantilla.cloneNode(true) as HTMLLIElement;
		const nombre = nombreDe(p);
		$('[data-l-nombre]', li).textContent = nombre;
		$('[data-l-precio]', li).textContent = `${precio(p.precio)} / ud`;
		$('[data-l-cantidad]', li).textContent = String(n);
		$('[data-l-importe]', li).textContent = precio(n * p.precio);
		const menos = $<HTMLButtonElement>('[data-l-menos]', li);
		const mas = $<HTMLButtonElement>('[data-l-mas]', li);
		menos.setAttribute('aria-label', `Quitar ${nombre}`);
		mas.setAttribute('aria-label', `Añadir otro ${nombre}`);
		menos.disabled = cerrado;
		mas.disabled = cerrado || n >= MAX_POR_PRODUCTO;
		menos.addEventListener('click', () => cambiar(p.slug, -1, 'carrito'));
		mas.addEventListener('click', () => cambiar(p.slug, 1, 'carrito'));
		return li;
	}

	function pintar() {
		const tiendas = porTiendas(carrito);
		const todas = tiendas.flatMap((t) => t.lineas);
		const unidades = todas.reduce((s, l) => s + l.n, 0);
		const total = todas.reduce((s, l) => s + l.n * l.p.precio, 0);
		const confirmado = firma(carrito) === firma(estado.mias);
		const hayReserva = Object.keys(limpio(estado.mias)).length > 0;

		barra.hidden = unidades === 0 && !hayReserva;
		$('[data-b-unidades]', barra).textContent = String(unidades);
		$('[data-b-total]', barra).textContent = euros(total);
		$('[data-b-estado]', barra).textContent = cerrado ? 'Tu reserva' : confirmado ? 'Confirmada ✓' : 'Sin confirmar';

		$('[data-c-lista]', dialogo).replaceChildren(
			...tiendas.flatMap(({ tienda, lineas }) => {
				const rotulo = plantillaTienda.cloneNode(true) as HTMLElement;
				rotulo.textContent = `${TIENDAS[tienda].emoji} ${TIENDAS[tienda].nombre}`;
				return [rotulo, ...lineas.map((l) => linea(l.p, l.n))];
			}),
		);
		$('[data-c-vacio]', dialogo).hidden = unidades > 0;
		$('[data-c-subtotal]', dialogo).textContent = euros(total);
		$('[data-c-total]', dialogo).textContent = euros(total);
		confirmar.hidden = cerrado;
		confirmar.disabled = confirmado;
		confirmar.textContent = confirmado ? (hayReserva ? 'Reserva confirmada ✓' : 'Confirmar reserva') : unidades === 0 ? 'Anular mi reserva' : 'Confirmar reserva';
		verTicket.hidden = !(hayReserva && (confirmado || cerrado));
		alPintar?.(yo);
	}

	// ── Ticket ──
	const ticket = $<HTMLDialogElement>('[data-ticket]');
	const papel = $('[data-ticket-papel]', ticket);
	const botonCompartir = $<HTMLButtonElement>('[data-t-compartir]', ticket);

	/** Número y fecha del ticket: se guardan en el móvil y cambian solo si cambia la reserva */
	function datosTicket() {
		const f = firma(estado.mias);
		const guardado = leer<{ numero: string; fecha: string; firma: string }>(CLAVE_TICKET);
		if (guardado?.firma === f) return guardado;
		const nuevo = { numero: `67-${String(hash(f + (invitado?.id ?? '')) % 10000).padStart(4, '0')}`, fecha: new Date().toISOString(), firma: f };
		guardar(CLAVE_TICKET, nuevo);
		return nuevo;
	}
	const sumar = () => {
		const lineas = porTiendas(estado.mias).flatMap((t) => t.lineas);
		return { unidades: lineas.reduce((s, l) => s + l.n, 0), total: lineas.reduce((s, l) => s + l.n * l.p.precio, 0) };
	};
	const elemento = (etiqueta: string, clase: string, ...dentro: (string | Node)[]) => {
		const el = document.createElement(etiqueta);
		el.className = clase;
		el.append(...dentro);
		return el;
	};

	function pintarBarras(semilla: number) {
		let x = semilla || 67;
		const azar = () => (x = (Math.imul(x, 1103515245) + 12345) >>> 0) / 2 ** 32;
		$('[data-t-barras]', ticket).replaceChildren(
			...Array.from({ length: 52 }, (_, i) => {
				const b = document.createElement('span');
				b.style.width = `${1 + Math.floor(azar() * 3)}px`;
				b.style.background = i % 2 ? 'transparent' : '#1f1f1f';
				return b;
			}),
		);
	}

	function abrirTicket(imprimiendo: boolean) {
		const datos = datosTicket();
		const { unidades, total } = sumar();
		$('[data-t-numero]', ticket).textContent = datos.numero;
		$('[data-t-fecha]', ticket).textContent = new Date(datos.fecha).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });
		$('[data-t-cliente]', ticket).textContent = invitado?.nombre ?? 'Invitado';
		$('[data-t-lineas]', ticket).replaceChildren(
			...porTiendas(estado.mias).flatMap(({ tienda, lineas }) => [
				elemento('li', 'pt-1 text-center font-bold uppercase', `- ${TIENDAS[tienda].nombre} -`),
				...lineas.map(({ p, n }) =>
					elemento(
						'li',
						'',
						elemento('span', 'block font-bold', nombreDe(p)),
						elemento('span', 'flex justify-between gap-2', elemento('span', '', `${n} x ${precio(p.precio)}`), elemento('span', '', precio(n * p.precio))),
					),
				),
			]),
		);
		$('[data-t-unidades]', ticket).textContent = String(unidades);
		$('[data-t-total]', ticket).textContent = euros(total);
		$('[data-t-codigo]', ticket).textContent = `8 410067 ${datos.numero.replace('-', '')} ${String(hash(datos.firma) % 10)}`;
		pintarBarras(hash(datos.numero));

		if (dialogo.open) dialogo.close();
		ticket.showModal();
		papel.scrollIntoView({ block: 'start' });
		if (!imprimiendo) return;
		sonidos.imprimir(1.1);
		vibrar([15, 60, 15, 60, 15, 60, 15]);
		setTimeout(() => sonidos.caja(), 1150);
		if (!sinMovimiento())
			papel.animate([{ clipPath: 'inset(0 0 100% 0)', transform: 'translateY(-16px)' }, { clipPath: 'inset(0 0 0 0)', transform: 'none' }], {
				duration: 1100,
				easing: 'steps(16, end)',
			});
	}

	async function compartirTicket() {
		const lineas = porTiendas(estado.mias).flatMap((t) => t.lineas);
		const texto = [
			`🧾 Trioland Mall · ticket ${datosTicket().numero}`,
			...lineas.map(({ p, n }) => `${n} × ${nombreDe(p)} · ${precio(n * p.precio)}`),
			`Total: ${euros(sumar().total)}, se paga en la fiesta 🎉`,
		].join('\n');
		const url = `${location.origin}/mall`;
		if (navigator.share) {
			try {
				await navigator.share({ title: 'Mi ticket del mall', text: texto, url });
				return;
			} catch (e) {
				if ((e as Error).name === 'AbortError') return;
			}
		}
		try {
			await navigator.clipboard.writeText(`${texto}\n${url}`);
			botonCompartir.textContent = '¡Copiado!';
			setTimeout(() => (botonCompartir.textContent = 'Compartir'), 1800);
		} catch {
			// Sin permiso para copiar: no pasa nada
		}
	}

	botonCompartir.addEventListener('click', () => void compartirTicket());
	$('[data-t-cerrar]', ticket).addEventListener('click', () => ticket.close());
	verTicket.addEventListener('click', () => abrirTicket(false));

	// ── La carta Ahumada ──
	const humo = $<HTMLDialogElement>('[data-humo]');
	$('[data-humo-ticket]', humo).addEventListener('click', () => {
		humo.close();
		abrirTicket(true);
	});

	// ── Confirmar ──
	barra.addEventListener('click', yo.abrir);
	$('[data-cerrar]', dialogo).addEventListener('click', () => dialogo.close());
	// Tocar fuera de cualquiera de las ventanas la cierra
	for (const d of [dialogo, ticket, humo]) d.addEventListener('click', (ev) => ev.target === d && d.close());

	confirmar.addEventListener('click', async () => {
		confirmar.disabled = true;
		try {
			const vacio = Object.keys(limpio(carrito)).length === 0;
			estado = await confirmarReserva(limpio(carrito));
			carrito = { ...estado.mias };
			guardar(CLAVE_CARRITO, carrito);
			mensaje.className = 'mb-2 min-h-5 text-center text-sm font-bold text-green-700';
			mensaje.textContent = vacio ? 'Reserva anulada.' : '¡Hecho! Está todo apuntado.';
			pintar();
			decir(vacio ? voz.anular() : voz.confirmar());
			if (estado.ahumado) {
				dialogo.close();
				humo.showModal();
				sonidos.caja();
				vibrar([40, 60, 120]);
			} else if (!vacio) abrirTicket(true);
			// 67,00 € justos: la pegatina, por encima de lo que haya salido
			if (estado.cuenta_exacta) void import('../cromos/cartaNueva').then(({ mostrarPegatinaNueva }) => mostrarPegatinaNueva('cuenta-exacta'));
		} catch (e) {
			const motivo = e instanceof Error ? e.message : '';
			pintar();
			mensaje.className = 'mb-2 min-h-5 text-center text-sm font-bold text-granate';
			mensaje.textContent =
				motivo === 'cerrado'
					? 'Las reservas ya están cerradas.'
					: motivo === 'producto'
						? 'Algo del carrito ya no se vende. Quítalo y vuelve a confirmar.'
						: 'No se ha podido confirmar. Inténtalo otra vez.';
		}
	});

	pintar();
	return yo;
}
