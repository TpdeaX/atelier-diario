import { DRAWING_LESSONS } from '../data/DrawingBank';
import { CRITICAL_CASES, WRITING_CHALLENGES } from '../data/PersonalDevBank';
import { PHRASES_BANK, VOCABULARY_DECK } from '../data/KnowledgeBank';
import { SINGING_SONGS } from '../data/SingingBank';
import { Icons } from '../icons';
import { cloudSync } from '../services/CloudSync';
import { buildHomeCockpit } from '../services/HomeRecommendations';
import { fetchRandomWikiSummary, WikiSummary } from '../services/OnlineApi';
import { loadSharedRecents, SharedRecentEntry, syncSharedRecents } from '../services/SharedRecent';
import {
  importUmbralBackupJson,
  loadUmbralSnapshot,
  resolveCompanionUrl,
  resolveEcoUrl,
  UmbralSnapshot,
} from '../services/UmbralBridge';
import { lifeStore } from '../state/LifeStore';
import { HabitKey, ModuleId, PracticeModuleId } from '../types';
import { difficultyLabel } from '../ui/DidacticBar';
import { AtelierTrack, MODULE_ORDER, MODULE_UX_META } from '../ui/ModuleMeta';

type TrackFilter = 'all' | AtelierTrack;

interface AtelierModuleCard {
  id: PracticeModuleId;
  title: string;
  track: AtelierTrack;
  trackLabel: string;
  subtitle: string;
  icon: (s?: number) => string;
  habitKey: HabitKey;
  badgeText: string;
  todayRule: string;
}

const GUIDE_SEEN_KEY = 'atelier_home_guide_seen_v1';

const TRACK_TABS: { id: TrackFilter; label: string }[] = [
  { id: 'all', label: 'Todos los talleres (17)' },
  { id: 'estudio', label: 'Mente y Estudio (7)' },
  { id: 'expresion', label: 'Expresión y Arte (5)' },
  { id: 'bienestar', label: 'Bienestar y Vida (5)' },
];

export class HomeView {
  private wikiCache: WikiSummary | null = null;
  private wikiLoading = false;
  private wikiError = '';
  private activeTrack: TrackFilter = 'all';
  private searchQuery = '';
  private lastUmbralSnap: UmbralSnapshot | null = null;
  private forceShowGuide: boolean | null = null;
  private sharedSynced = false;

  private isGuideVisible(doneCount: number, totalXp: number): boolean {
    if (this.forceShowGuide !== null) return this.forceShowGuide;
    try {
      if (localStorage.getItem(GUIDE_SEEN_KEY) === '1') return false;
    } catch {
      // Ignore storage errors
    }
    return doneCount === 0 && totalXp === 0;
  }

