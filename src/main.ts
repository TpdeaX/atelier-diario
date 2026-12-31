import './style.css';
import './styles/upgrades-core.css';
import './styles/upgrades-modules.css';
import { Icons } from './icons';
import { cloudSync } from './services/CloudSync';
import { getSession, SESSION_KEY } from './services/cloudSession.ts';
import { initEcosystemRealtime } from './services/EcosystemSync';
import { initErrorLogging, isStorageQuotaExceeded, onStorageQuotaExceeded } from './services/ErrorLog.ts';
import { recordSharedRecent } from './services/SharedRecent';
import { resolveEcoUrl } from './services/UmbralBridge';
import { directoryStore } from './state/DirectoryStore';
import { lifeStore } from './state/LifeStore';
import { type EcoAppId, ModuleId, PracticeModuleId, parseLocationRoute } from './types';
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

initErrorLogging();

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

const ECO_APPS: { id: EcoAppId; swatch: string; full: string; short: string }[] = [
  { id: 'directorio', swatch: 'is-dir', full: 'Directorio', short: 'Directorio' },
  { id: 'atelier', swatch: 'is-atelier', full: 'Atelier Diario', short: 'Atelier' },
  { id: 'unumbral', swatch: 'is-unu', full: 'UNUmbral', short: 'UNUmbral' },
  { id: 'arena', swatch: 'is-arena', full: 'OMNI ARENA', short: 'Arena' },
];

function esc(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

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

/** Cada vista puede soltar recursos (`unmount`) y avisar que no conviene repintarla (`isBusy`). */
const VIEWS: Record<ModuleId, object> = {
  home: homeView,
  reader: readerView,
  studio: studioView,
  calligraphy: calligraphyView,
  drawing: drawingView,
  typing: typingView,
  language: languageView,
  mindset: mindsetView,
  focuslab: focusLabView,
  singing: singingView,
  calm: calmView,
  critical: criticalView,
  writing: writingView,
  finance: financeView,
  vitality: vitalityView,
  compass: compassView,
  career: careerView,
  guides: guidesView,
};
type Lifecycle = { unmount?: () => void; isBusy?: () => boolean };

lifeStore.applyIncomingEcoTheme();
const initialRoute = parseLocationRoute(window.location.search, window.location.hash);
let currentModule: ModuleId = initialRoute.moduleId;
let pendingSos = initialRoute.sos;
let mountedModule: ModuleId | null = null;

const modals = new EcosystemModals(() => renderApp());

function routeUrl(id: ModuleId, sos: boolean): string {
  return id === 'home' ? window.location.pathname : `?ver=${id}${sos ? '&sos=1' : ''}`;
}

function applyTheme(): void {
  const theme = lifeStore.get().theme;
  document.documentElement.setAttribute('data-theme', theme);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme === 'night' ? '#0F1311' : '#FAFBF8');
  }
}

/** El botón muestra a qué modo se cambia: Luna «Noche» de día, Sol «Día» de noche. */
function themeButtonInner(): string {
  return lifeStore.get().theme === 'day' ? `${Icons.moon(15)}<span>Noche</span>` : `${Icons.sun(15)}<span>Día</span>`;
}

function themeButtonLabel(): string {
  return lifeStore.get().theme === 'day' ? 'Cambiar a modo noche' : 'Cambiar a modo día';
}

/** Cambia el tema sin reconstruir el taller abierto (LIF-19). */
function paintTheme(): void {
  applyTheme();
  const btn = root.querySelector<HTMLButtonElement>('#al-theme-toggle');
  if (btn) {
    btn.innerHTML = themeButtonInner();
    btn.title = themeButtonLabel();
    btn.setAttribute('aria-label', themeButtonLabel());
  }
  root.querySelectorAll<HTMLAnchorElement>('[data-eco-app]').forEach((a) => {
    a.href = resolveEcoUrl(a.dataset.ecoApp as EcoAppId);
  });
}

function trackRecent(id: ModuleId): void {
  if (id === 'home') return;
  const meta = MODULE_UX_META[id];
  recordSharedRecent({
    app: 'atelier',
    id,
    title: meta.title,
    subtitle: meta.trackLabel,
    href: resolveEcoUrl('atelier', { ver: id, carryTheme: false }),
  });
}

function unmountCurrent(): void {
  if (mountedModule) (VIEWS[mountedModule] as Lifecycle).unmount?.();
  mountedModule = null;
}

