# Logística Integral — Sistema de Planeación y Ejecución de Fletes
## Especificación funcional y técnica · Etapa 1 (empresas del grupo)

Versión 1.1 · 1 de diciembre de 2026 · Responsable de producto: Sasan

> **Cambio v1.1:** el motor de optimización deja de ser un desarrollo propio con OR-Tools. Se usa **Google Route Optimization API** como motor principal detrás de un **adaptador de motor**, con HERE Tour Planning y OR-Tools como alternativas. Se agrega el hito **H0b** (prueba comparativa de motores) antes de construir el resto.

> Este documento es la fuente de verdad para construir la Etapa 1 con Claude Code. Todo lo marcado como **[CONFIGURABLE]** debe vivir en base de datos y editarse desde la web, nunca escrito en el código. Lo marcado como **[PENDIENTE]** requiere validación antes del piloto.

---

## 1. Contexto y objetivo

Logística Integral es la empresa de transporte del grupo. Presta servicio de fletes a las empresas del grupo y, en etapas posteriores, a transportistas aliados y clientes externos.

**Objetivo del sistema:** recibir automáticamente las necesidades de flete, armar los viajes más eficientes en costo y tiempo (carga completa o consolidada), proponer el plan diario para aprobación del gerente de logística, enviarlo a cada chofer y controlar la ejecución hasta la prueba de entrega y la prefactura.

**Ventaja competitiva buscada:** menor costo por tonelada entregada y mayor puntualidad que cualquier operador de la región, con entrega en obra como valor agregado de Construnova.

### Etapas del producto
| Etapa | Alcance | Estado |
|---|---|---|
| 1 | Empresas del grupo (Odessa, Global Trade/Construnova). Flota propia. Planeación, aprobación, app de chofer, pruebas de entrega, costos y prefacturas | **Este documento** |
| 2 | Transportistas aliados: convocatoria, aceptación y operación vía WhatsApp | Futuro — dejar puntos de extensión |
| 3 | Portal/app para clientes externos | Futuro — dejar puntos de extensión |

Regla: no se inicia una etapa hasta cerrar la anterior. El diseño de la Etapa 1 **debe** dejar preparados los modelos para las Etapas 2 y 3 (tipo de cliente, tipo de transportista, multi-país), sin construir su funcionalidad.

---

## 2. Datos confirmados del negocio

| Tema | Dato |
|---|---|
| País inicial | Honduras (moneda HNL, zona horaria America/Tegucigalpa). Multi-país preparado desde el modelo de datos |
| Empresas usuarias Etapa 1 | **Odessa** (fábrica de morteros y adhesivos, Choloma) y **Global Trade / Construnova** (materiales de construcción: paneles, porcelanatos, láminas de PVC, etc., sucursal San Pedro Sula) |
| Puntos de origen | Fábrica Odessa (Choloma), sucursal Construnova (San Pedro Sula), CEDIS Baracoa, Cortés (aún no habilitado: debe poder activarse después) |
| Zona de operación | Departamento de Cortés y El Progreso. Roatán tiene camión propio y opera como región separada (nunca se consolida con tierra firme) |
| Flota actual | 1×12 t, 3×10 t, 1×5 t, 3×2.5 t. Todos de plataforma, sin GPS, sin grúa. Choferes fijos con ayudantes. Flota ampliable (camiones y rastras de cualquier capacidad) |
| Horario | 08:00–17:00 **[CONFIGURABLE]** |
| Anticipación de pedidos | 24–48 horas |
| Tipo de carga | Mayoría camión completo, también consolidados. Pedidos pueden dividirse. Entregas parciales permitidas pero no deseadas |
| Prioridad | Fecha prometida más próxima primero |
| Aprobación | Gerente de Logística Integral aprueba siempre el plan y toda replanificación |
| Corte diario | 16:00 para planear el día siguiente **[CONFIGURABLE]** |
| Datos de producto | El sistema de pedidos del grupo tiene peso y medidas de todos los productos |
| Ubicación de destinos | Se procurará capturar pin (coordenadas) en el sistema de pedidos |
| Restricciones | Zonas de la ciudad con restricción de peso/tipo de camión/horario. Obras con restricción de horario y espacio |
| Descarga | Manual con ayudantes; lo óptimo es que el cliente tenga montacargas |
| Prueba de entrega | Receptor designado por el cliente firma; se toman fotos |
| Costos conocidos | Combustible, sueldo de chofer, sueldo de ayudantes, mantenimiento e insumos, gastos, peajes |
| Facturación | A empresas del grupo. Sistema contable propio a futuro integrado con SAP |
| Margen | Mínimo configurable por empresa/servicio con referencia a precios de mercado (precios de transferencia) |
| Choferes | Se les dará celular de la empresa |
| Avisos a receptores | Hora estimada de llegada y enlace de seguimiento |
| Constructor | Sasan con Claude Code. Base de datos y backend en Supabase. Web + app móvil descargable |

---

## 3. Arquitectura y stack recomendado

### 3.1 Diagrama lógico

