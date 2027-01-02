# Trio Feliz 2.0 🎂

Web de la fiesta de cumpleaños que celebramos entre tres amigos. Sirve para dar la información de la fiesta y para que los invitados participen: confirmar asistencia, elegir en el "estanco" y proponer canciones.

> Estado: **en desarrollo**. Setup de Astro hecho; siguiente paso, diseño base y esquema de base de datos. 4ª edición (la 3ª fue el prototipo en Next.js: `AlejandroNG12/birthday_web`).

---

## Stack

| Pieza | Elección | Por qué |
|---|---|---|
| Frontend | Astro + Tailwind | Lo conocemos y es rápido para una web casi estática |
| Datos | Supabase (Postgres + RLS) | Los invitados escriben sin crear cuenta |
| Código | GitHub (organización propia) | Trabajamos dos personas en paralelo |
| Hosting | Vercel o Netlify | Gratis y con preview automática en cada PR |

¿Por qué no un artifact de claude.ai? Para escribir, cada invitado necesitaría una cuenta de claude.ai y una invitación. Con muchos invitados, la parte interactiva se quedaría vacía.

---

## Secciones

Estética general: **rótulo de estanco** (granate `#742434` y amarillo `#f0bc44`, letra ancha en mayúsculas). Guía de estilo en `/diseno`.

**Móvil primero**: casi todos entrarán desde el enlace de WhatsApp. En móvil la navegación es una **barra de pestañas abajo** (Inicio, Gente, Estanco, Música y "Más"); desde 1024 px, enlaces arriba.

### 0. Registro — `/registro`
- **Sin registrarse no se ve nada**: cualquier página manda a `/registro`.
- Pasos (ambientado como una oficina del SEPE): coges número (**A-067**) y esperas turno → en la ventanilla 3 la rana pide la **cita previa (el PIN)** → te buscas en el sistema → rellenas el **Modelo 067** (apodo, frase y foto opcional, con vista previa del cromo) → sello de APROBADO, **te entrega tu cromo** y abres el sobre del álbum (una oferta de empleo certificada). **La asistencia no se pregunta aquí**: se confirma después en la portada.
- El PIN va en el mensaje de WhatsApp. Si el enlace es `/registro?pin=XXXX`, se rellena solo. Sirve para que un desconocido que vea la URL no pueda registrarse.
- Cada nombre solo se puede registrar una vez. El registro devuelve una **clave de sesión** que se guarda en el móvil.
- **Contraseña**: cada invitado elige una al registrarse (quien ya estaba registrado, la próxima vez que entra). En otro dispositivo (el portátil, un móvil nuevo, o Chrome si se registró desde el navegador de WhatsApp) se busca en `/registro` y la escribe: abre sesión ahí sin cerrar las otras (`poner_contrasena` / `entrar_con_contrasena`). Solo se guarda su hash bcrypt; 5 fallos en 15 min bloquean ese nombre un rato.
- **Otro dispositivo sin contraseña**: desde donde ya está dentro pulsa "Entrar en otro dispositivo" (pie de página) y le sale un código de un solo uso (10 min). En el nuevo, en `/registro`, mete el PIN, se busca y escribe el código. Los dos siguen conectados (`crear_codigo_acceso` / `entrar_con_codigo`).
- Si alguien perdió el móvil, olvidó la contraseña o se registró otro por él: lo reseteamos desde `/admin` ("Nuevo móvil") y vuelve a registrarse.

**Cada sección tiene su propia página.** La home reúne portada, el trío, las "ventanas" a cada sección y la asistencia.

### 1. Inicio — `/`
- Lo primero que se ve: **contador hasta el día** con una foto nuestra (presentada como cajetilla de tabaco). Hora fija `Europe/Madrid`; al llegar a cero: "¡Es hoy!". Saluda al invitado por su nombre.
- Botones "Al calendario" (`/fiesta.ics`, con aviso el día antes) y "Cómo llegar".
- **El día de la fiesta** (desde la hora de llegada) el botón principal pasa a "Sube tus fotos". En pruebas: `/?fiesta=hoy`.
- **El trío**: los tres cumpleañeros como cajetillas; al tocar se abre su ficha (bio, aficiones).
- **Ventanas** a cada sección. **Participantes** va la primera y en grande, con el progreso del álbum.
- **Asistencia**, centrada al final: se rellena en el registro y aquí se ve y se **cambia** (si viene, acompañantes, alergias).

