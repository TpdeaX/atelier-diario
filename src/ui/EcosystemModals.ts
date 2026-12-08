import { Icons } from '../icons';
import { cloudSync, SUPABASE_SETUP_SQL } from '../services/CloudSync';
import { pullAllEcosystemFromCloud, pushAndPullAllEcosystem } from '../services/EcosystemSync';
import { listNotebooks, saveNotebook } from '../services/NotebookStore';
import { directoryStore } from '../state/DirectoryStore';
import { lifeStore } from '../state/LifeStore';
import { DeviceProfile, DirectoryConfig, LifeProfile, NotebookDoc, ThemeMode } from '../types';
import { bindCustomControls, renderCustomSelect } from './CustomControls';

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
    const openTech = Boolean(meta.lastError) || (!meta.configured && Boolean(cfg.supabaseUrl));

    return `
      <div class="al-modal-backdrop" id="al-eco-modal-backdrop">
        <div class="al-modal-dialog al-panel" role="dialog" aria-modal="true" aria-label="Respaldo y Nube">
          <div class="al-card-head">
            <div>
              <h2>Respaldo y Nube del Ecosistema</h2>
              <p class="al-muted">${
                meta.configured
                  ? `Sincronización activa en el espacio «${esc(meta.spaceCode)}». Tus apuntes, hábitos y metas se guardan en este dispositivo y en Supabase.`
                  : 'Ahora todo se guarda automáticamente en este dispositivo. Si usas PC y celular, puedes exportar un archivo o conectar tu espacio en Supabase.'
              }</p>
            </div>
            <button type="button" class="al-icon-btn" id="al-eco-modal-close" title="Cerrar" aria-label="Cerrar">×</button>
          </div>

          <div class="al-cloud-scope-strip">
            <span class="al-scope-pill ${meta.configured ? 'is-ok' : ''}">${meta.configured ? 'Nube activa' : 'Solo dispositivo'}</span>
            <span class="al-scope-pill ${meta.configured ? 'is-ok' : ''}">17 Talleres Atelier</span>
            <span class="al-scope-pill ${meta.configured ? 'is-ok' : ''}">Cuadernos y PDFs</span>
            <span class="al-scope-pill ${meta.configured ? 'is-ok' : ''}">UNUmbral y Arena</span>
            <span class="al-mono-pill">${lastSyncText}</span>
          </div>

          ${
            meta.configured
              ? `
            <div class="al-tool-group">
              <button type="button" class="al-btn al-btn-primary" id="al-eco-sync-push" ${this.busy ? 'disabled' : ''}>
                ${Icons.refresh(15)}<span>${this.busy ? 'Sincronizando...' : 'Sincronizar ahora'}</span>
              </button>
              <button type="button" class="al-btn" id="al-eco-sync-pull" ${this.busy ? 'disabled' : ''}>
                ${Icons.download(15)}<span>Traer cambios desde la nube</span>
              </button>
            </div>`
              : ''
          }

          ${
            this.cloudFeedback || meta.lastError
              ? `<div class="al-feedback-banner" role="status">${esc(this.cloudFeedback || meta.lastError)}</div>`
              : ''
          }

          <div class="al-cloud-box">
            <strong>Copia de seguridad en archivo (.json)</strong>
            <p class="al-muted">La forma más simple de mover tu progreso sin configurar servidores: descarga todo en un archivo o cárgalo en otro navegador.</p>
            <div class="al-tool-group">
              <button type="button" class="al-btn al-btn-primary" id="al-eco-export-all">${Icons.download(14)}<span>Descargar respaldo (.json)</span></button>
              <label class="al-btn">
                ${Icons.upload(14)}<span>Restaurar desde archivo</span>
                <input type="file" id="al-eco-import-all" accept=".json,application/json" style="display:none" />
              </label>
            </div>
          </div>

          <details class="al-advanced-details" ${openTech ? 'open' : ''}>
            <summary>Configuración avanzada: conectar tu propio Supabase (opcional)</summary>
            <div class="al-advanced-body">
              <p class="al-muted" style="margin:0;font-size:0.83rem;">
                Para desarrolladores o uso multi-dispositivo en tiempo real: 1) Crea un proyecto en Supabase, 2) copia y ejecuta el SQL en su SQL Editor, 3) pega aquí tu URL y llave pública.
              </p>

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
                  <span>Sincronizar automáticamente cada cambio en tiempo real</span>
                </label>

                <div class="al-tool-group">
                  <button type="submit" class="al-btn al-btn-primary" ${this.busy ? 'disabled' : ''}>
                    ${Icons.cloud(15)}<span>${this.busy ? 'Conectando...' : 'Guardar y conectar'}</span>
                  </button>
                  <button type="button" class="al-btn" id="al-eco-copy-sql">Copiar SQL de tablas</button>
                </div>
              </form>

              <div class="al-cloud-box">
                <strong>Compartir credenciales con UNUmbral u OMNI ARENA</strong>
                <p class="al-muted">Copia tus credenciales en un bloque para pegarlas rápido en las otras apps del ecosistema.</p>
                <div class="al-tool-group">
                  <button type="button" class="al-btn" id="al-eco-copy-token">Copiar llave rápida</button>
                  <button type="button" class="al-btn" id="al-eco-paste-token">${this.pasteTokenOpen ? 'Cancelar pegado' : 'Pegar llave rápida'}</button>
                </div>
                ${
                  this.pasteTokenOpen
                    ? `
                  <form class="al-inline-token-form" id="al-eco-paste-token-form">
                    <input type="text" id="al-eco-token-input" placeholder="Pega aquí la llave rápida JSON..." required />
                    <button type="submit" class="al-btn al-btn-sm al-btn-primary">Aplicar llave</button>
                  </form>`
                    : ''
                }
              </div>
            </div>
          </details>
        </div>
      </div>
    `;
  }

  private renderProfileModal(): string {
    const dir = directoryStore.get();
    const life = lifeStore.get();

    return `
      <div class="al-modal-backdrop" id="al-eco-modal-backdrop">
        <div class="al-modal-dialog al-panel" role="dialog" aria-modal="true" aria-label="Perfil y Preferencias">
          <div class="al-card-head">
            <div>
              <h2>Perfil y Configuración del Ecosistema</h2>
              <p class="al-muted">Personaliza tu nombre, apariencia y dispositivo. Pulsa «Guardar cambios» para aplicarlos y sincronizarlos.</p>
            </div>
            <button type="button" class="al-icon-btn" id="al-eco-modal-close" title="Cerrar" aria-label="Cerrar">×</button>
          </div>

          <form class="al-reframe-form" id="al-eco-profile-form">
            <div class="al-form-grid-2">
              <label>
                <span>Tu nombre en cabecera</span>
                <input type="text" id="al-prof-name" value="${esc(dir.userName)}" placeholder="Ej.: Joseph Marquina" required />
              </label>
              <label>
                <span>Sede o subtítulo</span>
                <input type="text" id="al-prof-sub" value="${esc(dir.userSubtitle)}" placeholder="Ej.: Sede Personal · Ecosistema" />
              </label>
            </div>

            <div class="al-form-grid-2">
              <label>
                <span>Iniciales del avatar (2-3 letras)</span>
                <input type="text" id="al-prof-init" maxlength="3" value="${esc(dir.userInitials)}" placeholder="Ej.: JM" />
              </label>
              <label>
                <span>Título del ecosistema</span>
                <input type="text" id="al-prof-ecotitle" value="${esc(dir.ecosystemTitle)}" placeholder="Ej.: Ecosistema Atelier" />
              </label>
            </div>

            <label>
              <span>Subtítulo del directorio</span>
              <input type="text" id="al-prof-ecosub" value="${esc(dir.ecosystemSubtitle)}" placeholder="Ej.: Estudio, Universidad y Entrenamiento" />
            </label>

            <div class="al-form-grid-2">
              <label>
                <span>Apariencia del sistema</span>
                ${renderCustomSelect({
                  id: 'al-prof-theme',
                  value: life.theme,
                  ariaLabel: 'Apariencia del sistema',
                  options: [
                    { value: 'day', label: 'Modo Día (Claro institucional)' },
                    { value: 'night', label: 'Modo Noche (Tinta oscura)' },
                  ],
                })}
              </label>
              <label>
                <span>Perfil de dispositivo</span>
                ${renderCustomSelect({
                  id: 'al-prof-device',
                  value: life.deviceMode,
                  ariaLabel: 'Perfil de dispositivo',
                  options: [
                    { value: 'auto', label: 'Automático (según pantalla)' },
                    { value: 'pc', label: 'Escritorio / Laptop (PC)' },
                    { value: 'mobile', label: 'Celular / Táctil' },
                  ],
                })}
              </label>
            </div>

            <div class="al-form-grid-2">
              <label>
                <span>URL de UNUmbral (opcional)</span>
                <input type="text" id="al-prof-url-unumbral" value="${esc(dir.companionUrls.unumbral)}" placeholder="Vacío = detección automática" />
              </label>
              <label>
                <span>URL de OMNI ARENA (opcional)</span>
                <input type="text" id="al-prof-url-arena" value="${esc(dir.companionUrls.arena)}" placeholder="Vacío = detección automática" />
              </label>
            </div>

            <div class="al-tool-group">
              <button type="submit" class="al-btn al-btn-primary">${Icons.check(15)}<span>Guardar cambios</span></button>
              <button type="button" class="al-btn" id="al-prof-open-cloud">${Icons.cloud(15)}<span>Respaldo y Supabase</span></button>
              <button type="button" class="al-btn" id="al-prof-reset-dir">Restaurar orden del Directorio</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  public bind(root: HTMLElement): void {
    if (this.activeModal === 'none') return;

    bindCustomControls(root);

    root.querySelector('#al-eco-modal-close')?.addEventListener('click', () => this.close());
    root.querySelector('#al-eco-modal-backdrop')?.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).id === 'al-eco-modal-backdrop') this.close();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && this.activeModal !== 'none') {
        const pickerOpen = document.getElementById('al-universal-picker-dialog')?.hasAttribute('open');
        if (!pickerOpen) {
          document.removeEventListener('keydown', onKeyDown);
          this.close();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown, { once: true });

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
        this.cloudFeedback = res.message;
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