```
 Sistemas de pedidos del grupo (Odessa, Construnova)
        │  REST API + API key  ▲ webhooks de estado (HMAC)
        ▼                      │
 ┌────────────────────── Supabase ───────────────────────┐
 │ Postgres + PostGIS │ Auth │ Storage │ Realtime │ Cron  │
 │ Edge Functions (API de integración, webhooks, avisos) │
 │ Queues (pgmq): salida de webhooks y notificaciones    │
 └──────────▲──────────────────────────▲─────────────────┘
            │                          │
   ┌────────┴────────┐        ┌────────┴─────────┐
   │ Web (Next.js)   │        │ App chofer (Expo)│
   │ Gerente, planea-│        │ Android, offline,│
   │ dor, admin,     │        │ ubicación, fotos,│
   │ seguimiento     │        │ firma            │
   └────────┬────────┘        └──────────────────┘
            │ solicita plan
   ┌────────▼──────────────────────┐      ┌──────────────────┐
   │ Servicio de planeación (TS)   │─────▶│ HERE Routing v8  │
   │ preproceso · postproceso ·    │      │ (camión, matriz, │
   │ costos · ADAPTADOR DE MOTOR   │      │ evitar áreas)    │
   │ (contenedor en Cloud Run)     │      └──────────────────┘
   └────────┬──────────────────────┘
            │ interfaz SolverAdapter
   ┌────────▼─────────────────────────────────────────────┐
   │ Principal: Google Route Optimization API             │
   │ Alternativos: HERE Tour Planning · OR-Tools (Python) │
   └──────────────────────────────────────────────────────┘
            Avisos a receptores ──▶ WhatsApp Cloud API (plantillas utility)
```

### 3.2 Stack

| Capa | Tecnología | Por qué |
|---|---|---|
| Monorepo | pnpm + Turborepo, TypeScript estricto | Tipos compartidos entre web, app y funciones |
| Base de datos | Supabase Postgres + **PostGIS** | Polígonos de zonas, puntos, consultas espaciales |
| Auth y permisos | Supabase Auth + **RLS en todas las tablas** | Seguridad por rol y por empresa |
| Archivos | Supabase Storage (bucket privado, URLs firmadas) | Fotos y firmas de prueba de entrega |
| Tiempo real | Supabase Realtime | Mapa en vivo y estados |
| Tareas programadas | Supabase Cron (pg_cron) | Corte de las 16:00, reintentos, limpieza |
| Colas | Supabase Queues (pgmq) | Webhooks salientes y avisos con reintentos |
| API de integración | Supabase Edge Functions (Deno) | Cerca de la base, versionada `/v1` |
| Web | Next.js (App Router) + Tailwind + shadcn/ui, desplegado en Vercel | Panel del gerente, admin, página pública de seguimiento. Responsive e instalable como PWA |
| Mapas en web/app | MapLibre GL + teselas de HERE | Una sola fuente de datos de mapa |
| App chofer | Expo (React Native) + EAS Build, solo Android en Etapa 1 | Ubicación en segundo plano, cámara, firma, trabajo sin señal; una PWA no garantiza ubicación en segundo plano |
| Almacenamiento local app | expo-sqlite (cola de eventos offline) | Zonas sin cobertura |
| Servicio de planeación | Node + TypeScript, en contenedor en Google Cloud Run (mismo proyecto de Google Cloud que la API de optimización, con cuenta de servicio) | Prepara datos, llama al motor mediante el adaptador, calcula costos y guarda resultados. No depende de los límites de tiempo de las Edge Functions |
| Motor de optimización | **Google Route Optimization API** (principal) detrás de la interfaz `SolverAdapter`. Alternativas implementables sin cambiar el resto: HERE Tour Planning API, OR-Tools | Motor maduro y mantenido; evita construir el componente más difícil. El adaptador elimina la dependencia de un solo proveedor |
| Ruteo y matriz | HERE Routing API v8 (modo camión) y Matrix Routing v8 | Soporta peso/dimensiones de camión y evitar áreas con polígonos, también en la matriz |
| Avisos | WhatsApp Cloud API de Meta (plantillas *utility*); SMS opcional como respaldo | Lo que usan los receptores en Honduras |
| Push a choferes | Expo Notifications (FCM) | Nuevo plan, cambios aprobados |
| Monitoreo | Sentry (web, app, servicio de planeación) | Errores en producción |
| Pruebas | Vitest (TS, incluido el servicio de planeación), Playwright (web) | Cada hito con pruebas |

### 3.3 Servicios externos y costos (referencia, verificar al contratar)

| Servicio | Uso | Modelo de cobro (verificado 1-dic-2026) |
|---|---|---|
| HERE Routing (Truck) | Ruta detallada por viaje | Primeras 5,000 transacciones/mes gratis; luego €2.20 por 1,000 |
| HERE Matrix Routing | Matriz tiempo/distancia que se entrega al motor de optimización | Primeras 2,500 transacciones/mes gratis; cobro por pares origen-destino en matrices pequeñas |
| WhatsApp Cloud API | Avisos a receptores | Cobro por mensaje según categoría y país (modelo por mensaje desde jul-2025; desde oct-2026 también se cobran mensajes de servicio) |
| Supabase | Base, auth, storage, funciones | Plan Pro recomendado para producción (respaldos, sin pausa) |
| Vercel | Web | Plan según uso |
| Google Cloud Run | Servicio de planeación | Pago por uso; corre pocas veces al día |
| Google Route Optimization API | **Motor principal** | Cobro por envío (shipment) incluido en cada solicitud; SKU de flota cuando hay 2 o más vehículos. **[PENDIENTE]** confirmar precio unitario vigente en la lista de precios de Google y presupuestar incluyendo replanificaciones |
| HERE Tour Planning API | Motor alternativo (se evalúa en H0b) | Transaccional; soporta recargas en depósito (varios viajes por turno). Confirmar precio al evaluar |

**Reglas de costo:** cachear la matriz de distancias por par de puntos y tipo de vehículo (vigencia **[CONFIGURABLE]**, 30 días por defecto); no llamar a HERE desde la app del chofer en cada refresco.

