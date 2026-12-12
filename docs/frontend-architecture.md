# ActiveBreak Web — Planeación y arquitectura del frontend

> **Estado:** implementado (diciembre 2026). Fases 0–6 terminadas en `activebreak-web` (`../activebreak-web`): FE-01..FE-24 hechas, 235 pruebas E2E y 522 unitarias en verde. Revisión manual: `../activebreak-web/docs/manual-testing.md`.
> **Se apoya en:** la [guía de la API para frontend](frontend-api-guide.md) (contrato de cada endpoint), el diseño **Figma v2.0** con Bootstrap 5 ([cómo usar el Figma](design/README.md) y sección 15 de la guía) y las capturas de [`docs/design/`](design/).
> **Regla de oro:** si este documento y la guía de la API no coinciden en un dato del backend, manda la guía (y la guía la manda el código de `src/`).

---

## Índice

1. [Decisiones principales](#1-decisiones-principales)
2. [Stack y versiones](#2-stack-y-versiones)
3. [Principios de diseño](#3-principios-de-diseño)
4. [Estructura de carpetas](#4-estructura-de-carpetas)
5. [Capas y reglas de dependencia](#5-capas-y-reglas-de-dependencia)
6. [Mapa de features](#6-mapa-de-features)
7. [Core: lo transversal](#7-core-lo-transversal)
8. [Shared: componentes, pipes y validadores reutilizables](#8-shared-componentes-pipes-y-validadores-reutilizables)
9. [Gestión de estado con signals](#9-gestión-de-estado-con-signals)
10. [Inyección de dependencias](#10-inyección-de-dependencias)
11. [SOLID aplicado al proyecto](#11-solid-aplicado-al-proyecto)
12. [Estilos globales y de componentes](#12-estilos-globales-y-de-componentes)
13. [Formularios y validación](#13-formularios-y-validación)
14. [Rutas, guards y carga diferida](#14-rutas-guards-y-carga-diferida)
15. [HTTP y manejo de errores](#15-http-y-manejo-de-errores)
16. [PWA: instalación, caché y avisos](#16-pwa-instalación-caché-y-avisos)
17. [Accesibilidad y rendimiento](#17-accesibilidad-y-rendimiento)
18. [Pruebas](#18-pruebas)
19. [Convenciones de código](#19-convenciones-de-código)
20. [Entornos, build y despliegue](#20-entornos-build-y-despliegue)
21. [Plan de trabajo por fases](#21-plan-de-trabajo-por-fases)
22. [Riesgos y decisiones abiertas](#22-riesgos-y-decisiones-abiertas)

---

## 1. Decisiones principales

| # | Decisión | Por qué | Alternativa descartada |
| --- | --- | --- | --- |
| D1 | **Angular 22 standalone**, sin NgModules | Es el modelo actual de Angular; cada feature se carga sola con `loadChildren` | NgModules por feature (más código sin beneficio) |
| D2 | **Arquitectura por features** + `core` + `shared` | Cada historia de usuario vive en una carpeta; se puede trabajar en paralelo sin pisarse | Carpetas por tipo (`components/`, `services/`…) que mezclan todas las features |
| D3 | **Estado con signals nativos**: un *store* por feature (servicio con `signal` + `computed`) | Simple, sin dependencias, integrado con la detección de cambios *zoneless* | NgRx Store (demasiada ceremonia para este tamaño); `@ngrx/signals` queda como opción si el estado crece |
| D4 | **Bootstrap 5.3 (SCSS) + ng-bootstrap 21** para modal, offcanvas, dropdown, toast y collapse | El diseño v2.0 está hecho con clases de Bootstrap; ng-bootstrap da los componentes interactivos sin jQuery ni `bootstrap.bundle.js` | Bootstrap JS directo (manipula el DOM fuera de Angular) |
| D5 | **Smart / presentational**: páginas que hablan con el store y componentes que solo reciben `input()` y emiten `output()` | Componentes reutilizables y fáciles de probar | Componentes que inyectan servicios en cualquier nivel |
| D6 | **Puertos con clases abstractas** para lo que depende del navegador (almacenamiento del token, reloj, avisos, diálogos) | Inversión de dependencias: se cambian o simulan en pruebas sin tocar las features | Usar `sessionStorage`, `Date` o `Notification` directamente en los stores |
| D7 | **Reactive Forms tipados** con validadores que replican las reglas Joi | Estables y conocidos; los mensajes coinciden con los de la API | Signal Forms (evaluar cuando sean estables en la versión que usemos) |
| D8 | **PWA** con `@angular/pwa` (service worker de Angular) | Instalable, catálogo disponible sin conexión, avisos de recordatorios | App nativa / Capacitor (descartado por el equipo) |
| D9 | **Repositorio aparte**: `activebreak-web` | Ciclo de vida y despliegue independientes del backend | Monorepo con el backend (ver [riesgos](#22-riesgos-y-decisiones-abiertas)) |

---

## 2. Stack y versiones

Versiones estables publicadas en npm al escribir este documento (fijar la *minor* en `package.json` al crear el proyecto):

| Paquete | Versión | Uso |
| --- | --- | --- |
| `@angular/*` / `@angular/cli` | 22.3 | Framework y CLI (builder `@angular/build` con esbuild) |
| `typescript` | 6.0.x | Lo que exige Angular 22 (`>=6.0 <6.1`); **no** instalar TypeScript 7 |
| `bootstrap` | 5.3.9 | Estilos (se importa el SCSS, no el CSS compilado) |
| `@ng-bootstrap/ng-bootstrap` | 21.0 | Modal, offcanvas, dropdown, toast, collapse (pide `@angular/* ^22` y `@popperjs/core`) |
| `bootstrap-icons` | 1.13 | Iconos del diseño |
| `@popperjs/core` | 2.11 | Posicionamiento de dropdowns (lo pide ng-bootstrap) |
| `@fontsource/inter`, `@fontsource/plus-jakarta-sans` | 5.3 | Fuentes servidas desde el proyecto (funcionan sin conexión en la PWA) |
| `@angular/pwa` | 22.3 | Service worker y manifiesto |
| `vitest` | 5.x | Pruebas unitarias (runner por defecto del CLI) |
| `@playwright/test` | última | Pruebas de extremo a extremo |
| `angular-eslint` + `prettier` | última | Calidad y formato |

Configuración base:

- **Zoneless** (`provideZonelessChangeDetection()`), por defecto en proyectos nuevos de Angular 22: sin `zone.js`. Encaja con los signals.
- `strict: true` en TypeScript y `strictTemplates` en Angular.
- Alias de rutas en `tsconfig.json`: `@core/*`, `@shared/*`, `@features/*`, `@env/*`.

---

## 3. Principios de diseño

1. **Una feature, una carpeta.** Todo lo de «Metas» (rutas, página, componentes, store, llamadas HTTP) vive en `features/goals/`.
2. **Las features no se importan entre sí.** Lo que necesitan dos features sube a `shared/` (o a `core/` si es transversal).
3. **Flujo de datos en un solo sentido:** el componente dispara una acción del store → el store llama a la API → el store actualiza su estado → la vista se repinta porque lee signals.
4. **El estado se lee, no se escribe desde fuera.** Los stores exponen signals de solo lectura y métodos con nombre de intención (`load()`, `create()`, `retire()`).
5. **La API es la fuente de verdad.** El frontend replica validaciones para dar feedback rápido, pero nunca recalcula lo que la API ya devuelve (estado y progreso de las metas, `hasVideo`, etc.).
6. **Bootstrap primero.** Antes de escribir CSS se busca la clase o utilidad de Bootstrap; los componentes propios solo existen cuando se repite una composición.
7. **Mensajes al usuario en español, código en inglés** (igual que el backend).

---

## 4. Estructura de carpetas

```
activebreak-web/
├── public/
│   ├── icons/                         # Iconos de la PWA (192, 512, maskable)
│   └── manifest.webmanifest
├── src/
│   ├── main.ts
│   ├── index.html
│   ├── environments/
│   │   ├── environment.ts             # apiUrl: '/api' (proxy en desarrollo)
│   │   └── environment.prod.ts
│   ├── styles/                        # Estilos globales (ver sección 12)
│   └── app/
│       ├── app.ts                     # Componente raíz: solo <router-outlet />
│       ├── app.config.ts              # Providers globales
│       ├── app.routes.ts              # Rutas de primer nivel
│       │
│       ├── core/                      # Se instancia una vez; transversal a toda la app
│       │   ├── auth/
│       │   │   ├── auth.api.ts               # POST /login, POST /users
│       │   │   ├── session.store.ts          # Token, payload, usuario actual, expiración
│       │   │   ├── token-storage.ts          # Puerto (abstract) + SessionTokenStorage
│       │   │   ├── jwt.ts                    # decodeJwt()
│       │   │   └── guards/                   # authGuard, guestGuard, adminGuard
│       │   ├── http/
│       │   │   ├── api-url.ts                # InjectionToken API_URL
│       │   │   ├── api-response.ts           # ApiSuccess<T>, ApiFailure (cuerpo de la API)
│       │   │   ├── api-error.ts              # ApiError + toApiError()
│       │   │   └── interceptors/             # apiUrl, auth, error
│       │   ├── feedback/
│       │   │   ├── toast.service.ts          # Cola de toasts (signal)
│       │   │   └── confirm-dialog.ts         # Puerto (abstract) + NgbConfirmDialog
│       │   ├── time/
│       │   │   └── clock.ts                  # Puerto Clock + helpers de hora de Bogotá
│       │   ├── notifications/
│       │   │   └── reminder-scheduler.ts     # Puerto + BrowserReminderScheduler
│       │   ├── pwa/
│       │   │   └── install-prompt.service.ts
│       │   └── layout/
│       │       ├── shell/                    # Navbar + <router-outlet> + bottom nav + toasts
│       │       ├── navbar/
│       │       ├── bottom-nav/
│       │       └── session-expired-dialog/
│       │
│       ├── shared/                    # Reutilizable y sin estado propio de una feature
│       │   ├── models/                # Tipos de la API (guía §9): user, active-break, goal…
│       │   ├── data-access/           # Datos que usan varias features
│       │   │   ├── catalog.api.ts            # /active-breaks, /break-categories
│       │   │   ├── catalog.store.ts          # Catálogo + categorías en caché (root)
│       │   │   └── break-video.api.ts        # GET /active-breaks/:id/video
│       │   ├── ui/                    # Componentes presentacionales (ver sección 8)
│       │   ├── forms/                 # Validadores, FormField, mapeo de errores del servidor
│       │   ├── pipes/
│       │   └── utils/
│       │
│       └── features/
│           ├── auth/                  # Login, registro
│           ├── home/                  # Inicio
│           ├── breaks/                # Catálogo, detalle con video, pausa en curso + registro
│           ├── reminders/
│           ├── goals/
│           ├── history/
│           ├── profile/
│           └── admin/
│               ├── users/
│               ├── roles/
│               ├── organizations/
│               ├── categories/
│               └── breaks/            # Pausas y videos (subida)
├── ngsw-config.json
├── proxy.conf.json
├── Dockerfile
└── nginx.conf
```

### Anatomía de una feature

Todas las features siguen la misma forma. Ejemplo con Metas:

```
features/goals/
├── goals.routes.ts                # export default Routes (carga diferida)
├── data-access/
│   ├── goals.api.ts               # Solo HTTP: GET/POST/PUT/DELETE /goals
│   └── goals.store.ts             # Estado de la feature (signals)
├── pages/
│   └── goals-page/                # Smart: inyecta el store, orquesta
│       ├── goals-page.ts
│       ├── goals-page.html
│       └── goals-page.scss        # Solo si hace falta
├── components/                    # Presentational: input() / output()
│   ├── goal-card/
│   └── goal-form/
└── models/
    └── goal-form.model.ts         # Tipos propios de la vista (formulario, filtros)
```

| Carpeta | Qué puede inyectar | Qué no hace |
| --- | --- | --- |
| `pages/` | Stores de su feature, `SessionStore`, `CatalogStore`, `Router`, servicios de `core/feedback` | Llamar a `HttpClient` |
| `components/` | Nada (salvo utilidades puras) | Inyectar stores o APIs |
| `data-access/*.store.ts` | Su API, stores raíz, puertos de `core` | Tocar el DOM o navegar |
| `data-access/*.api.ts` | `HttpClient`, `API_URL` | Guardar estado |

---

## 5. Capas y reglas de dependencia

```mermaid
flowchart TD
  subgraph features
    P[pages · smart] --> C[components · presentational]
    P --> FS[feature store]
    FS --> FA[feature api]
  end
  P --> SH_UI[shared/ui]
  C --> SH_UI
  FS --> SH_DA[shared/data-access]
  FS --> CORE[core: session, feedback, time, notifications]
  FA --> HTTP[core/http]
  SH_DA --> HTTP
  HTTP --> API[(ActiveBreak API)]
```

Reglas (se revisan en code review y, si se puede, con `eslint-plugin-boundaries`):

| Desde → hacia | `core` | `shared` | otra feature |
| --- | --- | --- | --- |
| `features/*` | Sí | Sí | **No** |
| `shared/*` | Solo `core/http` y `core/time` | Sí | **No** |
| `core/*` | Sí | Solo `shared/ui`, `shared/models` (para el layout) | **No** |

- **Nada importa de `features/`** salvo `app.routes.ts`, y solo con `loadChildren`.
- Un componente de `shared/ui` no conoce la API: recibe datos ya preparados.

---

## 6. Mapa de features

| Feature | Rutas | Pantallas (guía §15.4) | Endpoints | Store |
| --- | --- | --- | --- | --- |
| `auth` | `/login`, `/registro` | Login, Registro | `POST /login`, `POST /users` | — (usa `SessionStore`) |
| `home` | `/inicio` | Inicio | goals, reminders, reminder-days, activity-history del usuario + catálogo | `HomeStore` (agrega datos de solo lectura) |
| `breaks` | `/pausas`, `/pausas/:id`, `/pausas/:id/en-curso` | Catálogo, Detalle con video, Pausa en curso | `/active-breaks/active`, `/active-breaks/:id`, `/active-breaks/:id/video`, `POST /activity-history` | `CatalogStore` (shared), `BreakSessionStore` (cronómetro + registro) |
| `reminders` | `/recordatorios` | Recordatorios | `/reminders`, `/reminder-days` | `RemindersStore` |
| `goals` | `/metas` | Metas | `/goals` | `GoalsStore` |
| `history` | `/historial` | Historial | `/activity-history/user/:id`, `DELETE /activity-history/:id` | `HistoryStore` |
| `profile` | `/perfil` | Mi perfil | `GET/PUT/DELETE /users/:id` | — (usa `SessionStore` + `ProfileApi`) |
| `admin/users` | `/admin/usuarios` | Admin · Usuarios | `/users`, `/roles`, `/organizations` | `AdminUsersStore` |
| `admin/roles` | `/admin/roles` | Admin · Roles | `/roles` | `RolesStore` |
| `admin/organizations` | `/admin/organizaciones` | Admin · Organizaciones | `/organizations`, `/users` (conteo) | `OrganizationsStore` |
| `admin/categories` | `/admin/categorias` | Admin · Categorías | `/break-categories`, `/active-breaks` (conteo) | `CategoriesAdminStore` |
| `admin/breaks` | `/admin/pausas` | Admin · Pausas y videos | `/active-breaks`, `PUT/DELETE /active-breaks/:id/video` | `BreaksAdminStore` |

Datos que comparten varias features y por eso viven en `shared/data-access`:

- **`CatalogStore`** (raíz, en caché): pausas activas y categorías. Lo usan catálogo, inicio (sugerida), historial (nombre de la pausa por `breakId`) y el registro de una pausa. Se invalida cuando el admin crea, edita o retira una pausa o una categoría.
- **`SessionStore`** (en `core/auth`): usuario actual, rol y token.

El resto de datos es **por página**: se cargan al entrar en la ruta y no se cachean entre pantallas. Así no hay que coordinar invalidaciones (por ejemplo, al registrar una pausa, Metas e Historial se recargan solas la próxima vez que se abren).

---

## 7. Core: lo transversal

### 7.1 Sesión y autenticación

Se separa lo que en el anexo A.3 de la guía es un solo servicio, para cumplir responsabilidad única:

| Pieza | Responsabilidad |
| --- | --- |
| `AuthApi` | `login()` y `register()` contra la API. Nada más. |
| `TokenStorage` (puerto) | Guardar, leer y borrar el token. Implementación: `SessionTokenStorage` (`sessionStorage`). |
| `decodeJwt()` | Función pura: token → `{ id, email, role, exp }`. |
| `SessionStore` | Estado de la sesión: token, payload, usuario (`GET /users/:id`), `isAdmin`, temporizador de expiración, `login()`, `logout()`, `expire()`. |

```ts
// core/auth/session.store.ts (resumen)
@Injectable({ providedIn: 'root' })
export class SessionStore {
  private readonly api = inject(AuthApi);
  private readonly users = inject(UsersApi);
  private readonly storage = inject(TokenStorage);
  private readonly clock = inject(Clock);

  private readonly token = signal<string | null>(this.storage.read());
  private readonly currentUser = signal<User | null>(null);

  readonly payload = computed(() => {
    const t = this.token();
    const p = t ? decodeJwt(t) : null;
    return p && p.exp * 1000 > this.clock.now().getTime() ? p : null;
  });
  readonly isAuthenticated = computed(() => this.payload() !== null);
  readonly isAdmin = computed(() => this.payload()?.role === 'admin');
  readonly userId = computed(() => this.payload()?.id ?? null);
  readonly user = this.currentUser.asReadonly();

  async login(credentials: LoginRequest): Promise<void> { /* api.login → storage.save → token.set → loadUser → scheduleExpiry */ }
  logout(): void { /* storage.clear, token.set(null), currentUser.set(null), navegar a /login */ }
  expire(): void { /* logout + abrir el modal «Tu sesión terminó» con la URL de retorno */ }
}
```

### 7.2 Feedback al usuario

- **`ToastService`**: `signal<Toast[]>` con `success()`, `error()`, `info()`; el `ToastContainer` del shell los pinta con `ngb-toast`.
- **`ConfirmDialog`** (puerto): `confirm({ title, body, confirmLabel, danger })` → `Promise<boolean>`. Implementación con `NgbModal` y el componente del diseño (`BS/Modal`).

### 7.3 Tiempo

- **`Clock`** (puerto): `now(): Date`. En pruebas se usa un reloj fijo.
- Helpers puros en `core/time`: `todayInBogota()`, `toBogotaDateString()`, `startOfWeek()`, `nextReminderAt(reminders, now)`. La API trabaja en America/Bogota (UTC−5, sin horario de verano); ver la guía, sección 11.
- `DATE_PIPE_DEFAULT_OPTIONS` con `timezone: '-0500'` para que todos los `date` de las plantillas muestren hora de Bogotá.

### 7.4 Layout

- **`Shell`**: navbar (`BS/Navbar`, variante admin según `SessionStore.isAdmin()`), `<router-outlet>`, barra inferior en móvil (`AB/Mobile Bottom Nav`, visible con `d-sm-none`), contenedor de toasts y banner de «Sin conexión».
- La navbar usa `NgbCollapse` y un `NgbOffcanvas` por debajo de 992 px; los dropdowns de usuario y de administración usan `NgbDropdown`.

---

## 8. Shared: componentes, pipes y validadores reutilizables

### 8.1 Componentes de `shared/ui`

Prefijo de selector: `ab-`. Todos son presentacionales, `ChangeDetectionStrategy.OnPush` y con `input()` / `output()` / `model()`.

| Componente | Equivale en Figma | API pública (resumen) | Dónde se usa |
| --- | --- | --- | --- |
| `ab-page-header` | Cabecera de cada pantalla | `title`, `subtitle`, `eyebrow?`; acciones por `<ng-content>` | Todas las páginas |
| `ab-stat-card` | Tarjetas de Inicio e Historial | `label`, `value`, `hint?` | Inicio, Historial |
| `ab-empty-state` | «Lista vacía» | `icon`, `title`, `message?`; botón por `<ng-content>` | Listados |
| `ab-loading` | `BS/Placeholder Card`, `BS/Spinner` | `variant: 'cards' \| 'list' \| 'spinner'`, `count` | Listados y detalle |
| `ab-badge` | `BS/Badge` | `variant`, `label` | Estados, intensidad, video |
| `ab-progress` | `BS/Progress` | `value` (0–100); verde al 100 % | Metas, Inicio, subida de video |
| `ab-segmented` | `.nav-pills` | `options: {value,label}[]`, `model value` | Filtros de intensidad, estado, rango |
| `ab-search-input` | Campo «Buscar» | `placeholder`; `output search` con *debounce* | Catálogo, admin |
| `ab-form-field` | `BS/Form Field` | `label`, `hint?`, `control`; muestra el error del control | Todos los formularios |
| `ab-day-picker` | `BS/Day Toggle` | `ControlValueAccessor` de `Weekday[]` | Recordatorios |
| `ab-video-player` | Reproductor 16:9 | `src`, `mimeType`; `output expired` si el video falla (URL vencida) | Detalle, admin |
| `ab-file-drop` | Zona de carga de video | `accept`, `maxBytes`; `output fileSelected` | Admin · Pausas |
| `ab-api-alert` | `BS/Alert` | `error: ApiError \| null`; pinta `message` y `errors[]` | Formularios |
| `ab-break-card` | Tarjeta del catálogo | `activeBreak`, `categoryName`; `output open` | Catálogo, Inicio |

No se crean envoltorios para lo que Bootstrap ya resuelve con una clase (`btn`, `card`, `table`, `list-group`). Un `<button class="btn btn-primary">` se escribe tal cual.

### 8.2 Pipes

| Pipe | Ejemplo |
| --- | --- |
| `intensityLabel` / `intensityVariant` | `'low'` → «Baja» / `success-subtle` |
| `goalStatusLabel` / `goalStatusVariant` | `'expired'` → «Vencida» / `secondary-subtle` |
| `weekdayLabel` | `'monday'` → «Lunes» (o «L» con `'short'`) |
| `minutes` | `5` → «5 min» |

Las etiquetas salen de la tabla 13.3 de la guía.

### 8.3 `shared/forms`

- **Validadores** que replican Joi: `nameValidator`, `passwordValidator`, `taxIdValidator` (dígito de verificación, guía 13.2), `timeRangeValidator`, `goalDatesValidator`, `matchValidator` (confirmar contraseña), `videoFileValidator` (tipo y 50 MB).
- **`ab-form-field`** muestra el primer error del control con el texto en español.
- **`applyServerErrors(form, apiError, matchers)`**: la API devuelve `errors[]` como frases, no como pares campo → mensaje. Cada formulario declara qué palabra identifica a cada campo (`{ email: /correo/i, password: /contraseña/i }`). Los mensajes que encajan se ponen en su control (`setErrors({ server: msg })`); el resto va al `ab-api-alert`.

---

## 9. Gestión de estado con signals

### 9.1 Niveles de estado

| Nivel | Dónde vive | Ejemplos | Ciclo de vida |
| --- | --- | --- | --- |
| **Global** | Servicio `providedIn: 'root'` | `SessionStore`, `CatalogStore`, `ToastService` | Toda la sesión |
| **De feature** | Servicio `@Injectable()` registrado en `providers` de la ruta | `GoalsStore`, `RemindersStore`, `HistoryStore` | Mientras se esté dentro de la ruta; se destruye al salir |
| **De componente** | `signal()` dentro del componente | Pestaña seleccionada, modal abierto, texto del buscador | Lo que viva el componente |
| **De formulario** | `FormGroup` tipado | Campos y validación | Lo que viva el formulario |

Regla: el estado se coloca en el nivel **más bajo** que lo necesite.

### 9.2 La base: `Store<T>`

Una clase base pequeña da la misma forma a todos los stores (lectura con `select`, escritura con `patch` solo desde dentro):

```ts
// shared/data-access/store.ts
import { Signal, WritableSignal, computed, signal } from '@angular/core';

export type RequestStatus = 'idle' | 'loading' | 'success' | 'error';

export abstract class Store<T extends object> {
  readonly #state: WritableSignal<T>;
  readonly state: Signal<T>;

  protected constructor(initialState: T) {
    this.#state = signal(initialState);
    this.state = this.#state.asReadonly();
  }

  protected select<R>(projector: (state: T) => R): Signal<R> {
    return computed(() => projector(this.#state()));
  }

  protected patch(partial: Partial<T>): void {
    this.#state.update(state => ({ ...state, ...partial }));
  }
}
```

### 9.3 Ejemplo completo: `GoalsStore`

```ts
// features/goals/data-access/goals.store.ts
interface GoalsState {
  goals: GoalWithProgress[];
  filter: GoalStatus | 'all';
  status: RequestStatus;
  error: ApiError | null;
  saving: boolean;
}

const initialState: GoalsState = { goals: [], filter: 'all', status: 'idle', error: null, saving: false };

@Injectable()
export class GoalsStore extends Store<GoalsState> {
  private readonly api = inject(GoalsApi);
  private readonly session = inject(SessionStore);
  private readonly toast = inject(ToastService);

  // Selectores
  readonly goals = this.select(s => s.goals);
  readonly filter = this.select(s => s.filter);
  readonly loading = this.select(s => s.status === 'loading');
  readonly error = this.select(s => s.error);
  readonly saving = this.select(s => s.saving);
  readonly visibleGoals = computed(() => {
    const f = this.filter();
    return f === 'all' ? this.goals() : this.goals().filter(g => g.status === f);
  });
  readonly currentGoal = computed(() => this.goals().find(g => g.status === 'in_progress') ?? null);

  constructor() {
    super(initialState);
  }

  // Acciones
  setFilter(filter: GoalsState['filter']): void {
    this.patch({ filter });
  }

  async load(): Promise<void> {
    this.patch({ status: 'loading', error: null });
    try {
      const goals = await firstValueFrom(this.api.listByUser(this.session.userId()!));
      this.patch({ goals, status: 'success' });
    } catch (e) {
      this.patch({ status: 'error', error: toApiError(e) });
    }
  }

  async create(body: CreateGoalRequest): Promise<boolean> {
    this.patch({ saving: true, error: null });
    try {
      const res = await firstValueFrom(this.api.create({ ...body, userId: this.session.userId()! }));
      this.toast.success(res.message);
      await this.load(); // la API recalcula estado y progreso
      return true;
    } catch (e) {
      this.patch({ error: toApiError(e) }); // 409 por metas cruzadas → se ve junto al formulario
      return false;
    } finally {
      this.patch({ saving: false });
    }
  }

  async remove(goalId: number): Promise<void> {
    try {
      const res = await firstValueFrom(this.api.remove(goalId));
      this.toast.success(res.message);
      await this.load();
    } catch (e) {
      this.toast.error(toApiError(e).message);
    }
  }
}
```

```ts
// features/goals/goals.routes.ts
// Las páginas y las rutas se exportan con `export default` para cargarlas con loadChildren/loadComponent
export default [
  { path: '', component: GoalsPage, providers: [GoalsStore, GoalsApi], title: 'Metas · ActiveBreak' },
] satisfies Routes;
```

```ts
// features/goals/pages/goals-page/goals-page.ts
@Component({
  selector: 'ab-goals-page',
  imports: [PageHeader, Segmented, GoalCard, GoalForm, Loading, EmptyState, ApiAlert],
  templateUrl: './goals-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GoalsPage {
  protected readonly store = inject(GoalsStore);
  private readonly confirm = inject(ConfirmDialog);

  // Estado de componente: solo le importa a esta vista
  protected readonly formOpen = signal(false);
  protected readonly filters: SegmentedOption<GoalStatus | 'all'>[] = [
    { value: 'all', label: 'Todas' },
    { value: 'in_progress', label: 'En curso' },
    { value: 'completed', label: 'Cumplidas' },
    { value: 'expired', label: 'Vencidas' },
  ];

  constructor() {
    this.store.load();
  }

  protected async save(body: CreateGoalRequest): Promise<void> {
    if (await this.store.create(body)) this.formOpen.set(false);
  }

  protected async remove(goal: GoalWithProgress): Promise<void> {
    if (await this.confirm.confirm({ title: '¿Eliminar esta meta?', danger: true })) {
      await this.store.remove(goal.id);
    }
  }
}
```

```html
<!-- goals-page.html -->
<ab-page-header title="Metas semanales" subtitle="El avance se calcula con tu historial.">
  <button class="btn btn-primary" (click)="formOpen.set(true)">+ Nueva meta</button>
</ab-page-header>

<ab-segmented [options]="filters" [value]="store.filter()" (valueChange)="store.setFilter($event)" />

@if (store.loading()) {
  <ab-loading variant="cards" [count]="3" />
} @else {
  @for (goal of store.visibleGoals(); track goal.id) {
    <ab-goal-card [goal]="goal" (remove)="remove(goal)" />
  } @empty {
    <ab-empty-state icon="bullseye" title="Aún no tienes metas" />
  }
}

@if (formOpen()) {
  <ab-goal-form [saving]="store.saving()" [error]="store.error()" (submitted)="save($event)" (cancelled)="formOpen.set(false)" />
}
```

### 9.4 Reglas para los stores

1. **Signals de solo lectura hacia fuera**; el estado solo cambia con métodos del propio store.
2. **Derivar, no duplicar:** filtros, conteos y totales son `computed`, nunca un campo más del estado.
3. **Cada acción asíncrona deja rastro en el estado** (`status`, `saving`, `error`) para que la vista pinte cargas y errores sin lógica extra.
4. **Tras crear, editar o eliminar se recarga desde la API** cuando el servidor recalcula datos (metas, historial). Es más simple y siempre correcto; no hay paginación ni listados enormes.
5. **`effect()` solo para efectos fuera de Angular** (programar avisos, escribir en `sessionStorage`), nunca para copiar un signal en otro.
6. **RxJS solo donde aporta** (debounce del buscador, progreso de la subida de video con `HttpEventType.UploadProgress`). Las llamadas simples se convierten con `firstValueFrom`.

`@ngrx/signals` (SignalStore) queda como opción si un store crece mucho; la forma de `Store<T>` es parecida y la migración sería local.

---

## 10. Inyección de dependencias

### 10.1 Qué se provee y dónde

```ts
// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding(), withViewTransitions(), withPreloading(PreloadAllModules)),
    // Sin withFetch(): el backend de fetch no emite el progreso de subida que necesita el video
    provideHttpClient(withInterceptors([apiUrlInterceptor, authInterceptor, errorInterceptor])),
    provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode(), registrationStrategy: 'registerWhenStable:30000' }),
    { provide: API_URL, useValue: environment.apiUrl },
    { provide: DATE_PIPE_DEFAULT_OPTIONS, useValue: { timezone: '-0500' } },
    { provide: LOCALE_ID, useValue: 'es-CO' },
    // Puertos → implementaciones
    { provide: TokenStorage, useClass: SessionTokenStorage },
    { provide: Clock, useClass: SystemClock },
    { provide: ConfirmDialog, useClass: NgbConfirmDialog },
    { provide: ReminderScheduler, useClass: BrowserReminderScheduler },
    { provide: ErrorHandler, useClass: GlobalErrorHandler },
  ],
};
```

(Registrar los datos de locale con `registerLocaleData(localeEsCo)` en `main.ts`.)

### 10.2 Puertos (clases abstractas como token)

Se usan **clases abstractas** en vez de `InjectionToken<Interface>` porque sirven a la vez de tipo y de token, y se inyectan con `inject(TokenStorage)`:

```ts
// core/auth/token-storage.ts
export abstract class TokenStorage {
  abstract read(): string | null;
  abstract save(token: string): void;
  abstract clear(): void;
}

@Injectable()
export class SessionTokenStorage extends TokenStorage {
  private static readonly KEY = 'activebreak.token';
  read() { return sessionStorage.getItem(SessionTokenStorage.KEY); }
  save(token: string) { sessionStorage.setItem(SessionTokenStorage.KEY, token); }
  clear() { sessionStorage.removeItem(SessionTokenStorage.KEY); }
}
```

| Puerto | Implementación | Doble en pruebas |
| --- | --- | --- |
| `TokenStorage` | `SessionTokenStorage` | `MemoryTokenStorage` |
| `Clock` | `SystemClock` | `FixedClock(new Date('2026-12-05T10:00:00-05:00'))` |
| `ConfirmDialog` | `NgbConfirmDialog` | Uno que devuelve `true` o `false` |
| `ReminderScheduler` | `BrowserReminderScheduler` (Notification API + service worker) | Uno que registra las llamadas |

### 10.3 Reglas

- Siempre `inject()` (no inyección por constructor).
- `providedIn: 'root'` solo para servicios realmente globales; los stores de feature se registran en la ruta.
- Valores de configuración con `InjectionToken` (`API_URL`), nunca importando `environment` dentro de servicios.

---

## 11. SOLID aplicado al proyecto

| Principio | Cómo se aplica aquí |
| --- | --- |
| **S** — Responsabilidad única | `*.api.ts` solo hace HTTP; `*.store.ts` solo gestiona estado; las páginas orquestan; los componentes presentan. La sesión se reparte entre `AuthApi`, `TokenStorage`, `decodeJwt` y `SessionStore`. |
| **O** — Abierto/cerrado | Los errores HTTP se tratan en interceptores encadenados: añadir un caso (p. ej. modo mantenimiento) es añadir un interceptor, no tocar los existentes. `ab-badge` recibe una variante en vez de tener un `if` por estado. |
| **L** — Sustitución de Liskov | Cualquier implementación de `TokenStorage`, `Clock` o `ReminderScheduler` sirve donde se espera el puerto (memoria en pruebas, `localStorage` si un día se decide). |
| **I** — Segregación de interfaces | Puertos pequeños y específicos (`ConfirmDialog.confirm()`, `Clock.now()`); los componentes presentacionales reciben solo los datos que pintan, no el store entero. |
| **D** — Inversión de dependencias | Stores y páginas dependen de abstracciones (`TokenStorage`, `Clock`, `ConfirmDialog`, `API_URL`); las implementaciones concretas se eligen solo en `app.config.ts`. |

Otras prácticas: **DRY** con `shared/ui` y validadores comunes; **KISS** recargando tras mutaciones en vez de sincronizar cachés; **YAGNI**: no se añade paginación ni internacionalización hasta que la API o el producto lo pidan.

---

## 12. Estilos globales y de componentes

### 12.1 Estructura

```
src/styles/
├── styles.scss               # Punto de entrada (angular.json → styles)
├── _variables.scss           # Overrides de Bootstrap (antes de importarlo)
├── _bootstrap.scss           # Imports selectivos de Bootstrap
├── _tokens.scss              # Custom properties propias (:root { --ab-… })
├── base/
│   ├── _typography.scss      # @fontsource (Inter, Plus Jakarta Sans), títulos, .font-heading
│   └── _layout.scss          # Shell, alturas, espacio para la barra inferior
├── components/               # Extensiones globales de componentes de Bootstrap
│   ├── _card.scss
│   ├── _navbar.scss
│   ├── _badge.scss
│   └── _video.scss
└── utilities/
    └── _utilities.scss       # Utilidades nuevas con la API de utilidades de Bootstrap
```

```scss
// styles.scss
@import "variables";
@import "bootstrap";            // _bootstrap.scss
@import "base/icons";           // solo los iconos de icons.json (npm run icons)
@import "tokens";
@import "base/typography";
@import "base/layout";
@import "components/card";
@import "components/navbar";
@import "components/badge";
@import "components/video";
@import "utilities/utilities";
```

```scss
// _variables.scss — mismos valores que la colección «Bootstrap 5 / Theme» de Figma
$primary: #0d7068;
$dark: #10282b;
$body-color: #10282b;
$body-tertiary-bg: #f4f7f6;
$border-color: #dee2e6;
$font-family-sans-serif: "Inter", system-ui, -apple-system, "Segoe UI", sans-serif;
$headings-font-family: "Plus Jakarta Sans", $font-family-sans-serif;
$headings-font-weight: 800;
$h1-font-size: 2rem;          // 32 px (títulos de página)
$h2-font-size: 1.5rem;
$h3-font-size: 1.375rem;
$h4-font-size: 1.25rem;       // títulos de sección y modales
$h5-font-size: 1.125rem;      // títulos de tarjeta
$body-secondary-color: #4f6466;
$border-radius: .375rem;
$enable-shadows: false;
$enable-dark-mode: false;     // el diseño v2.0 solo tiene modo claro
```

La equivalencia completa entre Figma y Bootstrap (colores, tipografía, espacios e iconos) está en [design/README.md §3–4](design/README.md#3-componentes-de-figma-a-bootstrap).

Bootstrap 5.3 todavía usa `@import` de Sass, que Dart Sass marca como obsoleto. Para no llenar la consola de avisos, en `angular.json` → `build.options.stylePreprocessorOptions.sass.silenceDeprecations: ["import", "global-builtin", "color-functions"]` (`mixed-decls` ya no existe en Dart Sass y avisa si se silencia).

Iconos: el CSS completo de `bootstrap-icons` añade ~90 kB al bundle inicial (supera el presupuesto). Por eso `scripts/generate-icons.mjs` genera `styles/base/_icons.scss` solo con los nombres de `icons.json`: para usar un icono nuevo se añade ahí y se ejecuta `npm run icons`.

En `_bootstrap.scss` se importan solo las partes que usa el diseño (functions, variables, maps, mixins, utilities, root, reboot, type, containers, grid, buttons, forms, nav, navbar, card, badge, alert, progress, list-group, close, toasts, modal, offcanvas, dropdown, placeholders, spinners, helpers, utilities/api). Así el CSS final es más pequeño.

### 12.2 Reglas

1. **Primero utilidades de Bootstrap** (`d-flex`, `gap-3`, `mb-4`, `text-secondary`…).
2. Si una combinación se repite en varias features, se convierte en **componente de `shared/ui`** o en una **clase global** en `styles/components/`.
3. El `.scss` de un componente solo lleva lo que es exclusivo de ese componente; usa `:host`, variables de Bootstrap (`var(--bs-primary)`) o tokens `--ab-*`, nunca colores escritos a mano.
4. Prohibido `::ng-deep`, `!important` y estilos en línea.
5. Encapsulación por defecto (`Emulated`).
6. Puntos de corte de Bootstrap: el diseño web es `lg` (≥ 992 px) y el móvil `< 576 px`.

---

## 13. Formularios y validación

- **Reactive Forms tipados** (`FormGroup<{ email: FormControl<string> … }>`, `nonNullable: true`).
- Los validadores de `shared/forms` dan los mismos límites y textos que la guía (sección 13.1). Ejemplos: nombre de 5 a 150, contraseña de 8 a 64 con letra y número, frecuencia de 15 a 240 minutos, meta de 1 a 50 pausas y máximo 7 días.
- Los errores se muestran al salir del campo (`touched`) o al intentar enviar (se marcan todos con `markAllAsTouched()`).
- Botón de enviar deshabilitado y con `spinner-border-sm` mientras el store tiene `saving`.
- Errores del servidor: `applyServerErrors` (sección 8.3) + `ab-api-alert` para lo que no es de un campo. Los `409` se muestran tal cual llegan en `message`.
- Formularios de edición: enviar solo lo que cambió (`PUT` parcial), comparando con el valor inicial.

---

## 14. Rutas, guards y carga diferida

```ts
// app.routes.ts
export const routes: Routes = [
  { path: 'login', canMatch: [guestGuard], loadComponent: () => import('@features/auth/pages/login-page/login-page') },
  { path: 'registro', canMatch: [guestGuard], loadComponent: () => import('@features/auth/pages/register-page/register-page') },
  {
    path: '',
    component: Shell,
    canMatch: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      { path: 'inicio', loadChildren: () => import('@features/home/home.routes') },
      { path: 'pausas', loadChildren: () => import('@features/breaks/breaks.routes') },
      { path: 'recordatorios', loadChildren: () => import('@features/reminders/reminders.routes') },
      { path: 'metas', loadChildren: () => import('@features/goals/goals.routes') },
      { path: 'historial', loadChildren: () => import('@features/history/history.routes') },
      { path: 'perfil', loadChildren: () => import('@features/profile/profile.routes') },
      { path: 'admin', canMatch: [adminGuard], loadChildren: () => import('@features/admin/admin.routes') },
    ],
  },
  { path: '**', loadComponent: () => import('@core/layout/not-found/not-found') },
];
```

- **`authGuard`**: sin sesión válida → `/login?returnUrl=…`.
- **`guestGuard`**: con sesión → `/inicio`.
- **`adminGuard`**: `role !== 'admin'` → página «No tienes permiso». El guard es comodidad de UI: la seguridad real está en la API (`403`).
- `withComponentInputBinding()` para recibir `:id` como `input()` en la página de detalle.
- `title` en cada ruta para el título de la pestaña.

---

## 15. HTTP y manejo de errores

### 15.1 Cadena de interceptores

| Orden | Interceptor | Qué hace |
| --- | --- | --- |
| 1 | `apiUrlInterceptor` | Antepone `API_URL` a las rutas relativas (`/goals` → `/api/goals`). |
| 2 | `authInterceptor` | Añade `Authorization: Bearer …` salvo en `POST /login`, `POST /users` y `/health`. |
| 3 | `errorInterceptor` | Convierte el error en `ApiError` y aplica la tabla de abajo. |

```ts
// core/http/api-error.ts — error ya normalizado para la UI
// (no confundir con ApiFailure, que es el cuerpo { success: false, message, errors } de la API)
export interface ApiError {
  status: number;          // 0 = sin conexión
  message: string;         // message de la API o texto genérico
  errors: string[];        // errors[] de la API
}
```

### 15.2 Qué se hace con cada código

| Código | Lo resuelve | Comportamiento (diseño §15.4.16) |
| --- | --- | --- |
| 400, 409 | La pantalla (store → `error`) | Errores en campos y `ab-api-alert` |
| 401 | Interceptor | `SessionStore.expire()` → modal «Tu sesión terminó» (salvo en `/login`, donde es «Credenciales inválidas») |
| 403 | La pantalla | Página o aviso de «No tienes permiso»; **no** cierra sesión |
| 404 | La pantalla | Estado vacío «No encontramos lo que buscas» (en video: aviso «sin video») |
| 429 | La pantalla | `alert-warning` y botón deshabilitado |
| 500 | Interceptor | Toast genérico; el error sigue hacia la pantalla para quitar el `loading` |
| 503 | La pantalla | Solo en video: aviso y la pausa se puede hacer igual |
| 0 | Interceptor | Banner «Sin conexión» |

`GlobalErrorHandler` registra errores no controlados (en desarrollo, consola; en producción se puede conectar un servicio de monitoreo más adelante).

---

## 16. PWA: instalación, caché y avisos

### 16.1 Service worker (`ngsw-config.json`)

| Grupo | Qué | Estrategia |
| --- | --- | --- |
| `assetGroups.app` | `index.html`, JS, CSS, fuentes | `prefetch` |
| `assetGroups.assets` | Iconos e imágenes | `lazy` |
| `dataGroups.catalog` | `/api/active-breaks/active*`, `/api/break-categories*` | `freshness` (red primero, caché si no hay red), `maxAge: 1d` |
| — | Videos, `/api/login`, endpoints que escriben, datos de usuario | **Sin caché** (videos: decisión del acta; datos personales: privacidad) |

### 16.2 Avisos de recordatorios

La API no envía notificaciones (guía §12.4 y §14). El `BrowserReminderScheduler`:

1. Pide permiso con `Notification.requestPermission()` cuando el usuario guarda su primer recordatorio, no al abrir la app.
2. Con un `effect()` sobre los recordatorios activos, calcula el próximo aviso de cada uno (`nextReminderAt`, hora de Bogotá, días de la semana) y programa un `setTimeout`.
3. Muestra el aviso con `ServiceWorkerRegistration.showNotification()`. Al tocarlo se abre `/pausas`.
4. Se reprograma al cambiar los recordatorios, al volver a la pestaña (`visibilitychange`) y al iniciar sesión, y se cancela al cerrar sesión.

Limitación que hay que comunicar: sin push del servidor, los avisos solo salen mientras la app (o la PWA instalada) está abierta o en segundo plano reciente.

### 16.3 Instalación

`InstallPromptService` guarda el evento `beforeinstallprompt` y lo expone como signal; la tarjeta «Instala ActiveBreak» del login móvil lo usa.

---

## 17. Accesibilidad y rendimiento

**Accesibilidad**

- Contraste: el verde `#0d7068` sobre blanco cumple AA para texto normal.
- Cada `form-control` con su `<label for>`; los errores se asocian con `aria-describedby` (lo hace `ab-form-field`).
- Foco visible (el anillo de Bootstrap), orden de tabulación lógico y foco atrapado en modales (ng-bootstrap lo hace).
- `aria-live="polite"` en el contenedor de toasts y en los avisos de error.
- Videos con controles nativos del navegador.

**Rendimiento**

- Todas las features con carga diferida; `@defer (on viewport)` para el reproductor de video y para las tablas largas de admin.
- `OnPush` en todos los componentes y `track` en todos los `@for`.
- Bootstrap importado por partes; iconos como fuente (`bootstrap-icons`), generando solo las clases que se usan (`icons.json`).
- Presupuestos en `angular.json`: aviso a 550 kB y error a 1 MB para el bundle inicial (sin comprimir; ≈ 105 kB gzip). Angular + router + http ocupan ≈ 320 kB y el CSS de Bootstrap ≈ 190 kB, así que el margen real lo dan las features diferidas, que no cuentan.

---

## 18. Pruebas

| Tipo | Herramienta | Qué se prueba | Objetivo |
| --- | --- | --- | --- |
| Unitarias | Vitest + `TestBed` | Stores (con API simulada), validadores, `decodeJwt`, helpers de hora de Bogotá, `nextReminderAt`, NIT, pipes, interceptores, guards | ≥ 80 % en `core/`, `shared/` y `data-access/` |
| Componentes | Vitest + `TestBed` | Componentes de `shared/ui` y formularios principales (entradas, salidas, errores) | Los de `shared/ui` y los formularios con reglas |
| Extremo a extremo | Playwright | Registro → login → registrar una pausa → ver meta e historial; recordatorio con días; admin sube un video | Flujos de cada fase contra la API en Docker con datos de prueba |

Los puertos (`Clock`, `TokenStorage`, `ReminderScheduler`) hacen que las pruebas no dependan de la hora real ni del navegador.

---

## 19. Convenciones de código

- **Nombres de archivo** según la guía de estilo actual de Angular: sin sufijo `.component` (`goals-page.ts` con la clase `GoalsPage`). Servicios con sufijo de su papel: `goals.api.ts`, `goals.store.ts`, `auth.guard.ts`, `error.interceptor.ts`.
- **Selectores** con prefijo `ab-`.
- **Plantillas** con control de flujo nuevo (`@if`, `@for`, `@switch`, `@defer`); nada de `*ngIf` ni `*ngFor`.
- **Componentes**: `input()`, `output()`, `model()`, `viewChild()`; `host: {}` en vez de `@HostBinding`/`@HostListener`.
- **Sin `any`**; los tipos de la API viven en `shared/models` y se copian de la guía §9.
- **Idioma**: código, nombres y rutas internas en inglés; textos visibles en español. Las rutas de la URL van en español porque las ve el usuario (`/recordatorios`).
- **Calidad**: ESLint (`angular-eslint`) y Prettier en el pre-commit; PR con build, lint y pruebas en verde.
- **Ramas**: `feature/<feature>-<descripcion>` desde `main`; una PR por historia de usuario.

---

## 20. Entornos, build y despliegue

- **Desarrollo**: `ng serve` con `proxy.conf.json` (`/api` → `http://localhost:3000`), así no hace falta tocar CORS. Alternativa: la API en Docker ya permite `http://localhost:4200`.
- **Producción**: `ng build` → imagen Docker multi-etapa (Node para compilar, `nginx:alpine` para servir) con `try_files $uri /index.html` para las rutas del SPA. `ngsw-worker.js` sin caché en nginx.
- **API_URL en producción**: mismo dominio detrás de un proxy (`/api`) para evitar CORS, o la URL pública del backend añadida a `CORS_ORIGINS` en el `.env` de la API.
- **CI (GitHub Actions)**: en cada PR, `npm ci`, lint, pruebas unitarias y build. En `main`, imagen Docker publicada (igual que el backend).

---

## 21. Plan de trabajo por fases

Cada fase termina con algo usable y con sus pruebas. Las fases 2 a 5 se pueden repartir entre personas porque son features independientes una vez existe la fase 1.

| Fase | Entregable | Incluye | Pantallas |
| --- | --- | --- | --- |
| **0. Arranque** | Proyecto vacío que compila, se prueba y se despliega | `ng new` (zoneless, SCSS, Vitest), Bootstrap con el tema, ng-bootstrap, fuentes, alias, ESLint + Prettier, environments, proxy, CI, Dockerfile | — |
| **1. Núcleo y acceso** | Se puede entrar, salir y navegar | `core/http` (interceptores y `ApiError`), sesión y guards, `ToastService`, `ConfirmDialog`, `Clock`, Shell con navbar y barra inferior, `shared/ui` base (`page-header`, `form-field`, `api-alert`, `loading`, `empty-state`, `badge`), modelos de la API | Login, Registro, «Sin permiso», 404 |
| **2. Pausas** | El usuario hace y registra una pausa con video | `CatalogStore`, filtros, `ab-break-card`, `ab-video-player` con URL firmada y sus estados (404/503/vencida), `BreakSessionStore` (cronómetro), modal de registro con la regla «incompleta = 0 min» | Catálogo, Detalle con video, Pausa en curso |
| **3. Recordatorios y PWA** | Avisos funcionando | `RemindersStore` (recordatorio + días en dos pasos, máximo 3 activos), `ab-day-picker`, `BrowserReminderScheduler`, service worker, manifiesto, instalación | Recordatorios |
| **4. Progreso y perfil** | El usuario ve su avance | `GoalsStore`, `HistoryStore` (rangos y estadísticas en el cliente), `HomeStore`, perfil con `healthLevel`, cambio de contraseña y desactivación | Metas, Historial, Inicio, Mi perfil |
| **5. Administración** | El admin gestiona todo | Stores y pantallas de usuarios, roles, organizaciones (NIT), categorías y pausas con subida de video (progreso, validación de tipo y tamaño, retirar) | Las 5 de admin |
| **6. Cierre** | Lista para entregar | Pruebas e2e de los flujos, revisión de accesibilidad, presupuestos de tamaño, modo sin conexión, despliegue | Estados y errores |

**Definición de terminado de cada historia**

- La pantalla coincide con el diseño v2.0 en web y móvil.
- Usa los endpoints y reglas de la guía; los mensajes de la API se muestran sin cambios.
- Estados de carga, vacío y error implementados.
- Pruebas unitarias del store y de los validadores nuevos.
- Lint, pruebas y build en verde en la PR.

---

## 22. Riesgos y decisiones abiertas

| Tema | Riesgo o pregunta | Propuesta |
| --- | --- | --- |
| Repositorio | ¿Repo aparte o monorepo con el backend? | **Decidido:** repo aparte `activebreak-web` (D9). Este documento se queda junto a la guía de la API; el proyecto lo resume en su `CLAUDE.md` local |
| Token en `sessionStorage` | Expuesto si hubiera XSS; se pierde al cerrar la pestaña | Aceptable para la v1 (Angular escapa las plantillas). El puerto `TokenStorage` permite cambiarlo |
| Avisos sin push | No llegan con la app cerrada | Comunicarlo en la UI; Web Push requeriría trabajo en el backend |
| Almacenamiento de videos | Sin variables `S3_*` los endpoints de video dan 503 | La UI ya contempla el 503; configurar Supabase Storage antes de la fase 2 |
| Sin paginación | Listados de admin grandes | Paginar y filtrar en el cliente; pedir paginación al backend si crecen |
| Nombre de la organización para usuarios | `/organizations` es solo admin | El perfil muestra «asignada»; pedir un endpoint si se necesita el nombre |
| Rol `wellness_manager` | Sin permisos definidos (pendiente del acta) | La UI lo trata como `user` hasta que se defina |
| Signal Forms | Puede volverse estable en Angular 22.x | Revisar al empezar la fase 0; la decisión base es Reactive Forms |
