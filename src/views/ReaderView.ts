import { CLASSIC_WIKISOURCE_SUGGESTIONS, READER_COMPREHENSION_PROMPTS } from '../data/KnowledgeBank';
import { Icons } from '../icons';
import { cloudSync } from '../services/CloudSync';
import {
  buildAiPrompt,
  checkChoiceAnswer,
  ComprehensionKind,
  ComprehensionQuestion,
  evaluateOpenAnswer,
  generateComprehensionPack,
  parseAiQuestionsJson,
} from '../services/ComprehensionGenerator';
import { listNotebooks, saveNotebook, savePdfBytes } from '../services/NotebookStore';
import {
  fetchRandomWikiSummary,
  fetchWikiSummary,
  fetchWikisourceFullText,
  fetchWikisourcePage,
  lookupWiktionary,
  OpenLibraryBook,
  searchOpenLibrary,
  searchWikisource,
  WikisourceArticle,
  WikisourceSearchItem,
} from '../services/OnlineApi';
import { buildBookPdf } from '../services/PdfTools';
import { sanitizeHttpUrl } from '../services/UmbralBridge';
import { lifeStore } from '../state/LifeStore';
import { BoardTextElement, DifficultyLevel, NotebookDoc } from '../types';
import { askDialog, showToast } from '../ui/CustomControls';
import { debounce } from '../ui/debounce';
import { bindDidacticBar, renderDidacticBar } from '../ui/DidacticBar';
import { bindPagination, paginate } from '../ui/Pagination';
import { bindTutorialBanners, renderTutorialBanner, SectionTutorialSpec } from '../ui/TutorialBanner';
import { SpeedReadingPanel } from './SpeedReadingPanel';

function formatOrpChunkHtml(wordsChunk: string): string {
  const safe = wordsChunk.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const trimmed = wordsChunk.trim();
  if (!trimmed) return '<span class="al-rsvp-pivot">·</span>';
  // Find pivot index on first word (classic Optimal Recognition Point ~30% into word)
  const len = trimmed.length;
  const pivotIdx = len <= 1 ? 0 : len <= 5 ? 1 : len <= 9 ? 2 : len <= 13 ? 3 : 4;
  const pre = trimmed.slice(0, pivotIdx).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const mid = trimmed[pivotIdx].replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const post = trimmed.slice(pivotIdx + 1).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  if (!safe) return '';
  return `<span class="al-rsvp-pre">${pre}</span><span class="al-rsvp-pivot">${mid}</span><span class="al-rsvp-post">${post}</span>`;
}

const READER_TUTORIALS: Record<'wikisource' | 'wikipedia' | 'openlibrary', Omit<SectionTutorialSpec, 'id' | 'moduleName'>> = {
  wikisource: {
    sectionName: 'Wikisource (Textos completos)',
    summary: 'Lee clásicos en español de dominio público, define palabras al doble clic y expórtalos a PDF.',
    steps: [
      'Elige una obra de Clásicos sugeridos en la barra lateral o busca cualquier título/autor arriba.',
      'Alterna entre Lectura completa, Lectura guiada por bloques o Comprensión activa para guardar tus notas.',
      'Haz doble clic sobre cualquier palabra del texto para consultar su definición en Wikcionario.',
      'Pulsa Guardar avance o Pasar a Cuaderno PDF para subrayar a mano; todo queda sincronizado.',
    ],
    tip: 'Si una portada es índice de obra, elige cualquiera de los capítulos mostrados arriba del texto.',
  },
  wikipedia: {
    sectionName: 'Wikipedia (Curiosidades)',
    summary: 'Explora resúmenes culturales al instante para ampliar criterio y vocabulario.',
    steps: [
      'Al activar Wikipedia se carga un resumen aleatorio en español listo para leer.',
      'Activa Comprensión activa para sintetizar la idea clave y guardarla en tu historial.',
      'Haz doble clic sobre términos desconocidos para guardarlos en tu glosario personal.',
    ],
    tip: 'Leer un artículo breve de 3 minutos y resumirlo con tus palabras consolida comprensión.',
  },
  openlibrary: {
    sectionName: 'Open Library (Catálogo)',
    summary: 'Busca ediciones, autores y libros gratuitos abiertos en Internet.',
    steps: [
      'Escribe un título, tema o autor en la barra de búsqueda y pulsa Buscar.',
      'Revisa año, autor y temática de cada resultado del catálogo.',
      'Usa el botón Leer gratis cuando la obra tenga vista directa disponible.',
    ],
    tip: 'Si buscas subrayar el texto dentro de Atelier, cambia a Wikisource o usa Buscar libro en Cuaderno PDF.',
  },
};

const READER_DIFF_HINTS: Record<DifficultyLevel, string> = {
  basico: 'Bloques de 2 párrafos en lectura guiada y preguntas de idea principal.',
  intermedio: 'Bloques de 4 párrafos con notas de conexión práctica.',
  avanzado: 'Bloques de 6 párrafos y análisis crítico de argumentos y tesis.',
};

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

// Preguntas ya hechas por texto: "Generar más" no las repite ni entre sesiones.
const QUIZ_SEEN_KEY = 'atelier_reader_quiz_seen_v1';

function loadSeen(title: string): Set<string> {
  try {
    const all = JSON.parse(localStorage.getItem(QUIZ_SEEN_KEY) ?? '{}') as Record<string, string[]>;
    return new Set(all[title] ?? []);
  } catch {
    return new Set();
  }
}

function markSeen(title: string, id: string): void {
  try {
    const all = JSON.parse(localStorage.getItem(QUIZ_SEEN_KEY) ?? '{}') as Record<string, string[]>;
    const ids = new Set(all[title] ?? []);
    ids.add(id);
    delete all[title];
    all[title] = [...ids].slice(-300);
    for (const old of Object.keys(all).slice(0, -40)) delete all[old];
    localStorage.setItem(QUIZ_SEEN_KEY, JSON.stringify(all));
  } catch {
    // Sin almacenamiento solo se pierde el "no repetir" entre sesiones.
  }
}

const QUIZ_KIND_LABEL: Record<ComprehensionKind, string> = {
  cloze: 'Completar la idea',
  tf: 'Verdadero o falso',
  open_check: 'Con tus palabras',
  order: 'Ordenar ideas',
};

interface QuizItem {
  q: ComprehensionQuestion;
  picked: number[];
  typed: string;
  checked: boolean;
  correct: boolean;
  score: number;
}

/** Portada de obra (como «Rimas»): sin texto propio que leer todavía. */
function isIndexPage(article: WikisourceArticle): boolean {
  const words = article.paragraphs.join(' ').split(/\s+/).filter(Boolean).length;
  return words === 0 || (article.subpages.length >= 3 && words < 80);
}

export interface ReaderRenderOpts {
  onOpenStudio?: () => void;
}

export class ReaderView {
  private searchResults: WikisourceSearchItem[] = [];
  private openLibResults: OpenLibraryBook[] = [];
  private activeArticle: WikisourceArticle | null = null;
  private dictWord = '';
  private dictResult: { found: boolean; lines: string[] } | null = null;
  private statusText = 'Elige un clásico o busca cualquier libro o tema en español.';
  private pdfBusy = false;
  private autoLoadedLast = false;
  private guidedChunkIdx = 0;

  // RSVP speed reader state
  private rsvpWords: string[] = [];
  private rsvpIdx = 0;
  private rsvpPlaying = false;
  private rsvpTimerId = 0;
  private rsvpArticleTitle = '';
  private closureStatus = '';
  private speedPanel = new SpeedReadingPanel();

  private quiz: { title: string; round: number; items: QuizItem[] } | null = null;
  private quizStatus = '';
  private wordPop: HTMLElement | null = null;
  private popSeq = 0;
  private loadSeq = 0;
  private activeSource: 'wikisource' | 'wikipedia' = 'wikisource';
  private bookmarkPage = 1;
  private scrollRoot: HTMLElement | null = null;
  private saveScrollLater = debounce(() => this.saveScrollProgress(), 350);
  private handleScroll = () => this.saveScrollLater();

