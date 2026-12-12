# ActiveBreak API — Guía técnica para el equipo de frontend

> **Versión de la API:** rama `feature/modulos-docker-swagger` (diciembre 2026).
> **Fuente de verdad:** el código en `src/`. Esta guía se generó leyendo las rutas, controladores, validaciones Joi, reglas del dominio y adaptadores, y coincide con la colección de Postman (`postman/`) con la que se probaron los endpoints (60 de la API + la documentación Swagger = 61 rutas). Los 3 endpoints de videos se añadieron después de esas pruebas: en Postman tienen pruebas de error (formato, permisos, sin video); la subida real requiere el almacenamiento S3 configurado.
> Si algo de esta guía no coincide con lo que responde la API, manda la API: avisad al equipo de backend para corregir la guía.
> **Diseño:** las pantallas de referencia (Figma v2.0, Bootstrap 5) están en la [sección 15](#15-pantallas-del-diseño-figma-v20), con capturas en `docs/design/`. Cómo usar el archivo de Figma: [design/README.md](design/README.md).
> **Arquitectura del frontend:** estructura, estado con signals, estilos y plan por fases en [frontend-architecture.md](frontend-architecture.md).

---

## Índice

1. [Visión general](#1-visión-general)
2. [Entorno de desarrollo](#2-entorno-de-desarrollo)
3. [Convenciones generales](#3-convenciones-generales)
4. [Formato estándar de respuesta](#4-formato-estándar-de-respuesta)
5. [Autenticación (JWT)](#5-autenticación-jwt)
6. [Roles y permisos](#6-roles-y-permisos)
7. [Manejo de errores](#7-manejo-de-errores)
8. [Límites de peticiones (rate limiting)](#8-límites-de-peticiones-rate-limiting)
9. [Modelos de datos (TypeScript)](#9-modelos-de-datos-typescript)
10. [Referencia de endpoints](#10-referencia-de-endpoints)
    - [10.1 Health](#101-health)
    - [10.2 Autenticación y usuarios](#102-autenticación-y-usuarios)
    - [10.3 Roles](#103-roles)
    - [10.4 Organizaciones](#104-organizaciones)
    - [10.5 Categorías de pausas](#105-categorías-de-pausas)
    - [10.6 Pausas activas (catálogo)](#106-pausas-activas-catálogo)
    - [10.7 Recordatorios](#107-recordatorios)
    - [10.8 Días de recordatorio](#108-días-de-recordatorio)
    - [10.9 Historial de actividad](#109-historial-de-actividad)
    - [10.10 Metas semanales](#1010-metas-semanales)
    - [10.11 Videos de las pausas](#1011-videos-de-las-pausas)
11. [Fechas, horas y zona horaria](#11-fechas-horas-y-zona-horaria)
12. [Flujos de pantalla recomendados](#12-flujos-de-pantalla-recomendados)
13. [Validaciones para replicar en formularios](#13-validaciones-para-replicar-en-formularios)
14. [Limitaciones conocidas y cosas que la API NO hace](#14-limitaciones-conocidas-y-cosas-que-la-api-no-hace)
15. [Pantallas del diseño (Figma v2.0)](#15-pantallas-del-diseño-figma-v20)
    - [15.2 Tema de Bootstrap y componentes](#152-tema-de-bootstrap-y-componentes)
    - [15.3 Rutas de la aplicación](#153-rutas-de-la-aplicación)
    - [15.4 Pantallas web](#154-pantallas-web)
    - [15.5 Pantallas móviles (PWA)](#155-pantallas-móviles-pwa--576-px)
    - [15.6 Qué cambió respecto al diseño v1](#156-qué-cambió-respecto-al-diseño-v1)
16. [Anexo A — Código de referencia (Angular)](#anexo-a--código-de-referencia-angular)
17. [Anexo B — Resumen de los 61 endpoints](#anexo-b--resumen-de-los-61-endpoints)

---

## 1. Visión general

ActiveBreak es una API REST para gestionar **pausas activas** en el trabajo. Un usuario:

1. Se registra e inicia sesión.
2. Consulta un **catálogo de pausas activas** (ejercicios agrupados por **categorías**) y ve el **video demostrativo** de cada ejercicio para hacerlo bien.
3. Configura hasta 3 **recordatorios** activos (cada cuánto, entre qué horas y qué **días** de la semana).
4. Registra las pausas que realiza en su **historial de actividad**.
5. Se pone **metas semanales** (p. ej. «10 pausas esta semana»); el progreso lo calcula el servidor a partir del historial.

Un **administrador** gestiona además el catálogo (incluidos los videos), las organizaciones (empresas), los roles y los usuarios.

### Modelo de datos (relaciones)

```
roles ──< users >── organizations (opcional)
             │
             ├──< reminders ──< reminder_days
             ├──< goals
             └──< activity_history >── active_breaks >── break_categories
                                            │
                                            └──< break_videos (máx. 1 activo por pausa)
```

- `──<` = uno a muchos.
- Cada usuario tiene **un** rol y **como máximo una** organización.
- Un registro del historial apunta a un usuario y a una pausa activa.
- Cada pausa puede tener **un video activo**. El archivo vive en un bucket **privado** de Supabase Storage (API compatible con S3); la base de datos solo guarda su referencia. Los usuarios lo reproducen con una **URL firmada que vence en 1 hora**.

### Stack del backend (informativo)

Node.js + TypeScript, Express 5, TypeORM sobre PostgreSQL 16, JWT (HS256), bcrypt, validación con Joi, Swagger, cliente S3 (`@aws-sdk/client-s3`) para Supabase Storage.

---

## 2. Entorno de desarrollo

### 2.1 Levantar la API con Docker (recomendado)

Requisitos: Docker Desktop.

1. En la raíz del repositorio del backend, copia `.env.example` a `.env` y define al menos `JWT_SECRET` (32 caracteres o más):

   ```bash
   openssl rand -hex 32
   ```

2. Levanta la base de datos y la API:

   ```bash
   docker compose up --build -d
   ```

3. Comprueba que responde:

   ```bash
   curl http://localhost:3000/api/health
   ```

| Servicio | URL / puerto en tu máquina |
| --- | --- |
| API | `http://localhost:3000/api` |
| Swagger UI | `http://localhost:3000/api/docs` |
| Especificación OpenAPI (JSON) | `http://localhost:3000/api/docs.json` |
| PostgreSQL | `127.0.0.1:5433` (usuario, clave y BD: `activebreak` por defecto) |

- La tabla `break_videos` es nueva: si vuestro volumen de BD es anterior y la API corre en Docker (`NODE_ENV=production`), recreadlo con `docker compose down -v` para que se cree la tabla.
- Para **borrar la base de datos** y empezar de cero: `docker compose down -v` y luego `docker compose up -d`.
- **Videos:** para que funcionen los endpoints de video hay que configurar el almacenamiento S3 en `.env` (`S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, y opcionalmente `S3_REGION`, `S3_FORCE_PATH_STYLE`). En Supabase: *Storage → Settings → S3 Connection*; el endpoint tiene la forma `https://<proyecto>.supabase.co/storage/v1/s3` y el bucket debe ser **privado**. **Sin esas variables la API arranca igual**, pero subir un video (`PUT /active-breaks/:breakId/video`) responde `503 El almacenamiento de videos no está configurado en el servidor`; como no se puede subir ninguno, las pausas traen `hasVideo: false` y `GET .../video` responde `404 La pausa no tiene video`. Pedid las credenciales de desarrollo al equipo de backend; no las subáis al repositorio.
- La BD arranca con datos de ejemplo: los roles `user` y `admin`, 4 categorías y 7 pausas activas (ver [2.4](#24-datos-iniciales-seed)). **No** trae usuarios ni videos.

### 2.2 CORS

- En Docker, la API solo acepta peticiones de navegador desde **`http://localhost:4200`** (puerto por defecto de Angular). Si el frontend corre en otro origen, añádelo en `.env`:

  ```
  CORS_ORIGINS=http://localhost:4200,http://localhost:5173
  ```

  y reinicia: `docker compose up -d`.
- Métodos permitidos: `GET`, `POST`, `PUT`, `DELETE` (**no hay `PATCH`**).
- Cabeceras permitidas en la petición: `Content-Type` y `Authorization`.
- No se exponen cabeceras extra al JavaScript del navegador (ver [8](#8-límites-de-peticiones-rate-limiting)).
- No se usan cookies: no hace falta `withCredentials`.

> Alternativa: usar el proxy del dev server de Angular (`proxy.conf.json` apuntando `/api` a `http://localhost:3000`) para evitar CORS en desarrollo. Ver [Anexo A](#a1-proxy-de-desarrollo-opcional).

### 2.3 Crear el primer administrador

La API **nunca** asigna el rol `admin` en el registro. Para tener un admin en local:

1. Registra un usuario normal:

   ```bash
   curl -s -X POST http://localhost:3000/api/users -H "Content-Type: application/json" -d '{"name":"Admin Local","email":"admin.local@example.com","password":"AdminLocal2026","healthLevel":"medium"}'
   ```

2. Cámbiale el rol en la base de datos:

   ```bash
   docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "UPDATE users SET role_id=(SELECT id FROM roles WHERE name='"'"'admin'"'"') WHERE email='"'"'admin.local@example.com'"'"';"'
   ```

3. Inicia sesión con ese usuario: el token ya llevará `role: "admin"`. A partir de ahí, ese admin puede promover a otros con `PUT /api/users/:id` y `{ "roleId": <id del rol admin> }`.

> Son credenciales **solo para pruebas locales**.

### 2.4 Datos iniciales (seed)

**Roles** (ids habituales en una BD nueva):

| id | name | description |
| --- | --- | --- |
| 1 | `user` | Usuario estándar: gestiona sus recordatorios, metas e historial |
| 2 | `admin` | Administrador: gestiona el catálogo, las organizaciones, los roles y los usuarios |

> No uséis los ids «a fuego» en el código: consultad `GET /api/roles` (admin) y buscad por `name`.

**Categorías:** `Cuello` (1), `Ojos` (2), `Piernas` (3), `Respiración` (4).

**Pausas activas:**

| id | name | durationMinutes | intensity | categoryId |
| --- | --- | --- | --- | --- |
| 1 | Giro de cuello | 3 | low | 1 |
| 2 | Inclinación lateral | 2 | low | 1 |
| 3 | Regla 20-20-20 | 1 | low | 2 |
| 4 | Parpadeo consciente | 1 | low | 2 |
| 5 | Sentadillas | 5 | medium | 3 |
| 6 | Elevación de talones | 3 | low | 3 |
| 7 | Respiración 4-7-8 | 4 | low | 4 |

### 2.5 Herramientas de apoyo

- **Swagger** (`/api/docs`): permite probar cada endpoint desde el navegador. Pulsa **Authorize** y pega el token (sin la palabra `Bearer`).
- **Postman** (`postman/`): colección con una petición por endpoint y tests. Ver `postman/README.md`.

---

## 3. Convenciones generales

| Tema | Convención |
| --- | --- |
| Prefijo | Todas las rutas empiezan por `/api`. |
| Formato | JSON en petición y respuesta. Envía siempre `Content-Type: application/json` en `POST` y `PUT`. |
| Nombres de campos | `camelCase` en inglés (`durationMinutes`, `healthLevel`, `startDate`). |
| Valores de enums | En inglés y minúscula (`low`, `in_progress`, `monday`). La traducción al español es tarea del frontend (ver [13.3](#133-etiquetas-en-español-para-los-enums)). |
| Textos | `message` y `errors` vienen **en español**, listos para mostrar al usuario. |
| Ids | Enteros positivos (`SERIAL`). En la URL solo se aceptan dígitos sin signo ni decimales (`/users/12`). `"1.5"`, `"-3"`, `"abc"`, `"1e3"` → `400 ID inválido`. |
| Campos opcionales vacíos | Si un campo opcional no tiene valor, **no aparece** en el JSON (no viene `null`). Ej.: un usuario sin organización no trae `organizationId`. Tratar como `campo?: tipo`. |
| Campos desconocidos | Se rechazan: enviar un campo que el endpoint no admite → `400` con `"El campo X no está permitido"`. No mandéis objetos completos del modelo en un `PUT`: solo los campos editables. |
| `PUT` = actualización parcial | Todos los `PUT` funcionan como un *patch*: se envía solo lo que cambia, pero **al menos un campo** (si no: `400 "Debes enviar al menos un campo para actualizar"`). |
| Respuesta al crear/actualizar | `data` trae el registro completo ya guardado (vuelto a consultar). Podéis reemplazar el objeto local con él. |
| Respuesta al eliminar | `200` con `data: null`. |
| Borrados | **Lógicos** (`active: false`) en roles, usuarios, organizaciones, categorías, pausas, recordatorios y metas: el registro sigue existiendo y se puede reactivar con `PUT { "active": true }` (salvo metas). **Físicos** (desaparece) en historial y días de recordatorio. |
| Listados | Devuelven arrays completos. **No hay paginación, búsqueda ni ordenamiento por parámetros** (salvo los filtros del catálogo). Cada listado tiene un orden fijo, indicado en cada endpoint. |
| Strings | La API recorta espacios al inicio y al final (`trim`) en nombres, descripciones, email, NIT y sector. El email se guarda en minúsculas. |
| Tamaño del cuerpo | Máximo **100 kb** en JSON. Excepción: la subida de video (`PUT /active-breaks/:breakId/video`) admite un cuerpo **binario** de hasta **50 MB**. |
| Números | Deben ser enteros donde se indica. La API convierte strings numéricos (`"5"` → `5`), pero enviad números reales. |

---

## 4. Formato estándar de respuesta

**Todas** las respuestas (incluidos errores, 404 de rutas inexistentes y 429) usan este formato. El código HTTP se mantiene (200, 201, 400, 401, 403, 404, 409, 429, 500).

### Éxito

```json
{
  "success": true,
  "message": "Meta creada exitosamente",
  "data": { "id": 1, "userId": 3, "targetBreaks": 10 }
}
```

- `data` es un objeto, un array o `null`.

### Error

```json
{
  "success": false,
  "message": "Datos inválidos",
  "errors": [
    "La duración debe estar entre 1 y 30 minutos",
    "La intensidad debe ser 'low', 'medium' o 'high'"
  ]
}
```

- `errors` es **siempre** un array de strings.
  - En errores de validación de formulario (`message: "Datos inválidos"`) trae **un mensaje por campo inválido** (se validan todos los campos a la vez, no se detiene en el primero).
  - En el resto de errores (reglas de negocio, permisos, 404…) viene **vacío** `[]` y la explicación está en `message`.

**Regla para la UI:** si `errors.length > 0`, mostrad la lista; si no, mostrad `message`.

### Tipos TypeScript

```ts
export interface ApiSuccess<T> {
  success: true;
  message: string;
  data: T;
}

export interface ApiFailure {
  success: false;
  message: string;
  errors: string[];
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;
```

---

## 5. Autenticación (JWT)

### 5.1 Flujo

1. `POST /api/login` con `{ email, password }` → `data.token`.
2. En **todas** las demás peticiones (salvo las públicas) enviar:

   ```
   Authorization: Bearer <token>
   ```

3. El token caduca a **1 hora**. **No hay refresh token**: al caducar, la API responde `401 "Token inválido o expirado"` y hay que volver a iniciar sesión.

### 5.2 Rutas públicas (sin token)

| Ruta | Uso |
| --- | --- |
| `POST /api/login` | Iniciar sesión |
| `POST /api/users` | Registro |
| `GET /api/health` | Estado de la API |
| `GET /api/docs`, `GET /api/docs.json` | Documentación |

Todas las demás requieren token.

### 5.3 Contenido del token

El JWT (HS256) lleva este *payload*, que el frontend puede leer decodificando la parte central del token (base64url) **sin verificar la firma** (la verifica el servidor):

```json
{
  "id": 3,
  "email": "ana.ruiz@example.com",
  "role": "user",
  "iat": 1764950400,
  "exp": 1764954000
}
```

| Campo | Tipo | Uso en el frontend |
| --- | --- | --- |
| `id` | number | Id del usuario logueado. **No hay endpoint `/me`**: usad este id para `GET /api/users/{id}`, `/reminders/user/{id}`, etc. |
| `email` | string | Email con el que inició sesión (puede quedar desactualizado si lo cambia; ver abajo). |
| `role` | string | Nombre del rol: `"user"`, `"admin"` u otro rol creado por un admin. **Solo `"admin"` tiene permisos especiales.** |
| `iat` | number | Emitido en (segundos Unix). |
| `exp` | number | Caduca en (segundos Unix). Úsalo para cerrar sesión automáticamente o avisar antes de que caduque. |

```ts
export interface AuthPayload {
  id: number;
  email: string;
  role: string; // 'user' | 'admin' | otros
  iat: number;
  exp: number;
}
```

> **Importante:** el token es una «foto» del momento del login. Si un admin cambia el rol del usuario, lo desactiva, o el usuario cambia su email, el token **sigue siendo válido con los datos antiguos hasta que caduque** (máx. 1 h). Tras cambiar el propio email o rol, conviene pedir un nuevo login o refrescar los datos con `GET /api/users/{id}`.

### 5.4 Errores de autenticación

| Situación | Código | `message` |
| --- | --- | --- |
| Falta la cabecera o no empieza por `Bearer ` | 401 | `Debes iniciar sesión: falta el token (Authorization: Bearer <token>)` |
| Token mal formado, firma inválida o caducado | 401 | `Token inválido o expirado` |
| Email/contraseña incorrectos, o cuenta desactivada | 401 | `Credenciales inválidas` (siempre el mismo mensaje, por seguridad) |
| Ruta solo para admin con token de no admin | 403 | `No tienes permisos para realizar esta acción` |
| Recurso de otro usuario | 403 | `No tienes permisos para acceder a este recurso` |

**Recomendación:** en un interceptor HTTP, ante cualquier `401` en una ruta protegida, borrad el token y redirigid al login. Un `403` **no** debe cerrar sesión.

### 5.5 Almacenamiento del token

La API no impone dónde guardarlo. Opciones:

- **Memoria + `sessionStorage`**: se pierde al cerrar la pestaña. Más seguro frente a robo persistente.
- **`localStorage`**: persiste entre pestañas y reinicios, pero cualquier XSS puede leerlo.

Como el token dura solo 1 h, `sessionStorage` suele ser suficiente. En cualquier caso: no lo pongáis nunca en la URL ni en logs.

---

## 6. Roles y permisos

### 6.1 Roles

- `user` y `admin` son **roles del sistema**: siempre existen, no se pueden renombrar ni desactivar.
- Un admin puede crear otros roles (p. ej. `wellness_manager`), pero **hoy los permisos solo distinguen `admin` / no admin**: cualquier rol distinto de `admin` se comporta como `user`.
- El registro siempre asigna el rol `user`. Solo un admin cambia el rol, el estado (`active`) o la organización de un usuario.

### 6.2 Matriz de permisos

«Dueño» = el usuario autenticado es el propietario del recurso (`token.id === recurso.userId`). Un admin puede hacer todo lo que puede el dueño, sobre cualquier usuario.

| Recurso | Público | Cualquier autenticado | Dueño o admin | Solo admin |
| --- | --- | --- | --- | --- |
| Usuarios | `POST /login`, `POST /users` | — | `GET`, `PUT`, `DELETE /users/:id` | `GET /users`, `GET /users/active`, `GET /users/email/:email`; cambiar `roleId`, `active` u `organizationId` |
| Roles | — | — | — | Todos (`/roles`) |
| Organizaciones | — | — | — | Todos (`/organizations`) |
| Categorías | — | `GET` (todos) | — | `POST`, `PUT`, `DELETE` |
| Pausas activas | — | `GET` (todos) | — | `POST`, `PUT`, `DELETE` |
| Videos de pausas | — | `GET /active-breaks/:breakId/video` | — | `PUT` (subir/reemplazar) y `DELETE` (retirar) `/active-breaks/:breakId/video` |
| Recordatorios | — | — | `POST`, `GET/PUT/DELETE /:id`, `GET /user/:userId` | `GET /reminders`, `GET /reminders/active` |
| Días de recordatorio | — | — | `POST`, `GET/DELETE /:id`, `GET /reminder/:reminderId` (según el dueño del recordatorio) | `GET /reminder-days` |
| Historial | — | — | `POST`, `GET/DELETE /:id`, `GET /user/:userId` | `GET /activity-history`, `GET /activity-history/break/:breakId` |
| Metas | — | — | `POST`, `GET/PUT/DELETE /:id`, `GET /user/:userId` | `GET /goals` |
| Health / Docs | `GET /health`, `/docs` | — | — | — |

### 6.3 Implicaciones para la UI

- Mostrad el menú de administración solo si `token.role === 'admin'`, pero recordad que **la seguridad real está en la API**: ocultar un botón no sustituye a la validación del servidor.
- En formularios de usuario normal, el `userId` que se envía en el cuerpo (`POST /reminders`, `/goals`, `/activity-history`) **debe ser el del token**; si no, `403`.
- Un usuario normal no puede ver la lista de organizaciones ni de roles: si la pantalla de perfil necesita el nombre de la organización, hoy **no hay forma** de obtenerlo siendo usuario normal (solo viene `organizationId`). Ver [14](#14-limitaciones-conocidas-y-cosas-que-la-api-no-hace).

### 6.4 Orden de comprobaciones en el servidor

Útil para entender qué error saldrá primero:

1. Ruta inexistente → `404 Ruta no encontrada`.
2. Límite de peticiones (solo rutas públicas) → `429`.
3. Token (`401`).
4. Rol admin, si la ruta lo exige (`403`).
5. Id de la URL (`400 ID inválido`).
6. En la mayoría de rutas «dueño o admin»: existencia del recurso (`404`) y luego propiedad (`403`). En `GET/PUT/DELETE /users/:id` es al revés: primero propiedad (`403`), luego existencia.
7. Validación del cuerpo (`400 Datos inválidos`).
8. Reglas de negocio (`400`, `404`, `409`).

---

## 7. Manejo de errores

### 7.1 Códigos HTTP

| Código | Significado en esta API | Qué hacer en la UI |
| --- | --- | --- |
| 200 | OK (lectura, actualización o borrado) | — |
| 201 | Creado | — |
| 400 | Datos inválidos, id inválido o regla de negocio rota (p. ej. «La meta no puede terminar en una fecha pasada») | Mostrar `errors` (o `message`) junto al formulario |
| 401 | Sin token, token inválido/caducado o credenciales incorrectas | Cerrar sesión y llevar al login (en `/login`: mostrar el mensaje) |
| 403 | Sin permisos | Mostrar aviso; no cerrar sesión |
| 404 | Recurso o ruta inexistente; también referencias a recursos inexistentes (p. ej. `categoryId` que no existe) | Mostrar «no encontrado» o el `message` |
| 409 | Conflicto con el estado actual: duplicados (email, NIT, nombre), límites (3 recordatorios), solapes de metas, borrados bloqueados | Mostrar `message` |
| 413 | Cuerpo mayor de 100 kb | Mostrar `message` |
| 429 | Demasiadas peticiones (login, registro, health, docs) | Mostrar `message` y bloquear el botón un rato |
| 500 | Error interno (sin detalles). También si falla la conexión con el bucket al subir o firmar un video | Mensaje genérico «Inténtalo más tarde» |
| 503 | Servicio externo no disponible: hoy solo el almacenamiento de videos sin configurar | Ocultar el reproductor y mostrar las instrucciones en texto |

### 7.2 Errores genéricos (cualquier endpoint)

| Código | `message` | Cuándo |
| --- | --- | --- |
| 400 | `ID inválido` / `ID de usuario inválido` / `ID de recordatorio inválido` / `ID de pausa inválido` | Id de la URL no es un entero positivo |
| 400 | `Datos inválidos` (+ `errors`) | Falla la validación del cuerpo o de la query |
| 400 | `Petición inválida: el cuerpo debe ser un JSON válido de máximo 100 kb` | JSON mal formado |
| 413 | `Petición inválida: el cuerpo debe ser un JSON válido de máximo 100 kb` | Cuerpo > 100 kb |
| 400 | `El registro hace referencia a datos inexistentes` | Violación de clave foránea en la BD (caso raro) |
| 409 | `El registro ya existe` | Violación de unicidad en la BD (p. ej. dos registros simultáneos con el mismo email) |
| 404 | `Ruta no encontrada` | La ruta o el método no existe |
| 500 | `Error interno del servidor` | Cualquier otro error |

Mensajes genéricos que pueden aparecer dentro de `errors`:

- `El campo X no está permitido` — se envió un campo no admitido.
- `El cuerpo de la petición debe ser un objeto JSON` — el cuerpo no es un objeto.
- `Debes enviar al menos un campo para actualizar` — `PUT` con `{}`.

> **Importante:** enviad siempre un cuerpo JSON (aunque sea `{}`) en `POST` y `PUT`. Un `POST` sin cuerpo puede acabar en `500`.

### 7.3 No dependáis del texto exacto

Los mensajes están pensados para mostrarse, **no para programar lógica** con ellos (pueden cambiar). Para decidir comportamiento usad el **código HTTP**. Ojo: el texto de los 404 varía según la capa (p. ej. `GET /users/99` → `Usuario no encontrado`, `PUT /users/99` → `El usuario no existe`).

---

## 8. Límites de peticiones (rate limiting)

Solo en rutas públicas, por IP y en memoria:

| Ruta | Límite | Ventana | Notas | `message` al superarlo |
| --- | --- | --- | --- | --- |
| `POST /api/login` | 10 intentos **fallidos** | 15 min | Los logins correctos (2xx) no cuentan; los `400` y `401` sí | `Demasiados intentos de inicio de sesión. Inténtalo de nuevo en 15 minutos` |
| `POST /api/users` | 20 registros | 1 hora | Cuentan todas las peticiones | `Demasiados registros desde esta IP. Inténtalo de nuevo más tarde` |
| `GET /api/health` | 300 | 15 min | | `Demasiadas peticiones. Inténtalo de nuevo más tarde` |
| `/api/docs*` | 300 | 15 min | | `Demasiadas peticiones a la documentación. Inténtalo de nuevo más tarde` |

- Respuesta: `429` con el formato estándar (`errors: []`).
- La API envía las cabeceras estándar `RateLimit` / `RateLimit-Policy` / `Retry-After`, pero **no son legibles desde JavaScript en el navegador** (CORS no las expone). No contéis con ellas: mostrad el mensaje y bloquead el botón.
- En desarrollo, si os bloqueáis probando el login, reiniciad el contenedor: `docker compose restart backend`.

---

## 9. Modelos de datos (TypeScript)

Tipos exactos de lo que devuelve la API en `data`. Copiadlos al proyecto (p. ej. `src/app/core/models/api.models.ts`).

```ts
// ---------- Enums ----------
export type HealthLevel = 'low' | 'medium' | 'high';
export type Intensity = 'low' | 'medium' | 'high';
export type Weekday =
  | 'monday' | 'tuesday' | 'wednesday' | 'thursday'
  | 'friday' | 'saturday' | 'sunday';
export type GoalStatus = 'in_progress' | 'completed' | 'expired';

export const WEEKDAYS: Weekday[] = [
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
];

// ---------- Users ----------
// Nunca incluye la contraseña
export interface User {
  id: number;
  name: string;
  email: string;            // siempre en minúsculas
  roleId: number;
  role: string;             // nombre del rol ('user', 'admin', ...), solo lectura
  healthLevel: HealthLevel;
  active: boolean;
  organizationId?: number;  // ausente si no pertenece a ninguna
}

export interface LoginResponse {
  token: string;
}

// ---------- Roles ----------
export interface Role {
  id: number;
  name: string;             // 'user', 'admin', 'wellness_manager', ...
  description?: string;
  active: boolean;
}

// ---------- Organizations ----------
export interface Organization {
  id: number;
  name: string;
  taxId: string;            // NIT: '900123456-8'
  sector?: string;
  active: boolean;
}

// ---------- Break categories ----------
export interface BreakCategory {
  id: number;
  name: string;
  description?: string;
  active: boolean;
}

// ---------- Active breaks ----------
export interface ActiveBreak {
  id: number;
  name: string;
  description?: string;
  durationMinutes: number;  // 1-30
  intensity: Intensity;
  categoryId: number;       // solo el id: el nombre se obtiene de /break-categories
  active: boolean;
  hasVideo: boolean;        // solo lectura: true si tiene video activo (pedirlo con GET /active-breaks/{id}/video)
}

// ---------- Break videos ----------
export type VideoMimeType = 'video/mp4' | 'video/webm';

export interface BreakVideo {
  id: number;
  breakId: number;
  mimeType: VideoMimeType;
  sizeBytes: number;        // máx. 52 428 800 (50 MB)
  active: boolean;          // siempre true en las respuestas
  uploadedAt: string;       // ISO 8601 UTC
  url: string;              // URL firmada del bucket privado (usar como src del <video>)
  expiresAt: string;        // ISO 8601 UTC: la URL deja de funcionar a esta hora (1 h)
}

// ---------- Reminders ----------
export interface Reminder {
  id: number;
  userId: number;
  frequencyMinutes: number; // 15-240
  startTime: string;        // 'HH:mm' (24 h)
  endTime: string;          // 'HH:mm' (24 h)
  active: boolean;
}

export interface ReminderDay {
  id: number;
  reminderId: number;
  weekday: Weekday;
}

// ---------- Activity history ----------
export interface ActivityRecord {
  id: number;
  userId: number;
  breakId: number;
  performedAt: string;      // ISO 8601 en UTC: '2026-12-05T15:30:00.000Z'
  completed: boolean;
  actualDurationMinutes: number;
}

// ---------- Goals ----------
export interface Goal {
  id: number;
  userId: number;
  targetBreaks: number;     // 1-50
  startDate: string;        // 'YYYY-MM-DD'
  endDate: string;          // 'YYYY-MM-DD'
  status: GoalStatus;       // calculado por el servidor
  active: boolean;
  completedBreaks: number;  // pausas completadas dentro del rango (calculado)
  progressPercentage: number; // 0-100, entero (calculado)
}

// ---------- Health ----------
export interface HealthStatus {
  status: 'ok';
}
```

### Cuerpos de petición

```ts
export interface LoginRequest { email: string; password: string; }

export interface RegisterRequest {
  name: string; email: string; password: string; healthLevel: HealthLevel;
}

export interface UserUpdateRequest {
  name?: string; email?: string; password?: string; healthLevel?: HealthLevel;
  roleId?: number; active?: boolean; organizationId?: number; // estos tres: solo admin
}

export interface RoleCreateRequest { name: string; description?: string; active?: boolean; }
export type RoleUpdateRequest = Partial<RoleCreateRequest>;

export interface OrganizationCreateRequest { name: string; taxId: string; sector?: string; active?: boolean; }
export type OrganizationUpdateRequest = Partial<OrganizationCreateRequest>;

export interface BreakCategoryCreateRequest { name: string; description?: string; active?: boolean; }
export type BreakCategoryUpdateRequest = Partial<BreakCategoryCreateRequest>;

export interface ActiveBreakCreateRequest {
  name: string; description?: string; durationMinutes: number;
  intensity: Intensity; categoryId: number; active?: boolean;
}
export type ActiveBreakUpdateRequest = Partial<ActiveBreakCreateRequest>;
// Subida de video: el cuerpo es el File/Blob tal cual (no JSON), con Content-Type 'video/mp4' o 'video/webm'

export interface CatalogFilters { categoryId?: number; intensity?: Intensity; maxDuration?: number; }

export interface ReminderCreateRequest {
  userId: number; frequencyMinutes: number; startTime: string; endTime: string; active?: boolean;
}
export type ReminderUpdateRequest = Partial<ReminderCreateRequest>;

export interface ReminderDaysCreateRequest { reminderId: number; weekdays: Weekday[]; }

export interface ActivityRecordCreateRequest {
  userId: number; breakId: number;
  performedAt?: string;     // 'YYYY-MM-DDTHH:mm' o 'YYYY-MM-DDTHH:mm:ss', hora local de Colombia, SIN 'Z'
  completed: boolean; actualDurationMinutes: number;
}

export interface GoalCreateRequest { userId: number; targetBreaks: number; startDate: string; endDate: string; }
export type GoalUpdateRequest = Partial<Omit<GoalCreateRequest, 'userId'>>;
```

---

## 10. Referencia de endpoints

Notación usada en cada endpoint:

- **Auth:** `Pública`, `Token` (cualquier autenticado), `Dueño o admin`, `Admin`.
- **Éxito:** código y `message` exacto de la respuesta correcta.
- **Errores específicos:** además de los genéricos de [7.2](#72-errores-genéricos-cualquier-endpoint) y [5.4](#54-errores-de-autenticación).
- Los ejemplos usan `http://localhost:3000` como base.

---

### 10.1 Health

#### `GET /api/health`

Comprueba que la API está levantada y conectada a la BD (el servidor no acepta peticiones hasta conectar con la BD).

- **Auth:** Pública (límite 300 / 15 min).
- **Éxito:** `200` — `La API está funcionando`

```json
{ "success": true, "message": "La API está funcionando", "data": { "status": "ok" } }
```

Útil para mostrar un aviso de «servidor no disponible» al arrancar la app.

---

### 10.2 Autenticación y usuarios

#### `POST /api/login` — Iniciar sesión

- **Auth:** Pública (límite 10 fallos / 15 min).
- **Cuerpo:**

| Campo | Tipo | Obligatorio | Reglas |
| --- | --- | --- | --- |
| `email` | string | Sí | Email válido, máx. 150. Se recorta y pasa a minúsculas. |
| `password` | string | Sí | 1–128 caracteres. |

Solo se admiten esos dos campos.

```json
{ "email": "ana.ruiz@example.com", "password": "Pausas2026" }
```

- **Éxito:** `200` — `Inicio de sesión exitoso`

```json
{
  "success": true,
  "message": "Inicio de sesión exitoso",
  "data": { "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." }
}
```

- **Errores específicos:**

| Código | `message` / `errors` |
| --- | --- |
| 400 | `Datos inválidos` + `email y password son obligatorios` / `email y password deben ser texto` / `El correo electrónico no es válido` / `Solo se permiten los campos email y password` |
| 401 | `Credenciales inválidas` (email inexistente, contraseña incorrecta **o cuenta desactivada**) |
| 429 | `Demasiados intentos de inicio de sesión. Inténtalo de nuevo en 15 minutos` |

> El login **no devuelve el usuario**: decodificad el token para obtener `id` y `role`, y si necesitáis nombre, `healthLevel`, etc., llamad a `GET /api/users/{id}`.

---

#### `POST /api/users` — Registro

- **Auth:** Pública (límite 20 / hora).
- **Cuerpo:**

| Campo | Tipo | Obligatorio | Reglas |
| --- | --- | --- | --- |
| `name` | string | Sí | 5–150 caracteres. Solo letras (con tildes y ñ) y **un** espacio entre palabras. Sin números ni signos. |
| `email` | string | Sí | Email válido, máx. 150. Se guarda en minúsculas. Único (sin distinguir mayúsculas). |
| `password` | string | Sí | 8–64 caracteres, al menos **una letra y un número**, **sin espacios**. |
| `healthLevel` | `'low' \| 'medium' \| 'high'` | Sí | Nivel de condición física/salud del usuario. |

**Prohibido** enviar `role`, `roleId`, `active` u `organizationId` (→ 400).

```json
{
  "name": "Ana Ruiz",
  "email": "ana.ruiz@example.com",
  "password": "Pausas2026",
  "healthLevel": "medium"
}
```

- **Éxito:** `201` — `Usuario creado exitosamente`

```json
{
  "success": true,
  "message": "Usuario creado exitosamente",
  "data": {
    "id": 3,
    "name": "Ana Ruiz",
    "email": "ana.ruiz@example.com",
    "roleId": 1,
    "role": "user",
    "healthLevel": "medium",
    "active": true
  }
}
```

- **Errores específicos:**

| Código | `message` / `errors` |
| --- | --- |
| 400 | `Datos inválidos` + uno o varios de: `El nombre es obligatorio`, `El nombre debe tener entre 5 y 150 caracteres`, `El nombre solo puede contener letras y espacios`, `El correo electrónico es obligatorio`, `El correo electrónico no es válido`, `El correo electrónico debe tener máximo 150 caracteres`, `La contraseña es obligatoria`, `La contraseña debe tener entre 8 y 64 caracteres`, `La contraseña debe tener al menos una letra y un número, sin espacios`, `healthLevel es obligatorio`, `healthLevel debe ser 'low', 'medium' o 'high'`, `El rol no se puede asignar al registrarse`, `El estado no se puede asignar al registrarse`, `La organización la asigna un administrador` |
| 409 | `El correo electrónico ya está registrado` |
| 429 | `Demasiados registros desde esta IP. Inténtalo de nuevo más tarde` |

> El registro **no inicia sesión**: tras el `201`, llamad a `POST /api/login` con las mismas credenciales.

---

#### `GET /api/users` — Listar todos los usuarios

- **Auth:** Admin.
- **Orden:** `id` ascendente. Incluye inactivos.
- **Éxito:** `200` — `Listado de usuarios` — `data: User[]`.

#### `GET /api/users/active` — Listar usuarios activos

- **Auth:** Admin.
- **Orden:** `id` ascendente.
- **Éxito:** `200` — `Listado de usuarios activos` — `data: User[]`.

#### `GET /api/users/email/:email` — Buscar por email

- **Auth:** Admin.
- **Parámetro:** `email` — codificadlo con `encodeURIComponent`. No distingue mayúsculas.
- **Éxito:** `200` — `Usuario encontrado` — `data: User`.
- **Errores:** `400 Datos inválidos` + `El correo electrónico no es válido`; `404 Usuario no encontrado`.

```
GET /api/users/email/ana.ruiz%40example.com
```

#### `GET /api/users/:id` — Obtener un usuario

- **Auth:** Dueño o admin (un usuario solo puede verse a sí mismo).
- **Éxito:** `200` — `Usuario encontrado` — `data: User`. Devuelve también usuarios desactivados (`active: false`).
- **Errores:** `400 ID inválido`; `403` si no es el propio usuario (incluso si el id no existe); `404 Usuario no encontrado`.

---

#### `PUT /api/users/:id` — Actualizar un usuario

- **Auth:** Dueño o admin.
- **Cuerpo** (todos opcionales, al menos uno):

| Campo | Tipo | Quién | Reglas |
| --- | --- | --- | --- |
| `name` | string | Dueño o admin | Igual que en el registro |
| `email` | string | Dueño o admin | Igual que en el registro; único |
| `password` | string | Dueño o admin | Igual que en el registro. **No se pide la contraseña actual.** |
| `healthLevel` | enum | Dueño o admin | `low` / `medium` / `high` |
| `roleId` | number | **Solo admin** | Id de un rol existente y activo |
| `active` | boolean | **Solo admin** | `false` desactiva, `true` reactiva |
| `organizationId` | number | **Solo admin** | Id de una organización existente y activa |

`role` (nombre) no se acepta: se cambia con `roleId`.

```json
{ "name": "Ana María Ruiz", "healthLevel": "high" }
```

- **Éxito:** `200` — `Usuario actualizado correctamente` — `data: User` (actualizado).
- **Errores específicos:**

| Código | `message` | Cuándo |
| --- | --- | --- |
| 400 | `Datos inválidos` + `errors` | Validación (mismos mensajes que el registro, más `roleId debe ser un número/entero/mayor a 0`, `organizationId ...`, `active debe ser true o false`, `El rol se cambia con roleId (consulta los ids en GET /roles)`) |
| 403 | `Solo un administrador puede cambiar el rol, el estado o la organización` | Un no admin envía `roleId`, `active` u `organizationId` |
| 404 | `El usuario no existe` | Admin sobre un id inexistente |
| 404 | `El rol no existe` | `roleId` inexistente |
| 400 | `El rol está inactivo` | `roleId` de un rol desactivado |
| 404 | `La organización no existe` | `organizationId` inexistente |
| 400 | `La organización está inactiva` | `organizationId` de una organización desactivada |
| 409 | `El correo electrónico ya está registrado` | El email pertenece a otro usuario |
| 409 | `Un administrador no puede desactivarse a sí mismo` | Admin envía `active: false` sobre sí mismo |
| 409 | `Debe quedar al menos un administrador activo` | Se quitaría el rol admin o se desactivaría al último admin activo |

Notas:

- No se puede **quitar** la organización de un usuario (no se acepta `null`); solo cambiarla por otra.
- Si el usuario cambia su propio email o un admin le cambia el rol, el token actual mantiene los valores antiguos hasta caducar.
- Recomendación de UX: para cambiar la contraseña, pedidla dos veces en el formulario (la API no lo hace).

---

#### `DELETE /api/users/:id` — Desactivar un usuario

Borrado **lógico**: pone `active: false`. El usuario ya no puede iniciar sesión (`401 Credenciales inválidas`), pero sus datos se conservan y un admin puede reactivarlo con `PUT { "active": true }`.

- **Auth:** Dueño o admin (un usuario puede darse de baja a sí mismo).
- **Éxito:** `200` — `Usuario eliminado correctamente` — `data: null`.
- **Errores:** `400 ID inválido`; `403`; `404 El usuario no existe`; `409 Un administrador no puede desactivarse a sí mismo`; `409 Debe quedar al menos un administrador activo`.

> Si el usuario se da de baja a sí mismo, cerrad la sesión en el frontend inmediatamente (su token seguiría funcionando hasta 1 h).

---

### 10.3 Roles

Todo el módulo es **solo admin**.

#### `POST /api/roles` — Crear rol

| Campo | Tipo | Obligatorio | Reglas |
| --- | --- | --- | --- |
| `name` | string | Sí | 3–40. Solo minúsculas sin tildes, palabras unidas por `_` (regex `^[a-z]+(?:_[a-z]+)*$`). Ej.: `wellness_manager`. Único (sin distinguir mayúsculas). |
| `description` | string | No | Máx. 255. Admite `""`. |
| `active` | boolean | No | Por defecto `true`. |

```json
{ "name": "wellness_manager", "description": "Responsable de bienestar" }
```

- **Éxito:** `201` — `Rol creado exitosamente` — `data: Role`.
- **Errores:** `400 Datos inválidos` (`El nombre es obligatorio`, `El nombre debe tener entre 3 y 40 caracteres`, `El nombre solo puede tener letras minúsculas sin tildes, separadas por guion bajo (ej. wellness_manager)`, `La descripción debe tener máximo 255 caracteres`); `409 Ya existe un rol con ese nombre`.

#### `GET /api/roles` — Listar todos

- Orden `id` ascendente, incluye inactivos. `200` — `Listado de roles` — `data: Role[]`.

#### `GET /api/roles/active` — Listar activos

- Orden `id` ascendente. `200` — `Listado de roles activos` — `data: Role[]`. **Usad este para el selector de rol** al editar un usuario.

#### `GET /api/roles/:id` — Obtener uno

- `200` — `Rol encontrado`; `404 Rol no encontrado`.

#### `PUT /api/roles/:id` — Actualizar

- Cuerpo: `name`, `description`, `active` (opcionales, al menos uno; mismas reglas).
- **Éxito:** `200` — `Rol actualizado correctamente` — `data: Role`.
- **Errores:**

| Código | `message` |
| --- | --- |
| 404 | `El rol no existe` |
| 409 | `El rol 'user' es del sistema: no se puede renombrar ni desactivar` (también `'admin'`). A los roles del sistema solo se les puede cambiar la descripción. |
| 409 | `Ya existe un rol con ese nombre` |
| 409 | `No se puede desactivar el rol: tiene N usuario(s) activo(s)` |

#### `DELETE /api/roles/:id` — Desactivar

Borrado lógico (`active: false`).

- **Éxito:** `200` — `Rol eliminado correctamente` — `data: null`.
- **Errores:** `404 El rol no existe`; `409 El rol 'admin' es del sistema: no se puede desactivar`; `409 No se puede desactivar el rol: tiene N usuario(s) activo(s)`.

---

### 10.4 Organizaciones

Todo el módulo es **solo admin**.

#### `POST /api/organizations` — Crear organización

| Campo | Tipo | Obligatorio | Reglas |
| --- | --- | --- | --- |
| `name` | string | Sí | 3–120. Letras, números, espacios y `. , & -`; debe empezar por letra o número. |
| `taxId` | string | Sí | NIT colombiano: **9 dígitos, guion y dígito de verificación** (`^\d{9}-\d$`). El dígito de verificación se comprueba con el algoritmo de la DIAN (ver [13.2](#132-nit-dígito-de-verificación)). Único. |
| `sector` | string | No | 3–80. Solo letras y espacios. |
| `active` | boolean | No | Por defecto `true`. |

```json
{ "name": "Acme Colombia S.A.S.", "taxId": "900123456-8", "sector": "Tecnologia" }
```

- **Éxito:** `201` — `Organización creada exitosamente` — `data: Organization`.
- **Errores:**

| Código | `message` / `errors` |
| --- | --- |
| 400 | `Datos inválidos` + `El nombre es obligatorio`, `El nombre debe tener entre 3 y 120 caracteres`, `El nombre solo puede contener letras, números, espacios y los signos . , & -`, `El NIT (taxId) es obligatorio`, `El NIT (taxId) debe tener 9 dígitos, un guion y el dígito de verificación (ej. 900123456-8)`, `El sector debe tener entre 3 y 80 caracteres`, `El sector solo puede contener letras y espacios` |
| 400 | `El dígito de verificación del NIT no es correcto` (con `errors: []`) |
| 409 | `Ya existe una organización con ese NIT` |

#### `GET /api/organizations` — Listar todas

- Orden `id` ascendente, incluye inactivas. `200` — `Listado de organizaciones`.

#### `GET /api/organizations/active` — Listar activas

- `200` — `Listado de organizaciones activas`. **Usad este para el selector de organización** al editar un usuario.

#### `GET /api/organizations/:id` — Obtener una

- `200` — `Organización encontrada`; `404 Organización no encontrada`.

#### `PUT /api/organizations/:id` — Actualizar

- Cuerpo: `name`, `taxId`, `sector`, `active` (opcionales, al menos uno).
- **Éxito:** `200` — `Organización actualizada correctamente`.
- **Errores:** `404 La organización no existe`; `400 El dígito de verificación del NIT no es correcto`; `409 Ya existe una organización con ese NIT`; `409 No se puede desactivar la organización: tiene N usuario(s) activo(s)`.

> El `sector` no se puede vaciar una vez puesto (no se acepta `""` ni `null`).

#### `DELETE /api/organizations/:id` — Desactivar

- **Éxito:** `200` — `Organización eliminada correctamente` — `data: null`.
- **Errores:** `404 La organización no existe`; `409 No se puede desactivar la organización: tiene N usuario(s) activo(s)` (primero hay que cambiar o desactivar a sus usuarios).

---

### 10.5 Categorías de pausas

Lectura: cualquier usuario autenticado. Escritura: admin.

#### `GET /api/break-categories` — Listar todas

- **Auth:** Token. Orden `id` ascendente, **incluye inactivas**.
- `200` — `Listado de categorías` — `data: BreakCategory[]`.

#### `GET /api/break-categories/active` — Listar activas

- **Auth:** Token. Orden `id` ascendente.
- `200` — `Listado de categorías activas`. **Usad este en las pantallas de usuario** (filtros del catálogo).

#### `GET /api/break-categories/:id` — Obtener una

- **Auth:** Token. `200` — `Categoría encontrada`; `404 Categoría no encontrada`.

#### `POST /api/break-categories` — Crear

- **Auth:** Admin.

| Campo | Tipo | Obligatorio | Reglas |
| --- | --- | --- | --- |
| `name` | string | Sí | 3–60. Solo letras (con tildes), espacios y guiones (`Respiración`, `Parte-superior`). Único sin distinguir mayúsculas. |
| `description` | string | No | Máx. 500. Admite `""`. |
| `active` | boolean | No | Por defecto `true`. |

```json
{ "name": "Espalda", "description": "Estiramientos para la zona lumbar" }
```

- **Éxito:** `201` — `Categoría creada exitosamente`.
- **Errores:** `400 Datos inválidos` (`El nombre debe tener entre 3 y 60 caracteres`, `El nombre solo puede contener letras, espacios y guiones`, `La descripción debe tener máximo 500 caracteres`); `409 Ya existe una categoría con ese nombre`.

#### `PUT /api/break-categories/:id` — Actualizar

- **Auth:** Admin. Cuerpo: `name`, `description`, `active` (al menos uno).
- **Éxito:** `200` — `Categoría actualizada correctamente`.
- **Errores:** `404 La categoría no existe`; `409 Ya existe una categoría con ese nombre`; `409 No se puede desactivar la categoría: tiene N pausa(s) activa(s)`.

#### `DELETE /api/break-categories/:id` — Desactivar

- **Auth:** Admin.
- **Éxito:** `200` — `Categoría eliminada correctamente` — `data: null`.
- **Errores:** `404 La categoría no existe`; `409 No se puede desactivar la categoría: tiene N pausa(s) activa(s)` (primero hay que desactivar o mover sus pausas).

---

### 10.6 Pausas activas (catálogo)

Lectura: cualquier usuario autenticado. Escritura: admin.

#### `GET /api/active-breaks/active` — Catálogo (solo activas) con filtros

- **Auth:** Token. **Endpoint principal para el usuario final.**
- **Query params** (todos opcionales, combinables con AND):

| Param | Tipo | Reglas | Efecto |
| --- | --- | --- | --- |
| `categoryId` | entero > 0 | | Solo pausas de esa categoría |
| `intensity` | `low` \| `medium` \| `high` | | Solo esa intensidad |
| `maxDuration` | entero 1–30 | | `durationMinutes <= maxDuration` |

Cualquier otro parámetro → `400` con `Filtro no permitido: <param>`.

```
GET /api/active-breaks/active?categoryId=3&intensity=low&maxDuration=5
```

- **Orden:** `id` ascendente.
- **Éxito:** `200` — `Catálogo de pausas activas` — `data: ActiveBreak[]` (puede ser `[]`). Cada pausa trae `hasVideo` para mostrar el icono de «ver video» sin pedir el video de cada una.

```json
{
  "success": true,
  "message": "Catálogo de pausas activas",
  "data": [
    {
      "id": 6,
      "name": "Elevación de talones",
      "description": "Subir y bajar los talones 20 veces",
      "durationMinutes": 3,
      "intensity": "low",
      "categoryId": 3,
      "active": true,
      "hasVideo": true
    }
  ]
}
```

- **Errores:** `400 Datos inválidos` + `categoryId debe ser un número`, `La intensidad debe ser 'low', 'medium' o 'high'`, `maxDuration debe estar entre 1 y 30`, `Filtro no permitido: x`.

> Con `HttpParams` de Angular, **no añadáis parámetros vacíos o `undefined`** (`?intensity=` daría error). Ver [Anexo A](#a5-servicio-de-catálogo-con-filtros).

#### `GET /api/active-breaks` — Listar todas (incluye inactivas)

- **Auth:** Token. Orden `id` ascendente. Sin filtros.
- `200` — `Listado de pausas activas`.
- Usadlo en administración y para **resolver nombres de pausas en el historial** (un registro puede apuntar a una pausa ya desactivada).

#### `GET /api/active-breaks/:id` — Obtener una

- **Auth:** Token. `200` — `Pausa activa encontrada`; `404 Pausa activa no encontrada`.

#### `POST /api/active-breaks` — Crear

- **Auth:** Admin.

| Campo | Tipo | Obligatorio | Reglas |
| --- | --- | --- | --- |
| `name` | string | Sí | 3–100. Letras, números, espacios y `. , ( ) -` (ej. `Regla 20-20-20`, `Estiramiento (brazos).`). |
| `description` | string | No | Máx. 1000. Admite `""`. |
| `durationMinutes` | entero | Sí | 1–30. |
| `intensity` | enum | Sí | `low` / `medium` / `high`. |
| `categoryId` | entero > 0 | Sí | Categoría existente **y activa**. |
| `active` | boolean | No | Por defecto `true`. |

```json
{
  "name": "Rotación de hombros",
  "description": "Girar los hombros hacia atrás 10 veces",
  "durationMinutes": 2,
  "intensity": "low",
  "categoryId": 1
}
```

- **Éxito:** `201` — `Pausa activa creada exitosamente` — `data: ActiveBreak`.
- **Errores:**

| Código | `message` / `errors` |
| --- | --- |
| 400 | `Datos inválidos` + `El nombre es obligatorio`, `El nombre debe tener entre 3 y 100 caracteres`, `El nombre solo puede contener letras, números, espacios y los signos . , ( ) -`, `La duración (durationMinutes) es obligatoria`, `La duración debe estar entre 1 y 30 minutos`, `La duración (durationMinutes) debe ser un número entero`, `La intensidad es obligatoria`, `La intensidad debe ser 'low', 'medium' o 'high'`, `La categoría (categoryId) es obligatoria`, `La descripción debe tener máximo 1000 caracteres` |
| 404 | `La categoría no existe` |
| 400 | `La categoría está inactiva` |

#### `PUT /api/active-breaks/:id` — Actualizar

- **Auth:** Admin. Cuerpo: cualquier campo de creación (al menos uno).
- Si cambia `categoryId`, o se reactiva (`active: true` sobre una pausa inactiva), la categoría debe existir y estar activa.
- **Éxito:** `200` — `Pausa activa actualizada correctamente`.
- **Errores:** `404 La pausa no existe`; `404 La categoría no existe`; `400 La categoría está inactiva`.

#### `DELETE /api/active-breaks/:id` — Desactivar

- **Auth:** Admin. Borrado lógico; el historial que la referencia se conserva, pero ya no se pueden registrar nuevas realizaciones de esa pausa.
- **Éxito:** `200` — `Pausa activa eliminada correctamente` — `data: null`.
- **Errores:** `404 La pausa no existe`.

> El video de una pausa se gestiona en sus propios endpoints: ver [10.11](#1011-videos-de-las-pausas). `POST` y `PUT /active-breaks` **no** aceptan `hasVideo` (es calculado).

---

### 10.7 Recordatorios

Un recordatorio dice **cada cuánto** (`frequencyMinutes`) y **entre qué horas** (`startTime`–`endTime`) avisar al usuario. Los **días** se configuran aparte ([10.8](#108-días-de-recordatorio)).

> **La API solo guarda la configuración: no envía notificaciones.** El frontend debe programar los avisos (ver [12.4](#124-programar-los-avisos-de-los-recordatorios-en-el-cliente)).

Reglas de negocio:

- Frecuencia entre **15 y 240** minutos.
- Horas en formato `HH:mm` de 24 h. `endTime` debe ser **posterior** a `startTime` (no se admiten rangos que crucen la medianoche, p. ej. 22:00–02:00).
- Máximo **3 recordatorios activos** por usuario (los inactivos no cuentan).
- El usuario debe existir y estar activo.

#### `POST /api/reminders` — Crear

- **Auth:** Dueño o admin (`userId` del cuerpo debe ser el del token, salvo admin).

| Campo | Tipo | Obligatorio | Reglas |
| --- | --- | --- | --- |
| `userId` | entero > 0 | Sí | Dueño del recordatorio |
| `frequencyMinutes` | entero | Sí | 15–240 |
| `startTime` | string | Sí | `HH:mm` (24 h), regex `^([01]\d\|2[0-3]):[0-5]\d$` |
| `endTime` | string | Sí | `HH:mm`, posterior a `startTime` |
| `active` | boolean | No | Por defecto `true` |

```json
{ "userId": 3, "frequencyMinutes": 60, "startTime": "08:00", "endTime": "17:00" }
```

- **Éxito:** `201` — `Recordatorio creado exitosamente`

```json
{
  "success": true,
  "message": "Recordatorio creado exitosamente",
  "data": {
    "id": 5,
    "userId": 3,
    "frequencyMinutes": 60,
    "startTime": "08:00",
    "endTime": "17:00",
    "active": true
  }
}
```

- **Errores:**

| Código | `message` / `errors` |
| --- | --- |
| 400 | `Datos inválidos` + `userId es obligatorio`, `La frecuencia (frequencyMinutes) es obligatoria`, `La frecuencia debe estar entre 15 y 240 minutos`, `La hora de inicio (startTime) es obligatoria`, `La hora de inicio (startTime) debe tener formato HH:mm de 24 horas`, `La hora de fin (endTime) ...` |
| 403 | `No tienes permisos para acceder a este recurso` (userId ajeno) |
| 404 | `El usuario no existe` |
| 400 | `El usuario está inactivo` |
| 400 | `La hora de fin debe ser posterior a la hora de inicio` |
| 409 | `Un usuario puede tener como máximo 3 recordatorios activos` |

#### `GET /api/reminders/user/:userId` — Recordatorios de un usuario

- **Auth:** Dueño o admin.
- **Orden:** `id` ascendente. **Incluye inactivos** (filtrad por `active` en la UI si hace falta).
- `200` — `Recordatorios del usuario` — `data: Reminder[]`.
- **Errores:** `400 ID de usuario inválido`; `403`; `404 El usuario no existe`.

#### `GET /api/reminders/:id` — Obtener uno

- **Auth:** Dueño o admin.
- `200` — `Recordatorio encontrado`; `404 Recordatorio no encontrado`; `403`.

#### `GET /api/reminders` — Todos (admin)

- Orden `id` ascendente. `200` — `Listado de recordatorios`.

#### `GET /api/reminders/active` — Todos los activos (admin)

- Orden `id` ascendente. `200` — `Listado de recordatorios activos`.

#### `PUT /api/reminders/:id` — Actualizar

- **Auth:** Dueño o admin.
- Cuerpo: `userId`, `frequencyMinutes`, `startTime`, `endTime`, `active` (al menos uno).
  - Si solo se envía una de las horas, se valida contra la otra ya guardada.
  - Reactivar (`active: true`) cuenta para el límite de 3.
  - Cambiar `userId` (mover el recordatorio a otro usuario) solo tiene sentido para un admin; un usuario solo puede indicar su propio id.

```json
{ "frequencyMinutes": 45, "endTime": "18:00" }
```

- **Éxito:** `200` — `Recordatorio actualizado correctamente` — `data: Reminder`.
- **Errores:** `404 Recordatorio no encontrado`; `403`; `400 La hora de fin debe ser posterior a la hora de inicio`; `400 La frecuencia debe estar entre 15 y 240 minutos`; `404 El usuario no existe` / `400 El usuario está inactivo` (al mover); `409 Un usuario puede tener como máximo 3 recordatorios activos`.

> Para «pausar» un recordatorio sin perderlo, usad `PUT { "active": false }` (y `true` para reanudarlo).

#### `DELETE /api/reminders/:id` — Desactivar

- **Auth:** Dueño o admin. Borrado **lógico** (equivale a `active: false`); sus días **no** se borran.
- `200` — `Recordatorio eliminado correctamente` — `data: null`.
- **Errores:** `404 Recordatorio no encontrado`; `403`.

---

### 10.8 Días de recordatorio

Días de la semana en que aplica un recordatorio. El permiso depende del **dueño del recordatorio padre**.

- Valores: `monday`, `tuesday`, `wednesday`, `thursday`, `friday`, `saturday`, `sunday`.
- Un recordatorio no puede repetir un día.
- **No hay `PUT`**: para cambiar los días, borrad los que sobran y cread los nuevos (ver [12.3](#123-crear-o-editar-un-recordatorio-con-sus-días)).
- Borrado **físico**.

#### `POST /api/reminder-days` — Añadir días (en bloque)

- **Auth:** Dueño del recordatorio o admin.

| Campo | Tipo | Obligatorio | Reglas |
| --- | --- | --- | --- |
| `reminderId` | entero > 0 | Sí | Recordatorio existente |
| `weekdays` | `Weekday[]` | Sí | Al menos 1. Sin repetidos ni días ya guardados. |

```json
{ "reminderId": 5, "weekdays": ["monday", "wednesday", "friday"] }
```

- **Éxito:** `201` — `Días del recordatorio creados correctamente` — `data: ReminderDay[]` (**array** con los días creados, en el orden enviado).

```json
{
  "success": true,
  "message": "Días del recordatorio creados correctamente",
  "data": [
    { "id": 11, "reminderId": 5, "weekday": "monday" },
    { "id": 12, "reminderId": 5, "weekday": "wednesday" },
    { "id": 13, "reminderId": 5, "weekday": "friday" }
  ]
}
```

- **Errores:**

| Código | `message` / `errors` |
| --- | --- |
| 400 | `Datos inválidos` + `reminderId es obligatorio`, `weekdays es obligatorio`, `weekdays debe ser una lista`, `weekdays no puede estar vacío`, `Los días válidos son: monday, tuesday, wednesday, thursday, friday, saturday, sunday` |
| 404 | `Recordatorio no encontrado` |
| 403 | `No tienes permisos para acceder a este recurso` |
| 400 | `No se pueden repetir días en la misma petición` |
| 409 | `El recordatorio ya tiene los días: monday, friday` (si alguno ya existe, **no se crea ninguno**) |

#### `GET /api/reminder-days/reminder/:reminderId` — Días de un recordatorio

- **Auth:** Dueño del recordatorio o admin.
- **Orden:** `id` ascendente (orden de creación, **no** de la semana). Ordenad en la UI con el índice de `WEEKDAYS`.
- `200` — `Días del recordatorio` — `data: ReminderDay[]`.
- **Errores:** `400 ID de recordatorio inválido`; `404 Recordatorio no encontrado`; `403`.

#### `GET /api/reminder-days/:id` — Obtener uno

- `200` — `Día de recordatorio encontrado`; `404 Día de recordatorio no encontrado`; `403`.

#### `GET /api/reminder-days` — Todos (admin)

- Orden `id` ascendente. `200` — `Listado de días de recordatorio`.

#### `DELETE /api/reminder-days/:id` — Quitar un día

- **Auth:** Dueño del recordatorio o admin. Borrado físico.
- `200` — `Día de recordatorio eliminado correctamente` — `data: null`.
- **Errores:** `404 Día de recordatorio no encontrado`; `403`.

---

### 10.9 Historial de actividad

Cada registro es una pausa que el usuario hizo (o empezó y no completó). Es la base del progreso de las metas: **crear o borrar un registro recalcula automáticamente las metas del usuario**.

Reglas de negocio:

- El usuario debe existir y estar activo; la pausa debe existir y estar **activa**.
- `performedAt` no puede ser futuro (tolerancia de 1 minuto por desfase de reloj). Si se omite, el servidor usa la fecha y hora actuales.
- `actualDurationMinutes` (0–60) no puede superar la duración de la pausa **+ 5 minutos**. Ej.: pausa de 3 min → máximo 8.
- Si `completed` es `false`, `actualDurationMinutes` debe ser `0`.
- Solo los registros con `completed: true` cuentan para las metas.
- **No hay `PUT`**: un registro erróneo se borra y se vuelve a crear.

#### `POST /api/activity-history` — Registrar una pausa

- **Auth:** Dueño o admin (`userId` del cuerpo debe ser el del token, salvo admin).

| Campo | Tipo | Obligatorio | Reglas |
| --- | --- | --- | --- |
| `userId` | entero > 0 | Sí | |
| `breakId` | entero > 0 | Sí | Pausa activa existente |
| `performedAt` | string | No | `YYYY-MM-DDTHH:mm` o `YYYY-MM-DDTHH:mm:ss`, **hora local de Colombia, sin `Z`, sin offset y sin milisegundos**. Fecha real (no `2026-02-30`). Ver [11](#11-fechas-horas-y-zona-horaria). |
| `completed` | boolean | Sí | |
| `actualDurationMinutes` | entero | Sí | 0–60, y ≤ duración de la pausa + 5 |

```json
{ "userId": 3, "breakId": 1, "completed": true, "actualDurationMinutes": 3 }
```

Con fecha explícita:

```json
{ "userId": 3, "breakId": 5, "performedAt": "2026-12-05T10:30", "completed": false, "actualDurationMinutes": 0 }
```

- **Éxito:** `201` — `Pausa registrada en el historial`

```json
{
  "success": true,
  "message": "Pausa registrada en el historial",
  "data": {
    "id": 21,
    "userId": 3,
    "breakId": 5,
    "performedAt": "2026-12-05T15:30:00.000Z",
    "completed": false,
    "actualDurationMinutes": 0
  }
}
```

> Fijaos: se envió `10:30` (hora de Colombia) y la respuesta trae `15:30:00.000Z` (el mismo instante en UTC). Mostradlo con `new Date(performedAt)` / el pipe `date` de Angular y se verá en la hora local del navegador.

- **Errores:**

| Código | `message` / `errors` |
| --- | --- |
| 400 | `Datos inválidos` + `userId es obligatorio`, `breakId es obligatorio`, `performedAt debe tener formato YYYY-MM-DDTHH:mm`, `performedAt no es una fecha válida`, `completed es obligatorio`, `completed debe ser true o false`, `La duración real (actualDurationMinutes) es obligatoria`, `La duración real no puede ser negativa`, `La duración real debe ser como máximo 60 minutos` |
| 403 | `No tienes permisos para acceder a este recurso` |
| 404 | `El usuario no existe` |
| 400 | `El usuario está inactivo` |
| 404 | `La pausa activa no existe` |
| 400 | `La pausa activa está inactiva` |
| 400 | `No se aceptan registros con fecha futura` |
| 400 | `La duración real excede el tiempo permitido para esta pausa` |
| 400 | `No puede haber duración si la pausa no se completó` |

> Tras registrar una pausa, si la pantalla muestra metas, **volved a pedirlas** (`GET /api/goals/user/{id}`): su progreso y estado pueden haber cambiado.

#### `GET /api/activity-history/user/:userId` — Historial de un usuario

- **Auth:** Dueño o admin.
- **Orden:** `performedAt` **descendente** (lo más reciente primero).
- `200` — `Historial del usuario` — `data: ActivityRecord[]`.
- **Errores:** `400 ID de usuario inválido`; `403`; `404 El usuario no existe`.
- Solo trae `breakId`: para mostrar nombre/categoría, cruzad con `GET /api/active-breaks` (todas, incluidas las inactivas).

#### `GET /api/activity-history/:id` — Obtener un registro

- **Auth:** Dueño o admin. `200` — `Registro encontrado`; `404 Registro no encontrado`; `403`.

#### `GET /api/activity-history` — Todo el historial (admin)

- Orden `id` ascendente. `200` — `Historial de actividad`.

#### `GET /api/activity-history/break/:breakId` — Historial de una pausa (admin)

- Orden `performedAt` descendente. `200` — `Historial de la pausa`.
- **Errores:** `400 ID de pausa inválido`; `404 La pausa no existe`.

#### `DELETE /api/activity-history/:id` — Borrar un registro

- **Auth:** Dueño o admin. Borrado **físico**; recalcula las metas del usuario.
- `200` — `Registro eliminado correctamente` — `data: null`.
- **Errores:** `404 Registro no encontrado`; `403`.

---

### 10.10 Metas semanales

Una meta es «hacer `targetBreaks` pausas completadas entre `startDate` y `endDate`» (ambos incluidos).

Reglas de negocio:

- `targetBreaks`: 1–50.
- `endDate >= startDate`.
- Duración máxima **7 días** contando ambos extremos (p. ej. lunes 1 → domingo 7 es válido; lunes 1 → lunes 8 no).
- `endDate` no puede ser anterior a **hoy** (fecha del servidor, zona `America/Bogota`). `startDate` sí puede estar en el pasado.
- Un usuario no puede tener **dos metas activas que se solapen** en fechas (incluye metas activas ya cumplidas o vencidas).
- El usuario debe existir y estar activo.

**Campos calculados por el servidor** (no se envían):

| Campo | Cálculo |
| --- | --- |
| `completedBreaks` | Nº de registros del historial del usuario con `completed: true` y `performedAt` entre `startDate 00:00` y `endDate 23:59:59` (hora de Colombia). |
| `progressPercentage` | `min(100, round(completedBreaks / targetBreaks * 100))`. |
| `status` | `completed` si `completedBreaks >= targetBreaks`; si no, `expired` si `endDate < hoy`; si no, `in_progress`. |

El estado se recalcula **en cada lectura** y cada vez que cambia el historial, así que siempre viene actualizado. Una meta cumplida **sigue como `completed`** aunque luego pase la fecha; pero si se borra historial y deja de llegar al objetivo, puede volver a `in_progress` o `expired`.

#### `POST /api/goals` — Crear meta

- **Auth:** Dueño o admin.

| Campo | Tipo | Obligatorio | Reglas |
| --- | --- | --- | --- |
| `userId` | entero > 0 | Sí | |
| `targetBreaks` | entero | Sí | 1–50 |
| `startDate` | string | Sí | `YYYY-MM-DD`, fecha real |
| `endDate` | string | Sí | `YYYY-MM-DD`, ≥ `startDate`, ≤ `startDate + 6 días`, ≥ hoy |

```json
{ "userId": 3, "targetBreaks": 10, "startDate": "2026-12-07", "endDate": "2026-12-13" }
```

- **Éxito:** `201` — `Meta creada exitosamente`

```json
{
  "success": true,
  "message": "Meta creada exitosamente",
  "data": {
    "id": 4,
    "userId": 3,
    "targetBreaks": 10,
    "startDate": "2026-12-07",
    "endDate": "2026-12-13",
    "status": "in_progress",
    "active": true,
    "completedBreaks": 0,
    "progressPercentage": 0
  }
}
```

> Si el rango incluye días pasados con pausas ya registradas, la meta puede nacer con progreso, o incluso `completed`.

- **Errores:**

| Código | `message` / `errors` |
| --- | --- |
| 400 | `Datos inválidos` + `userId es obligatorio`, `targetBreaks es obligatorio`, `targetBreaks debe ser al menos 1`, `targetBreaks debe ser como máximo 50`, `La fecha de inicio (startDate) es obligatoria`, `La fecha de inicio (startDate) debe tener formato YYYY-MM-DD`, `La fecha de inicio (startDate) no es una fecha válida`, `La fecha de fin (endDate) ...` |
| 403 | `No tienes permisos para acceder a este recurso` |
| 404 | `El usuario no existe` |
| 400 | `El usuario está inactivo` |
| 400 | `La fecha de fin debe ser igual o posterior a la fecha de inicio` |
| 400 | `Una meta semanal dura como máximo 7 días` |
| 400 | `La meta no puede terminar en una fecha pasada` |
| 409 | `Ya tienes una meta activa entre 2026-12-07 y 2026-12-13` |

#### `GET /api/goals/user/:userId` — Metas de un usuario

- **Auth:** Dueño o admin.
- **Orden:** `startDate` **descendente** (la más reciente primero). **Incluye metas eliminadas** (`active: false`): filtradlas en la UI.
- `200` — `Metas del usuario` — `data: Goal[]`.
- **Errores:** `400 ID de usuario inválido`; `403`; `404 El usuario no existe`.

#### `GET /api/goals/:id` — Obtener una

- **Auth:** Dueño o admin. `200` — `Meta encontrada`; `404 Meta no encontrada`; `403`.

#### `GET /api/goals` — Todas (admin)

- Orden `id` ascendente. `200` — `Listado de metas`.

#### `PUT /api/goals/:id` — Modificar

- **Auth:** Dueño o admin.
- Cuerpo: `targetBreaks`, `startDate`, `endDate` (al menos uno). **No** se aceptan `userId`, `status` ni `active` (→ `400 El campo status no está permitido`).
- Solo se pueden modificar metas **activas** y **en curso** (`in_progress`).
- Si cambian las fechas, se vuelven a aplicar todas las reglas de fechas y de solape.
- **Éxito:** `200` — `Meta actualizada correctamente` — `data: Goal` (con el progreso recalculado; bajar `targetBreaks` puede dejarla `completed`).
- **Errores:**

| Código | `message` |
| --- | --- |
| 404 | `Meta no encontrada` / `La meta no existe` (también si está eliminada) |
| 403 | `No tienes permisos para acceder a este recurso` |
| 409 | `Solo se pueden modificar metas en curso; esta meta está cumplida` (o `vencida`) |
| 400 | Reglas de fechas (igual que al crear) |
| 409 | `Ya tienes una meta activa entre ... y ...` |

> En la UI: deshabilitad «Editar» cuando `status !== 'in_progress'` o `active === false`.

#### `DELETE /api/goals/:id` — Eliminar meta

- **Auth:** Dueño o admin. Borrado **lógico** (`active: false`); no se puede reactivar. Una meta eliminada deja de bloquear solapes, así que se puede crear otra en las mismas fechas.
- `200` — `Meta eliminada correctamente` — `data: null`.
- **Errores:** `404 Meta no encontrada`; `403`.

---

### 10.11 Videos de las pausas

Cada pausa activa puede tener **un video demostrativo** para que el usuario vea cómo hacer el ejercicio.

Cómo funciona:

- El archivo se guarda en un **bucket privado** de Supabase Storage (API compatible con S3). La base de datos solo guarda la referencia (ruta en el bucket, tipo, tamaño y fecha).
- El frontend **nunca** accede al bucket directamente ni conoce la ruta del archivo: pide `GET /api/active-breaks/{breakId}/video` y recibe una **URL firmada** temporal (1 hora) para usar como `src` del `<video>`.
- Solo el **admin** sube, reemplaza o retira videos.

Reglas de negocio:

| Regla | Detalle |
| --- | --- |
| Formatos | Solo **MP4** (`video/mp4`) o **WebM** (`video/webm`). |
| Tamaño | Máximo **50 MB** (52 428 800 bytes). |
| Tipo real | Se comprueba por el **contenido** del archivo (cabecera binaria), no solo por el `Content-Type`: un `.mov` renombrado a `.mp4` se rechaza. Además, el `Content-Type` enviado debe coincidir con el contenido. |
| Un video activo por pausa | Subir otro **reemplaza** al anterior: el anterior se desactiva y su archivo se **borra** del bucket. |
| Retirar | Borrado **lógico** del registro; la pausa sigue en el catálogo, ahora con `hasVideo: false`. |
| Nombre del archivo | Lo genera el servidor (`breaks/{breakId}/{uuid}.mp4`); el nombre original se ignora. |
| Pausa | Debe existir (puede estar inactiva). |
| Almacenamiento sin configurar | `503 El almacenamiento de videos no está configurado en el servidor` al subir, o al obtener un video que ya existía. |

#### `PUT /api/active-breaks/:breakId/video` — Subir o reemplazar el video

- **Auth:** Admin.
- **Cuerpo:** el archivo en **binario crudo** (no `multipart/form-data`, no JSON, no base64).
- **Cabeceras:**

| Cabecera | Valor |
| --- | --- |
| `Authorization` | `Bearer <token>` |
| `Content-Type` | `video/mp4` o `video/webm` (el `File.type` del input) |

```bash
curl -X PUT http://localhost:3000/api/active-breaks/1/video \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: video/mp4" \
  --data-binary @giro-de-cuello.mp4
```

En Angular: `this.http.put(url, file, { headers: { 'Content-Type': file.type } })` (ver [A.8](#a8-servicio-de-videos)).

- **Éxito:** `201` — `Video de la pausa guardado correctamente` — `data: BreakVideo` (el nuevo video con su URL firmada, listo para previsualizar).

```json
{
  "success": true,
  "message": "Video de la pausa guardado correctamente",
  "data": {
    "id": 3,
    "breakId": 1,
    "mimeType": "video/mp4",
    "sizeBytes": 8421376,
    "active": true,
    "uploadedAt": "2026-12-05T15:42:10.123Z",
    "url": "https://<proyecto>.supabase.co/storage/v1/s3/<bucket>/breaks/1/0b7c...e2.mp4?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Expires=3600&...",
    "expiresAt": "2026-12-05T16:42:10.456Z"
  }
}
```

- **Errores:**

| Código | `message` | Cuándo |
| --- | --- | --- |
| 400 | `ID de pausa inválido` | `:breakId` no es entero positivo |
| 400 | `Debes enviar el archivo del video en el cuerpo de la petición` | Cuerpo vacío, o enviado como JSON |
| 400 | `El video debe pesar como máximo 50 MB` | Archivo de más de 50 MB |
| 400 | `Formato no permitido: el video debe ser MP4 (video/mp4) o WebM (video/webm)` | `Content-Type` distinto (incluido `multipart/form-data`) |
| 400 | `El archivo no es un video MP4 o WebM válido` | El contenido no es MP4/WebM |
| 400 | `El contenido del archivo es video/webm, pero se declaró video/mp4` | `Content-Type` y contenido no coinciden |
| 401 / 403 | Ver [5.4](#54-errores-de-autenticación) | Sin token / no admin |
| 404 | `La pausa no existe` | |
| 409 | `El registro ya existe` | Dos subidas simultáneas para la misma pausa (caso raro) |
| 503 | `El almacenamiento de videos no está configurado en el servidor` | Faltan las variables `S3_*` |
| 500 | `Error interno del servidor` | Falló la conexión con el bucket |

> En `errors` estos errores vienen vacíos: mostrad `message`.

#### `GET /api/active-breaks/:breakId/video` — Obtener el video (URL firmada)

- **Auth:** Token (cualquier usuario autenticado).
- **Éxito:** `200` — `Video de la pausa` — `data: BreakVideo` (mismo formato que arriba).
- Cada llamada genera una **URL nueva** que vence a la hora (`expiresAt`).
- **Errores:** `400 ID de pausa inválido`; `401`; `404 La pausa no existe`; `404 La pausa no tiene video`; `503 El almacenamiento de videos no está configurado en el servidor` (solo si la pausa tiene video y el servidor perdió la configuración S3).

> Llamad a este endpoint **solo cuando el usuario abre el detalle o pulsa «Ver video»**, no al listar el catálogo (para eso está `hasVideo`).

#### `DELETE /api/active-breaks/:breakId/video` — Retirar el video

- **Auth:** Admin. Borrado lógico del registro (el archivo se conserva en el bucket). La pausa sigue disponible, con `hasVideo: false`.
- **Éxito:** `200` — `Video de la pausa retirado correctamente` — `data: null`.
- **Errores:** `400 ID de pausa inválido`; `401`; `403`; `404 La pausa no existe`; `404 La pausa no tiene video`.

---

## 11. Fechas, horas y zona horaria

El servidor trabaja en la zona **`America/Bogota` (UTC−5, sin horario de verano)**.

| Dato | Formato que se ENVÍA | Formato que se RECIBE | Notas |
| --- | --- | --- | --- |
| `startTime`, `endTime` (recordatorios) | `"HH:mm"` 24 h (`"08:00"`, `"17:30"`) | `"HH:mm"` | Hora «de reloj», sin zona. No enviar segundos. |
| `startDate`, `endDate` (metas) | `"YYYY-MM-DD"` | `"YYYY-MM-DD"` | Fecha de calendario sin hora. **No uséis `toISOString()`** para generarla (puede cambiar de día por la conversión a UTC). |
| `performedAt` (historial) | `"YYYY-MM-DDTHH:mm"` o con `:ss`, **hora local de Colombia, sin `Z` ni offset ni milisegundos** | ISO 8601 UTC `"2026-12-05T15:30:00.000Z"` | `toISOString()` **falla** la validación (lleva `.000Z`). Lo más simple: no enviarlo y dejar que el servidor ponga la hora actual. |
| «Hoy» (metas) | — | — | Se calcula con la fecha del servidor en Bogotá. |
| `uploadedAt`, `expiresAt` (videos) | — | ISO 8601 UTC | Comparad `expiresAt` con `Date.now()` para saber si hay que pedir otra URL. |

Funciones auxiliares recomendadas:

```ts
const pad = (n: number) => String(n).padStart(2, '0');

/** Fecha local del navegador en 'YYYY-MM-DD' (para metas). */
export function toDateString(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * 'YYYY-MM-DDTHH:mm' en hora de Colombia (para performedAt),
 * independiente de la zona horaria del navegador.
 */
export function toBogotaDateTime(d: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find(p => p.type === t)!.value;
  const hour = get('hour') === '24' ? '00' : get('hour');
  return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}`;
}

/** Lunes y domingo de la semana de una fecha (para proponer una meta semanal). */
export function currentWeek(d = new Date()): { startDate: string; endDate: string } {
  const day = (d.getDay() + 6) % 7; // 0 = lunes
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - day);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  return { startDate: toDateString(monday), endDate: toDateString(sunday) };
}
```

> Si los usuarios están todos en Colombia, la hora local del navegador coincide con la del servidor y basta `toDateString`. Si puede haber usuarios en otra zona, usad `toBogotaDateTime` para `performedAt` y tened en cuenta que «hoy» para las metas es el día de Bogotá.

---

## 12. Flujos de pantalla recomendados

### 12.1 Registro → login → sesión

```
[Registro] POST /users ──201──> [auto-login] POST /login ──200──> guardar token
                                                                    │
                          decodificar token → { id, role, exp } ────┘
                                                                    │
                          GET /users/{id} → nombre, healthLevel ────┘
                                                                    │
                          role === 'admin' ? menú admin : menú usuario
```

- Programad un temporizador con `exp` para cerrar sesión (o avisar 5 min antes).
- Ante `401` en cualquier petición protegida → logout + redirección a `/login`.

### 12.2 Catálogo de pausas

1. `GET /api/break-categories/active` → chips/pestañas de categoría.
2. `GET /api/active-breaks/active?categoryId=&intensity=&maxDuration=` → tarjetas.
3. Cruzad `categoryId` con las categorías para mostrar el nombre (un `Map<number, BreakCategory>`).
4. Si `hasVideo` es `true`, mostrad un icono o botón «Ver video» en la tarjeta.
5. Sugerencia: preseleccionar `intensity` según `user.healthLevel` (`low` → `low`, etc.). Es una decisión de UX, la API no lo hace.

### 12.3 Crear o editar un recordatorio con sus días

**Crear:**

1. `POST /api/reminders` → `reminder.id`.
2. `POST /api/reminder-days` con `{ reminderId, weekdays: [...] }`.
3. Si el paso 2 falla, el recordatorio ya existe: mostrad el error y permitid reintentar solo los días (o borradlo con `DELETE /reminders/{id}`).

**Editar días** (no hay `PUT`):

1. `GET /api/reminder-days/reminder/{id}` → días actuales.
2. Calculad la diferencia con la selección del usuario:
   - `toRemove` = actuales que ya no están → `DELETE /api/reminder-days/{dayId}` por cada uno.
   - `toAdd` = seleccionados que no estaban → un único `POST /api/reminder-days`.
3. Haced primero los `DELETE` y después el `POST`.

**Límite de 3 activos:** antes de mostrar «Nuevo recordatorio», contad los `active` de `GET /reminders/user/{id}` y deshabilitad el botón si hay 3 (la API igualmente devolverá `409`).

### 12.4 Programar los avisos de los recordatorios en el cliente

La API no envía push ni emails. Propuesta de algoritmo (decisión del equipo de frontend):

```ts
// Para cada recordatorio activo cuyo conjunto de días incluye hoy:
// avisar en startTime, startTime + f, startTime + 2f, ... mientras sea < endTime.
function todaysAlerts(reminder: Reminder, days: ReminderDay[], now = new Date()): Date[] {
  const todayKey = WEEKDAYS[(now.getDay() + 6) % 7];
  if (!reminder.active || !days.some(d => d.weekday === todayKey)) return [];
  const [sh, sm] = reminder.startTime.split(':').map(Number);
  const [eh, em] = reminder.endTime.split(':').map(Number);
  const start = sh * 60 + sm, end = eh * 60 + em;
  const alerts: Date[] = [];
  for (let m = start; m < end; m += reminder.frequencyMinutes) {
    alerts.push(new Date(now.getFullYear(), now.getMonth(), now.getDate(), Math.floor(m / 60), m % 60));
  }
  return alerts.filter(a => a > now);
}
```

- Un recordatorio activo **sin días** no tiene definido cuándo aplica: decidid si se trata como «todos los días» o «ningún día» y mostradlo en la UI (recomendado: obligar a elegir al menos un día al crearlo).
- Con la API de `Notification` del navegador o un Service Worker podéis mostrar el aviso; al pulsarlo, llevad al catálogo o directamente a registrar la pausa.

### 12.5 Registrar una pausa realizada

1. El usuario elige una pausa del catálogo; en el detalle puede ver el video ([12.8](#128-reproducir-el-video-de-una-pausa)) y pulsa «Empezar» → temporizador en el cliente. El video puede seguir visible durante el ejercicio.
2. Al terminar: `POST /api/activity-history` con `completed: true` y `actualDurationMinutes` = minutos reales (redondeados, máximo duración + 5).
3. Si abandona: `completed: false` y `actualDurationMinutes: 0`.
4. Refrescad las metas (`GET /api/goals/user/{id}`).

### 12.6 Panel de metas

1. `GET /api/goals/user/{id}` → filtrad `active === true`.
2. Meta actual = la que contiene hoy (`startDate <= hoy <= endDate`); barra con `progressPercentage` y texto `completedBreaks / targetBreaks`.
3. Si no hay meta actual, proponed crear una con `currentWeek()` (ajustando `startDate` para que no solape con otra activa).
4. Badges de estado: `in_progress` → «En curso», `completed` → «Cumplida», `expired` → «Vencida».

### 12.7 Pantallas de administración

| Pantalla | Endpoints |
| --- | --- |
| Usuarios | `GET /users`, `GET /users/email/:email`, `PUT /users/:id` (`roleId`, `active`, `organizationId`), `DELETE /users/:id`. Selectores con `GET /roles/active` y `GET /organizations/active`. |
| Roles | CRUD `/roles`. Bloquead renombrar/desactivar `user` y `admin`. |
| Organizaciones | CRUD `/organizations`. Validad el NIT en el cliente ([13.2](#132-nit-dígito-de-verificación)). |
| Catálogo | CRUD `/break-categories` y `/active-breaks` (usad los listados completos, que incluyen inactivos, y un toggle de `active`). En el formulario de pausa, sección de video: `PUT`/`DELETE /active-breaks/:id/video` ([12.9](#129-subir-reemplazar-o-retirar-un-video-admin)). |
| Supervisión | `GET /reminders`, `/reminders/active`, `/reminder-days`, `/activity-history`, `/activity-history/break/:id`, `/goals`. |

### 12.8 Reproducir el video de una pausa

Requisitos acordados en el acta (HU34):

1. **Cuándo cargarlo:** al abrir el detalle de la pausa (o al pulsar «Ver video»), si `hasVideo === true`, llamad a `GET /api/active-breaks/{id}/video`. **No** pidáis videos al listar el catálogo.
2. **Reproductor:** `<video>` nativo con `controls` (reproducir, pausar, pantalla completa), `playsinline` (para que en iPhone no salte a pantalla completa), `preload="none"` o `"metadata"`, ancho 100 % y adaptado a móvil y computador.
3. **Sin reproducción automática con sonido:** no uséis `autoplay`. Si se quiere un autoplay de vista previa, debe ser `muted`.
4. **Solo se descarga cuando el usuario lo abre:** asignad el `src` cuando se abre el detalle; con `preload="none"` el navegador no baja nada hasta que el usuario pulsa reproducir.
5. **URL caducada:** la URL vale 1 hora. Si el evento `error` del `<video>` se dispara, o `expiresAt` ya pasó al volver a la pantalla, pedid otra con el mismo `GET` y reasignad el `src` (conservando `currentTime` si se estaba reproduciendo).
6. **Sin video o sin conexión:** si `hasVideo` es `false`, el `GET` responde `404`/`503`, o `navigator.onLine === false`, mostrad la **descripción en texto** de la pausa (`description`) y un aviso del tipo «Video no disponible; sigue las instrucciones».
7. **PWA / service worker:** **no** cacheéis los videos (por su tamaño). En `ngsw-config.json` no añadáis el dominio de Supabase a `dataGroups`/`assetGroups`; si usáis un service worker propio, dejad pasar sin cachear las peticiones con `request.destination === 'video'` o con cabecera `Range`. La reproducción requiere conexión.
8. **Desde la notificación del recordatorio:** al pulsar el aviso ([12.4](#124-programar-los-avisos-de-los-recordatorios-en-el-cliente)), navegad al detalle de una pausa sugerida (p. ej. `/breaks/{id}`) para que se abra con su video.

El `src` apunta a otro dominio (Supabase): no hace falta CORS para reproducirlo en `<video>`. No añadáis `crossorigin` ni la cabecera `Authorization` a esa URL (la firma va en la propia URL).

### 12.9 Subir, reemplazar o retirar un video (admin)

1. `<input type="file" accept="video/mp4,video/webm">`.
2. Validad en el cliente antes de enviar: `file.type` es `video/mp4` o `video/webm` y `file.size <= 50 * 1024 * 1024`. (El servidor vuelve a validar, incluido el contenido real.)
3. Previsualización local opcional: `URL.createObjectURL(file)` en un `<video>` (y `URL.revokeObjectURL` al terminar).
4. Enviad `PUT /api/active-breaks/{id}/video` con el `File` como cuerpo y `Content-Type: file.type`. Usad `reportProgress: true` y `observe: 'events'` para una barra de progreso (son hasta 50 MB).
5. Si la pausa ya tenía video, pedid confirmación: «Se reemplazará el video actual».
6. Tras el `201`, usad `data.url` para previsualizar y marcad `hasVideo = true` en la pausa local.
7. «Quitar video» → confirmación → `DELETE /api/active-breaks/{id}/video` → `hasVideo = false`.
8. Si responde `503`, mostrad «El almacenamiento de videos no está configurado» y deshabilitad la sección.

---

## 13. Validaciones para replicar en formularios

Replicar estas reglas en el cliente evita viajes inútiles al servidor. El servidor las vuelve a validar siempre.

### 13.1 Expresiones regulares y límites

```ts
export const VALIDATION = {
  user: {
    name: { min: 5, max: 150, pattern: /^[A-Za-zÁÉÍÓÚÜáéíóúüÑñ]+(?:\s[A-Za-zÁÉÍÓÚÜáéíóúüÑñ]+)*$/ },
    email: { max: 150 },
    password: { min: 8, max: 64, pattern: /^(?=.*[A-Za-z])(?=.*\d)\S{8,64}$/ },
  },
  role: {
    name: { min: 3, max: 40, pattern: /^[a-z]+(?:_[a-z]+)*$/ },
    description: { max: 255 },
  },
  organization: {
    name: { min: 3, max: 120, pattern: /^[A-Za-zÁÉÍÓÚÜáéíóúüÑñ0-9][A-Za-zÁÉÍÓÚÜáéíóúüÑñ0-9\s.,&-]*$/ },
    taxId: { pattern: /^\d{9}-\d$/ },
    sector: { min: 3, max: 80, pattern: /^[A-Za-zÁÉÍÓÚÜáéíóúüÑñ\s]+$/ },
  },
  breakCategory: {
    name: { min: 3, max: 60, pattern: /^[A-Za-zÁÉÍÓÚÜáéíóúüÑñ]+(?:[\s-][A-Za-zÁÉÍÓÚÜáéíóúüÑñ]+)*$/ },
    description: { max: 500 },
  },
  activeBreak: {
    name: { min: 3, max: 100, pattern: /^[A-Za-zÁÉÍÓÚÜáéíóúüÑñ0-9]+(?:[\s.,()-]+[A-Za-zÁÉÍÓÚÜáéíóúüÑñ0-9]+)*[.)]?$/ },
    description: { max: 1000 },
    durationMinutes: { min: 1, max: 30 },
  },
  breakVideo: {
    mimeTypes: ['video/mp4', 'video/webm'],
    maxBytes: 50 * 1024 * 1024,
    accept: 'video/mp4,video/webm',
  },
  reminder: {
    frequencyMinutes: { min: 15, max: 240 },
    time: /^([01]\d|2[0-3]):[0-5]\d$/,
    maxActivePerUser: 3,
  },
  activityHistory: {
    actualDurationMinutes: { min: 0, max: 60 },
    marginOverBreakDuration: 5,
    performedAt: /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/,
  },
  goal: {
    targetBreaks: { min: 1, max: 50 },
    maxDays: 7,
    date: /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/,
  },
} as const;
```

Notas:

- Los nombres de usuario **no admiten** números, puntos, apóstrofes ni dobles espacios (`"Ana  Ruiz"` falla). Aplicad `trim()` y colapsad espacios antes de enviar.
- La API aplica `trim()` antes de comprobar longitudes y patrones.

### 13.2 NIT: dígito de verificación

Mismo algoritmo (DIAN) que usa la API:

```ts
const NIT_WEIGHTS = [41, 37, 29, 23, 19, 17, 13, 7, 3];

export function nitCheckDigit(nineDigits: string): number {
  const sum = nineDigits.split('').reduce((acc, d, i) => acc + Number(d) * NIT_WEIGHTS[i], 0);
  const r = sum % 11;
  return r > 1 ? 11 - r : r;
}

export function isValidNit(taxId: string): boolean {
  if (!/^\d{9}-\d$/.test(taxId)) return false;
  const [num, dv] = taxId.split('-');
  return nitCheckDigit(num) === Number(dv);
}

// isValidNit('900123456-8') === true
```

Sugerencia de UX: pedid solo los 9 dígitos y calculad/mostrad el dígito de verificación automáticamente.

### 13.3 Etiquetas en español para los enums

```ts
export const HEALTH_LEVEL_LABELS: Record<HealthLevel, string> = { low: 'Bajo', medium: 'Medio', high: 'Alto' };
export const INTENSITY_LABELS: Record<Intensity, string> = { low: 'Baja', medium: 'Media', high: 'Alta' };
export const GOAL_STATUS_LABELS: Record<GoalStatus, string> = {
  in_progress: 'En curso', completed: 'Cumplida', expired: 'Vencida',
};
export const WEEKDAY_LABELS: Record<Weekday, string> = {
  monday: 'Lunes', tuesday: 'Martes', wednesday: 'Miércoles', thursday: 'Jueves',
  friday: 'Viernes', saturday: 'Sábado', sunday: 'Domingo',
};
export const ROLE_LABELS: Record<string, string> = { user: 'Usuario', admin: 'Administrador' };
```

---

## 14. Limitaciones conocidas y cosas que la API NO hace

| Tema | Situación actual | Cómo lo resuelve el frontend |
| --- | --- | --- |
| Notificaciones de recordatorios | La API solo guarda la configuración | Programar los avisos en el cliente ([12.4](#124-programar-los-avisos-de-los-recordatorios-en-el-cliente)) |
| Refresh token | No existe; el token dura 1 h | Re-login al caducar; avisar antes con `exp` |
| Logout en servidor | No existe; el token vale hasta caducar | Borrar el token en el cliente |
| Endpoint `/me` | No existe | Usar `id` del token con `GET /users/{id}` |
| Paginación / búsqueda | No hay | Paginar y filtrar en el cliente |
| Datos relacionados | Las respuestas traen solo ids (`categoryId`, `breakId`, `organizationId`) | Cruzar con los listados correspondientes |
| Nombre de la organización para un usuario normal | `/organizations` es solo admin | Mostrar solo si es admin, o pedir un endpoint nuevo al backend |
| Cambiar contraseña | No pide la contraseña actual | Pedir confirmación doble en el formulario |
| Quitar organización / vaciar `sector` | No se puede enviar `null` | — (pedir cambio al backend si se necesita) |
| Editar historial o días de recordatorio | No hay `PUT` | Borrar y volver a crear |
| Reactivar una meta eliminada | No se puede | Crear una nueva |
| Recordatorios que crucen la medianoche | No se admiten | Validar `endTime > startTime` |
| Cambios de rol / desactivación | Tardan hasta 1 h en reflejarse en el token | Re-login tras cambiar el propio rol |
| Roles personalizados | Se comportan como `user` | — |
| Rate limit | En memoria por instancia | — |
| Estadísticas agregadas | No hay endpoints de resumen | Calcular en el cliente a partir del historial |
| Videos sin almacenamiento configurado | Sin variables `S3_*`, los endpoints de video responden 503 | Mostrar las instrucciones en texto |
| Miniatura, duración o subtítulos del video | No existen | Usar `preload="metadata"` para que el navegador muestre el primer fotograma y la duración |
| Historial de videos de una pausa | Solo se expone el activo | — |
| Subida reanudable o por partes | No hay: la subida es una sola petición de hasta 50 MB | Mostrar progreso y permitir reintentar |
| Videos sin conexión | No se cachean (decisión del acta) | Aviso y texto de instrucciones |

Si alguna de estas limitaciones bloquea una pantalla, abrid una petición al equipo de backend con el caso de uso concreto.

---

## 15. Pantallas del diseño (Figma v2.0)

El diseño de referencia es la **versión 2.0** del archivo de Figma **ActiveBreak-UI**. Se rehízo sobre la API real descrita en esta guía y con componentes de **Bootstrap 5.3**. Las capturas de esta sección están en [`docs/design/`](design/) y cada pantalla enlaza a su marco en Figma.

> **Las secciones marcadas «v1 ·» en Figma están obsoletas.** Prometían cosas que la API no hace (nivel de salud calculado, pasos por ejercicio, guardar una pausa incompleta con minutos). Si una captura no coincide con esta guía, manda la guía y avisad para corregir el diseño.

### 15.1 Dónde está cada cosa en Figma

| Página | Contenido |
| --- | --- |
| **Fundamentos** | Tablero «v2.0 · Componentes Bootstrap 5» y colección de variables «Bootstrap 5 / Theme» |
| **Web** | Secciones «v2.0 · Bootstrap 5 · Usuario (web)» y «v2.0 · Bootstrap 5 · Administración y estados (web)» |
| **Móvil (PWA)** | Sección «v2.0 · Bootstrap 5 · PWA móvil (< 576 px)» |

Cada pantalla web tiene un recuadro azul punteado, **«Contrato con la API»**, con los endpoints y las reglas que usa. Es lo mismo que se resume en las fichas de abajo.

Enlace base: `https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=<id>`. En las fichas, el `<id>` va con guion (`47-1323`).

### 15.2 Tema de Bootstrap y componentes

![Componentes Bootstrap 5 · tema ActiveBreak](design/00-componentes-bootstrap.png)

[Abrir en Figma](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=41-111)

Variables de Sass para que Bootstrap se vea como el diseño (`src/styles.scss`, **antes** de importar Bootstrap):

```scss
$primary: #0d7068;
$dark: #10282b;
$body-color: #10282b;
$body-tertiary-bg: #f4f7f6;
$font-family-sans-serif: "Inter", system-ui, -apple-system, "Segoe UI", sans-serif;
$headings-font-family: "Plus Jakarta Sans", $font-family-sans-serif;
$headings-font-weight: 800;
$border-radius: .375rem;

@import "bootstrap/scss/bootstrap";
@import "bootstrap-icons/font/bootstrap-icons.css";
```

| Componente en Figma | Clase de Bootstrap | Uso en ActiveBreak |
| --- | --- | --- |
| `BS/Button` | `.btn .btn-{primary,outline-primary,secondary,outline-secondary,danger,outline-danger,light,link}` `.btn-sm` | Acción principal = `btn-primary`; eliminar o retirar = `btn-outline-danger` |
| `BS/Badge` | `.badge .rounded-pill .text-bg-*` / `.bg-*-subtle .text-*-emphasis` | Intensidad, estado de meta, activo o inactivo, «Video» |
| `BS/Alert` | `.alert .alert-{success,danger,warning,info}` | El texto es el `message` de la API |
| `BS/Form Field` | `.form-label` + `.form-control` / `.form-select` + `.form-text` / `.is-invalid` + `.invalid-feedback` | Un mensaje de `errors[]` por campo |
| `BS/Check` | `.form-check-input` / `.form-switch` | El campo `active` y «La completé» |
| `BS/Day Toggle` | `.btn-check` + `.btn-outline-primary` | Días del recordatorio (L–D) |
| `BS/Progress` | `.progress .progress-bar` (`bg-success` al 100 %) | `progressPercentage` de la meta |
| `BS/Nav Link` | `.navbar .nav-link` / `.nav-pills` / `.nav-tabs` | Menú y filtros por pestañas |
| `BS/Navbar` | `.navbar.navbar-expand-lg.bg-dark` + `.offcanvas` en móvil | Variante `admin` con el menú «Administración» |
| `BS/Dropdown · …` | `.dropdown-menu` | Menú de usuario y de administración |
| `BS/Modal` | `.modal-dialog` (`.modal-fullscreen-sm-down` en móvil) | Confirmaciones, sesión vencida, registrar pausa |
| `BS/Toast` | `.toast` en `.toast-container` | Confirmación tras crear, editar o eliminar |
| `BS/Spinner`, `BS/Placeholder Card` | `.spinner-border`, `.placeholder-glow` | Estados de carga |
| `AB/Mobile Top Navbar`, `AB/Mobile Bottom Nav` | `.navbar.sticky-top` / `.navbar.fixed-bottom` | Navegación de la PWA |

Etiquetas de color recomendadas:

| Dato | Badge |
| --- | --- |
| `intensity: low / medium / high` | `bg-success-subtle` / `bg-warning-subtle` / `bg-danger-subtle` |
| `goal.status: in_progress / completed / expired` | `bg-primary-subtle` / `text-bg-success` / `bg-secondary-subtle` |
| `active: true / false` | `bg-success-subtle` «Activo» / `bg-secondary-subtle` «Inactivo» |
| Registro `completed: true / false` | `bg-success-subtle` «Completada» / `bg-secondary-subtle` «No completada» |
| Pausa con `hasVideo` | `bg-info-subtle` «▶ Video» |

### 15.3 Rutas de la aplicación

Propuesta de rutas de Angular para que el menú coincida con el diseño. El guard de usuario comprueba que haya un token válido; el de administrador, que `role === 'admin'` ([A.7](#a7-guard-de-administrador)).

| Ruta | Pantalla | Guard |
| --- | --- | --- |
| `/login` | [Login](#1541-login) | Solo sin sesión |
| `/registro` | [Registro](#1542-registro) | Solo sin sesión |
| `/inicio` | [Inicio](#1543-inicio) | Usuario |
| `/pausas` | [Catálogo](#1544-catálogo-de-pausas) | Usuario |
| `/pausas/:id` | [Detalle con video](#1545-detalle-de-pausa-con-video) | Usuario |
| `/pausas/:id/en-curso` | [Pausa en curso y registro](#1546-pausa-en-curso-y-registro) | Usuario |
| `/recordatorios` | [Recordatorios](#1547-recordatorios) | Usuario |
| `/metas` | [Metas semanales](#1548-metas-semanales) | Usuario |
| `/historial` | [Historial](#1549-historial) | Usuario |
| `/perfil` | [Mi perfil](#15410-mi-perfil) | Usuario |
| `/admin/usuarios` | [Usuarios](#15411-admin--usuarios) | Admin |
| `/admin/roles` | [Roles](#15412-admin--roles) | Admin |
| `/admin/organizaciones` | [Organizaciones](#15413-admin--organizaciones) | Admin |
| `/admin/categorias` | [Categorías](#15414-admin--categorías) | Admin |
| `/admin/pausas` | [Pausas y videos](#15415-admin--pausas-y-videos) | Admin |

Menú: **Inicio · Pausas · Recordatorios · Metas · Historial**, más el menú del usuario (Mi perfil, Cerrar sesión). El menú «Administración» solo se pinta si `role === 'admin'`. En móvil, los cinco destinos van en la barra inferior y Perfil se abre desde el avatar.

### 15.4 Pantallas web

#### 15.4.1 Login

![Login](design/web/01-login.png)

[Abrir en Figma](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=47-1323) · Endpoints: [`POST /login`](#102-autenticación-y-usuarios)

- Tras el `200`, guardad `data.token`, decodificad `{ id, email, role, exp }` y pedid `GET /users/{id}` para el nombre ([12.1](#121-registro--login--sesión)).
- `401` → `alert-danger` con el `message` («Credenciales inválidas»). No distingue entre correo y contraseña.
- `429` (10 intentos fallidos en 15 min) → `alert-warning` y botón deshabilitado.
- El texto «Tu sesión dura 1 hora» es real: no hay refresh token.

#### 15.4.2 Registro

![Registro](design/web/02-registro.png)

[Abrir en Figma](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=47-1367) · Endpoints: [`POST /users`](#102-autenticación-y-usuarios), luego `POST /login`

- Campos: `name` (5–150, letras y espacios), `email`, `password` (8–64, al menos una letra y un número, sin espacios) y **`healthLevel` (obligatorio)** en un `form-select` con Bajo, Medio y Alto. «Confirmar contraseña» solo se valida en el navegador.
- No enviéis `role`, `roleId`, `active` ni `organizationId` (`400`).
- `409` «El correo electrónico ya está registrado» → `.is-invalid` en el correo.
- Tras el `201`, iniciad sesión automáticamente con las mismas credenciales.

#### 15.4.3 Inicio

![Inicio](design/web/03-inicio.png)

[Abrir en Figma](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=47-1419)

| Tarjeta | De dónde sale |
| --- | --- |
| Meta de la semana | `GET /goals/user/{userId}`: la que tenga `status: 'in_progress'` |
| Próximo recordatorio | `GET /reminders/user/{userId}` + días; la hora se calcula en el cliente ([12.4](#124-programar-los-avisos-de-los-recordatorios-en-el-cliente)) |
| Pausas de hoy y minutos | `GET /activity-history/user/{userId}` filtrado por hoy (hora de Bogotá) |
| Nivel de actividad | `user.healthLevel`, que eligió el usuario; la API no lo calcula |
| Sugerida para tu nivel | El cliente elige del catálogo por intensidad según `healthLevel`; no hay endpoint de recomendación |
| Actividad reciente | Los 3 primeros del historial, con el nombre cruzado por `breakId` |

#### 15.4.4 Catálogo de pausas

![Catálogo](design/web/04-catalogo.png)

[Abrir en Figma](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=48-1401) · Endpoints: `GET /active-breaks/active?categoryId=&intensity=&maxDuration=`, `GET /break-categories/active` ([12.2](#122-catálogo-de-pausas))

- Los filtros de categoría, intensidad (`nav-pills`) y duración máxima van a la API. El buscador por nombre filtra en el cliente.
- La miniatura no es una imagen de la API: fondo oscuro con ▶ si `hasVideo`, fondo gris con «Sin video» si no.
- Mientras carga: 6 `placeholder-glow`. Sin resultados: estado vacío con «Quitar filtros».

#### 15.4.5 Detalle de pausa con video

![Detalle con video](design/web/05-detalle-video.png)

[Abrir en Figma](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=48-1608) · Endpoints: `GET /active-breaks/{id}`, `GET /active-breaks/{breakId}/video` ([10.11](#1011-videos-de-las-pausas), [12.8](#128-reproducir-el-video-de-una-pausa), [A.9](#a9-componente-reproductor))

- El video va en `.ratio.ratio-16x9` con `<video controls preload="metadata" playsinline>`, y solo se pide si `hasVideo`.
- La guía del ejercicio es la `description`. **No hay pasos con tiempos** en la API; el diseño v1 los tenía.
- Los tres estados de la columna derecha corresponden a: la URL vence en 1 h, `404` sin video (`alert-warning`) y `503` sin almacenamiento (`alert-danger`). En los tres casos la pausa se puede hacer igual.

#### 15.4.6 Pausa en curso y registro

![Pausa en curso y registro](design/web/06-pausa-en-curso.png)

[Abrir en Figma](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=48-1694) · Endpoints: [`POST /activity-history`](#109-historial-de-actividad) ([12.5](#125-registrar-una-pausa-realizada))

- El cronómetro corre en el navegador. Al terminar se abre el modal «Registrar pausa».
- Switch **«La completé»**:
  - **Encendido:** `completed: true` y `actualDurationMinutes` con los minutos reales (como máximo `durationMinutes + 5`).
  - **Apagado:** `completed: false` y `actualDurationMinutes: 0`. Es obligatorio: «No puede haber duración si la pausa no se completó». El diseño v1 guardaba minutos en una pausa incompleta y la API lo rechaza.
- `performedAt` es opcional; si no se envía, la API usa la hora actual. No se aceptan fechas futuras.

#### 15.4.7 Recordatorios

![Recordatorios](design/web/07-recordatorios.png)

[Abrir en Figma](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=49-1567) · Endpoints: `/reminders` y `/reminder-days` ([10.7](#107-recordatorios), [10.8](#108-días-de-recordatorio), [12.3](#123-crear-o-editar-un-recordatorio-con-sus-días))

- Frecuencia de 15 a 240 min (`form-select`), «Desde» y «Hasta» en `HH:mm` con fin posterior al inicio, días con `btn-check` y switch «Activo».
- El aviso amarillo aparece con el `409` del cuarto recordatorio activo. Mostrad también «2 de 3 activos» en la lista.
- Guardar son dos peticiones: primero el recordatorio y luego sus días.
- Los avisos los muestra la PWA ([12.4](#124-programar-los-avisos-de-los-recordatorios-en-el-cliente)): pedid permiso de notificaciones al guardar el primero.

#### 15.4.8 Metas semanales

![Metas](design/web/08-metas.png)

[Abrir en Figma](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=49-1711) · Endpoints: `/goals` ([10.10](#1010-metas-semanales), [12.6](#126-panel-de-metas))

- Las pestañas (Todas, En curso, Cumplidas, Vencidas) filtran en el cliente por `status`. Las metas **no tienen nombre**, así que no hay buscador.
- Formulario: `targetBreaks` de 1 a 50, inicio y fin `YYYY-MM-DD`, como máximo 7 días y sin terminar en el pasado.
- Solo las metas en curso muestran «Editar»; las demás responden `409` al `PUT`. El `409` por metas cruzadas se ve en el formulario.

#### 15.4.9 Historial

![Historial](design/web/09-historial.png)

[Abrir en Figma](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=49-1838) · Endpoints: `GET /activity-history/user/{userId}`, `DELETE /activity-history/{id}` ([10.9](#109-historial-de-actividad))

- Los rangos (7 días, 30 días, Todo) y las cuatro estadísticas se calculan en el cliente: la API devuelve la lista completa sin filtros.
- Los nombres se cruzan con `GET /active-breaks`, que incluye las inactivas, para no perder los de pausas retiradas.
- «Eliminar» es un borrado **físico**: pedid confirmación con `.modal`.
- Las fechas se muestran en America/Bogota ([11](#11-fechas-horas-y-zona-horaria)).

#### 15.4.10 Mi perfil

![Mi perfil](design/web/10-perfil.png)

[Abrir en Figma](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=49-1976) · Endpoints: `GET`, `PUT` y `DELETE /users/{id}` ([10.2](#102-autenticación-y-usuarios))

- Editables: `name`, `email` (único: `409` si está ocupado), `password` y `healthLevel`. Enviad solo los campos que cambien.
- **«Nivel de actividad física» sustituye a la pantalla v1 «Nivel de salud»**: es un dato que elige el usuario, no una métrica calculada.
- La organización solo aparece como «asignada»: el nombre requiere `/organizations`, que es solo para admin ([14](#14-limitaciones-conocidas-y-cosas-que-la-api-no-hace)).
- «Desactivar cuenta» = `DELETE /users/{id}` (lógico), con confirmación y luego cierre de sesión.

> **Formularios de administración (15.4.11–15.4.15):** crear y editar se hace en un **modal centrado** sobre la tabla, que ocupa todo el ancho. Hay tres anchos: 560 px (roles, organizaciones y categorías), 800 px (usuarios) y 1100 px (pausas, con el formulario a la izquierda y el video a la derecha). El modal tiene título con una línea de contexto, «Cancelar» y «Guardar» en un pie fijo. Un clic fuera no lo cierra, y si hay cambios sin guardar pregunta «¿Descartar los cambios?». Por debajo de 576 px se muestra como hoja inferior.

#### 15.4.11 Admin · Usuarios

![Admin · Usuarios](design/web/11-admin-usuarios.png)

[Abrir en Figma](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=50-1781) · Endpoints: `GET /users`, `/users/active`, `/users/email/{email}`, `PUT /users/{id}`

- El admin solo cambia `roleId` (roles de `GET /roles`), `organizationId` (organizaciones activas) y `active`. Nombre y correo aparecen deshabilitados.
- `409`: «Un administrador no puede desactivarse a sí mismo» y «Debe quedar al menos un administrador activo».

#### 15.4.12 Admin · Roles

![Admin · Roles](design/web/12-admin-roles.png)

[Abrir en Figma](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=50-1939) · Endpoints: `/roles` ([10.3](#103-roles))

- `user` y `admin` llevan el badge «Sistema»: deshabilitad el nombre y el switch, y quitad «Desactivar».
- Nombre en minúsculas sin tildes, con guion bajo (`wellness_manager`). Un aviso informa de que los roles personalizados todavía se comportan como `user`.

#### 15.4.13 Admin · Organizaciones

![Admin · Organizaciones](design/web/13-admin-organizaciones.png)

[Abrir en Figma](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=50-2064) · Endpoints: `/organizations` ([10.4](#104-organizaciones))

- El NIT se valida en el cliente con el dígito de verificación ([13.2](#132-nit-dígito-de-verificación)) antes de enviarlo.
- La columna «Usuarios» se cuenta en el cliente con `GET /users`. `409` por NIT repetido o al desactivar una organización con usuarios activos.

#### 15.4.14 Admin · Categorías

![Admin · Categorías](design/web/14-admin-categorias.png)

[Abrir en Figma](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=50-2200) · Endpoints: `/break-categories` ([10.5](#105-categorías-de-pausas))

- «Pausas activas» se cuenta en el cliente con `GET /active-breaks`.
- `409` por nombre repetido (sin distinguir mayúsculas) o al desactivar una categoría que tiene pausas activas.

#### 15.4.15 Admin · Pausas y videos

![Admin · Pausas y videos](design/web/15-admin-pausas-videos.png)

[Abrir en Figma](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=50-2334) · Endpoints: `/active-breaks` y `/active-breaks/{breakId}/video` ([10.6](#106-pausas-activas-catálogo), [10.11](#1011-videos-de-las-pausas), [12.9](#129-subir-reemplazar-o-retirar-un-video-admin), [A.8](#a8-servicio-de-videos))

- La tabla usa `GET /active-breaks` (también las inactivas). La columna «Video» sale de `hasVideo`.
- El select de categoría solo lista las activas (`400` «La categoría está inactiva» si no).
- La zona de carga es un `<input type="file" accept="video/mp4,video/webm">`.
  - Validad tipo y tamaño (≤ 50 MB) antes de subir.
  - Subid con `PUT` y el archivo como cuerpo binario, con `reportProgress` para la barra.
  - Una pausa nueva primero se guarda, porque hace falta su id.
- «Retirar video» = `DELETE /active-breaks/{breakId}/video`. Con `503`, deshabilitad la zona de carga.

#### 15.4.16 Estados y errores globales

![Estados y errores](design/web/16-estados-errores.png)

[Abrir en Figma](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=51-2078) · Ver [7](#7-manejo-de-errores), [8](#8-límites-de-peticiones-rate-limiting) y [A.4](#a4-interceptor-token--401)

| Código | Componente del diseño | Comportamiento |
| --- | --- | --- |
| 400 | `.is-invalid` por campo, o `alert-danger` con la lista | Pintar `errors[]` |
| 401 | Modal «Tu sesión terminó» | Borrar el token e ir a `/login`, guardando la ruta para volver |
| 403 | Página «No tienes permiso» | No cerrar sesión |
| 404 | Página vacía «No encontramos lo que buscas» | Botón «Volver» |
| 409 | `alert-warning` junto al formulario | Mostrar el `message` tal cual |
| 429 | `alert-warning` y botón deshabilitado | Solo en login y registro |
| 500 | Toast genérico | Permitir reintentar |
| 503 | `alert-danger` | Solo en los endpoints de video |
| Sin red | Banner oscuro «Sin conexión» | Status 0 o `navigator.onLine === false` |
| Cargando, vacío, confirmación | `spinner-border` / `placeholder-glow`, estado vacío con botón, `.toast` | — |

### 15.5 Pantallas móviles (PWA, < 576 px)

La versión móvil usa los mismos componentes con el `grid` de Bootstrap: las columnas se apilan, las tablas pasan a `.list-group`, los formularios largos van en `.offcanvas-bottom` y el registro en `.modal-fullscreen-sm-down`. No es una app nativa: es la misma aplicación Angular instalada como PWA (`@angular/pwa`).

| | | | |
| --- | --- | --- | --- |
| ![Login](design/movil/01-login.png) | ![Inicio](design/movil/02-inicio.png) | ![Catálogo](design/movil/03-catalogo.png) | ![Detalle con video](design/movil/04-detalle-video.png) |
| [Login](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=52-543) | [Inicio](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=52-580) | [Catálogo](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=52-650) | [Detalle con video](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=52-775) |
| ![Registrar pausa](design/movil/05-registrar-pausa.png) | ![Recordatorios](design/movil/06-recordatorios.png) | ![Metas](design/movil/07-metas.png) | ![Historial](design/movil/08-historial.png) |
| [Registrar pausa](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=52-836) | [Recordatorios](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=52-872) | [Metas](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=52-978) | [Historial](https://www.figma.com/design/On4U91nx8uW6nO1BERYVes/ActiveBreak-UI?node-id=52-1055) |

Lo propio de la versión móvil:

- **Login:** tarjeta «Instala ActiveBreak», que usa el evento `beforeinstallprompt`. Instalada, la app puede mostrar los avisos de los recordatorios.
- **Barra inferior:** Inicio, Pausas, Avisos (recordatorios), Metas e Historial. El enlace activo se marca con `routerLinkActive`.
- **Detalle con video:** el video ocupa todo el ancho y conviene avisar del consumo de datos. Sin conexión solo se ve el texto: los videos no se cachean.
- Mismos endpoints, reglas y errores que la versión web.

### 15.6 Qué cambió respecto al diseño v1

| Pantalla v1 | Problema frente a la API | En v2.0 |
| --- | --- | --- |
| Nivel de salud | Mostraba un nivel calculado con promedios y metas; la API no lo calcula | Se eliminó: `healthLevel` es un select en Registro y Perfil |
| Registro | Faltaba `healthLevel` (obligatorio); el nombre pedía mínimo 3 caracteres | Campo añadido; el nombre va de 5 a 150 |
| Pausa registrada | Guardaba una pausa incompleta con minutos | Incompleta = 0 minutos |
| Pausa en curso | Pasos con tiempos por ejercicio | Descripción y video |
| Perfil | «El correo no se puede modificar» | El correo se puede editar (`409` si está ocupado) |
| Metas | «Buscar por nombre» | Pestañas por estado |
| Confirmar eliminación | «No se puede deshacer» | Eliminación lógica («Retirar») |
| Inicio | «3 de 6 pausas hoy», un objetivo diario que no existe | Meta semanal de la API |
| Recordatorios | Daba a entender que la API envía avisos | Los muestra la PWA |
| — | No había pantalla de Roles ni estados 401, 429 o 503 | Añadidos |

---

## Anexo A — Código de referencia (Angular)

Ejemplos mínimos para Angular 17+ (standalone, `HttpClient`, interceptores funcionales) que muestran cómo hablar con la API.

> **La estructura definitiva del proyecto está en [frontend-architecture.md](frontend-architecture.md).** Allí la sesión se reparte en `AuthApi`, `TokenStorage` y `SessionStore`, los errores se normalizan en un `ApiError` con `status`, y el guard de admin muestra «No tienes permiso» en vez de volver a `/`. Si un ejemplo de este anexo choca con la arquitectura, manda la arquitectura.

### A.1 Proxy de desarrollo (opcional)

`proxy.conf.json`:

```json
{
  "/api": { "target": "http://localhost:3000", "secure": false, "changeOrigin": true }
}
```

`angular.json` → `serve.options.proxyConfig: "proxy.conf.json"`. Con el proxy, usad `apiUrl: '/api'`.

### A.2 Entorno

```ts
// src/environments/environment.ts
export const environment = {
  apiUrl: 'http://localhost:3000/api', // o '/api' con el proxy
};
```

### A.3 Servicio de autenticación

```ts
import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { map, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiSuccess, AuthPayload, LoginRequest, LoginResponse } from './models/api.models';

const TOKEN_KEY = 'activebreak.token';

function decodeToken(token: string): AuthPayload | null {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64).split('').map(c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join(''),
    );
    return JSON.parse(json) as AuthPayload;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private logoutTimer?: ReturnType<typeof setTimeout>;

  private readonly tokenSignal = signal<string | null>(sessionStorage.getItem(TOKEN_KEY));
  readonly payload = computed(() => {
    const t = this.tokenSignal();
    const p = t ? decodeToken(t) : null;
    return p && p.exp * 1000 > Date.now() ? p : null;
  });
  readonly isLoggedIn = computed(() => this.payload() !== null);
  readonly isAdmin = computed(() => this.payload()?.role === 'admin');
  readonly userId = computed(() => this.payload()?.id ?? null);

  constructor() {
    this.scheduleAutoLogout();
  }

  get token(): string | null {
    return this.isLoggedIn() ? this.tokenSignal() : null;
  }

  login(body: LoginRequest) {
    return this.http.post<ApiSuccess<LoginResponse>>(`${environment.apiUrl}/login`, body).pipe(
      map(res => res.data.token),
      tap(token => {
        sessionStorage.setItem(TOKEN_KEY, token);
        this.tokenSignal.set(token);
        this.scheduleAutoLogout();
      }),
    );
  }

  logout(): void {
    sessionStorage.removeItem(TOKEN_KEY);
    this.tokenSignal.set(null);
    clearTimeout(this.logoutTimer);
    this.router.navigate(['/login']);
  }

  private scheduleAutoLogout(): void {
    clearTimeout(this.logoutTimer);
    const p = this.payload();
    if (p) this.logoutTimer = setTimeout(() => this.logout(), p.exp * 1000 - Date.now());
  }
}
```

### A.4 Interceptor (token + 401)

```ts
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';

const PUBLIC = ['/login', '/health'];

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const isPublic = PUBLIC.some(p => req.url.endsWith(p)) || (req.method === 'POST' && req.url.endsWith('/users'));
  const token = auth.token;

  const authReq = token && !isPublic
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(authReq).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401 && !isPublic) auth.logout();
      return throwError(() => err);
    }),
  );
};

// app.config.ts
// provideHttpClient(withInterceptors([authInterceptor]))
```

### A.5 Servicio de catálogo con filtros

```ts
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { map } from 'rxjs';
import { environment } from '../../environments/environment';
import { ActiveBreak, ApiSuccess, BreakCategory, CatalogFilters } from './models/api.models';

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private http = inject(HttpClient);
  private base = environment.apiUrl;

  categories() {
    return this.http.get<ApiSuccess<BreakCategory[]>>(`${this.base}/break-categories/active`)
      .pipe(map(r => r.data));
  }

  breaks(filters: CatalogFilters = {}) {
    let params = new HttpParams();
    // Solo los filtros con valor: un parámetro vacío daría 400
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '') params = params.set(key, String(value));
    }
    return this.http.get<ApiSuccess<ActiveBreak[]>>(`${this.base}/active-breaks/active`, { params })
      .pipe(map(r => r.data));
  }
}
```

### A.6 Extraer el mensaje de error

```ts
import { HttpErrorResponse } from '@angular/common/http';
import { ApiFailure } from './models/api.models';

/** Devuelve los mensajes listos para mostrar al usuario. */
export function apiErrorMessages(err: unknown): string[] {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return ['No se pudo conectar con el servidor'];
    const body = err.error as Partial<ApiFailure> | null;
    if (body && body.success === false) {
      return body.errors && body.errors.length > 0 ? body.errors : [body.message ?? 'Error desconocido'];
    }
    if (err.status >= 500) return ['Error interno del servidor. Inténtalo más tarde'];
  }
  return ['Error inesperado'];
}
```

### A.7 Guard de administrador

```ts
import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from './auth.service';

export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAdmin() ? true : inject(Router).createUrlTree(['/']);
};

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isLoggedIn() ? true : inject(Router).createUrlTree(['/login']);
};
```

### A.8 Servicio de videos

```ts
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpEvent } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiSuccess, BreakVideo } from './models/api.models';

export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const VIDEO_TYPES = ['video/mp4', 'video/webm'];

@Injectable({ providedIn: 'root' })
export class BreakVideoService {
  private http = inject(HttpClient);
  private url = (breakId: number) => `${environment.apiUrl}/active-breaks/${breakId}/video`;

  /** Video con URL firmada (vence en 1 h). 404 si la pausa no tiene video. */
  get(breakId: number): Observable<BreakVideo> {
    return this.http.get<ApiSuccess<BreakVideo>>(this.url(breakId)).pipe(map(r => r.data));
  }

  /** Mensaje de error de cliente, o null si el archivo es válido. */
  validate(file: File): string | null {
    if (!VIDEO_TYPES.includes(file.type)) return 'El video debe ser MP4 o WebM';
    if (file.size > MAX_VIDEO_BYTES) return 'El video debe pesar como máximo 50 MB';
    return null;
  }

  /** Sube o reemplaza (admin). Emite eventos de progreso; el último es la respuesta. */
  upload(breakId: number, file: File): Observable<HttpEvent<ApiSuccess<BreakVideo>>> {
    return this.http.put<ApiSuccess<BreakVideo>>(this.url(breakId), file, {
      headers: { 'Content-Type': file.type },
      reportProgress: true,
      observe: 'events',
    });
  }

  /** Retira el video (admin). */
  retire(breakId: number): Observable<void> {
    return this.http.delete<ApiSuccess<null>>(this.url(breakId)).pipe(map(() => undefined));
  }
}
```

Uso de la subida con progreso:

```ts
this.videos.upload(breakId, file).subscribe({
  next: event => {
    if (event.type === HttpEventType.UploadProgress && event.total) {
      this.progress = Math.round((event.loaded / event.total) * 100);
    } else if (event.type === HttpEventType.Response) {
      this.video = event.body!.data;   // ya trae la URL firmada
      this.activeBreak.hasVideo = true;
    }
  },
  error: err => (this.errors = apiErrorMessages(err)),
});
```

### A.9 Componente reproductor

```ts
import { Component, ElementRef, Input, OnChanges, ViewChild, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActiveBreak, BreakVideo } from './models/api.models';
import { BreakVideoService } from './break-video.service';

@Component({
  selector: 'app-break-video',
  standalone: true,
  template: `
    @if (video(); as v) {
      <video #player [src]="v.url" controls playsinline preload="metadata"
             (error)="refreshUrl()" style="width: 100%; max-height: 60vh"></video>
    } @else {
      <p class="hint">{{ unavailableMessage() }}</p>
      <p>{{ activeBreak.description }}</p>
    }
  `,
})
export class BreakVideoComponent implements OnChanges {
  @Input({ required: true }) activeBreak!: ActiveBreak;
  @ViewChild('player') player?: ElementRef<HTMLVideoElement>;

  private videos = inject(BreakVideoService);
  video = signal<BreakVideo | null>(null);
  unavailableMessage = signal('Esta pausa no tiene video: sigue las instrucciones.');
  private retried = false;

  ngOnChanges(): void {
    this.video.set(null);
    this.retried = false;
    if (!this.activeBreak.hasVideo) return;
    if (!navigator.onLine) {
      this.unavailableMessage.set('Sin conexión: el video no está disponible. Sigue las instrucciones.');
      return;
    }
    this.load();
  }

  /** La URL firmada caducó (1 h) o falló: se pide otra una vez y se continúa donde iba. */
  refreshUrl(): void {
    if (this.retried) return;
    this.retried = true;
    const time = this.player?.nativeElement.currentTime ?? 0;
    this.load(() => setTimeout(() => { if (this.player) this.player.nativeElement.currentTime = time; }));
  }

  private load(after?: () => void): void {
    this.videos.get(this.activeBreak.id).subscribe({
      next: v => { this.video.set(v); after?.(); },
      error: (err: HttpErrorResponse) => {
        this.video.set(null);
        this.unavailableMessage.set(err.status === 503 || err.status === 0
          ? 'El video no está disponible en este momento. Sigue las instrucciones.'
          : 'Esta pausa no tiene video: sigue las instrucciones.');
      },
    });
  }
}
```

### A.10 Ejemplo con `fetch` (sin Angular)

```ts
async function api<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const res = await fetch(`http://localhost:3000/api${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  const body = await res.json();
  if (!body.success) throw Object.assign(new Error(body.message), { status: res.status, errors: body.errors });
  return body.data as T;
}

// const { token } = await api<{ token: string }>('/login', { method: 'POST', body: JSON.stringify({ email, password }) });
// const goals = await api<Goal[]>(`/goals/user/${userId}`, {}, token);
```

---

## Anexo B — Resumen de los 61 endpoints

| # | Método | Ruta | Auth | Éxito |
| --- | --- | --- | --- | --- |
| 1 | GET | `/api/health` | Pública | 200 |
| 2 | POST | `/api/login` | Pública | 200 |
| 3 | POST | `/api/users` | Pública | 201 |
| 4 | GET | `/api/users` | Admin | 200 |
| 5 | GET | `/api/users/active` | Admin | 200 |
| 6 | GET | `/api/users/email/:email` | Admin | 200 |
| 7 | GET | `/api/users/:id` | Dueño o admin | 200 |
| 8 | PUT | `/api/users/:id` | Dueño o admin (`roleId`/`active`/`organizationId`: admin) | 200 |
| 9 | DELETE | `/api/users/:id` | Dueño o admin | 200 |
| 10 | POST | `/api/roles` | Admin | 201 |
| 11 | GET | `/api/roles` | Admin | 200 |
| 12 | GET | `/api/roles/active` | Admin | 200 |
| 13 | GET | `/api/roles/:id` | Admin | 200 |
| 14 | PUT | `/api/roles/:id` | Admin | 200 |
| 15 | DELETE | `/api/roles/:id` | Admin | 200 |
| 16 | POST | `/api/organizations` | Admin | 201 |
| 17 | GET | `/api/organizations` | Admin | 200 |
| 18 | GET | `/api/organizations/active` | Admin | 200 |
| 19 | GET | `/api/organizations/:id` | Admin | 200 |
| 20 | PUT | `/api/organizations/:id` | Admin | 200 |
| 21 | DELETE | `/api/organizations/:id` | Admin | 200 |
| 22 | POST | `/api/break-categories` | Admin | 201 |
| 23 | GET | `/api/break-categories` | Token | 200 |
| 24 | GET | `/api/break-categories/active` | Token | 200 |
| 25 | GET | `/api/break-categories/:id` | Token | 200 |
| 26 | PUT | `/api/break-categories/:id` | Admin | 200 |
| 27 | DELETE | `/api/break-categories/:id` | Admin | 200 |
| 28 | POST | `/api/active-breaks` | Admin | 201 |
| 29 | GET | `/api/active-breaks` | Token | 200 |
| 30 | GET | `/api/active-breaks/active?categoryId&intensity&maxDuration` | Token | 200 |
| 31 | GET | `/api/active-breaks/:id` | Token | 200 |
| 32 | PUT | `/api/active-breaks/:id` | Admin | 200 |
| 33 | DELETE | `/api/active-breaks/:id` | Admin | 200 |
| 33a | PUT | `/api/active-breaks/:breakId/video` (cuerpo binario) | Admin | 201 |
| 33b | GET | `/api/active-breaks/:breakId/video` | Token | 200 |
| 33c | DELETE | `/api/active-breaks/:breakId/video` | Admin | 200 |
| 34 | POST | `/api/reminders` | Dueño o admin | 201 |
| 35 | GET | `/api/reminders` | Admin | 200 |
| 36 | GET | `/api/reminders/active` | Admin | 200 |
| 37 | GET | `/api/reminders/user/:userId` | Dueño o admin | 200 |
| 38 | GET | `/api/reminders/:id` | Dueño o admin | 200 |
| 39 | PUT | `/api/reminders/:id` | Dueño o admin | 200 |
| 40 | DELETE | `/api/reminders/:id` | Dueño o admin | 200 |
| 41 | POST | `/api/reminder-days` | Dueño del recordatorio o admin | 201 |
| 42 | GET | `/api/reminder-days` | Admin | 200 |
| 43 | GET | `/api/reminder-days/reminder/:reminderId` | Dueño del recordatorio o admin | 200 |
| 44 | GET | `/api/reminder-days/:id` | Dueño del recordatorio o admin | 200 |
| 45 | DELETE | `/api/reminder-days/:id` | Dueño del recordatorio o admin | 200 |
| 46 | POST | `/api/activity-history` | Dueño o admin | 201 |
| 47 | GET | `/api/activity-history` | Admin | 200 |
| 48 | GET | `/api/activity-history/user/:userId` | Dueño o admin | 200 |
| 49 | GET | `/api/activity-history/break/:breakId` | Admin | 200 |
| 50 | GET | `/api/activity-history/:id` | Dueño o admin | 200 |
| 51 | DELETE | `/api/activity-history/:id` | Dueño o admin | 200 |
| 52 | POST | `/api/goals` | Dueño o admin | 201 |
| 53 | GET | `/api/goals` | Admin | 200 |
| 54 | GET | `/api/goals/user/:userId` | Dueño o admin | 200 |
| 55 | GET | `/api/goals/:id` | Dueño o admin | 200 |
| 56 | PUT | `/api/goals/:id` | Dueño o admin | 200 |
| 57 | DELETE | `/api/goals/:id` | Dueño o admin | 200 |
| 58 | GET | `/api/docs`, `/api/docs.json` | Pública | 200 |
