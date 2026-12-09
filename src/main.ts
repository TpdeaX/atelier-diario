import './style.css';
import './styles/upgrades-core.css';
import './styles/upgrades-modules.css';
import { Icons } from './icons';
import { cloudSync } from './services/CloudSync';
import { initEcosystemRealtime } from './services/EcosystemSync';
import { recordSharedRecent } from './services/SharedRecent';
import { resolveEcoUrl } from './services/UmbralBridge';
import { directoryStore } from './state/DirectoryStore';
import { lifeStore } from './state/LifeStore';
import { ModuleId, PracticeModuleId, parseHashRoute } from './types';
import { bindCustomControls, closeUniversalPickers } from './ui/CustomControls';
import { EcosystemModals } from './ui/EcosystemModals';
import { AtelierTrack, MODULE_ORDER, MODULE_UX_META } from './ui/ModuleMeta';
import { atelierTourSteps, closeSpotlightTour, openSpotlightTour } from './ui/SpotlightTour';
import { CalligraphyView } from './views/CalligraphyView';
import { CalmView } from './views/CalmView';
import { CareerView } from './views/CareerView';
import { CompassView } from './views/CompassView';
import { CriticalView } from './views/CriticalView';
import { DrawingView } from './views/DrawingView';
import { FinanceView } from './views/FinanceView';
import { FocusLabView } from './views/FocusLabView';
import { GuidesView } from './views/GuidesView';
import { HomeView } from './views/HomeView';
import { LanguageView } from './views/LanguageView';
import { MindsetView } from './views/MindsetView';
import { ReaderView } from './views/ReaderView';
import { SingingView } from './views/SingingView';
import { StudioView } from './views/StudioView';
import { TypingView } from './views/TypingView';
import { VitalityView } from './views/VitalityView';
import { WritingView } from './views/WritingView';

const MODULE_ICONS: Record<PracticeModuleId, (s?: number) => string> = {
  reader: Icons.book,
  studio: Icons.tablet,
  calligraphy: Icons.pen,
  drawing: Icons.palette,
  typing: Icons.keyboard,
  language: Icons.spell,
  mindset: Icons.bulb,
  focuslab: Icons.mic,
  singing: Icons.mic,
  calm: Icons.wind,
  critical: Icons.scale,
  writing: Icons.feather,
  finance: Icons.wallet,
  vitality: Icons.activity,
  compass: Icons.compass,
  career: Icons.briefcase,
  guides: Icons.youtube,
};

const NAV_ITEMS: { id: ModuleId; label: string; icon: (s?: number) => string }[] = [
  { id: 'home', label: 'Inicio Atelier', icon: Icons.home },
  ...MODULE_ORDER.map((id) => ({
    id,
    label: MODULE_UX_META[id].navLabel,
    icon: MODULE_ICONS[id],
  })),
];

const root = document.getElementById('app')!;
const homeView = new HomeView();
const readerView = new ReaderView();
const studioView = new StudioView();
const calligraphyView = new CalligraphyView();
const drawingView = new DrawingView();
const typingView = new TypingView();
const languageView = new LanguageView();
const mindsetView = new MindsetView();
const focusLabView = new FocusLabView();
const singingView = new SingingView();
const calmView = new CalmView();
const criticalView = new CriticalView();
const writingView = new WritingView();
const financeView = new FinanceView();
const vitalityView = new VitalityView();
const compassView = new CompassView();
const careerView = new CareerView();
const guidesView = new GuidesView();

const initialRoute = parseHashRoute(window.location.hash);
let currentModule: ModuleId = initialRoute.moduleId;
let pendingSos = initialRoute.sos;

const modals = new EcosystemModals(() => renderApp());

function applyTheme(): void {
  const theme = lifeStore.get().theme;
  document.documentElement.setAttribute('data-theme', theme);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme === 'night' ? '#0F1311' : '#FAFBF8');
  }
}

function trackRecent(id: ModuleId): void {
  if (id === 'home') return;
  const meta = MODULE_UX_META[id];
  recordSharedRecent({
    app: 'atelier',
    id,
    title: meta.title,
    subtitle: meta.trackLabel,
    href: resolveEcoUrl('atelier', { hash: id, carryTheme: false }),
  });
}

