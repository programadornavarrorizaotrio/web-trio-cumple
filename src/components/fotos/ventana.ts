// Estado del carrete según las fechas de fiesta.json (portado de photosWindow.ts del prototipo).
// Las fechas son solo días (AAAA-MM-DD): se abre al empezar `abiertasDesde` y se cierra al acabar `abiertasHasta`,
// en hora de Madrid. Febrero y principios de marzo van en horario de invierno (+01:00).
export type EstadoFotos = 'desactivado' | 'proximamente' | 'abierto' | 'cerrado';

const HUSO = '+01:00';
const inicioDia = (dia: string) => new Date(`${dia}T00:00:00${HUSO}`);
const finDia = (dia: string) => new Date(`${dia}T23:59:59.999${HUSO}`);

export function estadoFotos(
	fechas: { abiertasDesde?: string | null; abiertasHasta?: string | null },
	ahora = new Date(),
): EstadoFotos {
	if (!fechas.abiertasDesde && !fechas.abiertasHasta) return 'desactivado';
	if (fechas.abiertasDesde && ahora < inicioDia(fechas.abiertasDesde)) return 'proximamente';
	if (fechas.abiertasHasta && ahora > finDia(fechas.abiertasHasta)) return 'cerrado';
	return 'abierto';
}
