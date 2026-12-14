# Diseño: Guía Interactiva de 10 Dedos y Curso Progresivo en Mecanografía

**Fecha:** 2026-12-14  
**Módulo:** `Mecanografía` (`TypingView.ts`, `LifeStore.ts`, `types.ts`, estilos de `atelier-diario`)  
**Teclado objetivo:** Español Latinoamérica (`ESP LAA`)

---

## 1. Intención y por qué

El usuario está haciendo la transición de escribir con los dedos índices (techo actual ~62 PPM) a mecanografía con los 10 dedos, tiene manos grandes y usa distribución **Español Latinoamérica (`ESP LAA`)**.

Hoy el módulo de Mecanografía en `atelier-diario` tiene cuatro problemas que frenan esa transición:
1. El botón **"Modo libre / manos grandes"** apaga por completo la guía de dedos, transmitiendo erróneamente que con manos grandes no se puede usar la técnica de 10 dedos.
2. El diagrama de manos actual son 10 barras sin código de color ni vínculo visual con las teclas de reposo (`A S D F` · `J K L Ñ`), ni explica **de dónde sale el dedo y a dónde regresa**.
3. El teclado visual está incompleto (sin fila numérica, `Shift` izq./der., tecla muerta `´`, `Enter` ni `Borrar`) y no guía combinaciones de mayúsculas ni vocales con tilde (`á`, `É`, `ü`).
4. No existe una progresión paso a paso desde `F` y `J`; entrar directo a textos completos o al modo Adaptativo hace caer la precisión (~67%) y genera frustración. Además, los encabezados superiores empujan el teclado visual debajo del primer pantallazo.

---

## 2. Objetivos, no-objetivos y anti-objetivos

### Objetivos
- **Colocación inicial inequívoca:** mostrar visualmente dónde descansa cada dedo (`A S D F` · `J K L Ñ` + pulgares en `Espacio`) con relieves táctiles en `F` y `J`, y ofrecer un **calentamiento rápido interactivo ("Coloca tus manos")** donde el usuario pulsa las 8 teclas base en orden para ubicarse antes de escribir.
- **Guía viva de ida y regreso:** al teclear en cualquier modo PC, mostrar en tiempo real:
  - Color compartido entre el dedo en la mano y su zona de teclas en el teclado `ESP LAA`.
  - Tecla de reposo del dedo activo (`origen`) + tecla destino (`objetivo`) + instrucción breve de ida y vuelta (ej.: `Índice izq.: sube de F → R y vuelve a F`).
  - Indicadores claros para `Shift` de **mano opuesta** en mayúsculas/símbolos y secuencia de **2 pasos** para tildes (`1. ´ con meñique der.` → `2. vocal`).
  - Feedback instantáneo breve (destello rojo de ~260 ms) sobre la tecla física equivocada cuando se comete un error.
- **Soporte real para manos grandes:** reemplazar "Modo libre / manos grandes" por tres modos claros:
  - `10 dedos`
  - `10 dedos · manos grandes` (mantiene el mapa completo de dedos + agrega consejos ergonómicos concretos de curvatura, muñecas y variantes opcionales en teclas extremas del meñique)
  - `Sin guía de dedos` (práctica libre, marcando solo la tecla objetivo si el teclado visual está activo)
- **Curso progresivo de 10 lecciones (`Curso 10 dedos`):** ruta guiada desde `F`/`J` hasta fila base, `G`/`H`, fila superior, fila inferior, `Shift` alterno y tildes `´`, donde cada lección solo introduce letras ya vistas y mide avance por **precisión (`≥ 92%`)** en lugar de exigir PPM altos.
- **Vista compacta sin scroll (`Modo enfoque`):** botón dentro del panel de mecanografía para ocultar temporalmente el hero, la barra didáctica y el banner de tutorial, logrando que texto, input, guía de movimiento, manos y teclado completo quepan en una sola pantalla de laptop.

