// Sesión de Supabase Auth compartida por las apps del ecosistema (mismo origen, misma clave de localStorage).
// Copia idéntica en directorio, omni-arena y omni-life; UNUmbral tiene la suya en lib/cloudSession.js.
import { notifyStorageQuotaExceeded } from './ErrorLog.ts';

export const SESSION_KEY = 'omni_cloud_session_v1';

interface Project {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export interface CloudSession {
  url: string;
  email: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

export function getSession(url: string): CloudSession | null {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null') as CloudSession | null;
    return s && s.url === url && s.accessToken && s.refreshToken ? s : null;
  } catch {
    return null;
  }
}

function requestToken(p: Project, grant: 'password' | 'refresh_token', body: object): Promise<Response> {
  return fetch(`${p.supabaseUrl}/auth/v1/token?grant_type=${grant}`, {
    method: 'POST',
    headers: { apikey: p.supabaseAnonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    // Sin plazo, una señal mala dejaría a todas las pestañas esperando el mismo candado.
    signal: AbortSignal.timeout(10_000),
  });
}

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user?: { email?: string };
}

function store(url: string, data: TokenResponse): { session: CloudSession; stored: boolean } {
  const session: CloudSession = {
    url,
    email: data.user?.email ?? '',
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return { session, stored: true };
  } catch (err) {
    notifyStorageQuotaExceeded('cloudSession', err);
    return { session, stored: false };
  }
}

export async function signIn(p: Project, email: string, password: string): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await requestToken(p, 'password', { email: email.trim(), password });
    if (res.ok) {
      const saved = store(p.supabaseUrl, (await res.json()) as TokenResponse);
      if (!saved.stored) {
        return {
          ok: false,
          message: 'Sesión validada, pero el almacenamiento del navegador está lleno. Exporta tu respaldo y libera espacio.',
        };
      }
      return { ok: true, message: 'Sesión iniciada.' };
    }
    const error = (await res.json().catch(() => ({}))) as { error_code?: string };
    if (error.error_code === 'email_not_confirmed') {
      return { ok: false, message: 'Falta confirmar el correo: en Supabase crea el usuario con «Auto Confirm».' };
    }
    if (res.status === 429) return { ok: false, message: 'Demasiados intentos: espera un minuto.' };
    if (res.status === 400) return { ok: false, message: 'Correo o contraseña incorrectos.' };
    return { ok: false, message: 'Supabase no aceptó el inicio de sesión. Revisa la dirección y la clave.' };
  } catch {
    return { ok: false, message: 'Sin conexión con Supabase.' };
  }
}

/** Cierra la sesión en este dispositivo; el aviso a Supabase no bloquea. */
export function signOut(p: Project): void {
  const s = getSession(p.supabaseUrl);
  localStorage.removeItem(SESSION_KEY);
  if (!s) return;
  void fetch(`${p.supabaseUrl}/auth/v1/logout?scope=local`, {
    method: 'POST',
    headers: { apikey: p.supabaseAnonKey, Authorization: `Bearer ${s.accessToken}` },
  }).catch(() => {});
}

const fresh = (s: CloudSession): boolean => s.expiresAt - Date.now() > 60_000;

async function refresh(p: Project): Promise<string | null> {
  // Se vuelve a leer: otra pestaña u otra app pudo haberla renovado mientras se esperaba.
  const s = getSession(p.supabaseUrl);
  if (!s) return null;
  if (fresh(s)) return s.accessToken;
  try {
    const res = await requestToken(p, 'refresh_token', { refresh_token: s.refreshToken });
    if (res.ok) {
      const data = (await res.json()) as TokenResponse;
      // Si mientras llegaba cerraron sesión o entraron de nuevo, no se pisa.
      const now = getSession(p.supabaseUrl);
      if (now?.refreshToken !== s.refreshToken) return now?.accessToken ?? null;
      return store(p.supabaseUrl, data).session.accessToken;
    }
    // Sesión revocada o vencida: se cierra para que la app pida entrar otra vez.
    if ([400, 401, 403].includes(res.status) && getSession(p.supabaseUrl)?.refreshToken === s.refreshToken) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
  } catch {
    // Sin red: la sesión se conserva para cuando vuelva.
  }
  return s.accessToken;
}

/** Token para las peticiones. null = sin sesión: se usa la clave pública, como antes. */
export async function accessToken(p: Project): Promise<string | null> {
  const s = getSession(p.supabaseUrl);
  if (!s) return null;
  if (fresh(s)) return s.accessToken;
  // Un refresco a la vez entre pestañas: el token de refresco cambia en cada uso.
  return navigator.locks ? navigator.locks.request(SESSION_KEY, () => refresh(p)) : refresh(p);
}
