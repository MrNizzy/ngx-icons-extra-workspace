# Feature Specification: Corrección UX y accesibilidad de la demo

**Feature Branch**: `001-ux-demo-a11y-fixes`

**Created**: 2026-12-17

**Status**: Draft

**Input**: User description: "Crea un plan de solución e implementación con spec-kit sobre
este proyecto en una spec", a partir de la auditoría UX de la demo (`@ux-design-review`,
10 hallazgos con severidad provisional).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Operar colecciones e iconos con teclado y lector de pantalla (Priority: P1)

Como visitante que usa solo teclado o lector de pantalla, quiero que las tarjetas de
colección e icono sean enlaces reales y que cada botón solo-icono anuncie qué hace, para
llegar a un icono y copiarlo sin depender de la vista ni del ratón.

**Why this priority**: Es la ruta crítica del producto (descubrir → abrir → copiar). Sin
nombre accesible ni activación con Space, el contenido principal es inoperable para
tecnología de asistencia. Cubre los hallazgos #1, #2 y el etiquetado de controles (#12 del
informe: label de color sin asociar).

**Independent Test**: Con teclado únicamente, recorrer home → colección → icono activando
con Enter y con Space; con un lector de pantalla, comprobar que el toggle de tema y los
botones copiar/descargar anuncian su acción y contexto.

**Acceptance Scenarios**:

1. **Given** el toggle de tema visible en cualquier pantalla, **When** el lector de pantalla pasa el foco, **Then** anuncia un nombre como "Cambiar a tema oscuro", nunca un botón sin nombre.
2. **Given** una tarjeta de colección en home, **When** se activa con Enter (semántica de enlace) o con clic, **Then** navega a la colección, y ningún elemento interactivo está anidado dentro de otro; los botones de acción de la tarjeta se activan con Enter y Space por ser botones nativos.
3. **Given** una tarjeta de icono en la colección, **When** se usa el botón "copiar" de esa tarjeta, **Then** el lector anuncia qué icono se copia (no un "Copiar HTML" genérico repetido) y la acción no navega al detalle.

---

### User Story 2 - Orientación e identidad de filtros (Priority: P1)

Como visitante, quiero que la página se anuncie en español, que el título del documento
refleje dónde estoy y que los chips de categoría se comporten como el filtro que aparentan
ser, para no perderme ni dudar del estado de los filtros.

