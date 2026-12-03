# Sistema de diseño de Logística Integral (v1.0)

Fuente: exportación de Figma Make entregada por Sasan (dic 2026). Los archivos originales están
en [`referencia/`](referencia/) (`index.css` con los estilos y `App.tsx.txt` con la página de
muestra). Esta guía resume cómo se aplica en el producto. La referencia viva de lo
implementado está en la ruta **`/diseno`** de la web.

## Principios

1. **Ángulos precisos.** Bloques rectos; radio de 2 px solo en controles interactivos.
2. **Jerarquía operativa.** El dato crítico va antes que el detalle descriptivo.
3. **Movimiento dirigido.** El amarillo (y el triángulo de la marca) señala avance, estado o la
   siguiente acción. Nunca compite con el contenido.

## Tokens (en `apps/web/src/app/globals.css`)

| Rol                                                | Valor                                                     | Uso                                                 |
| -------------------------------------------------- | --------------------------------------------------------- | --------------------------------------------------- |
| Institucional 700                                  | `#12306B`                                                 | Marca, botón secundario, enlaces, foco              |
| Profundo 900                                       | `#0A1C42`                                                 | Navegación, encabezados oscuros, texto fuerte       |
| Acento 500                                         | `#FFB81C`                                                 | Acción principal (botón primario), indicador activo |
| Niebla 100                                         | `#E3EAF5`                                                 | Selección, información                              |
| Superficie                                         | `#F4F6F9`                                                 | Superficie elevada, encabezados de tabla            |
| Línea                                              | `#D6DCE6`                                                 | Bordes                                              |
| Éxito / Error / Advertencia / Información / Neutro | `#158054` / `#C63C3C` / `#D78A00` / `#2563A9` / `#657187` | Estados (siempre con texto e ícono)                 |

- **Tipografía:** Archivo (interfaz, 400–700), Archivo Black (títulos de display), IBM Plex
  Mono (identificadores, fechas, medidas, etiquetas). Servidas desde el propio sitio
  (`@fontsource`), sin llamadas a Google desde el navegador del usuario.
- **Escala:** H1 48/48 · H2 40/42 · H3 32/36 · H4 24/30 · H5 20/26 · H6 16/22 · Body 14/21 ·
  Label 12/16 · Caption 10/14. La muestra de Figma usa textos de 8–9 px en algunas tablas; en
  el producto el mínimo es 11 px (legibilidad en celular y bajo el sol).
- **Espaciado:** base 4 px. **Grid:** 12 col (escritorio), 8 (tableta), 4 (móvil, márgenes de
  20 px). **Cortes:** 480 · 768 · 1024 · 1280 · 1440.
- **Densidad en escritorio (≥ 1024 px):** márgenes laterales del contenido de 64 px (las barras superior e
  inferior, 24 px a todo lo ancho), contenido hasta 1,600 px (`max-w-app`), barra superior de 64 px, controles de 36 px, filas de tabla de ~44 px (celdas
  16 × 10 px; ~60 px con celda de dos líneas), tarjetas con relleno de 16 px y título de página de 28 px. Teléfono y tableta
  mantienen los objetivos táctiles de 44 px.
- **Tablas de registros:** encabezado blanco con etiquetas mono en mayúsculas; la primera
  columna es el nombre en negrita con sus datos de apoyo debajo en mono gris (`CellStack`,
  p. ej. «ODS-CHO · Fábrica»); números y montos alineados a la derecha (`align: 'right'`).
  Al final de la fila, íconos: engranaje para editar (ojo si es solo lectura) y basurero para
  eliminar, que siempre pide confirmación; en archivados, el basurero cambia a «Restaurar».
  Cada ícono lleva nombre accesible con el registro («Editar ODS-CHO · …») y `title`.
  Picar cualquier parte de la fila abre la **ficha** del registro (`ClickableRow`); la primera
  celda es además un enlace real (`RowLink`) para teclado, lectores de pantalla y «abrir en
  pestaña nueva». Seleccionar texto en la fila no navega.
- **Ficha de un registro:** página de solo lectura que abre la fila. Título = nombre; debajo,
  código · tipo y estado; arriba a la derecha «Editar» (amarillo, engranaje) y «Eliminar»
  (con confirmación). Datos agrupados por tema en una tarjeta (`RecordSheet` +
  `SheetSection`): etiqueta mono arriba, valor abajo, 1/2/3 columnas; textos largos a todo lo
  ancho. Los registros hijos (p. ej. tiempos de carga) van debajo, también de solo lectura.
- **Cursor:** todo lo que se puede picar muestra la mano (enlaces, botones, selectores,
  casillas y filas con ficha); lo deshabilitado muestra «no permitido». Regla global en
  `globals.css`.
- **Movimiento:** 120 ms rápido · 200 ms estándar · 320 ms entrada; `prefers-reduced-motion`
  los elimina.
- **Estados:** hover 8 % · pressed 16 % · deshabilitado 40 % · foco visible de 3 px.
- **Íconos:** de línea, trazo de 1.7 px, puntas cuadradas (`Icon` sobre lucide-react).
  16 px compacto · 20 px estándar · 24 px énfasis. No mezclar relleno y línea.
- **Capas:** base 0 · sticky 20 · overlay 50 · modal 100.

## Componentes implementados (`apps/web/src/components`)