function navigate(next: ModuleId, options?: { sos?: boolean }): void {
  closeUniversalPickers();
  closeSpotlightTour();
  if (currentModule !== 'home' && currentModule !== next) {
    lifeStore.recordModuleVisit(currentModule);
  }
  if (currentModule === 'singing' && next !== 'singing') {
    singingView.unmount();
  }
  if (currentModule === 'calm' && next !== 'calm') {
    calmView.unmount();
  }
  if (currentModule === 'drawing' && next !== 'drawing') {
    drawingView.unmount();
  }
  if (currentModule === 'typing' && next !== 'typing') {
    typingView.unmount();
  }
  if (currentModule === 'studio' && next !== 'studio') {
    studioView.unmount();
  }
  if (currentModule === 'focuslab' && next !== 'focuslab') {
    focusLabView.unmount();
  }
  if (currentModule === 'vitality' && next !== 'vitality') {
    vitalityView.unmount();
  }
  if (currentModule === 'compass' && next !== 'compass') {
    compassView.unmount();
  }
  if (currentModule === 'career' && next !== 'career') {
    careerView.unmount();
  }
  if (currentModule === 'reader' && next !== 'reader') {
    readerView.unmount();
  }
  if (currentModule === 'mindset' && next !== 'mindset') {
    mindsetView.unmount();
  }
  if (currentModule === 'calligraphy' && next !== 'calligraphy') {
    calligraphyView.unmount();
  }
  currentModule = next;
  if (next !== 'home') {
    lifeStore.recordModuleVisit(next);
    trackRecent(next);
  }
  pendingSos = Boolean(options?.sos && next === 'calm');
  const nextHash =
    next === 'home' ? './' : next === 'calm' && pendingSos ? '#calm?sos=1' : `#${next}`;
  if (window.location.hash !== (nextHash === './' ? '' : nextHash)) {
    history.pushState(null, '', nextHash);
  }
  renderApp();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function openWorkshopDrawer(trigger: HTMLElement): void {
  let dlg = document.getElementById('al-workshop-drawer-dialog') as HTMLDialogElement | null;
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'al-workshop-drawer-dialog';
    dlg.className = 'al-picker-dialog';
    document.body.appendChild(dlg);
  }

  const profile = lifeStore.get();
  const isMobile = window.innerWidth < 640;
  dlg.classList.toggle('is-mobile', isMobile);
  dlg.classList.toggle('is-desktop', !isMobile);

  const tracks: { id: AtelierTrack; title: string }[] = [
    { id: 'estudio', title: 'Mente y Estudio (7)' },
    { id: 'expresion', title: 'Expresión y Arte (5)' },
    { id: 'bienestar', title: 'Bienestar y Vida (5)' },
  ];

  const closeDlg = () => {
    trigger.setAttribute('aria-expanded', 'false');
    if (dlg?.open) dlg.close();
    if (dlg) dlg.className = 'al-picker-dialog';
  };

  dlg.innerHTML = `
    <div class="al-picker-sheet al-workshop-sheet" role="dialog" aria-label="Cambiar de taller">
      <div class="al-picker-head">
        <strong>Todos los talleres (17)</strong>
        <button type="button" class="al-icon-btn al-picker-close" aria-label="Cerrar">×</button>
      </div>
      <div class="al-picker-list al-workshop-groups">
        ${tracks
          .map((tr) => {
            const items = MODULE_ORDER.filter((id) => MODULE_UX_META[id].track === tr.id);
            return `
              <div class="al-workshop-group">
                <div class="al-workshop-group-title">${tr.title}</div>
                ${items
                  .map((id) => {
                    const meta = MODULE_UX_META[id];
                    const done = profile.todayHabits[meta.habitKey];
                    const active = currentModule === id;
                    return `
                      <button type="button" class="al-picker-opt ${active ? 'is-selected' : ''}" data-pick-mod="${id}">
                        <span class="al-inline-ico">${MODULE_ICONS[id](15)}<span>${meta.title}</span></span>
                        <span class="al-workshop-opt-badges">
                          ${done ? '<span class="al-mastery-badge">Hecho</span>' : ''}
                          ${active ? Icons.check(15) : ''}
                        </span>
                      </button>
                    `;
                  })
                  .join('')}
              </div>
            `;
          })
          .join('')}
      </div>
    </div>
  `;

  if (!isMobile) {
    const sheet = dlg.querySelector<HTMLElement>('.al-picker-sheet');
    if (sheet) {
      const rect = trigger.getBoundingClientRect();
      const width = Math.min(400, window.innerWidth - 24);
      const left = Math.max(12, Math.min(window.innerWidth - width - 12, rect.left));
      const maxH = Math.max(240, Math.min(520, window.innerHeight - rect.bottom - 18));
      sheet.style.position = 'fixed';
      sheet.style.top = `${rect.bottom + 6}px`;
      sheet.style.left = `${left}px`;
      sheet.style.width = `${width}px`;
      sheet.style.maxHeight = `${maxH}px`;
    }
  }

  dlg.onclick = (e) => {
    if (e.target === dlg) closeDlg();
  };
  dlg.oncancel = () => trigger.setAttribute('aria-expanded', 'false');
  dlg.querySelector('.al-picker-close')?.addEventListener('click', closeDlg);
  dlg.querySelectorAll<HTMLButtonElement>('[data-pick-mod]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextId = btn.dataset.pickMod as ModuleId;
      closeDlg();
      navigate(nextId);
    });
  });

  trigger.setAttribute('aria-expanded', 'true');
  if (dlg.open) dlg.close();
  document.body.appendChild(dlg);
  dlg.showModal();
}

