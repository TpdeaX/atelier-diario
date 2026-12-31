import { getSession, signIn, signOut } from '../services/cloudSession.ts';
import { Icons } from '../icons';
import { parseBackup } from '../services/Backup.ts';
import { cloudSync, SUPABASE_SETUP_SQL } from '../services/CloudSync';
import { clearErrorLog, formatDiagnosticReport, getBuildInfo, getErrorLog } from '../services/ErrorLog.ts';
import {
  buildBackup,
  chooseAndPull,
  pullAllEcosystemFromCloud,
  pushAndPullAllEcosystem,
  restoreBackup,
  saveUndoCopy,
} from '../services/EcosystemSync';
import { loadUndoSnapshot } from '../services/NotebookStore';
import { directoryStore } from '../state/DirectoryStore';
import { lifeStore, localDateStamp } from '../state/LifeStore';
import { DeviceProfile, ThemeMode } from '../types';
import { askDialog, bindCustomControls, renderCustomSelect, showToast } from './CustomControls';

export type ActiveModalType = 'none' | 'cloud' | 'profile';
type CloudTab = 'conexion' | 'respaldo' | 'sql' | 'diag';

function esc(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Modales en <dialog> fuera de #app: abrirlos no desmonta el taller activo (LIF-19 / LIF-34). */
export class EcosystemModals {
  private activeModal: ActiveModalType = 'none';
  private dlg: HTMLDialogElement | null = null;
  private cloudFeedback = '';
  private pasteTokenOpen = false;
  private busy = false;
  private hasUndo = false;
  private cloudTab: CloudTab = 'conexion';
  private onDataChanged: () => void;

  constructor(onDataChanged: () => void) {
    this.onDataChanged = onDataChanged;
  }

  public open(type: ActiveModalType): void {
    if (type === 'none') return this.close();
    this.cloudFeedback = '';
    this.pasteTokenOpen = false;
    this.activeModal = type;
    if (!this.dlg) {
      const dlg = document.createElement('dialog');
      dlg.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        void this.requestClose();
      });
      dlg.addEventListener('cancel', (e) => {
        e.preventDefault();
        void this.requestClose();
      });
      dlg.addEventListener('click', (e) => {
        if (e.target === dlg) void this.requestClose();
      });
      dlg.addEventListener('close', () => {
        if (this.dlg === dlg) this.close();
      });
      document.body.appendChild(dlg);
      this.dlg = dlg;
    }
    this.dlg.innerHTML = '';
    this.paint();
    if (!this.dlg.open) this.dlg.showModal();
    if (type === 'cloud') {
      void loadUndoSnapshot()
        .then((copy) => {
          this.hasUndo = Boolean(copy);
          if (this.hasUndo) this.paint();
        })
        .catch(() => {});
    }
  }

  public close(): void {
    const dlg = this.dlg;
    this.dlg = null;
    this.activeModal = 'none';
    this.busy = false;
    if (dlg?.open) dlg.close();
    dlg?.remove();
  }

  /** Repinta el contenido conservando lo escrito y todavía sin guardar. */
  private paint(): void {
    const dlg = this.dlg;
    if (!dlg || this.activeModal === 'none') return;
    const typed = [...dlg.querySelectorAll<HTMLInputElement>('input[id]:not([type="file"])')]
      .filter((i) => (i.type === 'checkbox' ? i.checked !== i.defaultChecked : i.value !== i.defaultValue))
      .map((i) => [i.id, i.value, i.checked] as const);
    const cloud = this.activeModal === 'cloud';
    dlg.className = 'al-eco-dialog al-panel';
    dlg.setAttribute('aria-label', cloud ? 'Respaldo y Nube' : 'Perfil y preferencias');
    dlg.innerHTML = cloud ? this.renderCloudModal() : this.renderProfileModal();
    for (const [id, value, checked] of typed) {
      const input = dlg.querySelector<HTMLInputElement>(`#${id}`);
      if (!input) continue;
      if (input.type === 'checkbox') input.checked = checked;
      else input.value = value;
    }
    bindCustomControls(dlg);
    this.bind(dlg);
  }

  private renderCloudModal(): string {
    const cfg = cloudSync.getConfig();
    const meta = cloudSync.getSyncMeta();
    const lastSyncText = meta.lastSyncAt
      ? new Date(meta.lastSyncAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
      : 'Aún sin sincronizar';
    const tab = (id: CloudTab, label: string) =>
      `<button type="button" role="tab" class="al-seg-btn ${this.cloudTab === id ? 'is-active' : ''}" aria-selected="${this.cloudTab === id}" data-ctab="${id}">${label}</button>`;
    const panel = (id: CloudTab) => `data-cpanel="${id}"${this.cloudTab === id ? '' : ' hidden'}`;
    const message = this.cloudFeedback || meta.lastError;
    const off = this.busy ? 'disabled' : '';

    return `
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
        ${tab('conexion', 'Conexión')}${tab('respaldo', 'Respaldo .json')}${tab('sql', 'SQL')}${tab('diag', 'Diagnóstico')}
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
            ${meta.configured ? `<button type="button" class="al-btn al-btn-sm" id="al-eco-sync-pull" ${off}>Traer cambios de la nube</button>` : ''}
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
          <p class="al-muted"><strong>Los archivos PDF importados no van dentro:</strong> guarda los originales. Sus anotaciones sí se respaldan.</p>
          ${this.hasUndo ? `<button type="button" class="al-btn" id="al-eco-undo" ${off}>Deshacer la última restauración</button>` : ''}
        </section>
        <section ${panel('sql')}>
          <p class="al-muted">1. Crea un proyecto en Supabase y tu usuario en Authentication → Users. 2. Inicia sesión aquí. 3. Pega el SQL en SQL Editor y pulsa Run: solo ese usuario podrá leer o escribir.</p>
          <button type="button" class="al-btn" id="al-eco-copy-sql">Copiar SQL de tablas</button>
        </section>
        <section ${panel('diag')}>${this.renderDiagnostics()}</section>
      </div>

      <div class="al-modal-foot">
        <button type="submit" form="al-eco-cloud-form" class="al-btn al-btn-primary" ${off}>
          ${Icons.cloud(15)}<span>${this.busy ? 'Conectando...' : 'Guardar y conectar'}</span>
        </button>
        ${
          meta.configured
            ? `<button type="button" class="al-btn" id="al-eco-sync-push" ${off}>
                ${Icons.refresh(15)}<span>${meta.lastError ? 'Reintentar conexión' : 'Sincronizar ahora'}</span>
              </button>`
            : ''
        }
        <button type="button" class="al-btn" id="al-eco-export-all">${Icons.download(14)}<span>Exportar .json</span></button>
        <button type="button" class="al-btn" id="al-eco-import-btn" ${off}>${Icons.upload(14)}<span>Importar .json</span></button>
        <input type="file" id="al-eco-import-all" accept=".json,application/json" hidden />
      </div>
    `;
  }

  private renderDiagnostics(): string {
    const build = getBuildInfo();
    const errors = getErrorLog();
    return `
      <p class="al-muted">Versión ${esc(build.version)} · compilada el ${esc(build.date)}. El registro vive solo en este dispositivo.</p>
      ${
        errors.length === 0
          ? '<p class="al-muted">Sin errores registrados.</p>'
          : `<ul class="al-diag-list">${errors
              .slice(0, 8)
              .map((e) => `<li><strong>${esc(new Date(e.at).toLocaleString('es-ES'))}</strong> · ${esc(e.source)}: ${esc(e.message)}</li>`)
              .join('')}</ul>
            <p class="al-muted">Se muestran los 8 últimos de ${errors.length}; la copia los incluye todos.</p>`
      }
      <div class="al-tool-group">
        <button type="button" class="al-btn al-btn-sm" id="al-eco-diag-copy">Copiar diagnóstico</button>
        ${errors.length ? '<button type="button" class="al-btn al-btn-sm" id="al-eco-diag-clear">Vaciar registro</button>' : ''}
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
          <input type="password" name="password" required autocomplete="current-password" placeholder="Ej.: la que creaste en Supabase" /></label>
      </div>
      <button type="submit" class="al-btn al-btn-sm al-btn-primary" ${this.busy ? 'disabled' : ''}>${this.busy ? 'Entrando...' : 'Iniciar sesión'}</button>
    </form>`;
  }

  private renderProfileModal(): string {
    const dir = directoryStore.get();
    const life = lifeStore.get();

    return `
      <div class="al-card-head">
        <div><h2>Perfil y preferencias</h2></div>
        <button type="button" class="al-icon-btn" id="al-eco-modal-close" title="Cerrar" aria-label="Cerrar">×</button>
      </div>

      <form class="al-reframe-form al-modal-scroll" id="al-eco-profile-form">
        <label>
          <span>Nombre visible</span>
          <input type="text" id="al-prof-name" value="${esc(dir.userName)}" placeholder="Ej.: Ana Torres" required />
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
      </form>

      <div class="al-modal-foot">
        <button type="submit" form="al-eco-profile-form" class="al-btn al-btn-primary">${Icons.check(15)}<span>Guardar cambios</span></button>
        <button type="button" class="al-btn" id="al-prof-open-cloud">${Icons.cloud(15)}<span>Respaldo y nube</span></button>
      </div>
    `;
  }

  private isDirty(): boolean {
    const dlg = this.dlg;
    if (!dlg) return false;
    const val = (id: string) => dlg.querySelector<HTMLInputElement>(id)?.value;
    if (this.activeModal === 'profile') {
      const life = lifeStore.get();
      return (
        val('#al-prof-name') !== directoryStore.get().userName ||
        val('#al-prof-theme') !== life.theme ||
        val('#al-prof-device') !== life.deviceMode
      );
    }
    const cfg = cloudSync.getConfig();
    return (
      val('#al-eco-sb-url') !== cfg.supabaseUrl ||
      val('#al-eco-sb-key') !== cfg.supabaseAnonKey ||
      val('#al-eco-sb-space') !== cfg.spaceCode ||
      dlg.querySelector<HTMLInputElement>('#al-eco-sb-auto')?.checked !== cfg.autoSync
    );
  }

  private async confirmDiscard(): Promise<boolean> {
    if (!this.isDirty()) return true;
    const answer = await askDialog({
      title: 'Descartar cambios',
      message: 'Hay cambios sin guardar.',
      actions: [{ value: 'ok', label: 'Descartar', danger: true }],
    });
    return Boolean(answer);
  }

  private async requestClose(): Promise<void> {
    if (this.busy) {
      showToast('Espera a que termine la sincronización.');
      return;
    }
    if (await this.confirmDiscard()) this.close();
  }

  /** Bloquea los botones mientras dura la tarea, muestra su mensaje final y refresca la app. */
  private async run(progress: string, task: () => Promise<string>): Promise<void> {
    this.busy = true;
    this.cloudFeedback = progress;
    this.paint();
    try {
      this.cloudFeedback = await task();
    } catch {
      this.cloudFeedback = 'No se pudo completar. Tus datos siguen en este dispositivo.';
    }
    this.busy = false;
    this.paint();
    this.onDataChanged();
  }

  private say(message: string): void {
    this.cloudFeedback = message;
    this.paint();
  }

  private async copy(text: string, ok: string, fail: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.say(ok);
    } catch {
      this.say(fail);
    }
  }

  private async restoreFrom(text: string, title: string, message: string): Promise<void> {
    const parsed = parseBackup(text);
    if (!parsed.ok) return this.say(parsed.message);
    const answer = await askDialog({ title, message, actions: [{ value: 'ok', label: 'Reemplazar', danger: true }] });
    if (!answer) return;
    await this.run('Restaurando...', async () => {
      await saveUndoCopy();
      this.hasUndo = true;
      await restoreBackup(parsed.data);
      return 'Respaldo restaurado. Puedes deshacerlo en la pestaña «Respaldo .json».';
    });
  }

  private bind(root: HTMLElement): void {
    const on = (selector: string, handler: () => unknown) =>
      root.querySelector(selector)?.addEventListener('click', () => void handler());

    on('#al-eco-modal-close', () => this.requestClose());

    if (this.activeModal === 'profile') {
      root.querySelector('#al-eco-profile-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const val = (id: string) => root.querySelector<HTMLInputElement>(id)!.value;
        const [name, theme, device] = [val('#al-prof-name'), val('#al-prof-theme'), val('#al-prof-device')];
        if (name !== directoryStore.get().userName) directoryStore.updateIdentity({ userName: name });
        lifeStore.setTheme(theme as ThemeMode);
        lifeStore.setDeviceMode(device as DeviceProfile);
        this.close();
        this.onDataChanged();
      });
      on('#al-prof-open-cloud', async () => {
        if (await this.confirmDiscard()) this.open('cloud');
      });
      return;
    }

    root.querySelectorAll<HTMLButtonElement>('[data-ctab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cloudTab = btn.dataset.ctab as CloudTab;
        root.querySelectorAll<HTMLButtonElement>('[data-ctab]').forEach((b) => {
          b.classList.toggle('is-active', b === btn);
          b.setAttribute('aria-selected', String(b === btn));
        });
        root.querySelectorAll<HTMLElement>('[data-cpanel]').forEach((p) => (p.hidden = p.dataset.cpanel !== this.cloudTab));
      });
    });

    root.querySelector('#al-eco-cloud-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = (id: string) => root.querySelector<HTMLInputElement>(id)!;
      cloudSync.saveConfig({
        supabaseUrl: input('#al-eco-sb-url').value,
        supabaseAnonKey: input('#al-eco-sb-key').value,
        spaceCode: input('#al-eco-sb-space').value,
        autoSync: input('#al-eco-sb-auto').checked,
      });
      // Lo guardado ya es la base: que el repintado no restaure lo escrito antes de normalizar.
      root.innerHTML = '';
      void this.run('Probando conexión y sincronizando todo...', async () => (await pushAndPullAllEcosystem()).message);
    });

    root.querySelector('#al-eco-login-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget as HTMLFormElement);
      void this.run('Iniciando sesión...', async () => {
        const res = await signIn(cloudSync.getConfig(), String(data.get('email')), String(data.get('password')));
        if (!res.ok) return res.message;
        cloudSync.saveConfig(cloudSync.getConfig());
        // Un equipo recién conectado puede tener datos vacíos con fecha más nueva que los de la nube.
        const chosen = await chooseAndPull();
        lifeStore.markInitialPullDone();
        cloudSync.startEcosystemRealtime();
        return chosen.ok ? res.message : chosen.message;
      });
    });

    on('#al-eco-logout', async () => {
      const answer = await askDialog({
        title: 'Cerrar sesión',
        message: 'Dejará de sincronizar hasta que vuelvas a entrar, también en tus otras apps web de este navegador.',
        actions: [{ value: 'ok', label: 'Cerrar sesión', danger: true }],
      });
      if (!answer) return;
      signOut(cloudSync.getConfig());
      cloudSync.saveConfig(cloudSync.getConfig());
      this.say('Sesión cerrada.');
    });

    on('#al-eco-sync-push', () =>
      this.run('Guardando cambios locales y descargando actualizaciones...', async () => (await pushAndPullAllEcosystem()).message)
    );

    on('#al-eco-sync-pull', async () => {
      const answer = await askDialog({
        title: 'Traer cambios de la nube',
        message:
          'La copia de la nube reemplaza tu perfil y cuadernos de este dispositivo; lo que no se haya subido se pierde. Antes se guarda una copia para deshacerlo.',
        actions: [{ value: 'ok', label: 'Reemplazar', danger: true }],
      });
      if (!answer) return;
      await this.run('Trayendo estado remoto desde Supabase...', async () => {
        await saveUndoCopy();
        this.hasUndo = true;
        const res = await pullAllEcosystemFromCloud(true);
        return cloudSync.getSyncMeta().lastError || res.message;
      });
    });

    on('#al-eco-copy-sql', () =>
      this.copy(
        SUPABASE_SETUP_SQL,
        'SQL copiado. Pégalo en Supabase -> SQL Editor -> Run.',
        'Revisa el archivo supabase_setup.sql en la raíz del proyecto.'
      )
    );
    on('#al-eco-copy-token', () =>
      this.copy(
        cloudSync.exportConfigToken(),
        'Llave rápida copiada al portapapeles. Pégala en UNUmbral u OMNI ARENA.',
        'No se pudo acceder al portapapeles.'
      )
    );
    on('#al-eco-paste-token', () => {
      this.pasteTokenOpen = !this.pasteTokenOpen;
      this.paint();
    });

    root.querySelector('#al-eco-paste-token-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const raw = root.querySelector<HTMLInputElement>('#al-eco-token-input')?.value ?? '';
      if (!raw.trim()) return;
      if (!cloudSync.importConfigToken(raw)) return this.say('El texto pegado no es una llave rápida válida.');
      this.pasteTokenOpen = false;
      root.innerHTML = '';
      void this.run('Conectando...', async () => (await pushAndPullAllEcosystem()).message);
    });

    on('#al-eco-export-all', async () => {
      const blob = new Blob([await buildBackup()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Ecosistema_Atelier_${localDateStamp()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      this.say('Respaldo descargado. Los archivos PDF no van dentro: guarda los originales.');
    });

    const fileInput = root.querySelector<HTMLInputElement>('#al-eco-import-all');
    on('#al-eco-import-btn', () => fileInput?.click());
    fileInput?.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      const text = await file.text();
      fileInput.value = '';
      await this.restoreFrom(
        text,
        'Importar respaldo',
        'Reemplaza tu perfil y los cuadernos que coincidan con los del archivo. Del Directorio se restauran nombre e iniciales. Antes se guarda una copia para deshacerlo.'
      );
    });

    on('#al-eco-undo', async () => {
      const copy = await loadUndoSnapshot();
      if (copy) await this.restoreFrom(copy, 'Deshacer restauración', 'Vuelve a lo que había justo antes de la última restauración.');
    });

    on('#al-eco-diag-copy', () =>
      this.copy(
        formatDiagnosticReport({ nube: cloudSync.isConfigured() ? 'configurada' : 'local' }),
        'Diagnóstico copiado.',
        'No se pudo acceder al portapapeles.'
      )
    );
    on('#al-eco-diag-clear', async () => {
      const answer = await askDialog({
        title: 'Vaciar registro',
        message: 'Se borran los errores guardados en este dispositivo.',
        actions: [{ value: 'ok', label: 'Vaciar', danger: true }],
      });
      if (!answer) return;
      clearErrorLog();
      this.paint();
    });
  }
}
