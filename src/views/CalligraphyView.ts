import { Icons } from '../icons';
import { computeLivePrecisionPct, computeVelocityWidth, pauteBand } from '../services/StrokeDynamics';
import { lifeStore } from '../state/LifeStore';
import { DifficultyLevel, SavedCalligraphyStroke } from '../types';
import { showToast } from '../ui/CustomControls';
import { bindDidacticBar, renderDidacticBar } from '../ui/DidacticBar';
import { bindTutorialBanners, renderTutorialBanner, SectionTutorialSpec } from '../ui/TutorialBanner';
import { renderYoutubeJumpCard } from '../ui/YoutubeJumpCard';

type DrillMode = 'trazos' | 'imprenta' | 'cursiva' | 'frase' | 'numeros' | 'ritmo';

const MODE_TUTORIALS: Record<DrillMode, Omit<SectionTutorialSpec, 'id' | 'moduleName'>> = {
  trazos: {
    sectionName: 'Trazos base',
    summary: 'Calienta la mano y estabiliza ritmo, altura e inclinación antes de escribir letras.',
    steps: [
      'Activa Renglones e Inclinación 55° para ver la altura de cuerpo, ascendentes y descendentes.',
      'Traza despacio de arriba hacia abajo siguiendo el modelo fantasma en el lienzo.',
      'Mantén presión y velocidad parejas; el plumín dinámico engrosa si bajas con calma.',
      'Pulsa Evaluar y guardar hoja cuando termines para medir y guardar tu dominio.',
    ],
    tip: 'Dibuja desde la muñeca y el antebrazo, no apretando los dedos contra el ratón o lápiz.',
  },
  imprenta: {
    sectionName: 'Imprenta clara',
    summary: 'Uniforma proporciones de mayúsculas, minúsculas, números y signos en español.',
    steps: [
      'Alinea las mayúsculas hasta la línea superior y las minúsculas en la zona media.',
      'Observa el espacio uniforme entre cada letra del modelo.',
      'Recorre las 24 láminas del bloque; tus trazos y puntaje se guardan por muestra.',
      'Evalúa la hoja para subir tu porcentaje de dominio.',
    ],
    tip: 'Una letra imprenta limpia depende más de mantener la línea base pareja que de escribir rápido.',
  },
  cursiva: {
    sectionName: 'Cursiva fluida',
    summary: 'Enlaza letras con inclinación constante y ritmo continuo sin cortes bruscos.',
    steps: [
      'Activa Inclinación 55° para que todos los ejes verticales compartan el mismo ángulo.',
      'Intenta unir sílabas completas en un solo movimiento suave antes de levantar el trazo.',
      'Ajusta el grosor del plumín entre 3 y 6 para resaltar el contraste fino-grueso.',
      'Evalúa la hoja al completar la palabra o frase guía.',
    ],
    tip: 'Respira al soltar el trazo: si contienes el aire, las curvas salen tensas.',
  },
  frase: {
    sectionName: 'Frases completas',
    summary: 'Aplica legibilidad, espaciado entre palabras y ritmo sostenido en oraciones reales.',
    steps: [
      'Lee la frase completa antes de empezar para calcular el ancho del renglón.',
      'Deja un espacio constante (equivalente a una «o») entre palabra y palabra.',
      'Usa Deshacer si un trazo se desvía sin borrar toda la lámina.',
      'Guarda tu hoja para sumar progreso en tu estadística semanal.',
    ],
    tip: 'Prioriza terminar la frase con la misma calma y altura con la que empezaste.',
  },
  numeros: {
    sectionName: 'Números y símbolos',
    summary: 'Logra cifras, fracciones, fechas y símbolos técnicos completamente legibles en apuntes.',
    steps: [
      'Distingue claramente el 1 del 7, el 0 de la O y el 5 de la S.',
      'Mantén todos los dígitos con la misma altura desde la línea base hasta la ascendente.',
      'Practica símbolos de ingeniería, fechas y monedas con trazos firmes.',
    ],
    tip: 'Los números nítidos reducen errores de lectura en exámenes, tablas y fórmulas.',
  },
  ritmo: {
    sectionName: 'Ritmo y ligaduras',
    summary: 'Entrena continuidad sin despegar el lápiz en bucles, arcos y combinaciones frecuentes.',
    steps: [
      'Mantén una velocidad estable sin acelerar al final del renglón.',
      'Respeta el mismo ancho en cada arco o bucle consecutivo.',
      'Sube a dificultad Avanzado cuando superes 80% con guía suave.',
    ],
    tip: 'La elegancia caligráfica nace del ritmo regular entre blancos y trazos.',
  },
};

