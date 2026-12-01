# Escenario sintético H0b — Día típico sintético — Cortés y El Progreso (H0b)

> DATOS DE PRUEBA: coordenadas aproximadas, flota, costos, zonas, productos y pedidos son sintéticos. No usar para decisiones reales.

Día operativo **2026-12-03** (America/Tegucigalpa), región CEP, moneda HNL. Archivo fuente: `services/planner/src/benchmark/scenarios/cortes-h0b.json` (este documento se genera con `pnpm --filter @li/planner h0b:escenario`).

## Flota (8 camiones)

| Tipo             | Carga útil | Volumen útil | Plataforma                        | Largo total | Peso bruto | Ejes | Costo fijo/día | Costo/km | Hora extra |
| ---------------- | ---------- | ------------ | --------------------------------- | ----------- | ---------- | ---- | -------------- | -------- | ---------- |
| Plataforma 12 t  | 12 t       | 42.5 m³      | 8.5 × 2.5 m (alto de carga 2 m)   | 10.5 m      | 21 t       | 3    | L 2,840.00     | L 20.00  | L 800.00/h |
| Plataforma 10 t  | 10 t       | 35.8 m³      | 7.3 × 2.45 m (alto de carga 2 m)  | 9.3 m       | 17 t       | 2    | L 2,640.00     | L 17.00  | L 800.00/h |
| Plataforma 5 t   | 5 t        | 21.8 m³      | 5.5 × 2.2 m (alto de carga 1.8 m) | 7.2 m       | 8.5 t      | 2    | L 1,770.00     | L 12.00  | L 550.00/h |
| Plataforma 2.5 t | 2.5 t      | 13.8 m³      | 4.3 × 2 m (alto de carga 1.6 m)   | 6 m         | 5 t        | 2    | L 1,570.00     | L 9.00   | L 450.00/h |

Supuestos de costo: Plataforma 12 t: Sintético: chofer + 2 ayudantes, depreciación, seguro, permisos y administración prorrateados por día; diésel L 95/galón a 6 km/galón + mantenimiento y llantas. Plataforma 10 t: Sintético: chofer + 2 ayudantes; diésel a 7 km/galón + mantenimiento y llantas. Plataforma 5 t: Sintético: chofer + 1 ayudante; diésel a 10 km/galón + mantenimiento y llantas. Plataforma 2.5 t: Sintético: chofer + 1 ayudante; diésel a 14 km/galón + mantenimiento y llantas.

| Camión     | Tipo             | Base                                  |
| ---------- | ---------------- | ------------------------------------- |
| PRUEBA-12A | Plataforma 12 t  | Fábrica Odessa (Choloma)              |
| PRUEBA-10A | Plataforma 10 t  | Fábrica Odessa (Choloma)              |
| PRUEBA-10B | Plataforma 10 t  | Fábrica Odessa (Choloma)              |
| PRUEBA-10C | Plataforma 10 t  | Sucursal Construnova (San Pedro Sula) |
| PRUEBA-05A | Plataforma 5 t   | Sucursal Construnova (San Pedro Sula) |
| PRUEBA-02A | Plataforma 2.5 t | Fábrica Odessa (Choloma)              |
| PRUEBA-02B | Plataforma 2.5 t | Sucursal Construnova (San Pedro Sula) |
| PRUEBA-02C | Plataforma 2.5 t | Sucursal Construnova (San Pedro Sula) |

## Orígenes

| Sitio                                 | Montacargas | Tiempo de carga | Horario     | Activo |
| ------------------------------------- | ----------- | --------------- | ----------- | ------ |
| Fábrica Odessa (Choloma)              | sí          | 20 min          | 07:00–17:00 | sí     |
| Sucursal Construnova (San Pedro Sula) | no          | 45 min          | 07:00–17:00 | sí     |
| CEDIS Baracoa (inactivo)              | sí          | —               | 07:00–17:00 | no     |

## Zonas restringidas

- **Centro de San Pedro Sula (prueba)**
  - Prohibido el ingreso de camiones con peso bruto mayor a 12 t, todo el día (dato de prueba).
- **Centro de Choloma (prueba)**
  - Camiones con peso bruto mayor a 6 t no pueden cargar ni descargar de 11:00 a 14:00, lunes a sábado (dato de prueba).

## Compatibilidad de carga

- **Láminas de PVC × Morteros y repellos en saco**: Las láminas de PVC no viajan junto con sacos de mortero: el peso y el polvo dañan las láminas (regla de prueba).