**Advertencia de navegación:** Google Maps y Waze no respetan restricciones de camión. La app muestra la ruta de camión calculada por HERE y, si el chofer abre navegación externa, se le advierte de las zonas restringidas del trayecto.

---

## 4. Modelo de datos (Postgres)

Convenciones: código y nombres de tablas en inglés, `snake_case`; textos de interfaz en español. Todas las tablas con `id uuid`, `created_at`, `updated_at`, `created_by`. Borrado lógico (`archived_at`) en catálogos. Montos en `numeric(14,2)` con `currency`. Pesos en kg, volúmenes en m³, distancias en metros, tiempos en segundos.

### 4.1 Organización y configuración
- `countries` — código ISO, moneda, zona horaria, impuesto por defecto, formato de documentos. (Honduras activo.)
- `regions` — región operativa dentro de un país (Cortés–El Progreso, Roatán). Nunca se consolida entre regiones.
- `organizations` — empresas: `type` = `group_company | external_client` (externo para Etapa 3), país, datos fiscales.
- `settings` — parámetros por país/región/empresa con jerarquía (región > país > global). Ver sección 7.
- `users` / `user_roles` — roles: `admin`, `logistics_manager`, `planner`, `driver`, `helper`, `company_viewer` (ve solo su empresa), `api_client` (máquina).
- `audit_log` — quién cambió qué, valor anterior y nuevo. Obligatorio para planes, precios, costos y parámetros.

### 4.2 Red y restricciones
- `sites` — orígenes y bases: fábrica, sucursal, CEDIS, patio. `point geography(Point)`, horario de carga, tiempo de carga por tipo de equipo, `has_forklift`, `is_active` (CEDIS Baracoa inactivo).
- `destinations` — obras, tiendas, clientes finales. `point` (pin), dirección de texto, referencia, `location_confidence` (`pin_confirmed | geocoded | manual`), contacto receptor (nombre, teléfono WhatsApp), ventanas de recepción, `max_vehicle_length_m`, `max_vehicle_weight_kg`, `allowed_vehicle_types`, `has_forklift`, `unloading_notes`, espacio de maniobra.
- `zones` — `polygon geography(Polygon)`, nombre, región, activa.
- `zone_rules` — por zona: `max_gross_weight_kg`, `max_length_m`, tipos de vehículo permitidos/prohibidos, ventanas horarias de prohibición (día de semana + hora), vigencia. Una zona puede tener varias reglas.

### 4.3 Flota y personal
- `vehicle_types` — catálogo abierto: nombre, carrocería (`flatbed | dry_box | dump | tractor_trailer | ...`), `payload_kg`, `volume_m3`, largo/ancho/alto de carga, largo total, peso bruto, ejes, `is_articulated`. Agregar rastras = agregar un tipo, sin tocar código.
- `vehicles` — placa, tipo, región, `home_site_id`, estado (`available | maintenance | out_of_service`), `cost_profile_id`, `owner_type` = `own | partner` (partner para Etapa 2), dispositivo GPS opcional.
- `vehicle_availability` — bloqueos por mantenimiento o fallas, por fecha y hora.
- `drivers`, `helpers` — vinculados a `users`, licencia y vencimiento, vehículo asignado por defecto, turno.
- `shifts` — horario por chofer/vehículo y día **[CONFIGURABLE]**.

### 4.4 Productos y compatibilidad
- `product_categories` — familias (morteros/adhesivos en saco, porcelanato, paneles, láminas PVC, etc.).
- `products` — sincronizados del sistema del grupo: `external_sku`, empresa, categoría, unidad de empaque, `unit_weight_kg`, `unit_volume_m3`, dimensiones, `stackable`, `max_stack_weight_kg`, `fragile`, `requires_cover` (lona), unidades por tarima.
- `category_compatibility` — matriz entre categorías: `compatible | compatible_with_rule | incompatible`, con regla (p. ej. "porcelanato no debajo de sacos"). Etapa 1 viene casi todo como compatible, pero la matriz existe y se respeta (para alimentos y otros en etapas siguientes).

### 4.5 Demanda
- `freight_requests` — solicitud de flete: `source_system`, `external_id` (único por organización: idempotencia), organización, origen (`site_id`), destino, `promised_date`, ventana de entrega, prioridad calculada, permite división (sí por defecto), permite entrega parcial (no deseada: penalizada), observaciones, estado (`received → validation_failed | ready → planned → in_transit → delivered | partially_delivered | cancelled | failed`), `validation_errors jsonb`.
- `freight_request_lines` — producto, cantidad, peso y volumen calculados.

### 4.6 Planeación
- `plan_runs` — cada ejecución de planeación: fecha de operación, tipo (`daily | replan`), motor usado, parámetros (copia), solicitud y respuesta del motor, estado, KPIs, tiempo de cómputo.
- `plans` — plan del día por región: `draft → pending_approval → approved → published → closed`; `approved_by`, `approved_at`. Solo un plan publicado por región/día; las versiones anteriores se conservan.
- `plan_options` — para replanificación: mínimo 3 opciones por evento con KPIs comparables.
- `trips` — viaje: plan, vehículo, chofer, ayudantes, número de viaje del día, salida y regreso estimados, km, horas, peso/volumen cargado, % utilización, `trip_type` = `full_truckload | consolidated`, costo estimado y real.
- `trip_stops` — secuencia: `pickup | delivery | depot_return`, sitio o destino, ETA, ventana, tiempo de servicio estimado y real, estado.
- `trip_allocations` — qué líneas de qué solicitud van en qué viaje y parada (permite dividir un pedido en varios viajes o días).
- `route_geometries` — polilínea HERE por viaje y advertencias (zonas, peajes).