### No-objetivos
- Modificar los modos de celular (`Frases ágiles`, `Tildes rápidas`, `Precisión ñ/tildes`, `Frases largas`, `Ráfaga 30s`).
- Soportar distribuciones alternativas no QWERTY (Dvorak, Colemak).
- Añadir librerías externas ni síntesis de audio nueva.

### Anti-objetivos
- Bloquear lecciones por velocidad mínima (PPM) o impedir saltar a una lección específica.
- Apagar la guía de dedos al activar la opción de manos grandes.
- Introducir emojis o textos redundantes fuera del sistema visual de `DESIGN.md`.

---

## 3. Enfoques evaluados

| Enfoque | Descripción | Trade-offs |
|---|---|---|
| **Opción A** | Solo rediseñar la guía visual (teclado `ESP LAA`, manos con colores, ida/vuelta, manos grandes) sobre los modos actuales. | Más rápido de entregar, pero no resuelve el salto brusco para quien empieza desde cero con 10 dedos. |
| **Opción B (Elegida)** | Todo lo de la Opción A **más** un modo `Curso 10 dedos` con 10 lecciones progresivas, calentamiento interactivo de posición base y `Modo enfoque`. | Alcance mediano; ataca de raíz tanto la postura/regreso en vivo como el aprendizaje gradual sin caer en 67% de precisión. |
| **Opción C** | Solo colorear el teclado actual y agregar un bloque desplegable de postura. | Cambio mínimo, pero pasivo; no enseña el regreso a la fila base mientras se teclea. |

El usuario seleccionó la **Opción B**.

---

## 4. Diseño detallado

### 4.1 Módulo de datos y lógica pura: `src/data/TypingGuideData.ts`
Separar toda la lógica de teclado `ESP LAA`, mapeo dedo↔tecla, resolución de movimientos y lecciones del curso en un módulo puro sin DOM (fácilmente testeable con `node:test`):

1. **Zonas de dedos (9 IDs):**
   - `l-pinky` (`A`), `l-ring` (`S`), `l-middle` (`D`), `l-index` (`F`), `thumb` (`Espacio`), `r-index` (`J`), `r-middle` (`K`), `r-ring` (`L`), `r-pinky` (`Ñ`).
   - Cada zona define etiqueta corta, tecla base de reposo y clase CSS de color (variables con contraste validado para modo día y noche de Atelier Diario).

2. **Teclado visual `ESP LAA` (5 filas completas):**
   - Fila 1: `|`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8`, `9`, `0`, `'`, `¿`, `Borrar`
   - Fila 2: `Tab`, `Q`, `W`, `E`, `R`, `T`, `Y`, `U`, `I`, `O`, `P`, `´`, `+`
   - Fila 3 (base): `Bloq`, `A`, `S`, `D`, `F` *(relieve)*, `G`, `H`, `J` *(relieve)*, `K`, `L`, `Ñ`, `{`, `Entrar`
   - Fila 4: `Shift izq.`, `<`, `Z`, `X`, `C`, `V`, `B`, `N`, `M`, `,`, `.`, `-`, `Shift der.`
   - Fila 5: `Espacio`

3. **Resolvedor de guía (`resolveKeystrokeGuide(char, technique)`):**
   - Devuelve: `primaryKeyId`, `fingerId`, `homeKey`, `direction` (`home`, `up`, `down`, `in`, `out`, `up-in`, `down-in`, `space`), `needsShift` (`'left' | 'right' | null`), `deadKey` (`'acute' | 'diaeresis' | null`), `pathLabel` (ej. `F → R ↑ → F`), `instruction` (una línea breve en español) y `largeHandsTip` opcional cuando `technique === 'large-hands'` en teclas de alcance extremo del meñique (`´`, `+`, `{`, `-`, `0`, `'`, `¿`, `q`, `p`, `z`).
   - Regla de `Shift` alterno: si la letra es de mano izquierda, marca `Shift der.` (`r-pinky`); si es de mano derecha, marca `Shift izq.` (`l-pinky`).
   - Regla de vocales acentuadas (`á é í ó ú Á É Í Ó Ú ü Ü`): indica explícitamente los 2 pasos (`1) ´ con meñique der.` y `2) vocal`, añadiendo `Shift` si corresponde) e ilumina la tecla muerta `´` con estilo de modificador/paso previo junto a la vocal destino.