  public isBusy(): boolean {
    return this.rsvpPlaying || this.pdfBusy || this.speedPanel.isRunning();
  }

  /** En lectura completa el avance es lo que ya pasó por pantalla; nunca retrocede. */
  private saveScrollProgress(): void {
    const body = this.scrollRoot?.querySelector('.al-article-body');
    const art = this.activeArticle;
    if (!body?.isConnected || !art) return;
    const rect = body.getBoundingClientRect();
    if (rect.height <= 0) return;
    const pct = Math.min(100, Math.round(((window.innerHeight - rect.top) / rect.height) * 100));
    if (pct > (lifeStore.get().progress.reader.scrollByTitle[art.title] ?? 0)) {
      lifeStore.saveReaderScroll(art.title, pct);
      const label = this.scrollRoot?.querySelector('#al-saved-pct');
      if (label) label.textContent = String(pct);
    }
  }

  private stopScrollTracking(): void {
    this.saveScrollLater.flush();
    document.removeEventListener('scroll', this.handleScroll, true);
    this.scrollRoot = null;
  }

  public unmount(): void {
    this.loadSeq += 1;
    if (!this.activeArticle) this.autoLoadedLast = false;
    this.stopScrollTracking();
    this.stopRsvp();
    this.speedPanel.stopAllTimers();
    this.wordPop?.remove();
    this.wordPop = null;
  }

  private stopRsvp(): void {
    if (this.rsvpTimerId) {
      window.clearInterval(this.rsvpTimerId);
      this.rsvpTimerId = 0;
    }
    this.rsvpPlaying = false;
  }

  private syncRsvpWords(): void {
    if (!this.activeArticle) {
      this.rsvpWords = [];
      this.rsvpIdx = 0;
      this.rsvpArticleTitle = '';
      return;
    }
    if (this.rsvpArticleTitle !== this.activeArticle.title) {
      this.stopRsvp();
      this.rsvpArticleTitle = this.activeArticle.title;
      this.rsvpWords = this.activeArticle.paragraphs
        .join(' ')
        .split(/\s+/)
        .filter(Boolean);
      this.rsvpIdx = 0;
    }
  }

  private chunkSizeFor(diff: DifficultyLevel): number {
    return diff === 'basico' ? 2 : diff === 'intermedio' ? 4 : 6;
  }

  public render(container: HTMLElement, opts?: ReaderRenderOpts): void {
    const profile = lifeStore.get();
    const prefs = profile.modulePrefs.reader;
    const prog = profile.progress.reader;
    const diff = lifeStore.getDifficulty('reader');

    if (!this.autoLoadedLast && !this.activeArticle && prefs.lastArticleTitle && prefs.sourceTab === 'wikisource') {
      this.autoLoadedLast = true;
      void this.openWikisource(prefs.lastArticleTitle, container, opts);
    }

    const masteryPct = Math.min(
      100,
      Math.round((prog.readArticles.length / Math.max(12, CLASSIC_WIKISOURCE_SUGGESTIONS.length * 0.5)) * 100)
    );

    const bookmarkPage = paginate('reader-bm', profile.bookmarks, this.bookmarkPage, 8);
    const bookmarksHtml = bookmarkPage.items
      .map((b) => {
        const pct = prog.scrollByTitle[b.title];
        return `<button type="button" class="al-chip-btn" data-bookmark="${esc(b.title)}">${Icons.bookmark(13)}<span>${esc(b.title)}${typeof pct === 'number' ? ` (${pct}%)` : ''}</span></button>`;
      })
      .join('');

    container.innerHTML = `
      <div class="al-page al-reader-page">
        <div class="al-module-hero" style="--mod-c1: #C2591D; --mod-c2: #F4A261;">
          <div class="al-module-hero-id">
            <div class="al-diamond-emblem is-sm" style="--em-c1: #C2591D; --em-c2: #F4A261;">
              <span class="al-diamond-ring"></span>
              <span class="al-diamond-core">${Icons.book(20)}</span>
            </div>
            <div>
              <h1>Biblioteca y Lector Online</h1>
              <p>Lee textos completos en español, entrena comprensión activa y guarda tu avance párrafo a párrafo.</p>
            </div>
          </div>
          <div class="al-reader-controls">
            <button type="button" class="al-icon-btn" id="al-font-dec" title="Reducir texto">A-</button>
            <span class="al-mono-pill" id="al-font-val">${profile.readerFontSize}px</span>
            <button type="button" class="al-icon-btn" id="al-font-inc" title="Aumentar texto">A+</button>
            <button type="button" class="al-btn al-btn-primary" id="al-mark-read">${Icons.check(16)}<span>Marcar lectura de hoy</span></button>
          </div>
        </div>

        ${renderDidacticBar({
          moduleId: 'reader',
          progressLabel: `Progreso lector (${prog.readArticles.length} textos completados)`,
          progressPct: masteryPct,
          progressDetail: `${prog.wordsRead.toLocaleString('es-PE')} palabras registradas · ${Object.keys(prog.readingNotes).length} notas guardadas`,
          difficultyHints: READER_DIFF_HINTS,
          extraMetric: `${profile.bookmarks.length} marcadores`,
        })}

        <div class="al-search-bar-row">
          <div class="al-seg-tabs">
            <button type="button" class="al-seg-btn ${prefs.sourceTab === 'wikisource' ? 'is-active' : ''}" data-src="wikisource">Wikisource (Textos)</button>
            <button type="button" class="al-seg-btn ${prefs.sourceTab === 'wikipedia' ? 'is-active' : ''}" data-src="wikipedia">Wikipedia (Curiosidades)</button>
            <button type="button" class="al-seg-btn ${prefs.sourceTab === 'openlibrary' ? 'is-active' : ''}" data-src="openlibrary">Open Library (Catálogo)</button>
          </div>
          <form class="al-search-form" id="al-reader-search-form">
            <input type="search" id="al-reader-query" placeholder="Ej.: Rimas de Bécquer" aria-label="Buscar libro, autor o tema en español" />
            <button type="submit" class="al-btn al-btn-primary">${Icons.search(16)}<span>Buscar</span></button>
          </form>
        </div>

        <div class="al-toolbar">
          <div class="al-seg-tabs" role="group" aria-label="Modo de estudio lector">
            <button type="button" class="al-seg-btn ${prog.mode === 'lectura' ? 'is-active' : ''}" data-rmode="lectura">Lectura completa</button>
            <button type="button" class="al-seg-btn ${prog.mode === 'guiada' ? 'is-active' : ''}" data-rmode="guiada">Lectura guiada por bloques</button>
            <button type="button" class="al-seg-btn ${prog.mode === 'rsvp' ? 'is-active' : ''}" data-rmode="rsvp">Lectura rápida (RSVP)</button>
            <button type="button" class="al-seg-btn ${prog.mode === 'velocidad' ? 'is-active' : ''}" data-rmode="velocidad">Velocidad y Memoria</button>
            <button type="button" class="al-seg-btn ${prog.mode === 'comprension' ? 'is-active' : ''}" data-rmode="comprension">Comprensión y cierre</button>
          </div>
          <span class="al-muted">Modo actual: <strong>${prog.mode === 'lectura' ? 'Texto continuo' : prog.mode === 'guiada' ? `Bloques de ${this.chunkSizeFor(diff)} párrafos` : prog.mode === 'rsvp' ? `RSVP ${prog.rsvpWpm} PPM` : prog.mode === 'velocidad' ? 'Academia de Lectura Rápida y Memorización' : 'Cierre de comprensión activa'}</strong></span>
        </div>

        ${renderTutorialBanner({
          id: `reader:${prefs.sourceTab}`,
          moduleName: 'Biblioteca y Lector',
          ...(READER_TUTORIALS[prefs.sourceTab] ?? READER_TUTORIALS.wikisource),
        })}

        <div class="al-reader-layout">
          <aside class="al-reader-sidebar">
            <div class="al-panel">
              <h2>Clásicos sugeridos (${CLASSIC_WIKISOURCE_SUGGESTIONS.length})</h2>
              <div class="al-stack-list">
                ${CLASSIC_WIKISOURCE_SUGGESTIONS.map((c) => {
                  const isDone = prog.readArticles.some(
                    (a) => a.toLowerCase().includes(c.query.toLowerCase()) || c.title.toLowerCase().includes(a.toLowerCase())
                  );
                  return `
                  <button type="button" class="al-list-btn" data-suggest="${c.query}">
                    <strong>${c.title} ${isDone ? '<span class="al-mastery-badge">Leído</span>' : ''}</strong>
                    <span>${c.note}</span>
                  </button>`;
                }).join('')}
              </div>
            </div>

            ${
              bookmarksHtml
                ? `<div class="al-panel"><h2>Tus marcadores (${profile.bookmarks.length})</h2><div class="al-chip-wrap">${bookmarksHtml}</div>${bookmarkPage.nav}</div>`
                : ''
            }

            <div class="al-panel">
              <h2>Diccionario en vivo (Wikcionario)</h2>
              <form class="al-dict-form" id="al-dict-form">
                <input type="text" id="al-dict-input" value="${esc(this.dictWord)}" placeholder="Ej.: ocaso, o haz doble clic en una palabra del texto" />
                <button type="submit" class="al-btn">Definir</button>
              </form>
              <div id="al-dict-output" class="al-dict-output">
                ${this.renderDictHtml()}
              </div>
            </div>
          </aside>

          <section class="al-reader-main al-panel">
            <div id="al-results-strip"></div>
            <article class="al-book-paper" id="al-book-paper" style="font-size: ${profile.readerFontSize}px">
              ${this.renderArticleHtml()}
            </article>
          </section>
        </div>
      </div>
    `;

    this.bindEvents(container, opts);
    bindDidacticBar(container, 'reader', () => this.render(container, opts));
    bindTutorialBanners(container);
    this.renderResultsStrip(container, opts);
    bindPagination(container, 'reader-bm', (page) => {
      this.bookmarkPage = page;
      this.render(container, opts);
    });

    this.stopScrollTracking();
    if (prog.mode === 'lectura' && this.activeArticle && !isIndexPage(this.activeArticle)) {
      this.scrollRoot = container;
      document.addEventListener('scroll', this.handleScroll, { capture: true, passive: true });
    }
  }