### 2. Participantes — `/participantes`
- **La sección principal.** Nosotros metemos a cada invitado con su foto antes de mandar el enlace. Su cromo está oculto hasta que se registra; entonces se activa con el apodo y la frase que elija.
- Rejilla de cromos con vista ampliada, estilo "selecciona tu luchador" (inspirado en infolavelada.com). Los no registrados salen boca abajo ("Nº 14 · ?"). Los tres cumpleañeros son cromos de "Edición especial".
- Los invitados no suben ni cambian la foto del cromo.

### 3. Estanco — `/estanco`
- La broma: uno de los tres tiene un estanco.
- **Productos reales** de estanco con precio (sobre todo tabaco: cajetillas, liar, puros, accesorios). El estanquero lleva las reservas a la fiesta.
- Cada invitado reserva **los que quiera, máximo 2 de cada producto**. Cada producto muestra cuántas unidades se han reservado entre todos.
- **No hay pago online**: se paga en la fiesta. Los precios son orientativos.
- **Cierre de reservas** en `fiesta.json` (`estanco.cierreReservas`): después no se puede reservar ni cambiar. En pruebas: `/estanco?estanco=cerrado`.
- Los productos van **en el código** (`src/data/estanco.json`); en la base de datos solo las reservas.

### 4. Canciones — `/canciones`
- Lista colaborativa de Spotify incrustada y formulario de propuestas (máximo 4 por invitado).
- Integración con la API de Spotify: aplazada.

### 5. Juegos — `/juegos`
- Los invitados proponen juegos para la fiesta y ven los de los demás.

### 6. Fotos — `/fotos`
- Los invitados suben fotos durante una ventana de fechas; galería con las visibles.

---

## Identidad: registro por nombre y clave de sesión

1. Nosotros cargamos la lista de invitados (nombre + foto) desde un CSV en `private/` con `scripts/generar-invitados.mjs` (no se sube al repo). Las fotos se suben a mano al bucket `cromos` desde el panel.
2. En `/registro` el invitado mete el PIN de la fiesta (`comprobar_pin`) y busca su nombre (`buscar_invitados(pin, texto)`, mínimo 2 letras, máx. 10 resultados; solo nombre y si ya está registrado). **El PIN real es un secreto de Supabase, nunca va en el repo.**
3. `registrar(pin, ...)` guarda apodo, frase y asistencia, marca `registrado_en` y devuelve una **clave de sesión** aleatoria. En la base de datos solo se guarda su hash. Falla si ese nombre ya estaba registrado.
4. El navegador guarda la clave en `localStorage` y la manda en todas las RPC. Sin clave válida, ninguna devuelve datos.

Reglas:
- **Las tablas tienen RLS y ninguna política para `anon`**: el navegador no lee ni escribe tablas directamente. Todo pasa por funciones RPC `security definer`:
  - Públicas (todas con PIN): `comprobar_pin(pin)`, `buscar_invitados(pin, texto)`, `registrar(pin, invitado_id, apodo, frase, asiste, acompanantes, alergias)`.
  - Con clave: `get_invitado`, `confirmar_asistencia`, `estado_estanco`, `reservar` (0 = quitar), `listar_cromos`, `proponer_juego`, `listar_juegos`, `proponer_cancion`.
  - Liga (con clave): `elegir_equipo`, `estado_liga`, `ranking_liga`, `marcador_equipos`, `mejores_minijuegos`, `tirar_dados`, `empezar_partida`, `registrar_partida`, `banca_casino`, `girar_ruleta`, `blackjack_repartir`, `blackjack_mano`, `blackjack_jugar`, `listar_premios`, `config_liga`.
  - Errores: la RPC lanza un mensaje corto (`sesion`, `pin`, `ya-registrado`, `sin-equipo`, `sin-tiradas`, `liga-cerrada`…) que el navegador traduce. `sesion` = clave no válida: borrar la sesión y mandar a `/registro`.
