import { accessToken, getSession } from './cloudSession.ts';
import { safeStorageSetItem } from './ErrorLog.ts';
import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import type { CloudSyncConfig, EcosystemScope, NotebookDoc } from '../types.ts';

const CONFIG_KEY = 'atelier_cloud_sync_v1';

export const SUPABASE_SETUP_SQL = `-- =====================================================================
-- Ecosistema OMNI (Directorio, Atelier Diario, UNUmbral, OMNI ARENA)
-- Acceso solo para tu usuario. Se puede ejecutar las veces que haga falta.
--
-- ANTES: 1) Supabase -> Authentication -> Users -> Add user -> Create new user
--           (tu correo y una contraseña, con "Auto Confirm User" marcado).
--        2) Supabase -> Authentication -> Providers / Sign In -> DESACTIVA
--           "Allow new users to sign up" para que nadie más pueda registrarse.
--        3) Inicia sesión con tu usuario en tus apps.
-- DESPUÉS: pega todo esto en SQL Editor -> New query -> Run.
-- =====================================================================

-- 0. Sin exactamente un usuario no se toca nada.
do $$
declare total integer := (select count(*) from auth.users);
begin
  if total <> 1 then
    raise exception 'Debe haber exactamente un usuario (el tuyo) en Authentication -> Users. Ahora hay %.', total;
  end if;
end $$;

-- 1. Tabla de cuadernos digitales y anotaciones sobre PDFs
create table if not exists public.atelier_documents (
  space_code text not null,
  id text not null,
  title text not null,
  kind text not null default 'notebook',
  paper text not null default 'dotted',
  page_count integer not null default 1,
  pages jsonb not null default '{}'::jsonb,
  pdf_storage_path text,
  updated_at bigint not null,
  primary key (space_code, id)
);

-- 2. Tabla unificada de estado y configuraciones de todo el ecosistema
--    Scopes: 'directory_config' | 'atelier_profile' | 'unumbral_backup' | 'arena_profile'
create table if not exists public.ecosystem_state (
  space_code text not null,
  scope text not null,
  payload jsonb not null default '{}'::jsonb,
  updated_at bigint not null,
  primary key (space_code, scope)
);

-- 3. Habilitar sincronización en vivo (Realtime) de forma segura e idempotente
do $$
begin
  alter publication supabase_realtime add table public.atelier_documents;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.ecosystem_state;
exception when duplicate_object then null;
end $$;

-- 4. Seguridad: solo tu usuario puede leer y escribir
alter table public.atelier_documents enable row level security;
alter table public.ecosystem_state enable row level security;

-- Sin sesión no hay ni permiso de lectura: las apps avisan en vez de recibir listas vacías.
revoke all on public.atelier_documents, public.ecosystem_state from anon;
grant select, insert, update, delete on public.atelier_documents, public.ecosystem_state to authenticated;

-- 5. Bucket privado para los PDF sincronizados entre dispositivos
insert into storage.buckets (id, name, public)
values ('atelier-pdfs', 'atelier-pdfs', false)
on conflict (id) do update set public = false;

do $$
declare
  dueno uuid := (select id from auth.users);
  p record;
  t text;
begin
  -- Se quitan todas las reglas anteriores: se suman entre sí y una abierta dejaría la puerta abierta.
  for p in
    select schemaname, tablename, policyname from pg_policies
    where (schemaname = 'public' and tablename in ('atelier_documents', 'ecosystem_state'))
       or (schemaname = 'storage' and tablename = 'objects'
           and (policyname like 'atelier_pdfs%' or concat(qual, with_check) like '%atelier-pdfs%'))
  loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;

  foreach t in array array['atelier_documents', 'ecosystem_state'] loop
    execute format('create policy solo_dueno on public.%I for all to authenticated using (auth.uid() = %L) with check (auth.uid() = %L)', t, dueno, dueno);
  end loop;

  execute format('create policy atelier_pdfs_dueno on storage.objects for all to authenticated using (bucket_id = %L and auth.uid() = %L) with check (bucket_id = %L and auth.uid() = %L)',
    'atelier-pdfs', dueno, 'atelier-pdfs', dueno);
end $$;
`;