## Parámetros usados (copia de `settings`)

| Parámetro                                | Valor  |
| ---------------------------------------- | ------ |
| `planning.max_delivery_stops_per_trip`   | 4      |
| `planning.max_detour_pct`                | 25     |
| `planning.max_detour_m`                  | 15000  |
| `planning.horizon_s`                     | 172800 |
| `capacity.max_weight_utilization_pct`    | 95     |
| `capacity.max_volume_utilization_pct`    | 90     |
| `shift.start_time`                       | 08:00  |
| `shift.end_time`                         | 17:00  |
| `shift.lunch_duration_s`                 | 3600   |
| `shift.lunch_window_start`               | 08:00  |
| `shift.lunch_window_end`                 | 17:00  |
| `shift.max_overtime_s`                   | 5400   |
| `service.loading_manual_s`               | 2700   |
| `service.loading_forklift_s`             | 1200   |
| `service.unloading_fixed_s`              | 900    |
| `service.unloading_manual_per_tonne_s`   | 720    |
| `service.unloading_forklift_per_tonne_s` | 240    |
| `solver.timeout_daily_s`                 | 60     |

**Parámetros propios de H0b (no están en el spec; si se adoptan pasan a `settings`):**

- Penalización por no atender = costo de un viaje dedicado del camión permitido más barato × 10 si vence hoy o está vencido (+2 por día de atraso), × 3 si vence mañana, × 1 después.
- Matriz aproximada (solo desarrollo): distancia en línea recta × 1.35; 30 km/h hasta 15 km, 55 km/h en tramos largos.

## Solicitudes (25; 117.56 t en total, 65.22 t vencen hoy o están vencidas)