| Componente        | Archivo                          | Notas                                                                                                                                                                                                         |
| ----------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Marca             | `brand/brand-mark.tsx`           | «L» + triángulo amarillo; tono claro u oscuro; versión compacta                                                                                                                                               |
| Ícono             | `icon.tsx`                       | Trazo del sistema sobre lucide-react                                                                                                                                                                          |
| Botón             | `ui/button.tsx`                  | `primary` (amarillo), `secondary` (azul), `outline`, `text`, `danger` (abre una confirmación de borrar: contorno rojo), `destructive` (rojo sólido, solo para confirmar), `on-dark`; 44 px (36 en escritorio) |
| Tarjeta           | `ui/card.tsx`                    | Bloque recto; `accent` = borde superior azul de 3 px                                                                                                                                                          |
| KPI               | `ui/kpi-card.tsx`                | Etiqueta mono, cifra en Archivo Black                                                                                                                                                                         |
| Estado            | `ui/status-badge.tsx`            | Borde izquierdo de color + texto en mayúsculas                                                                                                                                                                |
| Alerta            | `ui/alert.tsx`                   | Información, advertencia, éxito, error; ícono + texto                                                                                                                                                         |
| Campo             | `ui/field.tsx`, `ui/input.tsx`   | Etiqueta visible, ayuda o error conectados para lectores de pantalla                                                                                                                                          |
| Estado vacío      | `ui/empty-state.tsx`             | Qué falta y la siguiente acción                                                                                                                                                                               |
| Línea de tiempo   | `ui/timeline.tsx`                | Completado / en curso / pendiente                                                                                                                                                                             |
| Título de sección | `ui/section-title.tsx`           | Etiqueta superior + título display                                                                                                                                                                            |
| Encabezado        | `ui/page-header.tsx`             | Etiqueta, título (h1), descripción y acciones de cada página de la app                                                                                                                                        |
| Selector          | `ui/select.tsx`                  | `<select>` nativo (teléfono y lector de pantalla), con grupos opcionales (`group` en cada opción, p. ej. municipio › departamento)                                                                            |
| Casilla           | `ui/checkbox.tsx`                | Etiqueta dentro del objetivo táctil de 44 px; ayuda opcional                                                                                                                                                  |
| Campo con unidad  | `ui/input.tsx` (`InputWithUnit`) | Sufijo kg, m, m³, %, min                                                                                                                                                                                      |
| Tabla             | `ui/table.tsx`                   | Encabezado mono sobre blanco, `CellStack` (dos líneas), íconos de fila; se desplaza dentro de su caja en teléfono                                                                                             |
| Fila con ficha    | `catalog/clickable-row.tsx`      | `ClickableRow` (toda la fila abre la ficha) + `RowLink` en la primera celda                                                                                                                                   |
| Ficha             | `ui/record-sheet.tsx`            | `RecordSheet` + `SheetSection`: datos de solo lectura por tema, etiqueta mono sobre el valor                                                                                                                  |
| Paginación        | `ui/pagination.tsx`              | «Mostrando 21–40 de 54» + anterior/siguiente                                                                                                                                                                  |
| Etiqueta          | `ui/chip.tsx`                    | Roles, categorías y filtros (no es un estado)                                                                                                                                                                 |
| Confirmación      | `ui/confirm-dialog.tsx`          | `<dialog>` nativo: foco atrapado, Escape cierra; para archivar, quitar o bloquear                                                                                                                             |
| Estructura de app | `app-shell/app-shell.tsx`        | Inicio: marca, saludo y fecha, usuario, salir. Dentro de un módulo: solo «volver» (un nivel arriba: formulario → ficha → lista → panel → inicio) y el nombre del módulo centrado. Pie de página               |
| Módulos           | `app-shell/module-grid.tsx`      | Inicio: módulos por área en tarjetas unidas por líneas (4/2/1 columnas), filtrados por rol                                                                                                                    |
| Panel de módulo   | `app-shell/admin-panel-grid.tsx` | Pantallas de un módulo en tarjetas separadas (4/2/1 columnas), filtradas por rol                                                                                                                              |
| Pestañas          | `ui/segmented-tabs.tsx`          | Vistas de una página; la activa en amarillo (acción)                                                                                                                                                          |

Pendientes de implementar cuando se necesiten: pestañas, interruptor, notificación emergente
(toast; hoy los avisos de resultado son alertas en la página), cajón de filtros y paleta de
comandos.

## Voz y contenido

- Hechos, no adjetivos: qué pasó, dónde y cuándo.
- Cada error explica cómo resolverlo (`Ingresa un RTN de 14 dígitos`, no `Dato inválido`).
- **«Tú» en el producto; «usted» solo en documentos contractuales** (prefacturas).
- Un concepto conserva el mismo nombre en todos los módulos.
- Vacíos: «Aún no hay viajes programados», no «No hay datos». Confirmaciones: «¿Cancelar este
  viaje?», no «¿Está seguro?».
- Formatos: fecha `05 nov 2026 · 14:30` (relativa solo hasta 24 h); dinero
  `L 24,580.00 HNL` (coma de miles, punto decimal y código ISO).

## Accesibilidad (WCAG 2.2 AA)

Contraste 4.5:1 en texto normal y 3:1 en texto grande y componentes; foco visible de 3 px;
orden lógico con teclado (Escape cierra capas); HTML semántico y `aria-live` para avisos;
objetivos táctiles de 44 × 44 px en teléfono y tableta (36 px en escritorio, con ratón). Nunca usar amarillo como texto sobre blanco ni como único
indicador de estado.
