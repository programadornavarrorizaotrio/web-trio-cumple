#!/usr/bin/env node
// Convierte la lista de invitados (CSV de private/, que nunca va al repo) en el SQL que los carga en Supabase.
//
//   node scripts/invitados-sql.mjs private/invitados.csv > private/invitados.sql
//
// Después se pega private/invitados.sql en el SQL Editor del proyecto (ver «Lanzamiento» en el README).
//
// El CSV: un nombre por fila, tal y como se buscará en /registro. Puede tener cabecera con una columna
// `nombre` (el resto de columnas se ignoran) o ser una sola columna sin cabecera. Vale con `,`, `;` o
// tabulador, y con comillas. Las filas vacías y las repetidas se saltan (avisa por la consola).
//
// - Los tres cumpleañeros salen de src/data/trio.json y son siempre los cromos 1, 2 y 3 (especiales y admins):
//   «Mi ficha» del admin depende de ese orden. Si están en el CSV, se saltan.
// - El resto se numera en el orden del CSV, después del último cromo que ya haya.
// - Se puede volver a ejecutar: quien ya está (mismo nombre, sin mirar mayúsculas) no se duplica ni se toca.
//   Para los que lleguen tarde es más cómodo «Añadir» en /admin → Invitados.
import { readFileSync } from 'node:fs';

const ruta = process.argv[2];
if (!ruta) {
	console.error('Uso: node scripts/invitados-sql.mjs <invitados.csv> > <invitados.sql>');
	process.exit(1);
}

const trio = JSON.parse(readFileSync(new URL('../src/data/trio.json', import.meta.url), 'utf8'));

/** Separa una línea de CSV respetando las comillas ("a; b" o "dice ""hola"""). */
function campos(linea, sep) {
	const salida = [];
	let actual = '';
	let comillas = false;
	for (let i = 0; i < linea.length; i++) {
		const c = linea[i];
		if (comillas) {
			if (c === '"' && linea[i + 1] === '"') {
				actual += '"';
				i++;
			} else if (c === '"') comillas = false;
			else actual += c;
		} else if (c === '"') comillas = true;
		else if (c === sep) {
			salida.push(actual);
			actual = '';
		} else actual += c;
	}
	salida.push(actual);
	return salida;
}

const limpiar = (s) => s.replace(/\s+/g, ' ').trim();
const clave = (s) => limpiar(s).toLocaleLowerCase('es');
const sql = (s) => `'${s.replaceAll("'", "''")}'`;

const lineas = readFileSync(ruta, 'utf8')
	.replace(/^﻿/, '') // BOM de Excel
	.split(/\r?\n/)
	.filter((l) => l.trim());
if (!lineas.length) {
	console.error('El CSV está vacío.');
	process.exit(1);
}

// El separador más frecuente de la primera línea; si no hay ninguno, es una sola columna
const sep = [';', ',', '\t'].map((s) => [s, lineas[0].split(s).length]).sort((a, b) => b[1] - a[1])[0];
const separador = sep[1] > 1 ? sep[0] : null;
const filas = lineas.map((l) => (separador ? campos(l, separador) : [l.replace(/^"(.*)"$/, '$1')]));

const cabecera = filas[0].map(clave);
const columna = cabecera.indexOf('nombre');
const cuerpo = columna >= 0 ? filas.slice(1) : filas;
const col = Math.max(columna, 0);

const vistos = new Map(trio.map((p) => [clave(p.nombre), 'cumpleañero']));
const invitados = [];
cuerpo.forEach((fila, i) => {
	const nombre = limpiar(fila[col] ?? '');
	const linea = i + (columna >= 0 ? 2 : 1);
	if (!nombre) return console.error(`Línea ${linea}: vacía, se salta.`);
	if (nombre.length > 80) return console.error(`Línea ${linea}: «${nombre}» pasa de 80 letras, se salta.`);
	const ya = vistos.get(clave(nombre));
	if (ya) return console.error(`Línea ${linea}: «${nombre}» repetido (${ya}), se salta.`);
	vistos.set(clave(nombre), `línea ${linea}`);
	invitados.push(nombre);
});

const valores = (lista, desde = 1) => lista.map((v, i) => `\t(${desde + i}, ${v})`).join(',\n');

// El resto, en el orden de la lista, después del último cromo
const resto = invitados.length
	? `-- El resto, en el orden de la lista, después del último cromo
with lista (orden, nombre) as (values
${valores(invitados.map(sql))}
)
insert into public.invitados (numero, nombre)
select (select coalesce(max(i.numero), 0) from public.invitados i) + row_number() over (order by l.orden), l.nombre
from lista l
where not exists (select 1 from public.invitados i where lower(trim(i.nombre)) = lower(l.nombre))
order by l.orden;
`
	: '-- (La lista no tiene más invitados que los tres cumpleañeros)\n';

console.log(`-- Invitados de la fiesta: generado con scripts/invitados-sql.mjs el ${new Date().toISOString().slice(0, 10)}.
-- NO va al repo (tiene los nombres reales). Pegar en el SQL Editor de Supabase y ejecutar.
-- Se puede ejecutar más de una vez: quien ya está no se duplica.
begin;

-- Los tres cumpleañeros: cromos 1–3, especiales y admins
insert into public.invitados (numero, nombre, especial, rol) values
${valores(trio.map((p) => `${sql(limpiar(p.nombre))}, true, 'admin'`))}
on conflict (numero) do nothing;

${resto}
-- Comprobación: cuántos hay y los tres primeros
select count(*) as invitados, count(*) filter (where rol = 'admin') as admins from public.invitados;
select numero, nombre, especial, rol from public.invitados where numero <= 3 order by numero;

commit;`);

console.error(`✓ ${invitados.length} invitados + los 3 cumpleañeros.`);