/** Accepts the API URL, a dashboard URL, or a bare project ref and returns https://<ref>.supabase.co */
export function normalizeSupabaseUrl(input: string): string {
  const raw = input.trim().replace(/\/+$/, '');
  const dash = raw.match(/supabase\.com\/dashboard\/project\/([a-z0-9]{15,})/i);
  if (dash) return `https://${dash[1].toLowerCase()}.supabase.co`;
  if (/^[a-z0-9]{15,}$/i.test(raw)) return `https://${raw.toLowerCase()}.supabase.co`;
  const api = raw.match(/^(https:\/\/[a-z0-9-]+\.supabase\.co)/i);
  if (api) return api[1].toLowerCase();
  return raw;
}

export const CLOUD_OFFLINE_MESSAGE =
  'Modo local activo · No se pudo conectar con Supabase (tu proyecto puede estar pausado o sin conexión). Tus datos siguen guardados en este dispositivo.';

/** Nunca muestra el error crudo de JavaScript o de Postgres. */
export function classifyCloudError(err: unknown): string {
  const msg = String((err as { message?: unknown } | null)?.message ?? err ?? '');
  if (/schema cache|does not exist|relation .+ not exist/i.test(msg)) {
    return 'Faltan las tablas en Supabase: copia el SQL desde la pestaña SQL, pégalo en SQL Editor y pulsa Run.';
  }
  if (/invalid api key|jwt|apikey|unauthorized|\b401\b/i.test(msg)) {
    return 'Tu sesión venció o Supabase no aceptó la llave pública. Vuelve a iniciar sesión y revisa Conexión; tus datos siguen en este dispositivo.';
  }
  if (/row-level security|permission denied|\b403\b/i.test(msg)) {
    return 'Supabase no dio permiso: inicia sesión en Conexión. Tus datos siguen en este dispositivo.';
  }
  return CLOUD_OFFLINE_MESSAGE;
}

/** Un proyecto pausado puede dejar la petición colgada: se corta con plazo. */
function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const ms = String(input).includes('/storage/') ? 90000 : 12000;
  return fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(ms) });
}

interface RemoteDocRow {
  space_code: string;
  id: string;
  title: string;
  kind: 'notebook' | 'pdf';
  paper: NotebookDoc['paper'];
  page_count: number;
  pages: NotebookDoc['pages'];
  pdf_storage_path: string | null;
  updated_at: number;
}

function rowToDoc(r: RemoteDocRow): NotebookDoc {
  const { _rot, ...pages } = (r.pages ?? {}) as NotebookDoc['pages'] & { _rot?: Record<number, number> };
  return {
    id: r.id,
    title: r.title,
    kind: r.kind,
    paper: r.paper,
    pageCount: r.page_count,
    pages,
    ...(_rot ? { pageRotations: _rot } : {}),
    pdfStoragePath: r.pdf_storage_path ?? undefined,
    updatedAt: Number(r.updated_at) || Date.now(),
  };
}

export interface RemoteScopeRow<T = unknown> {
  space_code: string;
  scope: EcosystemScope;
  payload: T;
  updated_at: number;
}

export type ScopeListener = (scope: EcosystemScope, payload: unknown, updatedAt: number) => void;

class CloudSyncService {
  private client: SupabaseClient | null = null;
  private docsChannel: RealtimeChannel | null = null;
  private ecoChannel: RealtimeChannel | null = null;
  private config: CloudSyncConfig;
  private statusListeners = new Set<() => void>();
  private scopeListeners = new Set<ScopeListener>();
  private lastSyncAt = 0;
  private lastSyncError = '';

  constructor() {
    this.config = this.loadConfig();
    if (this.isConfigured() && this.config.autoSync) {
      this.initClient();
    }
  }

  private loadConfig(): CloudSyncConfig {
    try {
      const raw = localStorage.getItem(CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<CloudSyncConfig>;
        return {
          supabaseUrl: normalizeSupabaseUrl(parsed.supabaseUrl ?? ''),
          supabaseAnonKey: parsed.supabaseAnonKey ?? '',
          spaceCode: parsed.spaceCode || 'mi-espacio',
          autoSync: parsed.autoSync ?? true,
        };
      }
    } catch {
      // Ignore storage error
    }
    return {
      supabaseUrl: '',
      supabaseAnonKey: '',
      spaceCode: 'mi-espacio',
      autoSync: true,
    };
  }

