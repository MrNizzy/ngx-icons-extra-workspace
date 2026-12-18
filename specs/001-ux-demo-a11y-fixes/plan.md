# Implementation Plan: Corrección UX y accesibilidad de la demo

**Branch**: `001-ux-demo-a11y-fixes` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-ux-demo-a11y-fixes/spec.md`

## Summary

Corregir los 10 hallazgos de la auditoría UX (severidad provisional) sobre las tres rutas
de la demo: nombres accesibles y tarjetas sin interactivos anidados (US1), idioma/título y
semántica de filtros (US2), recuperación ante vacíos/móvil/rutas rotas (US3) y confianza de
copia, movimiento y licencias (US4). Estrategia: primero una Fase 0 que confirme en
runtime lo que la revisión estática no puede probar; después incrementos por historia en
orden de prioridad, reutilizando Material, signals y los datos de Iconify tal cual llegan.
Sin tocar `projects/ngx-icons-extra` (Constitución I).

## Technical Context

**Language/Version**: TypeScript ~6.0.3 sobre Angular ^22.2.5 (standalone components, signals, `OnPush`)

**Primary Dependencies**: `@angular/material`/`@angular/cdk` ^22.2.6, Tailwind CSS ^4.1.18 (vía `@tailwindcss/postcss`), `ngx-icons-extra` 22.0.0 (workspace), RxJS ~7.8

**Storage**: N/A — sin persistencia nueva. El tema claro/oscuro ya persiste en `localStorage` (`theme.service.ts`) y no cambia.

**Testing**: Karma + Jasmine (`@angular/build:karma`, scripts `test` de la demo); verificación manual con la matriz de [quickstart.md](./quickstart.md) como evidencia principal de accesibilidad. Build con `pnpm run build` (demo) — presupuestos de `angular.json`: aviso 500 kB, error 1 MB inicial.

**Target Platform**: Navegadores modernos de escritorio y móvil (web responsive)

**Project Type**: Web application (demo) dentro de un workspace con librería Angular; esta feature solo toca `projects/demo`

**Performance Goals**: Mantener el render diferido `@defer (on viewport)` en home y colección; un único request nuevo a Iconify por carga de la página de icono: la validación contra `GET /collection?prefix=` (research.md D4)

**Constraints**: Sin dependencias nuevas; sin cambios en la API pública de `ngx-icons-extra`; pnpm como único gestor; presupuestos de build intactos; foco nunca oculto tras el FAB fijo de tema (WCAG 2.4.11)

**Scale/Scope**: 3 rutas, ~10 archivos tocados en `projects/demo/src`; colecciones con miles de iconos renderizados por chunks de 80 (comportamiento existente, se conserva)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Estado | Evidencia en este plan |
|---|---|---|
| I. Separación librería/demo | PASS | Alcance limitado a `projects/demo/src/**`; `ngx-icons-extra` no se modifica (D4 lo reutiliza tal cual) |
| II. Accesibilidad verificable (WCAG 2.2 AA) | PASS condicionado a Fase 0 | La Fase 0 ejecuta la matriz en runtime (teclado, lector de pantalla, contraste medido, targets) y clasifica cada hallazgo antes de implementar |
| III. Información honesta sobre licencias | PASS | FR-011: tokens SPDX completos + etiqueta "aproximado" + licencia enlazada (D7) |
| IV. Verificación antes del cierre | PASS | Criterios SC-001…SC-007 medibles y Fase final con `build` + matriz en verde |
| V. Alcance mínimo | PASS | Sin dependencias ni rediseño; Complexity Tracking vacío |

Revisión post-diseño (tras research.md y quickstart.md): sin violaciones nuevas; la única
decisión con coste es D4 (una suscripción de validación en la página de icono), justificada
porque la alternativa —leer el `innerHTML` de `NgxIcon`— es frágil al timing de carga.

## Project Structure

### Documentation (this feature)

```text
specs/001-ux-demo-a11y-fixes/
├── spec.md          # Especificación (historias, FR, SC)
├── plan.md          # Este archivo
├── research.md      # Decisiones D1-D9 (Phase 0)
├── quickstart.md    # Matriz de verificación ejecutable (Phase 1)
└── tasks.md         # Tareas por historia (Phase 2)
```

Sin `data-model.md` ni `contracts/`: no hay entidades ni endpoints nuevos; las entidades
existentes (colección, icono) no cambian y el estado de ruta de icono es interno a la
página (D4). Sin `checklists/`: se genera con `/speckit.checklist` si se quiere auditar la
spec antes de implementar.

### Source Code (repository root)

```text
projects/demo/src/
├── index.html                        # lang="es" (FR-003)
├── styles.css                        # prefers-reduced-motion global (FR-010), clase visually-hidden (FR-012)
├── app/
│   ├── app.html / app.ts / app.css   # Tarjetas-enlace, filas móviles, estados vacíos, filtros de licencia (US1-US4)
│   ├── app.routes.ts                 # (solo si el título por ruta lo requiere; preferido: servicio Title en página)
│   ├── components/theme-toggle.ts    # aria-label con estado destino (FR-001)
│   ├── services/
│   │   ├── theme.service.ts          # Sin cambios previstos
│   │   └── clipboard.service.ts      # NUEVO: copia con promesa y captura (FR-009)
│   └── pages/
│       ├── collection/collection.html|ts|css   # Tarjetas-enlace, chips reales, estado vacío (US1-US3)
│       └── icon/icon.html|ts|css               # Estados loading/not-found/error, jerarquía de acciones, labels (US1, US3, US4)
└── projects/ngx-icons-extra/         # SIN CAMBIOS (Constitución I)
```

**Structure Decision**: Se conserva el layout actual del workspace (app demo + librería en
`projects/`). Todo el trabajo cae en archivos existentes de la demo más un servicio nuevo,
`clipboard.service.ts`, junto al ya existente `theme.service.ts`. `CollectionDialog`
queda fuera de alcance (spec.md, Assumptions).

## Implementation Phases

### Phase 0 — Confirmación en runtime (bloqueante)

Ejecutar la matriz basal de `quickstart.md` sobre el código actual y re-clasificar cada
hallazgo: nombres accesibles reales, comportamiento de teclado de chips, focos ocultos,
contrastes medidos (`text-gray-500` claro/oscuro), scroll a 320 px y animación del icono
del tema con movimiento reducido emulado. Salida: hallazgos confirmados/descartados con
su severidad final; si algo se descarta, se anota en la spec y no se implementa.

### Phase 1 — Quick wins transversales (habilita US2 y US4)

- `index.html`: `lang="es"`. Título por ruta con `Title` (D3).
- `styles.css`: `.visually-hidden` definida y bloque `prefers-reduced-motion` (D6).
- `theme-toggle`: `aria-label` según estado destino ("Cambiar a tema oscuro/claro").

### Phase 2 — US1 (P1, MVP): tarjetas y nombres

- Home y colección: patrón stretched-link con acciones hermanas (D1); botones de muestra y
  de copiar con nombre único por icono (`aria-label` con colección e icono).
- Label del input de color asociado por `for`/`id`; textos ocultos de los toggles con la
  clase ya definida. Icono de tema estático si D6 lo requiere tras la Fase 0.

### Phase 3 — US2 (P1): orientación y chips

- Chips de categoría de selección única real (D2), conteos perceptibles por lector de pantalla.
- Título dinámico verificado en las tres rutas (si Phase 1 lo dejó planteado, aquí se cierra).

### Phase 4 — US3 (P2): recuperación

- Estados vacíos con "Limpiar filtros" en home y colección (reutiliza `clearCategories()`
  existente en `app.ts`).
- Home responsive: grid bajo `md`, carrusel solo en escritorio (D8).
- Página de icono: máquina de estados validando contra `GET /collection?prefix=` (D4); acciones deshabilitadas hasta `ready`.

### Phase 5 — US4 (P2): confianza

- `ClipboardService` y migración de todas las copias de la demo (D5); snackbar de error con
  alternativa cuando la promesa rechaza.
- Jerarquía de acciones en la página de icono: una primaria con texto; resto etiquetadas,
  sin el duplicado ambiguo del preview (FR-007).
- Licencias: clasificación por tokens + aviso "aproximado" junto a los filtros (D7).

### Phase 6 — Verificación y cierre

- `pnpm run build` en verde dentro de presupuestos; `pnpm exec ng test demo --watch=false`
  si el entorno lo permite (Chromium headless); matriz de `quickstart.md` completa con
  SC-001…SC-007 evaluados. Sin cambios en `ngx-icons-extra` no se exige `lib:build`, pero
  se ejecuta como smoke test si el tiempo lo permite.

## Complexity Tracking

> Sin violaciones de la constitución. Tabla vacía a propósito: la única desviación menor
> (validación contra el endpoint de colección en la página de icono, D4) no viola ningún principio y su
> alternativa fue descartada en research.md.
