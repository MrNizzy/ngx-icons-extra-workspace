---

description: "Task list for feature 001-ux-demo-a11y-fixes"
---

# Tasks: Corrección UX y accesibilidad de la demo

**Input**: Design documents from `/specs/001-ux-demo-a11y-fixes/`

**Prerequisites**: plan.md (required), spec.md (required), research.md, quickstart.md

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1-US4)
- Include exact file paths in descriptions

## Phase 1: Fase 0 — Confirmación en runtime (bloqueante)

**Purpose**: Convertir la severidad provisional de la auditoría en evidencia. Ninguna
historia se implementa sobre un hallazgo que la matriz no reproduzca.

- [ ] T001 Ejecutar la matriz basal de `specs/001-ux-demo-a11y-fixes/quickstart.md` (V1-V14) contra el código actual y registrar resultado por celda en la PR/issue
- [ ] T002 [P] Medir contrastes (`text-gray-500`, metadatos, superficies `--disabled` al 55 % de opacidad) en tema claro y oscuro con las herramientas del navegador y anotar ratios en la matriz (V13)
- [ ] T003 [P] Confirmar con teclado el comportamiento real de los chips de categoría actuales (`role="listbox"`, `selectable=false`) y del icono animado de tema bajo `prefers-reduced-motion: reduce` emulado (V5, V11); anotar si persiste para decidir D2/D6
- [ ] T004 Reclasificar severidades #1-#10 según la evidencia y retirar de spec.md los hallazgos no reproducidos

**Checkpoint**: Matriz basal registrada; el alcance final de cada historia está confirmado.

---

## Phase 2: Foundational — Quick wins transversales

**Purpose**: Correcciones de una línea y cimientos compartidos por varias historias.

- [x] T005 [P] Cambiar `lang="en"` por `lang="es"` en `projects/demo/src/index.html` (FR-003)
- [x] T006 [P] Definir la clase `.visually-hidden` reutilizable y el bloque global `@media (prefers-reduced-motion: reduce)` (anula shimmer, escalados en hover y transición del FAB) en `projects/demo/src/styles.css` (FR-010, FR-012)
- [x] T007 [P] Añadir `aria-label` con estado destino al botón de tema en `projects/demo/src/app/components/theme-toggle.ts` ("Cambiar a tema oscuro/claro", FR-001)
- [x] T008 Crear el servicio de portapapeles con promesa capturada en `projects/demo/src/app/services/clipboard.service.ts` (FR-009, base de US4)

**Checkpoint**: Fundación lista — idioma, movimiento, clase reutilizable y servicio de copiado disponibles para todas las historias.

---

## Phase 3: User Story 1 - Operar con teclado y lector de pantalla (Priority: P1) 🎯 MVP

**Goal**: Tarjetas navegables como enlaces reales sin interactivos anidados, y nombres
accesibles únicos en todos los botones solo-icono (FR-001, FR-002, FR-012).

**Independent Test**: Matriz V1-V4 y V12 de quickstart.md solo con teclado y lector de pantalla.

### Implementation for User Story 1

- [x] T009 [P] [US1] Reestructurar las tarjetas de colección de `projects/demo/src/app/app.html` al patrón stretched-link: enlace real, botones de muestra como hermanos con `relative z-10` y `aria-label` por muestra; retirar `role="button"`/`tabindex`/`(keydown.enter)` y el placeholder focuseable
- [x] T010 [P] [US1] Reestructurar las tarjetas de icono de `projects/demo/src/app/pages/collection/collection.html` al mismo patrón enlace+hermanos; botón copiar con `aria-label` "Copiar snippet de {prefix}:{icon}"
- [x] T011 [P] [US1] Añadir `aria-label` contextual a los botones copiar SVG, descargar SVG y copiar del preview en `projects/demo/src/app/pages/icon/icon.html`
- [x] T012 [P] [US1] Asociar el `<label>` del input de color (`for`/`id`) y verificar los textos de los toggles contra la clase `.visually-hidden` creada en T006 en `projects/demo/src/app/pages/icon/icon.html`
- [x] T013 [US1] Si T003 confirmó que la animación del icono de tema persiste con movimiento reducido, sustituir los iconos `*-loop-transition` por iconos estáticos en `projects/demo/src/app/components/theme-toggle.ts` (depende de T003)

**Checkpoint**: US1 navegable completo con teclado y lector de pantalla; las demás historias pueden avanzar sin rehacer tarjetas.

---

## Phase 4: User Story 2 - Orientación e identidad de filtros (Priority: P1)

**Goal**: Documento en español, título por ruta y chips de categoría con semántica real de selección única (FR-003, FR-004).

**Independent Test**: Matriz V5 y V6 de quickstart.md.

### Implementation for User Story 2

- [x] T014 [P] [US2] Fijar el título del documento por ruta con el servicio `Title` al cargar datos (home, colección con su título real, icono `prefix:icon`) en `projects/demo/src/app/app.ts`, `projects/demo/src/app/pages/collection/collection.ts` y `projects/demo/src/app/pages/icon/icon.ts`
- [x] T015 [US2] Rehacer los chips de categoría como `mat-chip-listbox` de selección única real (sin `role="listbox"` manual, sin `selectable=false`, sin `(click)`; escucha `change` del listbox) con conteos perceptibles por lector de pantalla en `projects/demo/src/app/pages/collection/collection.html` y `collection.ts`, según lo observado en T003

**Checkpoint**: Las tres rutas se anuncian en español con título propio y el filtro de categorías se opera y se anuncia correctamente.

---

## Phase 5: User Story 3 - Recuperación: vacíos, móvil y rutas rotas (Priority: P2)

**Goal**: Ningún callejón sin salida: estados vacíos con recuperación en un clic, home
alcanzable a 320 px y página de icono con estados reales (FR-005, FR-006, FR-008).

