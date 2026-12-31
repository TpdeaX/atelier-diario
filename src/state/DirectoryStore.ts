import { cloudSync } from '../services/CloudSync.ts';
import { safeStorageSetItem } from '../services/ErrorLog.ts';
import type { DirectoryConfig } from '../types.ts';

const STORAGE_KEY = 'atelier_directory_config_v1';

export const DEFAULT_DIRECTORY_ORDER = [
  'mod-reader',
  'mod-studio',
  'mod-calligraphy',
  'mod-drawing',
  'mod-typing',
  'mod-language',
  'mod-mindset',
  'mod-focuslab',
  'mod-singing',
  'mod-calm',
  'mod-critical',
  'mod-writing',
  'mod-finance',
  'mod-vitality',
  'mod-compass',
  'mod-career',
  'mod-guides',
  'app-unumbral',
  'app-arena',
];

export const DEFAULT_USER_NAME = 'Mi perfil';
export const DEFAULT_USER_INITIALS = 'MP';

export function computeInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return DEFAULT_USER_INITIALS;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function defaultDirectoryConfig(): DirectoryConfig {
  return {
    userName: DEFAULT_USER_NAME,
    userSubtitle: 'Sede Personal · Ecosistema',
    userInitials: DEFAULT_USER_INITIALS,
    ecosystemTitle: 'Ecosistema Atelier',
    ecosystemSubtitle: 'Directorio Unificado · Estudio, Universidad y Entrenamiento',
    activeCategory: 'all',
    pinnedIds: ['app-unumbral', 'mod-studio', 'app-arena'],
    hiddenIds: [],
    order: [...DEFAULT_DIRECTORY_ORDER],
    customLinks: [],
    companionUrls: {
      unumbral: '',
      arena: '',
    },
    updatedAt: 0,
  };
}

/**
 * Normaliza sin destruir campos que pertenecen a Directorio (TRA-21):
 * preserva `companionUrls.atelier`, `order` (incl. `app-neurolab`), `hiddenIds`,
 * `pinnedIds`, `customLinks`, `ecosystemTitle`, `ecosystemSubtitle` y cualquier clave adicional.
 */
export function normalizeDirectoryConfig(
  raw: Partial<DirectoryConfig> | Record<string, unknown> | null | undefined
): DirectoryConfig {
  const base = defaultDirectoryConfig();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<DirectoryConfig> & Record<string, unknown>;
  const userName = (typeof r.userName === 'string' ? r.userName.trim() : '') || base.userName;
  const rawInitials = typeof r.userInitials === 'string' ? r.userInitials.trim() : '';
  const incomingOrder = Array.isArray(r.order) ? r.order.filter((x): x is string => typeof x === 'string') : null;
  const incomingCompanion =
    r.companionUrls && typeof r.companionUrls === 'object' ? (r.companionUrls as DirectoryConfig['companionUrls']) : null;

  return {
    ...base,
    ...r,
    userName,
    userSubtitle: (typeof r.userSubtitle === 'string' ? r.userSubtitle.trim() : '') || base.userSubtitle,
    userInitials: (rawInitials || computeInitials(userName)).slice(0, 3).toUpperCase() || DEFAULT_USER_INITIALS,
    pinnedIds: Array.isArray(r.pinnedIds) ? [...r.pinnedIds] : base.pinnedIds,
    hiddenIds: Array.isArray(r.hiddenIds) ? [...r.hiddenIds] : [],
    order: incomingOrder && incomingOrder.length > 0 ? incomingOrder : [...base.order],
    customLinks: Array.isArray(r.customLinks) ? [...r.customLinks] : [],
    companionUrls: {
      ...(incomingCompanion ?? {}),
      unumbral: typeof incomingCompanion?.unumbral === 'string' ? incomingCompanion.unumbral : '',
      arena: typeof incomingCompanion?.arena === 'string' ? incomingCompanion.arena : '',
    },
    updatedAt: Number(r.updatedAt) || 0,
  };
}

/**
 * Fusiona SOLO la identidad editada desde Atelier (`userName`, `userSubtitle`, `userInitials`)
 * sobre el objeto completo existente de `directory_config` sin tocar ningún campo del Directorio.
 */
export function mergeDirectoryIdentity(
  existingRaw: Partial<DirectoryConfig> | Record<string, unknown> | null | undefined,
  patch: { userName?: string; userSubtitle?: string; userInitials?: string },
  now = Date.now()
): DirectoryConfig {
  const existingObj = existingRaw && typeof existingRaw === 'object' ? (existingRaw as Record<string, unknown>) : {};
  const normalized = normalizeDirectoryConfig(existingObj);
  const nextName =
    patch.userName !== undefined ? patch.userName.trim() || DEFAULT_USER_NAME : normalized.userName;
  const nextSubtitle =
    patch.userSubtitle !== undefined
      ? patch.userSubtitle.trim() || 'Sede Personal · Ecosistema'
      : normalized.userSubtitle;
  const nextInitials =
    patch.userInitials !== undefined
      ? patch.userInitials.trim().slice(0, 3).toUpperCase() || computeInitials(nextName)
      : patch.userName !== undefined
        ? computeInitials(nextName)
        : normalized.userInitials;

  return {
    ...existingObj,
    ...normalized,
    userName: nextName,
    userSubtitle: nextSubtitle,
    userInitials: nextInitials,
    updatedAt: now,
  };
}

