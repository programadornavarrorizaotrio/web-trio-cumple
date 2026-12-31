// Destapa «Reverso» y «Enrique» en Personalizar para quien los puede ver (secreto.ts). Se carga con `import()`: a los demás
// no les llega ni este archivo.
import type { TrajeWeb } from '../../pages/personalizar/ropa.json';
import { montarArmario } from './armario';
import { montarReversos } from './reversosPanel';
import type { Personalizar } from './secreto';

const PESTANAS = {
	// Los iconos: la vuelta de una carta y una percha
	'secreto-1': { id: 'reverso', texto: 'Reverso', icono: 'M7 6h10v12H7zM3.500 9v6M20.500 9v6M12 9.500l2 2.500-2 2.500-2-2.500z' },
	'secreto-3': { id: 'enrique', texto: 'Enrique', icono: 'M9.500 6.500a2.500 2.500 0 1 1 3.500 2.300c-.7.300-1 .8-1 1.700L3 17.500h18l-9-7' },
};

export interface AlCambiar {
	traje: (t: TrajeWeb | null) => void;
	reverso: () => void;
}

export async function abrirSecretos(raiz: HTMLElement, p: Personalizar) {
	let avisar: AlCambiar | undefined;
	const reverso = document.createElement('div');
	const enrique = document.createElement('div');
	// Primero se montan y después se destapan: si algo falla, se queda como estaba
	montarReversos(reverso, raiz.querySelector<HTMLElement>('[data-pz-dorso]')!, p, () => avisar?.reverso());
	await montarArmario(enrique, raiz.querySelector('.gema')!, p, (t) => avisar?.traje(t));
	for (const [caja, id] of [[reverso, 'reverso'], [enrique, 'enrique']] as const) {
		caja.dataset.pz = id;
		caja.hidden = true;
		if (!p.abierto) {
			const aviso = document.createElement('p');
			aviso.className = 'pz-solo-admins';
			aviso.textContent = 'Esto solo lo veis los admins. A los demás les sigue saliendo «???».';
			caja.prepend(aviso);
		}
	}
	raiz.querySelector('[data-pz="pegatinas"]')!.before(reverso);
	raiz.querySelector('[data-pz="secreto"]')!.before(enrique);
	for (const [secreto, t] of Object.entries(PESTANAS)) {
		const b = raiz.querySelector<HTMLButtonElement>(`[data-pz-ir="${secreto}"]`)!;
		b.dataset.pzIr = t.id;
		b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${t.icono}"/></svg>${t.texto}`;
	}
	return { alCambiar: (a: AlCambiar) => (avisar = a) };
}