function renderEcoSwitch(): string {
  return `
    <nav class="eco-switch" aria-label="Aplicaciones del ecosistema">
      <a class="eco-switch-link" data-eco-app="directorio" href="${resolveEcoUrl('directorio')}">
        <span class="eco-swatch is-dir" aria-hidden="true"></span>
        <span class="eco-label-full">Directorio</span><span class="eco-label-short">Directorio</span>
      </a>
      <a class="eco-switch-link is-current" data-eco-app="atelier" aria-current="page" href="${resolveEcoUrl('atelier')}">
        <span class="eco-swatch is-atelier" aria-hidden="true"></span>
        <span class="eco-label-full">Atelier Diario</span><span class="eco-label-short">Atelier</span>
      </a>
      <a class="eco-switch-link" data-eco-app="unumbral" href="${resolveEcoUrl('unumbral')}">
        <span class="eco-swatch is-unu" aria-hidden="true"></span>
        <span class="eco-label-full">UNUmbral</span><span class="eco-label-short">UNUmbral</span>
      </a>
      <a class="eco-switch-link" data-eco-app="arena" href="${resolveEcoUrl('arena')}">
        <span class="eco-swatch is-arena" aria-hidden="true"></span>
        <span class="eco-label-full">OMNI ARENA</span><span class="eco-label-short">Arena</span>
      </a>
    </nav>
  `;
}

