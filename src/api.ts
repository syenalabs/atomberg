const base = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const tokenKey = 'atomberg_token';
export const getToken = () => sessionStorage.getItem(tokenKey) || '';
export const setToken = (token: string) => sessionStorage.setItem(tokenKey, token);
export const clearToken = () => sessionStorage.removeItem(tokenKey);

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