- **Fotos de cromos**: bucket con nombres de archivo aleatorios (uuid). `listar_cromos` solo devuelve las de registrados, y solo a quien tiene clave.
- **Fotos de la fiesta**: sin Edge Function. `pedir_subida_fiesta(clave)` valida la clave y el plazo y reserva un nombre aleatorio; el navegador sube el archivo al bucket `fiesta` (la política de Storage solo deja subir a rutas reservadas, sin usar y sin caducar; imágenes de hasta 2 MB) y `publicar_foto(clave, ruta, descripcion)` la pone en el muro. El plazo lo marca el ajuste `fotos_plazo`, que debe coincidir con los días de `fotos` en `fiesta.json`: `desde` a las 00:00 del primer día y `hasta` a las 23:59 del último (`{"desde": "2027-02-20T00:00:00+01:00", "hasta": "2027-03-07T23:59:59+01:00"}`).
- **Limitación conocida**: el contenido fijo de la web (textos, lugar) va en el HTML; la pantalla de registro lo tapa, pero no es secreto. Los datos de invitados sí lo son: solo llegan por RPC con clave.
- **Consultar datos**: desde el panel de Supabase, con vistas SQL en el esquema `privado` (`v_asistentes`, `v_alergias`, `v_liga_ranking`, `v_liga_premios`; más adelante `v_estanco_totales`, `v_canciones`) exportables a CSV. Lo del día a día, en `/admin`.

---

## Contenido que ponemos nosotros

- **Fotos de los invitados** (bucket `cromos`): **cuadradas, con la cara centrada** y de al menos 600×600 px. El álbum las recorta en cuadrado y en 3:4.
- **Datos de la fiesta** en `src/data/fiesta.json`: fecha, llegada, fin, lugar, enlace de Spotify y ventana de fotos. De ahí salen el contador, el calendario (`/fiesta.ics`) y "Cómo llegar".
- **Imagen de vista previa de WhatsApp** (`public/og.jpg`, 1200×630): se genera desde la página `/og-imagen`. Si cambia la fecha, abrir esa página con la ventana a 1200×630, capturarla y guardarla como `public/og.jpg`.
- **Iconos** (`public/favicon.svg`, `public/iconos/`, `apple-touch-icon.png`) y `manifest.webmanifest`: permiten "Añadir a pantalla de inicio".

---

## Modelo de datos

Ya creado (`supabase/migrations/`):