### 4.7 Ejecución
- `trip_events` — eventos de la app: `trip_started`, `arrived_pickup`, `loaded`, `departed`, `arrived_delivery`, `unloading_started`, `delivered`, `incident`, `trip_finished`. Con hora del dispositivo, hora de servidor, ubicación, `client_event_id` (idempotente para offline).
- `location_pings` — ubicación periódica mientras hay viaje activo (retención **[CONFIGURABLE]**, 90 días).
- `proofs_of_delivery` — receptor (nombre, documento opcional), firma (imagen), fotos (≥1 obligatoria, **[CONFIGURABLE]**), ubicación y hora, cantidades entregadas vs. planeadas, observaciones.
- `incidents` — tipo (`vehicle_breakdown | access_denied | receiver_absent | damaged_goods | rejected | delay | other`), severidad, fotos, resolución.

### 4.8 Costos, precios y prefacturas
- `cost_profiles` — por vehículo o tipo: costo fijo diario (sueldos chofer/ayudantes prorrateados, depreciación, seguro, permisos, GPS, administración) y costo variable por km (combustible según rendimiento y precio, mantenimiento, llantas), costo por hora de espera. Con vigencia (historial).
- `fuel_prices` — precio por fecha (actualizable).
- `tolls` — peajes por tramo/punto y tipo de vehículo.
- `market_rate_references` — tarifas de mercado como evidencia de precios de transferencia: ruta/zona, tipo de vehículo, monto, fuente (cotización de tercero, tarifa publicada), fecha, archivo adjunto.
- `pricing_rules` — por organización/servicio: `min_margin_pct` **[CONFIGURABLE]**, método (`cost_plus | market_reference | max_of_both`), mínimos por viaje, recargos (espera, descarga manual, entrega fallida, horario especial).
- `freight_charges` — cargo por solicitud: costo asignado, margen, precio, referencia de mercado usada, desglose `jsonb`.
- `pre_invoices` — prefactura por empresa y periodo (por flete o consolidada mensual **[CONFIGURABLE]**), exportable a CSV/JSON para el sistema contable y SAP futuro. **La factura fiscal no se emite en este sistema en la Etapa 1.**

### 4.9 Integración y avisos
- `api_clients` — por organización: nombre, `key_hash` (nunca guardar la llave en claro), permisos, último uso, IP permitidas opcionales.
- `webhook_subscriptions` — URL, eventos, secreto HMAC.
- `outbox_events` — patrón outbox: eventos a enviar, reintentos con backoff, estado.
- `notifications` — avisos a receptores y usuarios: canal, plantilla, destinatario, estado de entrega, costo.
- `tracking_links` — token aleatorio, solicitud/parada, expiración.

### 4.10 Extensiones preparadas (no construir en Etapa 1)
- `carriers` (transportistas aliados) y `carrier_offers` (convocatorias) — solo definir el modelo y el campo `owner_type` en vehículos.
- Portal de clientes externos — `organizations.type = external_client` y RLS por organización ya funcionando.

---

## 5. Flujos

### 5.1 Entrada de solicitudes (automática)
1. El sistema del grupo confirma un pedido y llama `POST /v1/freight-requests` con `external_id`, origen, destino (con pin), fecha prometida, ventana y líneas (SKU + cantidad).
2. La API valida autenticación, esquema e idempotencia (mismo `external_id` = misma solicitud; si cambió, se actualiza mientras no esté `planned`).
3. Se calcula peso y volumen con el catálogo de productos.
4. Validación de negocio: destino con coordenadas dentro de una región; SKU existentes; fecha prometida factible; existe al menos un tipo de vehículo que pueda entrar al destino y cargar el pedido (si no, se marca para división).
5. Resultado: `ready` o `validation_failed` con errores legibles. Las fallidas aparecen en la **bandeja de pendientes** del planificador y se notifica a la empresa por webhook.

### 5.2 Planeación diaria
1. A la hora de corte (16:00 hora de Honduras **[CONFIGURABLE]**) Supabase Cron dispara la planeación de cada región activa para el día operativo siguiente.
2. Entran: solicitudes `ready` con fecha prometida dentro del horizonte (**[CONFIGURABLE]**, 48 h) + vehículos disponibles + turnos + reglas.
3. **Preproceso:**
   - Dividir solicitudes que exceden la capacidad del vehículo más grande permitido en su destino.
   - Identificar candidatos a camión completo (utilización ≥ umbral **[CONFIGURABLE]**).
   - Construir/actualizar matriz de tiempos y distancias por tipo de vehículo con HERE, aplicando las zonas como áreas a evitar según las reglas de cada tipo.
4. **Optimización** (sección 6): asigna solicitudes a viajes, viajes a camiones (varios viajes por camión por día), secuencia de paradas, horas estimadas.
5. **Postproceso:** costo estimado por viaje, reparto de costo por solicitud, precio y margen; alertas (margen bajo mínimo, solicitudes no asignadas, entregas parciales, horas extra).
6. El plan queda `pending_approval` y se avisa al gerente (push/correo/web).
7. Pedidos que llegan después del corte: entran a la cola; el gerente puede pedir **replanificación** (5.4) o se planean en el siguiente corte.

