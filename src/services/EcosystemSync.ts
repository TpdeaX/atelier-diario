import { cloudSync } from './CloudSync.ts';
import { BACKUP_TYPE, type BackupData } from './Backup.ts';
import { deleteNotebook, getPdfBytes, listNotebooks, saveNotebook, saveUndoSnapshot } from './NotebookStore.ts';
import { cacheRemoteArenaProfile, cacheRemoteUmbralBackup } from './UmbralBridge.ts';
import { directoryStore } from '../state/DirectoryStore.ts';
import { lifeStore } from '../state/LifeStore.ts';
import type { DirectoryConfig, LifeProfile, NotebookDoc } from '../types.ts';
import { askDialog } from '../ui/CustomControls.ts';

export interface SyncSummary {
  ok: boolean;
  message: string;
  pulledScopes: string[];
  notebooksCount: number;
}

let realtimeWired = false;

export function initEcosystemRealtime(onAnyRemoteUpdate: () => void): void {
  if (realtimeWired) return;
  realtimeWired = true;

  cloudSync.onScopeUpdate((scope, payload, updatedAt) => {
    let changed = false;
    if (scope === 'directory_config' && payload) {
      changed = directoryStore.applyRemote(payload as Partial<DirectoryConfig>, updatedAt);
    } else if (scope === 'atelier_profile' && payload) {
      changed = lifeStore.applyRemote(payload as Partial<LifeProfile>, updatedAt);
    } else if (scope === 'unumbral_backup' && payload) {
      cacheRemoteUmbralBackup(payload, updatedAt);
      changed = true;
    } else if (scope === 'arena_profile' && payload) {
      cacheRemoteArenaProfile(payload);
      changed = true;
    }
    if (changed) onAnyRemoteUpdate();
  });

  if (cloudSync.isConfigured() && cloudSync.getConfig().autoSync) {
    cloudSync.startEcosystemRealtime();
    const first = cloudSync.needsCloudChoice() ? chooseAndPull() : pullAllEcosystemFromCloud();
    void first
      .then((res) => {
        lifeStore.markInitialPullDone();
        if (res.pulledScopes.length > 0 || res.notebooksCount > 0) {
          onAnyRemoteUpdate();
        }
      })
      .catch(() => {
        lifeStore.markInitialPullDone();
      });
  } else {
    lifeStore.markInitialPullDone();
  }
}

/** Un PDF importado sin sesión o sin red quedó sin subir: se reintenta antes de subir su ficha. */
async function pushNotebookWithPdf(doc: NotebookDoc): Promise<void> {
  let ready = doc;
  if (doc.kind === 'pdf' && !doc.pdfStoragePath) {
    const bytes = await getPdfBytes(doc.id);
    const path = bytes ? await cloudSync.uploadPdf(doc.id, bytes) : null;
    // La subida puede tardar: se relee para no pisar trazos nuevos ni revivir un libro borrado.
    const current = (await listNotebooks()).find((d) => d.id === doc.id);
    if (!current) return;
    ready = path ? { ...current, pdfStoragePath: path } : current;
    if (path) await saveNotebook(ready);
  }
  await cloudSync.pushNotebook(ready);
}

/** Primer encuentro del equipo con la nube: el usuario elige qué gana y eso libera las subidas (TRA-03 / LIF-04). */
export async function chooseAndPull(): Promise<SyncSummary> {
  const answer = await askDialog({
    title: 'Primera sincronización en este equipo',
    message:
      'Elige qué conservar: «Usar nube» reemplaza los datos locales (recomendado en un equipo nuevo); «Combinar por fecha» conserva lo más reciente de cada dispositivo.',
    actions: [
      { value: 'merge', label: 'Combinar por fecha' },
      { value: 'cloud', label: 'Usar nube', primary: true },
    ],
  });
  if (!answer) {
    return {
      ok: false,
      message: 'Sincronización pausada hasta que elijas si conservar lo local o usar la nube.',
      pulledScopes: [],
      notebooksCount: 0,
    };
  }
  const force = answer.value === 'cloud';
  if (force) await saveUndoCopy();
  const res = await pullAllEcosystemFromCloud(force);
  // Si la descarga falló se vuelve a preguntar la próxima vez.
  if (!cloudSync.getSyncMeta().lastError) cloudSync.markCloudChoice();
  return res;
}