```
ajustes               clave PK, valor jsonb, descripcion      ← hash del PIN, sistema de puntos de la liga, apertura y cierre
invitados             id uuid PK, numero (orden en el álbum), nombre, foto_path, especial,
                      rol ('invitado' | 'admin'), visible, apodo, frase, campeon, registrado_en
sesiones              invitado_id, hash (de la clave), creada_en, usada_en, revocada_en   ← una por móvil
confirmaciones        invitado_id PK, asiste, acompanantes, alergias, updated_at

minijuegos            id PK, titulo, max_puntos, libre, disponible, servidor (los puntúa el servidor)
rangos                nombre PK, desde, emblema
premios               id PK, titulo, descripcion, requisito jsonb, orden, activo   ← requisito: {"tipo":"rango","rango"} | {"tipo":"podio","desde","hasta"} | {"tipo":"equipo"}
liga_fichas           (dia, minijuego) PK, numeros   ← el número de cada juego, que cambia cada día
liga_jugadores        invitado_id PK, equipo ('pencho' | 'fran' | 'juan'), elegido_en
liga_tiradas          invitado_id, dia, dados jsonb, resultado (minijuego o 'diablo')
liga_movimientos      invitado_id, dia, tipo ('partida' | 'diablo' | 'casino' | 'ajuste'), minijuego, puntos, detalle
liga_partidas_empezadas (invitado_id, dia, minijuego) PK, veces   ← recargar a media partida deja un reintento
casino_manos          invitado_id, apuesta, jugador, banca, doblada, estado, neto   ← blackjack en el servidor
premios_codigos       (invitado_id, premio_id) PK, codigo, entregado_en
codigos_acceso        hash PK, invitado_id, caduca_en, usado_en   ← entrar en otro dispositivo
contrasenas           invitado_id PK, hash (bcrypt), actualizada_en   ← 1:1 con invitados
contrasena_fallos     id, invitado_id, en   ← límite de intentos
fotos_subidas         ruta PK, invitado_id, caduca_en, usada_en   ← reservas para subir la foto del cromo (bucket `cromos`)

wordle_palabras       id, palabra (MAYÚSCULAS, 4–10 letras), dia (cuando sale), orden
wordle_partidas       (invitado_id, dia) PK, intentos text[], terminada   ← el Wordle lo corrige el servidor
rana_mensajes         id, texto, pose, destino (todos | sin-responder | vienen | equipo | invitado), equipo, invitado_id, autor_id, caduca_en, callado_en
rana_vistos           (mensaje_id, invitado_id) PK, visto_en   ← quién ha cerrado cada mensaje
acabados              id PK, orden, rango (null: easter egg)   ← versiones especiales del cromo
invitado_acabados     (invitado_id, acabado) PK, conseguido_en, visto_en, puesto
trio_fichas           persona PK ('pencho' | 'fran' | 'juan'), edad, lema, descripcion, aficiones text[], advertencia, foto_path, encuadre   ← solo las que se han cambiado
canciones_propuestas  id, invitado_id, titulo, artista, anadida_en (ya está en la lista de Spotify), created_at   ← máx. 4 por invitado
juegos_propuestas     id, invitado_id, titulo, reglas, min_jugadores, max_jugadores (null: sin límite), lugar, visible, created_at   ← máx. 3
admin_registro        admin_id, accion, detalle, created_at   ← qué ha tocado cada admin
fiesta_fotos          id, invitado_id, ruta (bucket `fiesta`), descripcion, visible, creada_en
fiesta_subidas        ruta PK, invitado_id, caduca_en, usada_en   ← reservas para subir fotos de la fiesta
fiesta_estados        id, invitado_id, texto (≤140), visible, creada_en   ← «Actualiza tu estado» en /fotos
fiesta_comentarios    id, invitado_id, foto_id | estado_id (uno de los dos), texto (≤200), visible, creada_en
fiesta_etiquetas      (foto_id, invitado_id) PK, puesta_por, creada_en   ← quién sale en cada foto
```

Pendiente:

```
reservas_estanco      invitado_id, producto (slug del JSON, con CHECK), cantidad (1–2), updated_at
                      UNIQUE (invitado_id, producto)
```

Reglas de la base de datos:
- RLS activado en **todas** las tablas desde la migración que las crea, sin políticas: el navegador solo llama a RPC.
- Lo interno (comprobar la clave, el PIN, sumar puntos…) va en el esquema **`privado`**, que la API no expone. Las **vistas del panel** también (`privado.v_asistentes`, `v_alergias`, `v_liga_ranking`, `v_liga_premios`): una vista en `public` saldría por la API saltándose RLS.
- Supabase da permiso a `anon` en cada tabla y función nueva de `public`: **cada migración termina quitándolos** y dando `execute` solo a sus RPC (ver el final de `…_liga.sql`).
- **Wordle**: `wordle_estado` y `wordle_probar` corrigen en el servidor (el navegador no ve la palabra hasta el final) y apuntan los puntos: 30, 30, 26, 22, 18 o 12 según el intento, 0 si no se acierta. Si no quedan palabras en `wordle_palabras`, el 10 de los dados vuelve a tirar.
- **Equilibrio de la liga**: Gran Maestro (950) es la meta de quien juega casi todos los días y a Challenger (2500) no se llega sin el casino (haría falta sacar más de 30 de media en 75 tiradas, y solo pasan de 30 los juegos sin tope: la rana voladora, la que cruza la calle, la conga, la caña y la torre de cajas, 1 LP por obstáculo, comida, cliente o caja; su `max_puntos`, 100, es solo contra trampas). En la ruleta, 1 LP como mucho a un número; desde Gran Maestro se abre la mesa VIP (apuestas de hasta 100). Todos los juegos de la tirada salen todos los días; lo que cambia es su número (`liga_fichas`), así que unos días es fácil que salga uno y otros no, pero a la larga todos igual. El diablillo, siempre 6 de 36; la primera tirada de cada uno nunca es el diablillo. El marcador de un equipo es la **media** de quienes han jugado alguna partida. Los rangos y las apuestas están también en `liga.ts`: si se cambian, en los dos sitios.
- **Números de cada día**: los reparte `privado.fichas_del_dia` la primera vez que alguien los mira, al azar y sin que ningún juego repita el del día anterior. Hay diez números: con más juegos, el 6, el 8, el 5… los comparten dos y, al salir, se sortea entre ellos. Para añadir un juego: su módulo en `partida.ts`, su entrada en `MINIJUEGOS`, su hexágono en `Tablero.astro`, su medalla en `pegatinasDibujos.ts` y su fila en `minijuegos`, que entra en el reparto del día siguiente. Publicar la web antes que la migración.
- La liga no deja jugar antes de `liga_apertura` ni después de `liga_cierre` (tabla `ajustes`), tampoco a los admins. Para probar en `trio-dev` antes de tiempo, adelantar `liga_apertura` allí.
- Los puntos de la liga son la suma de `liga_movimientos`: para corregir a alguien se mete un movimiento `ajuste`, nunca se edita el histórico. Lo que va al azar (dados, ruleta, cartas) lo calcula el servidor.
- **PIN**: solo se guarda su hash. Se cambia desde `/admin` (o a mano: `insert into ajustes … privado.hash('<pin>')`). El de `seed.sql` (1234) es solo de desarrollo.
- **Resetear a un invitado** (cambió de móvil): "Nuevo móvil" en `/admin` (`admin_nuevo_movil`): cierra sus sesiones, borra su contraseña y conserva asistencia, equipo y puntos.