  private renderDictHtml(): string {
    if (!this.dictWord) {
      return '<p class="al-muted">Consejo: haz doble clic sobre cualquier palabra mientras lees para definirla al instante.</p>';
    }
    if (!this.dictResult) {
      return `<p class="al-muted">Consultando «${esc(this.dictWord)}»...</p>`;
    }
    if (!this.dictResult.found) {
      return `<p class="al-muted">No se encontró definición directa para «${esc(this.dictWord)}». Prueba en singular o infinitivo.</p>`;
    }
    return `
      <div class="al-dict-head">
        <strong>${esc(this.dictWord)}</strong>
        <button type="button" class="al-link-btn" id="al-save-dict-word">Guardar en mi léxico</button>
      </div>
      <ul class="al-dict-lines">${this.dictResult.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
    `;
  }

  private renderArticleHtml(): string {
    const profile = lifeStore.get();
    const sourceTab = profile.modulePrefs.reader.sourceTab;
    const prog = profile.progress.reader;
    const diff = lifeStore.getDifficulty('reader');

    if (prog.mode === 'velocidad') {
      return this.speedPanel.renderHtml(this.activeArticle);
    }

    if (!this.activeArticle) {
      return `
        <div class="al-empty-reader">
          <h2>Tu sala de lectura</h2>
          <p>${esc(this.statusText)}</p>
        </div>
      `;
    }

    const totalParas = this.activeArticle.paragraphs.length;
    const totalWords = this.activeArticle.paragraphs.join(' ').split(/\s+/).filter(Boolean).length;
    const savedPct = prog.scrollByTitle[this.activeArticle.title] ?? 0;
    const isCompleted = prog.readArticles.includes(this.activeArticle.title);
    const savedNote = prog.readingNotes[this.activeArticle.title] ?? '';

    const escText = (s: string) =>
      s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br>');

    const subHtml = this.activeArticle.subpages.length
      ? `
      <div class="al-chapters-bar">
        <span>Capítulos y secciones relacionadas (${this.activeArticle.subpages.length}):</span>
        <div class="al-chip-wrap">
          ${this.activeArticle.subpages
            .slice(0, 24)
            .map((sp) => `<button type="button" class="al-chip-btn" data-open-ws="${esc(sp)}">${esc(sp.split('/').pop() ?? sp)}</button>`)
            .join('')}
        </div>
      </div>`
      : '';

    let bodyHtml = '';
    this.syncRsvpWords();
    if (isIndexPage(this.activeArticle)) {
      const firstSub = this.activeArticle.subpages[0];
      bodyHtml = `
        <p class="al-muted">Esta portada es un índice de obra. Elige uno de los capítulos arriba para comenzar a leer.</p>
        ${
          firstSub
            ? `<button type="button" class="al-btn al-btn-primary" data-open-ws="${esc(firstSub)}">Abrir primer capítulo: ${esc(firstSub.split('/').pop() ?? firstSub)}</button>`
            : ''
        }
      `;
    } else if (prog.mode === 'rsvp') {
      const chunk = prog.rsvpChunk || 1;
      const totalW = Math.max(1, this.rsvpWords.length);
      const curChunkText = this.rsvpWords.slice(this.rsvpIdx, this.rsvpIdx + chunk).join(' ');
      const pct = Math.min(100, Math.round((this.rsvpIdx / totalW) * 100));
      bodyHtml = `
        <div class="al-rsvp-stage">
          <div class="al-rsvp-head">
            <span class="al-mono-pill" id="al-rsvp-counter">Palabra ${Math.min(this.rsvpIdx + 1, totalW)} / ${totalW} (${pct}%)</span>
            <div class="al-seg-tabs" role="group" aria-label="Palabras por golpe">
              <button type="button" class="al-seg-btn ${chunk === 1 ? 'is-active' : ''}" data-rsvp-chunk="1">1 palabra</button>
              <button type="button" class="al-seg-btn ${chunk === 2 ? 'is-active' : ''}" data-rsvp-chunk="2">2 palabras</button>
            </div>
          </div>

          <div class="al-rsvp-window" aria-live="off">
            <div class="al-rsvp-guide-top"></div>
            <div class="al-rsvp-word" id="al-rsvp-word">${formatOrpChunkHtml(curChunkText)}</div>
            <div class="al-rsvp-guide-bot"></div>
          </div>

          <progress class="al-didactic-meter" id="al-rsvp-prog" value="${pct}" max="100"></progress>

          <div class="al-rsvp-controls">
            <div class="al-tool-group">
              <button type="button" class="al-btn" id="al-rsvp-rewind">${Icons.undo(14)}<span>-15 pal.</span></button>
              <button type="button" class="al-btn al-btn-primary" id="al-rsvp-toggle">
                ${this.rsvpPlaying ? Icons.pause(15) : Icons.play(15)}<span>${this.rsvpPlaying ? 'Pausar' : 'Reproducir'}</span>
              </button>
              <button type="button" class="al-btn" id="al-rsvp-restart">${Icons.refresh(14)}<span>Reiniciar</span></button>
            </div>

            <label class="al-inline-range">
              <span>Velocidad: <strong id="al-rsvp-wpm-val">${prog.rsvpWpm} PPM</strong></span>
              <input type="range" id="al-rsvp-wpm" min="180" max="550" step="10" value="${prog.rsvpWpm}" />
            </label>
          </div>
          <p class="al-muted" style="margin:0;font-size:0.82rem">Fija la vista en la letra roja central (punto ORP) sin mover los ojos lateralmente. Al terminar, cambia a <strong>Comprensión y cierre</strong> para fijar la idea.</p>
        </div>
      `;
    } else if (prog.mode === 'guiada') {
      const size = this.chunkSizeFor(diff);
      const totalChunks = Math.max(1, Math.ceil(totalParas / size));
      const idx = Math.max(0, Math.min(totalChunks - 1, this.guidedChunkIdx));
      this.guidedChunkIdx = idx;
      const slice = this.activeArticle.paragraphs.slice(idx * size, (idx + 1) * size);
      const chunkPct = Math.round(((idx + 1) / totalChunks) * 100);
      bodyHtml = `
        <div class="al-study-card">
          <div class="al-didactic-prog-head">
            <strong>Bloque guiado ${idx + 1} de ${totalChunks}</strong>
            <span class="al-mastery-badge">${chunkPct}% del texto</span>
          </div>
          <progress class="al-didactic-meter" value="${chunkPct}" max="100"></progress>
          <div class="al-tool-group">
            <button type="button" class="al-btn al-btn-sm" id="al-chunk-prev" ${idx === 0 ? 'disabled' : ''}>Bloque anterior</button>
            <button type="button" class="al-btn al-btn-sm al-btn-primary" id="al-chunk-next">${idx + 1 < totalChunks ? 'Siguiente bloque y guardar' : 'Finalizar texto y guardar'}</button>
          </div>
        </div>
        ${slice.map((p) => `<p>${escText(p)}</p>`).join('')}
      `;
    } else {
      bodyHtml = this.activeArticle.paragraphs.map((p) => `<p>${escText(p)}</p>`).join('');
    }

    const prompts = READER_COMPREHENSION_PROMPTS[diff];
    const closure = prog.activeClosures[this.activeArticle.title] ?? {
      mainIdea: savedNote,
      howToApply: '',
      updatedAt: 0,
    };
    const comprehensionHtml =
      prog.mode === 'comprension'
        ? `
        <div class="al-study-card" style="margin-top:16px">
          <h3>Cierre de Comprensión Activa (${diff === 'basico' ? 'Básico' : diff === 'intermedio' ? 'Intermedio' : 'Avanzado'})</h3>
          <ul class="al-muted" style="margin:0;padding-left:18px">
            ${prompts.map((pr) => `<li>${esc(pr)}</li>`).join('')}
          </ul>
          <label for="al-reader-main-idea" style="font-size:0.85rem;font-weight:600">1. Idea principal (en 2-3 líneas con tus propias palabras):</label>
          <textarea id="al-reader-main-idea" class="al-inline-note" placeholder="Ej.: El autor sostiene que la memoria se entrena recordando, no releyendo.">${esc(closure.mainIdea)}</textarea>
          <label for="al-reader-apply" style="font-size:0.85rem;font-weight:600">2. Cómo lo aplico (en mi estudio, trabajo o criterio diario):</label>
          <textarea id="al-reader-apply" class="al-inline-note" placeholder="Ej.: Mañana cerraré el apunte y lo explicaré de memoria.">${esc(closure.howToApply)}</textarea>
          <div class="al-tool-group">
            <button type="button" class="al-btn al-btn-primary" id="al-save-reader-note">${Icons.check(15)}<span>Guardar cierre y completar</span></button>
            <button type="button" class="al-btn" id="al-export-closure-notebook">${Icons.tablet(15)}<span>Exportar página a Cuaderno</span></button>
          </div>
          ${this.closureStatus ? `<span class="al-muted" style="font-size:0.82rem;color:var(--accent-primary)">${this.closureStatus}</span>` : ''}
        </div>
      `
        : '';

    return `
      <div class="al-article-top">
        <div>
          <h2>${esc(this.activeArticle.title)}</h2>
          <span class="al-muted">${totalWords} palabras · Avance guardado: <span id="al-saved-pct">${savedPct}</span>% ${isCompleted ? '· Completado' : ''}${typeof prog.quizScores[this.activeArticle.title] === 'number' ? ` · Comprensión: ${prog.quizScores[this.activeArticle.title]}%` : ''}</span>
        </div>
        <div class="al-tool-group">
          ${
            sourceTab === 'wikisource'
              ? `<button type="button" class="al-btn" id="al-send-to-studio" ${this.pdfBusy ? 'disabled' : ''}>${Icons.tablet(15)}<span>${this.pdfBusy ? 'Generando PDF...' : 'Pasar a Cuaderno PDF'}</span></button>`
              : ''
          }
          <button type="button" class="al-btn" id="al-complete-article">${Icons.check(15)}<span>${isCompleted ? 'Texto completado' : 'Marcar completado'}</span></button>
          <button type="button" class="al-btn al-btn-primary" id="al-save-bookmark">${Icons.bookmark(15)}<span>Guardar marcador</span></button>
        </div>
      </div>
      ${subHtml}
      <div class="al-article-body">${bodyHtml}</div>
      ${comprehensionHtml}
      ${prog.mode === 'comprension' ? this.renderQuizBox() : ''}
    `;
  }