  private buildModules(): AtelierModuleCard[] {
    const profile = lifeStore.get();
    const syncConfigured = cloudSync.isConfigured();

    const makeCard = (
      id: PracticeModuleId,
      subtitle: string,
      icon: (s?: number) => string,
      fallbackBadge: string
    ): AtelierModuleCard => {
      const meta = MODULE_UX_META[id];
      return {
        id,
        title: meta.title,
        track: meta.track,
        trackLabel: meta.trackLabel,
        subtitle,
        icon,
        habitKey: meta.habitKey,
        badgeText: profile.todayHabits[meta.habitKey] ? 'Hecho hoy' : fallbackBadge,
        todayRule: meta.todayRule,
      };
    };

    return [
      makeCard(
        'reader',
        profile.bookmarks.length > 0
          ? `${profile.bookmarks.length} marcadores · Lectura rápida y memoria`
          : 'Wikisource, lectura rápida, puntero guía y memoria',
        Icons.book,
        'Lectura'
      ),
      makeCard(
        'studio',
        'Anotaciones vectoriales tipo tablet y biblioteca PDF',
        Icons.tablet,
        syncConfigured ? 'En nube' : 'Cuaderno'
      ),
      makeCard(
        'language',
        `${profile.stats.orthographyCorrect}/${profile.stats.orthographyTotal} aciertos · ${profile.savedWords.length} palabras`,
        Icons.spell,
        'Idioma'
      ),
      makeCard(
        'focuslab',
        `${profile.stats.oratorySessions} exposiciones · ${profile.stats.recallReviewed} evocaciones`,
        Icons.mic,
        'Recall'
      ),
      makeCard(
        'critical',
        `${profile.progress.critical.masteredIds.length}/${CRITICAL_CASES.length} casos · ${profile.progress.critical.decisions.length} matrices`,
        Icons.scale,
        'Criterio'
      ),
      makeCard(
        'typing',
        `Récord PC ${profile.stats.bestWpmPc} · Móvil ${profile.stats.bestWpmMobile} PPM`,
        Icons.keyboard,
        'Velocidad'
      ),
      makeCard(
        'guides',
        `${profile.progress.guides.completedSteps.length} etapas hechas · Rutas guiadas`,
        Icons.youtube,
        'Rutas'
      ),
      makeCard(
        'drawing',
        profile.stats.drawingSheets > 0
          ? `${profile.stats.drawingSheets} láminas · ${DRAWING_LESSONS.length} lecciones`
          : `${DRAWING_LESSONS.length} lecciones guiadas, perspectiva y simetría`,
        Icons.palette,
        'Dibujo'
      ),
      makeCard(
        'calligraphy',
        `${profile.stats.calligraphySheets} hojas practicadas · Pauta 55°`,
        Icons.pen,
        'Trazos'
      ),
      makeCard(
        'singing',
        profile.stats.singingBestCents !== null
          ? `Mejor ±${profile.stats.singingBestCents}c · ${SINGING_SONGS.length} canciones`
          : `${SINGING_SONGS.length} canciones, calentamiento 5 min y afinador`,
        Icons.mic,
        'Voz'
      ),
      makeCard(
        'writing',
        `${profile.progress.writing.completedIds.length}/${WRITING_CHALLENGES.length} retos · Analizador de claridad`,
        Icons.feather,
        'Síntesis'
      ),
      makeCard(
        'mindset',
        `${profile.favoritePhraseIds.length} favoritas · ${profile.customPhrases.length} propias · SCAMPER`,
        Icons.bulb,
        'Ideas'
      ),
      makeCard(
        'compass',
        `${Object.keys(profile.progress.compass.dailyLogs).length} diarios · ${profile.progress.compass.okrs.length}/3 OKRs`,
        Icons.compass,
        'Brújula'
      ),
      makeCard(
        'calm',
        profile.stats.calmSessions > 0
          ? `${profile.stats.calmSessions} sesiones · SOS y ${profile.reframeLog.length} reencuadres`
          : 'SOS Pánico inmediato, 5-4-3-2-1 y respiración',
        Icons.wind,
        'SOS Calma'
      ),
      makeCard(
        'vitality',
        `${profile.progress.vitality.completedRoutines} pausas · Mapa corporal y 21 días`,
        Icons.activity,
        'Postura Pro'
      ),
      makeCard(
        'finance',
        `${profile.progress.finance.transactions.length} movimientos · 50/30/20 y metas`,
        Icons.wallet,
        'Finanzas'
      ),
      makeCard(
        'career',
        `${profile.progress.career.masteredScenarioIds.length}/18 casos · Entrevistas STAR`,
        Icons.briefcase,
        'Carrera'
      ),
    ];
  }