function navigate(next: ModuleId, options?: { sos?: boolean; fromHistory?: boolean }): void {
  closeUniversalPickers();
  closeSpotlightTour();
  unmountCurrent();
  if (currentModule !== 'home' && currentModule !== next) {
    lifeStore.recordModuleVisit(currentModule);
  }
  currentModule = next;
  if (next !== 'home') {
    lifeStore.recordModuleVisit(next);
    trackRecent(next);
  }
  pendingSos = Boolean(options?.sos && next === 'calm');
  const url = routeUrl(next, pendingSos);
  if (options?.fromHistory) history.replaceState(null, '', url);
  else if (new URL(url, window.location.href).href !== window.location.href) history.pushState(null, '', url);
  lastHref = window.location.href;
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
  const standalone = window.matchMedia('(display-mode: standalone)').matches;
  return `
    <nav class="eco-switch" aria-label="Aplicaciones del ecosistema">
      ${ECO_APPS.map((app) => {
        const current = app.id === 'atelier';
        const extra = current ? ' aria-current="page" tabindex="-1"' : standalone ? ' target="_blank" rel="noopener"' : '';
        return `
      <a class="eco-switch-link${current ? ' is-current' : ''}" data-eco-app="${app.id}" href="${esc(resolveEcoUrl(app.id))}"${extra}>
        <span class="eco-swatch ${app.swatch}" aria-hidden="true"></span>
        <span class="eco-label-full">${app.full}</span><span class="eco-label-short">${app.short}</span>
      </a>`;
      }).join('')}
    </nav>
  `;
}

function profileChipInner(): string {
  const dir = directoryStore.get();
  return `
    <span class="al-avatar">${esc(dir.userInitials)}</span>
    <span class="al-profile-meta">
      <strong>${esc(dir.userName)}</strong>
      <small>${esc(dir.userSubtitle)}</small>
    </span>
    ${Icons.chevronDown(13)}
  `;
}

function cloudLabel(): string {
  const meta = cloudSync.getSyncMeta();
  if (!meta.configured) return 'Respaldo / Nube';
  return meta.lastError ? 'Modo local' : `Nube · ${meta.spaceCode}`;
}

function paintQuotaBanner(): void {
  const main = root.querySelector('#al-main');
  if (!main || !isStorageQuotaExceeded() || root.querySelector('#al-quota-banner')) return;
  const banner = document.createElement('div');
  banner.id = 'al-quota-banner';
  banner.className = 'al-app-banner';
  banner.setAttribute('role', 'alert');
  banner.innerHTML = `<span>El almacenamiento del navegador está lleno: lo último no se guardó.</span>
    <button type="button" class="al-btn al-btn-sm">Exportar respaldo</button>`;
  banner.querySelector('button')!.addEventListener('click', () => modals.open('cloud'));
  main.before(banner);
}

