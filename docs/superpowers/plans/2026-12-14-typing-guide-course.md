# Guía Interactiva de 10 Dedos y Curso Progresivo — Plan de Implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reemplazar la guía básica de Mecanografía en `atelier-diario` por un teclado `ESP LAA` completo con zonas de color por dedo, manos anatómicas SVG, indicador de ida y regreso a fila base, soporte real para manos grandes, calentamiento interactivo de colocación inicial, modo enfoque y un curso progresivo de 10 lecciones.

**Architecture:** Toda la lógica pura del teclado `ESP LAA`, resolución de movimientos/modificadores (`Shift` alterno, tecla muerta `´`, tips de manos grandes) y banco de 10 lecciones vive en un nuevo módulo sin DOM (`src/data/TypingGuideData.ts`) validado con `node:test`. `LifeStore.ts` y `types.ts` extienden el estado de `typing` de forma retrocompatible, y `TypingView.ts` + `src/styles/upgrades-modules.css` / `src/style.css` renderizan la guía interactiva respetando `DESIGN.md` (día/noche, sin emojis, `prefers-reduced-motion`).

**Tech Stack:** TypeScript, Vite, CSS con variables de tema día/noche (`DESIGN.md`), `node:test` + `node:assert/strict` (Node 24 con TypeScript nativo).

