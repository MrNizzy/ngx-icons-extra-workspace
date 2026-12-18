# Research: Corrección UX y accesibilidad de la demo

Decisiones técnicas previas al plan. Cada decisión indica el motivo y la alternativa
descartada. La evidencia de partida es la auditoría UX estática (hallazgos #1-#10);
la Fase 0 de tasks.md la confirma en runtime antes de tocar código.

## D1. Tarjetas navegables = enlaces reales con acciones hermanas (FR-002)

**Decisión**: sustituir `<article role="button" tabindex="0" (keydown.enter)>` por un
contenedor posicionado (`relative`) con un `<a [routerLink]>` de título accesible que se
extiende sobre la tarjeta (patrón *stretched link* de Tailwind: `after:absolute after:inset-0`),
y los botones de copiar/muestra como hermanos con `relative z-10`.

**Motivo**: un enlace nativo da activación por Enter (su semántica estándar), foco y anuncio correctos sin handlers manuales —los botones hermanos conservan Enter+Space—, 
y elimina los interactivos anidados de home (`app.html:128-160`) y colección
(`collection.html:143-161`). El contenido decorativo de la tarjeta se marca `aria-hidden`
donde duplique al nombre del enlace.

**Descartado**: mantener `role="button"` añadiendo `keydown.space` — seguiría siendo un
falso botón con headings y botones dentro, y obligaría a gestionar foco a mano.

## D2. Chips de categoría = `mat-chip-listbox` de selección única real (FR-004)

**Decisión**: sustituir el `mat-chip-set` con `role="listbox"` manual por un
`mat-chip-listbox` de Material con `mat-chip-option` seleccionables y escucha de su
evento `change` (`$event.value`), sin `(click)` manual; el contador por categoría se
mantiene como texto perceptible (p. ej. "Diseño, 12 iconos" vía texto oculto, no solo el
badge visual). Verificado en el árbol de accesibilidad: opciones `option` con
`selected=true/false`.

**Motivo**: la semántica pasa a coincidir con el comportamiento y Material aporta el
recorrido por teclado del chip-set. La Fase 0 verifica con lector de pantalla si el estado
se anuncia; si no, se añade `aria-label` explícito por opción.

**Descartado**: botones toggle con `aria-pressed` — correcto, pero pierde el modelo de
foco del chip-set de Material y obliga a reimplementar roving tabindex.

## D3. Título por ruta con el servicio `Title` tras cargar datos (FR-003)

**Decisión**: `Title.setTitle()` en cada página cuando sus datos están listos
(home: "NGX-ICON · Explorar colecciones"; colección: "`<title>` (`<prefix>`) · NGX-ICON";
icono: "`<prefix>:<icon>` · NGX-ICON"). `lang="es"` fijo en `index.html`.

**Motivo**: el título útil depende de la respuesta de Iconify (título real de la colección),
no solo de la ruta; fijarlo al cargar los datos evita títulos con ids crudos o vacíos.

**Descartado**: `title`/`title` como función en `app.routes.ts` — solo tiene params de
ruta, no el título humano devuelto por la API.

## D4. Validación de la página de icono contra `GET /collection?prefix=` (FR-008)

**Decisión**: la página de icono mantiene un estado `loading | ready | not-found | error`
al suscribirse a `paramMap`: pide una vez `GET /collection?prefix={prefix}` (el mismo
endpoint que ya consume la página de colección) y comprueba que el icono exista en
`uncategorized` o en alguna categoría. Ausente → `not-found`; fallo HTTP → `error` con
reintento; presente → `ready` (y solo entonces se habilitan copiar/descargar).

**Motivo**: es el endpoint que ya funciona con CORS desde cualquier origen (verificado en
localhost, donde el endpoint `.svg` de Iconify responde sin cabecera CORS y una validación
por SVG dejaría la página bloqueada en error aunque el snippet sea copiable). No hace falta
tocar la librería ni leer su señal `svg` (frágil, sin eventos).

**Descartado**: validar con `IconifyService.loadIcon(prefix, icon)` — reusaría la caché
`shareReplay`, pero depende de que el endpoint `.svg` sea alcanzable; el primer intento en
runtime quedó bloqueado por CORS y hubo que corregir esta decisión.

## D5. Portapapeles: helper único que espera y captura (FR-009)

**Decisión**: servicio `ClipboardService` en la demo con `copy(text): Promise<boolean>`:
envuelve `navigator.clipboard.writeText` en try/catch (incluye el caso de API ausente) y
devuelve éxito/fracaso. Los callers muestran snackbar de éxito solo con `true` y de error
con acción de reintento o texto alternativo. Migra las copias de colección e icono
(`collection.ts:186-196`, `icon.ts:122-171`).

**Motivo**: hoy `collection.copy` e `icon.copySnippet/copyIconName` abren el snackbar de
éxito sin esperar a la promesa; `copySvg` ya usa `.then()` pero tampoco captura el rechazo.

**Descartado**: `document.execCommand('copy')` de respaldo — API obsoleta y con ámbito
distinto; si el portapapeles moderno no existe, el mensaje de error con el texto visible
es la alternativa honesta.

## D6. Movimiento reducido: CSS global + icono de tema no animado (FR-010)

**Decisión**: bloque `@media (prefers-reduced-motion: reduce)` en `styles.css` que anula
animaciones/transiciones decorativas (shimmer de skeletons en `app.css`/`collection.css`,
escalados en hover, transición del FAB). Para el icono `line-md:*-loop-transition` del
toggle —cuya animación vive dentro del SVG—, la Fase 0 comprueba si el CSS global la
detiene (`animation: none` sobre descendientes del botón); si persiste, se sustituye por
iconos estáticos `light-mode`/`dark-mode` de Material Symbols.

**Motivo**: una sola regla global cubre las tres pantallas sin tocar cada hoja de estilos.

## D7. Licencias: tokens SPDX completos + etiqueta de aproximación (FR-011)

**Decisión**: clasificar permiso/atribución tokenizando el campo `spdx` (y el título como
respaldo) por límites no alfanuméricos y comparando tokens completos (`NC`, `BY`, `SA`),
en lugar de `includes('nc')` sobre el texto concatenado (`app.ts:278-298`). La UI etiqueta
los filtros como aproximados y mantiene visibles licencia y autor con enlace.

**Motivo**: `includes('nc')` casa subcadenas fortuitas (p. ej. dentro de otros tokens) y
clasifica como "permitido" todo lo que no encuentra — la dirección del error más peligrosa.
La tokenización sigue siendo heurística ante licencias duales, de ahí el aviso en UI.

**Descartado**: tabla de licencias conocidas exacta — Iconify ya expone SPDX; mantener una
tabla propia diverge de la fuente autoritativa.

## D8. Home en móvil: grid con wrap bajo el breakpoint, carrusel en escritorio (FR-005)

**Decisión**: por debajo de `md`, las filas por categoría pasan a
`grid grid-cols-1 sm:grid-cols-2` (sin `flex-nowrap` ni `overflow-x-auto`); en `md+` se
conserva la fila desplazable actual con `snap` y tarjetas de ancho menor que el viewport.

**Motivo**: el problema no es el scroll en escritorio sino la tarjeta de ~392 px
(`min-w-98`) en viewports de 320-360 px. El breakpoint elimina el scroll obligatorio sin
tirar el patrón visual de escritorio.

## D9. Matriz de verificación como evidencia de cierre (Constitución II y IV)

**Decisión**: `quickstart.md` contiene la matriz ejecutable (rutas × teclado, lector de
pantalla, 320 px, zoom 200 %, movimiento reducido, portapapeles denegado, ruta inválida)
con resultado esperado por celda. La Fase 0 la rellena con el estado basal (confirma o
descarta la severidad provisional) y la Fase final la deja en verde.

**Motivo**: la auditoría fue estática; la constitución exige evidencia en runtime para
cerrar cada hallazgo. Herramientas automáticas (axe/Lighthouse) complementan, no sustituyen.