### 5.3 Aprobación y publicación
- Vista del plan: mapa por camión, línea de tiempo (Gantt) por camión, tabla de viajes con utilización, costo, margen y alertas, lista de no asignadas con motivo.
- El gerente puede: mover una solicitud entre viajes, cambiar camión o chofer, fijar (bloquear) asignaciones y re-optimizar el resto, rechazar con comentario.
- Cualquier cambio manual se recalcula (factibilidad, costo, ETA) y se registra en `audit_log`.
- Al aprobar: plan `published`, cada chofer recibe push con su plan, se generan enlaces de seguimiento y se programan avisos a receptores, webhooks `request.planned` a los sistemas de origen.

### 5.4 Replanificación (siempre con aprobación)
Disparadores: pedido urgente, cancelación, camión descompuesto, retraso mayor al umbral, entrega rechazada.
1. El sistema congela lo ya ejecutado o en curso.
2. Ejecuta el motor de optimización con **al menos 3 perfiles** y presenta las opciones:
   - **A. Mínimo costo**
   - **B. Máxima puntualidad** (minimiza atrasos sobre fechas prometidas)
   - **C. Mínimo cambio** (menos cambios al plan publicado para los choferes)
   - (opcional) D. Posponer/dividir
3. Cada opción muestra: costo total y diferencia, entregas en riesgo, camiones y choferes afectados, horas extra, cambios por chofer.
4. El gerente elige o rechaza. **El sistema nunca publica un cambio sin aprobación.**

### 5.5 Ejecución (app del chofer)
1. Inicio de jornada: ve su plan del día (viajes, paradas, mapa, carga por parada, contacto del receptor, restricciones del destino).
2. Por cada parada registra: llegada → inicio carga/descarga → fin; en entregas: cantidades entregadas, foto(s), nombre y firma del receptor; incidencias con foto.
3. Ubicación cada 60 s **[CONFIGURABLE]** solo con viaje activo.
4. Sin señal: todo se guarda localmente y se sincroniza al volver la conexión (eventos con `client_event_id`).
5. Cada evento actualiza ETA de las paradas siguientes, avisos a receptores y webhooks a los sistemas de origen.

### 5.6 Avisos al receptor
- Plantillas WhatsApp *utility* aprobadas por Meta (español):
  1. Entrega programada (fecha y ventana estimada + enlace).
  2. En camino (ETA actualizada + enlace).
  3. Entregado (resumen + enlace a la prueba de entrega si la empresa lo habilita).
- Página pública de seguimiento `/t/{token}`: estado, ETA, posición aproximada del camión solo cuando es la siguiente parada, nombre de la empresa remitente, teléfono de contacto de Logística Integral. Sin datos de otros clientes. Token expira **[CONFIGURABLE]** 72 h después de la entrega.

### 5.7 Cierre y prefactura
- Al terminar el viaje: costo real (km reales, horas, peajes, esperas) vs. estimado; diferencias > umbral generan alerta.
- Cargo por solicitud con margen; prefactura por empresa (por flete o mensual). Exportación para el sistema contable / SAP.

---

## 6. Planeación y motor de optimización

### 6.1 Principio de diseño
El sistema **no construye su propio algoritmo de ruteo**. La lógica de negocio (reglas, costos, prioridades, zonas) vive en el **servicio de planeación** propio; el cálculo matemático lo hace un **motor externo** a través de una interfaz única:

```ts
interface SolverAdapter {
  name: 'google_route_optimization' | 'here_tour_planning' | 'ortools';
  solve(problem: PlanningProblem, profile: ObjectiveProfile): Promise<PlanningSolution>;
}
```

- `PlanningProblem` y `PlanningSolution` son modelos **propios y neutrales** (vehículos, viajes posibles, envíos, matriz, reglas, costos). Ningún tipo de Google o HERE sale del adaptador.
- El motor activo se elige en `settings` **[CONFIGURABLE]** por región. Cambiar de motor no debe requerir cambios fuera del adaptador.
- Cada ejecución guarda en `plan_runs` el motor usado, la solicitud y la respuesta (para auditoría y depuración).

### 6.2 Problema a resolver
Ruteo de vehículos heterogéneos con: recolección y entrega, capacidades en kg y m³, ventanas de tiempo, varios orígenes, varios viajes por vehículo al día, acceso restringido por vehículo y destino, compatibilidad de carga y penalización por no atender.

### 6.3 Preproceso (servicio de planeación, propio)
1. Filtrar solicitudes del horizonte y separar por **región** (un problema por región; Roatán aparte).
2. **Dividir** solicitudes que exceden la capacidad del vehículo más grande permitido en su destino.
3. Calcular **vehículos permitidos** por solicitud: reglas del destino + reglas de zonas (incluyendo prohibiciones horarias contra la ventana de entrega).
4. Calcular **matriz de tiempos y distancias por tipo de vehículo con HERE** (modo camión, evitando zonas prohibidas para ese tipo), con caché. Esta matriz se entrega al motor; **no se usa el ruteo propio del motor**, porque no conoce las zonas restringidas de la ciudad.
5. Calcular **tiempos de servicio** (carga/descarga según montacargas y peso).
6. Calcular **penalización por no atender** según urgencia de la fecha prometida (vencidas y del día: muy alta; A igualdad, la más antigua pesa más).
7. Traducir costos de `cost_profiles` a costo fijo por vehículo, costo por km y costo por hora.