  public onStatusChange(fn: () => void): () => void {
    this.statusListeners.add(fn);
    return () => this.statusListeners.delete(fn);
  }

  private emitStatus(): void {
    this.statusListeners.forEach((fn) => fn());
  }

  public onScopeUpdate(fn: ScopeListener): () => void {
    this.scopeListeners.add(fn);
    return () => this.scopeListeners.delete(fn);
  }

  public getConfig(): CloudSyncConfig {
    return { ...this.config };
  }

  public getSyncMeta(): { configured: boolean; autoSync: boolean; spaceCode: string; lastSyncAt: number; lastError: string } {
    return {
      configured: this.isConfigured(),
      autoSync: this.config.autoSync,
      spaceCode: this.config.spaceCode,
      lastSyncAt: this.lastSyncAt,
      lastError: this.lastSyncError,
    };
  }

  public isConfigured(): boolean {
    return Boolean(
      this.config.supabaseUrl.trim().startsWith('https://') &&
        this.config.supabaseAnonKey.trim().length > 20 &&
        this.config.spaceCode.trim().length >= 3
    );
  }

  public saveConfig(next: CloudSyncConfig): void {
    this.config = {
      supabaseUrl: normalizeSupabaseUrl(next.supabaseUrl),
      supabaseAnonKey: next.supabaseAnonKey.trim(),
      spaceCode: next.spaceCode.trim().toLowerCase() || 'mi-espacio',
      autoSync: next.autoSync,
    };
    safeStorageSetItem(CONFIG_KEY, JSON.stringify(this.config), 'CloudSync.saveConfig');
    this.disconnectAllRealtime();
    this.client = null;
    this.lastSyncError = '';
    if (this.isConfigured()) {
      this.initClient();
    }
    this.emitStatus();
  }

  public exportConfigToken(): string {
    return JSON.stringify({
      tipo: 'atelier-cloud-config',
      supabaseUrl: this.config.supabaseUrl,
      supabaseAnonKey: this.config.supabaseAnonKey,
      spaceCode: this.config.spaceCode,
      autoSync: this.config.autoSync,
    });
  }

  public importConfigToken(raw: string): boolean {
    try {
      const parsed = JSON.parse(raw.trim()) as Partial<CloudSyncConfig>;
      if (!parsed.supabaseUrl || !parsed.supabaseAnonKey) return false;
      this.saveConfig({
        supabaseUrl: parsed.supabaseUrl,
        supabaseAnonKey: parsed.supabaseAnonKey,
        spaceCode: parsed.spaceCode || 'mi-espacio',
        autoSync: parsed.autoSync ?? true,
      });
      return true;
    } catch {
      return false;
    }
  }

  private initClient(): void {
    if (!this.isConfigured()) return;
    try {
      this.client = createClient(this.config.supabaseUrl, this.config.supabaseAnonKey, {
        global: { fetch: fetchWithTimeout },
        // Con sesión iniciada manda el token del usuario; con null se usa la clave pública como antes.
        accessToken: () => accessToken(this.config),
      });
    } catch (err) {
      this.client = null;
      this.lastSyncError = classifyCloudError(err);
    }
  }

  private fail(err: unknown): string {
    this.lastSyncError = classifyCloudError(err);
    this.emitStatus();
    return this.lastSyncError;
  }

  private ensureClient(): SupabaseClient | null {
    if (!this.client && this.isConfigured()) {
      this.initClient();
    }
    return this.client;
  }

  public async testConnection(): Promise<{ ok: boolean; message: string; missingEcoTable?: boolean }> {
    const client = this.ensureClient();
    if (!client) {
      return { ok: false, message: 'Completa URL, Anon Key y código de espacio (mín. 3 letras).' };
    }
    const { error: docErr } = await client
      .from('atelier_documents')
      .select('id')
      .eq('space_code', this.config.spaceCode)
      .limit(1);
    if (docErr) {
      return { ok: false, message: this.fail(docErr) };
    }

    const { error: ecoErr } = await client
      .from('ecosystem_state')
      .select('scope')
      .eq('space_code', this.config.spaceCode)
      .limit(1);
    if (ecoErr) {
      return {
        ok: false,
        missingEcoTable: /ecosystem_state|schema cache|does not exist/i.test(ecoErr.message),
        message: this.fail(ecoErr),
      };
    }

    this.lastSyncError = '';
    this.lastSyncAt = Date.now();
    this.emitStatus();
    return { ok: true, message: `Conectado en vivo al espacio «${this.config.spaceCode}» (cuadernos, perfil, UNUmbral y OMNI ARENA).` };
  }