export async function pullAllEcosystemFromCloud(forceOverwrite = false): Promise<SyncSummary> {
  if (!cloudSync.isConfigured()) {
    return {
      ok: false,
      message: 'Configura tu Supabase URL, Anon Key y código de espacio primero.',
      pulledScopes: [],
      notebooksCount: 0,
    };
  }

  // En orden: así un fallo de cuadernos no queda tapado por el acierto de los estados.
  const scopes = await cloudSync.pullAllScopes();
  const remoteDocs = await cloudSync.pullAllNotebooks();

  const pulledScopes: string[] = [];

  const dirRemote = scopes.directory_config;
  if (dirRemote?.payload) {
    const applied = directoryStore.applyRemote(
      dirRemote.payload as Partial<DirectoryConfig>,
      dirRemote.updatedAt,
      forceOverwrite
    );
    if (applied) pulledScopes.push('Directorio');
  }

  const lifeRemote = scopes.atelier_profile;
  if (lifeRemote?.payload) {
    const applied = lifeStore.applyRemote(
      lifeRemote.payload as Partial<LifeProfile>,
      lifeRemote.updatedAt,
      forceOverwrite
    );
    if (applied) pulledScopes.push('Perfil Atelier');
  }

  const umbralRemote = scopes.unumbral_backup;
  if (umbralRemote?.payload) {
    cacheRemoteUmbralBackup(umbralRemote.payload, umbralRemote.updatedAt);
    pulledScopes.push('UNUmbral');
  }

  const arenaRemote = scopes.arena_profile;
  if (arenaRemote?.payload) {
    cacheRemoteArenaProfile(arenaRemote.payload);
    pulledScopes.push('OMNI ARENA');
  }

  // Marcas de borrado (LIF-02): evita que cuadernos borrados en otro dispositivo revivan al sincronizar.
  const deletedMap = lifeStore.getDeletedNotebooks();
  const localDocs = await listNotebooks();
  const byId = new Map(localDocs.map((d) => [d.id, d]));

  let notebooksUpdated = 0;

  // 1. Aplicar borrados remotos sobre copias locales más antiguas que la marca de borrado.
  for (const local of localDocs) {
    const delAt = deletedMap[local.id];
    if (delAt && delAt >= local.updatedAt) {
      await deleteNotebook(local.id);
      byId.delete(local.id);
      notebooksUpdated += 1;
    }
  }

  // 2. Bajar cuadernos remotos solo si no fueron borrados posteriormente (salvo forceOverwrite).
  for (const r of remoteDocs) {
    const delAt = deletedMap[r.id];
    if (!forceOverwrite && delAt && delAt >= r.updatedAt) {
      // Borrado localmente más tarde: eliminar la copia remota obsoleta cuando haya permiso.
      void cloudSync.deleteRemoteNotebook(r.id, r.pdfStoragePath);
      continue;
    }
    const local = byId.get(r.id);
    if (forceOverwrite || !local || r.updatedAt > local.updatedAt) {
      await saveNotebook(r);
      notebooksUpdated += 1;
    }
  }

  return {
    ok: true,
    message:
      pulledScopes.length || notebooksUpdated
        ? `Sincronizado desde Supabase (${[...pulledScopes, notebooksUpdated ? `${notebooksUpdated} ${notebooksUpdated === 1 ? 'cuaderno' : 'cuadernos'}` : ''].filter(Boolean).join(', ')}).`
        : 'Conectado con Supabase. Todo al día.',
    pulledScopes,
    notebooksCount: notebooksUpdated,
  };
}

export async function pushAndPullAllEcosystem(): Promise<SyncSummary> {
  if (!cloudSync.isConfigured()) {
    return {
      ok: false,
      message: 'Completa URL, Anon Key y código de espacio antes de sincronizar.',
      pulledScopes: [],
      notebooksCount: 0,
    };
  }

  const test = await cloudSync.testConnection();
  if (!test.ok) {
    return {
      ok: false,
      message: test.message,
      pulledScopes: [],
      notebooksCount: 0,
    };
  }

  if (cloudSync.needsCloudChoice()) {
    const choice = await chooseAndPull();
    if (!choice.ok) return choice;
  }

  // Primero se descarga: subir a ciegas pisaría lo más nuevo de otro equipo.
  const pulled = await pullAllEcosystemFromCloud(false);
  lifeStore.markInitialPullDone();
  const error = cloudSync.getSyncMeta().lastError;
  if (error) {
    return { ok: false, message: error, pulledScopes: [], notebooksCount: 0 };
  }
  if (cloudSync.needsCloudChoice()) {
    return {
      ok: false,
      message: 'Elige primero si deseas conservar lo local o usar la nube para activar las subidas.',
      pulledScopes: [],
      notebooksCount: 0,
    };
  }

  const deletedMap = lifeStore.getDeletedNotebooks();
  const localDocs = (await listNotebooks()).filter((doc) => {
    const delAt = deletedMap[doc.id];
    return !(delAt && delAt >= doc.updatedAt);
  });

  await Promise.all([
    directoryStore.pushNow(),
    lifeStore.pushNow(),
    ...localDocs.map(pushNotebookWithPdf),
  ]);
  cloudSync.startEcosystemRealtime();
  return {
    ...pulled,
    message: `Todo guardado y sincronizado en el espacio «${cloudSync.getConfig().spaceCode}».`,
  };
}

/** Respaldo completo (sin los binarios PDF, que viven aparte en este navegador o en el bucket). */
export async function buildBackup(): Promise<string> {
  return JSON.stringify(
    {
      tipo: BACKUP_TYPE,
      version: 2,
      nota: 'Los archivos PDF importados no van dentro de este respaldo: guarda los originales.',
      exportedAt: new Date().toISOString(),
      directoryConfig: directoryStore.get(),
      atelierProfile: lifeStore.get(),
      notebooks: await listNotebooks(),
    },
    null,
    2
  );
}

export async function saveUndoCopy(): Promise<void> {
  await saveUndoSnapshot(await buildBackup());
}

/** Restaura un respaldo ya validado. Lo restaurado queda como lo más reciente para que la nube no lo pise. */
export async function restoreBackup(data: BackupData): Promise<void> {
  if (data.directoryConfig) directoryStore.restoreFromBackup(data.directoryConfig);
  if (data.atelierProfile) lifeStore.replaceAll(data.atelierProfile);
  for (const nb of data.notebooks) {
    const doc = { ...nb, updatedAt: Date.now() };
    lifeStore.clearDeletedNotebook(doc.id);
    await saveNotebook(doc);
    void cloudSync.pushNotebook(doc);
  }
}