### 6.4 Correspondencia con Google Route Optimization (motor principal)
| Regla del negocio | Cómo se expresa en la API |
|---|---|
| Capacidad kg y m³ | `loadLimits` por vehículo y `loadDemands` por envío (dos tipos de carga). Límite blando para la utilización máxima preferida con costo por exceso; límite duro en la capacidad legal |
| Ventanas de entrega | Ventanas de tiempo en las visitas; ventanas blandas con costo por atraso cuando el perfil lo requiera |
| Turno del chofer y horas extra | Hora de inicio/fin del vehículo, duración máxima de ruta, costo por hora extra mediante límites blandos |
| Acceso a obras y zonas | `allowedVehicleIndices` por envío |
| Compatibilidad de categorías | `shipmentTypeIncompatibilities` |
| Prioridad por fecha prometida | `penaltyCost` por envío |
| Costos | `fixedCost`, `costPerKilometer`, `costPerHour` por vehículo |
| Matriz de camión con zonas evitadas | `durationDistanceMatrices` con etiquetas por tipo de vehículo (matriz HERE) |
| Varios viajes por camión al día | **No es nativo.** Modelar cada camión como varios *vehículos virtuales* (viaje 1, viaje 2, …) que salen del origen y regresan a él, encadenados en el tiempo (el viaje k inicia después de que termina el k−1 + tiempo de recarga). Si encadenar en una sola llamada no es viable, resolver en pasadas sucesivas. **Esto es lo primero que se valida en H0b** |
| Máximo de paradas y desvío por consolidación | Límites de visitas por ruta y límites de desvío de la API cuando existan; si no, validación en postproceso y re-solución con restricciones adicionales |

### 6.5 Postproceso (servicio de planeación, propio)
1. Convertir la respuesta en `trips`, `trip_stops` y `trip_allocations`; unir vehículos virtuales en la jornada real de cada camión.
2. **Validar** de forma independiente al motor: capacidad, acceso por zonas/obras, ventanas, jornada, compatibilidad, paradas y desvío. Si algo no se cumple, marcar el plan como no válido con el motivo (nunca publicar un plan que viole una regla dura).
3. Calcular ruta detallada con HERE, costo estimado por viaje, reparto de costo, precio y margen; generar alertas.

### 6.6 Perfiles de objetivo (replanificación con 3 opciones)
El mismo problema se envía al motor con distintos pesos:
- **Mínimo costo:** penalizaciones de atraso moderadas.
- **Máxima puntualidad:** penalizaciones de atraso muy altas.
- **Mínimo cambio:** se fijan las asignaciones ya publicadas que no estén afectadas y se penaliza moverlas (por ejemplo, restringiendo `allowedVehicleIndices` al vehículo original o resolviendo solo lo afectado).

### 6.7 Límites y fallas
- Tiempo máximo de respuesta del motor **[CONFIGURABLE]** (60 s plan diario, 20 s replanificación).
- Si el motor falla o excede el tiempo: reintento, luego motor alternativo si está configurado, y si todo falla, aviso al gerente con el plan anterior intacto. La operación nunca queda sin plan por una falla del proveedor.
- Registrar el costo de cada llamada (número de envíos) para controlar el gasto mensual.

### 6.8 Reparto de costo en viajes consolidados
`participación_i = max(peso_i / peso_total, volumen_i / volumen_total)` normalizado entre las solicitudes del viaje, más un componente por el desvío que genera cada parada. Ponderación **[CONFIGURABLE]** (por defecto 80 % capacidad / 20 % desvío). Precio = máximo entre costo asignado × (1 + margen mínimo) y la regla de mercado definida en `pricing_rules`. El desglose se guarda en `freight_charges.breakdown`.

> El margen del producto de cada empresa **no** se usa para decidir qué carga se consolida. El motor minimiza costo total; la política de precios decide quién paga qué.

### 6.9 Contrato del servicio de planeación
- `POST /plan` (plan diario) y `POST /replan` (evento + perfiles). Lee de Supabase con una cuenta de servicio de permisos mínimos y escribe resultados en `plan_runs`, `plans` y tablas relacionadas.
- Autenticación servicio-a-servicio (JWT de corta vida firmado por Supabase o secreto compartido). Credenciales de Google como cuenta de servicio, nunca en clientes.
- Pruebas: escenarios sintéticos de Cortés y El Progreso con resultados validados por el postproceso; pruebas del adaptador con respuestas grabadas del motor (sin llamar a Google en cada prueba).

---

## 7. Parámetros por defecto (todos [CONFIGURABLE])

> Valores iniciales propuestos. Deben calibrarse con los datos reales del piloto.

| Parámetro | Valor inicial |
|---|---|
| Hora de corte | 16:00 America/Tegucigalpa |
| Horizonte de planeación | Solicitudes con fecha prometida ≤ 48 h |
| Jornada | 08:00–17:00, 60 min de comida |
| Horas extra | Permitidas hasta 1.5 h/día, con penalización alta |
| Utilización máxima | 95 % peso, 90 % volumen |
| Umbral camión completo | ≥ 80 % de capacidad de algún tipo disponible |
| Utilización mínima para consolidado | 50 % (si es menor y la fecha lo permite, se propone posponer) |
| Máximo de paradas por viaje | 4 |
| Desvío máximo por consolidar | 25 % sobre la ruta directa o 15 km, lo que sea menor |
| Tiempo de carga en origen | 45 min manual / 20 min con montacargas |
| Tiempo de descarga | 15 min fijos + 12 min/t manual o 4 min/t con montacargas |
| Ventana estimada comunicada al receptor | ± 60 min |
| Penalización entrega parcial | Equivalente a 1 viaje adicional del vehículo más pequeño |
| Margen mínimo | 10 % (pendiente de validar con el contador) |
| Frecuencia de ubicación | 60 s con viaje activo |
| Umbral de alerta de retraso | 30 min sobre ETA |
| Umbral de desviación de costo real | ± 15 % |
| Tiempo de cómputo | 60 s diario / 20 s replanificación |
| Opciones de replanificación | 3 |
| Vigencia de caché de matriz | 30 días |

