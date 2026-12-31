import { STUDIO_TEMPLATES, StudioTemplateSpec } from '../data/KnowledgeBank';
import { Icons } from '../icons';
import {
  blockWidthAt,
  Corner,
  createPageHistory,
  getElementBounds,
  hitTestElement,
  isLockedElement,
  isTemplateElement,
  LINE_HEIGHT,
  Measure,
  moveBoardElement,
  nextRotation,
  pickElement,
  removeTemplateElements,
  resizeBoardElement,
  textWrapWidth,
  wrapCanvasLines,
} from '../services/BoardGeometry';
import { cloudSync } from '../services/CloudSync';
import {
  deleteNotebook,
  getPdfBytes,
  listNotebooks,
  saveNotebook,
  savePdfBytes,
} from '../services/NotebookStore';
import { sanitizeHttpUrl } from '../services/UmbralBridge';
import {
  fetchWikisourceFullText,
  OnlineBookResult,
  resolveArchivePdfUrl,
  searchOnlineBooks,
  tryFetchPdf,
} from '../services/OnlineApi';
import {
  BOARD_LOGICAL_H,
  BOARD_LOGICAL_W,
  buildBookPdf,
  exportAnnotatedPdf,
  openPdfBytes,
  PdfJsDoc,
  renderPdfPageToCanvas,
} from '../services/PdfTools';
import { lifeStore } from '../state/LifeStore';
import {
  BoardElement,
  BoardShapeElement,
  BoardStrokeElement,
  BoardTextElement,
  BoardTool,
  DifficultyLevel,
  NotebookDoc,
  PaperStyle,
} from '../types';
import { askDialog, bindCustomControls, renderCustomSelect, showToast } from '../ui/CustomControls';
import { bindDidacticBar, difficultyLabel, renderDidacticBar } from '../ui/DidacticBar';
import { bindTutorialBanners, renderTutorialBanner, SectionTutorialSpec } from '../ui/TutorialBanner';

const STUDIO_DIFF_HINTS: Record<DifficultyLevel, string> = {
  basico: 'Prioriza plantillas guiadas (Cornell y Plan de Bloque) con pasos claros.',
  intermedio: 'Combina método Feynman, mapas conceptuales y subrayado activo.',
  avanzado: 'Tablas para comparar dos opciones y resumir sin releer tus apuntes.',
};

const STUDIO_REVIEW_CHECKS = [
  { id: 'title', label: 'Definí el tema principal y objetivo de esta sesión' },
  { id: 'highlight', label: 'Resalté solo ideas clave (menos del 25% de la página)' },
  { id: 'diagram', label: 'Dibujé al menos un esquema, flecha o mapa visual' },
  { id: 'summary', label: 'Escribí un resumen de 3 líneas con mis propias palabras al pie de la página' },
  { id: 'questions', label: 'Anoté 2 preguntas de autoevaluación para repasar mañana' },
];

const STUDIO_TUTORIALS: Record<'notebook' | 'pdf', Omit<SectionTutorialSpec, 'id' | 'moduleName'>> = {
  notebook: {
    sectionName: 'Cuaderno Digital',
    summary: 'Toma apuntes tipo tablet con pluma, resaltador, figuras, texto y hojas configurables.',
    steps: [
      'Elige herramienta (Seleccionar, Pluma, Resaltar, Caja, Círculo, Flecha, Texto o Borrar), color y grosor.',
      'Con Seleccionar mueves cualquier elemento, lo redimensionas con las esquinas y lo borras con Supr.',
      'Cambia el papel entre punteado, cuadriculado, rayado o blanco según tu esquema.',
      'Añade páginas con + Hoja y navega con las flechas; todo se guarda automáticamente.',
      'Exporta tu cuaderno completo en PDF anotado o respaldo .json en un clic.',
    ],
    tip: 'Usa la herramienta Texto para títulos limpios y Flecha + Resaltar para mapas conceptuales rápidos.',
  },
  pdf: {
    sectionName: 'Editor y Subrayador PDF',
    summary: 'Sube tus propios PDFs o descarga clásicos desde Wikisource/Archive para anotar encima.',
    steps: [
      'Pulsa Subir PDF para importar un archivo local o Buscar libro para convertir un clásico en PDF.',
      'Usa Resaltar para marcar ideas clave y Pluma o Texto para comentarios al margen.',
      'Cambia de página con las flechas superiores; tus trazos quedan separados por página.',
      'Si una página sale girada, usa Rotar 90° o Voltear 180°: el giro también queda en el PDF exportado.',
      'Pulsa Exportar PDF para descargar una copia nueva con todas tus anotaciones integradas.',
    ],
    tip: 'Si activas Supabase en Nube, tus cuadernos y anotaciones se sincronizan en vivo entre dispositivos.',
  },
};

const PALETTE = [
  { name: 'Tinta', hex: '#10211B' },
  { name: 'Azul', hex: '#2D5BFF' },
  { name: 'Rojo', hex: '#DC2626' },
  { name: 'Verde', hex: '#147D58' },
  { name: 'Amarillo', hex: '#FACC15' },
  { name: 'Cian', hex: '#22D3EE' },
];

const SELECTION_COLOR = '#7B2CBF';
const HANDLE_PX = 16;

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const lockIcon = (open: boolean): string =>
  `<svg class="al-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/>${
    open ? '<path d="M8 11V7a4 4 0 0 1 7.5-2"/>' : '<path d="M8 11V7a4 4 0 0 1 8 0v4"/>'
  }</svg>`;

export interface StudioRenderOpts {
  onOpenCloudModal?: () => void;
}

interface DragState {
  mode: 'move' | 'resize';
  handle?: Corner;
  origin: BoardElement;
  startX: number;
  startY: number;
  snapped: boolean;
}

export class StudioView {
  private docs: NotebookDoc[] = [];
  private activeId = '';
  private currentPage = 1;

  private tool: BoardTool = 'pen';
  private color = '#10211B';
  private strokeWidth = 4;

  private pdfCache = new Map<string, PdfJsDoc>();
  private bgCanvas!: HTMLCanvasElement;
  private fgCanvas!: HTMLCanvasElement;
  private fgCtx!: CanvasRenderingContext2D;
  private stageBox!: HTMLDivElement;

  private activeStroke: BoardStrokeElement | null = null;
  private activeShape: BoardShapeElement | null = null;
  private pendingTextPos: { x: number; y: number } | null = null;
  private editingId: string | null = null;

  private selectedId: string | null = null;
  private drag: DragState | null = null;
  private history = createPageHistory();
  private gestureSnap = false;
  private layerSeq = 0;
  private measureCtx: CanvasRenderingContext2D | null = null;

  private syncStatusLabel = 'Solo local (IndexedDB)';
  private pushTimer = 0;
  private containerRef: HTMLElement | null = null;
  private resizeObs: ResizeObserver | null = null;
  private lastStageWidth = 0;
  private renderOpts?: StudioRenderOpts;

  private booksModalOpen = false;
  private bookBusy = false;
  private pendingPush: NotebookDoc | null = null;
  private warnedCloudChoice = false;
  private bookQuery = '';
  private bookStatus = '';
  private bookResults: OnlineBookResult[] = [];
  private bookFallbackUrl = '';

  public async render(container: HTMLElement, opts?: StudioRenderOpts): Promise<void> {
    this.containerRef = container;
    this.renderOpts = opts;

    const prefs = lifeStore.get().modulePrefs.studio;
    this.tool = prefs.tool;
    this.color = prefs.color;
    this.strokeWidth = prefs.strokeWidth;
    if (prefs.activeId) this.activeId = prefs.activeId;
    if (prefs.currentPage > 0) this.currentPage = prefs.currentPage;

    container.innerHTML = `<div class="al-page al-studio-page"><p class="al-muted" role="status">Cargando cuadernos...</p></div>`;
    await this.bootstrapLocalDocs();
    if (this.containerRef !== container) return; // el usuario ya salió del módulo
    this.syncStatusLabel = cloudSync.isConfigured() ? `Sincronizando · ${cloudSync.getConfig().spaceCode}` : 'Solo local (IndexedDB)';
    this.paintShell(container);
    document.addEventListener('keydown', this.onKey);
    this.setupCloudRealtime();
    // La nube se consulta aparte: la hoja ya es usable mientras responde (o se cuelga).
    if (cloudSync.isConfigured()) void this.pullRemote(container);
  }

  private saveStudioPrefs(): void {
    lifeStore.updateModulePrefs('studio', {
      activeId: this.activeId,
      currentPage: this.currentPage,
      tool: this.tool,
      color: this.color,
      strokeWidth: this.strokeWidth,
    });
  }