  /* ---------- Preguntas de comprensión generadas en local ---------- */

  private ensureQuiz(): void {
    const title = this.activeArticle?.title;
    if (!title || this.quiz?.title === title) return;
    this.quiz = { title, round: 0, items: [] };
    this.fillQuiz(false);
  }

  /** Nueva tanda distinta de las ya hechas y de las que siguen en pantalla. */
  private fillQuiz(more: boolean): void {
    const art = this.activeArticle;
    if (!art || !this.quiz) return;
    const exclude = new Set([...loadSeen(art.title), ...this.quiz.items.map((i) => i.q.id)]);
    this.quiz.round += 1;
    const pack = generateComprehensionPack(art.paragraphs.join('\n\n'), this.quiz.round, 4, exclude);
    if (pack.length > 0) {
      this.quiz.items = pack.map((q) => ({ q, picked: [], typed: '', checked: false, correct: false, score: 0 }));
      this.quizStatus = '';
    } else {
      this.quizStatus =
        more || exclude.size > 0
          ? 'Ya hiciste todas las preguntas que se pueden sacar de este texto. Abre otro capítulo para tener más.'
          : 'Este texto es muy corto para generar preguntas. Abre un capítulo con más párrafos.';
    }
  }

  private renderQuizBox(): string {
    this.ensureQuiz();
    const canLocalAi = typeof (window as unknown as { LanguageModel?: unknown }).LanguageModel !== 'undefined';
    return `
      <div class="al-study-card al-quiz-card" id="al-quiz-box">
        <div class="al-card-head">
          <h3 class="al-card-title-ico"><span class="al-head-ico" aria-hidden="true">${Icons.target(14)}</span><span>Preguntas sobre este texto</span></h3>
        </div>
        <div id="al-quiz-live">${this.renderQuizLive()}</div>
        <div class="al-tool-group">
          <button type="button" class="al-btn al-btn-primary" id="al-quiz-more">${Icons.refresh(15)}<span>Generar más preguntas</span></button>
        </div>
        <details class="al-quiz-ai">
          <summary>IA gratis o script externo (opcional)</summary>
          <p class="al-muted">Copia el prompt con el texto, pégalo en cualquier chat gratuito y pega aquí el JSON que te devuelva. No necesitas API key.</p>
          <div class="al-tool-group">
            <button type="button" class="al-btn al-btn-sm" id="al-quiz-copy">${Icons.copy(14)}<span>Copiar prompt + texto</span></button>
            ${canLocalAi ? `<button type="button" class="al-btn al-btn-sm" id="al-quiz-local-ai">${Icons.sparkles(14)}<span>Generar con IA del navegador</span></button>` : ''}
          </div>
          <textarea id="al-quiz-json" class="al-inline-note" placeholder='Ej.: [{"type":"tf","question":"El autor nació en Sevilla.","answer":true}]'></textarea>
          <button type="button" class="al-btn al-btn-sm" id="al-quiz-load">${Icons.check(14)}<span>Cargar preguntas pegadas</span></button>
        </details>
      </div>
    `;
  }

  private renderQuizLive(): string {
    const quiz = this.quiz;
    if (!quiz) return '';
    const done = loadSeen(quiz.title).size;
    return `
      <p class="al-muted al-quiz-help">Responde y comprueba. Llevas ${done} ${done === 1 ? 'pregunta hecha' : 'preguntas hechas'} de este texto; «Generar más preguntas» crea otras distintas.</p>
      <div class="al-quiz-list">${quiz.items.map((it, i) => this.renderQuizItem(it, i)).join('')}</div>
      ${this.quizStatus ? `<p class="al-muted al-quiz-status" role="status">${esc(this.quizStatus)}</p>` : ''}
    `;
  }