---

## 8. API de integración (v1)

Base: `https://<proyecto>.supabase.co/functions/v1/api/v1`. JSON, UTF-8, fechas ISO 8601 con zona horaria.

**Autenticación:** encabezado `Authorization: Bearer <api_key>` por empresa. Llaves con prefijo visible (`li_live_...`), guardadas como hash, revocables. Límite de solicitudes por llave.

| Método | Ruta | Uso |
|---|---|---|
| POST | `/freight-requests` | Crear o actualizar (idempotente por `external_id`) |
| GET | `/freight-requests/{external_id}` | Estado, viaje, ETA, prueba de entrega |
| POST | `/freight-requests/{external_id}/cancel` | Cancelar (si ya está planeada, genera evento de replanificación) |
| POST | `/products:bulk-upsert` | Sincronizar catálogo (SKU, peso, medidas, categoría) |
| POST | `/destinations:upsert` | Alta/actualización de destinos con pin y restricciones |
| GET | `/sites` | Orígenes disponibles para la empresa |

**Webhooks salientes** (firmados con HMAC-SHA256 en `X-LI-Signature`, con reintentos): `request.validated`, `request.validation_failed`, `request.planned`, `trip.started`, `stop.arrived`, `request.delivered`, `request.partially_delivered`, `request.failed`, `incident.created`, `request.cancelled`.

**Errores:** formato uniforme `{ "error": { "code", "message", "details" } }`. Validaciones en español legible para el usuario del sistema de pedidos.

Documentar con OpenAPI 3.1 y generar tipos TS compartidos.

---

## 9. Aplicación web (Next.js)

Idioma: español. Responsive. Instalable como PWA para uso del gerente en celular.

| Módulo | Roles | Contenido |
|---|---|---|
| Tablero | gerente, planificador | KPIs del día, viajes en curso, alertas, mapa en vivo |
| Solicitudes | gerente, planificador, empresa (solo lectura de la suya) | Lista y filtros, bandeja de pendientes de validación, detalle con historial |
| Plan del día | gerente, planificador | Mapa por camión, Gantt, tabla de viajes, no asignadas, ajustes manuales, aprobación |
| Replanificación | gerente | Comparador de opciones A/B/C y aprobación |
| Seguimiento | gerente, planificador | Mapa en vivo, línea de tiempo por viaje, pruebas de entrega, incidencias |
| Flota | admin, gerente | Tipos de vehículo, vehículos, disponibilidad, perfiles de costo |
| Personal | admin, gerente | Choferes, ayudantes, turnos, dispositivos |
| Red | admin, gerente | Orígenes, destinos (mapa con pin), **editor de zonas en mapa** con reglas |
| Productos | admin | Categorías, matriz de compatibilidad, productos sincronizados |
| Costos y precios | admin, gerente | Perfiles de costo, combustible, peajes, tarifas de mercado (con evidencia), reglas de margen |
| Prefacturas | admin, gerente | Cargos, prefacturas, exportación |
| Integraciones | admin | Llaves API, webhooks, bitácora de llamadas |
| Parámetros | admin | Todos los parámetros de la sección 7, con jerarquía país/región/empresa |
| Reportes | gerente | Indicadores (sección 12) por periodo, empresa, camión, chofer |
| Página pública | sin sesión | `/t/{token}` seguimiento del receptor |

---

## 10. App del chofer (Expo, Android)

- Inicio de sesión con usuario de la empresa; sesión ligada al dispositivo; PIN rápido para reabrir.
- **Hoy:** viajes en orden, paradas, carga por parada (productos, cantidades, peso), restricciones del destino, contacto del receptor (llamar/WhatsApp).
- **Mapa:** ruta de camión calculada (HERE), siguiente parada, botón "Navegar" con aviso de restricciones.
- **Flujo por parada** con botones grandes: Llegué → Inicio carga/descarga → Terminé. En entrega: cantidades entregadas, fotos (cámara, compresión), firma en pantalla, nombre del receptor.
- **Incidencias:** tipo, foto, comentario; incidencias graves avisan al gerente en tiempo real.
- **Offline-first:** cola local; indicador de sincronización; nunca perder una prueba de entrega.
- **Ubicación en segundo plano** solo con viaje activo; aviso visible de seguimiento.
- Push al publicar o aprobar cambios; el chofer confirma recepción del nuevo plan.
- Pensada para teléfono de gama media, uso con una mano, sol directo (alto contraste).
- Recomendado: administrar los teléfonos con una solución MDM de Android (modo kiosco o apps permitidas).

---

## 11. Seguridad (requisito, no opcional)

1. **RLS activado en todas las tablas**, con políticas por rol y organización. Pruebas automáticas que intenten leer datos de otra empresa y fallen.
2. La llave `service_role` solo en Edge Functions y servidor; nunca en la web cliente ni en la app.
3. Llaves API de empresas guardadas como hash; rotación y revocación desde la web.
4. Webhooks firmados (HMAC) y con marca de tiempo para evitar repetición.
5. Storage privado; fotos y firmas solo con URLs firmadas de corta duración.
6. Página de seguimiento: token aleatorio largo, expira, sin datos personales más allá de lo necesario.
7. Validación de entrada con esquemas (Zod) en todas las fronteras.
8. Límite de solicitudes en API pública y en la página de seguimiento.
9. Secretos solo en variables de entorno / gestores de secretos; nada de secretos en el repositorio.
10. `audit_log` para cambios de planes, precios, costos, parámetros y permisos.
11. Ejecutar los "advisors" de seguridad y rendimiento de Supabase antes de cada despliegue a producción.
12. Datos personales de receptores y choferes con retención definida **[CONFIGURABLE]**.

