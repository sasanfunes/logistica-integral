# CLAUDE.md — Logística Integral

Guía para trabajar en este repositorio con Claude Code. **Fuente de verdad del negocio:
[`docs/SPEC-etapa-1.md`](docs/SPEC-etapa-1.md).** Si algo del spec es ambiguo o contradictorio,
se pregunta a Sasan antes de decidir; no se inventan reglas de negocio.

## Forma de trabajo

- Se trabaja por hitos (SPEC §13). Al iniciar un hito: plan corto (archivos, tablas,
  decisiones) y esperar visto bueno. Al cerrarlo: demostrar los criterios de aceptación.
- Commits pequeños y descriptivos al cerrar cada parte de un hito (rama de trabajo
  `claude/...`). Mensajes en inglés, estilo `feat(scope): ...`.
- Si una librería o API externa cambió respecto al spec: avisar y proponer alternativa
  antes de cambiar el diseño.
- Registrar aquí toda decisión nueva (sección «Decisiones»).

## Estructura

```
apps/web            Next.js 16 (App Router) + Tailwind 4 + shadcn/ui · PWA · Vercel
apps/driver         Expo SDK 58 (Android) · app del chofer
services/planner    Servicio de planeación (Node 22 + Hono) · Cloud Run
packages/shared     Zod (mensajes en español), tiempo/zonas, unidades, dinero, errores API
packages/db-types   Tipos generados del esquema de Supabase (no editar a mano)
packages/config     tsconfig estricto y presets de ESLint
supabase/           config.jsonc · migrations/ · seed.sql (solo dev) · tests/database (pgTAP)
scripts/            Utilidades del repo (p. ej. check-client-secrets)
```

## Comandos

```bash
pnpm install                 # dependencias (pnpm 10.28, Node ≥ 22.12)
pnpm lint | typecheck | test # todo el monorepo vía Turborepo (pruebas unitarias, sin infraestructura)
pnpm test:e2e                # Playwright (compila y levanta la web)
E2E_SUPABASE=1 pnpm test:e2e # + pruebas de acceso, catálogos y usuarios contra Supabase local
pnpm format                  # Prettier
pnpm check:client-secrets    # falla si una app cliente menciona llaves privilegiadas

pnpm db:start                # Supabase local (Docker); aplica migraciones + seed
pnpm db:reset                # recrea la base: migraciones + seed.sql
pnpm db:test                 # pruebas pgTAP (RLS, reglas)
pnpm db:types                # regenera packages/db-types/src/database.ts
pnpm exec supabase migration new <nombre>       # nueva migración (nunca inventar el nombre)
pnpm exec supabase db lint --schema public,private --level warning --fail-on warning
pnpm exec supabase db advisors --level warn --fail-on warn

pnpm --filter @li/web dev        # web en :3000 (copiar apps/web/.env.example a .env.local)
pnpm --filter @li/planner dev    # planner en :8080
pnpm --filter @li/driver start   # Expo
pnpm --filter @li/planner h0b:escenario                 # docs/h0b/escenario.md
pnpm --filter @li/planner h0b --mode dry-run            # solicitudes sin red + unidades facturables
pnpm --filter @li/planner h0b --mode replay --matrix here   # recalcula desde grabaciones
docker build -f services/planner/Dockerfile -t li-planner .   # imagen Cloud Run (contexto = raíz)
```

