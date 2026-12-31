// Validación del respaldo .json antes de reemplazar nada (LIF-04 / LIF-58). Sin DOM, para poder probarla.
import type { DirectoryConfig, LifeProfile, NotebookDoc } from '../types.ts';

export const BACKUP_TYPE = 'ecosistema-atelier-respaldo-total';

export interface BackupData {
  directoryConfig?: Partial<DirectoryConfig>;
  atelierProfile?: Partial<LifeProfile>;
  notebooks: NotebookDoc[];
}

const isObj = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/** `pages` es un objeto { número de página: elementos[] }. */
function isNotebook(v: unknown): v is NotebookDoc {
  return (
    isObj(v) &&
    typeof v.id === 'string' &&
    v.id.length > 0 &&
    typeof v.title === 'string' &&
    (v.kind === 'notebook' || v.kind === 'pdf') &&
    isObj(v.pages) &&
    Object.values(v.pages).every(Array.isArray)
  );
}

export function parseBackup(text: string): { ok: true; data: BackupData } | { ok: false; message: string } {
  const bad = (message: string) => ({ ok: false as const, message });
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return bad('El archivo no es un JSON válido.');
  }
  if (!isObj(raw)) return bad('El archivo no es un respaldo del ecosistema.');
  if (raw.tipo !== undefined && raw.tipo !== BACKUP_TYPE) return bad('El archivo es de otro tipo, no un respaldo completo.');

  const profile = raw.atelierProfile;
  // Un perfil vacío `{}` borraría todo: se exige al menos una parte reconocible.
  if (profile !== undefined && !(isObj(profile) && (isObj(profile.stats) || isObj(profile.progress) || isObj(profile.todayHabits)))) {
    return bad('El perfil del respaldo está incompleto o dañado.');
  }
  const directory = raw.directoryConfig;
  if (directory !== undefined && !isObj(directory)) return bad('El directorio del respaldo está dañado.');
  const notebooks = raw.notebooks ?? [];
  if (!Array.isArray(notebooks) || !notebooks.every(isNotebook)) return bad('Algún cuaderno del respaldo está dañado.');
  if (!profile && !directory && notebooks.length === 0) return bad('El respaldo no trae datos que restaurar.');

  return {
    ok: true,
    data: {
      ...(directory ? { directoryConfig: directory as Partial<DirectoryConfig> } : {}),
      ...(profile ? { atelierProfile: profile as Partial<LifeProfile> } : {}),
      notebooks,
    },
  };
}
