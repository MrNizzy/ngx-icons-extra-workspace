# Quickstart: verificación de la corrección UX/a11y de la demo

Guía ejecutable para validar la spec [001-ux-demo-a11y-fixes](./spec.md). Sirve dos veces:
en Fase 0 (estado basal, confirma la severidad provisional) y al cierre (todo en verde).

## Prerrequisitos

```powershell
pnpm install
pnpm start            # demo en http://localhost:4200 (o el puerto que indique ng serve)
```

Rutas a recorrer: `/` (home), `/collections/{prefix}` (colección),
`/collections/{prefix}/{icon}` (icono). Ejemplo estable: `/collections/mdi/home`.

## Comandos automáticos

```powershell
pnpm run build        # build de producción de la demo; presupuestos: aviso 500 kB / error 1 MB
pnpm exec ng test demo --watch=false   # Karma/Jasmine; requiere Chromium navegable en el entorno
```

Complemento manual con herramientas del navegador: Lighthouse (categoría Accesibilidad)
y axe DevTools en las tres rutas. Nota: la automatización cubre solo una parte de
WCAG 2.2 AA — la matriz manual manda.

## Matriz manual

| # | Comprobación | Cómo | Esperado (cierre) | Criterio |
|---|---|---|---|---|
| V1 | Nombre del toggle de tema | Lector de pantalla (NVDA/VoiceOver) con foco en el FAB | Anuncia "Cambiar a tema oscuro/claro" según estado; nunca "botón" a secas | SC-001 |
| V2 | Botones solo-icono de la página de icono | Lector de pantalla sobre copiar SVG, descargar SVG y copiar del preview | Cada uno anuncia acción + icono (p. ej. "Descargar SVG de mdi/home") | SC-001 |
| V3 | Ruta crítica solo teclado | Desconectar el ratón: Tab hasta una tarjeta → Enter (enlace); en colección, abrir un icono con Enter y copiar el snippet con Space o Enter (botón) | Se completa home → colección → icono → copiar sin ratón, con la tecla propia de cada control | SC-002 |
| V4 | Sin interactivos anidados | Tab por home y colección | Una sola parada por tarjeta para navegar; los botones de copiar son paradas separadas y hermanas | SC-002 |
| V5 | Chips de categoría | Teclado + lector de pantalla sobre el filtro de categorías | La categoría activa se anuncia como seleccionada y el grid se filtra | SC-002 |
| V6 | Idioma y título | Inspeccionar `<html>` y la pestaña del navegador en las 3 rutas | `lang="es"`; título con nombre de colección/icono, distinto por ruta | FR-003 |
| V7 | Reflow a 320 px | DevTools a 320×800 (y zoom 200 % a 1280 px) | Sin scroll horizontal de página para alcanzar tarjetas ni filtros | SC-003 |
| V8 | Estado vacío recuperable | Buscar texto inexistente en home y en una colección | Estado vacío con botón "Limpiar filtros" que restaura la lista en un clic | SC-004 |
| V9 | Icono inexistente | Abrir `/collections/mdi/no-existe-xyz` | Estado "no encontrado" con vuelta a la colección; copiar/descargar deshabilitados | FR-008 |
| V10 | Portapapeles denegado | Bloquear clipboard en DevTools (o contexto sin permisos) y pulsar cada "copiar" | Mensaje de error accionable; ningún "copiado" falso | SC-005 |
| V11 | Movimiento reducido | Emular `prefers-reduced-motion: reduce` en DevTools y recargar | Sin shimmer ni escalados en curso; el icono del tema no se anima en bucle | SC-007 |
| V12 | Foco visible y no oculto | Tab completo en las tres rutas, con el FAB de tema presente | Siempre se ve el anillo de foco; nunca queda tapado por el FAB (2.4.11) | SC-002 |
| V13 | Contrastes medidos | Muestra de `text-gray-500`, metadatos y superficies deshabilitadas (55 % opacity) en claro y oscuro | Texto ≥4.5:1, UI ≥3:1 (los controles deshabilitados se eximen, pero se registra el dato) | Fase 0 |
| V14 | Licencias honestas | Mirar los filtros "Uso comercial"/"Atribución" en home | Etiqueta de aproximación visible; licencia y autor enlazados en cada tarjeta | FR-011 |

## Registro de resultados

Rellena una fila por ejecución (fecha, navegador, lector de pantalla) en la PR o el issue:
`V#` → ✓/✗ + nota breve. En Fase 0 se marca el estado basal; los hallazgos que no se
reproduzcan (✗ en basal) se retiran de la spec antes de implementar.