  private async bootstrapLocalDocs(): Promise<void> {
    this.docs = await listNotebooks();
    if (this.docs.length === 0) {
      const starter: NotebookDoc = {
        // Id propio: con uno fijo, el vacío de un equipo nuevo pisaría el de la nube.
        id: `nb-${Date.now()}`,
        title: 'Cuaderno Principal',
        kind: 'notebook',
        paper: 'dotted',
        pageCount: 1,
        pages: { 1: [] },
        updatedAt: Date.now(),
      };
      await saveNotebook(starter);
      this.docs = [starter];
    }
    this.normalizeActive();
  }

  private normalizeActive(): void {
    if (!this.activeId || !this.docs.some((d) => d.id === this.activeId)) {
      this.activeId = this.docs[0].id;
      this.currentPage = 1;
    }
  }

  /** Trae los cuadernos de la nube sin bloquear la hoja; solo reemplaza lo que esté más nuevo. */
  private async pullRemote(container: HTMLElement): Promise<void> {
    let changed = false;
    try {
      const remote = await cloudSync.pullAllNotebooks();
      if (this.containerRef !== container) return;
      const byId = new Map<string, NotebookDoc>(this.docs.map((d) => [d.id, d]));
      for (const r of remote) {
        const local = byId.get(r.id);
        if (this.wasDeleted(r)) continue;
        if (!local || r.updatedAt > local.updatedAt) {
          byId.set(r.id, r);
          await saveNotebook(r);
          changed = true;
        }
      }
      if (changed) {
        this.docs = Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
        this.normalizeActive();
      }
    } catch {
      // Sin conexión: se sigue con lo local.
    }
    if (this.containerRef !== container) return;
    this.syncStatusLabel = `En vivo · ${cloudSync.getConfig().spaceCode}`;
    const pill = container.querySelector('#al-sync-pill span');
    if (pill) pill.textContent = this.syncStatusLabel;
    if (changed) this.repaintWhenIdle(container);
  }

  public isBusy(): boolean {
    return Boolean(
      this.activeStroke || this.activeShape || this.drag || this.pendingTextPos || this.editingId || this.booksModalOpen
    );
  }

  /** Borrado aquí o en otro equipo después de su última edición: no debe revivir (LIF-02). */
  private wasDeleted(doc: NotebookDoc): boolean {
    const deletedAt = lifeStore.getDeletedNotebooks()[doc.id];
    return Boolean(deletedAt && deletedAt >= doc.updatedAt);
  }

  private pushToCloud(doc: NotebookDoc): void {
    if (cloudSync.isConfigured() && cloudSync.needsCloudChoice()) {
      if (!this.warnedCloudChoice) {
        this.warnedCloudChoice = true;
        showToast('Guardado solo en este equipo: abre Nube y elige qué hacer con tus datos para sincronizar.');
      }
      return;
    }
    void cloudSync.pushNotebook(doc);
  }

  private flushPush(): void {
    window.clearTimeout(this.pushTimer);
    const doc = this.pendingPush;
    this.pendingPush = null;
    if (doc) this.pushToCloud(doc);
  }

  private dropPdf(id: string): void {
    void this.pdfCache.get(id)?.loadingTask.destroy();
    this.pdfCache.delete(id);
  }

  private repaintWhenIdle(container: HTMLElement): void {
    if (this.containerRef !== container) return;
    if (this.isBusy()) {
      window.setTimeout(() => this.repaintWhenIdle(container), 800);
      return;
    }
    this.paintShell(container);
  }

  private activeDoc(): NotebookDoc {
    return this.docs.find((d) => d.id === this.activeId) ?? this.docs[0];
  }

  private pageList(): BoardElement[] {
    const doc = this.activeDoc();
    if (!doc.pages[this.currentPage]) doc.pages[this.currentPage] = [];
    return doc.pages[this.currentPage];
  }

  private pageKey(): string {
    return `${this.activeId}:${this.currentPage}`;
  }

  /** Foto de la página antes de cambiarla: Deshacer vuelve exactamente a este estado. */
  private snapshot(): void {
    this.history.push(this.pageKey(), this.pageList());
  }

  private measure: Measure = (text, fontSize) => {
    this.measureCtx ??= document.createElement('canvas').getContext('2d')!;
    this.measureCtx.font = `600 ${fontSize}px Figtree, sans-serif`;
    return this.measureCtx.measureText(text).width;
  };

  private templateElements(): BoardElement[] {
    return this.pageList().filter(isTemplateElement);
  }

  private selectedElement(): BoardElement | null {
    if (this.tool !== 'select' || !this.selectedId) return null;
    return this.pageList().find((el) => el.id === this.selectedId) ?? null;
  }

  private setupCloudRealtime(): void {
    if (!cloudSync.isConfigured()) return;
    cloudSync.subscribeRealtime(
      async (remoteDoc) => {
        if (this.wasDeleted(remoteDoc)) return;
        const idx = this.docs.findIndex((d) => d.id === remoteDoc.id);
        const existing = idx >= 0 ? this.docs[idx] : null;
        if (!existing || remoteDoc.updatedAt > existing.updatedAt) {
          await saveNotebook(remoteDoc);
          if (idx >= 0) this.docs[idx] = remoteDoc;
          else this.docs.unshift(remoteDoc);
          if (this.activeId === remoteDoc.id) {
            this.redrawFg();
            if (this.containerRef) this.syncPageUi(this.containerRef);
          } else if (this.containerRef) {
            this.repaintWhenIdle(this.containerRef);
          }
        }
      },
      async (deletedId) => {
        await deleteNotebook(deletedId);
        this.dropPdf(deletedId);
        this.docs = this.docs.filter((d) => d.id !== deletedId);
        if (this.docs.length > 0) this.normalizeActive();
        else await this.bootstrapLocalDocs();
        if (this.containerRef) this.repaintWhenIdle(this.containerRef);
      }
    );
  }

  private renderTplControls(): string {
    const tpl = this.templateElements();
    if (tpl.length === 0) return '';
    const locked = tpl.every(isLockedElement);
    return `
      <div class="al-tool-group">
        <button type="button" class="al-btn ${locked ? 'is-toggled' : ''}" id="al-tpl-lock" aria-pressed="${locked}">
          ${lockIcon(!locked)}<span>${locked ? 'Plantilla bloqueada' : 'Plantilla desbloqueada'}</span>
        </button>
        <button type="button" class="al-btn" id="al-tpl-remove">${Icons.trash(14)}<span>Quitar plantilla</span></button>
      </div>
      <p class="al-muted al-tpl-hint">${
        locked
          ? 'Bloqueada: escribe y dibuja encima sin mover sus líneas. Desbloquéala para moverla con Seleccionar.'
          : 'Desbloqueada: con Seleccionar puedes mover, redimensionar o borrar la plantilla.'
      }</p>`;
  }