  private renderQuizItem(it: QuizItem, i: number): string {
    const { q } = it;
    const icon = q.kind === 'open_check' ? Icons.edit(14) : q.kind === 'order' ? Icons.layers(14) : Icons.helpCircle(14);
    let body = '';
    let feedback = '';
    if (q.kind === 'open_check') {
      body = `<textarea class="al-inline-note" data-quiz-typed="${i}" placeholder="Ej.: Según el texto, ..." ${it.checked ? 'disabled' : ''}>${esc(it.typed)}</textarea>
        ${it.checked ? '' : `<div class="al-tool-group"><button type="button" class="al-btn al-btn-sm al-btn-primary" data-quiz-check="${i}">Comprobar</button></div>`}`;
      if (it.checked) {
        const ev = evaluateOpenAnswer(it.typed, q.keywords);
        feedback = `Coincidencia ${ev.score}%. ${ev.matched.length ? `Mencionaste: ${ev.matched.join(', ')}. ` : ''}${ev.missing.length ? `Te faltó: ${ev.missing.join(', ')}. ` : ''}${q.explanation}`;
      }
    } else {
      body = `<div class="al-quiz-opts">${q.options
        .map((o, k) => {
          const pos = it.picked.indexOf(k);
          const mark = q.kind !== 'order' && it.checked && q.answer[0] === k ? 'is-right' : '';
          return `<button type="button" class="al-quiz-opt ${pos >= 0 ? 'is-picked' : ''} ${mark}" data-quiz-pick="${i}:${k}" ${it.checked ? 'disabled' : ''}>
            ${q.kind === 'order' ? `<span class="al-quiz-num">${pos >= 0 ? pos + 1 : ''}</span>` : ''}<span>${esc(o)}</span></button>`;
        })
        .join('')}</div>
        ${
          q.kind === 'order' && !it.checked
            ? `<div class="al-tool-group">
                <button type="button" class="al-btn al-btn-sm al-btn-primary" data-quiz-check="${i}" ${it.picked.length === q.options.length ? '' : 'disabled'}>Comprobar orden</button>
                <button type="button" class="al-btn al-btn-sm" data-quiz-reset="${i}">Reiniciar orden</button>
              </div>`
            : ''
        }`;
      if (it.checked) feedback = `${it.correct ? 'Correcto. ' : 'No es esa. '}${q.explanation}`;
    }
    return `
      <div class="al-quiz-item ${it.checked ? (it.correct ? 'is-ok' : 'is-bad') : ''}">
        <div class="al-quiz-item-head">
          <span class="al-head-ico" aria-hidden="true">${icon}</span>
          <strong>${i + 1}. ${QUIZ_KIND_LABEL[q.kind]}</strong>
        </div>
        <p class="al-quiz-prompt">${esc(q.prompt)}</p>
        ${body}
        ${feedback ? `<p class="al-quiz-feedback" role="status">${esc(feedback)}</p>` : ''}
      </div>`;
  }

  private refreshQuiz(container: HTMLElement): void {
    const live = container.querySelector<HTMLElement>('#al-quiz-live');
    if (live) live.innerHTML = this.renderQuizLive();
  }

  private finishQuizItem(it: QuizItem): void {
    it.checked = true;
    if (!this.quiz) return;
    markSeen(this.quiz.title, it.q.id);
    const { items, title } = this.quiz;
    if (items.every((i) => i.checked)) {
      lifeStore.recordReaderQuiz(title, (items.filter((i) => i.correct).length / items.length) * 100);
    }
  }

  private loadQuizFromAi(container: HTMLElement, raw: string): void {
    const parsed = parseAiQuestionsJson(raw);
    if (this.quiz && parsed.length > 0) {
      this.quiz.items = parsed.map((q) => ({ q, picked: [], typed: '', checked: false, correct: false, score: 0 }));
      this.quizStatus = `Se cargaron ${parsed.length} preguntas.`;
    } else {
      this.quizStatus = 'No pude leer preguntas en ese texto. Pega el arreglo JSON completo, como en el ejemplo.';
    }
    this.refreshQuiz(container);
  }

