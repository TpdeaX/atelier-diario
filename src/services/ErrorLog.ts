// Registro local de errores (últimos 50), versión de compilación y aviso de cuota llena.
// Sin servicios externos ni datos personales en el registro.

const ERROR_LOG_KEY = 'atelier_error_log_v1';
const MAX_ERRORS = 50;

export interface AppErrorEntry {
  at: number;
  source: string;
  message: string;
}

declare const __APP_BUILD_VERSION__: string | undefined;
declare const __APP_BUILD_DATE__: string | undefined;

export function getBuildInfo(): { version: string; date: string } {
  const version = typeof __APP_BUILD_VERSION__ !== 'undefined' ? __APP_BUILD_VERSION__ : 'dev';
  const date = typeof __APP_BUILD_DATE__ !== 'undefined' ? __APP_BUILD_DATE__ : 'local';
  return { version, date };
}

function sanitizeMessage(raw: unknown): string {
  const str = String(
    raw instanceof Error ? `${raw.name}: ${raw.message}` : (raw as { message?: unknown })?.message ?? raw ?? 'Error'
  );
  return str.replace(/\s+/g, ' ').trim().slice(0, 240);
}

export function getErrorLog(): AppErrorEntry[] {
  try {
    const raw = localStorage.getItem(ERROR_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is AppErrorEntry => Boolean(x && typeof x.at === 'number' && typeof x.message === 'string'))
      .slice(0, MAX_ERRORS);
  } catch {
    return [];
  }
}

export function recordAppError(source: string, err: unknown): void {
  const entry: AppErrorEntry = {
    at: Date.now(),
    source: source.slice(0, 48),
    message: sanitizeMessage(err),
  };
  try {
    const prev = getErrorLog();
    const next = [entry, ...prev].slice(0, MAX_ERRORS);
    localStorage.setItem(ERROR_LOG_KEY, JSON.stringify(next));
  } catch {
    // Si la cuota está llena, no provocar un bucle de errores.
  }
}

export function clearErrorLog(): void {
  try {
    localStorage.removeItem(ERROR_LOG_KEY);
  } catch {
    // Ignore
  }
}

export function formatDiagnosticReport(extra?: Record<string, string | number | boolean>): string {
  const build = getBuildInfo();
  const errors = getErrorLog();
  const lines = [
    `Atelier Diario · Diagnóstico`,
    `Compilación: ${build.version} (${build.date})`,
    `Fecha: ${new Date().toISOString()}`,
    `Pantalla: ${typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'node'}`,
    `Conexión: ${typeof navigator !== 'undefined' ? (navigator.onLine ? 'en línea' : 'sin red') : 'n/a'}`,
  ];
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      lines.push(`${k}: ${v}`);
    }
  }
  lines.push(`Errores registrados (${errors.length}/${MAX_ERRORS}):`);
  if (errors.length === 0) {
    lines.push('  (ninguno)');
  } else {
    for (const e of errors) {
      const ts = new Date(e.at).toISOString().slice(0, 19).replace('T', ' ');
      lines.push(`  [${ts}] (${e.source}) ${e.message}`);
    }
  }
  return lines.join('\n');
}

let errorListenersBound = false;

export function initErrorLogging(): void {
  if (errorListenersBound || typeof window === 'undefined') return;
  errorListenersBound = true;
  window.addEventListener('error', (ev) => {
    recordAppError('window.error', ev.error ?? ev.message ?? 'Error de ejecución');
  });
  window.addEventListener('unhandledrejection', (ev) => {
    recordAppError('unhandledrejection', ev.reason ?? 'Promesa rechazada');
  });
}

// --- Aviso centralizado de cuota de almacenamiento llena (LIF-07 / TRA-26) ---

let quotaExceeded = false;
const quotaListeners = new Set<() => void>();

export function isStorageQuotaExceeded(): boolean {
  return quotaExceeded;
}

export function notifyStorageQuotaExceeded(source = 'storage', err?: unknown): void {
  quotaExceeded = true;
  if (err) recordAppError(`quota:${source}`, err);
  quotaListeners.forEach((fn) => fn());
}

export function clearStorageQuotaFlag(): void {
  if (!quotaExceeded) return;
  quotaExceeded = false;
  quotaListeners.forEach((fn) => fn());
}

export function onStorageQuotaExceeded(fn: () => void): () => void {
  quotaListeners.add(fn);
  return () => quotaListeners.delete(fn);
}

/** Escribe en localStorage atrapando QuotaExceededError y avisando al shell. */
export function safeStorageSetItem(key: string, value: string, source = key): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (err) {
    notifyStorageQuotaExceeded(source, err);
    return false;
  }
}
