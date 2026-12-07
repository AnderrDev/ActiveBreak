# Cómo usar el diseño de Figma (v2.0)

Guía para el equipo de frontend: dónde está cada pantalla, cómo leer el archivo y cómo pasar el diseño a código con Bootstrap 5.

- **Archivo:** [ActiveBreak-UI en Figma](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI) (clave del archivo: `On4U91nx8uW6nO1BERYVes`).
- **Acceso:** pedid al dueño del archivo que os comparta el enlace. Con permiso de lectura basta para ver, medir y exportar.
- **Contrato de datos:** [guía de la API](../frontend-api-guide.md). **Arquitectura:** [frontend-architecture.md](../frontend-architecture.md).

---

## 1. Qué hay en el archivo

El archivo tiene 3 páginas (es el máximo del plan gratuito de Figma). La versión vigente es la **v2.0**; lo que empieza por **«v1 ·»** es el diseño anterior y **no se implementa**.

| Página | Sección v2.0 | Enlace |
| --- | --- | --- |
| Fundamentos | Tablero «v2.0 · Componentes Bootstrap 5» y variables «Bootstrap 5 / Theme» | [Abrir](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=41-111) |
| Web | «v2.0 · Bootstrap 5 · Usuario (web)»: 10 pantallas | [Abrir](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=47-1321) |
| Web | «v2.0 · Bootstrap 5 · Administración y estados (web)»: 6 pantallas | [Abrir](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=47-1322) |
| Móvil (PWA) | «v2.0 · Bootstrap 5 · PWA móvil (< 576 px)»: 8 pantallas | [Abrir](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=52-542) |

En la página Fundamentos también siguen los componentes de la v1 (botones, inputs, sidebar…): sirven de referencia de marca, pero los componentes que se implementan son los del tablero v2.0.

### 1.1 Pantallas y enlaces directos