4. **Curso progresivo de 10 lecciones (`TYPING_COURSE_LESSONS`):**
   Cada lección contiene `id`, `order` (1–10), `title`, `newKeys`, `anchorRule` (regla de inicio y regreso), `targetAcc` (`92`), y 3 bloques cortos (`drills`: patrón guiado → combinaciones → palabras/frase corta):
   1. **Anclas `F` y `J`**: ubicar los relieves táctiles + `Espacio` con pulgares.
   2. **Dedos medios `D` y `K`**: activar `D`/`K` manteniendo `F`/`J` quietos.
   3. **Dedos anulares `S` y `L`**: control de anulares sin levantar índices.
   4. **Meñiques `A` y `Ñ`**: completar las 8 teclas base (`A S D F` · `J K L Ñ`).
   5. **Estiramiento central `G` y `H`**: salir con índice a `G`/`H` y regresar inmediato a `F`/`J`.
   6. **Fila superior I (`R`, `U`, `E`, `I`)**: subir una fila con índices y medios y volver a base.
   7. **Fila superior II (`W`, `O`, `Q`, `P`, `T`, `Y`)**: completar toda la fila superior.
   8. **Fila inferior (`V`, `M`, `C`, `,`, `X`, `.`, `Z`, `-`, `B`, `N`)**: bajar sin desplazar toda la palma.
   9. **Mayúsculas con `Shift` alterno**: coordinar meñique de la mano contraria + letra.
   10. **Tildes `´` y ritmo real**: tecla muerta `´` + vocal en frases cotidianas en español.

   *Regla estricta de contenido:* ningún bloque de las lecciones 1–9 usa caracteres que no hayan sido introducidos en esa lección o anteriores (validado por prueba unitaria).

### 4.2 Experiencia visual en `TypingView.ts` y CSS
- **Selector de modo PC:** agrega `Curso 10 dedos` como primera pestaña de PC (conservando todas las pestañas existentes: `Con tildes`, `Velocidad pura`, `Párrafo clásico`, `Filas guía`, `Código`, `Regex`, `Adaptativo`).
- **Cabecera del Curso (solo visible en modo `Curso 10 dedos`):**
  - Barra horizontal compacta con las 10 lecciones (`1`..`10`), estado completado (check cuando se supera un bloque con `≥ 92%` de precisión) y selector de bloque (`Bloque 1/3 · 2/3 · 3/3`).
  - Tarjeta breve de la lección actual: teclas nuevas + `anchorRule` (dónde empezar, qué dedo mover y a dónde volver).
- **Calentamiento interactivo "Coloca tus manos":**
  - Botón/panel desplegable en la barra de guía (abierto al entrar al `Curso 10 dedos` si aún no se completó en la sesión actual, con botón `Omitir` de un clic).
  - Pide pulsar las 8 teclas base (`A`, `S`, `D`, `F`, `J`, `K`, `L`, `Ñ`) en cualquier orden o de izquierda a derecha; cada tecla pulsada se marca en verde en el indicador y en el teclado visual hasta confirmar postura lista y pasar el foco directo al campo de práctica.
- **Tira de movimiento en vivo (`#al-typ-move-strip`):**
  - Muestra con un vistazo el dedo activo (punto de color + nombre), la ruta visual (`F → ↑ R → F`, o `Shift der. + A`, o `1) ´  2) a`) y el consejo breve (más nota opcional de `Manos grandes` cuando aplica).
