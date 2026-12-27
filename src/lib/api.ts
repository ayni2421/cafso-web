const host = window.location.hostname || 'localhost';
const protocol = window.location.protocol === 'https:' ? 'https:' : 'http:';
export const API_BASE =
  ((import.meta as any).env?.VITE_API_URL as string | undefined) || `${protocol}//${host}:4000`;

const AT_KEY = 'cafso_at';
const RT_KEY = 'cafso_rt';
const ORG_KEY = 'cafso_org';

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status: number, code: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const tokenStore = {
  access: () => sessionStorage.getItem(AT_KEY),
  refresh: () => sessionStorage.getItem(RT_KEY),
  orgId: () => sessionStorage.getItem(ORG_KEY),
  set(tokens: { accessToken: string; refreshToken: string } | null | undefined, orgId?: string | null) {
    if (tokens) {
      sessionStorage.setItem(AT_KEY, tokens.accessToken);
      sessionStorage.setItem(RT_KEY, tokens.refreshToken);
    }
    if (orgId) sessionStorage.setItem(ORG_KEY, orgId);
  },
  clear() {
    sessionStorage.removeItem(AT_KEY);
    sessionStorage.removeItem(RT_KEY);
    sessionStorage.removeItem(ORG_KEY);
  },
};

let refreshPromise: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  const rt = tokenStore.refresh();
  if (!rt) return false;
  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: rt }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) return false;
      const currentOrg = tokenStore.orgId();
      tokenStore.set(json.data.tokens, currentOrg || json.data.user?.memberships?.[0]?.orgId);
      return true;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

type RequestOptions = {
  method?: string;
  body?: any;
  auth?: boolean;
  retry?: boolean;
};

export async function api<T = any>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, retry = true } = opts;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const at = tokenStore.access();
    if (at) headers.Authorization = 'Bearer ' + at;
  }
  let res: Response;
  try {
    res = await fetch(API_BASE + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the CAFSO API. Check that the backend is running.', 0, 'NETWORK_ERROR');
  }
  if (res.status === 401 && auth && retry && tokenStore.refresh()) {
    const ok = await refreshTokens();
    if (ok) return api<T>(path, { ...opts, retry: false });
  }
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    throw new ApiError(json?.message || 'The request failed.', res.status, json?.code || 'ERROR');
  }
  return json as T;
}

export async function fetchBlobUrl(path: string): Promise<string> {
  const get = () => fetch(API_BASE + path, {
    headers: tokenStore.access() ? { Authorization: 'Bearer ' + tokenStore.access() } : {},
  });
  let res = await get();
  if (res.status === 401 && tokenStore.refresh() && (await refreshTokens())) res = await get();
  if (!res.ok) throw new ApiError('File is not available.', res.status, 'FILE_ERROR');
  return URL.createObjectURL(await res.blob());
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the file.'));
    reader.readAsDataURL(file);
  });
}

export function downloadCsv(filename: string, rows: (string | number | null | undefined)[][]) {
  const csv = rows
    .map((row) =>
      row
        .map((cell) => {
          const s = cell == null ? '' : String(cell);
          return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
        })
        .join(',')
    )
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