  private paintShell(container: HTMLElement): void {
    this.normalizeActive();
    const doc = this.activeDoc();
    this.currentPage = Math.max(1, Math.min(doc.pageCount, this.currentPage));
    const prog = lifeStore.get().progress.studio;
    const diff = lifeStore.getDifficulty('studio');
    const doneChecks = STUDIO_REVIEW_CHECKS.filter((c) => prog.studyChecklist[`${doc.id}:${c.id}`]).length;
    const annotatedPages = Object.values(doc.pages).filter((els) => els && els.length > 0).length;
    const studioPct = Math.min(
      100,
      Math.round(prog.templatesApplied * 12 + doneChecks * 10 + annotatedPages * 8)
    );
    const activeTpl: StudioTemplateSpec =
      STUDIO_TEMPLATES.find((t) => t.id === prog.templateId) ?? STUDIO_TEMPLATES[0];
    const tplControls = this.renderTplControls();

    container.innerHTML = `
      <div class="al-page al-studio-page">
        <div class="al-module-hero" style="--mod-c1: #2A4359; --mod-c2: #8FA8BE;">
          <div class="al-module-hero-id">
            <div class="al-diamond-emblem is-sm" style="--em-c1: #2A4359; --em-c2: #8FA8BE;">
              <span class="al-diamond-ring"></span>
              <span class="al-diamond-core">${Icons.tablet(20)}</span>
            </div>
            <div>
              <h1>Cuaderno Digital y Editor PDF</h1>
              <p>Aplica plantillas de estudio (Cornell, Feynman, Mapas), subraya libros PDF y sincroniza en vivo con Supabase.</p>
            </div>
          </div>
          <div class="al-tool-group">
            <button type="button" class="al-mono-pill ${cloudSync.isConfigured() ? 'is-synced' : ''}" id="al-sync-pill" title="Abrir centro de Supabase">
              ${Icons.cloud(14)} <span>${esc(this.syncStatusLabel)}</span>
            </button>
            <button type="button" class="al-btn" id="al-btn-new-nb">${Icons.plus(15)}<span>Cuaderno</span></button>
            <button type="button" class="al-btn" id="al-btn-books">${Icons.search(15)}<span>Buscar libro</span></button>
            <label class="al-btn al-btn-primary">
              ${Icons.upload(15)}<span>Subir PDF</span>
              <input type="file" id="al-pdf-upload" accept="application/pdf,.pdf" style="display:none" />
            </label>
          </div>
        </div>

        ${renderDidacticBar({
          moduleId: 'studio',
          progressLabel: `Avance de apuntes (${annotatedPages}/${doc.pageCount} págs anotadas · ${prog.templatesApplied} plantillas)`,
          progressPct: studioPct,
          progressDetail: `Lista de repaso de este documento: ${doneChecks}/${STUDIO_REVIEW_CHECKS.length} pasos cumplidos`,
          difficultyHints: STUDIO_DIFF_HINTS,
          extraMetric: `${this.docs.length} docs guardados`,
        })}

        <div class="al-toolbar">
          <div class="al-seg-tabs" role="group" aria-label="Modo del cuaderno">
            <button type="button" class="al-seg-btn ${prog.mode === 'libre' ? 'is-active' : ''}" data-smode="libre">Hoja libre</button>
            <button type="button" class="al-seg-btn ${prog.mode === 'plantilla' ? 'is-active' : ''}" data-smode="plantilla">Plantillas didácticas (${STUDIO_TEMPLATES.length})</button>
            <button type="button" class="al-seg-btn ${prog.mode === 'repaso' ? 'is-active' : ''}" data-smode="repaso">Checklist de estudio (${doneChecks}/${STUDIO_REVIEW_CHECKS.length})</button>
          </div>
        </div>

        ${
          prog.mode === 'plantilla'
            ? `
          <section class="al-panel" aria-label="Plantillas guiadas de apuntes">
            <div class="al-step-bar">
              ${STUDIO_TEMPLATES.map(
                (t) => `
                <button type="button" class="al-step-pill ${t.id === activeTpl.id ? 'is-active' : ''}" data-stpl="${t.id}">
                  ${t.title} · ${difficultyLabel(t.difficulty)}
                </button>`
              ).join('')}
            </div>
            <div class="al-study-card" style="margin-top:10px">
              <div class="al-didactic-prog-head">
                <strong>${activeTpl.title}</strong>
                <span class="al-mastery-badge">${difficultyLabel(activeTpl.difficulty)}${activeTpl.difficulty === diff ? ' · Recomendada' : ''}</span>
              </div>
              <p class="al-muted" style="margin:0">${activeTpl.description}</p>
              <ol class="al-muted" style="margin:4px 0 6px;padding-left:18px;font-size:0.84rem">
                ${activeTpl.steps.map((s) => `<li>${s}</li>`).join('')}
              </ol>
              <div class="al-tool-group">
                <button type="button" class="al-btn al-btn-primary" id="al-apply-template">
                  ${Icons.check(15)}<span>Aplicar estructura en página ${this.currentPage}</span>
                </button>
              </div>
              <p class="al-muted al-tpl-hint">Si la página ya tiene una plantilla, se reemplaza; tus apuntes se conservan.</p>
            </div>
          </section>`
            : ''
        }

        ${
          prog.mode === 'repaso'
            ? `
          <section class="al-panel" aria-label="Checklist de estudio activo">
            <h2 style="margin:0 0 4px;font-size:1rem">Lista didáctica de calidad para «${esc(doc.title)}»</h2>
            <p class="al-muted" style="margin:0 0 8px">Marca cada paso al terminar tu sesión: así compruebas que estudiaste con método activo.</p>
            <div class="al-study-grid">
              ${STUDIO_REVIEW_CHECKS.map((item) => {
                const checked = Boolean(prog.studyChecklist[`${doc.id}:${item.id}`]);
                return `
                  <button type="button" class="al-study-card ${checked ? 'is-done' : ''}" data-scheck="${item.id}" style="text-align:left">
                    <div class="al-didactic-prog-head">
                      <span>${item.label}</span>
                      <span class="al-mastery-badge">${checked ? 'Listo' : 'Pendiente'}</span>
                    </div>
                  </button>`;
              }).join('')}
            </div>
          </section>`
            : ''
        }

        <div class="al-doc-strip" id="al-doc-strip">
          ${this.docs
            .map(
              (d) => `
            <div class="al-doc-chip ${d.id === doc.id ? 'is-active' : ''}">
              <button type="button" class="al-doc-open" data-doc-id="${d.id}">
                ${d.kind === 'pdf' ? Icons.book(14) : Icons.tablet(14)}
                <span>${esc(d.title)}</span>
              </button>
              ${
                d.id === doc.id
                  ? `<button type="button" class="al-doc-del" id="al-doc-rename" title="Renombrar">${Icons.edit(12)}</button>`
                  : ''
              }
              ${
                this.docs.length > 1
                  ? `<button type="button" class="al-doc-del" data-del-doc="${d.id}" title="Eliminar">×</button>`
                  : ''
              }
            </div>`
            )
            .join('')}
        </div>

        ${renderTutorialBanner({
          id: `studio:${doc.kind}`,
          moduleName: 'Cuaderno y PDF',
          ...(STUDIO_TUTORIALS[doc.kind] ?? STUDIO_TUTORIALS.notebook),
        })}

        <div class="al-panel al-board-shell">
          <div class="al-board-toolbar">
            <div class="al-tool-group" aria-label="Herramientas">
              ${this.toolBtn('select', Icons.hand(15), 'Seleccionar', 'Seleccionar: mueve, redimensiona con las esquinas, doble clic edita el texto, Supr borra')}
              ${this.toolBtn('pen', Icons.pen(15), 'Pluma')}
              ${this.toolBtn('highlighter', Icons.highlighter(15), 'Resaltar')}
              ${this.toolBtn('rect', Icons.square(15), 'Caja')}
              ${this.toolBtn('circle', Icons.circle(15), 'Círculo')}
              ${this.toolBtn('arrow', Icons.arrowUpRight(15), 'Flecha')}
              ${this.toolBtn('text', Icons.typeText(15), 'Texto', 'Texto simple: escribe un párrafo que se ajusta al ancho de la hoja')}
              ${this.toolBtn('eraser', Icons.eraser(15), 'Borrar')}
            </div>

            <div class="al-tool-group" aria-label="Colores y grosor">
              ${PALETTE.map(
                (p) =>
                  `<button type="button" class="al-swatch ${this.color === p.hex ? 'is-active' : ''}" data-color="${p.hex}" title="${p.name}" style="background:${p.hex}"></button>`
              ).join('')}
              ${renderCustomSelect({
                id: 'al-stroke-size',
                value: String(this.strokeWidth),
                ariaLabel: 'Grosor del trazo',
                className: 'al-cselect-mini',
                searchable: false,
                options: [
                  { value: '2.5', label: 'Fino' },
                  { value: '4', label: 'Medio' },
                  { value: '8', label: 'Grueso' },
                ],
              })}
              ${
                doc.kind === 'notebook'
                  ? renderCustomSelect({
                      id: 'al-paper-style',
                      value: doc.paper,
                      ariaLabel: 'Tipo de hoja',
                      className: 'al-cselect-mini',
                      searchable: false,
                      options: [
                        { value: 'dotted', label: 'Punteado' },
                        { value: 'grid', label: 'Cuadriculado' },
                        { value: 'lined', label: 'Rayado' },
                        { value: 'blank', label: 'Blanco' },
                      ],
                    })
                  : ''
              }
            </div>

            <div class="al-tool-group">
              <button type="button" class="al-icon-btn" id="al-page-prev" title="Página anterior" aria-label="Página anterior"><svg class="al-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg></button>
              <span class="al-mono-pill" id="al-page-label">Pág ${this.currentPage}/${doc.pageCount}</span>
              <button type="button" class="al-icon-btn" id="al-page-next" title="Página siguiente" aria-label="Página siguiente"><svg class="al-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg></button>
              ${
                doc.kind === 'notebook'
                  ? `<button type="button" class="al-btn" id="al-page-add">${Icons.plus(14)}<span>Hoja</span></button>`
                  : `<button type="button" class="al-btn" id="al-pdf-rot90" title="Gira esta página 90° a la derecha">${Icons.refresh(14)}<span>Rotar 90°</span></button>
                     <button type="button" class="al-btn" id="al-pdf-rot180" title="Voltea esta página 180° si salió boca abajo">${Icons.refresh(14)}<span>Voltear 180°</span></button>`
              }
              <button type="button" class="al-btn" id="al-board-undo">${Icons.undo(14)}<span>Deshacer</span></button>
              <button type="button" class="al-btn" id="al-board-redo" ${this.history.canRedo(this.pageKey()) ? '' : 'disabled'}><span>Rehacer</span></button>
              <button type="button" class="al-btn" id="al-board-clear">${Icons.trash(14)}<span>Limpiar</span></button>
              <button type="button" class="al-btn" id="al-export-json" title="Respaldo rápido de este cuaderno">${Icons.download(14)}<span>.json</span></button>
              <button type="button" class="al-btn al-btn-primary" id="al-export-pdf">${Icons.download(15)}<span>Exportar PDF</span></button>
            </div>
          </div>

          <div class="al-tpl-controls" id="al-tpl-controls" ${tplControls ? '' : 'hidden'}>${tplControls}</div>

          <div class="al-board-stage-wrap">
            <div class="al-board-stage" id="al-board-stage">
              <canvas id="al-board-bg" class="al-board-canvas"></canvas>
              <canvas id="al-board-fg" class="al-board-canvas is-top"></canvas>
              <div id="al-board-loading" class="al-board-loading is-hidden" role="status"><span class="al-spinner" aria-hidden="true"></span><span>Cargando página...</span></div>
              <div id="al-sel-bar" class="al-sel-bar is-hidden">
                <button type="button" class="al-btn al-btn-sm" id="al-sel-edit">${Icons.edit(13)}<span>Editar texto</span></button>
                <button type="button" class="al-btn al-btn-sm al-btn-danger" id="al-sel-del">${Icons.trash(13)}<span>Borrar</span></button>
              </div>
              <div id="al-text-popover" class="al-text-popover is-hidden">
                <label for="al-text-box-input" class="al-text-popover-label">Texto simple</label>
                <textarea id="al-text-box-input" rows="3" placeholder="Ej.: La fotosíntesis convierte luz en energía química"></textarea>
                <span class="al-muted al-text-popover-hint">Se ajusta al ancho disponible. Ctrl+Enter lo fija.</span>
                <button type="button" class="al-btn al-btn-primary" id="al-text-box-ok">Fijar</button>
                <button type="button" class="al-btn" id="al-text-box-cancel">Cancelar</button>
              </div>
            </div>
          </div>
        </div>
        ${this.renderBooksModal()}
      </div>
    `;

    this.stageBox = container.querySelector<HTMLDivElement>('#al-board-stage')!;
    this.bgCanvas = container.querySelector<HTMLCanvasElement>('#al-board-bg')!;
    this.fgCanvas = container.querySelector<HTMLCanvasElement>('#al-board-fg')!;
    this.fgCtx = this.fgCanvas.getContext('2d')!;

    this.bindEvents(container);
    this.bindTplControls(container);
    bindCustomControls(container);
    bindDidacticBar(container, 'studio', () => this.paintShell(container));
    bindTutorialBanners(container);
    void this.renderAllLayers();

    this.resizeObs?.disconnect();
    this.lastStageWidth = 0;
    this.resizeObs = new ResizeObserver((entries) => {
      const w = Math.floor(entries[0]?.contentRect.width ?? 0);
      if (w > 0 && w !== this.lastStageWidth) {
        this.lastStageWidth = w;
        requestAnimationFrame(() => void this.renderAllLayers());
      }
    });
    this.resizeObs.observe(this.stageBox);
  }