function renderApp(): void {
  applyTheme();
  const theme = lifeStore.get().theme;
  const dir = directoryStore.get();
  const syncMeta = cloudSync.getSyncMeta();
  const cloudLabel = syncMeta.configured
    ? syncMeta.lastError
      ? 'Modo local'
      : `Nube · ${syncMeta.spaceCode}`
    : 'Respaldo / Nube';
  const currentMeta = currentModule !== 'home' ? MODULE_UX_META[currentModule] : null;

  root.innerHTML = `
    <div class="al-shell">
      ${renderEcoSwitch()}
      <header class="al-topbar">
        <div class="al-topbar-main">
          <button type="button" class="al-brand" data-route="home" aria-label="Ir al inicio de Atelier Diario">
            <span class="al-brand-emblem" aria-hidden="true">
              <span class="al-brand-emblem-core">${Icons.book(17)}</span>
            </span>
            <span class="al-brand-copy">
              <span class="al-brand-name">Atelier Diario</span>
              <span class="al-brand-sub">17 talleres de estudio, arte y bienestar</span>
            </span>
          </button>

          <div class="al-topbar-actions">
            <button type="button" class="al-btn al-tour-btn" id="al-open-tour" title="Guía paso a paso" aria-label="Guía paso a paso">
              ${Icons.helpCircle(15)}<span>Guía</span>
            </button>
            <button type="button" class="al-cloud-pill ${syncMeta.configured ? 'is-live' : ''} ${syncMeta.lastError ? 'is-err' : ''}" id="al-open-cloud" title="Abrir respaldo en archivo y sincronización en la nube">
              ${Icons.cloud(14)}
              <span>${cloudLabel}</span>
            </button>

            <button type="button" class="al-btn al-theme-btn" id="al-theme-toggle" title="${theme === 'day' ? 'Estás en Modo Día. Clic para cambiar a Modo Noche' : 'Estás en Modo Noche. Clic para cambiar a Modo Día'}" aria-pressed="${theme === 'night'}">
              ${theme === 'day' ? Icons.sun(15) : Icons.moon(15)}
              <span>${theme === 'day' ? 'Modo Día' : 'Modo Noche'}</span>
            </button>

            <button type="button" class="al-profile-chip" id="al-open-profile" title="Editar perfil y preferencias">
              <span class="al-avatar">${dir.userInitials}</span>
              <span class="al-profile-meta">
                <strong>${dir.userName}</strong>
                <small>${dir.userSubtitle}</small>
              </span>
              ${Icons.chevronDown(13)}
            </button>

            <button type="button" class="al-btn al-sos-pill-btn" id="al-open-sos" title="Abrir modo SOS Pánico Ahora">
              ${Icons.heartPulse(14)}
              <span>SOS Calma</span>
            </button>
          </div>
        </div>

        ${
          currentModule !== 'home'
            ? `
          <div class="al-subnav-bar">
            <button type="button" class="al-back-dir-btn" data-route="home">
              ${Icons.home(15)}<span>Inicio Atelier</span>
            </button>
            <button
              type="button"
              class="al-subnav-picker-btn"
              id="al-subnav-picker-btn"
              aria-haspopup="dialog"
              aria-expanded="false"
              title="Ver todos los talleres agrupados por categoría"
            >
              <span>${currentMeta ? currentMeta.title : 'Talleres (17)'}</span>
              ${Icons.chevronDown(14)}
            </button>
            <div class="al-nav-scroll-wrap">
              <button type="button" class="al-nav-arrow" id="al-nav-prev" aria-label="Desplazar talleres a la izquierda" hidden>${Icons.chevronLeft(14)}</button>
              <nav class="al-nav" id="al-subnav-list" aria-label="Talleres de Atelier Diario">
                ${NAV_ITEMS.filter((i) => i.id !== 'home')
                  .map(
                    (item) => `
                    <button type="button" class="al-nav-btn ${currentModule === item.id ? 'is-active' : ''}" data-route="${item.id}">
                      ${item.icon(15)}
                      <span>${item.label}</span>
                    </button>`
                  )
                  .join('')}
              </nav>
              <button type="button" class="al-nav-arrow" id="al-nav-next" aria-label="Desplazar talleres a la derecha" hidden>${Icons.chevronRight(14)}</button>
            </div>
          </div>`
            : ''
        }
      </header>

      <main class="al-main" id="al-main"></main>
      ${modals.render()}
    </div>
  `;

  root.querySelector('#al-open-tour')!.addEventListener('click', () => openSpotlightTour(atelierTourSteps(currentModule)));
  root.querySelector('#al-open-sos')!.addEventListener('click', () => navigate('calm', { sos: true }));
  root.querySelector('#al-open-cloud')!.addEventListener('click', () => modals.open('cloud'));
  root.querySelector('#al-open-profile')!.addEventListener('click', () => modals.open('profile'));

  root.querySelector('#al-theme-toggle')!.addEventListener('click', () => {
    const next = lifeStore.get().theme === 'day' ? 'night' : 'day';
    lifeStore.setTheme(next);
    renderApp();
  });

  root.querySelectorAll<HTMLButtonElement>('[data-route]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.route as ModuleId));
  });

  const pickerBtn = root.querySelector<HTMLButtonElement>('#al-subnav-picker-btn');
  pickerBtn?.addEventListener('click', () => openWorkshopDrawer(pickerBtn));

  const subnavList = root.querySelector<HTMLElement>('#al-subnav-list');
  const prevBtn = root.querySelector<HTMLButtonElement>('#al-nav-prev');
  const nextBtn = root.querySelector<HTMLButtonElement>('#al-nav-next');
  if (subnavList && prevBtn && nextBtn) {
    const updateNavArrows = () => {
      const canLeft = subnavList.scrollLeft > 8;
      const canRight = subnavList.scrollLeft + subnavList.clientWidth < subnavList.scrollWidth - 8;
      prevBtn.hidden = !canLeft;
      nextBtn.hidden = !canRight;
    };
    prevBtn.addEventListener('click', () => {
      subnavList.scrollBy({ left: -240, behavior: 'smooth' });
    });
    nextBtn.addEventListener('click', () => {
      subnavList.scrollBy({ left: 240, behavior: 'smooth' });
    });
    subnavList.addEventListener('scroll', updateNavArrows, { passive: true });
    window.requestAnimationFrame(() => {
      const activeBtn = subnavList.querySelector<HTMLElement>('.al-nav-btn.is-active');
      activeBtn?.scrollIntoView({ inline: 'center', block: 'nearest' });
      updateNavArrows();
    });
  }

  modals.bind(root);

  const mainEl = root.querySelector<HTMLElement>('#al-main')!;
  switch (currentModule) {
    case 'home':
      homeView.render(mainEl, navigate, (m) => modals.open(m));
      break;
    case 'reader':
      readerView.render(mainEl, {
        onOpenStudio: () => navigate('studio'),
      });
      break;
    case 'studio':
      void studioView.render(mainEl, {
        onOpenCloudModal: () => modals.open('cloud'),
      });
      break;
    case 'calligraphy':
      calligraphyView.render(mainEl);
      break;
    case 'drawing':
      drawingView.render(mainEl);
      break;
    case 'typing':
      typingView.render(mainEl);
      break;
    case 'language':
      languageView.render(mainEl);
      break;
    case 'mindset':
      mindsetView.render(mainEl);
      break;
    case 'focuslab':
      focusLabView.render(mainEl);
      break;
    case 'singing':
      singingView.render(mainEl);
      break;
    case 'calm':
      if (pendingSos) {
        pendingSos = false;
        calmView.enterSosMode(mainEl);
      } else {
        calmView.render(mainEl);
      }
      break;
    case 'critical':
      criticalView.render(mainEl);
      break;
    case 'writing':
      writingView.render(mainEl);
      break;
    case 'finance':
      financeView.render(mainEl);
      break;
    case 'vitality':
      vitalityView.render(mainEl);
      break;
    case 'compass':
      compassView.render(mainEl, navigate);
      break;
    case 'career':
      careerView.render(mainEl);
      break;
    case 'guides':
      guidesView.render(mainEl, navigate);
      break;
  }

  bindCustomControls(mainEl);
}