### Admin — `/admin`

Para los tres cumpleañeros (`invitados.rol = 'admin'`). **No hay cuentas aparte**: se registran en `/registro` como cualquiera y su clave de sesión les abre las RPC `admin_*` (fallan con `'no-admin'` para el resto). Cada cambio queda en `admin_registro` (vista `privado.v_admin_registro`).

- `admin_resumen`: registrados, quién viene, personas en total, alergias, equipos y premios por entregar.
- `admin_invitados`, `admin_guardar_invitado` (crear/editar/ocultar), `admin_nuevo_movil`.
- `admin_premios`, `admin_guardar_premio` (texto), `admin_buscar_codigo` y `admin_entregar_premio` (canjear en la fiesta).
- `admin_ajustar_puntos` (movimiento `ajuste` con motivo), `admin_ajustes` / `admin_guardar_ajustes` (tiradas, diablillo, cierre de la liga), `admin_cambiar_pin`.
- `admin_wordle`, `admin_anadir_wordle`, `admin_borrar_wordle`: las palabras del Wordle del trío.
- `admin_rana`, `admin_rana_decir`, `admin_rana_callar`: lo que dice la rana en la web (a todos, a un grupo o a una persona). Los invitados lo reciben con `escuchar_rana` y lo cierran con `rana_vista`.
- `admin_acabados`, `admin_guardar_palabra`: la palabra secreta del álbum y cuántos tienen cada acabado.
- `admin_ficha`, `admin_guardar_ficha`: cada uno edita **su** ficha del trío (la de su cromo especial: Pencho 1, Juan 67, Fran 73). La web las lee con `fichas_trio`; la que no se ha cambiado sale de `trio.json`.
- `admin_propuestas`, `admin_cancion_anadida`, `admin_juego_visible`: las canciones propuestas por quien no usa Spotify (marcar las que ya están en la lista) y los juegos para la fiesta (ocultar uno). Los invitados usan `mis_canciones` / `proponer_cancion` y `listar_juegos` / `proponer_juego`; el límite lo comprueba el servidor (`'limite'`) y ocultar no devuelve el hueco.
- `admin_lanzamientos`, `admin_guardar_lanzamiento`, `admin_lanzamiento_lanzado`, `admin_borrar_lanzamiento`: el calendario de lo que se va a lanzar cada día (tabla `lanzamientos`). Solo planifica: no publica nada. Las fechas de la fiesta, el estanco y las fotos salen de `fiesta.json`.