  /** Cambia de página sin rearmar la pantalla: así el render del PDF anterior se cancela de verdad. */
  private goToPage(container: HTMLElement, page: number): void {
    const doc = this.activeDoc();
    const next = Math.max(1, Math.min(doc.pageCount, page));
    if (next === this.currentPage) return;
    this.currentPage = next;
    this.selectedId = null;
    this.saveStudioPrefs();
    this.syncPageUi(container);
    void this.renderAllLayers();
  }

  /** Refresca lo que depende de la página o del historial sin tocar el lienzo. */
  private syncPageUi(container: HTMLElement): void {
    const doc = this.activeDoc();
    const label = container.querySelector('#al-page-label');
    if (label) label.textContent = `Pág ${this.currentPage}/${doc.pageCount}`;
    const apply = container.querySelector('#al-apply-template span');
    if (apply) apply.textContent = `Aplicar estructura en página ${this.currentPage}`;
    const redo = container.querySelector<HTMLButtonElement>('#al-board-redo');
    if (redo) redo.disabled = !this.history.canRedo(this.pageKey());
    const tpl = container.querySelector<HTMLElement>('#al-tpl-controls');
    if (tpl) {
      tpl.innerHTML = this.renderTplControls();
      tpl.hidden = tpl.innerHTML.trim() === '';
      this.bindTplControls(container);
    }
    this.updateSelUi();
  }

  private bindTplControls(container: HTMLElement): void {
    container.querySelector('#al-tpl-lock')?.addEventListener('click', () => {
      const tpl = this.templateElements();
      if (tpl.length === 0) return;
      const lock = !tpl.every(isLockedElement);
      tpl.forEach((el) => {
        el.locked = lock;
      });
      if (lock && tpl.some((el) => el.id === this.selectedId)) this.selectedId = null;
      this.persistActiveDoc();
      this.syncPageUi(container);
      this.redrawFg();
      showToast(lock ? 'Plantilla bloqueada' : 'Plantilla desbloqueada: ya puedes moverla con Seleccionar');
    });
    container.querySelector('#al-tpl-remove')?.addEventListener('click', async () => {
      if (this.templateElements().length === 0) return;
      const ok = await askDialog({
        title: 'Quitar plantilla',
        message: 'Se quitan las líneas y títulos de la plantilla de esta página. Tus apuntes se quedan. Deshacer la recupera.',
        actions: [{ value: 'ok', label: 'Quitar plantilla', danger: true }],
      });
      if (!ok) return;
      this.snapshot();
      this.activeDoc().pages[this.currentPage] = removeTemplateElements(this.pageList());
      this.selectedId = null;
      this.persistActiveDoc();
      this.syncPageUi(container);
      this.redrawFg();
      showToast('Plantilla quitada. Deshacer la recupera.');
    });
  }

  private async importPdfBytes(bytes: ArrayBuffer, title: string, container: HTMLElement): Promise<void> {
    const pdfDoc = await openPdfBytes(bytes);
    const id = `pdf-${Date.now()}`;
    await savePdfBytes(id, bytes);
    this.pdfCache.set(id, pdfDoc);

    let storagePath: string | undefined;
    if (cloudSync.isConfigured()) {
      storagePath = (await cloudSync.uploadPdf(id, bytes)) ?? undefined;
      if (!storagePath && !cloudSync.needsCloudChoice()) {
        showToast('El PDF quedó solo en este equipo: no se pudo subir a la nube.');
      }
    }

    const nb: NotebookDoc = {
      id,
      title: title.slice(0, 80) || 'Libro',
      kind: 'pdf',
      paper: 'pdf',
      pageCount: pdfDoc.numPages,
      pages: {},
      pdfStoragePath: storagePath,
      updatedAt: Date.now(),
    };
    this.docs.unshift(nb);
    this.activeId = id;
    this.currentPage = 1;
    this.saveStudioPrefs();
    await saveNotebook(nb);
    this.pushToCloud(nb);
    if (this.containerRef === container) this.paintShell(container);
  }

  private renderBooksModal(): string {
    if (!this.booksModalOpen) return '';
    const results = this.bookResults
      .map(
        (b, i) => `
        <div class="al-result-item is-static al-book-result">
          <strong>${esc(b.title)}</strong>
          <span>${b.source === 'wikisource' ? 'Wikisource · texto completo' : 'Internet Archive · PDF'}${
            b.author && b.source === 'archive' ? ` · ${esc(b.author)}` : ''
          }${b.detail ? ` · ${esc(b.detail)}` : ''}</span>
          <div class="al-tool-group">
            <button type="button" class="al-btn al-btn-primary" data-book-open="${i}">Abrir en el cuaderno</button>
            <a class="al-btn" href="${esc(sanitizeHttpUrl(b.url))}" target="_blank" rel="noopener noreferrer">Ver fuente</a>
          </div>
        </div>`
      )
      .join('');
    const fallback = this.bookFallbackUrl
      ? `<p class="al-muted">Internet Archive no deja que la app descargue este PDF directamente.
           <a class="al-btn" href="${esc(sanitizeHttpUrl(this.bookFallbackUrl))}" target="_blank" rel="noopener noreferrer">${Icons.download(14)}<span>Descargar PDF</span></a>
           y luego súbelo con <strong>Subir PDF</strong>.</p>`
      : '';
    return `
      <dialog class="al-eco-dialog al-panel" id="al-books-modal" aria-labelledby="al-books-title">
          <div class="al-card-head">
            <h2 id="al-books-title">Buscar libro en línea</h2>
            <button type="button" class="al-icon-btn" id="al-books-close" aria-label="Cerrar">×</button>
          </div>
          <p class="al-muted">Libros gratuitos y legales: <strong>Wikisource</strong> (clásicos en español, se convierten en PDF para subrayar) e <strong>Internet Archive</strong> (PDF escaneados de dominio público).</p>
          <form class="al-search-form" id="al-books-form">
            <input type="search" id="al-books-q" value="${esc(this.bookQuery)}" placeholder="Ej.: Don Quijote, Bécquer, Lazarillo" />
            <button type="submit" class="al-btn al-btn-primary">${Icons.search(15)}<span>Buscar</span></button>
          </form>
          <p class="al-muted" id="al-books-status">${esc(this.bookStatus)}</p>
          ${fallback}
          <div class="al-results-list al-books-results">${results}</div>
      </dialog>`;
  }

