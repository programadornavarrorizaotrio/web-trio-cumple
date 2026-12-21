# Fotos de las ediciones anteriores

Una carpeta por edición, con su número: `1/`, `2/`, `3/`… Dentro, las fotos en JPG, PNG o WebP. Salen en
Recuerdos (/fotos) ordenadas por nombre de archivo, así que conviene numerarlas (`01.jpg`, `02.jpg`…). Las
tres primeras de cada carpeta son las de la portada del álbum.

- No hace falta reducirlas: Astro las optimiza al compilar. Aun así, mejor no pasar de ~3 MB por foto, que
  van al repo.
- Los textos de cada edición (fecha, lugar, lema y datos curiosos) no van aquí: están en
  `src/data/recuerdos.json` y se cambian desde /admin → Recuerdos.
- Cuando se celebre la 4ª, sus fotos van a `4/` y pasa a ser un recuerdo más (la edición actual sale de
  `edicion` en `src/data/fiesta.json`).
