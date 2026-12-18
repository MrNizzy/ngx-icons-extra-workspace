# ngx-icons-extra-workspace Constitution

## Core Principles

### I. Separación librería/demo y estabilidad de API
La librería `ngx-icons-extra` es el producto publicado; la app `demo` es su escaparate y banco
de pruebas. Ningún cambio de la demo puede alterar la API pública, los peer dependencies ni el
versionado (`MAJOR` = versión de Angular compatible) de la librería. Si una feature necesita
tocar la librería, requiere su propia spec.

### II. Accesibilidad verificable (WCAG 2.2 AA)
Todo elemento interactivo visible debe tener nombre accesible, rol y estado correctos, ser
operable por teclado y tener foco visible. La severidad detectada en revisión estática es
provisional: ningún hallazgo se cierra sin confirmación en runtime (teclado, lector de pantalla,
viewport reducido, movimiento reducido).

### III. Información honesta sobre licencias
Los filtros de uso comercial y atribución derivan de heurísticas sobre el texto de licencia que
devuelve Iconify. Nunca se presentan como garantía legal: se etiquetan como aproximados y la
licencia enlazada es la fuente autoritativa.

### IV. Verificación antes del cierre
Toda feature termina con `pnpm run build` y `pnpm run lib:build` en verde (este último solo si
se toca la librería) y con la matriz manual de `quickstart.md` ejecutada. Sin evidencia, no hay
“hecho”.

### V. Alcance mínimo
Sin dependencias nuevas ni rediseños visuales salvo justificación en la sección Complexity
Tracking del plan. Se reutilizan los patrones existentes: componentes standalone, signals,
`OnPush`, Angular Material y Tailwind CSS 4.

## Stack y restricciones

- Angular 22 (^22.x), TypeScript ~6.0, Angular Material/CDK ^22.2.6, Tailwind CSS ^4.1.18.
- Gestor de paquetes: pnpm (declarado en `package.json`); nunca npm/yarn en scripts del repo.
- Datos en tiempo de ejecución: API pública de Iconify (`api.iconify.design`), sin backend propio.
- Presupuestos de build de la demo: aviso 500 kB / error 1 MB inicial (`angular.json`).

## Flujo de trabajo

Spec (spec.md) → Plan (plan.md) → Tasks (tasks.md) → Issues/implementación por historias
independientes → Verificación con la matriz de quickstart → PR contra `main`.
Los artefactos de spec viven en `specs/<###-feature-name>/` y se versionan con el código.

## Governance

Esta constitución prevalece sobre la spec y el plan: cualquier desviación se justifica en
Complexity Tracking. Las enmiendas se documentan aquí con bump de versión.

**Version**: 1.0.0 | **Ratified**: 2026-12-17 | **Last Amended**: 2026-12-17