  private bindBookSearch(container: HTMLElement): void {
    container.querySelector('#al-btn-books')?.addEventListener('click', () => {
      this.booksModalOpen = true;
      this.paintShell(container);
      container.querySelector<HTMLInputElement>('#al-books-q')?.focus();
    });
    const close = () => {
      if (this.bookBusy) return;
      this.booksModalOpen = false;
      this.paintShell(container);
    };
    const dialog = container.querySelector<HTMLDialogElement>('#al-books-modal');
    if (dialog?.isConnected) dialog.showModal();
    dialog?.addEventListener('cancel', (e) => {
      e.preventDefault();
      close();
    });
    container.querySelector('#al-books-close')?.addEventListener('click', close);
    container.querySelector('#al-books-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      this.bookQuery = container.querySelector<HTMLInputElement>('#al-books-q')!.value.trim();
      if (!this.bookQuery) return;
      this.bookFallbackUrl = '';
      this.setBookStatus(container, 'Buscando en Wikisource e Internet Archive...');
      this.bookResults = await searchOnlineBooks(this.bookQuery).catch(() => []);
      this.bookStatus = this.bookResults.length
        ? `${this.bookResults.length} resultados para «${this.bookQuery}».`
        : 'Sin resultados. Prueba con el título o el autor.';
      this.paintShell(container);
    });
    container.querySelectorAll<HTMLButtonElement>('[data-book-open]').forEach((btn) => {
      btn.addEventListener('click', () => void this.openOnlineBook(Number(btn.dataset.bookOpen), container));
    });
  }

  private setBookStatus(container: HTMLElement, msg: string): void {
    this.bookStatus = msg;
    const el = container.querySelector('#al-books-status');
    if (el) el.textContent = msg;
  }

  private async openOnlineBook(index: number, container: HTMLElement): Promise<void> {
    const book = this.bookResults[index];
    if (!book || this.bookBusy) return;
    this.bookBusy = true;
    container.querySelectorAll<HTMLButtonElement>('[data-book-open]').forEach((b) => (b.disabled = true));
    this.bookFallbackUrl = '';
    try {
      if (book.source === 'wikisource') {
        this.setBookStatus(container, `Descargando «${book.title}» desde Wikisource...`);
        const full = await fetchWikisourceFullText(book.id, 40, (done, total) =>
          this.setBookStatus(container, `Descargando capítulos ${done + 1}/${total}...`)
        );
        if (full.sections.every((s) => s.text.length < 40)) {
          this.setBookStatus(container, 'Esta página no tiene texto suficiente. Prueba otro resultado.');
          this.paintShell(container);
          return;
        }
        this.setBookStatus(container, 'Armando el PDF...');
        const note =
          full.chaptersTotal > full.chaptersLoaded
            ? `Fuente: es.wikisource.org (dominio público) · primeros ${full.chaptersLoaded} de ${full.chaptersTotal} capítulos`
            : 'Fuente: es.wikisource.org (dominio público)';
        const { bytes } = await buildBookPdf(full.title, full.sections, note);
        this.booksModalOpen = false;
        this.bookStatus = '';
        await this.importPdfBytes(bytes, full.title, container);
        return;
      }

      this.setBookStatus(container, `Buscando el PDF de «${book.title}»...`);
      const pdfUrl = await resolveArchivePdfUrl(book.id);
      if (!pdfUrl) {
        this.setBookStatus(container, 'Este libro no tiene PDF descargable. Prueba otro resultado.');
        this.paintShell(container);
        return;
      }
      const bytes = await tryFetchPdf(pdfUrl);
      if (bytes) {
        this.booksModalOpen = false;
        this.bookStatus = '';
        await this.importPdfBytes(bytes, book.title, container);
        return;
      }
      this.bookFallbackUrl = pdfUrl;
      this.bookStatus = 'Descarga directa bloqueada por Internet Archive.';
      this.paintShell(container);
    } catch {
      this.setBookStatus(container, 'No se pudo abrir el libro (revisa tu conexión).');
      this.paintShell(container);
    } finally {
      this.bookBusy = false;
    }
  }

  private toolBtn(id: BoardTool, icon: string, title: string, hint = title): string {
    return `<button type="button" class="al-btn al-tool-btn ${this.tool === id ? 'is-toggled' : ''}" data-btool="${id}" title="${esc(hint)}">${icon}<span>${title}</span></button>`;
  }

  private setLoading(on: boolean): void {
    this.stageBox?.querySelector('#al-board-loading')?.classList.toggle('is-hidden', !on);
  }

  private async renderAllLayers(): Promise<void> {
    if (!this.stageBox || !this.bgCanvas || !this.fgCanvas) return;
    const seq = ++this.layerSeq;
    const rect = this.stageBox.getBoundingClientRect();
    const w = Math.max(280, Math.floor(rect.width || 720));
    const h = Math.round((w * BOARD_LOGICAL_H) / BOARD_LOGICAL_W);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.fgCanvas.width = Math.floor(w * dpr);
    this.fgCanvas.height = Math.floor(h * dpr);
    this.fgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.setLoading(this.activeDoc().kind === 'pdf');
    try {
      await this.renderBackground(w, h, dpr);
    } catch {
      // Si el PDF no abre, la hoja queda en blanco y se puede seguir anotando.
    }
    if (seq !== this.layerSeq) return; // otra página o tamaño tomó el relevo
    this.setLoading(false);
    this.redrawFg();
  }

  private async renderBackground(w: number, h: number, dpr: number): Promise<void> {
    const doc = this.activeDoc();
    if (doc.kind === 'pdf') {
      let pdfDoc = this.pdfCache.get(doc.id);
      if (!pdfDoc) {
        let bytes = await getPdfBytes(doc.id);
        if (!bytes && cloudSync.isConfigured()) {
          // Sin ruta guardada se prueba la habitual: el archivo pudo subirse después desde otro equipo.
          bytes = await cloudSync.downloadPdf(doc.pdfStoragePath ?? `${cloudSync.getConfig().spaceCode}/${doc.id}.pdf`);
          if (bytes) await savePdfBytes(doc.id, bytes);
        }
        if (bytes) {
          pdfDoc = await openPdfBytes(bytes);
          this.pdfCache.set(doc.id, pdfDoc);
        }
      }
      if (pdfDoc) {
        await renderPdfPageToCanvas(pdfDoc, this.currentPage, this.bgCanvas, w, h, doc.pageRotations?.[this.currentPage] ?? 0);
        return;
      }
    }

    this.bgCanvas.width = Math.floor(w * dpr);
    this.bgCanvas.height = Math.floor(h * dpr);
    const bg = this.bgCanvas.getContext('2d')!;
    bg.setTransform(dpr, 0, 0, dpr, 0, 0);

    bg.fillStyle = '#FFFFFF';
    bg.fillRect(0, 0, w, h);

    const step = (36 * w) / BOARD_LOGICAL_W;
    bg.strokeStyle = '#DCE5DF';
    bg.fillStyle = '#B8C9BF';
    bg.lineWidth = 1;

    if (doc.paper === 'lined' || doc.paper === 'grid') {
      for (let y = step * 2; y < h - step; y += step) {
        bg.beginPath();
        bg.moveTo(16, y);
        bg.lineTo(w - 16, y);
        bg.stroke();
      }
    }
    if (doc.paper === 'grid') {
      for (let x = step; x < w - 16; x += step) {
        bg.beginPath();
        bg.moveTo(x, 16);
        bg.lineTo(x, h - 16);
        bg.stroke();
      }
    }
    if (doc.paper === 'dotted') {
      for (let y = step; y < h - 16; y += step) {
        for (let x = step; x < w - 16; x += step) {
          bg.beginPath();
          bg.arc(x, y, 1.35, 0, Math.PI * 2);
          bg.fill();
        }
      }
    }
  }

  private redrawFg(): void {
    if (!this.fgCanvas) return;
    const rect = this.fgCanvas.getBoundingClientRect();
    const w = rect.width || 720;
    const h = rect.height || 972;
    const g = this.fgCtx;
    // El buffer puede ser 1-2 px mayor que el rect CSS: se limpia entero para que no sobreviva tinta en el borde.
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.fgCanvas.width, this.fgCanvas.height);
    g.restore();

    const sx = w / BOARD_LOGICAL_W;
    const sy = h / BOARD_LOGICAL_H;
    const elements = [...this.pageList()];
    if (this.activeStroke) elements.push(this.activeStroke);
    if (this.activeShape) elements.push(this.activeShape);

    for (const el of elements) {
      g.save();
      if (el.type === 'stroke') {
        g.strokeStyle = el.color;
        g.globalAlpha = el.alpha;
        g.lineWidth = Math.max(1.5, el.width * sx);
        g.lineCap = 'round';
        g.lineJoin = 'round';
        if (el.points.length > 0) {
          g.beginPath();
          g.moveTo(el.points[0][0] * sx, el.points[0][1] * sy);
          for (let i = 1; i < el.points.length; i++) {
            g.lineTo(el.points[i][0] * sx, el.points[i][1] * sy);
          }
          g.stroke();
        }
      } else if (el.type === 'rect') {
        g.strokeStyle = el.color;
        g.lineWidth = Math.max(1.5, el.width * sx);
        const x = Math.min(el.x1, el.x2) * sx;
        const y = Math.min(el.y1, el.y2) * sy;
        const rw = Math.abs(el.x2 - el.x1) * sx;
        const rh = Math.abs(el.y2 - el.y1) * sy;
        g.strokeRect(x, y, rw, rh);
      } else if (el.type === 'circle') {
        g.strokeStyle = el.color;
        g.lineWidth = Math.max(1.5, el.width * sx);
        const cx = ((el.x1 + el.x2) / 2) * sx;
        const cy = ((el.y1 + el.y2) / 2) * sy;
        const rx = Math.max(2, (Math.abs(el.x2 - el.x1) / 2) * sx);
        const ry = Math.max(2, (Math.abs(el.y2 - el.y1) / 2) * sy);
        g.beginPath();
        g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        g.stroke();
      } else if (el.type === 'arrow') {
        g.strokeStyle = el.color;
        g.lineWidth = Math.max(1.5, el.width * sx);
        g.lineCap = 'round';
        const x1 = el.x1 * sx;
        const y1 = el.y1 * sy;
        const x2 = el.x2 * sx;
        const y2 = el.y2 * sy;
        g.beginPath();
        g.moveTo(x1, y1);
        g.lineTo(x2, y2);
        const ang = Math.atan2(y2 - y1, x2 - x1);
        const head = Math.max(10, 18 * sx);
        g.moveTo(x2, y2);
        g.lineTo(x2 - head * Math.cos(ang - 0.45), y2 - head * Math.sin(ang - 0.45));
        g.moveTo(x2, y2);
        g.lineTo(x2 - head * Math.cos(ang + 0.45), y2 - head * Math.sin(ang + 0.45));
        g.stroke();
      } else if (el.type === 'text') {
        this.drawWrappedText(g, el, sx, sy);
      }
      g.restore();
    }

    this.drawSelection(g, sx, sy);
  }

  /** Párrafo con salto de línea automático al ancho de su caja (o del margen de la hoja). */
  private drawWrappedText(g: CanvasRenderingContext2D, el: BoardTextElement, sx: number, sy: number): void {
    g.fillStyle = el.color;
    const fz = Math.max(12, el.fontSize * sx);
    g.font = `600 ${fz}px Figtree, sans-serif`;
    g.textBaseline = 'top';
    const lines = wrapCanvasLines(el.text, textWrapWidth(el) * sx, (s) => g.measureText(s).width);
    lines.forEach((line, i) => g.fillText(line, el.x * sx, el.y * sy + i * fz * LINE_HEIGHT));
  }

  private cornersOf(el: BoardElement): Record<Corner, [number, number]> {
    const b = getElementBounds(el, this.measure);
    return { nw: [b.x1, b.y1], ne: [b.x2, b.y1], sw: [b.x1, b.y2], se: [b.x2, b.y2] };
  }

  private drawSelection(g: CanvasRenderingContext2D, sx: number, sy: number): void {
    const el = this.selectedElement();
    if (!el) return;
    const c = this.cornersOf(el);
    const x1 = c.nw[0] * sx;
    const y1 = c.nw[1] * sy;
    const x2 = c.se[0] * sx;
    const y2 = c.se[1] * sy;
    g.save();
    g.strokeStyle = SELECTION_COLOR;
    g.lineWidth = 1.5;
    g.setLineDash([6, 4]);
    g.strokeRect(x1 - 4, y1 - 4, x2 - x1 + 8, y2 - y1 + 8);
    g.setLineDash([]);
    g.fillStyle = '#FFFFFF';
    for (const [hx, hy] of [
      [x1 - 4, y1 - 4],
      [x2 + 4, y1 - 4],
      [x1 - 4, y2 + 4],
      [x2 + 4, y2 + 4],
    ]) {
      g.fillRect(hx - 5, hy - 5, 10, 10);
      g.strokeRect(hx - 5, hy - 5, 10, 10);
    }
    g.restore();
  }

  /** Muestra u oculta la barra flotante Editar/Borrar junto al elemento elegido. */
  private updateSelUi(): void {
    const bar = this.stageBox?.querySelector<HTMLElement>('#al-sel-bar');
    if (!bar) return;
    const el = this.selectedElement();
    if (!el) {
      bar.classList.add('is-hidden');
      return;
    }
    const rect = this.fgCanvas.getBoundingClientRect();
    const sx = rect.width / BOARD_LOGICAL_W;
    const sy = rect.height / BOARD_LOGICAL_H;
    const b = getElementBounds(el, this.measure);
    bar.classList.remove('is-hidden');
    bar.querySelector<HTMLElement>('#al-sel-edit')!.hidden = el.type !== 'text';
    const above = b.y1 * sy - 46;
    bar.style.top = `${above >= 4 ? above : Math.min(rect.height - 40, b.y2 * sy + 12)}px`;
    bar.style.left = `${Math.max(4, Math.min(rect.width - bar.offsetWidth - 4, b.x1 * sx))}px`;
  }

  private toLogical(e: PointerEvent | MouseEvent): [number, number] {
    const rect = this.fgCanvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * BOARD_LOGICAL_W;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * BOARD_LOGICAL_H;
    return [Math.round(x), Math.round(y)];
  }

  private handleAt(el: BoardElement, lx: number, ly: number): Corner | null {
    const reach = HANDLE_PX / Math.max(0.2, this.fgCanvas.getBoundingClientRect().width / BOARD_LOGICAL_W);
    const c = this.cornersOf(el);
    for (const key of ['nw', 'ne', 'sw', 'se'] as Corner[]) {
      if (Math.abs(lx - c[key][0]) <= reach && Math.abs(ly - c[key][1]) <= reach) return key;
    }
    return null;
  }

  /** El borrador solo toca lo que no está bloqueado (la plantilla bloqueada se respeta). */
  private eraseNear(lx: number, ly: number): boolean {
    const list = this.pageList();
    const next = list.filter((el) => !hitTestElement(el, lx, ly, false, this.measure));
    if (next.length === list.length) return false;
    if (!this.gestureSnap) {
      this.snapshot();
      this.gestureSnap = true;
    }
    this.activeDoc().pages[this.currentPage] = next;
    if (this.selectedId && !next.some((el) => el.id === this.selectedId)) this.selectedId = null;
    return true;
  }

  private persistActiveDoc(): void {
    const doc = this.activeDoc();
    doc.updatedAt = Date.now();
    lifeStore.markHabit('studio');
    void saveNotebook(doc);
    if (this.pendingPush && this.pendingPush.id !== doc.id) this.flushPush();
    window.clearTimeout(this.pushTimer);
    this.pendingPush = doc;
    this.pushTimer = window.setTimeout(() => this.flushPush(), 350);
  }

  private deleteSelected(container: HTMLElement): void {
    const el = this.selectedElement();
    if (!el) return;
    this.snapshot();
    this.activeDoc().pages[this.currentPage] = this.pageList().filter((e) => e.id !== el.id);
    this.selectedId = null;
    this.persistActiveDoc();
    this.syncPageUi(container);
    this.redrawFg();
  }

  private onKey = (e: KeyboardEvent): void => {
    if ((e.key !== 'Delete' && e.key !== 'Backspace') || !this.containerRef) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (this.tool !== 'select' || !this.selectedElement()) return;
    e.preventDefault();
    this.deleteSelected(this.containerRef);
  };

  private async applyTemplate(container: HTMLElement): Promise<void> {
    const prog = lifeStore.get().progress.studio;
    const tpl = STUDIO_TEMPLATES.find((t) => t.id === prog.templateId) ?? STUDIO_TEMPLATES[0];
    const doc = this.activeDoc();
    this.snapshot();
    const keep = removeTemplateElements(this.pageList());
    if (doc.kind === 'notebook') doc.paper = tpl.paper;
    const now = Date.now();
    const lines: BoardStrokeElement[] = tpl.lines.map((l, i) => ({
      id: `tpl-l-${now}-${i}`,
      type: 'stroke',
      tool: 'pen',
      points: [
        [l.x1, l.y1],
        [l.x2, l.y2],
      ],
      color: '#2A4359',
      width: 2.4,
      alpha: 0.65,
      isTemplate: true,
      locked: true,
    }));
    const headings: BoardTextElement[] = tpl.headings.map((h, i) => ({
      id: `tpl-t-${now}-${i}`,
      type: 'text',
      x: h.x,
      y: h.y,
      text: h.text,
      color: '#166534',
      fontSize: h.fontSize,
      maxWidth: blockWidthAt(h.x, h.y, lines),
      isTemplate: true,
      locked: true,
    }));
    // La plantilla queda debajo de los apuntes del usuario.
    doc.pages[this.currentPage] = [...lines, ...headings, ...keep];
    this.selectedId = null;
    lifeStore.updateProgress('studio', { templatesApplied: prog.templatesApplied + 1 });
    this.persistActiveDoc();
    this.paintShell(container);
  }

  private openTextPopover(textPop: HTMLElement, textInput: HTMLTextAreaElement, value = ''): void {
    textPop.classList.remove('is-hidden');
    textInput.value = value;
    textInput.focus();
  }

  private bindEvents(container: HTMLElement): void {
    container.querySelector('#al-sync-pill')?.addEventListener('click', () => {
      this.renderOpts?.onOpenCloudModal?.();
    });

    container.querySelector('#al-doc-rename')?.addEventListener('click', async () => {
      const doc = this.activeDoc();
      const res = await askDialog({
        title: 'Renombrar',
        message: 'Nuevo nombre del cuaderno o PDF.',
        actions: [{ value: 'ok', label: 'Guardar nombre', primary: true }],
        input: { value: doc.title, placeholder: 'Ej.: Apuntes de Cálculo II' },
      });
      const name = res?.text.trim();
      if (name) {
        doc.title = name.slice(0, 80);
        this.persistActiveDoc();
        this.paintShell(container);
      }
    });

    container.querySelectorAll<HTMLButtonElement>('[data-btool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.tool = btn.dataset.btool as BoardTool;
        if (this.tool !== 'select') this.selectedId = null;
        if (this.tool === 'highlighter' && (this.color === '#10211B' || this.color === '#2D5BFF')) {
          this.color = '#FACC15';
        }
        this.saveStudioPrefs();
        this.paintShell(container);
      });
    });

    container.querySelectorAll<HTMLButtonElement>('[data-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.color = btn.dataset.color!;
        this.saveStudioPrefs();
        this.paintShell(container);
      });
    });

    container.querySelector('#al-stroke-size')?.addEventListener('change', (e) => {
      this.strokeWidth = parseFloat((e.target as HTMLInputElement).value) || 4;
      this.saveStudioPrefs();
    });

    container.querySelector('#al-paper-style')?.addEventListener('change', (e) => {
      const doc = this.activeDoc();
      doc.paper = (e.target as HTMLInputElement).value as PaperStyle;
      this.persistActiveDoc();
      void this.renderAllLayers();
    });

    container.querySelector('#al-page-prev')?.addEventListener('click', () => this.goToPage(container, this.currentPage - 1));
    container.querySelector('#al-page-next')?.addEventListener('click', () => this.goToPage(container, this.currentPage + 1));

    container.querySelector('#al-page-add')?.addEventListener('click', () => {
      const doc = this.activeDoc();
      doc.pageCount += 1;
      doc.pages[doc.pageCount] = [];
      this.persistActiveDoc();
      this.goToPage(container, doc.pageCount);
    });

    const rotate = (delta: number) => {
      const doc = this.activeDoc();
      doc.pageRotations = { ...(doc.pageRotations ?? {}), [this.currentPage]: nextRotation(doc.pageRotations?.[this.currentPage], delta) };
      this.persistActiveDoc();
      void this.renderAllLayers();
    };
    container.querySelector('#al-pdf-rot90')?.addEventListener('click', () => rotate(90));
    container.querySelector('#al-pdf-rot180')?.addEventListener('click', () => rotate(180));

    container.querySelectorAll<HTMLButtonElement>('[data-smode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.smode as 'libre' | 'plantilla' | 'repaso';
        lifeStore.updateProgress('studio', { mode });
        this.paintShell(container);
      });
    });

    container.querySelectorAll<HTMLButtonElement>('[data-stpl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        lifeStore.updateProgress('studio', { templateId: btn.dataset.stpl! });
        this.paintShell(container);
      });
    });

    container.querySelector('#al-apply-template')?.addEventListener('click', () => void this.applyTemplate(container));

    container.querySelectorAll<HTMLButtonElement>('[data-scheck]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const doc = this.activeDoc();
        const prog = lifeStore.get().progress.studio;
        const key = `${doc.id}:${btn.dataset.scheck!}`;
        const nextMap = { ...prog.studyChecklist, [key]: !prog.studyChecklist[key] };
        lifeStore.updateProgress('studio', { studyChecklist: nextMap });
        lifeStore.markHabit('studio');
        this.paintShell(container);
      });
    });

    container.querySelector('#al-board-undo')?.addEventListener('click', () => {
      const prev = this.history.undo(this.pageKey(), this.pageList());
      if (!prev) return showToast('No hay nada que deshacer en esta página');
      this.activeDoc().pages[this.currentPage] = prev;
      this.selectedId = null;
      this.persistActiveDoc();
      this.syncPageUi(container);
      this.redrawFg();
    });

    container.querySelector('#al-board-redo')?.addEventListener('click', () => {
      const next = this.history.redo(this.pageKey(), this.pageList());
      if (!next) return;
      this.activeDoc().pages[this.currentPage] = next;
      this.selectedId = null;
      this.persistActiveDoc();
      this.syncPageUi(container);
      this.redrawFg();
    });

    container.querySelector('#al-board-clear')?.addEventListener('click', async () => {
      if (this.pageList().length === 0) return showToast('Esta página ya está vacía');
      const ok = await askDialog({
        title: 'Limpiar página',
        message: '¿Limpiar anotaciones de esta página? Se borran trazos, figuras, textos y plantilla. Deshacer lo recupera.',
        actions: [{ value: 'ok', label: 'Limpiar página', danger: true }],
      });
      if (!ok) return;
      this.snapshot();
      this.activeDoc().pages[this.currentPage] = [];
      this.selectedId = null;
      this.persistActiveDoc();
      this.syncPageUi(container);
      this.redrawFg();
      showToast('Página limpia. Deshacer la recupera.');
    });

    container.querySelector('#al-export-json')?.addEventListener('click', () => {
      const doc = this.activeDoc();
      const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.title.replace(/[^a-z0-9_-]+/gi, '_')}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    container.querySelector('#al-export-pdf')?.addEventListener('click', async () => {
      const doc = this.activeDoc();
      try {
        const base = doc.kind === 'pdf' ? await getPdfBytes(doc.id) : null;
        const outBytes = await exportAnnotatedPdf(base, doc);
        const blob = new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${doc.title.replace(/[^a-z0-9_-]+/gi, '_')}-anotado.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      } catch {
        showToast('No se pudo exportar el PDF. Inténtalo de nuevo.');
      }
    });

    container.querySelectorAll<HTMLButtonElement>('[data-doc-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeId = btn.dataset.docId!;
        this.currentPage = 1;
        this.selectedId = null;
        this.saveStudioPrefs();
        this.paintShell(container);
      });
    });

    container.querySelectorAll<HTMLButtonElement>('[data-del-doc]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.delDoc!;
        const target = this.docs.find((d) => d.id === id);
        const ok = await askDialog({
          title: 'Eliminar documento',
          message: `¿Eliminar «${target?.title ?? 'este documento'}»? Se borra de este dispositivo y de la nube.`,
          actions: [{ value: 'ok', label: 'Eliminar', danger: true }],
        });
        if (!ok) return;
        if (this.pendingPush?.id === id) {
          window.clearTimeout(this.pushTimer);
          this.pendingPush = null;
        }
        await deleteNotebook(id);
        lifeStore.recordDeletedNotebook(id);
        this.dropPdf(id);
        if (cloudSync.isConfigured() && cloudSync.needsCloudChoice()) {
          showToast('Borrado en este equipo. Abre Nube y elige qué hacer para que también se borre allí.');
        } else {
          const fallbackPath = target?.kind === 'pdf' ? `${cloudSync.getConfig().spaceCode}/${id}.pdf` : undefined;
          void cloudSync.deleteRemoteNotebook(id, target?.pdfStoragePath ?? fallbackPath);
        }
        this.docs = this.docs.filter((d) => d.id !== id);
        if (this.docs.length === 0) await this.bootstrapLocalDocs();
        if (this.activeId === id && this.docs.length > 0) {
          this.activeId = this.docs[0].id;
          this.currentPage = 1;
        }
        this.saveStudioPrefs();
        this.paintShell(container);
      });
    });

    container.querySelector('#al-btn-new-nb')?.addEventListener('click', async () => {
      const num = this.docs.length + 1;
      const nb: NotebookDoc = {
        id: `nb-${Date.now()}`,
        title: `Cuaderno ${num}`,
        kind: 'notebook',
        paper: 'grid',
        pageCount: 1,
        pages: { 1: [] },
        updatedAt: Date.now(),
      };
      this.docs.unshift(nb);
      this.activeId = nb.id;
      this.currentPage = 1;
      this.saveStudioPrefs();
      await saveNotebook(nb);
      this.pushToCloud(nb);
      this.paintShell(container);
    });

    container.querySelector<HTMLInputElement>('#al-pdf-upload')?.addEventListener('change', async (e) => {
      const input = e.target as HTMLInputElement;
      const file = input.files?.[0];
      if (!file) return;
      try {
        await this.importPdfBytes(await file.arrayBuffer(), file.name.replace(/\.pdf$/i, ''), container);
      } catch {
        input.value = '';
        showToast('No se pudo abrir el PDF. Comprueba que no esté dañado ni protegido con clave.');
      }
    });

    this.bindBookSearch(container);

    const textPop = container.querySelector<HTMLDivElement>('#al-text-popover')!;
    const textInput = container.querySelector<HTMLTextAreaElement>('#al-text-box-input')!;

    this.fgCanvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.fgCanvas.setPointerCapture(e.pointerId);
      const [lx, ly] = this.toLogical(e);

      if (this.tool === 'select') {
        this.selectDown(lx, ly);
        return;
      }

      if (this.tool === 'text') {
        this.pendingTextPos = { x: lx, y: ly };
        this.editingId = null;
        this.openTextPopover(textPop, textInput);
        return;
      }

      if (this.tool === 'eraser') {
        if (this.eraseNear(lx, ly)) {
          this.persistActiveDoc();
          this.redrawFg();
        }
        return;
      }

      if (this.tool === 'pen' || this.tool === 'highlighter') {
        const isHi = this.tool === 'highlighter';
        this.activeStroke = {
          id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: 'stroke',
          tool: this.tool,
          points: [[lx, ly]],
          color: this.color,
          width: isHi ? this.strokeWidth * 5.2 : this.strokeWidth,
          alpha: isHi ? 0.34 : 1,
        };
        this.redrawFg();
        return;
      }

      this.activeShape = {
        id: `sh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: this.tool as 'rect' | 'circle' | 'arrow',
        x1: lx,
        y1: ly,
        x2: lx,
        y2: ly,
        color: this.color,
        width: this.strokeWidth,
      };
      this.redrawFg();
    });

    this.fgCanvas.addEventListener('pointermove', (e) => {
      const [lx, ly] = this.toLogical(e);
      if (this.tool === 'select') {
        if (this.drag) this.selectMove(lx, ly);
        else this.hoverCursor(lx, ly);
        return;
      }
      if (!this.activeStroke && !this.activeShape && !(this.tool === 'eraser' && e.buttons === 1)) return;
      if (this.tool === 'eraser' && e.buttons === 1) {
        if (this.eraseNear(lx, ly)) {
          this.persistActiveDoc();
          this.redrawFg();
        }
        return;
      }
      if (this.activeStroke) {
        this.activeStroke.points.push([lx, ly]);
        this.redrawFg();
      } else if (this.activeShape) {
        this.activeShape.x2 = lx;
        this.activeShape.y2 = ly;
        this.redrawFg();
      }
    });

    const commitDraw = () => {
      this.gestureSnap = false;
      if (this.drag) {
        if (this.drag.snapped) this.persistActiveDoc();
        this.drag = null;
        this.updateSelUi();
        return;
      }

      if (this.activeStroke) {
        if (this.activeStroke.points.length === 1) {
          const [px, py] = this.activeStroke.points[0];
          this.activeStroke.points.push([px + 1, py + 1]);
        }
        this.snapshot();
        this.pageList().push(this.activeStroke);
        this.activeStroke = null;
        this.persistActiveDoc();
        this.syncPageUi(container);
        this.redrawFg();
      } else if (this.activeShape) {
        if (Math.hypot(this.activeShape.x2 - this.activeShape.x1, this.activeShape.y2 - this.activeShape.y1) > 8) {
          this.snapshot();
          this.pageList().push(this.activeShape);
          this.persistActiveDoc();
          this.syncPageUi(container);
        }
        this.activeShape = null;
        this.redrawFg();
      }
    };
    this.fgCanvas.addEventListener('pointerup', commitDraw);
    this.fgCanvas.addEventListener('pointercancel', commitDraw);

    this.fgCanvas.addEventListener('dblclick', (e) => {
      if (this.tool !== 'select') return;
      const [lx, ly] = this.toLogical(e);
      const hit = pickElement(this.pageList(), lx, ly, this.measure);
      if (!hit || hit.type !== 'text') return;
      if (isLockedElement(hit)) return showToast('La plantilla está bloqueada. Desbloquéala para editar sus títulos.');
      this.selectedId = hit.id;
      this.editingId = hit.id;
      this.pendingTextPos = null;
      this.openTextPopover(textPop, textInput, hit.text);
      this.redrawFg();
    });

    container.querySelector('#al-sel-del')?.addEventListener('click', () => this.deleteSelected(container));
    container.querySelector('#al-sel-edit')?.addEventListener('click', () => {
      const el = this.selectedElement();
      if (!el || el.type !== 'text') return;
      this.editingId = el.id;
      this.pendingTextPos = null;
      this.openTextPopover(textPop, textInput, el.text);
    });

    const closeText = () => {
      this.pendingTextPos = null;
      this.editingId = null;
      textPop.classList.add('is-hidden');
    };
    const commitText = () => {
      const txt = textInput.value.trim();
      if (txt && this.editingId) {
        const el = this.pageList().find((x) => x.id === this.editingId);
        if (el && el.type === 'text' && el.text !== txt) {
          this.snapshot();
          el.text = txt;
          this.persistActiveDoc();
          this.redrawFg();
          this.updateSelUi();
        }
      } else if (txt && this.pendingTextPos) {
        const { x, y } = this.pendingTextPos;
        const room = blockWidthAt(x, y, this.pageList());
        this.snapshot();
        this.pageList().push({
          id: `tx-${Date.now()}`,
          type: 'text',
          x,
          y,
          text: txt,
          color: this.color,
          fontSize: room < 380 ? 20 : 28,
          maxWidth: room,
        });
        this.persistActiveDoc();
        this.syncPageUi(container);
        this.redrawFg();
      }
      closeText();
    };
    container.querySelector('#al-text-box-ok')?.addEventListener('click', commitText);
    container.querySelector('#al-text-box-cancel')?.addEventListener('click', closeText);
    textInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeText();
      else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) commitText();
    });
  }

  private selectDown(lx: number, ly: number): void {
    const list = this.pageList();
    const current = this.selectedElement();
    if (current) {
      const handle = this.handleAt(current, lx, ly);
      if (handle) {
        this.drag = { mode: 'resize', handle, origin: structuredClone(current), startX: lx, startY: ly, snapped: false };
        return;
      }
    }
    const hit = pickElement(list, lx, ly, this.measure);
    if (!hit) {
      this.selectedId = null;
    } else if (isLockedElement(hit)) {
      this.selectedId = null;
      showToast(isTemplateElement(hit) ? 'La plantilla está bloqueada. Desbloquéala para moverla.' : 'Este elemento está bloqueado.');
    } else {
      this.selectedId = hit.id;
      this.drag = { mode: 'move', origin: structuredClone(hit), startX: lx, startY: ly, snapped: false };
    }
    this.redrawFg();
    this.updateSelUi();
  }

  private selectMove(lx: number, ly: number): void {
    const d = this.drag;
    if (!d) return;
    const dx = lx - d.startX;
    const dy = ly - d.startY;
    if (!d.snapped) {
      if (Math.hypot(dx, dy) < 3) return;
      this.snapshot();
      d.snapped = true;
    }
    const next =
      d.mode === 'move'
        ? moveBoardElement(d.origin, dx, dy)
        : resizeBoardElement(d.origin, d.handle!, lx, ly, this.measure);
    const list = this.pageList();
    const at = list.findIndex((el) => el.id === d.origin.id);
    if (at >= 0) list[at] = next;
    this.redrawFg();
    this.updateSelUi();
  }

  private hoverCursor(lx: number, ly: number): void {
    const el = this.selectedElement();
    const handle = el ? this.handleAt(el, lx, ly) : null;
    const over = !handle && pickElement(this.pageList(), lx, ly, this.measure);
    this.fgCanvas.style.cursor = handle
      ? handle === 'nw' || handle === 'se'
        ? 'nwse-resize'
        : 'nesw-resize'
      : over && !isLockedElement(over)
        ? 'move'
        : 'default';
  }

  public unmount(): void {
    this.layerSeq += 1;
    this.flushPush();
    this.booksModalOpen = false;
    [...this.pdfCache.keys()].forEach((id) => this.dropPdf(id));
    document.removeEventListener('keydown', this.onKey);
    this.resizeObs?.disconnect();
    this.resizeObs = null;
    cloudSync.disconnectRealtime();
    this.containerRef = null;
  }
}