---

## 12. Indicadores

| Indicador | Fórmula |
|---|---|
| Costo por tonelada entregada | costo real total / t entregadas |
| Costo por km | costo real total / km recorridos |
| Utilización de carga | t cargadas / capacidad t de los viajes (también en m³) |
| Utilización de flota | horas en viaje / horas de turno disponibles |
| Viajes por camión por día | viajes / camiones usados |
| Entregas a tiempo y completas (OTIF) | entregas a tiempo y completas / entregas totales |
| Km en vacío | km sin carga / km totales |
| Tiempo de descarga por destino | promedio real (para calibrar parámetros y cobrar recargos) |
| Margen por flete y por empresa | (precio − costo asignado) / precio |
| Desviación de costo | (costo real − estimado) / estimado |
| Ahorro vs. operación manual | costo plan optimizado vs. línea base histórica |

---

## 13. Plan de construcción por hitos

Cada hito termina con: pruebas pasando, migraciones versionadas, README actualizado y demostración funcional. No avanzar si el hito anterior no cumple sus criterios.

| Hito | Contenido | Criterio de aceptación |
|---|---|---|
| H0 | Monorepo, Supabase local (CLI), CI con lint/tipos/pruebas, convenciones, `CLAUDE.md` del repo, Sentry | `pnpm test` y CI en verde; base local levanta con datos semilla |
| **H0b** | **Prueba comparativa de motores (1–2 días).** Un día típico sintético: 8 camiones de la flota real, 20–30 solicitudes en Cortés/El Progreso, 2 zonas restringidas, 1 par de categorías incompatibles. Resolver con Google Route Optimization (vehículos virtuales para varios viajes) y con HERE Tour Planning (recargas), ambos con matriz HERE | Tabla comparativa: costo total, viajes por camión, utilización, entregas sin asignar, violaciones de reglas (validador propio), tiempo de respuesta, costo de la llamada. Decisión del motor principal registrada en `CLAUDE.md` |
| H1 | Esquema base + RLS + Auth + roles; catálogos en la web (organizaciones, sitios, flota, tipos, personal, turnos, productos, compatibilidad, parámetros) | CRUD completo; pruebas de RLS por rol y por empresa |
| H2 | Destinos con pin y editor de zonas (PostGIS) con reglas; validación "¿qué vehículos pueden llegar aquí?" | Dado un destino y un tipo de vehículo, el sistema dice si es accesible y por qué |
| H3 | API de integración v1 + validación + bandeja de pendientes + outbox de webhooks; OpenAPI | Pruebas de idempotencia, errores, firma HMAC y reintentos |
| H4 | Cliente HERE (ruta y matriz con evitar áreas) con caché; motor de costos (perfiles, combustible, peajes) | Costo estimado de un viaje reproducible y explicado por partidas |
| H5 | Servicio de planeación: preproceso, `SolverAdapter` con el motor elegido en H0b, postproceso con validador independiente, perfiles de objetivo, manejo de fallas | Pasa batería de pruebas: capacidad, ventanas, zonas, compatibilidad, prioridad, varios viajes, división; cambiar de motor por configuración no rompe pruebas de contrato |
| H6 | Planeación diaria (cron 16:00), vista de plan (mapa + Gantt), ajustes manuales, aprobación y publicación | Flujo completo de solicitud a plan aprobado en ambiente de pruebas |
| H7 | App del chofer: plan, mapa, eventos, prueba de entrega, offline, ubicación, push | Prueba en campo con un camión: viaje completo sin señal intermitente y sin pérdida de datos |
| H8 | Avisos WhatsApp (plantillas) + página de seguimiento | Receptor recibe aviso y ve ETA actualizada |
| H9 | Replanificación con 3 opciones + incidencias | Avería simulada produce 3 opciones comparables; nada se publica sin aprobación |
| H10 | Cargos, margen, tarifas de mercado, prefacturas, exportación; reportes e indicadores | Prefactura mensual por empresa cuadra con viajes y costos |
| H11 | **Piloto en modo sombra** (2–4 semanas): el sistema planea en paralelo mientras la operación sigue como hoy; comparar costo, utilización y puntualidad | Criterio de salida definido con el gerente (ej. ≥ 10 % menos costo por tonelada sin bajar OTIF) |

---

## 14. Pendientes de validación

1. Origen y alcance del margen mínimo del 10 % (estudio de precios de transferencia / contador).
2. Que el sistema de pedidos capture el pin de la obra en todos los pedidos; plan para pedidos sin pin.
3. Cobertura real de restricciones de camión de HERE en Cortés (por eso las zonas propias son obligatorias).
4. Tecnología del sistema de pedidos del grupo (lenguaje, base de datos) para la integración.
5. Compra de teléfonos para choferes y solución MDM.
6. Verificación de la cuenta de WhatsApp Business del grupo y aprobación de plantillas.
7. Tiempos reales de carga y descarga por origen y tipo de destino (medir en el piloto).
8. Perfil de costo completo por camión, incluyendo depreciación, seguro, permisos, llantas y administración.
9. Línea base: historial de fletes de los últimos 3–6 meses para medir el ahorro.
10. Reglas legales de transporte de carga en Honduras aplicables a flota propia y, en Etapa 2, a terceros.
11. Precio unitario vigente de Google Route Optimization (SKU de flota) y presupuesto mensual, incluyendo replanificaciones.
12. Resultado de H0b: que el modelado de varios viajes por camión al día dé planes buenos con el motor elegido.