function renderApp(): void {
  unmountCurrent();
  closeSpotlightTour();
  applyTheme();
  const syncMeta = cloudSync.getSyncMeta();
  const currentMeta = currentModule !== 'home' ? MODULE_UX_META[currentModule] : null;

  root.innerHTML = `
    <div class="al-shell">
      <a class="skip-link" href="#al-main">Saltar al contenido</a>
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
              <span>${esc(cloudLabel())}</span>
            </button>

            <button type="button" class="al-btn al-theme-btn" id="al-theme-toggle" title="${themeButtonLabel()}" aria-label="${themeButtonLabel()}">
              ${themeButtonInner()}
            </button>

            <button type="button" class="al-profile-chip" id="al-open-profile" title="Editar perfil y preferencias">
              ${profileChipInner()}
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

      <main class="al-main" id="al-main" tabindex="-1"></main>
    </div>
  `;

  root.querySelector('#al-open-tour')!.addEventListener('click', () => openSpotlightTour(atelierTourSteps(currentModule)));
  root.querySelector('#al-open-sos')!.addEventListener('click', () => navigate('calm', { sos: true }));
  root.querySelector('#al-open-cloud')!.addEventListener('click', () => modals.open('cloud'));
  root.querySelector('#al-open-profile')!.addEventListener('click', () => modals.open('profile'));

  root.querySelector('#al-theme-toggle')!.addEventListener('click', () => {
    lifeStore.setTheme(lifeStore.get().theme === 'day' ? 'night' : 'day');
    paintTheme();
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

  const mainEl = root.querySelector<HTMLElement>('#al-main')!;
  paintQuotaBanner();
  mountedModule = currentModule;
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

/* ---------- Repintados que llegan de fuera: esperan si el usuario está en algo (LIF-19) ---------- */

let remoteTimer = 0;

function userIsBusy(): boolean {
  const focused = document.activeElement;
  const typing =
    focused instanceof HTMLElement &&
    root.contains(focused) &&
    focused.matches('textarea, [contenteditable="true"], input:not([type="checkbox"]):not([type="radio"]):not([type="range"])');
  return (
    typing ||
    Boolean(document.querySelector('dialog[open], .al-tour')) ||
    Boolean(mountedModule && (VIEWS[mountedModule] as Lifecycle).isBusy?.())
  );
}

function requestRemoteRender(): void {
  window.clearTimeout(remoteTimer);
  if (userIsBusy()) {
    remoteTimer = window.setTimeout(requestRemoteRender, 3000);
    return;
  }
  const y = window.scrollY;
  renderApp();
  window.scrollTo({ top: y, behavior: 'instant' });
}

// Los enlaces internos (cabecera, subnavegación, tarjetas) navegan sin recargar y sin `#`.
root.addEventListener('click', (e) => {
  const target = e.target as Element;
  if (target.closest('.skip-link')) {
    e.preventDefault();
    root.querySelector<HTMLElement>('#al-main')?.focus();
    return;
  }
  if (target.closest('.eco-switch-link.is-current')) {
    e.preventDefault();
    return;
  }
  const link = target.closest<HTMLElement>('[data-route]');
  if (!link) return;
  e.preventDefault();
  navigate(link.dataset.route as ModuleId);
});

cloudSync.onStatusChange(() => {
  const pill = root.querySelector('#al-open-cloud span');
  const btn = root.querySelector('#al-open-cloud');
  if (!pill || !btn) return;
  const meta = cloudSync.getSyncMeta();
  btn.setAttribute('title', meta.lastError || 'Abrir respaldo en archivo y sincronización en la nube');
  pill.textContent = cloudLabel();
  btn.classList.toggle('is-live', meta.configured);
  btn.classList.toggle('is-err', Boolean(meta.lastError));
});

onStorageQuotaExceeded(paintQuotaBanner);
initEcosystemRealtime(requestRemoteRender);

// Atrás/Adelante y enlaces antiguos con `#`: hashchange y popstate llegan juntos, se atiende uno (LIF-43).
let lastHref = window.location.href;
function followLocation(): void {
  if (window.location.href === lastHref) return;
  const parsed = parseLocationRoute(window.location.hash ? '' : window.location.search, window.location.hash);
  navigate(parsed.moduleId, { sos: parsed.sos, fromHistory: true });
}
window.addEventListener('hashchange', followLocation);
window.addEventListener('popstate', followLocation);

let hadSession = Boolean(getSession(cloudSync.getConfig().supabaseUrl));
window.addEventListener('storage', (e) => {
  if (e.key === 'umbral-theme' && lifeStore.syncThemeFromStorage()) paintTheme();
  if (e.key === 'atelier_directory_config_v1' && directoryStore.syncFromStorage()) {
    const chip = root.querySelector('#al-open-profile');
    if (chip) chip.innerHTML = profileChipInner();
  }
  // Cerrar (o abrir) sesión en otra pestaña o app del ecosistema también vale aquí (TRA-23).
  if (e.key === SESSION_KEY) {
    const has = Boolean(getSession(cloudSync.getConfig().supabaseUrl));
    if (has === hadSession) return;
    hadSession = has;
    if (has) cloudSync.startEcosystemRealtime();
    else cloudSync.disconnectAllRealtime();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (lifeStore.syncThemeFromStorage()) paintTheme();
  if (lifeStore.checkDayRollover()) requestRemoteRender();
});

// Un enlace antiguo (`#modulo`) queda reescrito como `?ver=modulo`.
if (window.location.hash && currentModule !== 'home') {
  history.replaceState(null, '', routeUrl(currentModule, pendingSos));
  lastHref = window.location.href;
}
renderApp();
trackRecent(currentModule);

/** La versión nueva espera a que el usuario decida: recargar sola cortaría la práctica en curso. */
function offerUpdate(worker: ServiceWorker): void {
  if (document.getElementById('al-update-banner')) return;
  const banner = document.createElement('div');
  banner.id = 'al-update-banner';
  banner.className = 'al-app-banner is-floating';
  banner.setAttribute('role', 'status');
  banner.innerHTML = `<span>Hay una versión nueva.</span><button type="button" class="al-btn al-btn-sm al-btn-primary">Actualizar</button>`;
  banner.querySelector('button')!.addEventListener('click', () => {
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
    worker.postMessage('skip-waiting');
  });
  document.body.appendChild(banner);
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing;
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(worker);
          });
        });
      })
      .catch(() => {});
  });
}
