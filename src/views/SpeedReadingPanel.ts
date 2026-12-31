import {
  buildPointerChunks,
  computeSpeedMetrics,
  FLASH_PHRASES,
  LOCI_STATIONS,
  MEMORY_DECKS,
  PERIPHERAL_ROUNDS,
  SPEED_PASSAGES,
} from '../data/SpeedReadingBank';
import { Icons } from '../icons';
import { generateComprehensionPack } from '../services/ComprehensionGenerator';
import { lifeStore } from '../state/LifeStore';
import { shuffleBySeed } from '../ui/shuffle';
import { WikisourceArticle } from '../services/OnlineApi';

export type SpeedSubTab = 'puntero' | 'ocular' | 'respiracion' | 'memoria';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export class SpeedReadingPanel {
  private subTab: SpeedSubTab = 'puntero';

  // Tab 1: Pointer pacer + comprehension test
  private passageIdx = 0;
  private useActiveArticle = false;
  private wordsPerFixation = 3;
  private pacerWpm = 320;
  private pacerPlaying = false;
  private pacerChunkIdx = 0;
  private pacerStartMs = 0;
  private pacerElapsedSec = 0;
  private pacerTimerId = 0;
  private showQuiz = false;
  private selectedAnswers: Record<number, number> = {};
  private quizSubmitted = false;

  // Tab 2: Ocular exercises (saccades + peripheral + tachistoscope)
  private saccadePlaying = false;
  private saccadePos = 0; // 0..2
  private saccadeBpm = 180;
  private saccadeTimerId = 0;

  private periphIdx = 0;
  private periphFlashing = false;
  private periphResult = '';
  private periphTimerId = 0;
  private periphRound = 0;
  private quizTitle = '';

  private flashIdx = 0;
  private flashVisible = false;
  private flashRevealed = false;
  private flashMs = 240;
  private flashTimerId = 0;

  // Tab 3: Breathing 4-2-6
  private breathRunning = false;
  private breathPhase: 'inhala' | 'sosten' | 'exhala' = 'inhala';
  private breathSecLeft = 4;
  private breathCycles = 0;
  private breathTimerId = 0;

  // Tab 4: Memory Palace (Loci)
  private memoryDeckIdx = 0;
  private memoryQuizMode = false;
  private memoryGuesses: (string | null)[] = Array(6).fill(null);
  private memoryChecked = false;
  /** Una sola anotación por intento: corregir tras ver la respuesta no vuelve a contar (LIF-53). */
  private memoryRecorded = false;

  public isRunning(): boolean {
    return this.pacerPlaying || this.saccadePlaying || this.breathRunning;
  }

  /** Texto y preguntas en juego: pasaje del banco o el libro abierto (preguntas generadas, LIF-23). */
  private currentReading(activeArticle: WikisourceArticle | null) {
    const passage = SPEED_PASSAGES[this.passageIdx % SPEED_PASSAGES.length];
    const book = this.useActiveArticle && activeArticle && activeArticle.paragraphs.length > 0 ? activeArticle : null;
    const paragraphs = book ? book.paragraphs.slice(0, 5) : passage.paragraphs;
    const questions = book
      ? generateComprehensionPack(paragraphs.join('\n\n'), 1, 12)
          .filter((q) => q.kind === 'cloze' || q.kind === 'tf')
          .slice(0, 4)
          .map((q) => ({ prompt: q.prompt, options: q.options, correctIdx: q.answer[0], explanation: q.explanation }))
      : passage.questions;
    return {
      usingBook: Boolean(book),
      title: book ? book.title : passage.title,
      text: paragraphs.join(' '),
      questions,
    };
  }

  public stopAllTimers(): void {
    if (this.pacerTimerId) window.clearInterval(this.pacerTimerId);
    if (this.saccadeTimerId) window.clearInterval(this.saccadeTimerId);
    if (this.periphTimerId) window.clearTimeout(this.periphTimerId);
    if (this.flashTimerId) window.clearTimeout(this.flashTimerId);
    if (this.breathTimerId) window.clearInterval(this.breathTimerId);
    this.pacerTimerId = 0;
    this.saccadeTimerId = 0;
    this.periphTimerId = 0;
    this.flashTimerId = 0;
    this.breathTimerId = 0;
    this.pacerPlaying = false;
    this.saccadePlaying = false;
    this.breathRunning = false;
  }

  public renderHtml(activeArticle: WikisourceArticle | null): string {
    const subTabsHtml = `
      <div class="al-seg-tabs" role="tablist" aria-label="Pilares de lectura rápida y memorización">
        <button type="button" class="al-seg-btn ${this.subTab === 'puntero' ? 'is-active' : ''}" data-speed-tab="puntero">
          <span class="al-inline-ico">${Icons.highlighter(14)}<span>Puntero guía + Test</span></span>
        </button>
        <button type="button" class="al-seg-btn ${this.subTab === 'ocular' ? 'is-active' : ''}" data-speed-tab="ocular">
          <span class="al-inline-ico">${Icons.eye(14)}<span>Ejercicios oculares</span></span>
        </button>
        <button type="button" class="al-seg-btn ${this.subTab === 'respiracion' ? 'is-active' : ''}" data-speed-tab="respiracion">
          <span class="al-inline-ico">${Icons.wind(14)}<span>Respiración y enfoque</span></span>
        </button>
        <button type="button" class="al-seg-btn ${this.subTab === 'memoria' ? 'is-active' : ''}" data-speed-tab="memoria">
          <span class="al-inline-ico">${Icons.bulb(14)}<span>Palacio de la memoria</span></span>
        </button>
      </div>
    `;

    let body = '';
    if (this.subTab === 'puntero') body = this.renderPointerTab(activeArticle);
    else if (this.subTab === 'ocular') body = this.renderOcularTab();
    else if (this.subTab === 'respiracion') body = this.renderBreathingTab();
    else body = this.renderMemoryTab();

    return `
      <div class="al-speed-studio">
        <div class="al-card-head">
          <h2 class="al-card-title-ico">
            <span class="al-head-ico" aria-hidden="true">${Icons.target(15)}</span>
            <span>Academia de Lectura Rápida y Memorización</span>
          </h2>
          <span class="al-muted" style="font-size:0.8rem">Puntero visual · Ojos · Respiración · Método Loci</span>
        </div>
        ${subTabsHtml}
        ${body}
      </div>
    `;
  }

  private renderPointerTab(activeArticle: WikisourceArticle | null): string {
    const { usingBook, title, text, questions } = this.currentReading(activeArticle);
    if (title !== this.quizTitle) {
      this.quizTitle = title;
      this.selectedAnswers = {};
      this.quizSubmitted = false;
    }
    const chunks = buildPointerChunks(text, this.wordsPerFixation);
    const totalWords = text.trim().split(/\s+/).filter(Boolean).length;

    const chunksHtml = chunks
      .map((ch, idx) => {
        const cls =
          idx === this.pacerChunkIdx
            ? 'al-pacer-chunk is-current'
            : idx < this.pacerChunkIdx
            ? 'al-pacer-chunk is-read'
            : 'al-pacer-chunk';
        return `<span class="${cls}" data-pacer-idx="${idx}">${esc(ch)}</span>`;
      })
      .join(' ');

    const correctCount = questions.reduce(
      (acc, q, i) => acc + (this.selectedAnswers[i] === q.correctIdx ? 1 : 0),
      0
    );
    const metrics = computeSpeedMetrics(
      totalWords,
      this.pacerElapsedSec || (totalWords / Math.max(150, this.pacerWpm)) * 60,
      correctCount,
      questions.length
    );

    return `
      <div class="al-study-card">
        <div class="al-cockpit-meta-row" style="flex-wrap:wrap">
          <div class="al-tool-group">
            ${SPEED_PASSAGES.map(
              (p, i) => `
              <button type="button" class="al-chip-btn ${!usingBook && this.passageIdx === i ? 'is-active' : ''}" data-speed-passage="${i}">
                ${p.topic}
              </button>`
            ).join('')}
            ${
              activeArticle && activeArticle.paragraphs.length > 0
                ? `<button type="button" class="al-chip-btn ${usingBook ? 'is-active' : ''}" id="al-pacer-use-book">Texto abierto (${esc(activeArticle.title.slice(0, 18))})</button>`
                : ''
            }
          </div>
          <span class="al-mono-pill">${totalWords} palabras</span>
        </div>

        <div class="al-rsvp-controls" style="flex-wrap:wrap">
          <div class="al-tool-group">
            <button type="button" class="al-btn al-btn-primary" id="al-pacer-toggle">
              ${this.pacerPlaying ? Icons.pause(15) : Icons.play(15)}<span>${this.pacerPlaying ? 'Pausar puntero' : 'Iniciar puntero guía'}</span>
            </button>
            <button type="button" class="al-btn" id="al-pacer-finish">
              ${Icons.check(15)}<span>Terminé de leer → Medir comprensión</span>
            </button>
            <button type="button" class="al-btn" id="al-pacer-reset">${Icons.refresh(14)}<span>Reiniciar</span></button>
          </div>

          <div class="al-tool-group">
            <label class="al-inline-range">
              <span>Ritmo: <strong id="al-pacer-wpm-val">${this.pacerWpm} PPM</strong></span>
              <input type="range" id="al-pacer-wpm" min="200" max="700" step="20" value="${this.pacerWpm}" />
            </label>
            <div class="al-seg-tabs" role="group" aria-label="Palabras por fijación">
              ${[2, 3, 4]
                .map(
                  (n) =>
                    `<button type="button" class="al-seg-btn ${this.wordsPerFixation === n ? 'is-active' : ''}" data-fix-size="${n}">${n} pal.</button>`
                )
                .join('')}
            </div>
          </div>
        </div>

        <div class="al-pacer-page" aria-live="off">
          <div class="al-pacer-page-title">${esc(title)}</div>
          <div class="al-pacer-text">${chunksHtml}</div>
        </div>
        <p class="al-muted" style="margin:0;font-size:0.82rem">
          Sigue el puntero luminoso sin retroceder ni pronunciar mentalmente cada sílaba. Capta cada bloque de ${this.wordsPerFixation} palabras de un solo golpe de vista.
        </p>
      </div>

      ${
        this.showQuiz && questions.length === 0
          ? '<div class="al-study-card"><p class="al-muted">Este texto es muy corto para generar preguntas.</p></div>'
          : this.showQuiz
          ? `
        <div class="al-study-card">
          <div class="al-card-head">
            <h3 style="margin:0">Test de Comprensión y Velocidad Efectiva</h3>
            <span class="al-mastery-badge">Ritmo medido: ${metrics.rawWpm} PPM</span>
          </div>
          <div class="al-cockpit-list">
            ${questions
              .map(
                (q, qi) => `
              <div class="al-result-item">
                <strong>${qi + 1}. ${esc(q.prompt)}</strong>
                <div class="al-tool-group" style="margin-top:6px">
                  ${q.options
                    .map((opt, oi) => {
                      const picked = this.selectedAnswers[qi] === oi;
                      const isRight = this.quizSubmitted && oi === q.correctIdx;
                      const isWrong = this.quizSubmitted && picked && oi !== q.correctIdx;
                      return `
                        <button type="button" class="al-chip-btn ${picked ? 'is-active' : ''} ${isRight ? 'is-done' : ''} ${isWrong ? 'is-danger' : ''}" data-speed-q="${qi}" data-speed-opt="${oi}">
                          ${esc(opt)}
                        </button>`;
                    })
                    .join('')}
                </div>
                ${this.quizSubmitted ? `<span class="al-muted" style="font-size:0.8rem">${esc(q.explanation)}</span>` : ''}
              </div>`
              )
              .join('')}
          </div>
          <div class="al-tool-group">
            <button type="button" class="al-btn al-btn-primary" id="al-speed-grade">${Icons.check(15)}<span>Evaluar lectura</span></button>
            ${
              this.quizSubmitted
                ? `<span class="al-mastery-badge">Comprensión: ${metrics.comprehensionPct}% · Velocidad efectiva: ${metrics.effectiveWpm} PPM</span>`
                : ''
            }
          </div>
        </div>`
          : ''
      }${usingBook ? '<p class="al-muted" style="font-size:0.8rem">Preguntas generadas automáticamente a partir del texto abierto.</p>' : ''}
    `;
  }

  private renderOcularTab(): string {
    const pair = PERIPHERAL_ROUNDS[this.periphIdx % PERIPHERAL_ROUNDS.length];
    const flashText = FLASH_PHRASES[this.flashIdx % FLASH_PHRASES.length];
    const right = `${pair.left} · ${pair.right}`;
    const options = shuffleBySeed(
      [right, `${pair.distractors[0]} · ${pair.right}`, `${pair.left} · ${pair.distractors[1]}`],
      this.periphRound,
      (o) => o
    );

    return `
      <div class="al-speed-grid">
        <div class="al-study-card">
          <div class="al-card-head">
            <h3 class="al-card-title-ico" style="margin:0"><span class="al-head-ico">${Icons.eye(14)}</span><span>1. Saltos Sacádicos (3 fijaciones)</span></h3>
            <span class="al-mono-pill">${this.saccadeBpm} saltos/min</span>
          </div>
          <p class="al-muted" style="margin:0;font-size:0.82rem">Mueve solo los ojos siguiendo el punto iluminado sin mover la cabeza.</p>
          <div class="al-saccade-track">
            ${[0, 1, 2]
              .map(
                (i) =>
                  `<span class="al-saccade-dot ${this.saccadePos === i ? 'is-lit' : ''}">${i + 1}</span>`
              )
              .join('')}
          </div>
          <div class="al-tool-group">
            <button type="button" class="al-btn al-btn-primary" id="al-saccade-toggle">
              ${this.saccadePlaying ? Icons.pause(14) : Icons.play(14)}<span>${this.saccadePlaying ? 'Detener' : 'Iniciar saltos'}</span>
            </button>
            <label class="al-inline-range">
              <span>Velocidad:</span>
              <input type="range" id="al-saccade-bpm" min="90" max="360" step="15" value="${this.saccadeBpm}" />
            </label>
          </div>
        </div>

        <div class="al-study-card">
          <div class="al-card-head">
            <h3 class="al-card-title-ico" style="margin:0"><span class="al-head-ico">${Icons.target(14)}</span><span>2. Expansión Periférica</span></h3>
            <span class="al-mono-pill">Nivel ${(this.periphIdx % PERIPHERAL_ROUNDS.length) + 1}/${PERIPHERAL_ROUNDS.length}</span>
          </div>
          <p class="al-muted" style="margin:0;font-size:0.82rem">Mira fijo al centro (+). Pulsa Destello y capta las dos palabras laterales sin mover la vista.</p>
          <div class="al-periph-stage" style="--periph-gap: ${24 + (this.periphIdx % PERIPHERAL_ROUNDS.length) * 14}px">
            <span class="al-periph-word">${this.periphFlashing ? pair.left : '---'}</span>
            <span class="al-periph-anchor">+</span>
            <span class="al-periph-word">${this.periphFlashing ? pair.right : '---'}</span>
          </div>
          <div class="al-tool-group">
            <button type="button" class="al-btn al-btn-primary" id="al-periph-flash">${Icons.sparkles(14)}<span>Destello (350 ms)</span></button>
            ${options
              .map(
                (opt) =>
                  `<button type="button" class="al-chip-btn" data-periph-ok="${opt === right ? '1' : '0'}">${opt}</button>`
              )
              .join('')}
          </div>
          ${this.periphResult ? `<span class="al-muted" style="font-size:0.82rem;color:var(--isom-course)">${this.periphResult}</span>` : ''}
        </div>
      </div>

      <div class="al-study-card">
        <div class="al-card-head">
          <h3 class="al-card-title-ico" style="margin:0"><span class="al-head-ico">${Icons.spell(14)}</span><span>3. Tachistoscopio Flash (Sin subvocalizar)</span></h3>
          <span class="al-mono-pill">${this.flashMs} ms</span>
        </div>
        <div class="al-flash-box">
          ${this.flashVisible || this.flashRevealed ? `<strong>${flashText}</strong>` : '<span class="al-muted">Pulsa Lanzar flash y capta la frase de un golpe</span>'}
        </div>
        <div class="al-tool-group">
          <button type="button" class="al-btn al-btn-primary" id="al-flash-run">${Icons.play(14)}<span>Lanzar flash</span></button>
          <button type="button" class="al-btn" id="al-flash-reveal">${Icons.eye(14)}<span>Comprobar frase</span></button>
          <button type="button" class="al-btn" id="al-flash-next">${Icons.skip(14)}<span>Siguiente frase</span></button>
          <label class="al-inline-range">
            <span>Exposición:</span>
            <input type="range" id="al-flash-ms" min="120" max="420" step="20" value="${this.flashMs}" />
          </label>
        </div>
      </div>
    `;
  }

  private renderBreathingTab(): string {
    const phaseLabel =
      this.breathPhase === 'inhala'
        ? 'Inhala profundo por la nariz'
        : this.breathPhase === 'sosten'
        ? 'Sostén con hombros relajados'
        : 'Exhala lento soltando tensión';

    return `
      <div class="al-study-card">
        <div class="al-card-head">
          <h3 class="al-card-title-ico" style="margin:0"><span class="al-head-ico">${Icons.wind(14)}</span><span>Respiración y Control Mental Pre-Lectura (4-2-6)</span></h3>
          <span class="al-mastery-badge">Ciclos completados: ${this.breathCycles}</span>
        </div>
        <p class="al-muted" style="margin:0;font-size:0.86rem">
          Antes de leer a alta velocidad, realiza 3 ciclos 4-2-6 para oxigenar el córtex prefrontal, calmar la voz interior y estabilizar la fijación ocular.
        </p>

        <div class="al-breath-box">
          <div class="al-breath-orb is-${this.breathPhase}">
            <strong>${this.breathSecLeft}s</strong>
            <span>${this.breathPhase.toUpperCase()}</span>
          </div>
          <div class="al-breath-caption">${this.breathRunning ? phaseLabel : 'Pulsa Iniciar sesión de enfoque'}</div>
        </div>

        <div class="al-tool-group" style="justify-content:center">
          <button type="button" class="al-btn al-btn-primary" id="al-breath-toggle">
            ${this.breathRunning ? Icons.pause(14) : Icons.play(14)}<span>${this.breathRunning ? 'Pausar respiración' : 'Iniciar 4-2-6'}</span>
          </button>
          <button type="button" class="al-btn" id="al-breath-to-pacer">
            ${Icons.arrowUpRight(14)}<span>Pasar al puntero guía</span>
          </button>
        </div>
      </div>
    `;
  }

  private renderMemoryTab(): string {
    const deck = MEMORY_DECKS[this.memoryDeckIdx % MEMORY_DECKS.length];
    const poolConcepts = [...deck.items.map((x) => x.concept)].sort((a, b) => a.localeCompare(b));
    const hits = deck.items.reduce(
      (acc, item, i) => acc + (this.memoryGuesses[i] === item.concept ? 1 : 0),
      0
    );

    return `
      <div class="al-study-card">
        <div class="al-card-head">
          <h3 class="al-card-title-ico" style="margin:0"><span class="al-head-ico">${Icons.bulb(14)}</span><span>Sistema de Memorización: Palacio Loci (6 Estaciones)</span></h3>
          <div class="al-tool-group">
            ${MEMORY_DECKS.map(
              (d, i) =>
                `<button type="button" class="al-chip-btn ${this.memoryDeckIdx === i ? 'is-active' : ''}" data-mem-deck="${i}">${d.domain}</button>`
            ).join('')}
          </div>
        </div>

        <p class="al-muted" style="margin:0;font-size:0.84rem">
          ${
            this.memoryQuizMode
              ? 'Recorre mentalmente tu casa desde la puerta hasta el balcón y selecciona qué concepto dejaste en cada estación.'
              : `Asocia cada concepto de «${deck.title}» con una imagen exagerada en las 6 estaciones. Luego pulsa Probar recuerdo.`
          }
        </p>

        <div class="al-cockpit-list">
          ${LOCI_STATIONS.map((st, idx) => {
            const item = deck.items[idx];
            if (!this.memoryQuizMode) {
              return `
                <div class="al-result-item">
                  <div class="al-cockpit-item-top">
                    <strong>${st.name} → ${item.concept}</strong>
                    <span class="al-mastery-badge">Estación ${idx + 1}</span>
                  </div>
                  <span class="al-cockpit-item-sub">${item.visualCue}</span>
                </div>`;
            }

            const chosen = this.memoryGuesses[idx];
            const isOk = this.memoryChecked && chosen === item.concept;
            const isBad = this.memoryChecked && chosen !== item.concept;
            return `
              <div class="al-result-item">
                <div class="al-cockpit-item-top">
                  <strong>${st.name}</strong>
                  ${
                    this.memoryChecked
                      ? `<span class="al-mastery-badge ${isBad ? 'is-warn' : ''}">${isOk ? 'Correcto' : `Era: ${item.concept}`}</span>`
                      : ''
                  }
                </div>
                <div class="al-tool-group" style="margin-top:6px">
                  ${poolConcepts
                    .map(
                      (c) => `
                    <button type="button" class="al-chip-btn ${chosen === c ? 'is-active' : ''}" data-mem-slot="${idx}" data-mem-val="${c}">
                      ${c}
                    </button>`
                    )
                    .join('')}
                </div>
              </div>`;
          }).join('')}
        </div>

        <div class="al-tool-group">
          <button type="button" class="al-btn al-btn-primary" id="al-mem-toggle-mode">
            ${this.memoryQuizMode ? Icons.eye(14) : Icons.target(14)}<span>${this.memoryQuizMode ? 'Ver pistas del palacio' : 'Ocultar y probar recuerdo'}</span>
          </button>
          ${
            this.memoryQuizMode
              ? `<button type="button" class="al-btn" id="al-mem-check">${Icons.check(14)}<span>Comprobar secuencia</span></button>`
              : ''
          }
          ${
            this.memoryChecked
              ? `<span class="al-mastery-badge">Retención: ${hits}/6 (${Math.round((hits / 6) * 100)}%)</span>`
              : ''
          }
        </div>
      </div>
    `;
  }

  public bindEvents(
    container: HTMLElement,
    activeArticle: WikisourceArticle | null,
    rerender: () => void
  ): void {
    container.querySelectorAll<HTMLButtonElement>('[data-speed-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.stopAllTimers();
        this.subTab = btn.dataset.speedTab as SpeedSubTab;
        rerender();
      });
    });

    // Tab 1: Pointer Pacer
    container.querySelectorAll<HTMLButtonElement>('[data-speed-passage]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.stopAllTimers();
        this.useActiveArticle = false;
        this.passageIdx = Number(btn.dataset.speedPassage) || 0;
        this.pacerChunkIdx = 0;
        this.showQuiz = false;
        this.selectedAnswers = {};
        this.quizSubmitted = false;
        rerender();
      });
    });

    container.querySelector('#al-pacer-use-book')?.addEventListener('click', () => {
      this.stopAllTimers();
      this.useActiveArticle = true;
      this.pacerChunkIdx = 0;
      this.showQuiz = false;
      this.selectedAnswers = {};
      this.quizSubmitted = false;
      rerender();
    });

    container.querySelectorAll<HTMLButtonElement>('[data-fix-size]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.stopAllTimers();
        this.wordsPerFixation = Number(btn.dataset.fixSize) || 3;
        this.pacerChunkIdx = 0;
        rerender();
      });
    });

    container.querySelector<HTMLInputElement>('#al-pacer-wpm')?.addEventListener('change', (e) => {
      this.pacerWpm = Math.max(200, Math.min(700, Number((e.target as HTMLInputElement).value) || 320));
      if (this.pacerPlaying) {
        this.stopAllTimers();
        rerender();
      } else {
        const val = container.querySelector('#al-pacer-wpm-val');
        if (val) val.textContent = `${this.pacerWpm} PPM`;
      }
    });

    container.querySelector('#al-pacer-toggle')?.addEventListener('click', () => {
      if (this.pacerPlaying) {
        this.stopAllTimers();
        rerender();
        return;
      }
      const { text } = this.currentReading(activeArticle);
      const chunks = buildPointerChunks(text, this.wordsPerFixation);
      if (this.pacerChunkIdx >= chunks.length - 1) this.pacerChunkIdx = 0;

      this.pacerPlaying = true;
      this.pacerStartMs = performance.now();
      const stepMs = Math.max(120, Math.round((60000 / this.pacerWpm) * this.wordsPerFixation));

      this.pacerTimerId = window.setInterval(() => {
        this.pacerChunkIdx += 1;
        if (this.pacerChunkIdx >= chunks.length) {
          this.pacerChunkIdx = chunks.length - 1;
          this.pacerElapsedSec = Math.max(2, (performance.now() - this.pacerStartMs) / 1000);
          this.stopAllTimers();
          this.showQuiz = true;
          rerender();
          return;
        }
        container.querySelectorAll<HTMLElement>('[data-pacer-idx]').forEach((el) => {
          const i = Number(el.dataset.pacerIdx);
          el.classList.toggle('is-current', i === this.pacerChunkIdx);
          el.classList.toggle('is-read', i < this.pacerChunkIdx);
        });
      }, stepMs);
      rerender();
    });

    container.querySelector('#al-pacer-finish')?.addEventListener('click', () => {
      if (this.pacerStartMs > 0) {
        this.pacerElapsedSec = Math.max(2, (performance.now() - this.pacerStartMs) / 1000);
      }
      this.stopAllTimers();
      this.showQuiz = true;
      rerender();
    });

    container.querySelector('#al-pacer-reset')?.addEventListener('click', () => {
      this.stopAllTimers();
      this.pacerChunkIdx = 0;
      this.pacerStartMs = 0;
      this.pacerElapsedSec = 0;
      this.showQuiz = false;
      this.selectedAnswers = {};
      this.quizSubmitted = false;
      rerender();
    });

    container.querySelectorAll<HTMLButtonElement>('[data-speed-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.quizSubmitted) return;
        const qi = Number(btn.dataset.speedQ);
        const oi = Number(btn.dataset.speedOpt);
        this.selectedAnswers[qi] = oi;
        rerender();
      });
    });

    container.querySelector('#al-speed-grade')?.addEventListener('click', () => {
      if (this.quizSubmitted) return;
      this.quizSubmitted = true;
      const { title, text, questions } = this.currentReading(activeArticle);
      const totalWords = text.split(/\s+/).filter(Boolean).length;
      const correctCount = questions.reduce(
        (acc, q, i) => acc + (this.selectedAnswers[i] === q.correctIdx ? 1 : 0),
        0
      );
      const { comprehensionPct } = computeSpeedMetrics(
        totalWords,
        this.pacerElapsedSec || 25,
        correctCount,
        questions.length
      );
      lifeStore.recordReaderArticle(`Lectura veloz: ${title}`, totalWords, comprehensionPct);
      rerender();
    });

    // Tab 2: Ocular
    container.querySelector('#al-saccade-toggle')?.addEventListener('click', () => {
      if (this.saccadePlaying) {
        this.stopAllTimers();
        rerender();
        return;
      }
      this.saccadePlaying = true;
      const ms = Math.max(150, Math.round(60000 / this.saccadeBpm));
      this.saccadeTimerId = window.setInterval(() => {
        this.saccadePos = (this.saccadePos + 1) % 3;
        const dots = container.querySelectorAll('.al-saccade-dot');
        dots.forEach((d, idx) => d.classList.toggle('is-lit', idx === this.saccadePos));
      }, ms);
      rerender();
    });

    container.querySelector<HTMLInputElement>('#al-saccade-bpm')?.addEventListener('change', (e) => {
      this.saccadeBpm = Math.max(90, Math.min(360, Number((e.target as HTMLInputElement).value) || 180));
      if (this.saccadePlaying) this.stopAllTimers();
      rerender();
    });

    container.querySelector('#al-periph-flash')?.addEventListener('click', () => {
      window.clearTimeout(this.periphTimerId);
      this.periphRound += 1;
      this.periphFlashing = true;
      this.periphResult = '';
      rerender();
      this.periphTimerId = window.setTimeout(() => {
        this.periphFlashing = false;
        rerender();
      }, 360);
    });

    container.querySelectorAll<HTMLButtonElement>('[data-periph-ok]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.periphOk === '1') {
          this.periphResult = '¡Exacto! Subiendo amplitud visual al siguiente nivel.';
          this.periphIdx = (this.periphIdx + 1) % PERIPHERAL_ROUNDS.length;
          lifeStore.markHabit('read');
        } else {
          this.periphResult = 'Fija el centro (+) sin mover los ojos y vuelve a lanzar el destello.';
        }
        rerender();
      });
    });

    container.querySelector('#al-flash-run')?.addEventListener('click', () => {
      window.clearTimeout(this.flashTimerId);
      this.flashVisible = true;
      this.flashRevealed = false;
      rerender();
      this.flashTimerId = window.setTimeout(() => {
        this.flashVisible = false;
        rerender();
      }, this.flashMs);
    });

    container.querySelector('#al-flash-reveal')?.addEventListener('click', () => {
      this.flashRevealed = true;
      rerender();
    });

    container.querySelector('#al-flash-next')?.addEventListener('click', () => {
      window.clearTimeout(this.flashTimerId);
      this.flashIdx = (this.flashIdx + 1) % FLASH_PHRASES.length;
      this.flashVisible = false;
      this.flashRevealed = false;
      rerender();
    });

    container.querySelector<HTMLInputElement>('#al-flash-ms')?.addEventListener('change', (e) => {
      this.flashMs = Math.max(120, Math.min(420, Number((e.target as HTMLInputElement).value) || 240));
      rerender();
    });

    // Tab 3: Breathing
    container.querySelector('#al-breath-toggle')?.addEventListener('click', () => {
      if (this.breathRunning) {
        this.stopAllTimers();
        rerender();
        return;
      }
      this.breathRunning = true;
      this.breathPhase = 'inhala';
      this.breathSecLeft = 4;
      this.breathTimerId = window.setInterval(() => {
        this.breathSecLeft -= 1;
        if (this.breathSecLeft <= 0) {
          if (this.breathPhase === 'inhala') {
            this.breathPhase = 'sosten';
            this.breathSecLeft = 2;
          } else if (this.breathPhase === 'sosten') {
            this.breathPhase = 'exhala';
            this.breathSecLeft = 6;
          } else {
            this.breathCycles += 1;
            this.breathPhase = 'inhala';
            this.breathSecLeft = 4;
            if (this.breathCycles >= 1) lifeStore.markHabit('calm');
          }
        }
        rerender();
      }, 1000);
      rerender();
    });

    container.querySelector('#al-breath-to-pacer')?.addEventListener('click', () => {
      this.stopAllTimers();
      this.subTab = 'puntero';
      rerender();
    });

    // Tab 4: Memory Palace
    container.querySelectorAll<HTMLButtonElement>('[data-mem-deck]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.memoryDeckIdx = Number(btn.dataset.memDeck) || 0;
        this.memoryQuizMode = false;
        this.memoryGuesses = Array(6).fill(null);
        this.memoryChecked = false;
        this.memoryRecorded = false;
        rerender();
      });
    });

    container.querySelector('#al-mem-toggle-mode')?.addEventListener('click', () => {
      this.memoryQuizMode = !this.memoryQuizMode;
      this.memoryChecked = false;
      if (!this.memoryQuizMode) {
        this.memoryGuesses = Array(6).fill(null);
        this.memoryRecorded = false;
      }
      rerender();
    });

    container.querySelectorAll<HTMLButtonElement>('[data-mem-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = Number(btn.dataset.memSlot);
        this.memoryGuesses[slot] = btn.dataset.memVal ?? null;
        this.memoryChecked = false;
        rerender();
      });
    });

    container.querySelector('#al-mem-check')?.addEventListener('click', () => {
      this.memoryChecked = true;
      const deck = MEMORY_DECKS[this.memoryDeckIdx % MEMORY_DECKS.length];
      const hits = deck.items.reduce(
        (acc, item, i) => acc + (this.memoryGuesses[i] === item.concept ? 1 : 0),
        0
      );
      if (!this.memoryRecorded) {
        this.memoryRecorded = true;
        lifeStore.recordReaderArticle(`Palacio Loci: ${deck.title}`, 60, Math.round((hits / 6) * 100));
      }
      rerender();
    });
  }
}