  /* -------------------- Ecosystem Scopes (All Settings & State) -------------------- */

  public async pullScope<T>(scope: EcosystemScope): Promise<{ payload: T; updatedAt: number } | null> {
    const client = this.ensureClient();
    if (!client) return null;
    const { data, error } = await client
      .from('ecosystem_state')
      .select('payload, updated_at')
      .eq('space_code', this.config.spaceCode)
      .eq('scope', scope)
      .maybeSingle();
    if (error) {
      this.fail(error);
      return null;
    }
    if (!data) return null;
    this.lastSyncAt = Date.now();
    this.lastSyncError = '';
    this.emitStatus();
    return {
      payload: data.payload as T,
      updatedAt: Number(data.updated_at) || 0,
    };
  }

  public async pullAllScopes(): Promise<Partial<Record<EcosystemScope, { payload: unknown; updatedAt: number }>>> {
    const client = this.ensureClient();
    if (!client) return {};
    const { data, error } = await client
      .from('ecosystem_state')
      .select('scope, payload, updated_at')
      .eq('space_code', this.config.spaceCode);
    if (error || !data) {
      if (error) this.fail(error);
      return {};
    }
    const out: Partial<Record<EcosystemScope, { payload: unknown; updatedAt: number }>> = {};
    for (const row of data as RemoteScopeRow[]) {
      out[row.scope] = {
        payload: row.payload,
        updatedAt: Number(row.updated_at) || 0,
      };
    }
    this.lastSyncAt = Date.now();
    this.lastSyncError = '';
    this.emitStatus();
    return out;
  }

  /** Con sesión y sin haber elegido entre lo local y la nube no se sube el perfil ni el directorio. */
  public needsCloudChoice(): boolean {
    return Boolean(getSession(this.config.supabaseUrl)) && localStorage.getItem('atelier_nube_elegida') !== this.config.spaceCode;
  }

  public markCloudChoice(): void {
    safeStorageSetItem('atelier_nube_elegida', this.config.spaceCode, 'CloudSync.markCloudChoice');
  }

  public async pushScope<T>(scope: EcosystemScope, payload: T, updatedAt = Date.now()): Promise<boolean> {
    const client = this.ensureClient();
    if (!client || !this.config.autoSync || this.needsCloudChoice()) return false;
    const { error } = await client.from('ecosystem_state').upsert(
      {
        space_code: this.config.spaceCode,
        scope,
        payload,
        updated_at: updatedAt,
      },
      { onConflict: 'space_code,scope' }
    );
    if (error) {
      this.fail(error);
      return false;
    }
    this.lastSyncAt = Date.now();
    this.lastSyncError = '';
    this.emitStatus();
    return true;
  }