| Pedido   | Empresa                    | Destino                                      | Peso   | Volumen  | Categorías                                     | Fecha prometida | Ventana de entrega       | Camiones permitidos                                                | Penalización |
| -------- | -------------------------- | -------------------------------------------- | ------ | -------- | ---------------------------------------------- | --------------- | ------------------------ | ------------------------------------------------------------------ | ------------ |
| ODS-1001 | Odessa                     | Obra Torre Médica (Bulevar Los Próceres)     | 9.5 t  | 7.60 m³  | Morteros y repellos en saco                    | 2026-12-03      | 08:00–15:00              | Plataforma 12 t, Plataforma 10 t                                   | L 31,071.00  |
| ODS-1002 | Odessa                     | Distribuidora Puerto Cortés                  | 11 t   | 8.80 m³  | Adhesivos en saco, Morteros y repellos en saco | 2026-12-03      | 08:00–17:00              | Plataforma 12 t                                                    | L 43,302.00  |
| ODS-1003 | Odessa                     | Obra Col. López Arellano (Choloma)           | 3 t    | 2.40 m³  | Adhesivos en saco                              | 2026-12-04      | 08:00–15:00              | Plataforma 12 t, Plataforma 10 t, Plataforma 5 t                   | L 5,701.00   |
| ODS-1004 | Odessa                     | Ferretería Choloma Centro                    | 2.8 t  | 2.24 m³  | Adhesivos en saco, Morteros y repellos en saco | 2026-12-03      | 08:00–11:00, 14:00–17:00 | Plataforma 12 t, Plataforma 10 t, Plataforma 5 t                   | L 18,418.00  |
| ODS-1005 | Odessa                     | Obra Residencial Los Álamos (SPS norte)      | 6 t    | 4.80 m³  | Morteros y repellos en saco                    | 2026-12-04      | 08:00–16:00              | Plataforma 12 t, Plataforma 10 t                                   | L 8,609.00   |
| ODS-1006 | Odessa                     | Ferretería El Centro (SPS centro)            | 2.2 t  | 1.76 m³  | Adhesivos en saco, Morteros y repellos en saco | 2026-12-03      | 08:00–17:00              | Plataforma 5 t, Plataforma 2.5 t                                   | L 18,677.00  |
| ODS-1007 | Odessa                     | Ferretería Villanueva                        | 5 t    | 4.00 m³  | Adhesivos en saco, Morteros y repellos en saco | 2026-12-04      | 08:00–17:00              | Plataforma 12 t, Plataforma 10 t                                   | L 12,259.00  |
| ODS-1008 | Odessa                     | Obra Potrerillos (bodega municipal)          | 9 t    | 7.20 m³  | Morteros y repellos en saco                    | 2026-12-03      | 08:00–15:00              | Plataforma 12 t, Plataforma 10 t                                   | L 45,184.00  |
| ODS-1009 | Odessa                     | Ferretería El Progreso Centro                | 4 t    | 3.20 m³  | Morteros y repellos en saco                    | 2026-12-04      | 08:00–17:00              | Plataforma 12 t, Plataforma 10 t, Plataforma 5 t                   | L 8,010.00   |
| ODS-1010 | Odessa                     | Obra Santa Cruz de Yojoa                     | 7.5 t  | 6.00 m³  | Morteros y repellos en saco                    | 2026-12-04      | 08:00–17:00              | Plataforma 12 t, Plataforma 10 t                                   | L 17,398.00  |
| ODS-1011 | Odessa                     | Obra Dos Caminos (Villanueva)                | 2 t    | 1.60 m³  | Adhesivos en saco                              | 2026-12-03      | 08:00–14:00              | Plataforma 12 t, Plataforma 10 t, Plataforma 5 t, Plataforma 2.5 t | L 22,347.00  |
| ODS-1012 | Odessa                     | Obra Col. Rivera Hernández (calles angostas) | 2.5 t  | 2.00 m³  | Morteros y repellos en saco                    | 2026-12-03      | 08:00–16:00              | Plataforma 5 t                                                     | L 21,563.00  |
| ODS-1013 | Odessa                     | Obra hotel Omoa (puente con límite de 18 t)  | 9 t    | 7.20 m³  | Morteros y repellos en saco                    | 2026-12-04      | 08:00–15:00              | Plataforma 10 t                                                    | L 10,802.00  |
| ODS-1014 | Odessa                     | Ferretería Guamilito (SPS centro)            | 1.3 t  | 1.04 m³  | Adhesivos en saco, Morteros y repellos en saco | 2026-12-02      | 08:00–12:00              | Plataforma 5 t, Plataforma 2.5 t                                   | L 22,364.00  |
| CNV-2001 | Global Trade / Construnova | Obra Torre Médica (Bulevar Los Próceres)     | 4.8 t  | 3.75 m³  | Porcelanato                                    | 2026-12-03      | 08:00–15:00              | Plataforma 12 t, Plataforma 10 t                                   | L 27,646.00  |
| CNV-2002 | Global Trade / Construnova | Obra Residencial Los Álamos (SPS norte)      | 5.6 t  | 9.60 m³  | Paneles de yeso, Láminas de PVC                | 2026-12-03      | 08:00–16:00              | Plataforma 12 t, Plataforma 10 t                                   | L 27,951.00  |
| CNV-2003 | Global Trade / Construnova | Ferretería Calpules (SPS)                    | 1.8 t  | 6.00 m³  | Láminas de PVC                                 | 2026-12-04      | 08:00–17:00              | Plataforma 12 t, Plataforma 10 t, Plataforma 5 t, Plataforma 2.5 t | L 4,935.00   |
| CNV-2004 | Global Trade / Construnova | Ferretería La Lima                           | 3.2 t  | 2.50 m³  | Porcelanato                                    | 2026-12-04      | 08:00–17:00              | Plataforma 12 t, Plataforma 10 t, Plataforma 5 t                   | L 6,599.00   |
| CNV-2005 | Global Trade / Construnova | Distribuidora Chamelecón                     | 8 t    | 6.25 m³  | Porcelanato                                    | 2026-12-03      | 08:00–17:00              | Plataforma 12 t, Plataforma 10 t                                   | L 32,049.00  |
| CNV-2006 | Global Trade / Construnova | Obra ampliación parque industrial (Choloma)  | 7.5 t  | 11.40 m³ | Paneles de yeso                                | 2026-12-04      | 08:00–16:00              | Plataforma 12 t, Plataforma 10 t                                   | L 9,252.00   |
| CNV-2007 | Global Trade / Construnova | Obra San Manuel                              | 2.92 t | 3.02 m³  | Paneles de yeso, Porcelanato                   | 2026-12-03      | 08:00–16:00              | Plataforma 12 t, Plataforma 10 t, Plataforma 5 t                   | L 25,148.00  |
| CNV-2008 | Global Trade / Construnova | Obra Col. Las Mercedes (El Progreso)         | 3.48 t | 6.16 m³  | Paneles de yeso, Láminas de PVC                | 2026-12-04      | 08:00–16:00              | Plataforma 12 t, Plataforma 10 t, Plataforma 5 t                   | L 7,843.00   |
| CNV-2009 | Global Trade / Construnova | Obra Cofradía (bodega)                       | 2.88 t | 2.25 m³  | Porcelanato                                    | 2026-12-03      | 08:00–16:00              | Plataforma 12 t, Plataforma 10 t, Plataforma 5 t                   | L 25,059.00  |
| CNV-2010 | Global Trade / Construnova | Ferretería Pimienta                          | 1.86 t | 3.75 m³  | Porcelanato, Láminas de PVC                    | 2026-12-04      | 08:00–17:00              | Plataforma 12 t, Plataforma 10 t, Plataforma 5 t, Plataforma 2.5 t | L 6,861.00   |
| CNV-2011 | Global Trade / Construnova | Ferretería El Centro (SPS centro)            | 720 kg | 2.40 m³  | Láminas de PVC                                 | 2026-12-03      | 08:00–17:00              | Plataforma 5 t, Plataforma 2.5 t                                   | L 16,960.00  |