/**
 * Qué hacer antes de subir desde Atelier. `identityEditBase` es la fecha del catálogo sobre el que se editó el
 * nombre aquí (null = Atelier no tocó nada): sin edición propia, una nube igual o más nueva se aplica tal cual.
 */
export function planDirectoryPush(
  local: Record<string, unknown>,
  remote: { payload: Record<string, unknown>; updatedAt: number } | null,
  identityEditBase: number | null
): { action: 'apply' | 'push'; config: DirectoryConfig } {
  const localTs = Number(local.updatedAt) || 0;
  if (!remote?.payload) {
    return { action: 'push', config: normalizeDirectoryConfig({ ...local, updatedAt: localTs || Date.now() }) };
  }
  if (identityEditBase === null && remote.updatedAt >= localTs) {
    return { action: 'apply', config: normalizeDirectoryConfig({ ...remote.payload, updatedAt: remote.updatedAt }) };
  }
  const remoteCatalogIsNewer = remote.updatedAt > (identityEditBase ?? localTs);
  const me = normalizeDirectoryConfig(local);
  const config = mergeDirectoryIdentity(
    remoteCatalogIsNewer ? remote.payload : local,
    { userName: me.userName, userSubtitle: me.userSubtitle, userInitials: me.userInitials },
    Math.max(localTs, remote.updatedAt + 1)
  );
  return { action: 'push', config };
}

class DirectoryStore {
  private identityEditBase: number | null = null;
  private config: DirectoryConfig;
  private listeners = new Set<() => void>();
  private pushTimer = 0;

  constructor() {
    this.config = this.load();
  }

  private readRawFromStorage(): Record<string, unknown> | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }

  private load(): DirectoryConfig {
    const raw = this.readRawFromStorage();
    return raw ? normalizeDirectoryConfig(raw) : defaultDirectoryConfig();
  }

  private save(syncCloud = true): void {
    safeStorageSetItem(STORAGE_KEY, JSON.stringify(this.config), 'DirectoryStore.save');
    this.listeners.forEach((fn) => fn());
    if (syncCloud && cloudSync.isConfigured()) {
      window.clearTimeout(this.pushTimer);
      this.pushTimer = window.setTimeout(() => {
        void this.pushNow();
      }, 500);
    }
  }

  public async pushNow(): Promise<boolean> {
    if (!cloudSync.isConfigured()) return false;
    const remote = await cloudSync.pullScope<Record<string, unknown>>('directory_config');
    const local = this.readRawFromStorage() ?? (this.config as unknown as Record<string, unknown>);
    const plan = planDirectoryPush(local, remote, this.identityEditBase);
    if (plan.action === 'apply') {
      this.applyRemote(plan.config, plan.config.updatedAt, true);
      return true;
    }
    this.config = plan.config;
    safeStorageSetItem(STORAGE_KEY, JSON.stringify(this.config), 'DirectoryStore.pushNow');
    const ok = await cloudSync.pushScope('directory_config', this.config, this.config.updatedAt);
    if (ok) this.identityEditBase = null;
    return ok;
  }

  public applyRemote(raw: Partial<DirectoryConfig>, remoteUpdatedAt: number, force = false): boolean {
    const ts = Math.max(Number(remoteUpdatedAt) || 0, Number(raw?.updatedAt) || 0);
    const clean = normalizeDirectoryConfig({ ...raw, updatedAt: ts });
    if (!force && clean.updatedAt <= this.config.updatedAt) return false;
    this.config = clean;
    safeStorageSetItem(STORAGE_KEY, JSON.stringify(this.config), 'DirectoryStore.applyRemote');
    this.listeners.forEach((fn) => fn());
    return true;
  }

  /** El catálogo del Directorio solo se restaura entero si este equipo aún no tiene uno (TRA-21). */
  public restoreFromBackup(raw: Partial<DirectoryConfig>): void {
    if (!this.readRawFromStorage()) {
      this.applyRemote({ ...raw, updatedAt: Date.now() }, Date.now(), true);
      void this.pushNow();
      return;
    }
    this.updateIdentity({ userName: raw.userName, userSubtitle: raw.userSubtitle, userInitials: raw.userInitials });
  }

  public syncFromStorage(): boolean {
    const raw = this.readRawFromStorage();
    if (!raw) return false;
    const next = normalizeDirectoryConfig(raw);
    if (
      next.updatedAt !== this.config.updatedAt ||
      next.userName !== this.config.userName ||
      next.userInitials !== this.config.userInitials
    ) {
      this.config = next;
      this.listeners.forEach((fn) => fn());
      return true;
    }
    return false;
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  public get(): DirectoryConfig {
    return this.config;
  }

  /** Atelier solo actualiza identidad (nombre, subtítulo, iniciales) preservando todo el resto del Directorio (TRA-21). */
  public updateIdentity(patch: {
    userName?: string;
    userSubtitle?: string;
    userInitials?: string;
  }): void {
    const latestOnDisk = this.readRawFromStorage() ?? (this.config as unknown as Record<string, unknown>);
    this.identityEditBase ??= Number(latestOnDisk.updatedAt) || 0;
    this.config = mergeDirectoryIdentity(latestOnDisk, patch, Date.now());
    this.save(true);
  }
}

export const directoryStore = new DirectoryStore();