  public render(
    container: HTMLElement,
    navigate: (id: ModuleId) => void,
    openModal?: (m: 'cloud' | 'profile') => void
  ): void {
    const profile = lifeStore.get();
    const doneCount = Object.values(profile.todayHabits).filter(Boolean).length;
    const mastery = lifeStore.getOverallMasterySummary();
    const syncMeta = cloudSync.getSyncMeta();
    const xpRemaining = Math.max(0, mastery.nextLevelXp - mastery.totalXp);
    const guideOpen = this.isGuideVisible(doneCount, mastery.totalXp);

    const dayIdx = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
    const dailyPhrase = PHRASES_BANK[dayIdx % PHRASES_BANK.length];
    const dailyWord = VOCABULARY_DECK[dayIdx % VOCABULARY_DECK.length];
    const cockpit = buildHomeCockpit(profile, mastery.byModule, this.lastUmbralSnap);

    const esc = (s: string) =>
      s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const modules = this.buildModules();
    const iconForModule = (id: ModuleId, size = 15): string => {
      const found = modules.find((m) => m.id === id);
      if (found) return found.icon(size);
      if (id === 'guides') return Icons.youtube(size);
      if (id === 'calm') return Icons.wind(size);
      return Icons.sparkles(size);
    };

    const firstRec = cockpit.recommended[0];
    const firstRecTitle = firstRec ? MODULE_UX_META[firstRec.moduleId].title : 'Ortografía y Léxico';

    const resumeHtml = cockpit.resume
      ? `
        <div class="al-cockpit-resume">
          <div class="al-cockpit-meta-row">
            <span class="al-mastery-badge">${difficultyLabel(cockpit.resume.difficulty)}</span>
            <span class="al-muted">${esc(cockpit.resume.timeLabel)}</span>
          </div>
          <div class="al-cockpit-resume-head">
            <span class="al-cockpit-item-icon" aria-hidden="true">${iconForModule(cockpit.resume.moduleId, 17)}</span>
            <strong class="al-cockpit-resume-title">${esc(cockpit.resume.title)}</strong>
          </div>
          <p class="al-muted" style="margin:0;font-size:0.84rem">${esc(cockpit.resume.detail)}</p>
          <div class="al-tool-group" style="margin-top:8px">
            <button type="button" class="al-btn al-btn-primary" data-nav="${cockpit.resume.moduleId}">
              ${Icons.play(14)}<span>Continuar aquí</span>
            </button>
          </div>
        </div>`
      : `
        <div class="al-cockpit-resume">
          <strong class="al-cockpit-resume-title">Primera sesión del día</strong>
          <div class="al-tool-group" style="margin-top:8px">
            <button type="button" class="al-btn al-btn-primary" data-nav="${firstRec?.moduleId ?? 'language'}">
              ${Icons.play(14)}<span>Empezar: ${esc(firstRecTitle)}</span>
            </button>
          </div>
        </div>`;

    const recentHtml =
      cockpit.recent.length > 0
        ? `
        <div class="al-recent-strip" aria-label="Últimos talleres visitados">
          <span class="al-diff-caption">Recientes:</span>
          ${cockpit.recent
            .map(
              (r) => `
              <button type="button" class="al-step-pill al-recent-pill" data-nav="${r.moduleId}" title="${esc(r.detail)}">
                <span class="al-recent-pill-ico" aria-hidden="true">${iconForModule(r.moduleId, 13)}</span>
                <span>${esc(r.label.split('·')[0].trim())} · ${esc(r.timeLabel)}</span>
              </button>`
            )
            .join('')}
        </div>`
        : '';

    const pendingHtml =
      cockpit.pending.length > 0
        ? cockpit.pending
            .map(
              (item) => `
              <button type="button" class="al-cockpit-item ${item.priority === 'high' ? 'is-priority' : ''}" data-nav="${item.moduleId}">
                <div class="al-cockpit-item-row">
                  <span class="al-cockpit-item-icon ${item.priority === 'high' ? 'is-warn' : ''}" aria-hidden="true">${iconForModule(item.moduleId, 16)}</span>
                  <div class="al-cockpit-item-body">
                    <div class="al-cockpit-item-top">
                      <strong>${esc(item.title)}</strong>
                      <span class="al-mastery-badge ${item.priority === 'high' ? 'is-warn' : ''}">${esc(item.badge)}</span>
                    </div>
                    <span class="al-cockpit-item-sub">${esc(item.subtitle)}</span>
                    <span class="al-cockpit-item-cta">${Icons.arrowUpRight(12)}<span>${esc(item.cta)}${item.durationLabel ? ` · ${esc(item.durationLabel)}` : ''}</span></span>
                  </div>
                </div>
              </button>`
            )
            .join('')
        : `<p class="al-muted" style="margin:4px 0 0;font-size:0.85rem">Todo al día: sin lecturas a medias ni fallos pendientes.</p>`;

    const recommendedHtml = cockpit.recommended
      .map(
        (rec) => `
        <button type="button" class="al-cockpit-item" data-nav="${rec.moduleId}">
          <div class="al-cockpit-item-row">
            <span class="al-cockpit-item-icon" aria-hidden="true">${iconForModule(rec.moduleId, 16)}</span>
            <div class="al-cockpit-item-body">
              <div class="al-cockpit-item-top">
                <strong>${esc(rec.title)}</strong>
                <span class="al-mastery-badge">${esc(rec.badge)}</span>
              </div>
              <span class="al-cockpit-item-sub">${esc(rec.subtitle)}</span>
              <span class="al-cockpit-item-cta">${Icons.arrowUpRight(12)}<span>${esc(rec.cta)}${rec.durationLabel ? ` · ${esc(rec.durationLabel)}` : ''}</span></span>
            </div>
          </div>
        </button>`
      )
      .join('');

    const q = this.searchQuery.trim().toLowerCase();
    const visibleModules = modules.filter((m) => {
      if (this.activeTrack !== 'all' && m.track !== this.activeTrack) return false;
      if (q && !`${m.title} ${m.subtitle} ${m.trackLabel} ${m.badgeText}`.toLowerCase().includes(q)) return false;
      return true;
    });

    const tilesHtml = visibleModules
      .map((item) => {
        const modPct = mastery.byModule[item.id] ?? 0;
        const modDiff = difficultyLabel(lifeStore.getDifficulty(item.id));
        const doneToday = profile.todayHabits[item.habitKey];
        return `
          <button type="button" class="al-dir-card ${doneToday ? 'is-done-today' : ''}" data-nav="${item.id}" data-track="${item.track}" title="${esc(item.todayRule)}">
            <div class="al-mod-head">
              <span class="al-mod-icon-box" aria-hidden="true">${item.icon(16)}</span>
            </div>
            <div class="al-tile-title">
              <strong>${esc(item.title)}</strong>
              <p class="al-tile-sub">${esc(item.subtitle)}</p>
            </div>
            <div class="al-tile-progress" aria-label="Dominio ${modPct}%, dificultad ${modDiff}">
              <div class="al-tile-prog-track">
                <div class="al-tile-prog-fill" style="width:${modPct}%"></div>
              </div>
              <div class="al-tile-prog-meta">
                <span class="${doneToday ? 'is-done-meta' : ''}">${esc(item.badgeText)} · ${esc(modDiff)}</span>
                <strong>${modPct}%</strong>
              </div>
            </div>
          </button>`;
      })
      .join('');

    const habitChips = MODULE_ORDER.map((id) => {
      const meta = MODULE_UX_META[id];
      const done = profile.todayHabits[meta.habitKey];
      return `
        <button type="button" class="al-habit-chip ${done ? 'is-done' : ''}" data-nav="${id}" title="${esc(meta.todayRule)}">
          <span class="al-habit-name">${esc(meta.title)}</span>
          <span class="al-habit-state" aria-hidden="true">${done ? Icons.check(13) : Icons.arrowUpRight(13)}</span>
        </button>
      `;
    }).join('');

    container.innerHTML = `
      <div class="al-page al-home">
        <section class="al-panel al-global-mastery" aria-label="Progreso global de Atelier Diario">
          <div class="al-global-mastery-left">
            <div class="al-level-orb" aria-label="Nivel ${mastery.level}">
              <small>NV</small>
              <span>${mastery.level}</span>
            </div>
            <div>
              <h1 class="al-home-h1">Tu Taller de Hoy</h1>
              <p class="al-muted" style="margin:2px 0 0; font-size:0.84rem;">
                ${doneCount}/${MODULE_ORDER.length} hábitos hoy · ${mastery.totalXp} XP · Faltan ${xpRemaining} XP para Nivel ${mastery.level + 1}
              </p>
            </div>
          </div>

          <div class="al-didactic-progress" style="max-width:300px;">
            <div class="al-didactic-prog-head">
              <span class="al-didactic-label">Avance hacia Nivel ${mastery.level + 1}</span>
              <strong class="al-didactic-pct">${mastery.levelPct}%</strong>
            </div>
            <progress class="al-didactic-meter" value="${mastery.levelPct}" max="100" aria-label="Progreso hacia el siguiente nivel: ${mastery.levelPct}%"></progress>
            <div class="al-didactic-meta">
              <span class="al-inline-ico">${Icons.star(13)}<span>Racha: ${profile.dailyStreak === 1 ? '1 día' : `${profile.dailyStreak} días`}</span></span>
              <span class="al-inline-ico">${Icons.book(13)}<span>Guías vistas: ${profile.progress.tutorialsDone.length}</span></span>
            </div>
          </div>

          <div class="al-tool-group">
            <button type="button" class="al-btn al-btn-sm" id="al-home-help-toggle" aria-expanded="${guideOpen}">
              ${Icons.helpCircle(14)}<span>${guideOpen ? 'Ocultar guía' : '¿Cómo funciona?'}</span>
            </button>
            ${
              syncMeta.configured
                ? `<button type="button" class="al-save-chip is-cloud" id="al-home-sync-now" title="Sincronizar progreso ahora con Supabase">
                    ${Icons.cloud(13)}<span>Nube (${esc(syncMeta.spaceCode)})</span>
                  </button>`
                : `<button type="button" class="al-save-chip is-passive" id="al-home-open-backup" title="Guardado automático en este navegador. Haz clic para respaldo o nube.">
                    ${Icons.check(13)}<span>Auto-guardado local</span>
                  </button>`
            }
            <a class="al-btn" href="${resolveEcoUrl('directorio')}" title="Volver al portal principal con UNUmbral y OMNI ARENA">Directorio del Ecosistema →</a>
          </div>
        </section>

        <section class="al-cockpit-grid" aria-label="Continuar y recomendaciones de Atelier">
          <article class="al-panel al-cockpit-card is-active-leg">
            <div class="al-card-head">
              <h2 class="al-card-title-ico"><span class="al-head-ico" aria-hidden="true">${Icons.play(14)}</span><span>Donde lo dejaste</span></h2>
            </div>
            ${resumeHtml}
            ${recentHtml}
            <div id="al-shared-recent"></div>
          </article>

          <article class="al-panel al-cockpit-card">
            <div class="al-card-head">
              <h2 class="al-card-title-ico"><span class="al-head-ico is-warn" aria-hidden="true">${Icons.bell(14)}</span><span>Pendientes (${cockpit.pending.length})</span></h2>
            </div>
            <div class="al-cockpit-list">${pendingHtml}</div>
          </article>

          <article class="al-panel al-cockpit-card">
            <div class="al-card-head">
              <h2 class="al-card-title-ico"><span class="al-head-ico" aria-hidden="true">${Icons.sparkles(14)}</span><span>Recomendado ahora</span></h2>
            </div>
            <div class="al-cockpit-list">${recommendedHtml}</div>
          </article>
        </section>

        ${
          guideOpen
            ? `
          <section class="al-panel al-onboard-strip" aria-label="Guía rápida de inicio">
            <div class="al-onboard-head">
              <div>
                <strong>¿Por dónde empiezo?</strong>
                <p class="al-muted">Elige una actividad según tu tiempo. No hace falta hacer los 17 talleres.</p>
              </div>
              <button type="button" class="al-btn al-btn-sm" id="al-home-guide-dismiss">Entendido</button>
            </div>
            <div class="al-onboard-picks">
              <button type="button" class="al-btn al-btn-sm al-btn-primary" data-nav="language">${Icons.spell(14)}<span>5 min · Ortografía y Léxico</span></button>
              <button type="button" class="al-btn al-btn-sm" data-nav="drawing">${Icons.palette(14)}<span>5 min · Taller de Dibujo</span></button>
              <button type="button" class="al-btn al-btn-sm" data-nav="calm">${Icons.wind(14)}<span>2 min · Centro de Calma</span></button>
            </div>
          </section>`
            : ''
        }

        <section class="al-dir-toolbar" aria-label="Filtrar talleres de Atelier Diario">
          <div class="al-seg-tabs" role="tablist">
            ${TRACK_TABS.map(
              (t) => `
              <button type="button" class="al-seg-btn ${this.activeTrack === t.id ? 'is-active' : ''}" data-track-tab="${t.id}" role="tab" aria-selected="${this.activeTrack === t.id ? 'true' : 'false'}">
                <span class="al-inline-ico">${t.id === 'all' ? Icons.grid(14) : t.id === 'estudio' ? Icons.book(14) : t.id === 'expresion' ? Icons.palette(14) : Icons.heartPulse(14)}<span>${t.label}</span></span>
              </button>`
            ).join('')}
          </div>

          <div class="al-home-search-wrap">
            <span class="al-search-ico" aria-hidden="true">${Icons.search(15)}</span>
            <input
              type="search"
              id="al-home-search"
              class="al-home-search"
              value="${esc(this.searchQuery)}"
              placeholder="Buscar taller (ej. dibujo, finanzas, calma)..."
              aria-label="Buscar taller de Atelier Diario"
            />
          </div>
        </section>

        ${
          q || this.activeTrack !== 'all'
            ? `<div class="al-search-count-bar">
                <span>Mostrando <strong>${visibleModules.length}</strong> de ${modules.length} talleres</span>
                ${q ? `<button type="button" class="al-link-btn" id="al-clear-inline-search">Limpiar filtro</button>` : ''}
              </div>`
            : ''
        }

        <section class="al-dir-grid" aria-label="Los 17 talleres de Atelier Diario">
          ${
            tilesHtml ||
            `<div class="al-panel al-muted" style="grid-column:1 / -1;">Sin talleres que coincidan con «${esc(this.searchQuery)}». <button type="button" class="al-link-btn" id="al-clear-home-search">Limpiar búsqueda</button></div>`
          }
        </section>

        <section class="al-pulse-row">
          <div class="al-panel al-habits-card">
            <div class="al-card-head">
              <div>
                <h2 class="al-card-title-ico"><span class="al-head-ico" aria-hidden="true">${Icons.activity(14)}</span><span>Ritmo de hoy (${doneCount}/${MODULE_ORDER.length})</span></h2>
                <p class="al-muted" style="margin:3px 0 0;font-size:0.8rem;">Se marcan solos al completar una actividad.</p>
              </div>
              <span class="al-streak-badge al-inline-ico">${Icons.star(13)}<span>${profile.dailyStreak === 1 ? '1 día seguido' : `${profile.dailyStreak} días seguidos`}</span></span>
            </div>
            <div class="al-habits-list">${habitChips}</div>
            <div class="al-mini-metrics">
              <div><span>Dibujo</span><strong>${profile.stats.drawingSheets} ${profile.stats.drawingSheets === 1 ? 'lámina' : 'láminas'}</strong></div>
              <div><span>Ortografía</span><strong>${profile.stats.orthographyCorrect}/${profile.stats.orthographyTotal} aciertos</strong></div>
              <div><span>Récord tipeo</span><strong>${profile.stats.bestWpmPc} PC · ${profile.stats.bestWpmMobile} Móv PPM</strong></div>
              <div><span>Calma</span><strong>${profile.stats.calmSessions} ${profile.stats.calmSessions === 1 ? 'sesión' : 'sesiones'}</strong></div>
            </div>
          </div>

          <section class="al-panel al-umbral-bridge" id="al-umbral-bridge">
            <div class="al-card-head">
              <div>
                <h2>Pulso académico (UNUmbral)</h2>
                <p class="al-muted" id="al-umbral-status">Consultando horario y tareas...</p>
              </div>
              <div class="al-tool-group">
                <label class="al-btn" title="Importar respaldo JSON exportado desde UNUmbral">
                  <span>Importar JSON</span>
                  <input type="file" id="al-umbral-file" accept=".json,application/json" style="display:none" />
                </label>
                <a class="al-btn al-btn-primary" href="${resolveCompanionUrl('unumbral')}">Abrir UNUmbral</a>
              </div>
            </div>
            <div id="al-umbral-body" class="al-umbral-grid"></div>
          </section>
        </section>

        <section class="al-capsules-grid">
          <article class="al-panel al-capsule">
            <div class="al-card-head">
              <h2>Palabra útil del día</h2>
              <button type="button" class="al-link-btn" data-nav="language">Practicar léxico</button>
            </div>
            <div class="al-word-big">${dailyWord.word}</div>
            <p class="al-capsule-text">${dailyWord.meaning}</p>
            <p class="al-capsule-sub">Úsala en lugar de: <em>«${dailyWord.replaces ?? 'algo genérico'}»</em> · Ej: ${dailyWord.example}</p>
          </article>

          <article class="al-panel al-capsule">
            <div class="al-card-head">
              <h2>Idea para recordar</h2>
              <button type="button" class="al-link-btn" data-nav="mindset">Ver cuaderno</button>
            </div>
            <blockquote class="al-quote-mini">«${dailyPhrase.quote}»</blockquote>
            <p class="al-capsule-text">${dailyPhrase.meaning}</p>
            <p class="al-capsule-sub"><strong>Reto:</strong> ${dailyPhrase.dailyAction}</p>
          </article>

          <article class="al-panel al-capsule">
            <div class="al-card-head">
              <h2>Dato vivo de Wikipedia</h2>
              <button type="button" class="al-icon-btn" id="al-wiki-refresh" title="Cargar otro tema" aria-label="Cargar otro tema de Wikipedia">${Icons.refresh(16)}</button>
            </div>
            <div id="al-wiki-slot"></div>
          </article>
        </section>
      </div>
    `;

    container.querySelector('#al-home-help-toggle')?.addEventListener('click', () => {
      this.forceShowGuide = !guideOpen;
      try {
        if (!this.forceShowGuide) localStorage.setItem(GUIDE_SEEN_KEY, '1');
      } catch {
        // Ignore storage error
      }
      this.render(container, navigate, openModal);
    });

    container.querySelector('#al-home-guide-dismiss')?.addEventListener('click', () => {
      this.forceShowGuide = false;
      try {
        localStorage.setItem(GUIDE_SEEN_KEY, '1');
      } catch {
        // Ignore storage error
      }
      this.render(container, navigate, openModal);
    });

    container.querySelector('#al-home-open-backup')?.addEventListener('click', () => {
      openModal?.('cloud');
    });

    container.querySelector('#al-home-sync-now')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget as HTMLButtonElement;
      const span = btn.querySelector('span');
      if (span) span.textContent = 'Sincronizando...';
      const ok = await lifeStore.pushNow();
      if (span) {
        span.textContent = ok ? 'Sincronizado ahora' : 'Guardado local (sin red)';
      }
      btn.classList.add('is-saved-flash');
      window.setTimeout(() => btn.classList.remove('is-saved-flash'), 1200);
    });

    container.querySelectorAll<HTMLElement>('[data-nav]').forEach((el) => {
      el.addEventListener('click', () => navigate(el.dataset.nav as ModuleId));
    });

    container.querySelectorAll<HTMLButtonElement>('[data-track-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTrack = btn.dataset.trackTab as TrackFilter;
        this.render(container, navigate, openModal);
      });
    });

    const searchInput = container.querySelector<HTMLInputElement>('#al-home-search');
    searchInput?.addEventListener('input', () => {
      const pos = searchInput.selectionStart ?? searchInput.value.length;
      this.searchQuery = searchInput.value;
      this.render(container, navigate, openModal);
      const nextInput = container.querySelector<HTMLInputElement>('#al-home-search');
      if (nextInput) {
        nextInput.focus();
        nextInput.setSelectionRange(pos, pos);
      }
    });

    container.querySelector('#al-clear-home-search')?.addEventListener('click', () => {
      this.searchQuery = '';
      this.activeTrack = 'all';
      this.render(container, navigate, openModal);
    });

    container.querySelector('#al-clear-inline-search')?.addEventListener('click', () => {
      this.searchQuery = '';
      this.activeTrack = 'all';
      this.render(container, navigate, openModal);
    });

    const sharedSlot = container.querySelector<HTMLDivElement>('#al-shared-recent')!;
    const paintShared = (list: SharedRecentEntry[]) => {
      // Lo de Atelier ya sale en «Recientes»; aquí solo las otras apps.
      const others = list.filter((e) => e.app !== 'atelier').slice(0, 4);
      const appName = { unumbral: 'UNUmbral', arena: 'OMNI ARENA', directorio: 'Directorio', atelier: 'Atelier' };
      sharedSlot.innerHTML = others.length
        ? `<div class="al-recent-strip" aria-label="Recientes en otras apps">
            <span class="al-diff-caption">En otras apps:</span>
            ${others
              .map(
                (e) =>
                  `<a class="al-step-pill al-recent-pill" href="${esc(e.href)}" title="${esc(e.subtitle)}"><span>${appName[e.app]} · ${esc(e.title)}</span></a>`
              )
              .join('')}
          </div>`
        : '';
    };
    paintShared(loadSharedRecents());
    // En segundo plano y una vez por sesión: un fallo de nube no bloquea ni repinta la portada.
    if (!this.sharedSynced) {
      this.sharedSynced = true;
      void syncSharedRecents().then(paintShared, () => {});
    }

    const wikiSlot = container.querySelector<HTMLDivElement>('#al-wiki-slot')!;
    const refreshBtn = container.querySelector<HTMLButtonElement>('#al-wiki-refresh')!;

    const renderWikiSlot = () => {
      if (this.wikiLoading) {
        wikiSlot.innerHTML = `<p class="al-muted">Consultando artículo en español...</p>`;
      } else if (this.wikiError) {
        wikiSlot.innerHTML = `<p class="al-muted">${this.wikiError}</p>`;
      } else if (this.wikiCache) {
        wikiSlot.innerHTML = `
          <div class="al-wiki-title">${esc(this.wikiCache.title)}</div>
          <p class="al-capsule-text">${esc(this.wikiCache.extract.slice(0, 200))}${this.wikiCache.extract.length > 200 ? '…' : ''}</p>
        `;
      }
    };

    const loadWiki = async () => {
      this.wikiLoading = true;
      this.wikiError = '';
      renderWikiSlot();
      try {
        this.wikiCache = await fetchRandomWikiSummary();
      } catch {
        this.wikiError = 'No se pudo cargar Wikipedia ahora. Pulsa recargar.';
      } finally {
        this.wikiLoading = false;
        renderWikiSlot();
      }
    };

    refreshBtn.addEventListener('click', () => void loadWiki());
    if (!this.wikiCache) {
      void loadWiki();
    } else {
      renderWikiSlot();
    }

    const umbralStatus = container.querySelector<HTMLElement>('#al-umbral-status')!;
    const umbralBody = container.querySelector<HTMLElement>('#al-umbral-body')!;
    const fileInput = container.querySelector<HTMLInputElement>('#al-umbral-file')!;

    const paintUmbral = (snap: UmbralSnapshot) => {
      this.lastUmbralSnap = snap;
      if (snap.source === 'none') {
        umbralStatus.textContent =
          'Aún no hay datos de UNUmbral en este navegador. Abre UNUmbral o configura la nube para ver tu horario y tareas aquí.';
        umbralBody.innerHTML = `
          <div class="al-umbral-empty">
            <p class="al-muted" style="margin:0;font-size:0.84rem;">Cuando uses UNUmbral en este dispositivo o en la misma nube, aquí verás tus huecos libres y entregas prioritarias.</p>
            ${openModal ? '<div class="al-tool-group"><button type="button" class="al-btn al-btn-sm" id="al-umbral-open-cloud">Conectar Supabase</button></div>' : ''}
          </div>
        `;
        umbralBody.querySelector('#al-umbral-open-cloud')?.addEventListener('click', () => openModal?.('cloud'));
        return;
      }
      const originLabel =
        snap.source === 'indexeddb'
          ? 'En vivo desde UNUmbral'
          : snap.source === 'supabase'
            ? 'Sincronizado desde la nube'
            : 'Respaldo JSON cargado';
      umbralStatus.textContent = `${originLabel} · ${snap.todayClassesCount} clases hoy · ${snap.pendingCount} tareas pendientes`;

      const gapHtml = snap.freeGaps.length
        ? snap.freeGaps
            .slice(0, 2)
            .map(
              (g) => `
          <div class="al-umbral-chip">
            <strong>Hueco libre (${g.duracionMin} min)</strong>
            <span>${g.inicioLabel} – ${g.finLabel} · Ideal para lectura o 5 min de canto</span>
          </div>`
            )
            .join('')
        : '<div class="al-umbral-chip"><strong>Sin huecos largos entre clases hoy</strong><span>Puedes hacer 1 reto corto de ortografía o respiración.</span></div>';

      const taskHtml = snap.criticalTasks.length
        ? snap.criticalTasks
            .slice(0, 2)
            .map(
              (t) => `
          <div class="al-umbral-chip is-critical">
            <strong>Entrega crítica (Nv ${t.importancia ?? 4})</strong>
            <span>${t.titulo ?? 'Tarea pendiente'}</span>
          </div>`
            )
            .join('')
        : '<div class="al-umbral-chip"><strong>Sin entregas críticas urgentes</strong><span>Buen día para avanzar con calma.</span></div>';

      umbralBody.innerHTML = gapHtml + taskHtml;
    };

    void loadUmbralSnapshot().then(paintUmbral);

    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        const txt = await file.text();
        const snap = importUmbralBackupJson(txt);
        paintUmbral(snap);
      } catch {
        umbralStatus.textContent = 'No se pudo leer ese archivo JSON de respaldo.';
      }
    });
  }
}