cloudSync.onStatusChange(() => {
  const pill = root.querySelector('#al-open-cloud span');
  const btn = root.querySelector('#al-open-cloud');
  if (!pill || !btn) return;
  const meta = cloudSync.getSyncMeta();
  btn.setAttribute('title', meta.lastError || 'Abrir respaldo en archivo y sincronización en la nube');
  pill.textContent = meta.configured
    ? meta.lastError
      ? 'Modo local'
      : `Nube · ${meta.spaceCode}`
    : 'Respaldo / Nube';
  btn.classList.toggle('is-live', meta.configured);
  btn.classList.toggle('is-err', Boolean(meta.lastError));
});

initEcosystemRealtime(() => {
  renderApp();
});

// Atrás/Adelante: la URL ya cambió, así que navigate no vuelve a apilarla.
function followLocation(): void {
  const parsed = parseHashRoute(window.location.hash);
  if (parsed.moduleId !== currentModule || parsed.sos) {
    navigate(parsed.moduleId, { sos: parsed.sos });
  }
}
window.addEventListener('hashchange', followLocation);
window.addEventListener('popstate', followLocation);

lifeStore.applyIncomingEcoTheme();
window.addEventListener('storage', (e) => {
  if (e.key === 'umbral-theme' && lifeStore.syncThemeFromStorage()) {
    renderApp();
  }
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && lifeStore.syncThemeFromStorage()) {
    renderApp();
  }
});

renderApp();
trackRecent(currentModule);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