Cada enlace abre el marco exacto. La columna «Ruta» es la de la app ([arquitectura §14](../frontend-architecture.md#14-rutas-guards-y-carga-diferida)); «Captura» es la imagen exportada en este repositorio.

**Web · Usuario**

| Pantalla | Ruta | Figma | Captura |
| --- | --- | --- | --- |
| Login | `/login` | [47-1323](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=47-1323) | [web/01-login.png](web/01-login.png) |
| Registro | `/registro` | [47-1367](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=47-1367) | [web/02-registro.png](web/02-registro.png) |
| Inicio | `/inicio` | [47-1419](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=47-1419) | [web/03-inicio.png](web/03-inicio.png) |
| Catálogo de pausas | `/pausas` | [48-1401](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=48-1401) | [web/04-catalogo.png](web/04-catalogo.png) |
| Detalle con video | `/pausas/:id` | [48-1608](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=48-1608) | [web/05-detalle-video.png](web/05-detalle-video.png) |
| Pausa en curso y registro | `/pausas/:id/en-curso` | [48-1694](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=48-1694) | [web/06-pausa-en-curso.png](web/06-pausa-en-curso.png) |
| Recordatorios | `/recordatorios` | [49-1567](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=49-1567) | [web/07-recordatorios.png](web/07-recordatorios.png) |
| Metas semanales | `/metas` | [49-1711](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=49-1711) | [web/08-metas.png](web/08-metas.png) |
| Historial | `/historial` | [49-1838](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=49-1838) | [web/09-historial.png](web/09-historial.png) |
| Mi perfil | `/perfil` | [49-1976](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=49-1976) | [web/10-perfil.png](web/10-perfil.png) |

**Web · Administración y estados**

| Pantalla | Ruta | Figma | Captura |
| --- | --- | --- | --- |
| Usuarios | `/admin/usuarios` | [50-1781](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=50-1781) | [web/11-admin-usuarios.png](web/11-admin-usuarios.png) |
| Roles | `/admin/roles` | [50-1939](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=50-1939) | [web/12-admin-roles.png](web/12-admin-roles.png) |
| Organizaciones | `/admin/organizaciones` | [50-2064](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=50-2064) | [web/13-admin-organizaciones.png](web/13-admin-organizaciones.png) |
| Categorías | `/admin/categorias` | [50-2200](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=50-2200) | [web/14-admin-categorias.png](web/14-admin-categorias.png) |
| Pausas y videos | `/admin/pausas` | [50-2334](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=50-2334) | [web/15-admin-pausas-videos.png](web/15-admin-pausas-videos.png) |
| Estados y errores | (global) | [51-2078](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=51-2078) | [web/16-estados-errores.png](web/16-estados-errores.png) |

**Móvil (PWA)**

| Pantalla | Ruta | Figma | Captura |
| --- | --- | --- | --- |
| Login | `/login` | [52-543](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=52-543) | [movil/01-login.png](movil/01-login.png) |
| Inicio | `/inicio` | [52-580](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=52-580) | [movil/02-inicio.png](movil/02-inicio.png) |
| Catálogo | `/pausas` | [52-650](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=52-650) | [movil/03-catalogo.png](movil/03-catalogo.png) |
| Detalle con video | `/pausas/:id` | [52-775](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=52-775) | [movil/04-detalle-video.png](movil/04-detalle-video.png) |
| Registrar pausa | `/pausas/:id/en-curso` | [52-836](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=52-836) | [movil/05-registrar-pausa.png](movil/05-registrar-pausa.png) |
| Recordatorios | `/recordatorios` | [52-872](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=52-872) | [movil/06-recordatorios.png](movil/06-recordatorios.png) |
| Metas | `/metas` | [52-978](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=52-978) | [movil/07-metas.png](movil/07-metas.png) |
| Historial | `/historial` | [52-1055](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=52-1055) | [movil/08-historial.png](movil/08-historial.png) |

Pantallas web sin versión móvil propia (Registro, Perfil y Administración): se resuelven con el grid de Bootstrap (columnas que se apilan, tablas en `.table-responsive` o `.list-group`, formularios en `.offcanvas-bottom`).

---

## 2. Cómo leer una pantalla

1. **Nombre del marco:** `v2 · <Pantalla> (<endpoint principal>)`, para saber de un vistazo qué API usa.
2. **Recuadro azul punteado «Contrato con la API»** al final de cada pantalla web: endpoints, reglas y mensajes. **No es parte de la interfaz**; no se implementa.
3. **Datos de ejemplo:** nombres, fechas y cantidades son ficticios. Los textos fijos (títulos, etiquetas, ayudas) sí son los definitivos. Los mensajes de error son los que devuelve la API.
4. **Estados:** muchas pantallas muestran a la vez un estado normal y uno de error (por ejemplo, Registro con el correo repetido o Recordatorios con el aviso de máximo 3). En la app se muestra uno u otro según la respuesta.
5. **Capas:** cada capa se llama como su clase de Bootstrap (`card · formulario`, `row · g-4`, `col-lg-8`, `modal-dialog`, `list-group-item`, `ratio-16x9 · <video>`). Es una pista directa de qué HTML escribir.

---

## 3. Componentes: de Figma a Bootstrap

Los componentes del tablero tienen un prefijo:

- **`BS/…`** = componente estándar de Bootstrap. Se escribe con sus clases; no hace falta un componente Angular salvo que aparezca en la tabla de `ab-*`.
- **`AB/…`** = componente propio de ActiveBreak (barras de navegación de la PWA).

| Figma | Variantes (propiedades) | HTML / Angular |
| --- | --- | --- |
| `BS/Button` | `Variant` (primary, outline-primary, secondary, outline-secondary, danger, outline-danger, light, link) · `Size` (md, sm) | `<button class="btn btn-{variant} [btn-sm]">` |
| `BS/Badge` | `Variant` (primary … info, `*-subtle`) | `ab-badge` → `<span class="badge rounded-pill text-bg-{v}">` o `bg-{v}-subtle text-{v}-emphasis` |
| `BS/Alert` | `Variant` (success, danger, warning, info) | `<div class="alert alert-{v}">` / `ab-api-alert` |
| `BS/Form Field` | `State` (default, focus, invalid, disabled, select) | `ab-form-field` con `.form-control` / `.form-select` |
| `BS/Check` | `Type` (checkbox, switch) · `Checked` | `.form-check` / `.form-check.form-switch` |
| `BS/Day Toggle` | `Checked` | `ab-day-picker` (`.btn-check` + `.btn-outline-primary`) |
| `BS/Progress` | `Value` (0, 25, 50, 70, 100) | `ab-progress` (`.progress` + `.progress-bar`, `bg-success` al 100 %) |
| `BS/Nav Link` | `Type` (navbar-link, pill, tab) · `State` | `.nav-link` / `ab-segmented` (`.nav-pills`) |
| `BS/Navbar` | `Role` (user, admin) | `Navbar` del shell (`core/layout`) |
| `BS/Dropdown · Usuario` / `· Administración` | — | `ngbDropdown` + `.dropdown-menu` |
| `BS/Modal` | — | `NgbModal` (servicio `ConfirmDialog`) |
| `BS/Toast` | — | `ngb-toast` en el `ToastContainer` |
| `BS/Spinner`, `BS/Placeholder Card` | — | `ab-loading` |
| `AB/Mobile Top Navbar` | — | Navbar del shell en `< 576 px` |
| `AB/Mobile Bottom Nav` | `Active` (inicio, pausas, recordatorios, metas, historial) | `BottomNav` del shell (`.navbar.fixed-bottom`, `d-sm-none`) |

Los iconos de Figma (`Icon/home`, `Icon/bell`…) se sustituyen por sus equivalentes de **Bootstrap Icons**:

| Figma | Bootstrap Icons | Figma | Bootstrap Icons |
| --- | --- | --- | --- |
| `Icon/home` | `bi-house` | `Icon/check` | `bi-check-lg` |
| `Icon/grid` | `bi-grid` | `Icon/close` | `bi-x-lg` |
| `Icon/bell` | `bi-bell` | `Icon/plus` | `bi-plus-lg` |
| `Icon/clock` | `bi-clock-history` | `Icon/eye` | `bi-info-circle` (avisos info) |
| `Icon/target` | `bi-bullseye` | `Icon/alert` | `bi-exclamation-circle` |
| `Icon/user` | `bi-person` | `Icon/play` | `bi-play-fill` |
| `Icon/users` | `bi-people` | `Icon/upload` | `bi-cloud-arrow-up` |
| `Icon/building` | `bi-building` | `Icon/tag` | `bi-tag` |
| `Icon/activity` | `bi-activity` (logo) | `Icon/search` | `bi-search` |
| `Icon/logout` | `bi-box-arrow-right` | `Icon/chart` | `bi-bar-chart` |

---

## 4. Tokens: colores, tipografía y espacios

### 4.1 Colores

Están en la colección de variables **«Bootstrap 5 / Theme»** (panel derecho → *Local variables*). Cada variable `bs/<nombre>` equivale a `--bs-<nombre>` de Bootstrap. Los valores que cambian respecto a Bootstrap por defecto se fijan en `_variables.scss` ([arquitectura §12](../frontend-architecture.md#12-estilos-globales-y-de-componentes)); el resto sale solo de Bootstrap.

| Variable Figma | Valor | En Bootstrap |
| --- | --- | --- |
| `bs/primary` | `#0d7068` | `$primary` (**cambia**) |
| `bs/primary-bg-subtle` | `#e3f2ef` | Lo calcula Bootstrap a partir de `$primary` |
| `bs/primary-text-emphasis` | `#0b5f58` | Lo calcula Bootstrap a partir de `$primary` |
| `bs/dark` | `#10282b` | `$dark` (**cambia**) |
| `bs/body-color` | `#10282b` | `$body-color` (**cambia**) |
| `bs/secondary-color` | `#4f6466` | `$body-secondary-color` (**cambia**) |
| `bs/tertiary-bg` | `#f4f7f6` | `$body-tertiary-bg` (**cambia**): fondo de las pantallas |
| `bs/border-color` | `#dee2e6` | `$border-color` (igual que Bootstrap) |
| `bs/success`, `bs/danger`, `bs/warning`, `bs/info`, `bs/secondary` y sus `*-subtle` | Los de Bootstrap 5.3 | Sin cambios |

Los tonos `*-subtle` y `*-emphasis` de Figma pueden diferir en un tono de los que calcula Bootstrap: **manda Bootstrap**, no hay que forzarlos.

### 4.2 Tipografía

| Uso en el diseño | Figma | Bootstrap |
| --- | --- | --- |
| Título de página | Plus Jakarta Sans ExtraBold 32 | `<h1>` con `$h1-font-size: 2rem` |
| Título de sección o modal | Plus Jakarta Sans Bold 20–22 | `<h2 class="h4">` / `.modal-title` (`$h4-font-size: 1.25rem`) |
| Título de tarjeta | Plus Jakarta Sans Bold 17–18 | `.h5` (`$h5-font-size: 1.125rem`) |
| Cifras de estadística | Plus Jakarta Sans Bold 28 | `.fs-3 .fw-bold` con la fuente de títulos (`.font-heading`) |
| Texto normal y etiquetas | Inter Regular / Medium 16 | Por defecto (`$font-size-base: 1rem`); etiquetas con `.form-label` |
| Texto secundario | Inter 13–15 | `.small .text-body-secondary` |
| Badges | Inter Bold 12 | `.badge` (por defecto) |

Fuentes: **Inter** (400, 500, 600, 700) y **Plus Jakarta Sans** (700, 800), servidas desde el propio proyecto (paquetes `@fontsource/inter` y `@fontsource/plus-jakarta-sans`) para que funcionen sin conexión en la PWA.

### 4.3 Espacios y rejilla

| En Figma | En Bootstrap |
| --- | --- |
| Pantalla web de 1280 px con 72 px a cada lado (contenido ≈ 1136 px) | `.container-xl` (máx. 1140 px) |
| Separación de 24 px entre tarjetas y bloques | `.g-4` en `.row` / `.gap-4` / `.mb-4` |
| Separación de 12–16 px dentro de tarjetas y formularios | `.gap-3` / `.mb-3` |
| Relleno de tarjeta de 16 / 20–24 px | `.card-body` (16 px) / `.card-body.p-4` (24 px) |
| Columnas 2/3 + 1/3 (detalle con video) | `.col-lg-8` + `.col-lg-4` |
| Lista + formulario lateral (Recordatorios, Metas, Admin) | `.col-lg-7` / `.col` + `.col-lg-5` o `.col-lg-4` |
| Tres tarjetas por fila (catálogo, inicio) | `.row.row-cols-1.row-cols-md-2.row-cols-lg-3.g-4` |
| Pantalla móvil de 390 px con 16 px a los lados | `.container` (relleno de 12 px de Bootstrap; aceptable) |
| Radios de 6–8 px | `$border-radius` (6 px); tarjetas `.rounded-3` si se quiere 8 px |

No hace falta copiar los píxeles exactos: si una medida de Figma está a ±4 px de un espaciado de Bootstrap, se usa el de Bootstrap.

---

## 5. Medir, inspeccionar y exportar

- **Medidas y colores:** seleccionad una capa y mirad el panel derecho. Con **Dev Mode** (si vuestra cuenta lo tiene) se ven también los valores CSS y las variables aplicadas. Sin Dev Mode, las tablas de la sección 4 tienen todos los valores que hacen falta.
- **Distancias:** con una capa seleccionada, mantened `Alt` (`Option` en Mac) y pasad el cursor por otra.
- **Textos:** se pueden copiar directamente de Figma (doble clic en la capa de texto).
- **Exportar una pantalla:** seleccionad el marco → panel derecho → *Export* → PNG 1x. Guardadla en `docs/design/web/` o `docs/design/movil/` con el mismo nombre que la captura anterior.
- **Herramientas con IA:** con el servidor MCP de Figma se puede leer el diseño de un marco a partir del enlace (clave del archivo + `node-id`).

---

## 6. Cómo mantener el diseño al día

| Si cambia… | Hay que actualizar… |
| --- | --- |
| Una pantalla en Figma | Su captura en `docs/design/` (mismo nombre) y, si cambian datos o reglas, la sección 15 de la [guía de la API](../frontend-api-guide.md) |
| Un endpoint o una regla del backend | El recuadro «Contrato con la API» de la pantalla, la guía y la captura |
| Un color o una fuente | La colección «Bootstrap 5 / Theme», la tabla 4.1 y `_variables.scss` |
| Se añade una pantalla | Un marco `v2 · …` en la sección que corresponda, su captura, una fila en la tabla 1.1 y su ficha en la guía §15 |

Reglas del archivo:

- Las pantallas nuevas se hacen con instancias del tablero de componentes v2.0, nunca dibujando botones o campos sueltos.
- Lo que se sustituya se renombra con el prefijo `v1 ·` (o se borra) para que nadie lo implemente por error.
- Si el diseño y la API no coinciden, **manda la API**: se corrige el diseño.