**Independent Test**: Matriz V7, V8 y V9 de quickstart.md.

### Implementation for User Story 3

- [x] T016 [P] [US3] Añadir botón "Limpiar filtros" (búsqueda + todos los filtros) a los estados vacíos de `projects/demo/src/app/app.html` reutilizando el `clearCategories()` existente, y al de `projects/demo/src/app/pages/collection/collection.html`
- [x] T017 [P] [US3] Hacer responsive el listado de home: grid con wrap bajo el breakpoint `md`, fila desplazable solo en escritorio, en `projects/demo/src/app/app.html` y `projects/demo/src/app/app.css` (D8)
- [x] T018 [US3] Añadir máquina de estados `loading | ready | not-found | error` a la página de icono validando la existencia del icono contra `GET /collection?prefix=` (categorías + uncategorized), con copiar/descargar deshabilitados hasta `ready`, en `projects/demo/src/app/pages/icon/icon.ts` e `icon.html` (D4)

**Checkpoint**: 0 resultados, 320 px y enlace profundo roto tienen salida en ≤1 acción.

---

## Phase 6: User Story 4 - Confianza: copia, jerarquía y licencias (Priority: P2)

**Goal**: El feedback de copia nunca miente, hay una acción primaria clara por vista y los
filtros de licencia dejan de afirmar lo que solo deducen (FR-007, FR-009, FR-011).

**Independent Test**: Matriz V10 y V14 de quickstart.md, más revisión de la jerarquía visual en la página de icono.

### Tests for User Story 4

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [x] T019 [P] [US4] Test unitario del clasificador de licencias por tokens (casos: `CC-BY-NC`, `MIT`, licencia dual, título sin SPDX) en `projects/demo/src/app/services/license-utils.spec.ts`
- [x] T020 [P] [US4] Test unitario de `ClipboardService` con `navigator.clipboard` mockeado (resuelve, rechaza, API ausente) en `projects/demo/src/app/services/clipboard.service.spec.ts`

### Implementation for User Story 4

- [x] T021 [US4] Migrar todas las copias de la demo al `ClipboardService` de T008 con snackbar de éxito solo tras éxito y de error con alternativa, en `projects/demo/src/app/pages/collection/collection.ts` y `projects/demo/src/app/pages/icon/icon.ts` (depende de T008, T020)
- [x] T022 [P] [US4] Reordenar las acciones de la página de icono: una primaria con texto visible ("Copiar snippet"), secundarias etiquetadas, eliminar el botón duplicado ambiguo del preview en `projects/demo/src/app/pages/icon/icon.html` (depende de T011)
- [x] T023 [US4] Reimplementar la clasificación comercial/atribución por tokens completos del SPDX y etiquetar los filtros como aproximados con la licencia enlazada como fuente, en `projects/demo/src/app/app.ts` y `app.html` (depende de T019)

**Checkpoint**: Con el portapapeles bloqueado no aparece ningún éxito falso; las licencias se presentan como aproximadas.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Cierre con evidencia según la Constitución (IV).

- [x] T024 [P] Ejecutar `pnpm run build` (demo) dentro de los presupuestos de `angular.json` y `pnpm exec ng test demo --watch=false` si el entorno tiene Chromium; registrar resultado
- [ ] T025 Ejecutar la matriz completa de `specs/001-ux-demo-a11y-fixes/quickstart.md` (V1-V14) en el código final y evaluar SC-001…SC-007; adjuntar el registro a la PR
- [x] T026 Confirmar que `projects/ngx-icons-extra` queda sin cambios (`git diff --stat`) y que ningún script nuevo usa npm/yarn en lugar de pnpm

---

## Dependencies & Execution Order

- **Fase 1 (Fase 0)**: bloquea todo — confirma severidades antes de implementar.
- **Fase 2 (Foundational)**: depende de Fase 1; bloquea US1 (T006/T007), US4 (T008).
- **US1 (Fase 3)**: depende de Fase 2. Es el MVP: tarjetas y nombres.
- **US2 (Fase 4)**: depende de Fase 2 (T005 ya hecho); independiente de US1 salvo que comparte páginas distintas.
- **US3 (Fase 5)**: depende de Fase 2; T018 comparte `icon.ts` con US1/US4 — secuenciar si lo hace una sola persona.
- **US4 (Fase 6)**: depende de T008 (Fase 2); T021 depende además de US1 si las tarjetas cambian en el mismo archivo.
- **Polish (Fase 7)**: depende de las historias que se entreguen.

### Parallel Opportunities

- T002/T003 en paralelo dentro de Fase 1 (distintas comprobaciones).
- Tras Fase 2: US1, US2 y US3 pueden avanzar en paralelo por archivos distintos
  (`theme-toggle.ts`, chips de colección, estados vacíos/home).
- T009, T010 y T011 son paralelizables entre sí (tres plantillas distintas).

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Fase 1 (confirmación) + Fase 2 (quick wins) → base verificada.
2. Fase 3 (US1) → **STOP and VALIDATE** con V1-V4/V12. Entregable: demo operable por teclado y lector de pantalla.

### Incremental Delivery

1. US1 → validar → demo (MVP)
2. US2 → validar (V5-V6) → demo
3. US3 → validar (V7-V9) → demo
4. US4 → validar (V10, V14) → demo
5. Fase 7 → matriz completa y PR contra `main`

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Verify tests fail before implementing (T019/T020 antes de T021/T023)
- Commit after each task or logical group; mensajes convencionales, sin atribución de IA
- Stop at any checkpoint to validate story independently
- Avoid: tocar `projects/ngx-icons-extra`, añadir dependencias, o cerrar hallazgos sin pasar la matriz