const CAL_DIFF_HINTS: Record<DifficultyLevel, string> = {
  basico: 'Modelo fantasma bien visible (20%) y banda de evaluación cómoda.',
  intermedio: 'Modelo suave (11%) y evaluación de pauta + cobertura horizontal.',
  avanzado: 'Modelo tenue (4%) y evaluación exigente de altura y pulso parejo.',
};

interface StrokePt {
  x: number;
  y: number;
  t: number;
}

function esc(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const INK_SWATCHES = [
  { name: 'Verde Atelier', hex: '#147D58' },
  { name: 'Azul Tinta', hex: '#1D4ED8' },
  { name: 'Carbón', hex: '#10211B' },
  { name: 'Terracota', hex: '#B45309' },
  { name: 'Ciruela', hex: '#6D28D9' },
];

const TEMPLATES: Record<DrillMode, string[]> = {
  trazos: [
    '|  |  |  |  |', 'O  O  O  O', '/ / / / / /', 'uuu   nnn   mmm',
    '\\ \\ \\ \\ \\ \\', 'o o o o o o', 'c c c c c c', 'l l l l l l',
    'iii   uuu   www', 'eee   lll   eee', 'vvv   www   vvv', 'mmm   nnn   uuu',
    '(((   )))   (((', 'sss   sss   sss', 'rrr   nnn   rrr', 'hhh   kkk   bbb',
    'ggg   jjj   yyy', 'ppp   qqq   ddd', 'aaa   ooo   ccc', 'zzz   xxx   zzz',
    'ooo   eee   ooo', 'lll   ttt   fff', 'nnn   hhh   mmm', '8 8 8 8 8 8',
  ],
  imprenta: [
    'A a  B b  C c', 'E e  G g  R r', 'M m  S s  Z z', 'La letra clara ordena la mente.',
    'D d  F f  H h', 'I i  J j  K k', 'L l  N n  Ñ ñ', 'O o  P p  Q q',
    'T t  U u  V v', 'W w  X x  Y y', 'á é í ó ú ü', '¿Qué? ¡Sí! «Ya»',
    '0 1 2 3 4 5', '6 7 8 9  # @', 'Ch ch  Ll ll  Rr', 'Á É Í Ó Ú  Ñ',
    'ba be bi bo bu', 'ca ce ci co cu', 'ga ge gi go gu', 'que qui gue gui',
    'pra pre pri pro', 'tra tre tri tro', 'claro · orden · paz', 'El lápiz dibuja ideas.',
  ],
  cursiva: [
    'ele  ala  olo', 'fluidez y ritmo', 'serenidad', 'Paso firme cada día',
    'mar  mano  menta', 'bello  llama  lluvia', 'ñandú  niño  año', 'gracia  guiño',
    'armonía', 'constancia', 'quietud y luz', 'Querida libreta',
    'sol  sombra  silencio', 'brisa  bosque  brote', 'pulso  pluma  pausa', 'claridad mental',
    'tinta verde', 'horizonte sereno', 'palabra precisa', 'lectura nocturna',
    'canto y melodía', 'paso a paso', 'estudio profundo', 'atelier diario',
  ],
  frase: [
    'Respira hondo.', 'Un paso hoy.', 'Mente serena.', 'Todo mejora paso a paso.',
    'Hoy elijo la calma.', 'Poco a poco se llega.', 'Hecho es mejor que perfecto.',
    'La calma también es fuerza.', 'Lento, pero sin pausa.', 'Aprendo de cada error.',
    'Sé amable contigo.', 'El jamón y el kiwi añejo.',
    'La claridad supera a la prisa.', 'Escribir despacio ordena el día.',
    'Cada línea entrena tu pulso.', 'Sin prisa, pero sin rendirse.',
    'La práctica diaria construye oficio.', 'Escucha antes de responder.',
    'Menos ruido, más presencia.', 'Un trazo firme vale por diez.',
    'El orden exterior trae sosiego.', 'Cuida el detalle en lo pequeño.',
    'Tu atención es tu mejor recurso.', 'Hoy sumo una hoja limpia más.',
  ],
  numeros: [
    '0 1 2 3 4 5 6 7 8 9', '10  25  48  79  90', '2026 / 11 / 24', 'S/ 125.50  ·  100%',
    'x + y = z  (a - b)', 'f(n) = O(n log n)', '1/2  3/4  5/8  7/10', '§  #  @  &  *  +',
    '<=  >=  !=  =>  ->', '08:30 - 10:15 AM', 'N° 01  N° 02  N° 03', 'A1  B2  C3  D4  E5',
    '3.1416  ·  2.7182', '98% precisión real', 'I  II  III  IV  V  X', '¿Cuánto? ¡Exacto!',
  ],
  ritmo: [
    'mmmmmmmm  nnnnnnnn', 'uuuuuuuu  wwwwwwww', 'lelelele  lalalala', 'oooo  cccc  oooo',
    'espiral suave continua', 'minimo  aluminio', 'miel  nube  luna', 'ritmo firme y parejo',
    'sube fino, baja firme', 'fluir sin apuro', 'trazo largo y sereno', 'armonía en cada curva',
    'pausa, respira, sigue', 'pulso ligero y estable', 'enlace continuo limpio', 'precisión en movimiento',
  ],
};

export class CalligraphyView {
  private strokes: StrokePt[][] = [];
  private activeStroke: StrokePt[] | null = null;
  private loadedKey = '';
  private savedKey = '';
  private feedbackMsg = 'Dibuja despacio siguiendo la pauta guía. Tus trazos y progreso se guardan automáticamente.';

  private canvas!: HTMLCanvasElement;
  private g!: CanvasRenderingContext2D;
  private width = 720;
  private height = 340;
  private dpr = 1;
  private showStarts = true;
  private sheetMode = false;
  private sheetKeyHandler: ((e: KeyboardEvent) => void) | null = null;
  private precisionRaf = 0;

  public unmount(): void {
    cancelAnimationFrame(this.precisionRaf);
    this.precisionRaf = 0;
    if (this.sheetKeyHandler) document.removeEventListener('keydown', this.sheetKeyHandler);
    this.sheetKeyHandler = null;
    this.sheetMode = false;
  }

  private activeMode(): DrillMode {
    return lifeStore.get().progress.calligraphy.modeExtra ?? lifeStore.get().modulePrefs.calligraphy.mode;
  }

  private templateKey(mode: DrillMode, idx: number): string {
    const list = TEMPLATES[mode];
    return `${mode}:${idx % list.length}`;
  }

  private hydrateStrokes(key: string): void {
    if (this.loadedKey === key) return;
    this.loadedKey = key;
    this.savedKey = '';
    const saved = lifeStore.get().progress.calligraphy.savedStrokes[key];
    if (saved && saved.length > 0) {
      this.strokes = saved.map((s) => s.points.map(([x, y, t]) => ({ x, y, t })));
    } else {
      this.strokes = [];
    }
  }

  private persistCurrentStrokes(key: string): void {
    const compact: SavedCalligraphyStroke[] = this.strokes.map((s) => ({
      points: s.filter((_, idx) => idx % 2 === 0 || idx === s.length - 1).map((p) => [
        Math.round(p.x * 10) / 10,
        Math.round(p.y * 10) / 10,
        Math.round(p.t),
      ]),
    }));
    lifeStore.saveCalligraphyStrokes(key, compact);
  }

  public render(container: HTMLElement): void {
    const profile = lifeStore.get();
    const prefs = profile.modulePrefs.calligraphy;
    const prog = profile.progress.calligraphy;
    const mode = this.activeMode();
    const list = TEMPLATES[mode];
    const sampleIdx = prefs.sampleIdx % list.length;
    const key = this.templateKey(mode, sampleIdx);
    this.hydrateStrokes(key);

    const totalTemplates = Object.values(TEMPLATES).reduce((acc, arr) => acc + arr.length, 0);
    const completedCount = prog.completedTemplates.length;
    const masteryPct = Math.round((completedCount / totalTemplates) * 100);
    const currentText = list[sampleIdx];
    const currentBest = prog.mastery[key] ?? 0;
    const modeTut = MODE_TUTORIALS[mode];
    const justSaved = this.savedKey === key;

    container.innerHTML = `
      <div class="al-page al-calligraphy-page">
        <div class="al-module-hero" style="--mod-c1: #0D7A72; --mod-c2: #4FD1C5;">
          <div class="al-module-hero-id">
            <div class="al-diamond-emblem is-sm" style="--em-c1: #0D7A72; --em-c2: #4FD1C5;">
              <span class="al-diamond-ring"></span>
              <span class="al-diamond-core">${Icons.pen(20)}</span>
            </div>
            <div>
              <h1>Taller de Caligrafía</h1>
              <p>Entrena pulso, altura uniforme, números y ritmo en ${totalTemplates} plantillas con borrador y puntaje guardados.</p>
            </div>
          </div>
          <div class="al-mono-pill">Hojas completadas: ${profile.stats.calligraphySheets}</div>
        </div>

        ${renderDidacticBar({
          moduleId: 'calligraphy',
          progressLabel: `Dominio caligráfico (${completedCount}/${totalTemplates} muestras ≥ 70%)`,
          progressPct: masteryPct,
          progressDetail: currentBest > 0 ? `Mejor nota en esta muestra: ${currentBest}%` : 'Traza y pulsa Evaluar para guardar tu nota en esta lámina.',
          difficultyHints: CAL_DIFF_HINTS,
          extraMetric: `${this.strokes.length} trazos en lienzo`,
        })}

        <div class="al-toolbar">
          <div class="al-seg-tabs">
            <button type="button" class="al-seg-btn ${mode === 'trazos' ? 'is-active' : ''}" data-cmode="trazos">Trazos (${TEMPLATES.trazos.length})</button>
            <button type="button" class="al-seg-btn ${mode === 'imprenta' ? 'is-active' : ''}" data-cmode="imprenta">Imprenta (${TEMPLATES.imprenta.length})</button>
            <button type="button" class="al-seg-btn ${mode === 'cursiva' ? 'is-active' : ''}" data-cmode="cursiva">Cursiva (${TEMPLATES.cursiva.length})</button>
            <button type="button" class="al-seg-btn ${mode === 'frase' ? 'is-active' : ''}" data-cmode="frase">Frases (${TEMPLATES.frase.length})</button>
            <button type="button" class="al-seg-btn ${mode === 'numeros' ? 'is-active' : ''}" data-cmode="numeros">Números (${TEMPLATES.numeros.length})</button>
            <button type="button" class="al-seg-btn ${mode === 'ritmo' ? 'is-active' : ''}" data-cmode="ritmo">Ritmo (${TEMPLATES.ritmo.length})</button>
          </div>

          <div class="al-tool-group">
            <button type="button" class="al-btn" id="al-cal-prev">Anterior</button>
            <button type="button" class="al-btn" id="al-cal-next" data-cal-next>Siguiente muestra</button>
            <button type="button" class="al-btn ${prefs.showGuidelines ? 'is-toggled' : ''}" id="al-cal-guides">Renglones</button>
            <button type="button" class="al-btn ${prefs.showSlant ? 'is-toggled' : ''}" id="al-cal-slant" title="Dibuja diagonales a 55° respecto al renglón: es la inclinación clásica de la cursiva. Sirven de guía visual para inclinar tus letras.">Inclinación 55°</button>
            <button type="button" class="al-btn ${this.showStarts ? 'is-toggled' : ''}" id="al-cal-starts" title="Círculos numerados donde empieza cada palabra, con la dirección del primer trazo.">Puntos de inicio</button>
            <div class="al-tool-group" aria-label="Color de tinta">
              ${INK_SWATCHES.map(
                (s) =>
                  `<button type="button" class="al-swatch ${prefs.inkColor === s.hex ? 'is-active' : ''}" data-ink="${s.hex}" title="${s.name}" style="background:${s.hex}"></button>`
              ).join('')}
            </div>
            <label class="al-inline-range">Plumín <input type="range" id="al-cal-nib" min="2" max="9" value="${prefs.nibSize}" /></label>
          </div>
        </div>

        ${renderTutorialBanner({
          id: `calligraphy:${mode}`,
          moduleName: 'Taller de Caligrafía',
          ...modeTut,
        })}

        <div class="al-panel al-canvas-panel ${this.sheetMode ? 'is-sheet' : ''}">
          <div class="al-cal-sample-label">
            <span>Modelo ${sampleIdx + 1}/${list.length}:</span>
            <strong>${esc(currentText)}</strong>
            ${currentBest > 0 ? `<span class="al-mastery-badge">Mejor: ${currentBest}%</span>` : ''}
            <span class="al-mono-pill" id="al-cal-precision" title="Porcentaje de tu trazo que cae entre las líneas de la pauta (de la línea alta a la baja)."></span>
            <div class="al-tool-group al-cal-sheet-actions">
              <button type="button" class="al-btn al-btn-sm" id="al-cal-sheet" aria-pressed="${this.sheetMode}" title="Agranda el lienzo a pantalla completa, como una hoja de papel. Esc para salir.">${Icons.monitor(14)}<span>${this.sheetMode ? 'Salir de hoja' : 'Modo hoja / Pantalla completa'}</span></button>
              <button type="button" class="al-btn al-btn-sm" id="al-cal-pdf" title="Descarga una hoja A4 con pauta y este modelo que se desvanece renglón a renglón.">${Icons.download(14)}<span>Descargar PDF para imprimir</span></button>
            </div>
          </div>
          ${prefs.showSlant ? `<p class="al-cal-help">Inclinación 55°: las diagonales marcan el ángulo, medido desde el renglón, al que inclinas cada letra en cursiva. Úsalas de referencia; no hace falta trazar sobre ellas.</p>` : ''}
          <canvas id="al-cal-canvas" class="al-cal-canvas"></canvas>
          <div class="al-cal-foot">
            <span id="al-cal-feedback" class="al-muted">${this.feedbackMsg}</span>
            <div class="al-tool-group">
              <button type="button" class="al-btn" id="al-cal-undo">${Icons.undo(15)}<span>Deshacer</span></button>
              <button type="button" class="al-btn" id="al-cal-clear">${Icons.trash(15)}<span>Limpiar</span></button>
              <button type="button" class="al-btn ${justSaved ? '' : 'al-btn-primary'}" id="al-cal-save">${Icons.check(15)}<span>Evaluar y guardar hoja</span></button>
              ${
                justSaved
                  ? `<span class="al-muted">Muestra ${sampleIdx + 1}/${list.length}</span>
              <button type="button" class="al-btn al-btn-primary" data-cal-next>${Icons.skip(15)}<span>Siguiente muestra →</span></button>`
                  : ''
              }
            </div>
          </div>

          <div class="al-step-bar" aria-label="Selector rápido de muestras">
            ${list
              .map((_, i) => {
                const k = `${mode}:${i}`;
                const score = prog.mastery[k] ?? 0;
                const cls = i === sampleIdx ? 'is-active' : score >= 70 ? 'is-done' : '';
                return `<button type="button" class="al-step-pill ${cls}" data-cal-jump="${i}">${i + 1}${score >= 70 ? ` · ${score}%` : ''}</button>`;
              })
              .join('')}
          </div>
        </div>

        ${renderYoutubeJumpCard('calligraphy')}
      </div>
    `;

    this.canvas = container.querySelector<HTMLCanvasElement>('#al-cal-canvas')!;
    this.g = this.canvas.getContext('2d')!;
    this.resizeCanvas();
    this.canvas.style.setProperty('--cal-w', String(this.width));
    this.redraw();
    this.updatePrecision();
    this.bindEvents(container, key, list.length);
    bindDidacticBar(container, 'calligraphy', () => this.render(container));
    bindTutorialBanners(container);
  }

  private resizeCanvas(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(300, Math.floor(rect.width || 720));
    this.height = 320;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private redraw(): void {
    const g = this.g;
    const prof = lifeStore.get();
    const prefs = prof.modulePrefs.calligraphy;
    const diff = lifeStore.getDifficulty('calligraphy');
    const mode = this.activeMode();
    const isNight = prof.theme === 'night';
    const bg = isNight ? '#111A17' : '#FFFFFF';
    const ink = isNight && prefs.inkColor === '#10211B' ? '#34D399' : prefs.inkColor;
    const guideMain = isNight ? 'rgba(130, 175, 160, 0.25)' : 'rgba(20, 125, 88, 0.24)';
    const guideSub = isNight ? 'rgba(130, 175, 160, 0.14)' : 'rgba(20, 125, 88, 0.12)';
    const ghostAlpha = diff === 'basico' ? 0.2 : diff === 'intermedio' ? 0.11 : 0.045;
    const ghostColor = isNight
      ? `rgba(230, 239, 234, ${ghostAlpha})`
      : `rgba(16, 33, 27, ${ghostAlpha})`;

    g.fillStyle = bg;
    g.fillRect(0, 0, this.width, this.height);

    const ascY = 75;
    const xTopY = 135;
    const baseY = 205;
    const descY = 265;

    if (prefs.showGuidelines) {
      g.lineWidth = 1;
      for (const [y, dashed, col] of [
        [ascY, true, guideSub],
        [xTopY, true, guideMain],
        [baseY, false, guideMain],
        [descY, true, guideSub],
      ] as [number, boolean, string][]) {
        g.strokeStyle = col;
        g.setLineDash(dashed ? [6, 6] : []);
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(this.width, y);
        g.stroke();
      }
      g.setLineDash([]);
    }

    if (prefs.showSlant) {
      g.strokeStyle = guideSub;
      g.lineWidth = 1;
      // 55° medidos desde el renglón: avance horizontal = alto / tan(55°).
      const run = this.height / Math.tan((55 * Math.PI) / 180);
      for (let x = -120; x < this.width + 120; x += 48) {
        g.beginPath();
        g.moveTo(x, this.height);
        g.lineTo(x + run, 0);
        g.stroke();
      }
    }

    const list = TEMPLATES[mode];
    const sample = list[prefs.sampleIdx % list.length];
    g.fillStyle = ghostColor;
    const fontStyle = mode === 'cursiva' || mode === 'ritmo' ? 'italic ' : '';
    const fontSize = sample.length > 20 ? 44 : 58;
    g.font = `${fontStyle}600 ${fontSize}px "Literata", Georgia, serif`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillText(sample, this.width / 2, baseY - 2);

    if (this.showStarts && diff !== 'avanzado') this.drawStartMarkers(sample, fontSize, baseY - 2, isNight);

    const allStrokes = this.activeStroke ? [...this.strokes, this.activeStroke] : this.strokes;
    g.strokeStyle = ink;
    g.lineCap = 'round';
    g.lineJoin = 'round';

    for (const stroke of allStrokes) {
      if (stroke.length < 2) {
        if (stroke.length === 1) {
          g.fillStyle = ink;
          g.beginPath();
          g.arc(stroke[0].x, stroke[0].y, prefs.nibSize / 2, 0, Math.PI * 2);
          g.fill();
        }
        continue;
      }

      for (let i = 1; i < stroke.length; i++) {
        const prev = stroke[i - 1];
        const curr = stroke[i];
        const dist = Math.hypot(curr.x - prev.x, curr.y - prev.y);
        const dt = Math.max(1, curr.t - prev.t);
        g.lineWidth = computeVelocityWidth(prefs.nibSize, dist / dt);
        g.beginPath();
        g.moveTo(prev.x, prev.y);
        g.lineTo(curr.x, curr.y);
        g.stroke();
      }
    }
  }

  /** Un círculo numerado al inicio de cada palabra del modelo, con flecha hacia donde sale el primer trazo. */
  private drawStartMarkers(sample: string, fontSize: number, baseline: number, isNight: boolean): void {
    const g = this.g;
    const total = g.measureText(sample).width;
    const left = this.width / 2 - total / 2;
    const y = baseline - fontSize * 0.62;
    const fill = isNight ? '#F59E0B' : '#B45309';
    let n = 0;
    for (const m of sample.matchAll(/\S+/g)) {
      if (n >= 12) break;
      n += 1;
      const x = left + g.measureText(sample.slice(0, m.index)).width;
      const down = /^[|/\\Il1]/.test(m[0]);
      g.save();
      g.fillStyle = fill;
      g.strokeStyle = fill;
      g.lineWidth = 2;
      g.lineCap = 'round';
      g.beginPath();
      g.arc(x, y, 9, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = isNight ? '#111A17' : '#FFFFFF';
      g.font = '700 11px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(n), x, y + 0.5);
      g.strokeStyle = fill;
      g.beginPath();
      if (down) {
        g.moveTo(x, y + 12);
        g.lineTo(x, y + 26);
        g.lineTo(x - 4, y + 21);
        g.moveTo(x, y + 26);
        g.lineTo(x + 4, y + 21);
      } else {
        g.moveTo(x + 12, y);
        g.lineTo(x + 26, y);
        g.lineTo(x + 21, y - 4);
        g.moveTo(x + 26, y);
        g.lineTo(x + 21, y + 4);
      }
      g.stroke();
      g.restore();
    }
  }

  private pointFromEvent(e: PointerEvent): StrokePt {
    const rect = this.canvas.getBoundingClientRect();
    // El lienzo puede mostrarse más grande (modo hoja): se convierte a coordenadas lógicas.
    return {
      x: (e.clientX - rect.left) * (this.width / (rect.width || this.width)),
      y: (e.clientY - rect.top) * (this.height / (rect.height || this.height)),
      t: performance.now(),
    };
  }

  private updatePrecision(): void {
    const el = document.getElementById('al-cal-precision');
    if (!el) return;
    const all = this.activeStroke ? [...this.strokes, this.activeStroke] : this.strokes;
    const pct = computeLivePrecisionPct(all, pauteBand(lifeStore.getDifficulty('calligraphy')));
    el.textContent = pct === null ? 'Precisión: --' : `Precisión: ${pct}%`;
    el.classList.toggle('is-warn', pct !== null && pct < 70);
  }

  private queuePrecision(): void {
    if (this.precisionRaf) return;
    this.precisionRaf = requestAnimationFrame(() => {
      this.precisionRaf = 0;
      this.updatePrecision();
    });
  }

  private async downloadPracticePdf(mode: DrillMode, sample: string, idx: number): Promise<void> {
    const prefs = lifeStore.get().modulePrefs.calligraphy;
    try {
      const { buildCalligraphyPracticePdf } = await import('../services/CalligraphyPdf');
      const bytes = await buildCalligraphyPracticePdf({
        title: `Caligrafía · ${mode} ${idx + 1}`,
        sample,
        italic: mode === 'cursiva' || mode === 'ritmo',
        showSlant: prefs.showSlant,
      });
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `caligrafia-${mode}-${idx + 1}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Hoja de práctica descargada');
    } catch {
      showToast('No se pudo generar el PDF. Inténtalo de nuevo.');
    }
  }

  private setSheetMode(container: HTMLElement, on: boolean): void {
    this.sheetMode = on;
    const panel = container.querySelector<HTMLElement>('.al-canvas-panel');
    panel?.classList.toggle('is-sheet', on);
    const btn = container.querySelector<HTMLElement>('#al-cal-sheet');
    btn?.setAttribute('aria-pressed', String(on));
    const label = btn?.querySelector('span');
    if (label) label.textContent = on ? 'Salir de hoja' : 'Modo hoja / Pantalla completa';
    if (this.sheetKeyHandler) document.removeEventListener('keydown', this.sheetKeyHandler);
    this.sheetKeyHandler = null;
    if (on) {
      this.sheetKeyHandler = (e: KeyboardEvent) => {
        if (e.key === 'Escape') this.setSheetMode(container, false);
      };
      document.addEventListener('keydown', this.sheetKeyHandler);
    }
  }

  private evaluatePractice(key: string): string {
    if (this.strokes.length === 0) {
      return 'Haz al menos un par de trazos sobre el lienzo antes de guardar.';
    }
    const zonePct = computeLivePrecisionPct(this.strokes, pauteBand(lifeStore.getDifficulty('calligraphy'))) ?? 0;

    let minX = Infinity;
    let maxX = -Infinity;
    for (const s of this.strokes) {
      for (const p of s) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
      }
    }
    const spanRatio = Math.min(1, Math.max(0, (maxX - minX) / Math.max(180, this.width * 0.55)));
    const spanPct = Math.round(spanRatio * 100);
    const finalScore = Math.round(zonePct * 0.65 + spanPct * 0.35);

    const compact: SavedCalligraphyStroke[] = this.strokes.map((s) => ({
      points: s.filter((_, idx) => idx % 2 === 0 || idx === s.length - 1).map((p) => [
        Math.round(p.x * 10) / 10,
        Math.round(p.y * 10) / 10,
        Math.round(p.t),
      ]),
    }));
    lifeStore.recordCalligraphyMastery(key, finalScore, compact);
    lifeStore.recordCalligraphySheet();

    const tip =
      finalScore >= 85
        ? 'Excelente control de pauta y amplitud.'
        : finalScore >= 70
          ? 'Muestra dominada. Prueba subir dificultad para exigir más pulso.'
          : 'Sigue el ancho completo del modelo manteniéndote entre la línea media y la base.';
    return `Puntaje ${finalScore}% (pauta ${zonePct}% · amplitud ${spanPct}%). ${tip}`;
  }

  private bindEvents(container: HTMLElement, key: string, listLen: number): void {
    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.canvas.setPointerCapture(e.pointerId);
      this.activeStroke = [this.pointFromEvent(e)];
      this.redraw();
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.activeStroke) return;
      this.activeStroke.push(this.pointFromEvent(e));
      this.redraw();
      this.queuePrecision();
    });

    const finishStroke = () => {
      if (this.activeStroke) {
        this.strokes.push(this.activeStroke);
        this.activeStroke = null;
        this.persistCurrentStrokes(key);
        this.redraw();
        this.updatePrecision();
      }
    };
    this.canvas.addEventListener('pointerup', finishStroke);
    this.canvas.addEventListener('pointercancel', finishStroke);

    container.querySelectorAll<HTMLButtonElement>('[data-cmode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.cmode as DrillMode;
        lifeStore.updateProgress('calligraphy', { modeExtra: next });
        const coreMode =
          next === 'trazos' || next === 'imprenta' || next === 'cursiva' || next === 'frase'
            ? next
            : 'trazos';
        lifeStore.updateModulePrefs('calligraphy', { mode: coreMode, sampleIdx: 0 });
        this.loadedKey = '';
        this.render(container);
      });
    });

    container.querySelector('#al-cal-prev')?.addEventListener('click', () => {
      const prefs = lifeStore.get().modulePrefs.calligraphy;
      const nextIdx = (prefs.sampleIdx - 1 + listLen) % listLen;
      lifeStore.updateModulePrefs('calligraphy', { sampleIdx: nextIdx });
      this.loadedKey = '';
      this.render(container);
    });

    container.querySelectorAll('[data-cal-next]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const prefs = lifeStore.get().modulePrefs.calligraphy;
        lifeStore.updateModulePrefs('calligraphy', { sampleIdx: (prefs.sampleIdx + 1) % listLen });
        this.loadedKey = '';
        this.render(container);
      });
    });

    container.querySelectorAll<HTMLButtonElement>('[data-cal-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.calJump!, 10) || 0;
        lifeStore.updateModulePrefs('calligraphy', { sampleIdx: idx });
        this.loadedKey = '';
        this.render(container);
      });
    });

    container.querySelector('#al-cal-guides')?.addEventListener('click', () => {
      const prefs = lifeStore.get().modulePrefs.calligraphy;
      lifeStore.updateModulePrefs('calligraphy', { showGuidelines: !prefs.showGuidelines });
      this.render(container);
    });

    container.querySelector('#al-cal-slant')?.addEventListener('click', () => {
      const prefs = lifeStore.get().modulePrefs.calligraphy;
      lifeStore.updateModulePrefs('calligraphy', { showSlant: !prefs.showSlant });
      this.render(container);
    });

    container.querySelectorAll<HTMLButtonElement>('[data-ink]').forEach((btn) => {
      btn.addEventListener('click', () => {
        lifeStore.updateModulePrefs('calligraphy', { inkColor: btn.dataset.ink! });
        this.render(container);
      });
    });

    container.querySelector<HTMLInputElement>('#al-cal-nib')?.addEventListener('input', (e) => {
      const val = parseInt((e.target as HTMLInputElement).value, 10) || 4;
      lifeStore.updateModulePrefs('calligraphy', { nibSize: val });
      this.redraw();
    });

    container.querySelector('#al-cal-undo')?.addEventListener('click', () => {
      this.strokes.pop();
      this.persistCurrentStrokes(key);
      this.redraw();
      this.updatePrecision();
    });

    container.querySelector('#al-cal-clear')?.addEventListener('click', () => {
      this.strokes = [];
      this.persistCurrentStrokes(key);
      this.redraw();
      this.updatePrecision();
    });

    container.querySelector('#al-cal-starts')?.addEventListener('click', () => {
      this.showStarts = !this.showStarts;
      container.querySelector('#al-cal-starts')?.classList.toggle('is-toggled', this.showStarts);
      this.redraw();
    });

    container.querySelector('#al-cal-sheet')?.addEventListener('click', () => {
      this.setSheetMode(container, !this.sheetMode);
    });

    container.querySelector('#al-cal-pdf')?.addEventListener('click', () => {
      const prefs = lifeStore.get().modulePrefs.calligraphy;
      const sample = TEMPLATES[this.activeMode()];
      void this.downloadPracticePdf(this.activeMode(), sample[prefs.sampleIdx % sample.length], prefs.sampleIdx % sample.length);
    });

    container.querySelector('#al-cal-save')?.addEventListener('click', () => {
      this.feedbackMsg = this.evaluatePractice(key);
      if (this.strokes.length > 0) this.savedKey = key;
      this.render(container);
    });
  }
}
