// En Inicio, para quien puede cambiarle la ropa a Enrique: el botón «Cambiar ropa» y, si en la base de datos lleva otra que en
// este móvil (la cambió en otro, o la web tiene imágenes nuevas), se guarda y se pone.
import { vaDisfrazado } from '../cromos/disfraz';
import { invitadoActual } from '../registro/sesion';
import { guardarTraje, SIEMPRE } from './ponerTraje';
import { ropa, type Personalizar } from './secreto';

export async function enInicio(rec: HTMLElement, p: Personalizar) {
	const rana = rec.querySelector<HTMLElement>('.rana[data-navidad-src]')!;
	const sitio = rana.closest<HTMLElement>('.sitio')!;
	const a = document.createElement('a');
	a.href = '/personalizar#enrique';
	a.className = 'cambiar-ropa';
	a.innerHTML = '<span aria-hidden="true">👔</span> Cambiar ropa';
	sitio.append(a);

	// Lo que acaba de ganar, antes de vestirlo: puede que se lo ponga ahí mismo
	if (p.cosas.some((c) => c.nuevo)) await (await import('./desbloqueo')).ensenarNuevas(p);

	const suyo = p.trajes[invitadoActual()?.id ?? ''] ?? SIEMPRE;
	const t = (await ropa()).trajes.find((x) => x.id === suyo);
	guardarTraje(t);
	// Hoy manda el disfraz del evento; el suyo vuelve cuando acabe
	if (vaDisfrazado()) return;
	if (!t || t.id === (rana.dataset.traje ?? SIEMPRE)) return;
	const img = rana.querySelector<HTMLImageElement>('img:not(.ninja)')!;
	img.onerror = null;
	Object.assign(img, { srcset: t.srcset, src: t.src, alt: t.alt });
	if (t.id === SIEMPRE) return void delete rana.dataset.traje;
	rana.dataset.traje = t.id;
	sitio.querySelector('[data-cta="antes"]')!.textContent = t.frase;
}
