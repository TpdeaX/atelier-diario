import { getSession, signIn, signOut } from '../services/cloudSession.ts';
import { Icons } from '../icons';
import { cloudSync, SUPABASE_SETUP_SQL } from '../services/CloudSync';
import { chooseAndPull, pullAllEcosystemFromCloud, pushAndPullAllEcosystem } from '../services/EcosystemSync';
import { listNotebooks, saveNotebook } from '../services/NotebookStore';
import { directoryStore } from '../state/DirectoryStore';
import { lifeStore } from '../state/LifeStore';
import { DeviceProfile, DirectoryConfig, LifeProfile, NotebookDoc, ThemeMode } from '../types';
import { askDialog, bindCustomControls, renderCustomSelect } from './CustomControls';

export type ActiveModalType = 'none' | 'cloud' | 'profile';

function esc(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export class EcosystemModals {
  private activeModal: ActiveModalType = 'none';
  private cloudFeedback = '';
  private pasteTokenOpen = false;
  private busy = false;
  private cloudTab: 'conexion' | 'respaldo' | 'sql' = 'conexion';
  private keyHandler: ((e: KeyboardEvent) => void) | null = null;
  private onRerender: () => void;

  constructor(onRerender: () => void) {
    this.onRerender = onRerender;
  }

  public open(type: ActiveModalType): void {
    this.activeModal = type;
    this.cloudFeedback = '';
    this.pasteTokenOpen = false;
    this.onRerender();
  }

  public close(): void {
    this.dropKeyHandler();
    this.activeModal = 'none';
    this.pasteTokenOpen = false;
    this.onRerender();
  }

  public render(): string {
    if (this.activeModal === 'cloud') return this.renderCloudModal();
    if (this.activeModal === 'profile') return this.renderProfileModal();
    return '';
  }

  private renderCloudModal(): string {
    const cfg = cloudSync.getConfig();
    const meta = cloudSync.getSyncMeta();
    const lastSyncText = meta.lastSyncAt
      ? new Date(meta.lastSyncAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
      : 'Aún sin sincronizar';
    const tab = (id: 'conexion' | 'respaldo' | 'sql', label: string) =>
      `<button type="button" role="tab" class="al-seg-btn ${this.cloudTab === id ? 'is-active' : ''}" aria-selected="${this.cloudTab === id}" data-ctab="${id}">${label}</button>`;
    const panel = (id: string) => `data-cpanel="${id}"${this.cloudTab === id ? '' : ' hidden'}`;
    const message = this.cloudFeedback || meta.lastError;

    return `
      <div class="al-modal-backdrop" id="al-eco-modal-backdrop">
        <div class="al-modal-dialog al-panel al-fixed-modal" role="dialog" aria-modal="true" aria-label="Respaldo y Nube">
          <div class="al-card-head">
            <div>
              <h2>Respaldo y Nube</h2>
              <p class="al-muted">${
                meta.configured && !meta.lastError
                  ? `Espacio «${esc(meta.spaceCode)}» · ${lastSyncText}`
                  : 'Modo local: todo se guarda en este dispositivo.'
              }</p>
            </div>
            <button type="button" class="al-icon-btn" id="al-eco-modal-close" title="Cerrar" aria-label="Cerrar">×</button>
          </div>

          <div class="al-seg-tabs" role="tablist">
            ${tab('conexion', 'Conexión')}${tab('respaldo', 'Respaldo .json')}${tab('sql', 'SQL')}
          </div>

          ${message ? `<div class="al-feedback-banner" role="status">${esc(message)}</div>` : ''}

          <div class="al-modal-scroll">
            <section ${panel('conexion')}>
              <form class="al-reframe-form" id="al-eco-cloud-form">
                <div class="al-form-grid-2">
                  <label>
                    <span>URL del proyecto Supabase</span>
                    <input type="url" id="al-eco-sb-url" value="${esc(cfg.supabaseUrl)}" placeholder="Ej.: https://tuproyecto.supabase.co" />
                  </label>
                  <label>
                    <span>Código de espacio compartido</span>
                    <input type="text" id="al-eco-sb-space" value="${esc(cfg.spaceCode)}" placeholder="Ej.: mi-espacio-personal" />
                  </label>
                </div>
                <label>
                  <span>Llave pública (Anon Public Key)</span>
                  <input type="text" id="al-eco-sb-key" value="${esc(cfg.supabaseAnonKey)}" placeholder="Ej.: eyJhbGciOi..." />
                </label>
                <label class="al-inline-check">
                  <input type="checkbox" id="al-eco-sb-auto" ${cfg.autoSync ? 'checked' : ''} />
                  <span>Sincronizar cada cambio automáticamente</span>
                </label>
              </form>
              ${meta.configured ? this.renderCloudSession(cfg.supabaseUrl) : ''}
              <div class="al-tool-group">
                <button type="button" class="al-btn al-btn-sm" id="al-eco-copy-token">Copiar llave rápida</button>
                <button type="button" class="al-btn al-btn-sm" id="al-eco-paste-token">${this.pasteTokenOpen ? 'Cancelar pegado' : 'Pegar llave rápida'}</button>
                ${meta.configured ? `<button type="button" class="al-btn al-btn-sm" id="al-eco-sync-pull" ${this.busy ? 'disabled' : ''}>Traer cambios de la nube</button>` : ''}
              </div>
              ${
                this.pasteTokenOpen
                  ? `<form class="al-inline-token-form" id="al-eco-paste-token-form">
                      <input type="text" id="al-eco-token-input" placeholder="Ej.: {&quot;supabaseUrl&quot;: ...}" required />
                      <button type="submit" class="al-btn al-btn-sm al-btn-primary">Aplicar llave</button>
                    </form>`
                  : ''
              }
            </section>
            <section ${panel('respaldo')}>
              <p class="al-muted">Descarga perfil, directorio y cuadernos en un archivo, o restáuralo en otro navegador con los botones de abajo.</p>
            </section>
            <section ${panel('sql')}>
              <p class="al-muted">1. Crea un proyecto en Supabase y tu usuario en Authentication → Users. 2. Inicia sesión aquí. 3. Pega el SQL en SQL Editor y pulsa Run: solo ese usuario podrá leer o escribir.</p>
              <button type="button" class="al-btn" id="al-eco-copy-sql">Copiar SQL de tablas</button>
            </section>
          </div>

          <div class="al-modal-foot">
            <button type="submit" form="al-eco-cloud-form" class="al-btn al-btn-primary" ${this.busy ? 'disabled' : ''}>
              ${Icons.cloud(15)}<span>${this.busy ? 'Conectando...' : 'Guardar y conectar'}</span>
            </button>
            ${
              meta.configured
                ? `<button type="button" class="al-btn" id="al-eco-sync-push" ${this.busy ? 'disabled' : ''}>
                    ${Icons.refresh(15)}<span>${meta.lastError ? 'Reintentar conexión' : 'Sincronizar ahora'}</span>
                  </button>`
                : ''
            }
            <button type="button" class="al-btn" id="al-eco-export-all">${Icons.download(14)}<span>Exportar .json</span></button>
            <label class="al-btn">
              ${Icons.upload(14)}<span>Importar .json</span>
              <input type="file" id="al-eco-import-all" accept=".json,application/json" style="display:none" />
            </label>
          </div>
        </div>
      </div>
    `;
  }

  private renderCloudSession(url: string): string {
    const current = getSession(url);
    if (current) {
      return `<div class="al-tool-group">
        <span>Sesión iniciada como <strong>${esc(current.email)}</strong></span>
        <button type="button" class="al-btn al-btn-sm" id="al-eco-logout">Cerrar sesión</button>
      </div>`;
    }
    return `<form class="al-reframe-form" id="al-eco-login-form">
      <div class="al-form-grid-2">
        <label><span>Correo de tu usuario en Supabase</span>
          <input type="email" name="email" required autocomplete="username" placeholder="Ej.: tu@correo.com" /></label>
        <label><span>Contraseña</span>
          <input type="password" name="password" required autocomplete="current-password" placeholder="La que pusiste en Supabase" /></label>
      </div>
      <button type="submit" class="al-btn al-btn-sm al-btn-primary">Iniciar sesión</button>
    </form>`;
  }

  private renderProfileModal(): string {
    const dir = directoryStore.get();
    const life = lifeStore.get();

    return `
      <div class="al-modal-backdrop" id="al-eco-modal-backdrop">
        <div class="al-modal-dialog al-panel al-fixed-modal" role="dialog" aria-modal="true" aria-label="Perfil y preferencias">
          <div class="al-card-head">
            <div><h2>Perfil y preferencias</h2></div>
            <button type="button" class="al-icon-btn" id="al-eco-modal-close" title="Cerrar" aria-label="Cerrar">×</button>
          </div>

          <form class="al-reframe-form" id="al-eco-profile-form">
            <label>
              <span>Nombre visible</span>
              <input type="text" id="al-prof-name" value="${esc(dir.userName)}" placeholder="Ej.: Joseph Marquina" required />
              <small class="al-muted">Las iniciales del avatar salen de tu nombre.</small>
            </label>
            <div class="al-form-grid-2">
              <label>
                <span>Tema</span>
                ${renderCustomSelect({
                  id: 'al-prof-theme',
                  value: life.theme,
                  ariaLabel: 'Tema',
                  options: [
                    { value: 'day', label: 'Día' },
                    { value: 'night', label: 'Noche' },
                  ],
                })}
              </label>
              <label>
                <span>Modo de dispositivo</span>
                ${renderCustomSelect({
                  id: 'al-prof-device',
                  value: life.deviceMode,
                  ariaLabel: 'Modo de dispositivo',
                  options: [
                    { value: 'auto', label: 'Automático' },
                    { value: 'pc', label: 'PC' },
                    { value: 'mobile', label: 'Móvil' },
                  ],
                })}
              </label>
            </div>

            <div class="al-modal-foot">
              <button type="submit" class="al-btn al-btn-primary">${Icons.check(15)}<span>Guardar cambios</span></button>
              <button type="button" class="al-btn" id="al-prof-open-cloud">${Icons.cloud(15)}<span>Respaldo y nube</span></button>
              <button type="button" class="al-btn" id="al-prof-reset-dir">Restaurar orden del Directorio</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  private dropKeyHandler(): void {
    if (this.keyHandler) document.removeEventListener('keydown', this.keyHandler);
    this.keyHandler = null;
  }

  private async requestClose(root: HTMLElement): Promise<void> {
    if (this.activeModal === 'profile') {
      const dir = directoryStore.get();
      const life = lifeStore.get();
      const val = (id: string) => root.querySelector<HTMLInputElement>(id)?.value;
      const dirty =
        val('#al-prof-name') !== dir.userName ||
        val('#al-prof-theme') !== life.theme ||
        val('#al-prof-device') !== life.deviceMode;
      if (dirty) {
        const answer = await askDialog({
          title: 'Descartar cambios',
          message: 'Cambiaste tu perfil y no lo guardaste.',
          actions: [{ value: 'ok', label: 'Descartar', danger: true }],
        });
        if (!answer) return;
      }
    }
    this.close();
  }

  public bind(root: HTMLElement): void {
    if (this.activeModal === 'none') return;

    bindCustomControls(root);

    root.querySelector('#al-eco-modal-close')?.addEventListener('click', () => void this.requestClose(root));
    root.querySelector('#al-eco-modal-backdrop')?.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).id === 'al-eco-modal-backdrop') void this.requestClose(root);
    });

    this.dropKeyHandler();
    this.keyHandler = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || this.activeModal === 'none') return;
      if (document.querySelector('dialog[open]')) return;
      e.preventDefault();
      void this.requestClose(root);
    };
    document.addEventListener('keydown', this.keyHandler);

    root.querySelectorAll<HTMLButtonElement>('[data-ctab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cloudTab = btn.dataset.ctab as 'conexion' | 'respaldo' | 'sql';
        root.querySelectorAll<HTMLButtonElement>('[data-ctab]').forEach((b) => {
          b.classList.toggle('is-active', b === btn);
          b.setAttribute('aria-selected', String(b === btn));
        });
        root.querySelectorAll<HTMLElement>('[data-cpanel]').forEach((p) => (p.hidden = p.dataset.cpanel !== this.cloudTab));
      });
    });

    if (this.activeModal === 'cloud') {
      root.querySelector('#al-eco-cloud-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const url = root.querySelector<HTMLInputElement>('#al-eco-sb-url')!.value;
        const key = root.querySelector<HTMLInputElement>('#al-eco-sb-key')!.value;
        const space = root.querySelector<HTMLInputElement>('#al-eco-sb-space')!.value;
        const auto = root.querySelector<HTMLInputElement>('#al-eco-sb-auto')!.checked;
        cloudSync.saveConfig({ supabaseUrl: url, supabaseAnonKey: key, spaceCode: space, autoSync: auto });
        this.busy = true;
        this.cloudFeedback = 'Probando conexión y sincronizando todo...';
        this.onRerender();
        const res = await pushAndPullAllEcosystem();
        this.busy = false;
        this.cloudFeedback = res.message;
        this.onRerender();
      });

      root.querySelector('#al-eco-login-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget as HTMLFormElement);
        this.busy = true;
        this.cloudFeedback = 'Iniciando sesión...';
        const res = await signIn(cloudSync.getConfig(), String(data.get('email')), String(data.get('password')));
        this.cloudFeedback = res.message;
        if (res.ok) {
          cloudSync.saveConfig(cloudSync.getConfig());
          // Un equipo recién conectado puede tener datos vacíos con fecha más nueva que los de la nube.
          await chooseAndPull();
          cloudSync.startEcosystemRealtime();
        }
        this.busy = false;
        this.onRerender();
      });

      root.querySelector('#al-eco-logout')?.addEventListener('click', () => {
        if (!window.confirm('¿Cerrar sesión? Dejará de sincronizar hasta que vuelvas a entrar, también en tus otras apps web de este navegador.')) return;
        signOut(cloudSync.getConfig());
        cloudSync.saveConfig(cloudSync.getConfig());
        this.cloudFeedback = 'Sesión cerrada.';
        this.onRerender();
      });

      root.querySelector('#al-eco-sync-push')?.addEventListener('click', async () => {
        this.busy = true;
        this.cloudFeedback = 'Guardando cambios locales y descargando actualizaciones...';
        this.onRerender();
        const res = await pushAndPullAllEcosystem();
        this.busy = false;
        this.cloudFeedback = res.message;
        this.onRerender();
      });

      root.querySelector('#al-eco-sync-pull')?.addEventListener('click', async () => {
        this.busy = true;
        this.cloudFeedback = 'Trayendo estado remoto desde Supabase...';
        this.onRerender();
        const res = await pullAllEcosystemFromCloud(true);
        this.busy = false;
        this.cloudFeedback = cloudSync.getSyncMeta().lastError || res.message;
        this.onRerender();
      });

      root.querySelector('#al-eco-copy-sql')?.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(SUPABASE_SETUP_SQL);
          this.cloudFeedback = 'SQL copiado. Pégalo en Supabase -> SQL Editor -> Run.';
        } catch {
          this.cloudFeedback = 'Revisa el archivo supabase_setup.sql en la raíz del proyecto.';
        }
        this.onRerender();
      });

      root.querySelector('#al-eco-copy-token')?.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(cloudSync.exportConfigToken());
          this.cloudFeedback = 'Llave rápida copiada al portapapeles. Pégala en UNUmbral u OMNI ARENA.';
        } catch {
          this.cloudFeedback = 'No se pudo acceder al portapapeles.';
        }
        this.onRerender();
      });

      root.querySelector('#al-eco-paste-token')?.addEventListener('click', () => {
        this.pasteTokenOpen = !this.pasteTokenOpen;
        this.onRerender();
      });

      root.querySelector('#al-eco-paste-token-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const raw = root.querySelector<HTMLInputElement>('#al-eco-token-input')?.value ?? '';
        if (!raw.trim()) return;
        if (cloudSync.importConfigToken(raw)) {
          this.pasteTokenOpen = false;
          this.busy = true;
          this.onRerender();
          const res = await pushAndPullAllEcosystem();
          this.busy = false;
          this.cloudFeedback = res.message;
        } else {
          this.cloudFeedback = 'El texto pegado no es una llave rápida válida.';
        }
        this.onRerender();
      });

      root.querySelector('#al-eco-export-all')?.addEventListener('click', async () => {
        const notebooks = await listNotebooks();
        const payload = {
          tipo: 'ecosistema-atelier-respaldo-total',
          version: 2,
          exportedAt: new Date().toISOString(),
          directoryConfig: directoryStore.get(),
          atelierProfile: lifeStore.get(),
          notebooks,
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Ecosistema_Atelier_${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        this.cloudFeedback = 'Respaldo completo descargado.';
        this.onRerender();
      });

      root.querySelector<HTMLInputElement>('#al-eco-import-all')?.addEventListener('change', async (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) return;
        try {
          const data = JSON.parse(await file.text()) as {
            directoryConfig?: Partial<DirectoryConfig>;
            atelierProfile?: Partial<LifeProfile>;
            notebooks?: NotebookDoc[];
          };
          if (data.directoryConfig) {
            directoryStore.applyRemote(data.directoryConfig, Date.now(), true);
            await directoryStore.pushNow();
          }
          if (data.atelierProfile) {
            lifeStore.replaceAll(data.atelierProfile);
          }
          if (Array.isArray(data.notebooks)) {
            for (const nb of data.notebooks) {
              if (nb?.id && nb?.title) {
                await saveNotebook(nb);
                void cloudSync.pushNotebook(nb);
              }
            }
          }
          this.cloudFeedback = 'Respaldo completo restaurado y sincronizado.';
        } catch {
          this.cloudFeedback = 'El archivo seleccionado no es un respaldo válido del ecosistema.';
        }
        this.onRerender();
      });
    }

    if (this.activeModal === 'profile') {
      root.querySelector('#al-eco-profile-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        directoryStore.updateIdentity({
          userName: root.querySelector<HTMLInputElement>('#al-prof-name')!.value,
          userSubtitle: root.querySelector<HTMLInputElement>('#al-prof-sub')!.value,
          userInitials: root.querySelector<HTMLInputElement>('#al-prof-init')!.value,
          ecosystemTitle: root.querySelector<HTMLInputElement>('#al-prof-ecotitle')!.value,
          ecosystemSubtitle: root.querySelector<HTMLInputElement>('#al-prof-ecosub')!.value,
          companionUrls: {
            unumbral: root.querySelector<HTMLInputElement>('#al-prof-url-unumbral')!.value,
            arena: root.querySelector<HTMLInputElement>('#al-prof-url-arena')!.value,
          },
        });
        lifeStore.setTheme(root.querySelector<HTMLInputElement>('#al-prof-theme')!.value as ThemeMode);
        lifeStore.setDeviceMode(root.querySelector<HTMLInputElement>('#al-prof-device')!.value as DeviceProfile);
        this.close();
      });

      root.querySelector('#al-prof-open-cloud')?.addEventListener('click', () => this.open('cloud'));
      root.querySelector('#al-prof-reset-dir')?.addEventListener('click', () => {
        directoryStore.resetLayout();
        this.close();
      });
    }
  }
}