Pensado para crecer (aún sin hacer):
- **Más cosas en el admin**: lo editable (minijuegos, rangos, premios, `ajustes`) ya vive en tablas; cada pantalla nueva es una RPC `admin_*` más.
- **Formulario inicial** con preguntas que decidan los admins: tablas `formulario_preguntas` (id, texto, tipo, opciones jsonb, obligatoria, orden) y `formulario_respuestas` (invitado_id, pregunta_id, valor jsonb). Así se añaden preguntas sin migraciones.
- **Personaje del LoL de cada invitado**: columna `invitados.campeon` (clave de Data Dragon), ya creada.
- **Más datos por invitado**: tabla 1:1 con `invitado_id` como clave (como `confirmaciones`), no columnas sueltas en `invitados`.

---

## Estructura de carpetas

```
src/
  assets/        ← fotos (optimizadas con astro:assets)
  components/
    common/      ← diseño base compartido
    landing/
    rsvp/
    registro/
    trio/
    cromos/
    estanco/
    spotify/
    juegos/
    fotos/
  data/
    fiesta.json  ← fecha, hora, lugar, ventana de fotos
    trio.json    ← los tres cumpleañeros (ficha de partida; cada uno cambia la suya en /admin)
    estanco.json ← los 4–5 productos
  layouts/
  lib/           ← cliente de Supabase y sesión del invitado
  pages/         ← una por sección: index, registro, participantes,
                   estanco, canciones, juegos, fotos
scripts/
supabase/
  migrations/
  functions/
private/         ← (ignorado) CSV de invitados
.env.example
```

---

## Hoja de ruta

| Fase | Qué |
|---|---|
| 0 | Limpieza, decisiones pendientes, contenido, Vercel con previews |
| 1 | En paralelo: diseño base (`feat/diseno-base`) y esquema de BD (`db/esquema-inicial`) |
| 2 | Inicio (con asistencia y trío), participantes (cromos), estanco |
| 3 | Canciones, juegos, fotos (+ `db/fotos-fiesta`) |
| 4 | Lanzamiento: `db push`, cargar invitados y fotos, mandar el enlace (ver «Lanzamiento» más abajo) |

---

## Puesta en marcha (cuando exista el código)
## Puesta en marcha

Necesita Node 22.23.4 o superior (`nvm use` lee la versión de `.nvmrc`).

```bash
git clone <repo>
cd web-trio-cumple
npm install
cp .env.example .env      # rellenar con las claves de Supabase local
supabase start            # necesita Docker
npm run dev
npm run check            # tipos y errores de Astro (también se ejecuta en `npm run build`)
npx vercel login          # con la cuenta compartida, no la personal
npx vercel link           # proyecto web-trio-cumple (solo la primera vez)
npx vercel env pull       # crea .env.local con la URL y la clave anon de trio-dev
npm run dev               # http://localhost:4321
```

Las variables viven en Vercel: **Development** y **Preview** apuntan a `trio-dev`; **Production**, al proyecto de producción. Si cambia alguna, basta con repetir `npx vercel env pull`.

La forma de trabajar entre los dos está en [`CLAUDE.md`](./CLAUDE.md).

---

## Lanzamiento: Supabase de producción

Lo hace **una sola persona** (ver `CLAUDE.md`). Nada de esto se prueba contra producción: se prueba en `trio-dev` y aquí solo se repite.

**1. Crear el proyecto** en Supabase (región de la UE, p. ej. Frankfurt). Apuntar su *project ref* (`Project Settings → General`), la URL y la clave `anon` (`Project Settings → API`) y la contraseña de la base de datos.

**2. Aplicar las migraciones** sin cambiar el enlace de la CLI (sigue enlazada a `trio-dev`): `--remote=<ref>` apunta solo a ese comando.

```bash
npx supabase migration list --remote=<ref-de-produccion>     # todas en «local», ninguna en «remote»
npx supabase db push --remote=<ref-de-produccion> --dry-run  # qué va a aplicar
npx supabase db push --remote=<ref-de-produccion>
npx supabase migration list --remote=<ref-de-produccion>     # ahora en las dos columnas
```

Sin `--include-seed`: `seed.sql` (PIN 1234 e invitados inventados) es **solo de desarrollo**. Los buckets de Storage (`cromos`, `fiesta`), los minijuegos, rangos, premios y acabados los crean las migraciones.

