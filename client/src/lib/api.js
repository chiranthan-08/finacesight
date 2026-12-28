import axios from 'axios';
import { handleStandaloneRequest } from './standaloneApi';

export const TOKEN_KEY = 'finova_auth_token';

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
const isLocalHost =
  typeof window !== 'undefined' &&
  ['localhost', '127.0.0.1'].includes(window.location.hostname);

let apiMode = configuredApiUrl ? 'backend' : isLocalHost ? 'unknown' : 'standalone';
let probePromise = null;

export function getApiMode() {
  return apiMode === 'backend' ? 'backend' : 'standalone';
}

async function detectBackend() {
  if (configuredApiUrl) {
    apiMode = 'backend';
    return 'backend';
  }
  if (!isLocalHost) {
    apiMode = 'standalone';
    return 'standalone';
  }
  if (apiMode !== 'unknown') return apiMode;
  if (probePromise) return probePromise;

  probePromise = (async () => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1500);
      const res = await fetch('/api/health', { signal: controller.signal });
      clearTimeout(timer);
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const json = await res.json();
        if (json?.status === 'ok') {
          apiMode = 'backend';
          return 'backend';
        }
      }
    } catch {
      // Backend unreachable (e.g. closed terminal / Antigravity closed)
    }
    apiMode = 'standalone';
    return 'standalone';
  })();

  return probePromise;
}

const rawAxios = axios.create({
  baseURL: configuredApiUrl || '/api',
  timeout: 15000,
});

const api = axios.create({
  baseURL: configuredApiUrl || '/api',
  timeout: 15000,
  adapter: async (config) => {
    const token = localStorage.getItem(TOKEN_KEY);
    const headers = { ...(config.headers || {}) };
    if (token && !headers.Authorization) {
      headers.Authorization = `Bearer ${token}`;
    }
    const enrichedConfig = { ...config, headers };

    const mode = await detectBackend();

    if (mode === 'backend') {
      // If a user holds a standalone token (from earlier offline session) while backend just came online,
      // gracefully route to standalone so their session still works, OR re-login cleanly on /auth/*.
      if (token?.startsWith('finova_local.') && !config.url?.includes('/auth/login') && !config.url?.includes('/auth/register')) {
        return handleStandaloneRequest(enrichedConfig);
      }
      try {
        const res = await rawAxios.request({
          ...enrichedConfig,
          adapter: undefined,
        });
        const ct = String(res.headers?.['content-type'] || '');
        if (typeof res.data === 'string' && ct.includes('text/html')) {
          apiMode = 'standalone';
          return handleStandaloneRequest(enrichedConfig);
        }
        return res;
      } catch (err) {
        // Fallback smoothly if backend is down or unreachable (no response / proxy 502 / ECONNREFUSED)
        const status = err.response?.status;
        if (!configuredApiUrl && (!err.response || status === 502 || status === 503 || status === 504)) {
          apiMode = 'standalone';
          return handleStandaloneRequest(enrichedConfig);
        }
        throw err;
      }
    }

    return handleStandaloneRequest(enrichedConfig);
  },
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    if (
      status === 401 &&
      !error.config?.url?.includes('/auth/login') &&
      !error.config?.url?.includes('/auth/register')
    ) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event('finova:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  return error?.response?.data?.message || error?.message || fallback;
}

export function createIdempotencyKey(prefix = 'op') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default api;
