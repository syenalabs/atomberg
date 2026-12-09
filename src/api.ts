const base = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const tokenKey = 'atomberg_token';
// localStorage survives tab close, browser restart and the iOS home-screen app;
// sessionStorage (used before) is wiped whenever the tab or PWA is closed.
const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* Private mode. */ } },
  del: (k: string) => { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch { /* Private mode. */ } },
};
export const getToken = () => store.get(tokenKey) || (() => {
  // One-time migration of a token saved by the old sessionStorage build.
  try { const old = sessionStorage.getItem(tokenKey); if (old) { store.set(tokenKey, old); sessionStorage.removeItem(tokenKey); return old; } } catch { /* ignore */ }
  return '';
})();
export const setToken = (token: string) => store.set(tokenKey, token);
export const clearToken = () => store.del(tokenKey);
export class UnauthorizedError extends Error {}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const requestUrl = `${base}${path}`;
  let response: Response;
  try {
    response = await fetch(requestUrl, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}), ...init.headers },
    });
  } catch (error) {
    if (error instanceof TypeError) {
      const backend = base || (typeof window === 'undefined' ? 'the backend' : window.location.origin);
      const origin = typeof window === 'undefined' ? 'your frontend origin' : window.location.origin;
      throw new Error(
        `Couldn't reach ${backend}. Check that the backend is running, VITE_API_BASE_URL points to the correct API, CORS_ORIGINS allows ${origin}, and HTTPS requirements are met. The browser console has the exact cause.`,
        { cause: error },
      );
    }
    throw error;
  }
  const data = await response.json().catch(() => ({}));
  if (response.status === 401 && !path.startsWith('/api/auth/')) { clearToken(); throw new UnauthorizedError(data.error || 'Session expired. Sign in again.'); }
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data as T;
}
export const login = (password: string) => call<{token:string}>('/api/auth/login', { method: 'POST', body: JSON.stringify({ password }) });
export const getFans = () => call<{fans: Fan[]}>('/api/fans');
export const sendCommand = (id: string, command: Record<string, number>) => call<CommandResult>(`/api/fans/${encodeURIComponent(id)}/command`, { method: 'POST', body: JSON.stringify(command) });
export function socketUrl() {
  const url = new URL(`${base || window.location.origin}/ws`);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.searchParams.set('token', getToken());
  return url.toString();
}
export type Fan = { device_id: string; name: string; ip: string; online: boolean; power?: number | boolean; speed?: number; sleep?: number | boolean; timer?: number; led?: number | boolean; series?: string; last_seen?: number; raw?: unknown };
export type CommandResult = { sent: boolean; confirmed: boolean; message: string };