**Why this priority**: `lang="en"` sobre una UI en español degrada la pronunciación de todo
lector de pantalla, el título estático "Demo" elimina la orientación entre rutas y el
`role="listbox"` con opciones no seleccionables miente sobre el comportamiento (hallazgos
#3 y #4). Son correcciones de esfuerzo S/M con impacto inmediato.

**Independent Test**: Análisis del HTML servido (`lang="es"`), título distinto en las tres
rutas, y recorrido por teclado de los chips de categoría anunciando selección.

**Acceptance Scenarios**:

1. **Given** cualquier ruta de la demo, **When** se inspecciona el documento, **Then** declara español y el título nombra la ruta actual (p. ej. "mdi/home · NGX-ICON").
2. **Given** los chips de categorías de una colección, **When** se cambia de categoría con teclado, **Then** la opción seleccionada se anuncia como seleccionada y la lista refleja solo esa categoría.

---

### User Story 3 - No quedarse atrapado: estados vacíos, móvil y enlaces rotos (Priority: P2)

Como visitante, quiero salir de un callejón sin salida — búsqueda sin resultados, pantalla
de 320 px o un enlace profundo a un icono inexistente — con una sola acción clara.

**Why this priority**: Los estados vacíos actuales no ofrecen recuperación, las filas de
colecciones obligan a scroll horizontal en móvil y la página de icono no tiene estado de
error (hallazgos #5, #6 y #8).

**Independent Test**: Forzar 0 resultados en home y en colección y limpiar con un clic;
revisar home a 320×800 sin scroll horizontal de página; abrir `/collections/mdi/no-existe`
y comprobar el estado de "no encontrado".

**Acceptance Scenarios**:

1. **Given** una búsqueda/filtro sin resultados, **When** aparece el estado vacío, **Then** ofrece "Limpiar filtros" que restablece búsqueda y todos los filtros en un clic.
2. **Given** un viewport de 320 px, **When** se recorre home, **Then** ninguna tarjeta ni filtro exige scroll horizontal para ser alcanzado.
3. **Given** la URL de un icono inexistente, **When** carga la página, **Then** muestra "no encontrado" con vuelta a la colección y ninguna acción de copiar/descargar habilitada.

---

### User Story 4 - Confianza en la copia, el movimiento y las licencias (Priority: P2)

Como desarrollador que reutiliza iconos, quiero que la demo solo diga "copiado" cuando de
verdad copió, que respete mi preferencia de movimiento reducido y que no afirme derechos
de licencia que solo ha deducido de un texto.

**Why this priority**: El snackbar actual anuncia éxito antes de que el portapapeles
responda, no existe `prefers-reduced-motion` en toda la demo y los filtros de licencia son
una heurística de subcadenas presentada como categórica (hallazgos #7, #9, #10 y eje ético).

**Independent Test**: Denegar el permiso de portapapeles y comprobar el mensaje de error;
emular `prefers-reduced-motion: reduce` y verificar que cesan shimmer y transiciones
decorativas; leer los filtros de licencia y su aviso junto al enlace a la licencia.

**Acceptance Scenarios**:

1. **Given** el portapapeles denegado o no disponible, **When** se pulsa copiar, **Then** se muestra un error accionable y nunca un "copiado".
2. **Given** `prefers-reduced-motion: reduce`, **When** carga cualquier pantalla, **Then** no hay animaciones decorativas en curso (shimmer, escalados, icono animado del tema).
3. **Given** el filtro "Uso comercial", **When** se muestra, **Then** se indica que es aproximado y enlaza a la licencia de cada colección como fuente autoritativa.

---

### Edge Cases

- ¿Qué pasa si Iconify devuelve una colección sin categorías o un `samples` vacío? La tarjeta y la página deben seguir siendo operables sin contenido decorativo.
- ¿Qué pasa si el usuario cambia de tema con el FAB fijo ocupando la esquina? El foco nunca debe quedar oculto tras el botón (WCAG 2.4.11).
- ¿Qué pasa con zoom del navegador al 200 %/400 %? El contenido refluye sin scroll en dos dimensiones.
- ¿Qué pasa si `navigator.clipboard` no existe (contexto no seguro)? La acción de copiar muestra la alternativa, no falla en silencio.
- Colecciones con miles de iconos: los nombres accesibles de los botones de copiar deben seguir siendo únicos sin degradar el rendimiento de renderizado ya deferido.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Todo botón solo-icono (toggle de tema, copiar/descargar SVG, copiar en preview y copiar de cada tarjeta) MUST tener un nombre accesible único que describa la acción y su contexto (icono/colección afectados).
- **FR-002**: Las tarjetas navegables de home y colección MUST ser enlaces reales (`<a>` con `routerLink`, activables con Enter por semántica de enlace) y ningún elemento interactivo MUST estar anidado dentro de otro; los botones de acción MUST ser botones nativos (Enter y Space).
- **FR-003**: El documento MUST declarar `lang="es"` y el título MUST actualizarse por ruta (home, colección, icono).
- **FR-004**: El filtro de categorías MUST usar semántica de selección real (sin `role="listbox"` sobre opciones deseleccionables), con el estado seleccionado perceptible por teclado y lector de pantalla.
- **FR-005**: Home MUST ser alcanzable por completo a 320 px de ancho sin scroll horizontal obligatorio para leer tarjetas o filtros.
- **FR-006**: Los estados vacíos de home y colección MUST ofrecer una acción de recuperación que limpie búsqueda y filtros en un solo paso.
- **FR-007**: Cada vista MUST tener una única acción primaria visible y el resto de acciones de copia/descarga MUST presentarse con texto o nombre accesible, sin duplicados ambiguos (eliminar la copia duplicada del preview o convertirla en la única del canvas).
- **FR-008**: La página de icono MUST tener estados de carga, no-encontrado y error con recuperación, y MUST NOT habilitar copiar/descargar hasta que el icono exista.
- **FR-009**: El feedback de copiado MUST emitirse solo tras resolver la escritura al portapapeles; ante fallo MUST mostrarse error y una alternativa usable.
- **FR-010**: La demo MUST respetar `prefers-reduced-motion: reduce` deteniendo animaciones y transiciones decorativas.
- **FR-011**: Los filtros "Uso comercial" y "Atribución" MUST presentarse como aproximados, con la licencia de la colección enlazada como fuente autoritativa; la clasificación MUST basarse en tokens completos del SPDX/título, no en subcadenas parciales.
- **FR-012**: Todo control personalizado (input de color, toggles de personalización) MUST tener etiqueta programática asociada y la clase de texto oculto MUST estar definida.

### Key Entities *(include if feature involves data)*

- **Colección**: conjunto de iconos de Iconify (`id`/prefijo, título, total, licencia, autor, categorías). Se consume de `GET /collections` y `GET /collection?prefix=`. Entidad existente, sin cambios.
- **Icono**: nombre dentro de una colección (`collection:icon`), con opciones de presentación (tamaño, color, flip, rotación) que la demo convierte en snippet copiable. Entidad existente, sin cambios.
- **Estado de ruta de icono**: carga / listo / no-encontrado / error de red para `/collections/:id/:icon`. Nueva entidad derivada de la validación de FR-008.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100 % de los botones solo-icono de las tres rutas expone un nombre accesible único en la pasada con lector de pantalla (matriz de quickstart), sin botones "sin nombre".
- **SC-002**: El 100 % de las tareas de la ruta crítica (home → colección → icono → copiar snippet) se completa solo con teclado (Tab/Enter/Space), sin ratón, en la matriz manual.
- **SC-003**: A 320×800 no existe scroll horizontal de página para alcanzar tarjetas ni filtros en home, colección e icono.
- **SC-004**: Desde cualquier estado vacío generado por filtros, la recuperación a la lista completa se logra en ≤1 acción y ≤5 segundos en la matriz manual.
- **SC-005**: Con el portapapeles forzado a fallar, el 100 % de los intentos muestra error (0 mensajes de éxito falso) en las tres acciones de copia.
- **SC-006**: axe/Lighthouse sin hallazgos críticos ni graves en las tres rutas (entendiendo que la automatización cubre solo una parte de WCAG 2.2 AA).
- **SC-007**: Con `prefers-reduced-motion: reduce` emulado, ninguna animación decorativa permanece en curso en las tres rutas.

## Assumptions

- La severidad de la auditoría es provisional (evaluador único, revisión estática): la Fase 0 del plan confirma en runtime foco, lector de pantalla, contrastes y tamaños táctiles antes de implementar.
- Se mantienen Angular Material y los patrones actuales (standalone, signals, `OnPush`, Tailwind 4); no se añaden dependencias.
- La interfaz permanece en español; los nombres de categoría que devuelve Iconify (en inglés) se aceptan tal cual en esta spec.
- `CollectionDialog` no es alcanzable desde ninguna plantilla actual: queda fuera de alcance; retirarlo o reconectarlo es una decisión separada.
- La API pública de `ngx-icons-extra` no cambia: esta spec toca solo `projects/demo`.
- Iconify sigue siendo la única fuente de datos en runtime; sin auth, sin backend, sin persistencia nueva más allá del tema ya existente.