- **SVG anatómico de ambas manos (`renderHandsSvg`):**
  - Dos manos estilizadas (izquierda y derecha) con silueta de palma y 5 dedos de proporciones reales, coloreados según su zona y etiquetados con su tecla de reposo (`A S D F` · `Espacio` · `J K L Ñ`).
  - Ilumina simultáneamente el dedo principal y, cuando aplica, el meñique del `Shift` opuesto o de la tecla `´`.
- **Teclado visual `ESP LAA` mejorado:**
  - Bordes/tintes suaves por zona de dedo (en `Sin guía de dedos` se muestran neutros).
  - Barras táctiles visibles debajo de `F` y `J`.
  - Estados combinables: `.is-home` (reposo), `.is-origin` (tecla base a la que regresa el dedo activo), `.is-target` (tecla actual a pulsar), `.is-modifier` (`Shift` opuesto o tecla `´`), `.is-wrong` (destello rojo temporal al pulsar una tecla incorrecta) y punto ámbar para teclas débiles históricas.
- **Selector de técnica (`10 dedos` · `10 dedos · manos grandes` · `Sin guía de dedos`):**
  - Cuando se elige `10 dedos · manos grandes`, se muestra una nota compacta (plegable/resumida) con 3 ajustes ergonómicos específicos: curvar ligeramente las yemas, abrir un poco el ángulo de las muñecas en laptops compactas y permitir al anular asistir en teclas extremas (`´`, `-`) manteniendo el regreso a `F`/`J`.
- **Botón `Modo enfoque`:**
  - En la cabecera de la tarjeta de práctica; agrega la clase `.is-typing-focus` al contenedor de la página para ocultar hero, `DidacticBar` y `TutorialBanner` con transición suave respetando `prefers-reduced-motion`.

### 4.3 Persistencia y compatibilidad (`src/types.ts`, `src/state/LifeStore.ts`)
- Extender `LearningProgress['typing']['pcExtraMode']` añadiendo `'curso'`.
- Añadir en `LearningProgress['typing']`:
  - `completedCourseLessons: string[]` (default `[]`).
- Añadir en `ModulePrefs['typing']`:
  - `technique: 'ten' | 'large-hands' | 'free'` (default `'ten'`).
  - `courseLessonIdx: number` (default `0`).
  - `courseDrillIdx: number` (default `0`).
  - `focusMode: boolean` (default `false`).
- Todas las propiedades nuevas tienen normalización defensiva en `LifeStore.ts` para hidratar perfiles antiguos o de nube sin romper nada.

---

## 5. Decisiones tomadas por el asistente (revisables)

- **Distribución por defecto `ESP LAA`:** elegida al ver `ESP LAA` en la barra del sistema del usuario (`´` junto a `P`, `Ñ` junto a `L`, `¿` en fila numérica).
- **Meta de precisión del curso fijada en `92%` sin mínimo de PPM:** evita castigar la transición lenta inicial y refuerza memoria muscular limpia.
- **Conservar el modo `Filas guía` intacto junto al nuevo `Curso 10 dedos`:** mantiene compatibilidad con historiales guardados y textos previos.
- **No bloquear el salto entre lecciones:** puedes empezar en la 1 y saltar libremente a cualquiera si ya dominas las primeras.

---

## 6. Verificación prevista

1. Pruebas unitarias nuevas (`tests/typing-guide.test.ts`):
   - Resolución de teclas base, alcances, `Shift` de mano opuesta, tildes de 2 pasos (`á`, `É`, `ü`) y consejos de `large-hands`.
   - Integridad de las 10 lecciones (sin emojis, caracteres estrictamente progresivos por lección).
   - Persistencia y normalización retrocompatible en `LifeStore`.
2. Suite de pruebas existente del repo + `npm run build` (`tsc && vite build`).
3. Verificación visual en navegador local (modo día y noche, calentamiento de manos, curso, modo manos grandes y modo enfoque).