## Destinos

| Destino                                      | Tipo          | Montacargas | Largo máx. | Peso bruto máx. | Recepción   | Coordenadas (aprox.) |
| -------------------------------------------- | ------------- | ----------- | ---------- | --------------- | ----------- | -------------------- |
| Obra Residencial Los Álamos (SPS norte)      | obra          | no          | —          | —               | 07:00–16:00 | 15.56, -87.99        |
| Ferretería El Centro (SPS centro)            | tienda        | no          | 8          | —               | 08:00–17:00 | 15.5045, -88.0255    |
| Ferretería Guamilito (SPS centro)            | tienda        | no          | —          | —               | 08:00–12:00 | 15.5085, -88.029     |
| Obra Torre Médica (Bulevar Los Próceres)     | obra          | sí          | —          | —               | 08:00–15:00 | 15.515, -88.005      |
| Obra Col. Rivera Hernández (calles angostas) | obra          | no          | 7.5        | —               | 08:00–16:00 | 15.491, -87.972      |
| Distribuidora Chamelecón                     | distribuidora | sí          | —          | —               | 08:00–17:00 | 15.421, -88.005      |
| Obra Cofradía (bodega)                       | obra          | no          | —          | —               | 08:00–16:00 | 15.412, -88.158      |
| Ferretería Choloma Centro                    | tienda        | no          | —          | —               | 08:00–17:00 | 15.6135, -87.952     |
| Obra Col. López Arellano (Choloma)           | obra          | no          | —          | —               | 07:00–15:00 | 15.625, -87.94       |
| Obra ampliación parque industrial (Choloma)  | obra          | sí          | —          | —               | 08:00–16:00 | 15.595, -87.925      |
| Ferretería Villanueva                        | tienda        | no          | —          | —               | 08:00–17:00 | 15.316, -87.994      |
| Obra Dos Caminos (Villanueva)                | obra          | no          | —          | —               | 08:00–14:00 | 15.353, -87.988      |
| Ferretería La Lima                           | tienda        | no          | —          | —               | 08:00–17:00 | 15.433, -87.913      |
| Obra San Manuel                              | obra          | no          | —          | —               | 08:00–16:00 | 15.333, -87.92       |
| Ferretería Pimienta                          | tienda        | no          | —          | —               | 08:00–17:00 | 15.265, -87.97       |
| Obra Potrerillos (bodega municipal)          | obra          | no          | —          | —               | 08:00–15:00 | 15.23, -87.96        |
| Distribuidora Puerto Cortés                  | distribuidora | sí          | —          | —               | 08:00–17:00 | 15.845, -87.94       |
| Obra hotel Omoa (puente con límite de 18 t)  | obra          | no          | —          | 18 t            | 08:00–15:00 | 15.773, -88.037      |
| Ferretería El Progreso Centro                | tienda        | no          | —          | —               | 08:00–17:00 | 15.4, -87.807        |
| Obra Col. Las Mercedes (El Progreso)         | obra          | no          | —          | —               | 08:00–16:00 | 15.39, -87.79        |
| Obra Santa Cruz de Yojoa                     | obra          | no          | —          | —               | 08:00–17:00 | 14.983, -87.892      |
| Ferretería Calpules (SPS)                    | tienda        | no          | —          | —               | 08:00–17:00 | 15.556, -87.995      |