**3. El PIN** de la fiesta, en el SQL Editor del proyecto de producción (solo se guarda su hash). Después se puede cambiar desde `/admin → Liga`:

```sql
insert into public.ajustes (clave, valor, descripcion)
values ('pin_hash', to_jsonb(privado.hash('<PIN>')), 'Hash del PIN de la fiesta')
on conflict (clave) do update set valor = excluded.valor, updated_at = now();
```

**4. Los invitados**, desde el CSV de `private/` (un nombre por fila, con o sin cabecera `nombre`):

```bash
node scripts/invitados-sql.mjs private/invitados.csv > private/invitados.sql
```

Pegar `private/invitados.sql` en el SQL Editor y ejecutar. Los tres cumpleañeros salen de `trio.json` con sus números de cromo (1, 67 y 73), especiales y admins; el resto, al azar en los números libres más bajos. Se puede volver a ejecutar sin duplicar a nadie. Los que se apunten después, con «Añadir» en `/admin → Invitados`.

**5. Vercel → Settings → Environment Variables → Production**: `PUBLIC_SUPABASE_URL` y `PUBLIC_SUPABASE_ANON_KEY` del proyecto de producción y `PUBLIC_EXIGIR_REGISTRO=true`. Development y Preview siguen en `trio-dev`. Sin estas tres, la compilación de producción se para a propósito (`astro.config.mjs`). Volver a publicar producción para que las coja.

**6. Lo que se configuró en `trio-dev` no viaja**: cada cumpleañero se registra en la web de producción y rehace desde `/admin` su ficha del trío (foto incluida), las palabras del Wordle, la palabra secreta, los textos de los premios, los ajustes de la liga y lo que diga la rana.

**7. Prueba antes de mandar el enlace**: registrarse con el PIN, confirmar asistencia, abrir el álbum, tirar los dados en `/juegos` y entrar en `/admin`. Lo que se quiera deshacer, se oculta desde `/admin`.

---

## Ideas

Propuestas sin decidir ni asignar. Cuando una se apruebe, pasa a su sección y tiene su issue.

Referencia visual de las dos: [infolavelada.com](https://www.infolavelada.com/). Tomamos la idea, no el diseño.

### Presentación de los tres cumpleañeros
- Los tres aparecen juntos, como en un cartel de combate.
- Al pasar el ratón por uno, su foto aparece en grande con una pequeña animación (zoom, fundido o entrada lateral).
- En móvil no hay hover: haría falta un toque o que se vayan alternando solos.
- Necesita una foto de cada uno, a ser posible con fondo recortado (PNG).
- Encaja en la **landing**, junto al contador.

### Lista de invitados confirmados
- Cuando un invitado confirma asistencia, aparece en un listado con su imagen, como las fichas de luchadores de un cartel.
- Por decidir:
  - **De dónde sale la imagen**: que la suba el invitado (Supabase Storage) o un avatar generado (iniciales, ilustración).
  - **Privacidad**: es una lista pública con nombres y caras. Va ligada a la decisión del `noindex` y, si se puede, a que solo la vea quien tenga código.
- Encaja en **confirmar asistencia**. Afecta al modelo de datos (campo de imagen en `invitados`).

---

## Decisiones pendientes

- [x] **Identidad**: registro buscando el nombre + clave de sesión en el móvil
- [x] **Spotify**: lista colaborativa incrustada + propuestas (API aplazada)
- [x] **Estética**: retro, estanco vintage
- [x] **Admin**: página `/admin` para los tres (con su sesión normal) y vistas SQL en el panel de Supabase
- [ ] **Estanco**: confirmar la fecha de cierre de reservas y revisar precios con el estanquero.
- [ ] **Repo**: ¿público (protección de `main` gratis, pero contenido visible) o privado (protección por acuerdo)?
- [ ] **Reparto**: quién hace el diseño base y qué secciones lleva cada uno
- [ ] **Contenido**: fecha, hora, lugar, foto nueva, productos del estanco. Quién lo aporta (el tercer cumpleañero)
- [ ] **Privacidad**: `noindex` en toda la web. ¿Dirección solo por RPC con clave?
- [x] **PIN de la fiesta** antes de buscar nombres. Pendiente: elegir el PIN real.
