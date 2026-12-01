# H0b — Prueba comparativa de motores

Objetivo (SPEC §13): resolver un día típico sintético con **Google Route Optimization**
(dos modelados de varios viajes por camión) y **HERE Tour Planning**, ambos con matriz de
camión HERE, y comparar costo, viajes por camión, utilización, entregas sin asignar,
violaciones de reglas (validador propio), tiempo de respuesta y costo de la llamada.

- Escenario a revisar: [`escenario.md`](escenario.md) (se genera desde
  `services/planner/src/benchmark/scenarios/cortes-h0b.json`).
- Resultados: `resultados.md` / `resultados.json` (se generan al correr la prueba).

## Qué se compara

| Clave       | Motor                     | Cómo logra varios viajes por camión                                                                                                 |
| ----------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `google_pd` | Google Route Optimization | Una llamada. Cada envío se recoge en su origen; la capacidad obliga a volver a cargar.                                              |
| `google_vv` | Google Route Optimization | Vehículos virtuales de un solo viaje, en pasadas sucesivas (el viaje _k_ sale cuando terminó el _k−1_).                             |
| `here_tp`   | HERE Tour Planning        | Trabajos de recolección-entrega (las recargas de HERE abastecen cualquier pedido desde cualquier punto, lo que mezclaría orígenes). |

Todos los planes se califican con el **validador propio** y la **función de costo propia**
(perfiles de costo), no con lo que reporta cada motor.

## Cómo correrla

1. Crear cuentas (ver «Qué se necesita»).
2. En GitHub → _Settings → Secrets and variables → Actions_, cargar:
   - Secreto `HERE_API_KEY`.
   - Variable `GCP_PROJECT_ID`.
   - Para Google, **preferido**: variables `GCP_WORKLOAD_IDENTITY_PROVIDER` y `GCP_SERVICE_ACCOUNT`
     (Workload Identity Federation, sin llaves). Alternativa: secreto `GCP_SA_KEY` (JSON).
   - Opcional: variables `H0B_PRICE_GOOGLE_PER_SHIPMENT_USD` y `H0B_PRICE_HERE_PER_LOCATION_USD`.
3. _Actions → «H0b — comparación de motores» → Run workflow_.
4. El resultado queda en el resumen de la corrida y como artefacto `h0b-resultados`
   (incluye las solicitudes y respuestas grabadas, sin credenciales, para reproducir sin costo).

Sin red ni cuentas:

```bash
pnpm --filter @li/planner h0b:escenario          # regenera escenario.md
pnpm --filter @li/planner h0b --mode dry-run     # arma las solicitudes y estima unidades facturables
pnpm --filter @li/planner h0b --mode replay --matrix here   # recalcula desde grabaciones
```

## Qué se necesita

- **Google Cloud**: proyecto con facturación, _Route Optimization API_ habilitada, cuenta de
  servicio con el rol _Route Optimization Editor_ (`roles/routeoptimization.editor`). La API
  solo acepta OAuth (no llaves API).
- **HERE**: plan Base (requiere tarjeta) con una API key habilitada para Matrix Routing v8 y
  Tour Planning v3. El plan Limited (sin tarjeta) terminó en 2025 y no incluía Tour Planning.

## Consumo estimado de una corrida completa

| Servicio                    | Unidades                                                    |
| --------------------------- | ----------------------------------------------------------- |
| Google, recolección-entrega | 25 envíos (SKU de flota, ≥ 2 vehículos)                     |
| Google, vehículos virtuales | hasta 100 envíos (4 pasadas; cada una cobra los pendientes) |
| HERE Tour Planning          | 66 ubicaciones                                              |
| HERE Matrix v8              | 4 matrices de 24 × 24 = 2,304 pares                         |

Precios sin confirmar en las listas oficiales (ver CLAUDE.md, pendientes).