  public startEcosystemRealtime(): void {
    this.stopEcosystemRealtime();
    const client = this.ensureClient();
    if (!client || !this.config.autoSync) return;

    const channel = client
      .channel(`eco-${this.config.spaceCode}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'ecosystem_state',
          filter: `space_code=eq.${this.config.spaceCode}`,
        },
        (payload) => {
          if (payload.eventType === 'DELETE') return;
          const r = payload.new as RemoteScopeRow;
          if (!r?.scope) return;
          const ts = Number(r.updated_at) || Date.now();
          this.lastSyncAt = Date.now();
          this.scopeListeners.forEach((fn) => fn(r.scope, r.payload, ts));
          this.emitStatus();
        }
      );
    this.ecoChannel = channel;
    this.subscribeWithToken(client, channel, () => this.ecoChannel === channel);
  }

  public stopEcosystemRealtime(): void {
    if (this.ecoChannel && this.client) {
      void this.client.removeChannel(this.ecoChannel);
    }
    this.ecoChannel = null;
  }

  /* -------------------- Notebooks & PDFs -------------------- */

  public async pullAllNotebooks(): Promise<NotebookDoc[]> {
    const client = this.ensureClient();
    if (!client) return [];
    const { data, error } = await client
      .from('atelier_documents')
      .select('*')
      .eq('space_code', this.config.spaceCode);
    if (error || !data) {
      if (error) this.fail(error);
      return [];
    }
    this.lastSyncAt = Date.now();
    this.emitStatus();
    return (data as RemoteDocRow[]).map(rowToDoc);
  }

  public async pushNotebook(doc: NotebookDoc): Promise<boolean> {
    const client = this.ensureClient();
    if (!client || !this.config.autoSync || this.needsCloudChoice()) return false;
    const row: RemoteDocRow = {
      space_code: this.config.spaceCode,
      id: doc.id,
      title: doc.title,
      kind: doc.kind,
      paper: doc.paper,
      page_count: doc.pageCount,
      // Los giros viajan dentro de `pages` para no exigir una columna nueva en Supabase.
      pages: doc.pageRotations ? ({ ...doc.pages, _rot: doc.pageRotations } as NotebookDoc['pages']) : doc.pages,
      pdf_storage_path: doc.pdfStoragePath ?? null,
      updated_at: doc.updatedAt,
    };
    const { error } = await client
      .from('atelier_documents')
      .upsert(row, { onConflict: 'space_code,id' });
    if (error) {
      this.fail(error);
      return false;
    }
    this.lastSyncAt = Date.now();
    this.lastSyncError = '';
    this.emitStatus();
    return true;
  }

  public async deleteRemotePdf(storagePath: string): Promise<void> {
    const client = this.ensureClient();
    if (!client || !storagePath || this.needsCloudChoice()) return;
    await client.storage.from('atelier-pdfs').remove([storagePath]).catch(() => {});
  }

  public async deleteRemoteNotebook(id: string, pdfStoragePath?: string): Promise<void> {
    const client = this.ensureClient();
    if (!client || !this.config.autoSync || this.needsCloudChoice()) return;
    await client
      .from('atelier_documents')
      .delete()
      .eq('space_code', this.config.spaceCode)
      .eq('id', id);
    if (pdfStoragePath) {
      await this.deleteRemotePdf(pdfStoragePath);
    }
  }

  public async uploadPdf(docId: string, bytes: ArrayBuffer): Promise<string | null> {
    const client = this.ensureClient();
    if (!client || this.needsCloudChoice()) return null;
    const path = `${this.config.spaceCode}/${docId}.pdf`;
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const { error } = await client.storage.from('atelier-pdfs').upload(path, blob, {
      contentType: 'application/pdf',
      upsert: true,
    });
    return error ? null : path;
  }

  public async downloadPdf(storagePath: string): Promise<ArrayBuffer | null> {
    const client = this.ensureClient();
    if (!client) return null;
    const { data, error } = await client.storage.from('atelier-pdfs').download(storagePath);
    if (error || !data) return null;
    return data.arrayBuffer();
  }

  public subscribeRealtime(
    onRemoteUpsert: (doc: NotebookDoc) => void,
    onRemoteDelete: (id: string) => void
  ): void {
    this.disconnectRealtime();
    const client = this.ensureClient();
    if (!client || !this.config.autoSync) return;

    const channel = client
      .channel(`atelier-${this.config.spaceCode}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'atelier_documents',
          filter: `space_code=eq.${this.config.spaceCode}`,
        },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as Partial<RemoteDocRow>;
            if (oldRow?.id) onRemoteDelete(oldRow.id);
            return;
          }
          const r = payload.new as RemoteDocRow;
          if (!r?.id) return;
          onRemoteUpsert(rowToDoc(r));
        }
      );
    this.docsChannel = channel;
    this.subscribeWithToken(client, channel, () => this.docsChannel === channel);
  }

  /** Unirse antes de tener el token de la sesión dejaría el canal como anónimo, sin recibir nada. */
  private subscribeWithToken(client: SupabaseClient, channel: RealtimeChannel, current: () => boolean): void {
    const join = () => {
      if (current()) channel.subscribe();
    };
    void client.realtime.setAuth().then(join, join);
  }

  public disconnectRealtime(): void {
    if (this.docsChannel && this.client) {
      void this.client.removeChannel(this.docsChannel);
    }
    this.docsChannel = null;
  }

  public disconnectAllRealtime(): void {
    this.disconnectRealtime();
    this.stopEcosystemRealtime();
  }
}

export const cloudSync = new CloudSyncService();