**Spec:** [2026-12-14-typing-guide-course-design.md](file:///C:/Users/Joseph/Documents/GitHub/atelier-diario/docs/superpowers/specs/2026-12-14-typing-guide-course-design.md)

## Global Constraints
- Sin librerías externas nuevas ni emojis (`\p{Extended_Pictographic}`) en textos, botones ni bancos de datos.
- Identidad Git obligatoria en este repositorio personal: `TpdeaX <personaljosephunu@gmail.com>`.
- Distribución por defecto Español Latinoamérica (`ESP LAA`): `´` junto a `P`, `Ñ` junto a `L`, `¿` en fila numérica.
- Todos los modos existentes (`Con tildes`, `Velocidad pura`, `Párrafo clásico`, `Filas guía`, `Código`, `Regex`, `Adaptativo` y los 5 modos de celular) deben seguir funcionando y conservando historiales previos.
- `prefers-reduced-motion`: eliminar desplazamientos (`translate`/`scale`), mantener transiciones de opacidad y color (180–250 ms).
- Sin fugas de memoria: todo listener global (`document`/`window`) y `setTimeout` añadido en `TypingView` debe limpiarse en re-render y en `unmount()`.

## Review Focus
- **Caracteres fuera de `ESP LAA` o símbolos de código/regex (`\`, `^`, `$`, `@`, `|`, `~`, `ü`, `É`, `¡`):** `resolveKeystrokeGuide` nunca debe devolver `undefined` ni romper el render; debe resolver tecla/modificador cuando existe o devolver un respaldo claro sin lanzar excepción.
- **Composición con tecla muerta (`´` → `a` = `á`) en navegadores Windows `ESP LAA`:** al pulsar `´`, `KeyboardEvent.key` llega como `'Dead'` antes de producir `'á'`; el detector de error (`.is-wrong`) debe ignorar `'Dead'` y modificadores (`Shift`, `AltGraph`, `Control`, `CapsLock`, `Backspace`) para no flashear rojo al escribir tildes correctamente.
- **Calentamiento "Coloca tus manos" vs. escritura directa:** si el calentamiento está abierto y el usuario hace clic directamente en `#al-typ-input` o empieza a teclear ahí, el calentamiento debe cerrarse suavemente sin secuestrar ni duplicar teclas; y al navegar fuera de Mecanografía (`unmount()`), el listener debe removerse.
- **Perfiles antiguos o corruptos en `localStorage` / Supabase:** perfiles previos sin `completedCourseLessons`, `technique`, `courseLessonIdx`, `courseDrillIdx` o `focusMode` (o con valores fuera de rango) deben hidratar valores por defecto válidos sin romper el resto del perfil.
- **Progresión estricta en el curso de 10 lecciones:** las lecciones 1–9 no deben contener letras aún no presentadas (evitando sorpresas para quien está aprendiendo desde `F`/`J`), y completar un bloque del curso con `≥ 92%` de precisión debe aprobar la lección aunque la velocidad sea baja (p. ej. 12 PPM).

---

### Task 1: Módulo puro de guía `ESP LAA` y curso de 10 lecciones

**Files:**
- Create: `src/data/TypingGuideData.ts`
- Test: `tests/typing-guide.test.ts`

**Interfaces:**
- Produces in `src/data/TypingGuideData.ts`:
  - `export type FingerZoneId = 'l-pinky' | 'l-ring' | 'l-middle' | 'l-index' | 'thumb' | 'r-index' | 'r-middle' | 'r-ring' | 'r-pinky';`
  - `export type TypingTechnique = 'ten' | 'large-hands' | 'free';`
  - `export type KeyDirection = 'home' | 'up' | 'down' | 'in' | 'out' | 'up-in' | 'down-in' | 'space';`
  - `export interface FingerZoneMeta { id: FingerZoneId; hand: 'left' | 'right' | 'both'; shortLabel: string; label: string; homeKey: string; homeLabel: string; }`
  - `export interface VkbdKeySpec { id: string; label: string; subLabel?: string; finger: FingerZoneId; width?: 'std' | 'md' | 'lg' | 'xl' | 'space'; isHome?: boolean; hasBump?: boolean; }`
  - `export interface KeystrokeGuide { char: string; primaryKeyId: string | null; fingerId: FingerZoneId | null; homeKey: string | null; direction: KeyDirection; needsShift: 'left' | 'right' | null; deadKey: 'acute' | 'diaeresis' | null; pathLabel: string; instruction: string; largeHandsTip: string | null; }`
  - `export interface TypingCourseLesson { id: string; order: number; title: string; subtitle: string; newKeys: string[]; allowedChars: string; anchorRule: string; targetAcc: number; drills: string[]; }`
  - `export const HOME_ROW_KEYS: readonly string[];` (`['a','s','d','f','j','k','l','ñ']`)
  - `export const FINGER_ZONES: Record<FingerZoneId, FingerZoneMeta>;`
  - `export const ESP_LAA_ROWS: readonly (readonly VkbdKeySpec[])[];`
  - `export const LARGE_HANDS_TIPS: readonly { title: string; detail: string }[];`
  - `export const TYPING_COURSE_LESSONS: readonly TypingCourseLesson[];`
  - `export function resolveKeystrokeGuide(char: string, technique: TypingTechnique): KeystrokeGuide;`
  - `export function normalizePhysicalKey(key: string): string | null;`

- [ ] **Step 1: Escribir pruebas unitarias fallando en `tests/typing-guide.test.ts`**

Crear `tests/typing-guide.test.ts` usando `node:test` y `node:assert/strict` verificando:
1. `resolveKeystrokeGuide('f', 'ten')`: `primaryKeyId === 'f'`, `fingerId === 'l-index'`, `direction === 'home'`, `needsShift === null`, `deadKey === null`.
2. `resolveKeystrokeGuide('r', 'ten')`: `primaryKeyId === 'r'`, `fingerId === 'l-index'`, `homeKey === 'f'`, `direction === 'up'`, `pathLabel` contiene `F` y `R`.
3. `resolveKeystrokeGuide('A', 'ten')`: `primaryKeyId === 'a'`, `fingerId === 'l-pinky'`, `needsShift === 'right'` (mano opuesta); y `resolveKeystrokeGuide('J', 'ten')`: `needsShift === 'left'`.
4. Tildes de 2 pasos: `resolveKeystrokeGuide('á', 'ten')` → `primaryKeyId === 'a'`, `deadKey === 'acute'`, `needsShift === null`; `resolveKeystrokeGuide('É', 'ten')` → `primaryKeyId === 'e'`, `deadKey === 'acute'`, `needsShift === 'right'`; `resolveKeystrokeGuide('ü', 'ten')` → `primaryKeyId === 'u'`, `deadKey === 'diaeresis'`.
5. Símbolos y caracteres fuera de mapa (`'?'`, `'¿'`, `'('`, `';'`, `'~'`, `''`): nunca lanzan excepción y devuelven `instruction` no vacía.
6. `technique === 'large-hands'` en tecla extrema (`'´'`, `'-'`, `'p'`, `'á'`): devuelve `largeHandsTip` no nulo, y mantiene `fingerId` activo (no lo borra). En `'free'`: `fingerId === null` pero conserva `primaryKeyId`.
7. `normalizePhysicalKey`: mapea `'A'`→`'a'`, `'Ñ'`→`'ñ'`, `' '`→`' '`, `'Backspace'`→`'backspace'`, `'Enter'`→`'enter'`; devuelve `null` para `'Dead'`, `'Shift'`, `'Control'`, `'AltGraph'`, `'CapsLock'`.
8. Integridad de `TYPING_COURSE_LESSONS`: exactamente 10 lecciones ordenadas 1..10, 3 bloques (`drills`) no vacíos por lección, `targetAcc === 92`, 0 emojis (`/\p{Extended_Pictographic}/u`) en todos los textos y tips, y en lecciones 1–9 cada carácter de cada `drill` pertenece a `lesson.allowedChars` (progresión estricta).

- [ ] **Step 2: Ejecutar prueba y verificar que falla**

Run: `node --test "C:\Users\Joseph\Documents\GitHub\atelier-diario\tests\typing-guide.test.ts"`
Expected: FAIL (`Cannot find module '../src/data/TypingGuideData.ts'`)

- [ ] **Step 3: Implementar `src/data/TypingGuideData.ts`**

Implementar todas las constantes y funciones definidas en `Interfaces`:
- `ESP_LAA_ROWS` con las 5 filas del spec (`| 1..0 ' ¿ Borrar`, `Tab Q..P ´ +`, `Bloq A..Ñ { Entrar`, `Shift izq. < Z..- Shift der.`, `Espacio`), marcando `isHome: true` en `a,s,d,f,j,k,l,ñ` y `hasBump: true` en `f,j`.
- Mapa de caracteres `ESP LAA` cubriendo minúsculas, mayúsculas, números, tildes/diéresis (`á é í ó ú Á É Í Ó Ú ü Ü`), puntuación española (`¿ ? ¡ ! , . ; : - _ ( ) " '`) y símbolos de código/regex (`+ * { } [ ] < > = / \ @ # $ % & ^ |`).
- `resolveKeystrokeGuide(char, technique)` construyendo `pathLabel` (ej. `F → ↑ R → F`, `Shift der. + A`, `1) ´  2) a`) e `instruction` en español claro sin relleno, más `largeHandsTip` en teclas de alcance extremo del meñique cuando `technique === 'large-hands'`.
- `TYPING_COURSE_LESSONS`: las 10 lecciones del spec, cada una con `allowedChars` acumulativo y 3 bloques cortos (`drills`) que respetan estrictamente `allowedChars`.
- `LARGE_HANDS_TIPS`: 3 consejos concretos de ergonomía para manos grandes (curvar yemas, ángulo abierto en laptops compactas, variante opcional de anular en teclas extremas manteniendo regreso a `F`/`J`).

- [ ] **Step 4: Ejecutar pruebas y verificar que pasan**

Run: `node --test "C:\Users\Joseph\Documents\GitHub\atelier-diario\tests\typing-guide.test.ts"`
Expected: PASS (todas las pruebas verdes, 0 fallos)

- [ ] **Step 5: Commit de Task 1**

```bash
git add docs/superpowers/specs/2026-12-14-typing-guide-course-design.md docs/superpowers/plans/2026-12-14-typing-guide-course.md src/data/TypingGuideData.ts tests/typing-guide.test.ts
git commit -m "feat(typing): agregar datos de teclado ESP LAA, guia de dedos y curso de 10 lecciones"
```

---

### Task 2: Persistencia retrocompatible en `types.ts` y `LifeStore.ts`

**Files:**
- Modify: `src/types.ts:279-285` y `src/types.ts:574-579`
- Modify: `src/state/LifeStore.ts:163-169`, `278-285`, `652-666`, `1039`, `1597-1603`, `1825-1830`
- Test: `tests/typing-guide.test.ts`

**Interfaces:**
- Consumes: `TypingTechnique` y `TYPING_COURSE_LESSONS` de `src/data/TypingGuideData.ts`.
- Produces:
  - `LearningProgress['typing'].pcExtraMode`: añade `'curso'`.
  - `LearningProgress['typing'].completedCourseLessons: string[]`.
  - `ModulePrefs['typing']`: añade `technique: TypingTechnique`, `courseLessonIdx: number`, `courseDrillIdx: number`, `focusMode: boolean`.
  - `LifeStore.recordCourseLessonPass(lessonId: string, acc: number): boolean` (guarda `lessonId` en `completedCourseLessons` solo si `acc >= 92` y el ID existe en `TYPING_COURSE_LESSONS`, devuelve `true` si lo registró como nuevo o ya aprobado).

- [ ] **Step 1: Agregar pruebas de persistencia y normalización en `tests/typing-guide.test.ts`**

Añadir suite `LifeStore: persistencia de curso y guia de mecanografia` que pruebe:
1. `normalizeLearningProgress(null)` inicializa `typing.completedCourseLessons` como `[]`.
2. `normalizeLearningProgress({ typing: { pcExtraMode: 'curso', completedCourseLessons: ['L1', 'L2'] } })` preserva `'curso'` y `['L1', 'L2']`; con `pcExtraMode: 'invalido'` vuelve al default `'accents'`.
3. `lifeStore.updateModulePrefs('typing', { technique: 'large-hands', courseLessonIdx: 3, courseDrillIdx: 1, focusMode: true })` persiste y se rehidrata correctamente; índices fuera de rango (`-2`, `99`) o técnica inválida se normalizan al cargar un perfil legacy/corrupto.
4. `lifeStore.recordCourseLessonPass('L1', 90)` NO marca `'L1'` como completada (requiere `≥ 92%`); `lifeStore.recordCourseLessonPass('L1', 95)` SÍ agrega `'L1'` sin duplicarla si se repite, independientemente de la velocidad (PPM).

- [ ] **Step 2: Ejecutar pruebas y verificar que fallan**

Run: `node --test "C:\Users\Joseph\Documents\GitHub\atelier-diario\tests\typing-guide.test.ts"`
Expected: FAIL (`recordCourseLessonPass is not a function` / propiedades faltantes)

- [ ] **Step 3: Actualizar `src/types.ts` y `src/state/LifeStore.ts`**

- En `src/types.ts`: añadir `'curso'` a `pcExtraMode`, `completedCourseLessons: string[]` a `LearningProgress['typing']`, y `technique`, `courseLessonIdx`, `courseDrillIdx`, `focusMode` a `ModulePrefs['typing']`.
- En `src/state/LifeStore.ts`:
  - Valores por defecto en `defaultProfile` y `defaultLearningProgress` (`technique: 'ten'`, `courseLessonIdx: 0`, `courseDrillIdx: 0`, `focusMode: false`, `completedCourseLessons: []`).
  - Normalización defensiva en `normalizeLearningProgress` (`pcExtraMode` incluye `'curso'`, `completedCourseLessons: normStrArr(rTyp.completedCourseLessons, 20)`) y al hidratar `modulePrefs.typing` (validar `technique` en `['ten', 'large-hands', 'free']`, clamp `courseLessonIdx` en `0..9`, `courseDrillIdx` en `0..2`, `Boolean(focusMode)`).
  - Etiqueta amigable en `getModuleResumeSummary` cuando `mode === 'curso'` (`Curso 10 dedos`).
  - Método `recordCourseLessonPass(lessonId: string, acc: number): boolean` que valida `acc >= 92` y agrega `lessonId` a `completedCourseLessons` + `this.save()`.

- [ ] **Step 4: Ejecutar pruebas del módulo y pruebas de progreso existentes**

Run: `node --test "C:\Users\Joseph\Documents\GitHub\atelier-diario\tests\typing-guide.test.ts" "C:\Users\Joseph\Documents\GitHub\atelier-diario\tests\didactic-progress.test.ts"`
Expected: PASS (0 fallos)

- [ ] **Step 5: Commit de Task 2**

```bash
git add src/types.ts src/state/LifeStore.ts tests/typing-guide.test.ts
git commit -m "feat(typing): persistir avance del curso de 10 dedos, tecnica y modo enfoque"
```

---

### Task 3: UI interactiva de guía, calentamiento, curso y estilos en `TypingView.ts` y CSS

**Files:**
- Modify: `src/views/TypingView.ts`
- Modify: `src/styles/upgrades-modules.css`
- Modify: `src/style.css`

**Interfaces:**
- Consumes: todo lo exportado por `src/data/TypingGuideData.ts` y las nuevas propiedades/métodos de `LifeStore` (Task 1 y Task 2).
- Produces: Vista completa de `TypingView` en modo PC con:
  - Pestaña `Curso 10 dedos` (primera en PC) con barra de 10 lecciones, 3 bloques por lección, regla de ancla y avance por precisión (`≥ 92%`).
  - Calentamiento interactivo `Coloca tus manos` (`A S D F` · `J K L Ñ`) con captura de teclado limpia, botón `Omitir` y auto-cierre al escribir directo en `#al-typ-input`.
  - Tira de movimiento en vivo (`#al-typ-move-strip`) mostrando dedo, ruta (`F → ↑ R → F`), `Shift` alterno, 2 pasos para tildes y nota de `Manos grandes`.
  - SVG anatómico de 2 manos coloreado por zona de dedo, con letras base en las yemas y resaltado simultáneo de dedo principal + modificador.
  - Teclado `ESP LAA` de 5 filas con colores por dedo, relieves táctiles en `F` y `J`, estados `.is-home`, `.is-origin`, `.is-target`, `.is-modifier`, `.is-wrong` (260 ms ignorando `Dead`/modificadores) y punto ámbar en teclas débiles.
  - Selector de técnica persistido (`10 dedos`, `10 dedos · manos grandes`, `Sin guía de dedos`) + tarjeta compacta de 3 consejos ergonómicos para manos grandes.
  - Botón `Modo enfoque` persistido que oculta hero, `DidacticBar` y `TutorialBanner` para ver texto + manos + teclado sin scroll.

- [ ] **Step 1: Actualizar `src/views/TypingView.ts`**

Implementar todos los elementos anteriores sobre `TypingView`:
- Eliminar los mapas locales duplicados (`FINGER_HINTS`, `HAND_FINGERS`, `VKBD_ROWS`, `normalizeKey`) reemplazándolos por `TypingGuideData.ts`.
- Añadir tutorial `'pc:curso'` en `TYPING_TUTORIALS` y etiqueta `curso: 'Curso 10 dedos'` en `PC_MODE_LABELS`.
- Guardar en estado de sesión de `TypingView`: `warmupOpen: boolean`, `warmupDoneSession: boolean`, `warmupPressed: Set<string>`, `wrongKeyTimer: number`, `warmupKeyHandler: ((e: KeyboardEvent) => void) | null`.
- Limpiar `warmupKeyHandler` y `wrongKeyTimer` en `detachTransientListeners()` (llamado al re-renderizar y en `unmount()`).
- En `paintSummary`: cuando el modo activo es `'curso'`, evaluar meta por precisión (`≥ 92%` sin exigir PPM), llamar `lifeStore.recordCourseLessonPass(lesson.id, acc)` y mostrar botón directo **`Siguiente bloque`** o **`Siguiente lección`**.
- Conservar intactos todos los modos de celular y los demás modos de PC.

- [ ] **Step 2: Actualizar estilos en `src/styles/upgrades-modules.css` y `src/style.css`**

- Definir variables de color para las 9 zonas de dedo (`--fz-l-pinky`, `--fz-l-ring`, `--fz-l-middle`, `--fz-l-index`, `--fz-thumb`, `--fz-r-index`, `--fz-r-middle`, `--fz-r-ring`, `--fz-r-pinky`) calibradas tanto para modo día como para modo noche (`[data-theme="night"]` / `.theme-night` — revisar cómo el repo declara el tema noche en `src/style.css` antes de escribir las reglas!).
- Estilizar:
  - Barra del curso (`.al-typ-course-bar`, `.al-typ-lesson-pill`, `.al-typ-course-brief`).
  - Calentamiento de manos (`.al-typ-warmup`, chips de las 8 teclas base con estado `.is-placed`).
  - Tira de movimiento (`.al-typ-move-strip`, pill de ruta y nota de manos grandes).
  - SVG anatómico de manos (`.al-hands-svg`, `.al-hand-finger[data-zone]`, estados `.is-lit` e `.is-mod-lit`).
  - Teclado `ESP LAA` de 5 filas (`.al-vkbd`, `.al-vkbd-key` con tintes por dedo, barra táctil `.has-bump::after` en `F`/`J`, `.is-origin`, `.is-target`, `.is-modifier`, `.is-wrong`, punto `.is-weak::before`, y estilo neutro `.is-free-guide` cuando el usuario elige `Sin guía de dedos`).
  - Modo enfoque (`.al-typing-page.is-typing-focus` ocultando hero, `DidacticBar` y `TutorialBanner` limpiamente).
  - Reglas `@media (prefers-reduced-motion: reduce)` quitando `transform` y conservando transiciones de opacidad y color.

- [ ] **Step 3: Compilar TypeScript + Vite y ejecutar toda la suite de pruebas**

Run:
- `npm --prefix "C:\Users\Joseph\Documents\GitHub\atelier-diario" run build`
- `node --test "C:\Users\Joseph\Documents\GitHub\atelier-diario\tests\typing-guide.test.ts" "C:\Users\Joseph\Documents\GitHub\atelier-diario\tests\didactic-progress.test.ts" "C:\Users\Joseph\Documents\GitHub\atelier-diario\tests\usability-controls.test.ts"`
Expected: `tsc && vite build` sin errores y todas las pruebas en PASS.

- [ ] **Step 4: Commit de Task 3**

```bash
git add src/views/TypingView.ts src/styles/upgrades-modules.css src/style.css
git commit -m "feat(typing): integrar guia visual ESP LAA, calentamiento de manos, curso y modo enfoque"
```

---

### Task 4: Verificación visual en navegador y cierre

**Files:**
- Verify live app at `http://localhost:5173/#typing` (sin modificar código salvo correcciones visuales detectadas).

- [ ] **Step 1: Iniciar servidor local `vite` y verificar en navegador**

Comprobar visualmente y sin errores de consola:
1. Modo **`Curso 10 dedos`** (Lección 1 `F`/`J`, cambio a Lección 6 `R`/`U`/`E`/`I` y Lección 10 `Tildes`).
2. Calentamiento **`Coloca tus manos`** y transición fluida al escribir.
3. Modo **`10 dedos · manos grandes`** (guía activa + consejos visibles) y **`Sin guía de dedos`**.
4. **`Modo enfoque`** en viewport de laptop (texto + tira de movimiento + manos + teclado de 5 filas caben cómodamente sin scroll excesivo).
5. Contraste y legibilidad tanto en **tema día** como en **tema noche**.

- [ ] **Step 2: Si hubo ajustes visuales, re-ejecutar build + tests y hacer commit**

Run: `npm --prefix "C:\Users\Joseph\Documents\GitHub\atelier-diario" run build` y suite de pruebas `node --test`.
Expected: Build verde y todas las pruebas PASS.