  private bindQuiz(container: HTMLElement): void {
    const box = container.querySelector<HTMLElement>('#al-quiz-box');
    if (!box) return;
    const item = (n: string | undefined) => this.quiz?.items[Number(n)];

    box.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      const pick = target.closest<HTMLElement>('[data-quiz-pick]');
      if (pick) {
        const [i, k] = pick.dataset.quizPick!.split(':');
        const it = item(i);
        if (!it || it.checked) return;
        const opt = Number(k);
        if (it.q.kind === 'order') {
          if (!it.picked.includes(opt)) it.picked.push(opt);
        } else {
          it.picked = [opt];
          it.correct = checkChoiceAnswer(it.q, it.picked);
          this.finishQuizItem(it);
        }
        return this.refreshQuiz(container);
      }
      const check = target.closest<HTMLElement>('[data-quiz-check]');
      if (check) {
        const it = item(check.dataset.quizCheck);
        if (!it || it.checked) return;
        if (it.q.kind === 'open_check') {
          it.score = evaluateOpenAnswer(it.typed, it.q.keywords).score;
          it.correct = it.score >= 50;
        } else {
          it.correct = checkChoiceAnswer(it.q, it.picked);
        }
        this.finishQuizItem(it);
        return this.refreshQuiz(container);
      }
      const reset = target.closest<HTMLElement>('[data-quiz-reset]');
      if (reset) {
        const it = item(reset.dataset.quizReset);
        if (it && !it.checked) it.picked = [];
        return this.refreshQuiz(container);
      }
    });

    box.addEventListener('input', (e) => {
      const area = (e.target as HTMLElement).closest<HTMLTextAreaElement>('[data-quiz-typed]');
      const it = area && item(area.dataset.quizTyped);
      if (it && area) it.typed = area.value;
    });

    box.querySelector('#al-quiz-more')?.addEventListener('click', () => {
      this.fillQuiz(true);
      this.refreshQuiz(container);
    });

    const text = () => this.activeArticle?.paragraphs.join('\n\n') ?? '';
    box.querySelector('#al-quiz-copy')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(buildAiPrompt(text()));
        showToast('Prompt copiado. Pégalo en tu chat de IA y trae el JSON de vuelta.');
      } catch {
        showToast('No se pudo copiar. Selecciona el texto del capítulo y cópialo a mano.');
      }
    });
    box.querySelector('#al-quiz-load')?.addEventListener('click', () => {
      this.loadQuizFromAi(container, box.querySelector<HTMLTextAreaElement>('#al-quiz-json')?.value ?? '');
    });
    box.querySelector('#al-quiz-local-ai')?.addEventListener('click', async () => {
      const lm = (window as unknown as { LanguageModel?: { create(): Promise<{ prompt(p: string): Promise<string>; destroy?(): void }> } }).LanguageModel;
      if (!lm) return;
      this.quizStatus = 'Generando con la IA del navegador...';
      this.refreshQuiz(container);
      try {
        const session = await lm.create();
        const reply = await session.prompt(buildAiPrompt(text()));
        session.destroy?.();
        this.loadQuizFromAi(container, reply);
      } catch {
        this.quizStatus = 'La IA del navegador no respondió. Usa «Generar más preguntas» o copia el prompt.';
        this.refreshQuiz(container);
      }
    });
  }

  /* ---------- Popover de palabra (doble clic) ---------- */

  private placeWordPop(rect: DOMRect): void {
    const pop = this.wordPop;
    if (!pop) return;
    const w = pop.offsetWidth;
    const h = pop.offsetHeight;
    const left = Math.min(Math.max(8, rect.left + rect.width / 2 - w / 2), window.innerWidth - w - 8);
    const below = rect.bottom + 8;
    const top = below + h <= window.innerHeight - 8 ? below : Math.max(8, rect.top - h - 8);
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }

  private async openWordPop(rect: DOMRect, word: string, container: HTMLElement): Promise<void> {
    if (!this.wordPop) {
      const el = document.createElement('div');
      el.className = 'al-word-pop';
      if ('showPopover' in HTMLElement.prototype) el.setAttribute('popover', 'auto');
      document.body.appendChild(el);
      this.wordPop = el;
    }
    const pop = this.wordPop;
    const seq = ++this.popSeq;
    const fallback = !pop.hasAttribute('popover');
    pop.innerHTML = `<p class="al-muted">Consultando «${esc(word)}»...</p>`;
    if (fallback) {
      pop.classList.add('is-open');
      const closeOutside = (ev: Event) => {
        if (pop.contains(ev.target as Node)) return;
        pop.classList.remove('is-open');
        document.removeEventListener('pointerdown', closeOutside, true);
      };
      document.addEventListener('pointerdown', closeOutside, true);
    } else if (!pop.matches(':popover-open')) {
      pop.showPopover();
    }
    this.placeWordPop(rect);

    await this.runDictLookup(word, container);
    if (seq !== this.popSeq) return; // otra palabra abrió el popover mientras consultaba
    const res = this.dictResult;
    const rae = `https://dle.rae.es/${encodeURIComponent(word)}`;
    pop.innerHTML = `
      <div class="al-word-pop-head">
        <strong>${esc(this.dictWord || word)}</strong>
        <button type="button" class="al-icon-btn" data-pop-close aria-label="Cerrar">×</button>
      </div>
      ${
        res?.found
          ? `<ul class="al-dict-lines">${res.lines.slice(0, 3).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`
          : `<p class="al-muted">Sin definición directa en Wikcionario. Prueba en singular o infinitivo, o míralo en la RAE.</p>`
      }
      <div class="al-tool-group">
        ${res?.found ? `<button type="button" class="al-btn al-btn-sm al-btn-primary" data-pop-save>Guardar en mi léxico</button>` : ''}
        <a class="al-btn al-btn-sm" href="${rae}" target="_blank" rel="noopener">Ver en la RAE</a>
      </div>`;
    pop.querySelector('[data-pop-close]')?.addEventListener('click', () => (fallback ? pop.classList.remove('is-open') : pop.hidePopover()));
    pop.querySelector<HTMLButtonElement>('[data-pop-save]')?.addEventListener('click', (e) => {
      lifeStore.saveWord(this.dictWord, res?.lines[0] ?? 'Definición guardada');
      (e.currentTarget as HTMLButtonElement).textContent = 'Guardada en tu léxico';
      showToast(`«${this.dictWord}» guardada en tu léxico`);
    });
    this.placeWordPop(rect);
  }

  private async sendToStudio(container: HTMLElement, opts: ReaderRenderOpts | undefined, openAfter: boolean): Promise<void> {
    const article = this.activeArticle;
    if (!article || this.pdfBusy) return;
    this.pdfBusy = true;
    this.render(container, opts);
    try {
      const full = await fetchWikisourceFullText(article.title, 40);
      const sections = full.sections.length
        ? full.sections
        : [{ heading: article.title, text: article.paragraphs.join('\n\n') }];
      const { bytes, pages } = await buildBookPdf(
        full.title || article.title,
        sections,
        'Wikisource en español · Generado para subrayar en Atelier Diario'
      );
      const id = `pdf-${Date.now()}`;
      await savePdfBytes(id, bytes);
      let storagePath: string | undefined;
      if (cloudSync.isConfigured()) {
        storagePath = (await cloudSync.uploadPdf(id, bytes)) ?? undefined;
      }
      const doc: NotebookDoc = {
        id,
        title: (full.title || article.title).slice(0, 80),
        kind: 'pdf',
        paper: 'pdf',
        pageCount: pages,
        pages: {},
        pdfStoragePath: storagePath,
        updatedAt: Date.now(),
      };
      await saveNotebook(doc);
      lifeStore.updateModulePrefs('studio', { activeId: id, currentPage: 1 });
      void cloudSync.pushNotebook(doc);
      this.pdfBusy = false;
      if (openAfter && container.isConnected) {
        opts?.onOpenStudio?.();
      } else {
        showToast(`«${doc.title}» quedó guardado en Cuaderno/PDF`);
        this.render(container, opts);
      }
    } catch {
      this.pdfBusy = false;
      showToast('No se pudo generar el PDF. Revisa tu conexión e inténtalo de nuevo.');
      this.render(container, opts);
    }
  }

  private renderResultsStrip(container: HTMLElement, opts?: ReaderRenderOpts): void {
    const strip = container.querySelector<HTMLDivElement>('#al-results-strip')!;
    const sourceTab = lifeStore.get().modulePrefs.reader.sourceTab;
    if (sourceTab === 'wikisource' && this.searchResults.length > 0) {
      strip.innerHTML = `
        <div class="al-results-list">
          ${this.searchResults
            .slice(0, 6)
            .map(
              (r) => `
            <button type="button" class="al-result-item" data-open-ws="${esc(r.title)}">
              <strong>${esc(r.title)}</strong>
              <span>${esc(r.snippet.slice(0, 110))}…</span>
            </button>`
            )
            .join('')}
        </div>
      `;
    } else if (sourceTab === 'openlibrary' && this.openLibResults.length > 0) {
      strip.innerHTML = `
        <div class="al-results-list">
          ${this.openLibResults
            .map(
              (b) => `
            <div class="al-result-item is-static">
              <strong>${esc(b.title)}</strong>
              <span>${esc(b.author)}${b.year ? ` (${Number(b.year)})` : ''}${b.subject ? ` · ${esc(b.subject)}` : ''}</span>
              ${
                sanitizeHttpUrl(b.readUrl)
                  ? `<a class="al-btn al-btn-primary" href="${esc(sanitizeHttpUrl(b.readUrl))}" target="_blank" rel="noopener noreferrer">Leer gratis</a>`
                  : ''
              }
            </div>`
            )
            .join('')}
        </div>
      `;
    } else {
      strip.innerHTML = '';
    }

    strip.querySelectorAll<HTMLElement>('[data-open-ws]').forEach((btn) => {
      btn.addEventListener('click', () => void this.openWikisource(btn.dataset.openWs!, container, opts));
    });
  }

  private async openWikisource(
    title: string,
    container: HTMLElement,
    opts?: ReaderRenderOpts,
    autoEnterChapter = false
  ): Promise<void> {
    const seq = ++this.loadSeq;
    this.statusText = `Cargando «${title}»...`;
    const paper = container.querySelector<HTMLElement>('#al-book-paper');
    if (paper) paper.innerHTML = `<p class="al-muted">${esc(this.statusText)}</p>`;
    try {
      let article = await fetchWikisourcePage(title);
      if (autoEnterChapter && isIndexPage(article) && article.subpages.length > 0) {
        const siblings = article.subpages;
        const firstChapter = await fetchWikisourcePage(siblings[0]).catch(() => null);
        if (firstChapter && firstChapter.paragraphs.length > 0) {
          article = {
            ...firstChapter,
            subpages: Array.from(new Set([...firstChapter.subpages, ...siblings])).slice(0, 30),
          };
        }
      }
      if (seq !== this.loadSeq) return;
      this.activeArticle = article;
      this.activeSource = 'wikisource';
      const savedPct = lifeStore.get().progress.reader.scrollByTitle[this.activeArticle.title] ?? 0;
      const diff = lifeStore.getDifficulty('reader');
      const totalChunks = Math.max(1, Math.ceil(this.activeArticle.paragraphs.length / this.chunkSizeFor(diff)));
      this.guidedChunkIdx = Math.min(totalChunks - 1, Math.floor((savedPct / 100) * totalChunks));
      lifeStore.updateModulePrefs('reader', { sourceTab: 'wikisource', lastArticleTitle: this.activeArticle.title });
      if (!isIndexPage(article)) lifeStore.markHabit('read');
      this.render(container, opts);
    } catch {
      if (seq !== this.loadSeq) return;
      this.statusText = 'No se pudo cargar ese texto. Verifica tu conexión e intenta de nuevo.';
      if (paper) paper.innerHTML = `<p class="al-muted">${esc(this.statusText)}</p>`;
    }
  }

  private async openWikipedia(title: string | null, container: HTMLElement, opts?: ReaderRenderOpts): Promise<void> {
    const seq = ++this.loadSeq;
    this.statusText = title ? `Cargando «${title}»...` : 'Obteniendo artículo aleatorio de Wikipedia...';
    this.activeArticle = null;
    this.render(container, opts);
    try {
      const sum = await (title ? fetchWikiSummary(title) : fetchRandomWikiSummary());
      if (seq !== this.loadSeq) return;
      this.activeArticle = { title: sum.title, paragraphs: [sum.extract], subpages: [] };
      this.activeSource = 'wikipedia';
      this.guidedChunkIdx = 0;
      lifeStore.markHabit('read');
    } catch {
      if (seq !== this.loadSeq) return;
      this.statusText = 'No se pudo consultar Wikipedia ahora.';
    }
    this.render(container, opts);
  }

  private async runDictLookup(word: string, container: HTMLElement): Promise<void> {
    const clean = word.trim();
    if (!clean) return;
    this.dictWord = clean;
    this.dictResult = null;
    const out = container.querySelector<HTMLDivElement>('#al-dict-output')!;
    out.innerHTML = this.renderDictHtml();
    try {
      const res = await lookupWiktionary(clean);
      this.dictWord = res.word || clean;
      this.dictResult = { found: res.found, lines: res.lines };
    } catch {
      this.dictResult = { found: false, lines: [] };
    }
    out.innerHTML = this.renderDictHtml();
    out.querySelector('#al-save-dict-word')?.addEventListener('click', () => {
      if (this.dictResult?.found) {
        lifeStore.saveWord(this.dictWord, this.dictResult.lines[0] ?? 'Definición guardada');
        const btn = out.querySelector('#al-save-dict-word');
        if (btn) btn.textContent = 'Guardada en tu léxico';
      }
    });
  }

  private bindEvents(container: HTMLElement, opts?: ReaderRenderOpts): void {
    container.querySelector('#al-font-dec')?.addEventListener('click', () => {
      lifeStore.setReaderFontSize(lifeStore.get().readerFontSize - 1);
      this.render(container, opts);
    });
    container.querySelector('#al-font-inc')?.addEventListener('click', () => {
      lifeStore.setReaderFontSize(lifeStore.get().readerFontSize + 1);
      this.render(container, opts);
    });
    container.querySelector('#al-mark-read')?.addEventListener('click', () => {
      if (this.activeArticle && isIndexPage(this.activeArticle)) {
        showToast('Abre un capítulo antes de marcar la lectura.');
        return;
      }
      if (this.activeArticle) {
        const words = this.activeArticle.paragraphs.join(' ').split(/\s+/).filter(Boolean).length;
        lifeStore.recordReaderArticle(this.activeArticle.title, words);
      } else {
        lifeStore.markHabit('read');
      }
      this.render(container, opts);
    });

    container.querySelectorAll<HTMLButtonElement>('[data-rmode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.stopRsvp();
        this.speedPanel.stopAllTimers();
        const mode = btn.dataset.rmode as 'lectura' | 'guiada' | 'rsvp' | 'comprension' | 'velocidad';
        lifeStore.updateProgress('reader', { mode });
        this.render(container, opts);
      });
    });

    if (lifeStore.get().progress.reader.mode === 'velocidad') {
      this.speedPanel.bindEvents(container, this.activeArticle, () => this.render(container, opts));
    }

    // RSVP controls
    const startRsvpLoop = () => {
      this.stopRsvp();
      if (this.rsvpWords.length === 0) return;
      if (this.rsvpIdx >= this.rsvpWords.length) this.rsvpIdx = 0;
      const prog = lifeStore.get().progress.reader;
      const chunk = prog.rsvpChunk || 1;
      const msPerStep = Math.max(60, Math.round((60000 / Math.max(180, prog.rsvpWpm)) * chunk));
      this.rsvpPlaying = true;
      this.rsvpTimerId = window.setInterval(() => {
        this.rsvpIdx += chunk;
        const total = Math.max(1, this.rsvpWords.length);
        if (this.rsvpIdx >= total) {
          this.rsvpIdx = total - 1;
          this.stopRsvp();
          if (this.activeArticle) {
            lifeStore.saveReaderScroll(this.activeArticle.title, 100);
          }
          this.render(container, opts);
          return;
        }
        const wordEl = container.querySelector('#al-rsvp-word');
        const cntEl = container.querySelector('#al-rsvp-counter');
        const progEl = container.querySelector<HTMLProgressElement>('#al-rsvp-prog');
        const pct = Math.min(100, Math.round((this.rsvpIdx / total) * 100));
        if (wordEl) {
          wordEl.innerHTML = formatOrpChunkHtml(this.rsvpWords.slice(this.rsvpIdx, this.rsvpIdx + chunk).join(' '));
        }
        if (cntEl) cntEl.textContent = `Palabra ${this.rsvpIdx + 1} / ${total} (${pct}%)`;
        if (progEl) progEl.value = pct;
      }, msPerStep);
      this.render(container, opts);
    };

    container.querySelector('#al-rsvp-toggle')?.addEventListener('click', () => {
      if (this.rsvpPlaying) {
        this.stopRsvp();
        if (this.activeArticle && this.rsvpWords.length > 0) {
          lifeStore.saveReaderScroll(this.activeArticle.title, (this.rsvpIdx / this.rsvpWords.length) * 100);
        }
        this.render(container, opts);
      } else {
        startRsvpLoop();
      }
    });
    container.querySelector('#al-rsvp-rewind')?.addEventListener('click', () => {
      this.rsvpIdx = Math.max(0, this.rsvpIdx - 15);
      this.render(container, opts);
    });
    container.querySelector('#al-rsvp-restart')?.addEventListener('click', () => {
      this.stopRsvp();
      this.rsvpIdx = 0;
      this.render(container, opts);
    });
    container.querySelectorAll<HTMLButtonElement>('[data-rsvp-chunk]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const wasPlaying = this.rsvpPlaying;
        this.stopRsvp();
        lifeStore.updateProgress('reader', { rsvpChunk: Number(btn.dataset.rsvpChunk) === 2 ? 2 : 1 });
        if (wasPlaying) startRsvpLoop();
        else this.render(container, opts);
      });
    });
    container.querySelector<HTMLInputElement>('#al-rsvp-wpm')?.addEventListener('change', (e) => {
      const wpm = Math.max(180, Math.min(550, Number((e.target as HTMLInputElement).value) || 280));
      const wasPlaying = this.rsvpPlaying;
      this.stopRsvp();
      lifeStore.updateProgress('reader', { rsvpWpm: wpm });
      if (wasPlaying) startRsvpLoop();
      else this.render(container, opts);
    });

    container.querySelector('#al-chunk-prev')?.addEventListener('click', () => {
      if (!this.activeArticle) return;
      this.guidedChunkIdx = Math.max(0, this.guidedChunkIdx - 1);
      const diff = lifeStore.getDifficulty('reader');
      const totalChunks = Math.max(1, Math.ceil(this.activeArticle.paragraphs.length / this.chunkSizeFor(diff)));
      lifeStore.saveReaderScroll(this.activeArticle.title, ((this.guidedChunkIdx + 1) / totalChunks) * 100);
      this.render(container, opts);
    });

    container.querySelector('#al-chunk-next')?.addEventListener('click', () => {
      if (!this.activeArticle) return;
      const diff = lifeStore.getDifficulty('reader');
      const totalChunks = Math.max(1, Math.ceil(this.activeArticle.paragraphs.length / this.chunkSizeFor(diff)));
      if (this.guidedChunkIdx + 1 < totalChunks) {
        this.guidedChunkIdx += 1;
        lifeStore.saveReaderScroll(this.activeArticle.title, ((this.guidedChunkIdx + 1) / totalChunks) * 100);
      } else {
        const words = this.activeArticle.paragraphs.join(' ').split(/\s+/).filter(Boolean).length;
        lifeStore.saveReaderScroll(this.activeArticle.title, 100);
        lifeStore.recordReaderArticle(this.activeArticle.title, words);
      }
      this.render(container, opts);
    });

    container.querySelector('#al-complete-article')?.addEventListener('click', () => {
      if (!this.activeArticle) return;
      if (isIndexPage(this.activeArticle)) {
        showToast('Abre un capítulo antes de marcar la lectura.');
        return;
      }
      const words = this.activeArticle.paragraphs.join(' ').split(/\s+/).filter(Boolean).length;
      lifeStore.saveReaderScroll(this.activeArticle.title, 100);
      lifeStore.recordReaderArticle(this.activeArticle.title, words);
      this.render(container, opts);
    });

    container.querySelector('#al-save-reader-note')?.addEventListener('click', () => {
      if (!this.activeArticle) return;
      const mainIdea = container.querySelector<HTMLTextAreaElement>('#al-reader-main-idea')?.value ?? '';
      const howToApply = container.querySelector<HTMLTextAreaElement>('#al-reader-apply')?.value ?? '';
      lifeStore.saveReaderActiveClosure(this.activeArticle.title, mainIdea, howToApply);
      const words = this.activeArticle.paragraphs.join(' ').split(/\s+/).filter(Boolean).length;
      const combinedLen = mainIdea.trim().length + howToApply.trim().length;
      const score = combinedLen >= 50 ? 100 : combinedLen >= 20 ? 85 : 65;
      lifeStore.recordReaderArticle(this.activeArticle.title, words, score);
      this.closureStatus = 'Cierre de comprensión guardado en tus notas y sincronizado.';
      this.render(container, opts);
    });

    container.querySelector('#al-export-closure-notebook')?.addEventListener('click', async () => {
      if (!this.activeArticle) return;
      const mainIdea = container.querySelector<HTMLTextAreaElement>('#al-reader-main-idea')?.value.trim() ?? '';
      const howToApply = container.querySelector<HTMLTextAreaElement>('#al-reader-apply')?.value.trim() ?? '';
      if (!mainIdea && !howToApply) {
        this.closureStatus = 'Escribe primero tu idea principal o aplicación antes de exportar.';
        this.render(container, opts);
        return;
      }
      const articleTitle = this.activeArticle.title;
      lifeStore.saveReaderActiveClosure(articleTitle, mainIdea, howToApply);
      try {
        const docs = await listNotebooks();
        let target = docs.find((d) => d.kind === 'notebook' && d.title === 'Síntesis de Lectura');
        const nextPageNum = target ? target.pageCount + 1 : 1;
        const elements: BoardTextElement[] = [
          {
            id: `txt-${Date.now()}-h`,
            type: 'text',
            x: 60,
            y: 90,
            text: `Lectura: ${articleTitle}`,
            color: '#166534',
            fontSize: 24,
          },
          {
            id: `txt-${Date.now()}-m`,
            type: 'text',
            x: 60,
            y: 170,
            text: `Idea principal:\n${mainIdea || '—'}`,
            color: '#141C2B',
            fontSize: 18,
          },
          {
            id: `txt-${Date.now()}-a`,
            type: 'text',
            x: 60,
            y: 420,
            text: `Cómo lo aplico:\n${howToApply || '—'}`,
            color: '#0F766E',
            fontSize: 18,
          },
        ];
        if (!target) {
          target = {
            id: `nb-reader-${Date.now()}`,
            title: 'Síntesis de Lectura',
            kind: 'notebook',
            paper: 'lined',
            pageCount: 1,
            pages: { 1: elements },
            updatedAt: Date.now(),
          };
        } else {
          target = {
            ...target,
            pageCount: nextPageNum,
            pages: { ...target.pages, [nextPageNum]: elements },
            updatedAt: Date.now(),
          };
        }
        await saveNotebook(target);
        lifeStore.updateModulePrefs('studio', { activeId: target.id, currentPage: nextPageNum });
        void cloudSync.pushNotebook(target);
        this.closureStatus = `Exportado a Cuaderno «Síntesis de Lectura» (pág. ${nextPageNum}).`;
        this.render(container, opts);
      } catch {
        this.closureStatus = 'No se pudo exportar al Cuaderno local.';
        this.render(container, opts);
      }
    });

    container.querySelectorAll<HTMLButtonElement>('[data-src]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const nextTab = btn.dataset.src as 'wikisource' | 'wikipedia' | 'openlibrary';
        lifeStore.updateModulePrefs('reader', { sourceTab: nextTab });
        this.loadSeq += 1;
        if (nextTab === 'wikipedia') await this.openWikipedia(null, container, opts);
        else this.render(container, opts);
      });
    });

    container.querySelector('#al-reader-search-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = container.querySelector<HTMLInputElement>('#al-reader-query')!;
      const q = input.value.trim();
      if (!q) return;
      const tab = lifeStore.get().modulePrefs.reader.sourceTab;
      const seq = ++this.loadSeq;
      if (tab === 'openlibrary') {
        const found = await searchOpenLibrary(q).catch(() => []);
        if (seq !== this.loadSeq) return;
        this.openLibResults = found;
      } else {
        lifeStore.updateModulePrefs('reader', { sourceTab: 'wikisource' });
        const found = await searchWikisource(q).catch(() => []);
        if (seq !== this.loadSeq) return;
        this.searchResults = found;
      }
      this.render(container, opts);
    });

    container.querySelectorAll<HTMLButtonElement>('[data-suggest]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        lifeStore.updateModulePrefs('reader', { sourceTab: 'wikisource' });
        const seq = ++this.loadSeq;
        const found = await searchWikisource(btn.dataset.suggest!).catch(() => []);
        if (seq !== this.loadSeq) return;
        this.searchResults = found;
        if (this.searchResults.length > 0) {
          await this.openWikisource(this.searchResults[0].title, container, opts, true);
        } else {
          this.render(container, opts);
        }
      });
    });

    container.querySelectorAll<HTMLElement>('[data-open-ws]').forEach((btn) => {
      btn.addEventListener('click', () => void this.openWikisource(btn.dataset.openWs!, container, opts));
    });

    container.querySelectorAll<HTMLButtonElement>('[data-bookmark]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const title = btn.dataset.bookmark!;
        if (lifeStore.get().bookmarks.find((b) => b.title === title)?.source === 'wikipedia') {
          lifeStore.updateModulePrefs('reader', { sourceTab: 'wikipedia' });
          void this.openWikipedia(title, container, opts);
        } else {
          void this.openWikisource(title, container, opts);
        }
      });
    });

    container.querySelector('#al-save-bookmark')?.addEventListener('click', () => {
      if (!this.activeArticle) return;
      lifeStore.saveBookmark({
        source: this.activeSource,
        title: this.activeArticle.title,
        excerpt: this.activeArticle.paragraphs[0]?.slice(0, 120) ?? '',
      });
      const pct = Math.round(lifeStore.get().progress.reader.scrollByTitle[this.activeArticle.title] ?? 0);
      showToast(`Marcador guardado en ${pct}%`);
      this.render(container, opts);
    });

    container.querySelector('#al-send-to-studio')?.addEventListener('click', async () => {
      if (!this.activeArticle || this.pdfBusy) return;
      const choice = await askDialog({
        title: 'Pasar a Cuaderno/PDF',
        message: 'Se generará un PDF con este texto en Cuaderno/PDF para que lo subrayes.',
        actions: [
          { value: 'open', label: 'Abrir en Cuaderno/PDF', primary: true },
          { value: 'stay', label: 'Guardar en segundo plano y seguir aquí' },
        ],
      });
      if (choice) void this.sendToStudio(container, opts, choice.value === 'open');
    });

    container.querySelector('#al-dict-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const w = container.querySelector<HTMLInputElement>('#al-dict-input')!.value;
      void this.runDictLookup(w, container);
    });

    container.querySelector('#al-book-paper')?.addEventListener('dblclick', () => {
      const selection = window.getSelection();
      const word = (selection?.toString() ?? '').trim().replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
      if (!selection || selection.rangeCount === 0 || !word || /\s/.test(word)) return;
      const inp = container.querySelector<HTMLInputElement>('#al-dict-input');
      if (inp) inp.value = word;
      void this.openWordPop(selection.getRangeAt(0).getBoundingClientRect(), word, container);
    });

    this.bindQuiz(container);
  }
}
