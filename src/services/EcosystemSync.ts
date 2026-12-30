import { cloudSync } from './CloudSync';
import { getPdfBytes, listNotebooks, saveNotebook } from './NotebookStore';
import { cacheRemoteArenaProfile, cacheRemoteUmbralBackup } from './UmbralBridge';
import { directoryStore } from '../state/DirectoryStore';
import { lifeStore } from '../state/LifeStore';
import { DirectoryConfig, LifeProfile, NotebookDoc } from '../types';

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
    void first.then((res) => {
      if (res.pulledScopes.length > 0 || res.notebooksCount > 0) {
        onAnyRemoteUpdate();
      }
    });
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

/** Primer encuentro del equipo con la nube: el usuario elige qué gana y eso libera las subidas. */
export async function chooseAndPull(): Promise<SyncSummary> {
  const force = window.confirm(
    '¿Usar en este equipo lo que hay en la nube?\n\nAcepta en un equipo nuevo: reemplaza lo de aquí, también lo que no se haya subido.\nCancelar: gana lo más reciente.'
  );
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

  let notebooksUpdated = 0;
  if (remoteDocs.length > 0) {
    const localDocs = await listNotebooks();
    const byId = new Map(localDocs.map((d) => [d.id, d]));
    for (const r of remoteDocs) {
      const local = byId.get(r.id);
      if (forceOverwrite || !local || r.updatedAt > local.updatedAt) {
        await saveNotebook(r);
        notebooksUpdated += 1;
      }
    }
  }

  return {
    ok: true,
    message:
      pulledScopes.length || notebooksUpdated
        ? `Sincronizado desde Supabase (${[...pulledScopes, notebooksUpdated ? `${notebooksUpdated} cuaderno(s)` : ''].filter(Boolean).join(', ')}).`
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

  if (cloudSync.needsCloudChoice()) await chooseAndPull();

  // Primero se descarga: subir a ciegas pisaría lo más nuevo de otro equipo.
  const pulled = await pullAllEcosystemFromCloud(false);
  const error = cloudSync.getSyncMeta().lastError;
  if (error || cloudSync.needsCloudChoice()) {
    return { ok: false, message: error, pulledScopes: [], notebooksCount: 0 };
  }

  const localDocs = await listNotebooks();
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
