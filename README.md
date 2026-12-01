# Logística Integral — Planeación y ejecución de fletes

Sistema para recibir solicitudes de flete de las empresas del grupo, armar el plan diario
más eficiente, aprobarlo, enviarlo a los choferes y controlar la ejecución hasta la prueba
de entrega y la prefactura.

- Especificación (fuente de verdad): [`docs/SPEC-etapa-1.md`](docs/SPEC-etapa-1.md)
- Convenciones, comandos y decisiones: [`CLAUDE.md`](CLAUDE.md)

## Estado

| Hito | Contenido                                          | Estado                                                               |
| ---- | -------------------------------------------------- | -------------------------------------------------------------------- |
| H0   | Monorepo, Supabase local, CI, convenciones, Sentry | ✅                                                                   |
| H0b  | Prueba comparativa de motores                      | Código listo; falta la corrida real (cuentas de Google Cloud y HERE) |
| H1…  | Ver SPEC §13                                       | —                                                                    |

## Requisitos

- Node.js ≥ 22.12 (`.nvmrc`) y pnpm 10.28 (`corepack enable`)
- Docker (para Supabase local)

## Primeros pasos

```bash
corepack enable
pnpm install
pnpm db:start          # levanta Supabase local y aplica migraciones + datos de prueba
pnpm db:test           # pruebas de base de datos (RLS)
pnpm lint && pnpm typecheck && pnpm test
pnpm --filter @li/web dev   # http://localhost:3000
```

Copie `.env.example` a los `.env` de cada app si necesita valores (ninguno es obligatorio en
H0). Nunca haga commit de archivos `.env`.

## Estructura

| Carpeta             | Qué es                                                            |
| ------------------- | ----------------------------------------------------------------- |
| `apps/web`          | Web (Next.js) para gerente, planificador y administración; PWA    |
| `apps/driver`       | App Android del chofer (Expo)                                     |
| `services/planner`  | Servicio de planeación (Cloud Run)                                |
| `packages/shared`   | Esquemas Zod y utilidades compartidas                             |
| `packages/db-types` | Tipos generados de la base de datos                               |
| `packages/config`   | Configuración compartida de TypeScript y ESLint                   |
| `supabase`          | Configuración local, migraciones, datos de prueba y pruebas pgTAP |

## Datos de prueba

`supabase/seed.sql` carga datos **sintéticos** (Honduras, regiones Cortés–El Progreso y
Roatán con polígonos aproximados, Logística Integral, Odessa y Global Trade/Construnova).
Solo para desarrollo; nunca se aplica a producción.