Despliegue web: Vercel (`logistica-integral-web`, https://logistica-integral-web.vercel.app,
requiere iniciar sesión en Vercel). Cada push publica una vista previa automáticamente; la rama
de trabajo tiene una URL fija
(https://logistica-integral-web-git-claude-vigilant-goo-aff15d-safe-0ae7.vercel.app).

Nube de prueba: Supabase `kgvtfzswzpufsytmussv` (https://kgvtfzswzpufsytmussv.supabase.co) con
las migraciones de `supabase/migrations`, la función `admin-users` y catálogos sintéticos
(«dato de prueba»). Vercel usa su URL y llave **publicable**
(`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`).

CI (`.github/workflows/ci.yml`): formato, llaves en clientes, lint, tipos, pruebas, build del
planner; base de datos (migraciones + seed, pgTAP, `db lint`, advisors, tipos al día);
Playwright; gitleaks.

## Convenciones

**Idioma y unidades**

- Código, tablas, columnas y comentarios en inglés. Interfaz y mensajes de error para
  usuarios en español (Honduras, `es-HN`). Errores de la BD que puedan llegar a un usuario
  también en español.
- Unidades canónicas: kg, m³, m, s. Dinero `numeric(14,2)` + `currency` (en TS: string
  decimal, nunca `number` para aritmética). Zona horaria: la del país (`countries.time_zone`,
  America/Tegucigalpa); nunca escrita en el código. Fechas `timestamptz`.

**Parámetros de negocio [CONFIGURABLE]**

- Nada de constantes de negocio en el código. Cada parámetro es una fila en
  `setting_definitions` (clave, tipo, unidad, etiqueta en español, ámbitos permitidos,
  límites) y su valor por defecto global una fila en `settings`, ambas creadas por migración.
- Precedencia: **empresa > región > país > global** (`public.resolve_setting(key, region, org)`).
  Solo los parámetros que lo permiten (`allowed_scopes`) aceptan valor por empresa.
- La BD valida tipo, rango y ámbito (trigger); la web valida también con Zod.

**Base de datos (Supabase/Postgres)**

- Toda tabla: `id uuid default gen_random_uuid()`, `created_at`, `updated_at` (trigger
  `private.set_updated_at`, que además fija `created_at/created_by`), `created_by uuid default
auth.uid()` (sin FK a `auth.users`), `archived_at` en catálogos (borrado lógico).
  Excepción: `audit_log` (solo inserción, sin `updated_at`).
- **RLS activado en la migración que crea la tabla**, más pruebas pgTAP que intenten
  violarlo. Los privilegios por defecto de `public` están revocados para `anon` y
  `authenticated`: todo acceso requiere `GRANT` explícito + política. `anon` no tiene acceso
  directo a ninguna tabla (lo público pasa por Edge Functions o rutas de servidor).
- Políticas con `(select auth.uid())`, `TO authenticated` + predicado de pertenencia,
  `USING` y `WITH CHECK` en UPDATE. Datos de autorización en `app_metadata`, nunca en
  `user_metadata`.
- Funciones con `set search_path = ''` y nombres calificados. `SECURITY DEFINER` solo en el
  esquema `private` (no expuesto) y con `EXECUTE` revocado. Vistas con `security_invoker`.
- Auditoría: trigger `private.audit_row_change()` en tablas de planes, precios, costos,
  parámetros, permisos y catálogos.
- Índice en cada FK. PostGIS en el esquema `extensions` (`extensions.geography(...)`).
- `seed.sql` es **solo para desarrollo** y contiene datos sintéticos marcados «dato de
  prueba». Los valores por defecto reales (SPEC §7) van en migraciones.
- `00_security_baseline.test.sql` protege a futuro: RLS en todo, sin grants a anon, sin
  SECURITY DEFINER en `public`, `search_path` fijado, vistas invoker. Si una migración lo
  rompe, la migración está mal.

**TypeScript y fronteras**

- TS estricto (`noUncheckedIndexedAccess`, `verbatimModuleSyntax`, etc.). Paquetes internos
  `@li/*` se publican como fuente TS (`exports` → `src/index.ts`).
- Validación con Zod en cada frontera (API, env, formularios, respuestas de proveedores).
  Importar siempre `z` desde `@li/shared` (configurado en español).
- Errores de API: `{ "error": { "code", "message", "details" } }` (`apiError()`), `code` en
  snake_case inglés, `message` en español, sin filtrar detalles internos.
- Ningún tipo de Google o HERE sale del adaptador de motor (`SolverAdapter`).

**Seguridad**

- La llave secreta de Supabase (`sb_secret_…`, antes `service_role`) solo en Edge Functions
  y servicios de servidor; **nunca** en `apps/web` ni `apps/driver` (lo verifica CI). Clientes
  usan la llave _publishable_ + sesión de usuario + RLS.
- Secretos solo en variables de entorno / gestores de secretos. `.env*` está ignorado.
- Sentry: `dataCollection` restrictivo compartido (`SENTRY_DATA_COLLECTION` en
  `@li/shared`); sin DSN queda apagado. Nunca enviar datos personales de receptores/choferes.

**Sistema de diseño** ([`docs/design-system/`](docs/design-system/README.md), referencia viva en `/diseno`)

- Usar siempre los componentes de `apps/web/src/components` (marca, `Icon`, `Button`,
  `Card`, `KpiCard`, `StatusBadge`, `Alert`, `Field`/`Input`, `EmptyState`, `Timeline`). Si falta
  uno, se crea siguiendo `docs/design-system/referencia/` y se agrega a `/diseno`.
- Colores solo vía tokens (`bg-li-blue`, `text-li-deep`, `bg-action`…), nunca hex sueltos en
  componentes. Amarillo = acción principal; estados con color + texto + ícono.
- Voz: «tú» en el producto, «usted» solo en documentos contractuales.

**Pruebas**

- Vitest (TS), Jest (`jest-expo`) en la app del chofer, Playwright (web, escritorio y
  teléfono), pgTAP (BD). Cada hito llega con pruebas; las de seguridad intentan violar reglas.

## Decisiones

| #     | Fecha      | Decisión                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Origen                                                             |
| ----- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| D-001 | 2026-12-01 | Jerarquía de parámetros: empresa > región > país > global; valor por empresa solo en parámetros que lo permiten                                                                                                                                                                                                                                                                                                                                                                                                                       | Confirmado por Sasan                                               |
| D-002 | 2026-12-01 | `organizations.type` agrega `operator` (Logística Integral, emisor de prefacturas) además de `group_company` y `external_client`                                                                                                                                                                                                                                                                                                                                                                                                      | Confirmado por Sasan                                               |
| D-003 | 2026-12-01 | Sin cuenta de Sentry: SDK instalado y apagado sin DSN; en la web solo entra al build si hay `NEXT_PUBLIC_SENTRY_DSN` (sin DSN no se carga: arranques en frío más cortos y 0,6 MB menos de JS)                                                                                                                                                                                                                                                                                                                                         | Confirmado por Sasan                                               |
| D-004 | 2026-12-01 | Utilización máxima 95 % peso / 90 % volumen es **límite duro**                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Confirmado (aclara SPEC §6.4 vs §7)                                |
| D-005 | 2026-12-01 | «Máximo de paradas por viaje» cuenta solo **entregas**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Confirmado                                                         |
| D-006 | 2026-12-01 | Fecha prometida = **fecha límite** (se puede entregar antes)                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Confirmado                                                         |
| D-007 | 2026-12-01 | Un viaje puede cargar en varios orígenes y consolidar carga de distintas empresas del grupo                                                                                                                                                                                                                                                                                                                                                                                                                                           | Confirmado                                                         |
| D-008 | 2026-12-01 | Comida flexible: 60 min dentro de una ventana; mientras no se defina, ventana = jornada completa (`shift.lunch_window_*`)                                                                                                                                                                                                                                                                                                                                                                                                             | Confirmado (ventana real pendiente)                                |
| D-009 | 2026-12-01 | Cada camión inicia y termina la jornada en su sitio base                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Confirmado                                                         |
| D-010 | 2026-12-01 | H0b prueba en Google dos modelados (vehículos virtuales y recolección-entrega con recarga) y HERE Tour Planning con recargas                                                                                                                                                                                                                                                                                                                                                                                                          | Confirmado                                                         |
| D-011 | 2026-12-01 | OR-Tools queda en el tipo `SolverAdapter['name']` y en `solver.engine`, sin implementarse en Etapa 1                                                                                                                                                                                                                                                                                                                                                                                                                                  | Confirmado                                                         |
| D-012 | 2026-12-01 | Flota y costos con valores sintéticos hasta tener datos reales                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Confirmado                                                         |
| D-013 | 2026-12-01 | TypeScript 6.0.3 (TS 7 nativo aún no lo soporta typescript-eslint); revisar al salir soporte                                                                                                                                                                                                                                                                                                                                                                                                                                          | Técnica                                                            |
| D-014 | 2026-12-01 | Supabase CLI 3.4 (usa `config.jsonc`). Solo `public` expuesto (sin GraphQL), registro de usuarios desactivado, contraseña mínima 10                                                                                                                                                                                                                                                                                                                                                                                                   | Técnica                                                            |
| D-015 | 2026-12-01 | Privilegios por defecto revocados a `anon`/`authenticated`; grants siempre explícitos                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Técnica/seguridad                                                  |
| D-016 | 2026-12-01 | Valores de SPEC §7 = valores por defecto de producción (migración); `seed.sql` solo datos sintéticos de desarrollo                                                                                                                                                                                                                                                                                                                                                                                                                    | Técnica                                                            |
| D-017 | 2026-12-01 | `pricing.min_margin_pct` vive en `settings` por ahora; se revisa su relación con `pricing_rules` en H10                                                                                                                                                                                                                                                                                                                                                                                                                               | Técnica (revisar en H10)                                           |
| D-018 | 2026-12-01 | Sentry v11 reemplazó `sendDefaultPii` por `dataCollection`: se usa una política restrictiva compartida. La app Expo usa `@sentry/react-native` 8.28 (core v10) con `sendDefaultPii: false`                                                                                                                                                                                                                                                                                                                                            | Cambio externo                                                     |
| D-019 | 2026-12-01 | Planner: esbuild empaqueta `@li/*`; dependencias npm externas instaladas con `pnpm deploy` (mantiene la instrumentación de Sentry). Imagen `node:22-slim`, usuario no root                                                                                                                                                                                                                                                                                                                                                            | Técnica                                                            |
| D-020 | 2026-12-01 | Fuentes servidas desde el propio sitio (`@fontsource`), nunca desde Google en el navegador; la web nunca usa la llave secreta: operaciones privilegiadas vía Edge Functions/planner                                                                                                                                                                                                                                                                                                                                                   | Técnica                                                            |
| D-021 | 2026-12-01 | pnpm 10.28 fijado (`packageManager`); pnpm 12 existe, actualizar en una tarea aparte                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Técnica                                                            |
| D-022 | 2026-12-01 | App del chofer: Expo SDK 58, Jest (`jest-expo`), carpetas nativas generadas (CNG, no se versionan). Paquete Android provisional `hn.logisticaintegral.driver`                                                                                                                                                                                                                                                                                                                                                                         | Técnica (confirmar antes del primer build EAS)                     |
| D-023 | 2026-12-01 | H0b: escenario sintético como datos (`services/planner/src/benchmark/scenarios/cortes-h0b.json`), con copia de `settings`; documento de revisión generado (`docs/h0b/escenario.md`)                                                                                                                                                                                                                                                                                                                                                   | Confirmado por Sasan (escenario aprobado)                          |
| D-024 | 2026-12-01 | Validador propio re-simula cada ruta con NUESTRA matriz y tiempos de servicio (carga una vez por estancia en el sitio; descarga fija + por tonelada); nunca confía en los tiempos del motor                                                                                                                                                                                                                                                                                                                                           | Técnica (SPEC §6.5)                                                |
| D-025 | 2026-12-01 | Desvío (provisional, solo advertencia): por cada entrega de un viaje consolidado, distancia recorrida desde la última carga menos la distancia directa ≤ mín(25 %, 15 km)                                                                                                                                                                                                                                                                                                                                                             | Pendiente de confirmar (H5)                                        |
| D-026 | 2026-12-01 | Penalización por no atender (H0b): costo de un viaje dedicado del camión permitido más barato × 10 (vence hoy o vencido, +2 por día de atraso), × 3 (mañana), × 1 (después). Parámetros del escenario, no del spec                                                                                                                                                                                                                                                                                                                    | Confirmado para H0b; revisar en H5 antes de pasar a `settings`     |
| D-027 | 2026-12-01 | Prohibiciones horarias de zona: el preproceso las resta de la ventana de entrega; si los tipos permitidos difieren, se usa la intersección (o el grupo con más tiempo) para que la ventana sirva a todos                                                                                                                                                                                                                                                                                                                              | Técnica                                                            |
| D-028 | 2026-12-01 | Google: matrices propias por tipo de camión (`vehicleStartTag`), etiquetas en vez de coordenadas, carga por estancia con `transitionAttributes.delay`, máx. 4 entregas/viaje con una carga ficticia `deliveries`, horas extra como fin blando. Modelados: `pickup_delivery` (1 llamada) y `virtual_vehicles_sequential` (pasadas; el «no volver a cargar» es un costo prohibitivo porque Google no tiene prohibición dura de transiciones)                                                                                            | Técnica (proto oficial v1)                                         |
| D-029 | 2026-12-01 | HERE Tour Planning: trabajos de recolección-entrega (las recargas de HERE abastecen cualquier pedido desde cualquier punto y mezclarían orígenes); ruteo propio de HERE con un perfil por tipo de camión y zonas permanentes como `avoid.areas` (la matriz propia solo admite un perfil y no admite evitar áreas); sin penalizaciones (objetivos `minimizeUnassigned` → `minimizeCost`, prioridad 1 si vence hoy); `mixingRestrictions` para carga incompatible (forma exacta por verificar)                                          | Técnica                                                            |
| D-030 | 2026-12-01 | HERE Matrix v8 en modo región (caja envolvente ≤ 400 km) para admitir atributos de camión y áreas a evitar; solo se envían `grossWeight` y `height` (largo/ancho/ejes por verificar en el OpenAPI)                                                                                                                                                                                                                                                                                                                                    | Técnica                                                            |
| D-031 | 2026-12-01 | La corrida real de H0b se hace en GitHub Actions (`h0b-benchmark.yml`, manual) con credenciales en secretos/variables de GitHub (Workload Identity Federation preferido); se graban solicitudes y respuestas sin credenciales para reproducir sin costo                                                                                                                                                                                                                                                                               | Confirmado por Sasan                                               |
| D-032 | 2026-12-01 | En H0b el costo fijo diario (sueldos, depreciación, etc.) se cobra al motor solo si el camión sale, como dice SPEC §6.3.7                                                                                                                                                                                                                                                                                                                                                                                                             | Confirmado para H0b; revisar en H5                                 |
| D-033 | 2026-12-01 | Se adopta el sistema de diseño de Logística Integral v1.0 (Figma): tokens en `globals.css` sobre shadcn/ui, Archivo/Archivo Black/IBM Plex Mono, radio 2 px, íconos lucide con trazo 1.7 px, voz «tú». Tamaño mínimo de texto 11 px aunque la muestra use 8–9 px                                                                                                                                                                                                                                                                      | Sistema de diseño entregado por Sasan                              |
| D-034 | 2026-12-01 | Web en Vercel: proyecto `logistica-integral-web` (equipo SAFE), raíz `apps/web`, Node 22, rama de producción `main`; cada push a otra rama crea una vista previa. Protección de Vercel activa (solo cuentas con acceso al equipo) en todo salvo dominios propios. Ruta de túnel de Sentry desactivada hasta tener Sentry                                                                                                                                                                                                              | Confirmado por Sasan                                               |
| D-035 | 2026-12-02 | «Tiempo de carga por tipo de equipo» (SPEC §4.2) = excepción opcional por sitio (`site_loading_times`), general o por tipo de camión, sobre los parámetros `service.loading_*` (con o sin montacargas)                                                                                                                                                                                                                                                                                                                                | Interpretación provisional (Sasan no lo sabe); confirmar en piloto |
| D-036 | 2026-12-02 | Un usuario puede tener varios roles (`user_roles`); `company_viewer` y `api_client` llevan empresa; `api_client` no se asigna desde la web (máquinas, H3)                                                                                                                                                                                                                                                                                                                                                                             | Confirmado por Sasan (varios roles)                                |
| D-037 | 2026-12-02 | Ayudantes de RLS en el esquema `private` (SECURITY DEFINER, `search_path` vacío); `authenticated` tiene USAGE en `private` y EXECUTE solo en una lista permitida que la prueba base vigila                                                                                                                                                                                                                                                                                                                                            | Técnica/seguridad                                                  |
| D-038 | 2026-12-02 | Alta y bloqueo de usuarios por la Edge Function `admin-users` (única con la llave secreta); empresa, roles y estado se cambian con la identidad del administrador para que la bitácora registre quién fue; un trigger impide que un no administrador cambie empresa o estado                                                                                                                                                                                                                                                          | Técnica/seguridad                                                  |
| D-039 | 2026-12-02 | Acceso web con `@supabase/ssr` + `proxy.ts` de Next 16 (todo protegido salvo una lista pública); `getClaims` para verificar; enlaces de correo con `token_hash` que se canjean al pulsar un botón (los escáneres de correo no los consumen); invitaciones y recuperación vencen en 1 h (vencimiento OTP compartido); si vence una invitación se usa «¿Olvidaste tu contraseña?»                                                                                                                                                       | Técnica                                                            |
| D-040 | 2026-12-02 | Catálogos de la web definidos como datos (`apps/web/src/lib/catalog/resources.tsx`: campos, columnas, permisos, mensajes por restricción); archivar con `archived_at`; disponibilidad y tiempos de carga dentro de su camión o sitio; fechas y horas en la zona del país; duraciones y distancias de parámetros con unidad elegible                                                                                                                                                                                                   | Técnica                                                            |
| D-041 | 2026-12-02 | Entorno de prueba en la nube = proyecto Supabase existente `kgvtfzswzpufsytmussv`; migraciones aplicadas con el MCP de Supabase y su historial alineado con los nombres de `supabase/migrations` (un `db push` o la integración con GitHub las ven como aplicadas); catálogos sintéticos cargados como «dato de prueba»; URL del sitio de Auth = URL fija de la rama hasta fusionar con `main`                                                                                                                                        | Confirmado por Sasan (usar el proyecto existente)                  |
| D-042 | 2026-12-02 | Rendimiento: funciones de Vercel en `cle1` (Cleveland, junto a Supabase `us-east-2`; `apps/web/vercel.json`); esqueleto de carga en `(app)/loading.tsx` para respuesta inmediata al navegar; perfil y roles en una sola consulta; la página de edición carga registro, zona horaria y opciones en paralelo; zona horaria del país en memoria del servidor 5 min                                                                                                                                                                       | Técnica                                                            |
| D-043 | 2026-12-02 | Navegación como el ecosistema de Odessa con la identidad de LI: sin menú lateral; barra superior (marca, saludo y fecha, usuario, salir); Inicio = módulos por área en tarjetas filtradas por rol; dentro de un módulo la barra muestra «volver» y su nombre (reemplaza la ruta). Sin modo oscuro por ahora; pestañas KPIs/Indicadores se agregan cuando haya datos (H6/H10)                                                                                                                                                          | Pedido por Sasan                                                   |
| D-044 | 2026-12-02 | Los datos maestros (sitios, flota, personal, productos, empresas, parámetros, usuarios) viven en el módulo interno «Panel de administración» (`/administracion`, tarjetas separadas); el inicio queda para los módulos operativos que llegan desde H3 (solicitudes, planeación, viajes, prefacturas). Las rutas viejas `/catalogos/*` y `/configuracion/*` redirigen                                                                                                                                                                  | Pedido por Sasan                                                   |
| D-045 | 2026-12-02 | Búsqueda en listas: la lista completa (hasta 2,000 registros) llega una vez y se filtra en el navegador con cada tecla, sin ir al servidor; cada palabra debe aparecer en alguna columna visible o buscable, sin distinguir acentos ni mayúsculas. `?q=` se actualiza sin avisar al router (un `replaceState` normal hace que Next 16 vuelva a pedir la página), así que recargar o volver conserva el filtro. Listas más grandes: búsqueda y paginación en el servidor (`imatch` con clases de vocales/ñ)                            | Pedido por Sasan                                                   |
| D-046 | 2026-12-02 | Densidad de escritorio (≥ 1024 px, prefijo `lg:`): márgenes laterales del contenido 64 px (punto medio entre antes y la primera reducción) y 24 px en las barras superior e inferior, que van a todo lo ancho; ancho máximo del contenido 1,600 px (`max-w-app`), barra superior 64 px, espacio vertical 24 px, botones/campos 36 px, filas de tabla ~44 px (celdas 16 × 10 px desde D-048), tarjetas con relleno 16 px, título 28 px; texto base 14 px sin cambio. Teléfono y tableta quedan con objetivos de 44 px hasta revisarlos | Pedido por Sasan                                                   |
| D-047 | 2026-12-02 | División política oficial como datos de referencia: 18 departamentos (códigos ISO 3166-2:HN) y 298 municipios (nombres según «Anexo:Municipios de Honduras», es.wikipedia.org), solo lectura para usuarios activos y cambiados solo por migración; sin códigos INE de municipio porque no se pudieron verificar. Honduras pasa del seed a la migración con su id fijo. Cada sitio guarda su municipio (obligatorio en la web; el departamento sale del municipio)                                                                     | Confirmado por Sasan (catálogo oficial)                            |
| D-048 | 2026-12-02 | Tablas de registros al estilo de la referencia de Odessa en todas las listas: encabezado sobrio, nombre + datos de apoyo en dos líneas, números a la derecha, engranaje para editar y basurero para eliminar con confirmación desde la lista (en catálogos «eliminar» archiva y se recupera en «Ver archivados»). Columnas nuevas solo en Sitios (Sitio, Empresa, Municipio y departamento, Horario de carga con días, Estado; orden por nombre); las demás listas se redefinen una por una                                           | Pedido por Sasan                                                   |

## Pendientes y preguntas abiertas

- Cuentas de Google Cloud (Route Optimization API + cuenta de servicio; no acepta API key) y
  HERE plan Base (Matrix v8, Tour Planning v3): necesarias para correr H0b de verdad.
- Verificar contra los OpenAPI de HERE (no accesibles desde el contenedor): forma exacta de
  `mixingRestrictions`, `avoid.areas` (polígono) en Matrix y Tour Planning, campos de
  `vehicle` en Matrix (largo, ancho, ejes) y códigos de error 1/2 de la matriz.
- Precios vigentes: Google Fleet Routing por envío (fuentes no oficiales: US$ 30/1,000 tras
  1,000 gratis), HERE Tour Planning por ubicación y Matrix por par; cupos gratis del plan Base.
- Costo fijo diario solo si el camión sale (D-032): confirmado para H0b; revisar en H5, porque
  favorece usar menos camiones aunque los choferes cobren igual.
- Divisiones: un pedido con categorías incompatibles entre sí o mayor que el camión más grande
  permitido se marca para división (pendiente de implementar en H5).
- Valor de la «penalización alta» por horas extra (SPEC §7) → H5.
- Definición exacta de «ruta directa» para el desvío máximo → H5.
- Estado de una solicitud dividida parcialmente planeada → H3/H5.
- Utilización mínima de consolidado (50 %): ¿alerta o restricción? → H5.
- Retención de datos personales (SPEC §11.12): sin valor definido.
- Ventana real de comida (D-008), datos reales de flota y costos (D-012).
- Auth en la nube (lo hace Sasan en el panel de Supabase): registro desactivado, contraseña
  mínima 10, URL del sitio y de redirección, plantillas en español (`supabase/templates`).
- La protección de Vercel exige cuenta de Vercel del equipo: antes de invitar a personas fuera
  del equipo hace falta un dominio propio o cambiar la protección (decisión de Sasan).
- Confirmar en el piloto la interpretación de tiempos de carga por sitio (D-035).
- El proyecto Supabase de prueba estaba ligado (integración de GitHub) al repositorio
  `sasanfunes/landingpage`, que no lo usa (sin tablas, usuarios, archivos ni funciones previas).
  Desconectarlo; ligarlo a `logistica-integral` solo si se decide desplegar migraciones desde
  GitHub.

## Notas del contenedor cloud de Claude Code

- Docker funciona (`dockerd`), pero el proxy bloquea el registro de imágenes AWS ECR que usa
  la CLI de Supabase por defecto: exportar `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io`.
  Si Docker Hub limita (429), `mirror.gcr.io/library/<imagen>` funciona.
- Dentro de `docker build` el proxy usa un CA propio: para probar localmente se usa una copia
  temporal del Dockerfile que instala `/root/.ccr/ca-bundle.crt`. El Dockerfile del repo no
  lleva nada específico del sandbox.
- Playwright: usar `@playwright/test` 1.63.0 (coincide con el Chromium preinstalado).
- Edge Functions locales: Deno no confía en el CA del proxy y no descarga dependencias. Solo
  para probar aquí, se recrea el contenedor `supabase_edge_runtime_*` montando
  `/root/.ccr/ca-bundle.crt` y `DENO_TLS_CA_STORE=system` (hay que repetirlo tras cada
  `supabase start`). CI y la nube no lo necesitan.
- El proxy bloquea `*.supabase.co`: el proyecto en la nube se maneja con el MCP de Supabase.
